import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  IndianRupee,
  KeyRound,
  Star,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { ApplicationItem, JobItem, WageEntry } from '../types';
import { StatusBadge } from '../components/TradeBadge';

interface WorkerOverview {
  applications: ApplicationItem[];
  wages: WageEntry[];
}

export const WorkerDashboard: React.FC = () => {
  const { user, refreshUser, showToast } = useAuth();
  const { t } = useLang();
  const queryClient = useQueryClient();

  const [otpModalApp, setOtpModalApp] = useState<ApplicationItem | null>(null);
  const [otpValue, setOtpValue] = useState('');
  const [reviewApp, setReviewApp] = useState<ApplicationItem | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const { data, isLoading } = useQuery<WorkerOverview>({
    queryKey: ['worker-overview', user?.id],
    queryFn: () => apiRequest<WorkerOverview>('/bookings/worker/overview'),
  });

  const { data: savedData } = useQuery<{ items: JobItem[] }>({
    queryKey: ['saved-jobs', user?.id],
    queryFn: () => apiRequest<{ items: JobItem[] }>('/jobs/saved'),
  });

  const toggleAvailability = async () => {
    if (!user) return;
    try {
      await apiRequest('/workers/availability', {
        method: 'PATCH',
        body: JSON.stringify({ availableToday: !user.available_today }),
      });
      await refreshUser();
      showToast(
        !user.available_today ? 'You are now visible as Available Today!' : 'Availability paused.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpModalApp) return;
    try {
      await apiRequest(`/bookings/applications/${otpModalApp.id}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ otp: otpValue }),
      });
      showToast('OTP verified! Shift started.');
      setOtpModalApp(null);
      setOtpValue('');
      queryClient.invalidateQueries({ queryKey: ['worker-overview'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid OTP');
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApp) return;
    try {
      await apiRequest(`/bookings/applications/${reviewApp.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      });
      showToast('Review submitted!');
      setReviewApp(null);
      setComment('');
      queryClient.invalidateQueries({ queryKey: ['worker-overview'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed');
    }
  };

  const totalEarned =
    data?.wages.reduce((acc, w) => (w.payment_status === 'PAID' ? acc + w.total_amount : acc), 0) ??
    0;
  const pendingPay =
    data?.wages.reduce(
      (acc, w) => (w.payment_status === 'PENDING' ? acc + w.total_amount : acc),
      0
    ) ?? 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {user?.name} · {user?.primary_trade}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {user?.city} · Rating: {Number(user?.avg_rating || 0).toFixed(1)} ★ ·{' '}
            {user?.completed_shifts ?? 0} completed shifts
          </p>
        </div>

        <button
          onClick={toggleAvailability}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
            user?.available_today
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
          }`}
        >
          {user?.available_today ? (
            <ToggleRight className="h-5 w-5" />
          ) : (
            <ToggleLeft className="h-5 w-5" />
          )}
          {user?.available_today ? t('availableToday') : t('unavailable')}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Active & Applied Shifts</span>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {data?.applications.length ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Total Wages Paid</span>
          <p className="mt-2 flex items-center gap-1 text-2xl font-extrabold text-emerald-700">
            <IndianRupee className="h-5 w-5" />
            {totalEarned}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold text-slate-500">Pending Payouts</span>
          <p className="mt-2 flex items-center gap-1 text-2xl font-extrabold text-amber-600">
            <IndianRupee className="h-5 w-5" />
            {pendingPay}
          </p>
        </div>
      </div>

      {/* My Shifts & OTP Check-In */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">My Shift Bookings & Applications</h2>
        {isLoading ? (
          <p className="mt-4 text-xs text-slate-400">Loading shifts...</p>
        ) : data?.applications.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No applications yet. Visit Find Shifts to apply!
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {data?.applications.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{app.title}</h3>
                    <StatusBadge status={app.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {app.company_name || app.employer_name} · {app.locality}, {app.city} ·{' '}
                    {String(app.shift_date).slice(0, 10)} · ₹{app.agreed_daily_wage}/day
                  </p>
                  {app.status === 'HIRED' && app.checkin_otp && (
                    <p className="mt-1.5 inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                      <KeyRound className="h-3.5 w-3.5" />
                      Your Shift OTP: {app.checkin_otp}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {app.status === 'HIRED' && (
                    <button
                      onClick={() => {
                        setOtpModalApp(app);
                        setOtpValue(app.checkin_otp || '');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      {t('otpCheckIn')}
                    </button>
                  )}
                  {app.status === 'COMPLETED' && !app.has_reviewed && (
                    <button
                      onClick={() => setReviewApp(app)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800"
                    >
                      <Star className="h-3.5 w-3.5" />
                      Rate Employer
                    </button>
                  )}
                  {app.status === 'CHECKED_IN' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700">
                      <CheckCircle2 className="h-4 w-4" />
                      On Shift Now
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Wage Ledger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">{t('wageLedger')}</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Shift</th>
                <th className="py-2 pr-4">Employer</th>
                <th className="py-2 pr-4">Days</th>
                <th className="py-2 pr-4">Base + Bonus</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.wages.map((w) => (
                <tr key={w.id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{w.job_title}</td>
                  <td className="py-3 pr-4 text-slate-600">{w.company_name || w.employer_name}</td>
                  <td className="py-3 pr-4">{w.days_worked}</td>
                  <td className="py-3 pr-4">
                    ₹{w.base_amount} + ₹{w.bonus_amount}
                  </td>
                  <td className="py-3 pr-4 font-bold text-slate-900">₹{w.total_amount}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={w.payment_status} />
                  </td>
                  <td className="py-3 text-slate-500">{w.payment_reference || '—'}</td>
                </tr>
              ))}
              {data?.wages.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Completed shifts will appear here automatically.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Saved Shifts */}
      {savedData && savedData.items.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Saved Shifts</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {savedData.items.map((j) => (
              <div key={j.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                <p className="font-bold text-slate-900">{j.title}</p>
                <p className="mt-1 text-slate-500">
                  {j.locality} · ₹{j.daily_wage}/day
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OTP Check-in Modal */}
      {otpModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCheckIn} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">{t('enterOtp')}</h3>
            <p className="mt-1 text-xs text-slate-500">{otpModalApp.title}</p>
            <input
              required
              maxLength={6}
              value={otpValue}
              onChange={(e) => setOtpValue(e.target.value)}
              placeholder="e.g. 4829"
              className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl font-bold tracking-widest outline-none focus:border-indigo-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOtpModalApp(null)}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                {t('verifyOtp')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Review Modal */}
      {reviewApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleReview} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Rate Employer</h3>
            <p className="mt-1 text-xs text-slate-500">{reviewApp.title}</p>
            <div className="mt-4 flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`rounded-lg p-2 ${
                    rating >= n ? 'text-amber-500' : 'text-slate-300'
                  }`}
                >
                  <Star className="h-6 w-6 fill-current" />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share feedback on site safety & timely payment..."
              className="mt-3 w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewApp(null)}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-bold text-white"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
