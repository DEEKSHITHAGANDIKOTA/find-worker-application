# Find Worker — Hyperlocal Daily-Wage & Skilled Labor Marketplace

A full-stack, production-grade two-sided marketplace connecting daily-wage & skilled workers (electricians, plumbers, masons, painters, carpenters, helpers, welders, drivers) with local employers.

## Key Engineering Highlights
- **High-Speed Search (PostgreSQL `tsvector` + GIN Index + Redis Caching):** Weighted full-text search across trade, locality, title, and skills combined with Haversine distance filtering (`5km–100km`), composite indexes, and Redis/in-memory TTL caching.
- **Concurrency-Safe Shift Hiring (`SELECT ... FOR UPDATE`):** Prevents slot overbooking under simultaneous hire requests using PostgreSQL ACID row-level locking.
- **4-Digit OTP Shift Check-In & Wage Ledger:** Verified on-site attendance via 4-digit OTP, automated wage calculation (days worked + bonuses), UPI payout reference tracking, and mutual 5-star reviews.
- **Smart Worker Matching:** Ranks nearby available workers for any shift using trade match, skill array intersection, wage fit, rating, and distance.
- **Real-Time Alerts (Socket.IO) & Multilingual UI (EN / తెలుగు / हिंदी):** Live notifications for new matching jobs, shortlisting, hiring OTPs, and payouts.

## Architecture

```mermaid
flowchart LR
  React["React + TypeScript + Tailwind<br/>(EN / TE / HI + TanStack Query)"] -->|REST + JWT| API["Node.js + Express API<br/>(Zod + RBAC + Swagger)"]
  React <-->|WebSocket| Socket["Socket.IO Live Alerts"]
  API -->|ACID Locks + tsvector GIN| PG[("PostgreSQL 16")]
  API -->|TTL Cache| Redis[("Redis / Memory Fallback")]
```

## Quick Start (Local)

### 1. Backend
```bash
cd backend
cp .env.example .env
# Update DATABASE_URL in .env with your PostgreSQL password
npm install
npm run migrate
npm run seed
npm run dev
```
Swagger API Docs: `http://localhost:5000/api-docs`

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
App URL: `http://localhost:5173`

### Demo Credentials (After Seeding)
- **Worker:** `worker@findworker.in` / `Demo@1234`
- **Employer:** `employer@findworker.in` / `Demo@1234`

### 3. Tests & Search Benchmark
```bash
cd backend
npm test          # Vitest + Supertest integration & concurrency lock tests
npm run benchmark # Compares ILIKE full scan vs GIN tsvector + cache + EXPLAIN ANALYZE
```

## Deployment Guide (Free Cloud Stack)
1. **Backend + PostgreSQL on Render:** Push this repo to GitHub and use the included `render.yaml` Blueprint (auto-provisions PostgreSQL + Web Service running `npm install && npm run build` and `npm start`).
2. **Frontend on Vercel:** Import the `frontend` directory on Vercel, set `VITE_API_URL=https://<your-render-api>.onrender.com`, and deploy (`vercel.json` handles SPA routing).
3. **Update CORS:** Set `CLIENT_ORIGIN=https://<your-vercel-app>.vercel.app` in Render environment variables.
