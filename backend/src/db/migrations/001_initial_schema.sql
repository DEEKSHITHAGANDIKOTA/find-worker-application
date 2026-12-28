-- 001_initial_schema.sql
-- Versioned schema for Find Worker marketplace with PostgreSQL Full-Text Search (tsvector + GIN)
-- and concurrency-safe shift booking support.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users & RBAC
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  phone VARCHAR(20) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('WORKER', 'EMPLOYER', 'ADMIN')),
  city VARCHAR(80) NOT NULL DEFAULT 'Hyderabad',
  pincode VARCHAR(12),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  preferred_lang VARCHAR(8) NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'te', 'hi')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  avg_rating NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  total_reviews INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Refresh Tokens (for rotation & revocation)
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- 3. Worker Profiles
CREATE TABLE IF NOT EXISTS worker_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  primary_trade VARCHAR(60) NOT NULL,
  skills TEXT[] NOT NULL DEFAULT '{}',
  daily_wage_min INTEGER NOT NULL CHECK (daily_wage_min > 0),
  experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  bio TEXT DEFAULT '',
  available_today BOOLEAN NOT NULL DEFAULT TRUE,
  completed_shifts INTEGER NOT NULL DEFAULT 0,
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(primary_trade, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(bio, '')), 'B')
  ) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_worker_search_gin ON worker_profiles USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_worker_skills_gin ON worker_profiles USING GIN (skills);
CREATE INDEX IF NOT EXISTS idx_worker_filter ON worker_profiles (primary_trade, available_today, daily_wage_min);

-- 4. Employer Profiles
CREATE TABLE IF NOT EXISTS employer_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  company_name VARCHAR(140) NOT NULL,
  business_type VARCHAR(80) NOT NULL DEFAULT 'Contractor',
  gst_or_id VARCHAR(40),
  total_hires INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Jobs / Shifts
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  trade_category VARCHAR(60) NOT NULL,
  required_skills TEXT[] NOT NULL DEFAULT '{}',
  daily_wage INTEGER NOT NULL CHECK (daily_wage > 0),
  workers_needed INTEGER NOT NULL DEFAULT 1 CHECK (workers_needed > 0),
  workers_hired INTEGER NOT NULL DEFAULT 0 CHECK (workers_hired >= 0),
  shift_date DATE NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 1 CHECK (duration_days > 0),
  shift_hours VARCHAR(40) NOT NULL DEFAULT '09:00 AM - 06:00 PM',
  city VARCHAR(80) NOT NULL,
  locality VARCHAR(120) NOT NULL,
  pincode VARCHAR(12),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FILLED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(trade_category, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(locality, '') || ' ' || coalesce(city, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'C')
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_search_gin ON jobs USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_jobs_skills_gin ON jobs USING GIN (required_skills);
CREATE INDEX IF NOT EXISTS idx_jobs_filter ON jobs (status, trade_category, city, daily_wage, shift_date);
CREATE INDEX IF NOT EXISTS idx_jobs_employer ON jobs (employer_id, created_at DESC);

-- 6. Job Applications & Shift Bookings (State Machine + OTP Check-In)
CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'APPLIED'
    CHECK (status IN ('APPLIED', 'SHORTLISTED', 'HIRED', 'CHECKED_IN', 'COMPLETED', 'REJECTED', 'CANCELLED')),
  cover_note TEXT DEFAULT '',
  agreed_daily_wage INTEGER NOT NULL CHECK (agreed_daily_wage > 0),
  checkin_otp VARCHAR(6),
  checked_in_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, worker_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_job_status ON applications (job_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_worker_status ON applications (worker_id, status);

-- 7. Transparent Wage Ledger
CREATE TABLE IF NOT EXISTS wage_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID UNIQUE NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  employer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  days_worked INTEGER NOT NULL DEFAULT 1,
  base_amount INTEGER NOT NULL CHECK (base_amount >= 0),
  bonus_amount INTEGER NOT NULL DEFAULT 0 CHECK (bonus_amount >= 0),
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID')),
  payment_reference VARCHAR(120),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wage_worker ON wage_entries (worker_id, payment_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wage_employer ON wage_entries (employer_id, payment_status, created_at DESC);

-- 8. Mutual Reviews
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (application_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews (reviewee_id, created_at DESC);

-- 9. Saved Jobs (Bookmarks for workers)
CREATE TABLE IF NOT EXISTS saved_jobs (
  worker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (worker_id, job_id)
);

-- 10. Real-Time Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);
