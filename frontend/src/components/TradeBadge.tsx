import React from 'react';
import {
  BrickWall,
  Hammer,
  Paintbrush,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';

export function getTradeIcon(trade: string) {
  switch (trade.toLowerCase()) {
    case 'electrician':
      return <Zap className="h-4 w-4 text-amber-600" />;
    case 'plumber':
      return <Wrench className="h-4 w-4 text-blue-600" />;
    case 'mason':
      return <BrickWall className="h-4 w-4 text-orange-700" />;
    case 'painter':
      return <Paintbrush className="h-4 w-4 text-purple-600" />;
    case 'carpenter':
      return <Hammer className="h-4 w-4 text-amber-800" />;
    case 'driver':
      return <Truck className="h-4 w-4 text-emerald-600" />;
    case 'welder':
      return <Sparkles className="h-4 w-4 text-rose-600" />;
    default:
      return <Users className="h-4 w-4 text-slate-600" />;
  }
}

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    OPEN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPLIED: 'bg-sky-50 text-sky-700 border-sky-200',
    SHORTLISTED: 'bg-amber-50 text-amber-700 border-amber-200',
    HIRED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    CHECKED_IN: 'bg-purple-50 text-purple-700 border-purple-200',
    COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    PAID: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    FILLED: 'bg-slate-100 text-slate-700 border-slate-200',
    IN_PROGRESS: 'bg-purple-50 text-purple-700 border-purple-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {status.replace('_', ' ')}
    </span>
  );
};

export const VerifiedBadge: React.FC = () => (
  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
    <ShieldCheck className="h-3.5 w-3.5" />
    Verified
  </span>
);
