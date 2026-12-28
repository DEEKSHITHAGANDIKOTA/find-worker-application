import crypto from 'crypto';
import { query, withTransaction } from '../config/db';
import { cache } from '../config/cache';
import { AppError } from '../middleware/errorHandler';
import { createAndEmitNotification } from './socket.service';

function generateFourDigitOtp(): string {
  return String(crypto.randomInt(1000, 9999));
}

export async function applyToJob(
  workerId: string,
  jobId: string,
  input: { coverNote?: string; proposedWage?: number }
) {
  const application = await withTransaction(async (client) => {
    const jobRes = await client.query<{
      id: string;
      employer_id: string;
      title: string;
      daily_wage: number;
      workers_needed: number;
      workers_hired: number;
      status: string;
    }>('SELECT id, employer_id, title, daily_wage, workers_needed, workers_hired, status FROM jobs WHERE id = $1', [
      jobId,
    ]);

    if (jobRes.rowCount === 0) {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    const job = jobRes.rows[0];
    if (job.status !== 'OPEN' || job.workers_hired >= job.workers_needed) {
      throw new AppError('This shift is no longer accepting applications', 409, 'JOB_FILLED');
    }

    const appRes = await client.query(
      `INSERT INTO applications (job_id, worker_id, status, cover_note, agreed_daily_wage)
       VALUES ($1, $2, 'APPLIED', $3, $4)
       RETURNING *`,
      [jobId, workerId, input.coverNote ?? '', input.proposedWage ?? job.daily_wage]
    );

    const workerRes = await client.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [
      workerId,
    ]);

    await createAndEmitNotification(client, {
      userId: job.employer_id,
      type: 'NEW_APPLICATION',
      title: 'New worker applied',
      message: `${workerRes.rows[0]?.name ?? 'A worker'} applied for "${job.title}".`,
      metadata: { jobId, applicationId: appRes.rows[0].id },
    });

    return appRes.rows[0];
  });

  return application;
}

export async function shortlistApplication(employerId: string, applicationId: string) {
  const res = await query(
    `UPDATE applications a
     SET status = 'SHORTLISTED', updated_at = NOW()
     FROM jobs j
     WHERE a.id = $1 AND a.job_id = j.id AND j.employer_id = $2 AND a.status = 'APPLIED'
     RETURNING a.*, j.title`,
    [applicationId, employerId]
  );

  if (res.rowCount === 0) {
    throw new AppError('Application cannot be shortlisted', 404, 'APPLICATION_NOT_ELIGIBLE');
  }

  const app = res.rows[0];
  await createAndEmitNotification(undefined, {
    userId: app.worker_id,
    type: 'SHORTLISTED',
    title: 'Shortlisted for shift!',
    message: `You were shortlisted for "${app.title}".`,
    metadata: { jobId: app.job_id, applicationId: app.id },
  });

  return app;
}

/**
 * Concurrency-safe hiring using PostgreSQL ACID transaction + SELECT ... FOR UPDATE.
 * Prevents overbooking workers_needed even under simultaneous hire requests.
 */
