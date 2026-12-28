import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { updateWorkerAvailability } from '../services/job.service';
import { searchWorkers } from '../services/search.service';
import { query } from '../config/db';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = req.query;
    const result = await searchWorkers({
      q: typeof q.q === 'string' ? q.q : undefined,
      trade: typeof q.trade === 'string' ? q.trade : undefined,
      city: typeof q.city === 'string' ? q.city : undefined,
      maxWage: q.maxWage ? Number(q.maxWage) : undefined,
      availableToday: q.availableToday === 'true',
      verifiedOnly: q.verifiedOnly === 'true',
      lat: q.lat ? Number(q.lat) : undefined,
      lng: q.lng ? Number(q.lng) : undefined,
      maxDistanceKm: q.maxDistanceKm ? Number(q.maxDistanceKm) : undefined,
      page: q.page ? Number(q.page) : 1,
      limit: q.limit ? Number(q.limit) : 12,
    });
    res.json(result);
  })
);

router.patch(
  '/availability',
  requireAuth,
  requireRole('WORKER'),
  validateBody(z.object({ availableToday: z.boolean() })),
  asyncHandler(async (req, res) => {
    const result = await updateWorkerAvailability(req.user!.userId, req.body.availableToday);
    res.json(result);
  })
);

router.get(
  '/:id/reviews',
  asyncHandler(async (req, res) => {
    const reviews = await query(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS reviewer_name, u.role AS reviewer_role
       FROM reviews r
       JOIN users u ON u.id = r.reviewer_id
       WHERE r.reviewee_id = $1
       ORDER BY r.created_at DESC
       LIMIT 20`,
      [String(req.params.id)]
    );
    res.json({ items: reviews.rows });
  })
);

export default router;
