import crypto from 'crypto';
import { query } from '../config/db';
import { cache } from '../config/cache';

export interface JobSearchParams {
  q?: string;
  trade?: string;
  city?: string;
  minWage?: number;
  maxWage?: number;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
  verifiedOnly?: boolean;
  sort?: 'relevance' | 'wage_desc' | 'distance' | 'newest';
  page?: number;
  limit?: number;
  workerId?: string;
}

export interface WorkerSearchParams {
  q?: string;
  trade?: string;
  city?: string;
  maxWage?: number;
  availableToday?: boolean;
  verifiedOnly?: boolean;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
  page?: number;
  limit?: number;
}

function cacheKey(prefix: string, obj: object): string {
  const hash = crypto.createHash('sha1').update(JSON.stringify(obj)).digest('hex');
  return `${prefix}:${hash}`;
}

function haversineExpr(latParam: string, lngParam: string, alias: string): string {
  return `(
    6371 * acos(
      LEAST(1.0, GREATEST(-1.0,
        cos(radians(${latParam})) * cos(radians(${alias}.lat)) *
        cos(radians(${alias}.lng) - radians(${lngParam})) +
        sin(radians(${latParam})) * sin(radians(${alias}.lat))
      ))
    )
  )`;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export async function searchJobs(params: JobSearchParams) {
  const start = performance.now();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 12));
  const offset = (page - 1) * limit;

  // Cache public search results (without per-user saved flag) or keyed cleanly
  const key = cacheKey('jobs:search', { ...params, workerId: undefined, page, limit });
  const cached = await cache.get<{ items: Record<string, unknown>[]; total: number }>(key);
  if (cached && !params.workerId) {
    return {
      ...cached,
      page,
      limit,
      meta: {
        latencyMs: Number((performance.now() - start).toFixed(2)),
        cacheHit: true,
        cacheMode: cache.mode,
      },
    };
  }

  const values: unknown[] = [];
  const conditions: string[] = [`j.status = 'OPEN'`, `j.workers_hired < j.workers_needed`];
  const hasGeo = isFiniteNum(params.lat) && isFiniteNum(params.lng);

  let rankExpr = '0::real';
  if (params.q && params.q.trim().length > 0) {
    values.push(params.q.trim());
    const qIdx = values.length;
    conditions.push(
      `(j.search_vector @@ websearch_to_tsquery('english', $${qIdx}) OR j.locality ILIKE '%' || $${qIdx} || '%' OR j.trade_category ILIKE '%' || $${qIdx} || '%')`
    );
    rankExpr = `ts_rank(j.search_vector, websearch_to_tsquery('english', $${qIdx}))`;
  }

  if (params.trade && params.trade !== 'ALL') {
    values.push(params.trade);
    conditions.push(`LOWER(j.trade_category) = LOWER($${values.length})`);
  }

  if (params.city && params.city.trim().length > 0) {
    values.push(params.city.trim());
    conditions.push(`LOWER(j.city) = LOWER($${values.length})`);
  }

  if (isFiniteNum(params.minWage)) {
    values.push(params.minWage);
    conditions.push(`j.daily_wage >= $${values.length}`);
  }

  if (isFiniteNum(params.maxWage)) {
    values.push(params.maxWage);
    conditions.push(`j.daily_wage <= $${values.length}`);
  }

  if (params.verifiedOnly) {
    conditions.push(`u.is_verified = TRUE`);
  }

  let distanceExpr = 'NULL::double precision';
  let geoParamsBound = false;
  if (hasGeo && isFiniteNum(params.maxDistanceKm) && params.maxDistanceKm > 0) {
    values.push(params.lat, params.lng);
    const latIdx = values.length - 1;
    const lngIdx = values.length;
    distanceExpr = haversineExpr(`$${latIdx}`, `$${lngIdx}`, 'j');
    geoParamsBound = true;
    values.push(params.maxDistanceKm);
    conditions.push(`j.lat IS NOT NULL AND j.lng IS NOT NULL AND ${distanceExpr} <= $${values.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM jobs j
    JOIN users u ON u.id = j.employer_id
    ${whereClause}
  `;

  const countRes = await query<{ total: number }>(countSql, values);
  const total = countRes.rows[0]?.total ?? 0;

  if (hasGeo && !geoParamsBound) {
    values.push(params.lat, params.lng);
    distanceExpr = haversineExpr(`$${values.length - 1}`, `$${values.length}`, 'j');
  }

  let orderBy = 'j.created_at DESC';
  if (params.sort === 'wage_desc') {
    orderBy = 'j.daily_wage DESC, j.created_at DESC';
  } else if (params.sort === 'distance' && hasGeo) {
    orderBy = 'distance_km ASC NULLS LAST, j.daily_wage DESC';
  } else if (params.sort === 'relevance' && params.q) {
    orderBy = 'relevance_score DESC, j.created_at DESC';
  }

  let savedSelect = 'FALSE AS is_saved, NULL::text AS my_application_status';
  if (params.workerId) {
    values.push(params.workerId);
    const wIdx = values.length;
    savedSelect = `
      EXISTS(SELECT 1 FROM saved_jobs sj WHERE sj.job_id = j.id AND sj.worker_id = $${wIdx}) AS is_saved,
      (SELECT a.status FROM applications a WHERE a.job_id = j.id AND a.worker_id = $${wIdx} LIMIT 1) AS my_application_status
    `;
  }

  values.push(limit, offset);
  const limitIdx = values.length - 1;
  const offsetIdx = values.length;

  const dataSql = `
    SELECT
      j.id, j.employer_id, j.title, j.description, j.trade_category, j.required_skills,
      j.daily_wage, j.workers_needed, j.workers_hired, j.shift_date, j.duration_days,
      j.shift_hours, j.city, j.locality, j.pincode, j.lat, j.lng, j.status, j.created_at,
      u.name AS employer_name, u.is_verified AS employer_verified, u.avg_rating AS employer_rating,
      ep.company_name,
      ROUND((${distanceExpr})::numeric, 1) AS distance_km,
      ${rankExpr} AS relevance_score,
      ${savedSelect}
    FROM jobs j
    JOIN users u ON u.id = j.employer_id
    LEFT JOIN employer_profiles ep ON ep.user_id = u.id
    ${whereClause}
    ORDER BY ${orderBy}
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const dataRes = await query(dataSql, values);
  const payload = { items: dataRes.rows, total };

  if (!params.workerId) {
    await cache.set(key, payload, 30);
  }

  return {
    ...payload,
    page,
    limit,
    meta: {
      latencyMs: Number((performance.now() - start).toFixed(2)),
      cacheHit: false,
      cacheMode: cache.mode,
    },
  };
}

export async function searchWorkers(params: WorkerSearchParams) {
  const start = performance.now();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 12));
  const offset = (page - 1) * limit;

  const values: unknown[] = [];
  const conditions: string[] = [`u.role = 'WORKER'`];
  const hasGeo = isFiniteNum(params.lat) && isFiniteNum(params.lng);

  if (params.q && params.q.trim().length > 0) {
    values.push(params.q.trim());
    const qIdx = values.length;
    conditions.push(
      `(wp.search_vector @@ websearch_to_tsquery('english', $${qIdx}) OR u.name ILIKE '%' || $${qIdx} || '%' OR wp.primary_trade ILIKE '%' || $${qIdx} || '%')`
    );
  }

  if (params.trade && params.trade !== 'ALL') {
    values.push(params.trade);
    conditions.push(`LOWER(wp.primary_trade) = LOWER($${values.length})`);
  }

  if (params.city && params.city.trim().length > 0) {
    values.push(params.city.trim());
    conditions.push(`LOWER(u.city) = LOWER($${values.length})`);
  }

  if (isFiniteNum(params.maxWage)) {
    values.push(params.maxWage);
    conditions.push(`wp.daily_wage_min <= $${values.length}`);
  }

  if (params.availableToday) {
    conditions.push(`wp.available_today = TRUE`);
  }

  if (params.verifiedOnly) {
    conditions.push(`u.is_verified = TRUE`);
  }

  let distanceExpr = 'NULL::double precision';
  let geoParamsBound = false;
  if (hasGeo && isFiniteNum(params.maxDistanceKm) && params.maxDistanceKm > 0) {
    values.push(params.lat, params.lng);
    const latIdx = values.length - 1;
    const lngIdx = values.length;
    distanceExpr = haversineExpr(`$${latIdx}`, `$${lngIdx}`, 'u');
    geoParamsBound = true;
    values.push(params.maxDistanceKm);
    conditions.push(`u.lat IS NOT NULL AND u.lng IS NOT NULL AND ${distanceExpr} <= $${values.length}`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countRes = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM users u
     JOIN worker_profiles wp ON wp.user_id = u.id
     ${whereClause}`,
    values
  );

  if (hasGeo && !geoParamsBound) {
    values.push(params.lat, params.lng);
    distanceExpr = haversineExpr(`$${values.length - 1}`, `$${values.length}`, 'u');
  }

  values.push(limit, offset);
  const limitIdx = values.length - 1;
  const offsetIdx = values.length;

  const dataRes = await query(
    `SELECT u.id, u.name, u.city, u.pincode, u.is_verified, u.avg_rating, u.total_reviews,
            wp.primary_trade, wp.skills, wp.daily_wage_min, wp.experience_years, wp.bio,
            wp.available_today, wp.completed_shifts,
            ROUND((${distanceExpr})::numeric, 1) AS distance_km
     FROM users u
     JOIN worker_profiles wp ON wp.user_id = u.id
     ${whereClause}
     ORDER BY wp.available_today DESC, u.avg_rating DESC, wp.completed_shifts DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    values
  );

  return {
    items: dataRes.rows,
    total: countRes.rows[0]?.total ?? 0,
    page,
    limit,
    meta: {
      latencyMs: Number((performance.now() - start).toFixed(2)),
      cacheMode: cache.mode,
    },
  };
}

/**
 * Smart Match: Ranks top available workers for an employer's specific job
 * based on trade match, skill overlap, rating, wage fit, and geo proximity.
 */
export async function getSmartMatchedWorkers(jobId: string) {
  const jobRes = await query<{
    id: string;
    trade_category: string;
    required_skills: string[];
    daily_wage: number;
    city: string;
    lat: number | null;
    lng: number | null;
  }>(
    `SELECT id, trade_category, required_skills, daily_wage, city, lat, lng
     FROM jobs WHERE id = $1`,
    [jobId]
  );

  if (jobRes.rowCount === 0) return [];
  const job = jobRes.rows[0];

  const lat = job.lat ?? 17.4401;
  const lng = job.lng ?? 78.3489;

  const res = await query(
    `SELECT u.id, u.name, u.city, u.is_verified, u.avg_rating, u.total_reviews,
            wp.primary_trade, wp.skills, wp.daily_wage_min, wp.experience_years,
            wp.available_today, wp.completed_shifts,
            ROUND((6371 * acos(LEAST(1.0, GREATEST(-1.0,
              cos(radians($1)) * cos(radians(COALESCE(u.lat, $1))) *
              cos(radians(COALESCE(u.lng, $2)) - radians($2)) +
              sin(radians($1)) * sin(radians(COALESCE(u.lat, $1)))
            ))))::numeric, 1) AS distance_km,
            (
              (CASE WHEN LOWER(wp.primary_trade) = LOWER($3) THEN 50 ELSE 0 END) +
              (CASE WHEN wp.available_today THEN 20 ELSE 0 END) +
              (CASE WHEN wp.daily_wage_min <= $4 THEN 15 ELSE 0 END) +
              (COALESCE(array_length(ARRAY(SELECT unnest(wp.skills) INTERSECT SELECT unnest($5::text[])), 1), 0) * 10) +
              (u.avg_rating * 4)
            )::int AS match_score
     FROM users u
     JOIN worker_profiles wp ON wp.user_id = u.id
     WHERE u.role = 'WORKER'
       AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.job_id = $6 AND a.worker_id = u.id)
     ORDER BY match_score DESC, distance_km ASC
     LIMIT 6`,
    [lat, lng, job.trade_category, job.daily_wage, job.required_skills, job.id]
  );

  return res.rows;
}
