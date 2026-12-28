import { useState, type FormEvent } from 'react';
import { Shield, LogOut, Globe, CheckCircle2, AlertCircle } from 'lucide-react';
import type { Language, UserProfile } from '../types';
import type { Translations } from '../lib/i18n';
import { api, ApiError } from '../lib/api';

interface ProfileViewProps {
  user: UserProfile;
  lang: Language;
  t: Translations;
  onChangeLang: (lang: Language) => void;
  onProfileUpdated: (user: UserProfile) => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

export function ProfileView({
  user,
  lang,
  t,
  onChangeLang,
  onProfileUpdated,
  onOpenAdmin,
  onLogout,
}: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({ name: name.trim(), phone: phone.trim(), language: lang });
      onProfileUpdated(res.user);
      setProfileMsg({ type: 'ok', text: t.profileSaved });
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof ApiError ? err.message : t.errorGeneric,
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'err', text: t.errorPasswordShort });
      return;
    }
    setSavingPassword(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMsg({ type: 'ok', text: t.passwordUpdated });
    } catch (err) {
      setPasswordMsg({
        type: 'err',
        text: err instanceof ApiError ? err.message : t.errorGeneric,
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F7F4]">{t.profileTitle}</h1>
        <p className="text-sm text-[#9AB0A3] mt-1">{t.profileSubtitle}</p>
      </div>

      {/* Account overview card */}
      <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl text-[#F2F7F4]">{user.name}</h2>
          <p className="text-sm text-[#9AB0A3] mt-0.5 flex flex-wrap items-center gap-2">
            <span>{user.email}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{user.role}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {t.memberSince} {new Date(user.createdAt).toLocaleDateString()}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[42px] px-4 rounded-xl bg-white/6 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-[#F2F7F4] hover:text-rose-200 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>{t.signOut}</span>
        </button>
      </section>

      {user.role === 'admin' && (
        <section className="rounded-2xl bg-[#0D1411] border border-emerald-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#F2F7F4]">{t.adminTitle}</h3>
              <p className="text-xs text-[#9AB0A3] mt-0.5">{t.adminAccessNote}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-[#0EA472] text-[#04140D] font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.openAdminPanel}
          </button>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Profile details form */}
        <section className="lg:col-span-6 rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-5">
          <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.profileTitle}</h2>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                {t.fullName}
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                {t.phoneOptional}
              </label>
              <input
                id="prof-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 tabular-nums text-start"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#C4D3CB] mb-2 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                {t.languageSettings}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onChangeLang('en')}
                  className={`min-h-[42px] rounded-xl border text-sm font-semibold cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#10B981] border-[#10B981] text-[#04140D]'
                      : 'bg-[#070B09] border-white/10 text-[#C4D3CB]'
                  }`}
                >
                  {t.langEnglish}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLang('ur')}
                  className={`min-h-[42px] rounded-xl border text-sm font-semibold cursor-pointer ${
                    lang === 'ur'
                      ? 'bg-[#10B981] border-[#10B981] text-[#04140D]'
                      : 'bg-[#070B09] border-white/10 text-[#C4D3CB]'
                  }`}
                >
                  {t.langUrdu}
                </button>
              </div>
            </div>

            {profileMsg && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                  profileMsg.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                {profileMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                )}
                <span>{profileMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-60 text-[#04140D] font-bold text-sm cursor-pointer"
            >
              {savingProfile ? t.loading : t.saveChanges}
            </button>
          </form>
        </section>

        {/* Password Security form */}
        <section className="lg:col-span-6 rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-5">
          <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.securitySection}</h2>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label htmlFor="sec-current" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                {t.currentPassword}
              </label>
              <input
                id="sec-current"
                type="password"
                dir="ltr"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500 text-start"
              />
            </div>

            <div>
              <label htmlFor="sec-new" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                {t.newPassword}
              </label>
              <input
                id="sec-new"
                type="password"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500 text-start"
              />
            </div>

            {passwordMsg && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                  passwordMsg.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                {passwordMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                )}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full min-h-[44px] rounded-xl bg-[#121C17] hover:bg-white/10 border border-white/12 disabled:opacity-60 text-[#F2F7F4] font-semibold text-sm cursor-pointer"
            >
              {savingPassword ? t.loading : t.updatePassword}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
