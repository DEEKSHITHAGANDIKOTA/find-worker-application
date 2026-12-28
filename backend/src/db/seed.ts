import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../config/db';
import { runMigrations } from './migrate';

export async function seed() {
  await runMigrations();

  const existing = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if ((existing.rows[0]?.count ?? 0) > 0) {
    console.log('Database already seeded. Skipping.');
    return;
  }

  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  await withTransaction(async (client) => {
    // 1. Seed Employers
    const employers = [
      {
        name: 'Srinivas Rao',
        email: 'employer@findworker.in',
        phone: '9848011223',
        city: 'Hyderabad',
        pincode: '500032',
        lat: 17.4401,
        lng: 78.3489,
        company: 'Sri Sai Infra & Interiors',
        businessType: 'Construction Contractor',
        verified: true,
        rating: 4.8,
        reviews: 18,
      },
      {
        name: 'Ananya Deshmukh',
        email: 'ananya.ops@findworker.in',
        phone: '9848022334',
        city: 'Hyderabad',
        pincode: '500081',
        lat: 17.4435,
        lng: 78.3772,
        company: 'MetroCare Facility Services',
        businessType: 'Facility Management',
        verified: true,
        rating: 4.6,
        reviews: 11,
      },
      {
        name: 'Karthik Reddy',
        email: 'karthik.logistics@findworker.in',
        phone: '9848033445',
        city: 'Hyderabad',
        pincode: '500018',
        lat: 17.4563,
        lng: 78.4481,
        company: 'Deccan Warehouse & Movers',
        businessType: 'Logistics & Warehousing',
        verified: true,
        rating: 4.7,
        reviews: 9,
      },
    ];

    const employerIds: string[] = [];
    for (const emp of employers) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (name, email, phone, password_hash, role, city, pincode, lat, lng, is_verified, avg_rating, total_reviews)
         VALUES ($1, $2, $3, $4, 'EMPLOYER', $5, $6, $7, $8, $9, $10, $11)
         RETURNING id`,
        [
          emp.name,
          emp.email,
          emp.phone,
          passwordHash,
          emp.city,
          emp.pincode,
          emp.lat,
          emp.lng,
          emp.verified,
          emp.rating,
          emp.reviews,
        ]
      );
      const userId = res.rows[0].id;
      employerIds.push(userId);
      await client.query(
        `INSERT INTO employer_profiles (user_id, company_name, business_type, total_hires)
         VALUES ($1, $2, $3, $4)`,
        [userId, emp.company, emp.businessType, emp.reviews]
      );
    }

    // 2. Seed Workers
    const workers = [
      {
        name: 'Ramesh Kumar',
        email: 'worker@findworker.in',
        phone: '9000112233',
        city: 'Hyderabad',
        pincode: '500032',
        lat: 17.4412,
        lng: 78.3515,
        trade: 'Electrician',
        skills: ['wiring', 'mcb-panel', 'inverter', 'three-phase', 'earthing'],
        wage: 850,
        exp: 6,
        bio: 'Certified residential and commercial electrician specializing in DB boards, 3-phase wiring, and fault troubleshooting.',
        available: true,
        verified: true,
        rating: 4.9,
        reviews: 24,
        completed: 31,
      },
      {
        name: 'Mahesh Yadav',
        email: 'mahesh.plumber@findworker.in',
        phone: '9000112244',
        city: 'Hyderabad',
        pincode: '500081',
        lat: 17.4478,
        lng: 78.3812,
        trade: 'Plumber',
        skills: ['cpvc-piping', 'bathroom-fitting', 'leak-repair', 'motor-pump'],
        wage: 800,
        exp: 5,
        bio: 'Experienced in CPVC/UPVC pipelines, overhead tank fittings, and sanitary installations.',
        available: true,
        verified: true,
        rating: 4.7,
        reviews: 15,
        completed: 22,
      },
      {
        name: 'Suresh Naik',
        email: 'suresh.mason@findworker.in',
        phone: '9000112255',
        city: 'Hyderabad',
        pincode: '500084',
        lat: 17.4851,
        lng: 78.3911,
        trade: 'Mason',
        skills: ['brickwork', 'plastering', 'tiling', 'waterproofing'],
        wage: 950,
        exp: 9,
        bio: 'Senior mason for floor tiling, waterproofing, and interior renovation.',
        available: true,
        verified: true,
        rating: 4.8,
        reviews: 19,
        completed: 28,
      },
      {
        name: 'Venkatesh Goud',
        email: 'venkatesh.painter@findworker.in',
        phone: '9000112266',
        city: 'Hyderabad',
        pincode: '500018',
        lat: 17.4521,
        lng: 78.441,
        trade: 'Painter',
        skills: ['putty', 'interior-painting', 'exterior-texture', 'primer'],
        wage: 750,
        exp: 4,
        bio: 'Interior and exterior wall painting, Royal finish, putty leveling.',
        available: true,
        verified: false,
        rating: 4.5,
        reviews: 8,
        completed: 12,
      },
      {
        name: 'Imran Pasha',
        email: 'imran.carpenter@findworker.in',
        phone: '9000112277',
        city: 'Hyderabad',
        pincode: '500072',
        lat: 17.4948,
        lng: 78.3996,
        trade: 'Carpenter',
        skills: ['modular-kitchen', 'door-fitting', 'plywood', 'wardrobe'],
        wage: 900,
        exp: 7,
        bio: 'Modular furniture assembly, door locks, and custom plywood work.',
        available: true,
        verified: true,
        rating: 4.8,
        reviews: 14,
        completed: 20,
      },
      {
        name: 'Lakshmi Devi',
        email: 'lakshmi.helper@findworker.in',
        phone: '9000112288',
        city: 'Hyderabad',
        pincode: '500032',
        lat: 17.4375,
        lng: 78.3442,
        trade: 'Helper',
        skills: ['site-cleaning', 'material-handling', 'packing', 'loading'],
        wage: 600,
        exp: 3,
        bio: 'Reliable site support, warehouse packing, and post-renovation cleanup.',
        available: true,
        verified: true,
        rating: 4.9,
        reviews: 17,
        completed: 25,
      },
      {
        name: 'Prakash Chary',
        email: 'prakash.welder@findworker.in',
        phone: '9000112299',
        city: 'Hyderabad',
        pincode: '500055',
        lat: 17.4992,
        lng: 78.445,
        trade: 'Welder',
        skills: ['arc-welding', 'grill-fabrication', 'ms-gate', 'truss'],
        wage: 950,
        exp: 8,
        bio: 'MS grill, shutter repair, and structural fabrication specialist.',
        available: false,
        verified: true,
        rating: 4.6,
        reviews: 10,
        completed: 16,
      },
      {
        name: 'Raju K',
        email: 'raju.driver@findworker.in',
        phone: '9000112300',
        city: 'Hyderabad',
        pincode: '500081',
        lat: 17.441,
        lng: 78.391,
        trade: 'Driver',
        skills: ['lcv-driving', 'delivery', 'goods-transport', 'route-navigation'],
        wage: 850,
        exp: 6,
        bio: 'Commercial LCV & delivery van driver with clean license and city knowledge.',
        available: true,
        verified: true,
        rating: 4.7,
        reviews: 12,
        completed: 19,
      },
    ];

    const workerIds: string[] = [];
    for (const w of workers) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (name, email, phone, password_hash, role, city, pincode, lat, lng, is_verified, avg_rating, total_reviews)
         VALUES ($1, $2, $3, $4, 'WORKER', $5, $6, $7, $8, $9, $10, $11)
         RETURNING id`,
        [
          w.name,
          w.email,
          w.phone,
          passwordHash,
          w.city,
          w.pincode,
          w.lat,
          w.lng,
          w.verified,
          w.rating,
          w.reviews,
        ]
      );
      const userId = res.rows[0].id;
      workerIds.push(userId);
      await client.query(
        `INSERT INTO worker_profiles (user_id, primary_trade, skills, daily_wage_min, experience_years, bio, available_today, completed_shifts)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [userId, w.trade, w.skills, w.wage, w.exp, w.bio, w.available, w.completed]
      );
    }

    // 3. Seed Open Shifts / Jobs
    const today = new Date();
    const fmtDate = (offsetDays: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() + offsetDays);
      return d.toISOString().slice(0, 10);
    };

    const jobsData = [
      {
        employerIdx: 0,
        title: 'Commercial Office DB Panel & 3-Phase Wiring',
        description:
          'Need experienced electricians for commercial floor wiring, MCB distribution board dressing, and earthing check in Gachibowli IT corridor.',
        trade: 'Electrician',
        skills: ['wiring', 'mcb-panel', 'three-phase'],
        wage: 950,
        needed: 3,
        hired: 1,
        date: fmtDate(1),
        days: 2,
        hours: '09:00 AM - 06:00 PM',
        city: 'Hyderabad',
        locality: 'Gachibowli',
        pincode: '500032',
        lat: 17.4401,
        lng: 78.3489,
      },
      {
        employerIdx: 1,
        title: 'Apartment Bathroom CPVC Pipeline & Mixer Fitting',
        description:
          'Urgent requirement for 2 skilled plumbers to fix concealed CPVC leaks and install 6 wall mixers at Madhapur residential block.',
        trade: 'Plumber',
        skills: ['cpvc-piping', 'bathroom-fitting', 'leak-repair'],
        wage: 850,
        needed: 2,
        hired: 0,
        date: fmtDate(1),
        days: 1,
        hours: '09:30 AM - 05:30 PM',
        city: 'Hyderabad',
        locality: 'Madhapur',
        pincode: '500081',
        lat: 17.4483,
        lng: 78.3915,
      },
      {
        employerIdx: 0,
        title: 'Floor Vitrified Tiling & Bathroom Waterproofing',
        description:
          'Looking for senior masons for 800 sq.ft vitrified tile laying and balcony waterproofing in Kondapur.',
        trade: 'Mason',
        skills: ['tiling', 'waterproofing', 'plastering'],
        wage: 1050,
        needed: 2,
        hired: 0,
        date: fmtDate(2),
        days: 4,
        hours: '08:30 AM - 05:30 PM',
        city: 'Hyderabad',
        locality: 'Kondapur',
        pincode: '500084',
        lat: 17.4622,
        lng: 78.3568,
      },
      {
        employerIdx: 1,
        title: '2BHK Flat Interior Putty & Emulsion Painting',
        description:
          'Fresh interior repainting for vacant 2BHK apartment in Jubilee Hills. Materials provided on site.',
        trade: 'Painter',
        skills: ['putty', 'interior-painting', 'primer'],
        wage: 800,
        needed: 3,
        hired: 0,
        date: fmtDate(2),
        days: 3,
        hours: '09:00 AM - 06:00 PM',
        city: 'Hyderabad',
        locality: 'Jubilee Hills',
        pincode: '500033',
        lat: 17.4326,
        lng: 78.4071,
      },
      {
        employerIdx: 2,
        title: 'Warehouse Inventory Loading & Pallet Helpers',
        description:
          'Need energetic helpers for morning goods unloading, pallet sorting, and shrink wrapping at Sanathnagar hub.',
        trade: 'Helper',
        skills: ['loading', 'packing', 'material-handling'],
        wage: 650,
        needed: 5,
        hired: 0,
        date: fmtDate(1),
        days: 1,
        hours: '08:00 AM - 05:00 PM',
        city: 'Hyderabad',
        locality: 'Sanathnagar',
        pincode: '500018',
        lat: 17.4563,
        lng: 78.4481,
      },
      {
        employerIdx: 0,
        title: 'Modular Kitchen Hinge & Wardrobe Alignment',
        description:
          'Carpenter required for soft-close hinge adjustment, laminate trimming, and wardrobe sliding channels.',
        trade: 'Carpenter',
        skills: ['modular-kitchen', 'wardrobe', 'plywood'],
        wage: 950,
        needed: 2,
        hired: 0,
        date: fmtDate(3),
        days: 2,
        hours: '09:30 AM - 06:30 PM',
        city: 'Hyderabad',
        locality: 'Kukatpally',
        pincode: '500072',
        lat: 17.4948,
        lng: 78.3996,
      },
      {
        employerIdx: 2,
        title: 'City Goods Delivery Van Driver (8-Hour Shift)',
        description:
          'Need licensed LCV driver for 6 scheduled intra-city electronics deliveries around HITEC City and Banjara Hills.',
        trade: 'Driver',
        skills: ['lcv-driving', 'delivery', 'goods-transport'],
        wage: 900,
        needed: 2,
        hired: 0,
        date: fmtDate(1),
        days: 1,
        hours: '08:30 AM - 04:30 PM',
        city: 'Hyderabad',
        locality: 'HITEC City',
        pincode: '500081',
        lat: 17.4435,
        lng: 78.3772,
      },
      {
        employerIdx: 0,
        title: 'Balcony Safety Grill Arc Welding & Gate Repair',
        description:
          'Fabrication and welding of MS balcony safety grill and main sliding gate roller replacement.',
        trade: 'Welder',
        skills: ['arc-welding', 'grill-fabrication', 'ms-gate'],
        wage: 1000,
        needed: 1,
        hired: 0,
        date: fmtDate(3),
        days: 2,
        hours: '09:00 AM - 06:00 PM',
        city: 'Hyderabad',
        locality: 'Miyapur',
        pincode: '500049',
        lat: 17.4968,
        lng: 78.3614,
      },
    ];

    const jobIds: string[] = [];
    for (const j of jobsData) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO jobs (
          employer_id, title, description, trade_category, required_skills,
          daily_wage, workers_needed, workers_hired, shift_date, duration_days,
          shift_hours, city, locality, pincode, lat, lng, status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'OPEN')
        RETURNING id`,
        [
          employerIds[j.employerIdx],
          j.title,
          j.description,
          j.trade,
          j.skills,
          j.wage,
          j.needed,
          j.hired,
          j.date,
          j.days,
          j.hours,
          j.city,
          j.locality,
          j.pincode,
          j.lat,
          j.lng,
        ]
      );
      jobIds.push(res.rows[0].id);
    }

    // 4. Seed one active HIRED booking (with OTP ready to test check-in!) + one COMPLETED historical shift with wage entry & review
    await client.query(
      `INSERT INTO applications (job_id, worker_id, status, cover_note, agreed_daily_wage, checkin_otp)
       VALUES ($1, $2, 'HIRED', 'Available with full electrician toolkit and multimeter.', 950, '4829')`,
      [jobIds[0], workerIds[0]]
    );

    const completedJobRes = await client.query<{ id: string }>(
      `INSERT INTO jobs (
        employer_id, title, description, trade_category, required_skills,
        daily_wage, workers_needed, workers_hired, shift_date, duration_days,
        shift_hours, city, locality, pincode, lat, lng, status
      ) VALUES ($1, 'Villa Inverter & Backup Wiring Setup', 'Installed 5kVA inverter and dedicated backup circuit.',
        'Electrician', ARRAY['inverter', 'wiring'], 900, 1, 1, $2, 2, '09:00 AM - 06:00 PM',
        'Hyderabad', 'Madhapur', '500081', 17.4483, 78.3915, 'COMPLETED')
      RETURNING id`,
      [employerIds[1], fmtDate(-4)]
    );

    const completedAppRes = await client.query<{ id: string }>(
      `INSERT INTO applications (
        job_id, worker_id, status, cover_note, agreed_daily_wage, checkin_otp, checked_in_at, completed_at
      ) VALUES ($1, $2, 'COMPLETED', 'Done similar villa backups last week.', 900, '7314', NOW() - INTERVAL '4 days', NOW() - INTERVAL '2 days')
      RETURNING id`,
      [completedJobRes.rows[0].id, workerIds[0]]
    );

    await client.query(
      `INSERT INTO wage_entries (
        application_id, job_id, worker_id, employer_id, days_worked, base_amount, bonus_amount, total_amount, payment_status, payment_reference, paid_at
      ) VALUES ($1, $2, $3, $4, 2, 1800, 150, 1950, 'PAID', 'UPI-FW-883921', NOW() - INTERVAL '2 days')`,
      [completedAppRes.rows[0].id, completedJobRes.rows[0].id, workerIds[0], employerIds[1]]
    );

    await client.query(
      `INSERT INTO reviews (application_id, reviewer_id, reviewee_id, rating, comment)
       VALUES ($1, $2, $3, 5, 'Very punctual, neat wiring work, completed ahead of schedule.')`,
      [completedAppRes.rows[0].id, employerIds[1], workerIds[0]]
    );

    await client.query(
      `INSERT INTO notifications (user_id, type, title, message, metadata)
       VALUES ($1, 'HIRED', 'You are hired for tomorrow''s shift!', 'Sri Sai Infra & Interiors hired you for Commercial Office DB Panel & 3-Phase Wiring. Check-in OTP: 4829', $2::jsonb)`,
      [workerIds[0], JSON.stringify({ jobId: jobIds[0], otp: '4829' })]
    );
  });

  console.log('Seeded realistic Find Worker marketplace data successfully.');
}

if (require.main === module) {
  seed()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}
