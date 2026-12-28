import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  IndianRupee,
  KeyRound,
  Plus,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { TRADES } from '../i18n/translations';
import { ApplicationItem, JobItem, WageEntry, WorkerCardItem } from '../types';
import { StatusBadge, VerifiedBadge } from '../components/TradeBadge';

export const EmployerDashboard: React.FC = () => {
  const { user, showToast } = useAuth();
  const { t } = useLang();
  const queryClient = useQueryClient();

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [showPostModal, setShowPostModal] = useState(false);

  // Post Shift form state
  const [title, setTitle] = useState('');
  const [tradeCategory, setTradeCategory] = useState<string>('Electrician');
  const [description, setDescription] = useState('');
  const [skillsText, setSkillsText] = useState('wiring, mcb-panel');
  const [dailyWage, setDailyWage] = useState(900);
  const [workersNeeded, setWorkersNeeded] = useState(2);
  const [durationDays, setDurationDays] = useState(1);
  const [shiftDate, setShiftDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [city, setCity] = useState('Hyderabad');
  const [locality, setLocality] = useState('Madhapur');

  const { data: myJobsData } = useQuery<{ items: JobItem[] }>({
    queryKey: ['employer-jobs', user?.id],
    queryFn: () => apiRequest<{ items: JobItem[] }>('/jobs/mine'),
  });

  const activeJobId = selectedJobId || myJobsData?.items[0]?.id || null;

  const { data: applicantsData } = useQuery<{ items: ApplicationItem[] }>({
    queryKey: ['job-applicants', activeJobId],
    enabled: Boolean(activeJobId),
    queryFn: () => apiRequest<{ items: ApplicationItem[] }>(`/bookings/jobs/${activeJobId}/applicants`),
  });

  const { data: smartMatchData } = useQuery<{ items: WorkerCardItem[] }>({
    queryKey: ['smart-matches', activeJobId],
    enabled: Boolean(activeJobId),
    queryFn: () => apiRequest<{ items: WorkerCardItem[] }>(`/jobs/${activeJobId}/smart-matches`),
  });

  const { data: wagesData } = useQuery<{ items: WageEntry[] }>({
    queryKey: ['employer-wages', user?.id],
    queryFn: () => apiRequest<{ items: WageEntry[] }>('/bookings/employer/wages'),
  });

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ job: JobItem }>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title,
          tradeCategory,
          description,
          requiredSkills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          dailyWage: Number(dailyWage),
          workersNeeded: Number(workersNeeded),
          durationDays: Number(durationDays),
          shiftDate,
          city,
          locality,
        }),
      });
      showToast('Shift posted & matching workers notified!');
      setShowPostModal(false);
      setTitle('');
      setDescription('');
      setSelectedJobId(res.job.id);
      queryClient.invalidateQueries({ queryKey: ['employer-jobs'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post shift');
    }
  };

  const runAction = async (url: string, successMsg: string, body?: object) => {
    try {
      await apiRequest(url, {
        method: 'POST',
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      showToast(successMsg);
      queryClient.invalidateQueries({ queryKey: ['employer-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      queryClient.invalidateQueries({ queryKey: ['smart-matches'] });
      queryClient.invalidateQueries({ queryKey: ['employer-wages'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {user?.company_name || user?.name} · Employer Console
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {user?.city} · {user?.total_hires ?? 0} total hires · Rating{' '}
            {Number(user?.avg_rating || 0).toFixed(1)} ★
          </p>
        </div>

        <button
          onClick={() => setShowPostModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          {t('postNewShift')}
        </button>
      </div>

      {/* Main Split: Posted Shifts + Applicants / Smart Match */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Shifts */}
        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Your Shifts ({myJobsData?.items.length ?? 0})
          </h2>
          {myJobsData?.items.map((job) => (
            <button
              key={job.id}
              onClick={() => setSelectedJobId(job.id)}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                activeJobId === job.id
                  ? 'border-orange-500 bg-orange-50/50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-orange-700">{job.trade_category}</span>
                <StatusBadge status={job.status} />
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">{job.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {job.locality} · ₹{job.daily_wage}/day · {job.workers_hired}/{job.workers_needed} hired
              </p>
            </button>
          ))}
        </div>

        {/* Right: Applicants & Smart Matches */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Shift Applicants & Bookings</h2>
            {!activeJobId ? (
              <p className="mt-3 text-xs text-slate-500">Post or select a shift to manage applicants.</p>
            ) : applicantsData?.items.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No applicants yet. Use Smart Worker Matches below to invite & hire directly!
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {applicantsData?.items.map((app) => (
                  <div
                    key={app.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{app.worker_name}</span>
                        {app.worker_verified && <VerifiedBadge />}
                        <StatusBadge status={app.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {app.primary_trade} · {app.experience_years} yrs · ★{' '}
                        {Number(app.worker_rating || 0).toFixed(1)} · ₹{app.agreed_daily_wage}/day
                      </p>
                      {app.cover_note && (
                        <p className="mt-1 text-xs italic text-slate-600">"{app.cover_note}"</p>
                      )}
                      {app.status === 'HIRED' && app.checkin_otp && (
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                          <KeyRound className="h-3.5 w-3.5" />
                          Shift Start OTP: {app.checkin_otp}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {app.status === 'APPLIED' && (
                        <button
                          onClick={() =>
                            runAction(`/bookings/applications/${app.id}/shortlist`, 'Worker shortlisted!')
                          }
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          {t('shortlist')}
                        </button>
                      )}
                      {['APPLIED', 'SHORTLISTED'].includes(app.status) && (
                        <button
                          onClick={() =>
                            runAction(
                              `/bookings/applications/${app.id}/hire`,
                              'Worker hired safely (slot locked) & OTP generated!'
                            )
                          }
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                        >
                          {t('hireWorker')}
                        </button>
                      )}
                      {['HIRED', 'CHECKED_IN'].includes(app.status) && (
                        <button
                          onClick={() =>
                            runAction(
                              `/bookings/applications/${app.id}/complete`,
                              'Shift completed & wage recorded!',
                              { bonusAmount: 0 }
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t('completeShift')}
                        </button>
                      )}
                      {app.status === 'COMPLETED' && app.payment_status === 'PENDING' && app.wage_id && (
                        <button
                          onClick={() =>
                            runAction(`/bookings/wages/${app.wage_id}/mark-paid`, 'Wage marked paid!', {})
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                          {t('markPaid')} (₹{app.wage_total})
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Smart Worker Matches */}
          {activeJobId && smartMatchData && smartMatchData.items.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-orange-600" />
                <h2 className="text-base font-bold text-slate-900">{t('smartMatches')}</h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Ranked automatically by trade, skill overlap, availability, rating, and distance
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {smartMatchData.items.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">{w.name}</span>
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          {w.match_score} pts
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {w.primary_trade} · ₹{w.daily_wage_min}/d · {w.distance_km} km ·{' '}
                        <Star className="inline h-3 w-3 fill-amber-500 text-amber-500" />{' '}
                        {Number(w.avg_rating || 0).toFixed(1)}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        runAction(
                          `/bookings/jobs/${activeJobId}/invite-hire`,
                          `Invited & hired ${w.name}!`,
                          { workerId: w.id }
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Instant Hire
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Employer Wage Payouts Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Employer Wage Payout Ledger</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Worker</th>
                <th className="py-2 pr-4">Shift</th>
                <th className="py-2 pr-4">Days</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wagesData?.items.map((w) => (
                <tr key={w.id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{w.worker_name}</td>
                  <td className="py-3 pr-4 text-slate-600">{w.job_title}</td>
                  <td className="py-3 pr-4">{w.days_worked}</td>
                  <td className="py-3 pr-4 font-bold">₹{w.total_amount}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={w.payment_status} />
                  </td>
                  <td className="py-3">
                    {w.payment_status === 'PENDING' ? (
                      <button
                        onClick={() =>
                          runAction(`/bookings/wages/${w.id}/mark-paid`, 'Payment marked paid!', {})
                        }
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white"
                      >
                        {t('markPaid')}
                      </button>
                    ) : (
                      <span className="text-slate-500">{w.payment_reference}</span>
                    )}
                  </td>
                </tr>
              ))}
              {wagesData?.items.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No wage entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Post New Shift Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateJob}
            className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">{t('postNewShift')}</h3>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Shift Title (e.g. 2BHK Electrical Wiring & Switches)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={tradeCategory}
                onChange={(e) => setTradeCategory(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {TRADES.map((tr) => (
                  <option key={tr} value={tr}>
                    {tr}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe scope of work, tools provided, site details..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm"
            />
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Required skills (comma separated)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Daily Wage (₹)</label>
                <input
                  type="number"
                  required
                  value={dailyWage}
                  onChange={(e) => setDailyWage(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Workers Needed</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={workersNeeded}
                  onChange={(e) => setWorkersNeeded(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Days</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Locality (e.g. Madhapur)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-bold text-white"
              >
                Publish Shift
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
