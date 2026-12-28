import { query, withTransaction } from '../config/db';
import { cache } from '../config/cache';
import { AppError } from '../middleware/errorHandler';
import { createAndEmitNotification } from './socket.service';

export interface CreateJobInput {
  title: string;
  description: string;
  tradeCategory: string;
  requiredSkills: string[];
  dailyWage: number;
  workersNeeded: number;
  shiftDate: string;
  durationDays: number;
  shiftHours: string;
  city: string;
  locality: string;
  pincode?: string;
  lat?: number;
  lng?: number;
}

export async function createJob(employerId: string, input: CreateJobInput) {
  const job = await withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO jobs (
        employer_id, title, description, trade_category, required_skills,
        daily_wage, workers_needed, shift_date, duration_days, shift_hours,
        city, locality, pincode, lat, lng
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      RETURNING *`,
      [
        employerId,
        input.title,
        input.description,
        input.tradeCategory,
        input.requiredSkills,
        input.dailyWage,
        input.workersNeeded,
        input.shiftDate,
        input.durationDays,
        input.shiftHours,
        input.city,
        input.locality,
        input.pincode ?? null,
        input.lat ?? 17.4401,
        input.lng ?? 78.3489,
      ]
    );

    const createdJob = res.rows[0];

    // Notify available matching workers in the same city & trade
    const matchingWorkers = await client.query<{ user_id: string }>(
      `SELECT u.id AS user_id
       FROM users u
       JOIN worker_profiles wp ON wp.user_id = u.id
       WHERE u.role = 'WORKER'
         AND wp.available_today = TRUE
         AND LOWER(u.city) = LOWER($1)
         AND LOWER(wp.primary_trade) = LOWER($2)
       LIMIT 20`,
      [input.city, input.tradeCategory]
    );

    for (const w of matchingWorkers.rows) {
      await createAndEmitNotification(client, {
        userId: w.user_id,
        type: 'NEW_MATCHING_JOB',
        title: `New ${input.tradeCategory} shift in ${input.locality}`,
        message: `${input.title} • ₹${input.dailyWage}/day for ${input.durationDays} day(s).`,
        metadata: { jobId: createdJob.id, dailyWage: input.dailyWage },
      });
    }

    return createdJob;
  });

  await cache.delByPrefix('jobs:search');
  return job;
}

export async function getJobById(jobId: string, viewerId?: string) {
  const res = await query(
    `SELECT j.*, u.name AS employer_name, u.phone AS employer_phone, u.is_verified AS employer_verified,
            u.avg_rating AS employer_rating, ep.company_name, ep.business_type,
            ${
              viewerId
                ? `EXISTS(SELECT 1 FROM saved_jobs sj WHERE sj.job_id = j.id AND sj.worker_id = $2) AS is_saved`
                : 'FALSE AS is_saved'
            }
     FROM jobs j
     JOIN users u ON u.id = j.employer_id
     LEFT JOIN employer_profiles ep ON ep.user_id = u.id
     WHERE j.id = $1`,
    viewerId ? [jobId, viewerId] : [jobId]
  );

  if (res.rowCount === 0) {
    throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
  }
  return res.rows[0];
}

export async function getEmployerJobs(employerId: string) {
  const res = await query(
    `SELECT j.*,
            (SELECT COUNT(*)::int FROM applications a WHERE a.job_id = j.id AND a.status = 'APPLIED') AS pending_applicants,
            (SELECT COUNT(*)::int FROM applications a WHERE a.job_id = j.id AND a.status IN ('HIRED', 'CHECKED_IN')) AS active_workers
     FROM jobs j
     WHERE j.employer_id = $1
     ORDER BY j.created_at DESC`,
    [employerId]
  );
  return res.rows;
}

export async function toggleSavedJob(workerId: string, jobId: string) {
  const existing = await query(
    'SELECT 1 FROM saved_jobs WHERE worker_id = $1 AND job_id = $2',
    [workerId, jobId]
  );
  if (existing.rowCount && existing.rowCount > 0) {
    await query('DELETE FROM saved_jobs WHERE worker_id = $1 AND job_id = $2', [workerId, jobId]);
    return { saved: false };
  }
  await query('INSERT INTO saved_jobs (worker_id, job_id) VALUES ($1, $2)', [workerId, jobId]);
  return { saved: true };
}

export async function getSavedJobs(workerId: string) {
  const res = await query(
    `SELECT j.*, u.name AS employer_name, u.is_verified AS employer_verified,
            u.avg_rating AS employer_rating, ep.company_name, TRUE AS is_saved
     FROM saved_jobs sj
     JOIN jobs j ON j.id = sj.job_id
     JOIN users u ON u.id = j.employer_id
     LEFT JOIN employer_profiles ep ON ep.user_id = u.id
     WHERE sj.worker_id = $1
     ORDER BY sj.created_at DESC`,
    [workerId]
  );
  return res.rows;
}

export async function updateWorkerAvailability(workerId: string, availableToday: boolean) {
  const res = await query(
    `UPDATE worker_profiles
     SET available_today = $2, updated_at = NOW()
     WHERE user_id = $1
     RETURNING available_today`,
    [workerId, availableToday]
  );
  if (res.rowCount === 0) {
    throw new AppError('Worker profile not found', 404, 'PROFILE_NOT_FOUND');
  }
  return res.rows[0];
}

export async function updateUserProfile(
  userId: string,
  role: string,
  input: {
    name?: string;
    city?: string;
    pincode?: string;
    preferredLang?: 'en' | 'te' | 'hi';
    primaryTrade?: string;
    skills?: string[];
    dailyWageMin?: number;
    experienceYears?: number;
    bio?: string;
    companyName?: string;
    businessType?: string;
  }
) {
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE users
       SET name = COALESCE($2, name),
           city = COALESCE($3, city),
           pincode = COALESCE($4, pincode),
           preferred_lang = COALESCE($5, preferred_lang),
           updated_at = NOW()
       WHERE id = $1`,
      [userId, input.name ?? null, input.city ?? null, input.pincode ?? null, input.preferredLang ?? null]
    );

    if (role === 'WORKER') {
      await client.query(
        `UPDATE worker_profiles
         SET primary_trade = COALESCE($2, primary_trade),
             skills = COALESCE($3, skills),
             daily_wage_min = COALESCE($4, daily_wage_min),
             experience_years = COALESCE($5, experience_years),
             bio = COALESCE($6, bio),
             updated_at = NOW()
         WHERE user_id = $1`,
        [
          userId,
          input.primaryTrade ?? null,
          input.skills ?? null,
          input.dailyWageMin ?? null,
          input.experienceYears ?? null,
          input.bio ?? null,
        ]
      );
    } else if (role === 'EMPLOYER') {
      await client.query(
        `UPDATE employer_profiles
         SET company_name = COALESCE($2, company_name),
             business_type = COALESCE($3, business_type),
             updated_at = NOW()
         WHERE user_id = $1`,
        [userId, input.companyName ?? null, input.businessType ?? null]
      );
    }
  });
}
