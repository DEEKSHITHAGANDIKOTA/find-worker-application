import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  Clock,
  IndianRupee,
  Layers,
  MapPin,
  Search,
  Star,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { TRADES } from '../i18n/translations';
import { JobItem } from '../types';
import { getTradeIcon, StatusBadge, VerifiedBadge } from '../components/TradeBadge';

interface JobsResponse {
  items: JobItem[];
  total: number;
  meta: {
    latencyMs: number;
    cacheHit: boolean;
    cacheMode: string;
  };
}

export const FindJobsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [trade, setTrade] = useState(searchParams.get('trade') || 'ALL');
  const [minWage, setMinWage] = useState(500);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(25);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sort, setSort] = useState<'newest' | 'wage_desc' | 'distance'>('newest');
  const [applyTarget, setApplyTarget] = useState<JobItem | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [applying, setApplying] = useState(false);

  const { user, showToast } = useAuth();
  const { t } = useLang();
  const queryClient = useQueryClient();

  const lat = user?.lat ?? 17.4401;
  const lng = user?.lng ?? 78.3489;

  const queryString = new URLSearchParams({
    ...(q.trim() ? { q: q.trim() } : {}),
    ...(trade !== 'ALL' ? { trade } : {}),
    minWage: String(minWage),
    lat: String(lat),
    lng: String(lng),
    maxDistanceKm: String(maxDistanceKm),
    verifiedOnly: String(verifiedOnly),
    sort,
  }).toString();

  const { data, isLoading } = useQuery<JobsResponse>({
    queryKey: ['jobs', queryString, user?.id],
    queryFn: () => apiRequest<JobsResponse>(`/jobs?${queryString}`),
  });

  const handleToggleSave = async (jobId: string) => {
    if (!user || user.role !== 'WORKER') {
      showToast('Sign in as a Worker to save shifts.');
      return;
    }
    try {
      await apiRequest(`/jobs/${jobId}/save`, { method: 'POST' });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save job');
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    setApplying(true);
    try {
      await apiRequest(`/bookings/jobs/${applyTarget.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          coverNote,
          proposedWage: applyTarget.daily_wage,
        }),
      });
      showToast(`Applied for "${applyTarget.title}"!`);
      setApplyTarget(null);
      setCoverNote('');
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Application failed');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sticky Left Trade Categories Sidebar */}
        <aside className="h-fit rounded-3xl border border-stone-200 bg-white p-4 shadow-sm lg:sticky lg:top-20 lg:col-span-3">
          <p className="mb-3 px-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Browse by Work Type
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
            <button
              type="button"
              onClick={() => setTrade('ALL')}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${
                trade === 'ALL'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-stone-100'
              }`}
            >
              <Layers className="h-4 w-4" />
              {t('allTrades')}
            </button>
            {TRADES.map((tr) => (
              <button
                key={tr}
                type="button"
                onClick={() => setTrade(tr)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  trade === tr
                    ? 'bg-orange-50 font-bold text-orange-700 ring-1 ring-orange-200'
                    : 'text-slate-700 hover:bg-stone-100'
                }`}
              >
                {getTradeIcon(tr)}
                {tr}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-4 border-t border-stone-100 pt-4 text-xs">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="font-semibold text-slate-600">{t('minWage')}</span>
                <span className="font-bold text-orange-700">₹{minWage}+</span>
              </div>
              <input
                type="range"
                min={400}
                max={1200}
                step={50}
                value={minWage}
                onChange={(e) => setMinWage(Number(e.target.value))}
                className="w-full accent-orange-600"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-600">{t('radiusLabel')}</label>
              <select
                value={maxDistanceKm}
                onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 font-semibold text-slate-700"
              >
                <option value={5}>Within 5 km</option>
                <option value={10}>Within 10 km</option>
                <option value={25}>Within 25 km</option>
                <option value={100}>Within 100 km</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 accent-orange-600"
              />
              {t('verifiedOnly')}
            </label>
          </div>
        </aside>

        {/* Main Search + Results Column */}
        <div className="space-y-5 lg:col-span-9">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-orange-500 focus:bg-white"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as 'newest' | 'wage_desc' | 'distance')}
                className="rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-semibold"
              >
                <option value="newest">Newest First</option>
                <option value="wage_desc">Highest Wage</option>
                <option value="distance">Nearest Distance</option>
              </select>
            </div>

            {data?.meta && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Showing <strong>{data.total}</strong> shifts
                  {trade !== 'ALL' ? ` in ${trade}` : ''}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                  <Zap className="h-3 w-3 text-emerald-600" />
                  {data.meta.latencyMs}ms ·{' '}
                  {data.meta.cacheHit
                    ? `Cache HIT (${data.meta.cacheMode})`
                    : 'PostgreSQL GIN Index'}
                </span>
              </div>
            )}
          </div>

          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-56 animate-pulse rounded-3xl bg-stone-200" />
              ))}
            </div>
          ) : data?.items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-12 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No shifts match your current filters. Try choosing "All Trades" or widening distance.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data?.items.map((job) => (
                <div key={job.id} className="wf-card flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                        {getTradeIcon(job.trade_category)}
                        {job.trade_category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {job.employer_verified && <VerifiedBadge />}
                        {user?.role === 'WORKER' && (
                          <button
                            onClick={() => handleToggleSave(job.id)}
                            className={`rounded-lg p-1.5 ${
                              job.is_saved
                                ? 'bg-orange-50 text-orange-600'
                                : 'text-slate-400 hover:bg-stone-100'
                            }`}
                            aria-label="Save shift"
                          >
                            <Bookmark className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="mt-3 text-base font-bold text-slate-900">{job.title}</h3>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {job.company_name || job.employer_name} ·{' '}
                      <span className="inline-flex items-center gap-0.5 text-amber-600">
                        <Star className="h-3 w-3 fill-amber-500" />
                        {Number(job.employer_rating || 0).toFixed(1)}
                      </span>
                    </p>

                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {job.description}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {job.required_skills.slice(0, 4).map((sk) => (
                        <span
                          key={sk}
                          className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 border-t border-stone-100 pt-3">
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <div className="flex items-center gap-1 font-bold text-emerald-700">
                        <IndianRupee className="h-3.5 w-3.5" />
                        ₹{job.daily_wage}/day ({job.duration_days}d)
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {job.locality}
                        {job.distance_km != null ? ` (${job.distance_km} km)` : ''}
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {String(job.shift_date).slice(0, 10)}
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {job.workers_needed - job.workers_hired} slot(s) left
                      </div>
                    </div>

                    <div className="mt-4">
                      {job.my_application_status ? (
                        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2">
                          <span className="text-xs font-semibold text-slate-600">Your Status:</span>
                          <StatusBadge status={job.my_application_status} />
                        </div>
                      ) : user?.role === 'EMPLOYER' ? (
                        <span className="block text-center text-xs font-medium text-slate-400">
                          Sign in as Worker to apply
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            if (!user) {
                              showToast('Please sign in as a Worker to apply.');
                              return;
                            }
                            setApplyTarget(job);
                          }}
                          className="w-full rounded-xl bg-orange-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-orange-700"
                        >
                          {t('applyNow')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Apply Modal */}
      {applyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleApply}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Apply for Shift</h3>
            <p className="mt-1 text-xs text-slate-500">
              {applyTarget.title} · ₹{applyTarget.daily_wage}/day
            </p>
            <textarea
              rows={3}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Briefly mention your relevant tools or experience (optional)..."
              className="mt-4 w-full rounded-xl border border-stone-300 p-3 text-sm outline-none focus:border-orange-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={applying}
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {applying ? 'Submitting...' : 'Confirm Application'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
