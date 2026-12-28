import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  getUserWithProfile,
  loginUser,
  refreshAuthTokens,
  registerUser,
  revokeRefreshToken,
} from '../services/auth.service';
import { updateUserProfile } from '../services/job.service';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  password: z.string().min(6).max(100),
  role: z.enum(['WORKER', 'EMPLOYER']),
  city: z.string().min(2).max(80).default('Hyderabad'),
  pincode: z.string().max(12).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  preferredLang: z.enum(['en', 'te', 'hi']).optional(),
  primaryTrade: z.string().max(60).optional(),
  skills: z.array(z.string()).optional(),
  dailyWageMin: z.coerce.number().int().positive().optional(),
  experienceYears: z.coerce.number().int().min(0).optional(),
  bio: z.string().max(500).optional(),
  companyName: z.string().max(140).optional(),
  businessType: z.string().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const profileUpdateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  city: z.string().min(2).max(80).optional(),
  pincode: z.string().max(12).optional(),
  preferredLang: z.enum(['en', 'te', 'hi']).optional(),
  primaryTrade: z.string().max(60).optional(),
  skills: z.array(z.string()).optional(),
  dailyWageMin: z.coerce.number().int().positive().optional(),
  experienceYears: z.coerce.number().int().min(0).optional(),
  bio: z.string().max(500).optional(),
  companyName: z.string().max(140).optional(),
  businessType: z.string().max(80).optional(),
});

router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await registerUser(req.body);
    res.status(201).json(result);
  })
);

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await loginUser(req.body.email, req.body.password);
    res.json(result);
  })
);

router.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const tokens = await refreshAuthTokens(req.body.refreshToken);
    res.json(tokens);
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await revokeRefreshToken(req.body?.refreshToken);
    res.json({ success: true });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await getUserWithProfile(req.user!.userId);
    res.json({ user });
  })
);

router.patch(
  '/me',
  requireAuth,
  validateBody(profileUpdateSchema),
  asyncHandler(async (req, res) => {
    await updateUserProfile(req.user!.userId, req.user!.role, req.body);
    const user = await getUserWithProfile(req.user!.userId);
    res.json({ user });
  })
);

export default router;