export async function hireApplication(employerId: string, applicationId: string) {
  const result = await withTransaction(async (client) => {
    const appRes = await client.query<{
      id: string;
      job_id: string;
      worker_id: string;
      status: string;
      employer_id: string;
      title: string;
    }>(
      `SELECT a.id, a.job_id, a.worker_id, a.status, j.employer_id, j.title
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1
       FOR UPDATE OF a`,
      [applicationId]
    );

    if (appRes.rowCount === 0) {
      throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    }

    const app = appRes.rows[0];
    if (app.employer_id !== employerId) {
      throw new AppError('You do not own this shift', 403, 'FORBIDDEN');
    }
    if (!['APPLIED', 'SHORTLISTED'].includes(app.status)) {
      throw new AppError(`Cannot hire from status ${app.status}`, 409, 'INVALID_TRANSITION');
    }

    // Lock the parent job row exclusively to guarantee seat capacity integrity
    const jobLockRes = await client.query<{
      id: string;
      workers_needed: number;
      workers_hired: number;
      status: string;
    }>(
      `SELECT id, workers_needed, workers_hired, status
       FROM jobs
       WHERE id = $1
       FOR UPDATE`,
      [app.job_id]
    );

    const job = jobLockRes.rows[0];
    if (job.workers_hired >= job.workers_needed) {
      throw new AppError(
        'All shift slots are already filled. Cannot overbook.',
        409,
        'CAPACITY_EXHAUSTED'
      );
    }

    const otp = generateFourDigitOtp();
    const updatedAppRes = await client.query(
      `UPDATE applications
       SET status = 'HIRED', checkin_otp = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [applicationId, otp]
    );

    const newHiredCount = job.workers_hired + 1;
    const newJobStatus = newHiredCount >= job.workers_needed ? 'FILLED' : job.status;
    await client.query(
      `UPDATE jobs
       SET workers_hired = $2, status = $3, updated_at = NOW()
       WHERE id = $1`,
      [job.id, newHiredCount, newJobStatus]
    );

    await client.query(
      `UPDATE employer_profiles SET total_hires = total_hires + 1, updated_at = NOW() WHERE user_id = $1`,
      [employerId]
    );

    await createAndEmitNotification(client, {
      userId: app.worker_id,
      type: 'HIRED',
      title: 'You are hired!',
      message: `Hired for "${app.title}". Share or enter Check-in OTP: ${otp} when starting your shift.`,
      metadata: { jobId: app.job_id, applicationId, otp },
    });

    return updatedAppRes.rows[0];
  });

  await cache.delByPrefix('jobs:search');
  return result;
}

/**
 * Direct invite-and-hire or invite by employer from Smart Match.
 */
export async function inviteAndHireWorker(employerId: string, jobId: string, workerId: string) {
  const result = await withTransaction(async (client) => {
    const jobLockRes = await client.query<{
      id: string;
      employer_id: string;
      title: string;
      daily_wage: number;
      workers_needed: number;
      workers_hired: number;
      status: string;
    }>(
      `SELECT id, employer_id, title, daily_wage, workers_needed, workers_hired, status
       FROM jobs WHERE id = $1 FOR UPDATE`,
      [jobId]
    );

    if (jobLockRes.rowCount === 0) {
      throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    }
    const job = jobLockRes.rows[0];
    if (job.employer_id !== employerId) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    if (job.workers_hired >= job.workers_needed) {
      throw new AppError('All shift slots are already filled', 409, 'CAPACITY_EXHAUSTED');
    }

    const otp = generateFourDigitOtp();
    const appRes = await client.query(
      `INSERT INTO applications (job_id, worker_id, status, cover_note, agreed_daily_wage, checkin_otp)
       VALUES ($1, $2, 'HIRED', 'Direct employer invitation', $3, $4)
       RETURNING *`,
      [jobId, workerId, job.daily_wage, otp]
    );

    const newHired = job.workers_hired + 1;
    await client.query(
      `UPDATE jobs SET workers_hired = $2, status = $3, updated_at = NOW() WHERE id = $1`,
      [jobId, newHired, newHired >= job.workers_needed ? 'FILLED' : job.status]
    );

    await createAndEmitNotification(client, {
      userId: workerId,
      type: 'HIRED',
      title: 'Direct Shift Offer Accepted / Assigned!',
      message: `You were hired directly for "${job.title}". Check-in OTP: ${otp}.`,
      metadata: { jobId, applicationId: appRes.rows[0].id, otp },
    });

    return appRes.rows[0];
  });

  await cache.delByPrefix('jobs:search');
  return result;
}

export async function verifyShiftOtpCheckIn(
  actorId: string,
  applicationId: string,
  otp: string
) {
  return withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      job_id: string;
      worker_id: string;
      employer_id: string;
      status: string;
      checkin_otp: string;
      title: string;
    }>(
      `SELECT a.id, a.job_id, a.worker_id, j.employer_id, a.status, a.checkin_otp, j.title
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1
       FOR UPDATE OF a`,
      [applicationId]
    );

    if (res.rowCount === 0) {
      throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    }
    const booking = res.rows[0];
    if (booking.worker_id !== actorId && booking.employer_id !== actorId) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    if (booking.status !== 'HIRED') {
      throw new AppError(`Shift cannot check in from status ${booking.status}`, 409, 'INVALID_STATE');
    }
    if (booking.checkin_otp !== otp.trim()) {
      throw new AppError('Invalid 4-digit check-in OTP', 400, 'INVALID_OTP');
    }

    const updated = await client.query(
      `UPDATE applications
       SET status = 'CHECKED_IN', checked_in_at = NOW(), updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [applicationId]
    );

    await client.query(
      `UPDATE jobs SET status = 'IN_PROGRESS', updated_at = NOW() WHERE id = $1 AND status IN ('OPEN', 'FILLED')`,
      [booking.job_id]
    );

    const notifyTarget = actorId === booking.worker_id ? booking.employer_id : booking.worker_id;
    await createAndEmitNotification(client, {
      userId: notifyTarget,
      type: 'SHIFT_CHECKED_IN',
      title: 'Shift Check-In Verified',
      message: `OTP verified for "${booking.title}". Shift is now active.`,
      metadata: { applicationId, jobId: booking.job_id },
    });

    return updated.rows[0];
  });
}

