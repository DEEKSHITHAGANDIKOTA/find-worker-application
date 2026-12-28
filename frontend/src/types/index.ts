export type UserRole = 'WORKER' | 'EMPLOYER' | 'ADMIN';
export type LangCode = 'en' | 'te' | 'hi';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  city: string;
  pincode?: string;
  lat?: number;
  lng?: number;
  preferred_lang: LangCode;
  is_verified: boolean;
  avg_rating: string | number;
  total_reviews: number;
  // Worker
  primary_trade?: string;
  skills?: string[];
  daily_wage_min?: number;
  experience_years?: number;
  bio?: string;
  available_today?: boolean;
  completed_shifts?: number;
  // Employer
  company_name?: string;
  business_type?: string;
  total_hires?: number;
}

export interface JobItem {
  id: string;
  employer_id: string;
  title: string;
  description: string;
  trade_category: string;
  required_skills: string[];
  daily_wage: number;
  workers_needed: number;
  workers_hired: number;
  shift_date: string;
  duration_days: number;
  shift_hours: string;
  city: string;
  locality: string;
  pincode?: string;
  status: 'OPEN' | 'FILLED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  employer_name: string;
  employer_verified: boolean;
  employer_rating: string | number;
  company_name?: string;
  distance_km?: number | string | null;
  is_saved?: boolean;
  my_application_status?: string | null;
  pending_applicants?: number;
  active_workers?: number;
}

export interface WorkerCardItem {
  id: string;
  name: string;
  city: string;
  is_verified: boolean;
  avg_rating: string | number;
  total_reviews: number;
  primary_trade: string;
  skills: string[];
  daily_wage_min: number;
  experience_years: number;
  bio?: string;
  available_today: boolean;
  completed_shifts: number;
  distance_km?: number | string | null;
  match_score?: number;
}

export interface ApplicationItem {
  id: string;
  job_id: string;
  worker_id: string;
  status: 'APPLIED' | 'SHORTLISTED' | 'HIRED' | 'CHECKED_IN' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';
  cover_note: string;
  agreed_daily_wage: number;
  checkin_otp?: string;
  checked_in_at?: string;
  completed_at?: string;
  title?: string;
  trade_category?: string;
  shift_date?: string;
  duration_days?: number;
  shift_hours?: string;
  city?: string;
  locality?: string;
  employer_name?: string;
  company_name?: string;
  worker_name?: string;
  worker_phone?: string;
  worker_city?: string;
  worker_verified?: boolean;
  worker_rating?: string | number;
  primary_trade?: string;
  experience_years?: number;
  wage_id?: string;
  payment_status?: 'PENDING' | 'PAID';
  wage_total?: number;
  has_reviewed?: boolean;
}

export interface WageEntry {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string;
  shift_date: string;
  days_worked: number;
  base_amount: number;
  bonus_amount: number;
  total_amount: number;
  payment_status: 'PENDING' | 'PAID';
  payment_reference?: string;
  paid_at?: string;
  employer_name?: string;
  company_name?: string;
  worker_name?: string;
  worker_phone?: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
