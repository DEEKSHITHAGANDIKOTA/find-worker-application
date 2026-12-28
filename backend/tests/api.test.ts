import request from 'supertest';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { pool } from '../src/config/db';
import { runMigrations } from '../src/db/migrate';

describe('Find Worker End-to-End API Integration Tests', () => {
  const uniqueSuffix = Date.now();
  let employerToken = '';
  let worker1Token = '';
  let worker2Token = '';
  let jobId = '';
  let app1Id = '';
  let app2Id = '';
  let otpCode = '';
  let wageId = '';

  beforeAll(async () => {
    await runMigrations();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('registers an employer and two workers', async () => {
    const empRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Employer',
        email: `emp-${uniqueSuffix}@test.in`,
        phone: `91${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123',
        role: 'EMPLOYER',
        city: 'Hyderabad',
        companyName: 'Apex Builders',
      });
    expect(empRes.status).toBe(201);
    employerToken = empRes.body.accessToken;

    const w1Res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Worker 1',
        email: `w1-${uniqueSuffix}@test.in`,
        phone: `92${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123',
        role: 'WORKER',
        city: 'Hyderabad',
        primaryTrade: 'Electrician',
        dailyWageMin: 800,
        skills: ['wiring', 'mcb-panel'],
      });
    expect(w1Res.status).toBe(201);
    worker1Token = w1Res.body.accessToken;

    const w2Res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Worker 2',
        email: `w2-${uniqueSuffix}@test.in`,
        phone: `93${String(uniqueSuffix).slice(-8)}`,
        password: 'Password123',
        role: 'WORKER',
        city: 'Hyderabad',
        primaryTrade: 'Electrician',
        dailyWageMin: 850,
        skills: ['wiring'],
      });
    expect(w2Res.status).toBe(201);
    worker2Token = w2Res.body.accessToken;
  });

  it('creates a 1-slot shift and finds it via tsvector search', async () => {
    const createRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        title: `Urgent Switchboard Wiring ${uniqueSuffix}`,
        description: 'Need electrician for commercial switchboard installation and testing.',
        tradeCategory: 'Electrician',
        requiredSkills: ['wiring', 'mcb-panel'],
        dailyWage: 950,
        workersNeeded: 1,
        shiftDate: '2026-12-30',
        durationDays: 1,
        city: 'Hyderabad',
        locality: 'Madhapur',
      });
    expect(createRes.status).toBe(201);
    jobId = createRes.body.job.id;

    const searchRes = await request(app).get('/api/jobs?q=switchboard&trade=Electrician');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items.some((j: { id: string }) => j.id === jobId)).toBe(true);
  });

  it('prevents overbooking via SELECT ... FOR UPDATE under concurrent hire requests', async () => {
    const a1 = await request(app)
      .post(`/api/bookings/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${worker1Token}`)
      .send({ coverNote: 'Ready with tools' });
    expect(a1.status).toBe(201);
    app1Id = a1.body.application.id;

    const a2 = await request(app)
      .post(`/api/bookings/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${worker2Token}`)
      .send({ coverNote: 'Available immediately' });
    expect(a2.status).toBe(201);
    app2Id = a2.body.application.id;

    // Fire both hire requests concurrently for a 1-slot job!
    const [hire1, hire2] = await Promise.all([
      request(app)
        .post(`/api/bookings/applications/${app1Id}/hire`)
        .set('Authorization', `Bearer ${employerToken}`),
      request(app)
        .post(`/api/bookings/applications/${app2Id}/hire`)
        .set('Authorization', `Bearer ${employerToken}`),
    ]);

    const statuses = [hire1.status, hire2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winner = hire1.status === 200 ? hire1.body.application : hire2.body.application;
    otpCode = winner.checkin_otp;
    expect(otpCode).toMatch(/^\d{4}$/);
  });

  it('verifies OTP check-in, completes shift, records wage, and marks paid', async () => {
    const winnerAppId = otpCode ? (await request(app).get(`/api/bookings/jobs/${jobId}/applicants`).set('Authorization', `Bearer ${employerToken}`)).body.items.find((i: { status: string }) => i.status === 'HIRED').id : app1Id;
    const winnerToken = winnerAppId === app1Id ? worker1Token : worker2Token;

    // Reject wrong OTP
    const badOtp = await request(app)
      .post(`/api/bookings/applications/${winnerAppId}/checkin`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ otp: '0000' });
    expect(badOtp.status).toBe(400);

    // Accept valid OTP
    const goodOtp = await request(app)
      .post(`/api/bookings/applications/${winnerAppId}/checkin`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ otp: otpCode });
    expect(goodOtp.status).toBe(200);
    expect(goodOtp.body.application.status).toBe('CHECKED_IN');

    // Complete shift -> creates wage entry
    const completeRes = await request(app)
      .post(`/api/bookings/applications/${winnerAppId}/complete`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ daysWorked: 1, bonusAmount: 100 });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.wageEntry.total_amount).toBe(1050);
    wageId = completeRes.body.wageEntry.id;

    // Mark wage paid
    const paidRes = await request(app)
      .post(`/api/bookings/wages/${wageId}/mark-paid`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ paymentReference: 'UPI-TEST-999' });
    expect(paidRes.status).toBe(200);
    expect(paidRes.body.wageEntry.payment_status).toBe('PAID');
  });

  it('searches workers and jobs with geo coordinates even when maxDistanceKm is omitted', async () => {
    const workerRes = await request(app).get(
      '/api/workers?maxWage=1200&availableToday=false&verifiedOnly=false&lat=17.4401&lng=78.3489'
    );
    expect(workerRes.status).toBe(200);
    expect(Array.isArray(workerRes.body.items)).toBe(true);
    expect(workerRes.body.total).toBeGreaterThanOrEqual(2);

    const authJobsRes = await request(app)
      .get('/api/jobs?lat=17.4401&lng=78.3489')
      .set('Authorization', `Bearer ${worker1Token}`);
    expect(authJobsRes.status).toBe(200);
    expect(Array.isArray(authJobsRes.body.items)).toBe(true);
  });
});