export async function completeShiftAndCreateWageEntry(
  employerId: string,
  applicationId: string,
  input: { daysWorked?: number; bonusAmount?: number }
) {
  return withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      job_id: string;
      worker_id: string;
      employer_id: string;
      status: string;
      agreed_daily_wage: number;
      duration_days: number;
      title: string;
    }>(
      `SELECT a.id, a.job_id, a.worker_id, j.employer_id, a.status, a.agreed_daily_wage, j.duration_days, j.title
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1
       FOR UPDATE OF a`,
      [applicationId]
    );

    if (res.rowCount === 0) {
      throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    }
    const booking = res.rows[0];
    if (booking.employer_id !== employerId) {
      throw new AppError('Only the hiring employer can complete the shift', 403, 'FORBIDDEN');
    }
    if (!['HIRED', 'CHECKED_IN'].includes(booking.status)) {
      throw new AppError(`Cannot complete shift from status ${booking.status}`, 409, 'INVALID_STATE');
    }

    const daysWorked = input.daysWorked ?? booking.duration_days;
    const baseAmount = booking.agreed_daily_wage * daysWorked;
    const bonusAmount = input.bonusAmount ?? 0;
    const totalAmount = baseAmount + bonusAmount;

    const appUpdate = await client.query(
      `UPDATE applications
       SET status = 'COMPLETED', completed_at = NOW(), updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [applicationId]
    );

    const wageRes = await client.query(
      `INSERT INTO wage_entries (
        application_id, job_id, worker_id, employer_id, days_worked, base_amount, bonus_amount, total_amount, payment_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING')
      RETURNING *`,
      [
        applicationId,
        booking.job_id,
        booking.worker_id,
        employerId,
        daysWorked,
        baseAmount,
        bonusAmount,
        totalAmount,
      ]
    );

    await client.query(
      `UPDATE worker_profiles SET completed_shifts = completed_shifts + 1, updated_at = NOW() WHERE user_id = $1`,
      [booking.worker_id]
    );

    await createAndEmitNotification(client, {
      userId: booking.worker_id,
      type: 'SHIFT_COMPLETED',
      title: 'Shift Completed & Wage Recorded',
      message: `"${booking.title}" completed! ₹${totalAmount} added to your Wage Ledger.`,
      metadata: { applicationId, wageId: wageRes.rows[0].id, totalAmount },
    });

    return { application: appUpdate.rows[0], wageEntry: wageRes.rows[0] };
  });
}

export async function markWagePaid(employerId: string, wageId: string, paymentReference?: string) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `UPDATE wage_entries
       SET payment_status = 'PAID',
           payment_reference = COALESCE($3, 'UPI-FW-' || SUBSTRING(id::text, 1, 6)),
           paid_at = NOW()
       WHERE id = $1 AND employer_id = $2 AND payment_status = 'PENDING'
       RETURNING *`,
      [wageId, employerId, paymentReference ?? null]
    );

    if (res.rowCount === 0) {
      throw new AppError('Pending wage entry not found', 404, 'WAGE_NOT_FOUND');
    }
    const wage = res.rows[0];

    await createAndEmitNotification(client, {
      userId: wage.worker_id,
      type: 'WAGE_PAID',
      title: 'Wage Payment Marked Paid',
      message: `₹${wage.total_amount} paid (Ref: ${wage.payment_reference}).`,
      metadata: { wageId: wage.id, amount: wage.total_amount },
    });

    return wage;
  });
}

export async function submitReview(
  reviewerId: string,
  applicationId: string,
  input: { rating: number; comment?: string }
) {
  return withTransaction(async (client) => {
    const appRes = await client.query<{
      id: string;
      worker_id: string;
      employer_id: string;
      status: string;
    }>(
      `SELECT a.id, a.worker_id, j.employer_id, a.status
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1`,
      [applicationId]
    );

    if (appRes.rowCount === 0) {
      throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    }
    const app = appRes.rows[0];
    if (app.status !== 'COMPLETED') {
      throw new AppError('Reviews can only be submitted after shift completion', 409, 'NOT_COMPLETED');
    }

    let revieweeId: string;
    if (reviewerId === app.worker_id) {
      revieweeId = app.employer_id;
    } else if (reviewerId === app.employer_id) {
      revieweeId = app.worker_id;
    } else {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const reviewRes = await client.query(
      `INSERT INTO reviews (application_id, reviewer_id, reviewee_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [applicationId, reviewerId, revieweeId, input.rating, input.comment ?? '']
    );

    await client.query(
      `UPDATE users
       SET avg_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE reviewee_id = $1), 0),
           total_reviews = (SELECT COUNT(*)::int FROM reviews WHERE reviewee_id = $1),
           updated_at = NOW()
       WHERE id = $1`,
      [revieweeId]
    );

    return reviewRes.rows[0];
  });
}

