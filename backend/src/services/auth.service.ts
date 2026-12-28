import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, withTransaction } from '../config/db';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { UserRole } from '../middleware/auth';

interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'WORKER' | 'EMPLOYER';
  city: string;
  pincode?: string;
  lat?: number;
  lng?: number;
  preferredLang?: 'en' | 'te' | 'hi';
  // Worker fields
  primaryTrade?: string;
  skills?: string[];
  dailyWageMin?: number;
  experienceYears?: number;
  bio?: string;
  // Employer fields
  companyName?: string;
  businessType?: string;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signTokens(user: { id: string; role: UserRole; email: string }) {
  const accessToken = jwt.sign(
    { userId: user.id, role: user.role, email: user.email },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  const refreshToken = jwt.sign(
    { userId: user.id, role: user.role, email: user.email, jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  return { accessToken, refreshToken };
}

export async function getUserWithProfile(userId: string) {
  const res = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.city, u.pincode, u.lat, u.lng,
            u.preferred_lang, u.is_verified, u.avg_rating, u.total_reviews, u.created_at,
            wp.primary_trade, wp.skills, wp.daily_wage_min, wp.experience_years, wp.bio,
            wp.available_today, wp.completed_shifts,
            ep.company_name, ep.business_type, ep.total_hires
     FROM users u
     LEFT JOIN worker_profiles wp ON wp.user_id = u.id
     LEFT JOIN employer_profiles ep ON ep.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );

  if (res.rowCount === 0) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return res.rows[0];
}

export async function registerUser(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, 10);

  const userId = await withTransaction(async (client) => {
    const userRes = await client.query<{ id: string }>(
      `INSERT INTO users (name, email, phone, password_hash, role, city, pincode, lat, lng, preferred_lang)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        input.name,
        input.email.toLowerCase(),
        input.phone,
        passwordHash,
        input.role,
        input.city,
        input.pincode ?? null,
        input.lat ?? 17.4401,
        input.lng ?? 78.3489,
        input.preferredLang ?? 'en',
      ]
    );

    const id = userRes.rows[0].id;

    if (input.role === 'WORKER') {
      await client.query(
        `INSERT INTO worker_profiles (user_id, primary_trade, skills, daily_wage_min, experience_years, bio)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          id,
          input.primaryTrade || 'Helper',
          input.skills ?? [],
          input.dailyWageMin ?? 700,
          input.experienceYears ?? 1,
          input.bio ?? '',
        ]
      );
    } else {
      await client.query(
        `INSERT INTO employer_profiles (user_id, company_name, business_type)
         VALUES ($1, $2, $3)`,
        [id, input.companyName || `${input.name} Enterprises`, input.businessType || 'Contractor']
      );
    }

    return id;
  });

  const user = await getUserWithProfile(userId);
  const tokens = signTokens({ id: user.id, role: user.role, email: user.email });

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
    [user.id, hashToken(tokens.refreshToken)]
  );

  return { user, ...tokens };
}

export async function loginUser(email: string, password: string) {
  const res = await query<{
    id: string;
    email: string;
    role: UserRole;
    password_hash: string;
  }>('SELECT id, email, role, password_hash FROM users WHERE email = $1', [email.toLowerCase()]);

  if (res.rowCount === 0) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const row = res.rows[0];
  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const tokens = signTokens({ id: row.id, role: row.role, email: row.email });
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
    [row.id, hashToken(tokens.refreshToken)]
  );

  const user = await getUserWithProfile(row.id);
  return { user, ...tokens };
}

export async function refreshAuthTokens(refreshToken: string) {
  let payload: { userId: string; role: UserRole; email: string };
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as {
      userId: string;
      role: UserRole;
      email: string;
    };
  } catch {
    throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(refreshToken);
  const existing = await query<{ id: string }>(
    `SELECT id FROM refresh_tokens
     WHERE user_id = $1 AND token_hash = $2 AND revoked = FALSE AND expires_at > NOW()`,
    [payload.userId, tokenHash]
  );

  if (existing.rowCount === 0) {
    throw new AppError('Refresh token revoked or expired', 401, 'TOKEN_REVOKED');
  }

  // Rotate refresh token
  await query('UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1', [existing.rows[0].id]);
  const tokens = signTokens({ id: payload.userId, role: payload.role, email: payload.email });

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
    [payload.userId, hashToken(tokens.refreshToken)]
  );

  return tokens;
}

export async function revokeRefreshToken(refreshToken?: string) {
  if (!refreshToken) return;
  await query('UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1', [
    hashToken(refreshToken),
  ]);
}
