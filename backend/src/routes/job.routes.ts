import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  createJob,
  getEmployerJobs,
  getJobById,
  getSavedJobs,
  toggleSavedJob,
} from '../services/job.service';
import { getSmartMatchedWorkers, searchJobs } from '../services/search.service';

const router = Router();

const createJobSchema = z.object({
  title: z.string().min(4).max(160),
  description: z.string().min(10).max(2000),
  tradeCategory: z.string().min(2).max(60),
  requiredSkills: z.array(z.string()).default([]),
  dailyWage: z.coerce.number().int().positive(),
  workersNeeded: z.coerce.number().int().min(1).max(100).default(1),
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationDays: z.coerce.number().int().min(1).max(90).default(1),
  shiftHours: z.string().min(3).max(40).default('09:00 AM - 06:00 PM'),
  city: z.string().min(2).max(80),
  locality: z.string().min(2).max(120),
  pincode: z.string().max(12).optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const q = req.query;
    const result = await searchJobs({
      q: typeof q.q === 'string' ? q.q : undefined,
      trade: typeof q.trade === 'string' ? q.trade : undefined,
      city: typeof q.city === 'string' ? q.city : undefined,
      minWage: q.minWage ? Number(q.minWage) : undefined,
      maxWage: q.maxWage ? Number(q.maxWage) : undefined,
      lat: q.lat ? Number(q.lat) : undefined,
      lng: q.lng ? Number(q.lng) : undefined,
      maxDistanceKm: q.maxDistanceKm ? Number(q.maxDistanceKm) : undefined,
      verifiedOnly: q.verifiedOnly === 'true',
      sort: (typeof q.sort === 'string' ? q.sort : 'newest') as
        | 'relevance'
        | 'wage_desc'
        | 'distance'
        | 'newest',
      page: q.page ? Number(q.page) : 1,
      limit: q.limit ? Number(q.limit) : 12,
      workerId: req.user?.role === 'WORKER' ? req.user.userId : undefined,
    });
    res.json(result);
  })
);

router.get(
  '/mine',
  requireAuth,
  requireRole('EMPLOYER'),
  asyncHandler(async (req, res) => {
    const jobs = await getEmployerJobs(req.user!.userId);
    res.json({ items: jobs });
  })
);

router.get(
  '/saved',
  requireAuth,
  requireRole('WORKER'),
  asyncHandler(async (req, res) => {
    const items = await getSavedJobs(req.user!.userId);
    res.json({ items });
  })
);

router.post(
  '/',
  requireAuth,
  requireRole('EMPLOYER'),
  validateBody(createJobSchema),
  asyncHandler(async (req, res) => {
    const job = await createJob(req.user!.userId, req.body);
    res.status(201).json({ job });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const job = await getJobById(String(req.params.id), req.user?.userId);
    res.json({ job });
  })
);

router.post(
  '/:id/save',
  requireAuth,
  requireRole('WORKER'),
  asyncHandler(async (req, res) => {
    const result = await toggleSavedJob(req.user!.userId, String(req.params.id));
    res.json(result);
  })
);

router.get(
  '/:id/smart-matches',
  requireAuth,
  requireRole('EMPLOYER'),
  asyncHandler(async (req, res) => {
    const items = await getSmartMatchedWorkers(String(req.params.id));
    res.json({ items });
  })
);

export default router;
