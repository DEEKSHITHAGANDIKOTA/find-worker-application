import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Globe,
  HardHat,
  LogOut,
  Menu,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { LangCode } from '../types';

export const Navbar: React.FC = () => {
  const { user, logout, notifications, unreadCount, markAllNotificationsRead, toast } = useAuth();
  const { lang, setLang, t } = useLang();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinkClass = (path: string) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-orange-50 text-orange-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
              <HardHat className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-slate-900">
                {t('brand')}
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                {t('tagline')}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Link to="/jobs" className={navLinkClass('/jobs')}>
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-4 w-4" />
                {t('navFindJobs')}
              </span>
            </Link>
            <Link to="/workers" className={navLinkClass('/workers')}>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" />
                {t('navFindWorkers')}
              </span>
            </Link>
            {user && (
              <Link to="/dashboard" className={navLinkClass('/dashboard')}>
                {t('navDashboard')}
              </Link>
            )}
            {user && (
              <Link to="/profile" className={navLinkClass('/profile')}>
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-4 w-4" />
                  {t('navProfile')}
                </span>
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as LangCode)}
                className="bg-transparent text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="en">EN</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिंदी</option>
              </select>
            </div>

            {user ? (
              <>
                {/* Notifications */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setNotifOpen(!notifOpen);
                      if (!notifOpen && unreadCount > 0) {
                        markAllNotificationsRead();
                      }
                    }}
                    className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                    aria-label="Notifications"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-orange-600 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Live Alerts
                        </span>
                        <button
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-slate-400 hover:text-slate-600"
                        >
                          Close
                        </button>
                      </div>
                      <div className="max-h-72 space-y-2 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="py-4 text-center text-xs text-slate-400">
                            No notifications yet.
                          </p>
                        ) : (
                          notifications.slice(0, 8).map((n) => (
                            <div
                              key={n.id}
                              className={`rounded-lg p-2.5 text-xs ${
                                n.is_read ? 'bg-slate-50' : 'bg-orange-50'
                              }`}
                            >
                              <p className="font-semibold text-slate-900">{n.title}</p>
                              <p className="mt-0.5 text-slate-600">{n.message}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="hidden items-center gap-2 sm:flex">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {user.name.split(' ')[0]} · {user.role}
                  </span>
                  <button
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {t('navLogout')}
                  </button>
                </div>
              </>
            ) : (
              <Link
                to="/auth"
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-orange-700"
              >
                {t('navLogin')}
              </Link>
            )}

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 md:hidden"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <Link to="/jobs" onClick={() => setMobileOpen(false)} className={navLinkClass('/jobs')}>
                {t('navFindJobs')}
              </Link>
              <Link
                to="/workers"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass('/workers')}
              >
                {t('navFindWorkers')}
              </Link>
              {user && (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass('/dashboard')}
                  >
                    {t('navDashboard')}
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass('/profile')}
                  >
                    {t('navProfile')}
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="mt-1 rounded-lg bg-slate-100 px-3 py-2 text-left text-sm font-medium text-red-600"
                  >
                    {t('navLogout')}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </>
  );
};
