import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, IndianRupee, MapPin, Search, Star } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { TRADES } from '../i18n/translations';
import { WorkerCardItem } from '../types';
import { getTradeIcon, VerifiedBadge } from '../components/TradeBadge';

interface WorkersResponse {
  items: WorkerCardItem[];
  total: number;
  meta: { latencyMs: number };
}

const AVATAR_COLORS = [
  'from-orange-500 to-amber-600',
  'from-emerald-500 to-teal-600',
  'from-indigo-500 to-blue-600',
  'from-rose-500 to-pink-600',
];

export const FindWorkersPage: React.FC = () => {
  const [q, setQ] = useState('');
  const [trade, setTrade] = useState('ALL');
  const [maxWage, setMaxWage] = useState(1200);
  const [availableToday, setAvailableToday] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const { user } = useAuth();
  const { t } = useLang();

  const lat = user?.lat ?? 17.4401;
  const lng = user?.lng ?? 78.3489;

  const qs = new URLSearchParams({
    ...(q.trim() ? { q: q.trim() } : {}),
    ...(trade !== 'ALL' ? { trade } : {}),
    maxWage: String(maxWage),
    availableToday: String(availableToday),
    verifiedOnly: String(verifiedOnly),
    lat: String(lat),
    lng: String(lng),
  }).toString();

  const { data, isLoading } = useQuery<WorkersResponse>({
    queryKey: ['workers', qs],
    queryFn: () => apiRequest<WorkersResponse>(`/workers?${qs}`),
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search workers by name, trade, or skill..."
              className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-3 pl-10 pr-4 text-sm outline-none focus:border-orange-500 focus:bg-white"
            />
          </div>
          <select
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            className="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm font-semibold"
          >
            <option value="ALL">{t('allTrades')}</option>
            {TRADES.map((tr) => (
              <option key={tr} value={tr}>
                {tr}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-6 border-t border-stone-100 pt-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600">Max Daily Rate:</span>
            <input
              type="range"
              min={500}
              max={1500}
              step={50}
              value={maxWage}
              onChange={(e) => setMaxWage(Number(e.target.value))}
              className="accent-orange-600"
            />
            <span className="rounded-full bg-orange-50 px-2.5 py-0.5 font-bold text-orange-700">
              ≤ ₹{maxWage}
            </span>
          </div>

          <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={availableToday}
              onChange={(e) => setAvailableToday(e.target.checked)}
              className="h-4 w-4 accent-orange-600"
            />
            {t('availableToday')}
          </label>

          <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="h-4 w-4 accent-orange-600"
            />
            {t('verifiedOnly')}
          </label>

          {data && (
            <span className="ml-auto text-[11px] font-semibold text-slate-500">
              {data.total} workers · {data.meta.latencyMs}ms
            </span>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-3xl bg-stone-200" />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data?.items.map((w, idx) => {
            const initials = w.name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <div key={w.id} className="wf-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1 text-xs font-bold text-slate-800">
                      {getTradeIcon(w.primary_trade)}
                      {w.primary_trade}
                    </span>
                    {w.available_today ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        {t('availableToday')}
                      </span>
                    ) : (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                        Busy
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${
                        AVATAR_COLORS[idx % AVATAR_COLORS.length]
                      } text-sm font-extrabold text-white shadow-sm`}
                    >
                      {initials}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{w.name}</h3>
                        {w.is_verified && <VerifiedBadge />}
                      </div>
                      <p className="mt-0.5 flex items-center gap-2.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-500" />
                          {Number(w.avg_rating || 0).toFixed(1)} ({w.total_reviews})
                        </span>
                        <span>{w.experience_years} yrs</span>
                        <span>{w.completed_shifts} shifts</span>
                      </p>
                    </div>
                  </div>

                  {w.bio && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {w.bio}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {w.skills.slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="rounded-lg bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-3.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <IndianRupee className="h-3.5 w-3.5" />
                    ₹{w.daily_wage_min}/day
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {w.city}
                    {w.distance_km != null ? ` (${w.distance_km} km)` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
