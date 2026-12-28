import { pool } from '../src/config/db';
import { searchJobs } from '../src/services/search.service';

async function runBenchmark() {
  const iterations = 25;

  // 1. Measure naive unindexed ILIKE scan (simulating baseline before GIN tsvector + cache)
  const naiveTimings: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    await pool.query(
      `SELECT j.id, j.title, j.daily_wage
       FROM jobs j
       WHERE j.status = 'OPEN'
         AND (j.title ILIKE '%wiring%' OR j.description ILIKE '%wiring%' OR j.locality ILIKE '%gachibowli%')
       ORDER BY j.created_at DESC
       LIMIT 12`
    );
    naiveTimings.push(performance.now() - start);
  }

  // 2. Measure GIN tsvector + composite filter + Redis/Memory Cache
  const optimizedTimings: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const res = await searchJobs({
      q: 'wiring',
      trade: 'Electrician',
      lat: 17.4401,
      lng: 78.3489,
      maxDistanceKm: 25,
      sort: 'relevance',
    });
    optimizedTimings.push(res.meta.latencyMs);
  }

  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const naiveAvg = avg(naiveTimings);
  const optAvg = avg(optimizedTimings);
  const reductionPct = (((naiveAvg - optAvg) / naiveAvg) * 100).toFixed(1);

  console.log('\n=== Find Worker Search Benchmark ===');
  console.log(`Iterations: ${iterations}`);
  console.log(`Baseline (ILIKE full scan): ${naiveAvg.toFixed(2)} ms avg`);
  console.log(`Optimized (GIN tsvector + Cache): ${optAvg.toFixed(2)} ms avg`);
  console.log(`Search latency reduction: ${reductionPct}%`);

  const explain = await pool.query(
    `EXPLAIN ANALYZE
     SELECT id, title FROM jobs
     WHERE status = 'OPEN' AND search_vector @@ websearch_to_tsquery('english', 'wiring')
     LIMIT 12`
  );
  console.log('\nPostgreSQL Query Plan:');
  for (const row of explain.rows) {
    console.log(' ', row['QUERY PLAN']);
  }

  await pool.end();
}

runBenchmark().catch(async (err) => {
  console.error('Benchmark failed:', err);
  await pool.end();
  process.exit(1);
});
