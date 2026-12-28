import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  applyToJob,
  completeShiftAndCreateWageEntry,
  getEmployerWages,
  getJobApplicants,
  getWorkerApplicationsAndWages,
  hireApplication,
  inviteAndHireWorker,
  markWagePaid,
  shortlistApplication,
  submitReview,
  verifyShiftOtpCheckIn,
} from '../services/booking.service';

const router = Router();

router.post(
  '/jobs/:jobId/apply',
  requireAuth,
  requireRole('WORKER'),
  validateBody(
    z.object({
      coverNote: z.string().max(400).optional(),
      proposedWage: z.coerce.number().int().positive().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const application = await applyToJob(req.user!.userId, String(req.params.jobId), req.body);
    res.status(201).json({ application });
  })
);

router.get(
  '/worker/overview',
  requireAuth,
  requireRole('WORKER'),
  asyncHandler(async (req, res) => {
    const overview = await getWorkerApplicationsAndWages(req.user!.userId);
    res.json(overview);
  })
);

router.get(
  '/jobs/:jobId/applicants',
  requireAuth,
  requireRole('EMPLOYER'),
  asyncHandler(async (req, res) => {
    const items = await getJobApplicants(req.user!.userId, String(req.params.jobId));
    res.json({ items });
  })
);

router.post(
  '/jobs/:jobId/invite-hire',
  requireAuth,
  requireRole('EMPLOYER'),
  validateBody(z.object({ workerId: z.string().uuid() })),
  asyncHandler(async (req, res) => {
    const application = await inviteAndHireWorker(
      req.user!.userId,
      String(req.params.jobId),
      req.body.workerId
    );
    res.status(201).json({ application });
  })
);

router.post(
  '/applications/:id/shortlist',
  requireAuth,
  requireRole('EMPLOYER'),
  asyncHandler(async (req, res) => {
    const application = await shortlistApplication(req.user!.userId, String(req.params.id));
    res.json({ application });
  })
);

router.post(
  '/applications/:id/hire',
  requireAuth,
  requireRole('EMPLOYER'),
  asyncHandler(async (req, res) => {
    const application = await hireApplication(req.user!.userId, String(req.params.id));
    res.json({ application });
  })
);

router.post(
  '/applications/:id/checkin',
  requireAuth,
  validateBody(z.object({ otp: z.string().min(4).max(6) })),
  asyncHandler(async (req, res) => {
    const application = await verifyShiftOtpCheckIn(
      req.user!.userId,
      String(req.params.id),
      req.body.otp
    );
    res.json({ application });
  })
);

router.post(
  '/applications/:id/complete',
  requireAuth,
  requireRole('EMPLOYER'),
  validateBody(
    z.object({
      daysWorked: z.coerce.number().int().min(1).max(90).optional(),
      bonusAmount: z.coerce.number().int().min(0).max(50000).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const result = await completeShiftAndCreateWageEntry(
      req.user!.userId,
      String(req.params.id),
      req.body
    );
    res.json(result);
  })
);

router.get(
  '/employer/wages',
  requireAuth,
  requireRole('EMPLOYER'),
  asyncHandler(async (req, res) => {
    const items = await getEmployerWages(req.user!.userId);
    res.json({ items });
  })
);

router.post(
  '/wages/:wageId/mark-paid',
  requireAuth,
  requireRole('EMPLOYER'),
  validateBody(z.object({ paymentReference: z.string().max(120).optional() })),
  asyncHandler(async (req, res) => {
    const wageEntry = await markWagePaid(
      req.user!.userId,
      String(req.params.wageId),
      req.body.paymentReference
    );
    res.json({ wageEntry });
  })
);

router.post(
  '/applications/:id/review',
  requireAuth,
  validateBody(
    z.object({
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().max(500).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const review = await submitReview(req.user!.userId, String(req.params.id), req.body);
    res.status(201).json({ review });
  })
);

export default router;
