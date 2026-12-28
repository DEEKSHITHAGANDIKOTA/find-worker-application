import React, { useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { TRADES } from '../i18n/translations';
import { LangCode } from '../types';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser, showToast } = useAuth();
  const { setLang } = useLang();

  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Hyderabad');
  const [preferredLang, setPreferredLang] = useState<LangCode>(user?.preferred_lang || 'en');
  const [primaryTrade, setPrimaryTrade] = useState(user?.primary_trade || 'Electrician');
  const [dailyWageMin, setDailyWageMin] = useState(user?.daily_wage_min || 800);
  const [skillsText, setSkillsText] = useState((user?.skills || []).join(', '));
  const [bio, setBio] = useState(user?.bio || '');
  const [companyName, setCompanyName] = useState(user?.company_name || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          city,
          preferredLang,
          ...(user?.role === 'WORKER'
            ? {
                primaryTrade,
                dailyWageMin: Number(dailyWageMin),
                skills: skillsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                bio,
              }
            : { companyName }),
        }),
      });
      setLang(preferredLang);
      await refreshUser();
      showToast('Profile updated!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h1 className="text-lg font-bold text-slate-900">Account & Profile Settings</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Full Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">City</label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Preferred Language
          </label>
          <select
            value={preferredLang}
            onChange={(e) => setPreferredLang(e.target.value as LangCode)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिंदी (Hindi)</option>
          </select>
        </div>

        {user?.role === 'WORKER' ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Primary Trade
                </label>
                <select
                  value={primaryTrade}
                  onChange={(e) => setPrimaryTrade(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {TRADES.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Expected Daily Wage (₹)
                </label>
                <input
                  type="number"
                  value={dailyWageMin}
                  onChange={(e) => setDailyWageMin(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Skills (comma separated)
              </label>
              <input
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>
          </>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Company Name</label>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
};