export async function getWorkerApplicationsAndWages(workerId: string) {
  const appsRes = await query(
    `SELECT a.*, j.title, j.trade_category, j.shift_date, j.duration_days, j.shift_hours,
            j.city, j.locality, u.name AS employer_name, ep.company_name,
            EXISTS(SELECT 1 FROM reviews r WHERE r.application_id = a.id AND r.reviewer_id = $1) AS has_reviewed
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN users u ON u.id = j.employer_id
     LEFT JOIN employer_profiles ep ON ep.user_id = u.id
     WHERE a.worker_id = $1
     ORDER BY a.created_at DESC`,
    [workerId]
  );

  const wagesRes = await query(
    `SELECT w.*, j.title AS job_title, j.shift_date, u.name AS employer_name, ep.company_name
     FROM wage_entries w
     JOIN jobs j ON j.id = w.job_id
     JOIN users u ON u.id = w.employer_id
     LEFT JOIN employer_profiles ep ON ep.user_id = u.id
     WHERE w.worker_id = $1
     ORDER BY w.created_at DESC`,
    [workerId]
  );

  return {
    applications: appsRes.rows,
    wages: wagesRes.rows,
  };
}

export async function getJobApplicants(employerId: string, jobId: string) {
  const jobCheck = await query('SELECT employer_id FROM jobs WHERE id = $1', [jobId]);
  if (jobCheck.rowCount === 0) {
    throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
  }
  if (jobCheck.rows[0].employer_id !== employerId) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  const res = await query(
    `SELECT a.*, u.name AS worker_name, u.phone AS worker_phone, u.city AS worker_city,
            u.is_verified AS worker_verified, u.avg_rating AS worker_rating, u.total_reviews,
            wp.primary_trade, wp.skills, wp.experience_years, wp.completed_shifts,
            w.id AS wage_id, w.payment_status, w.total_amount AS wage_total,
            EXISTS(SELECT 1 FROM reviews r WHERE r.application_id = a.id AND r.reviewer_id = $2) AS has_reviewed
     FROM applications a
     JOIN users u ON u.id = a.worker_id
     LEFT JOIN worker_profiles wp ON wp.user_id = u.id
     LEFT JOIN wage_entries w ON w.application_id = a.id
     WHERE a.job_id = $1
     ORDER BY a.created_at DESC`,
    [jobId, employerId]
  );

  return res.rows;
}

export async function getEmployerWages(employerId: string) {
  const res = await query(
    `SELECT w.*, j.title AS job_title, j.shift_date, u.name AS worker_name, u.phone AS worker_phone
     FROM wage_entries w
     JOIN jobs j ON j.id = w.job_id
     JOIN users u ON u.id = w.worker_id
     WHERE w.employer_id = $1
     ORDER BY w.created_at DESC`,
    [employerId]
  );
  return res.rows;
}
