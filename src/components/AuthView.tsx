import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Gift, PlaySquare, Wallet, Globe, AlertCircle, Eye, EyeOff } from 'lucide-react';
import type { Language, PublicAppConfig } from '../types';
import type { Translations } from '../lib/i18n';
import { api, ApiError, setAuthToken, type AuthResponse } from '../lib/api';
import { validateEmail } from '../lib/rewardsRules';

const LOGO_SRC = '/src/assets/images/maheer_logo_mark_1798456165164.jpg';
const CARD_BG_SRC = '/src/assets/images/wallet_card_bg_1798456166397.jpg';

type AuthMode = 'login' | 'register' | 'admin';

interface AuthViewProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: Translations;
  config: PublicAppConfig;
  onAuthenticated: (auth: AuthResponse) => void;
}

export function AuthView({ lang, onChangeLang, t, config, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoBroken, setLogoBroken] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const showAdminSetupTab = !config.hasAdmin || config.envAdminConfigured;

  useEffect(() => {
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref');
      if (refParam && /^[a-zA-Z0-9-]+$/.test(refParam.trim())) {
        setReferralCode(refParam.trim().toUpperCase());
        setMode('register');
      }
    } catch {
      // ignore invalid URL search params
    }
  }, []);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      if (mode === 'login') {
        if (!validateEmail(email)) {
          setError(t.errorEmailInvalid);
          return;
        }
        if (password.length < 8) {
          setError(t.errorPasswordShort);
          return;
        }
        setBusy(true);
        const res = await api.login({ email, password });
        setAuthToken(res.token);
        onAuthenticated(res);
      } else if (mode === 'register') {
        if (name.trim().length < 2) {
          setError(t.errorNameShort);
          return;
        }
        if (!validateEmail(email)) {
          setError(t.errorEmailInvalid);
          return;
        }
        if (password.length < 8) {
          setError(t.errorPasswordShort);
          return;
        }
        if (password !== confirmPassword) {
          setError(t.errorPasswordsMismatch);
          return;
        }
        setBusy(true);
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
          referralCode: referralCode.trim() || undefined,
          language: lang,
        });
        setAuthToken(res.token);
        onAuthenticated(res);
      } else if (mode === 'admin') {
        if (config.envAdminConfigured) {
          if (!passcode.trim()) {
            setError(t.errorPasswordShort);
            return;
          }
          setBusy(true);
          const res = await api.adminPasscodeLogin({ passcode: passcode.trim() });
          setAuthToken(res.token);
          onAuthenticated(res);
        } else {
          if (name.trim().length < 2) {
            setError(t.errorNameShort);
            return;
          }
          if (!validateEmail(email)) {
            setError(t.errorEmailInvalid);
            return;
          }
          if (password.length < 8) {
            setError(t.errorPasswordShort);
            return;
          }
          if (password !== confirmPassword) {
            setError(t.errorPasswordsMismatch);
            return;
          }
          setBusy(true);
          const res = await api.setupAdmin({
            name: name.trim(),
            email: email.trim(),
            password,
            language: lang,
          });
          setAuthToken(res.token);
          onAuthenticated(res);
        }
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(t.errorGeneric);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#070B09] text-[#F2F7F4] flex flex-col">
      {/* Compact single-row top bar */}
      <header className="w-full max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4 border-b border-white/8">
        <div className="flex items-center gap-3 min-w-0">
          {!logoBroken ? (
            <img
              src={LOGO_SRC}
              alt="Maheer Earning logo"
              referrerPolicy="no-referrer"
              onError={() => setLogoBroken(true)}
              className="w-9 h-9 rounded-xl object-cover shrink-0 border border-emerald-500/25"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-emerald-950 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <span className="font-display font-bold text-emerald-400 text-base">M</span>
            </div>
          )}
          <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0">
            {t.appName}
          </span>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1411] border border-white/8 shrink-0"
          role="group"
          aria-label={t.languageSettings}
        >
          <Globe className="w-3.5 h-3.5 text-[#9AB0A3] ms-1.5 me-1 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lang === 'en'
                ? 'bg-[#10B981] text-[#04140D]'
                : 'text-[#9AB0A3] hover:text-[#F2F7F4]'
            }`}
          >
            {t.langEnglish}
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('ur')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lang === 'ur'
                ? 'bg-[#10B981] text-[#04140D]'
                : 'text-[#9AB0A3] hover:text-[#F2F7F4]'
            }`}
          >
            {t.langUrdu}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left brand panel */}
        <section className="lg:col-span-6 relative overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0D1411] flex flex-col justify-between p-7 sm:p-10 order-2 lg:order-1">
          <img
            src={CARD_BG_SRC}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B09]/95 via-[#070B09]/70 to-[#070B09]/55" />

          <div className="relative z-10 space-y-6">
            <div className="text-xs font-medium text-emerald-400 tracking-wide">
              {t.tagline}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-balance">
              {t.authHeroHeading}
            </h1>
            <p className="text-sm sm:text-base text-[#C4D3CB] leading-relaxed max-w-xl">
              {t.authHeroBody}
            </p>
          </div>

          <div className="relative z-10 mt-10 space-y-4">
            <div className="flex items-start gap-4 pb-4 border-b border-white/10">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-[#F2F7F4]">{t.featureDailyTitle}</h2>
                <p className="text-xs text-[#9AB0A3] mt-0.5 leading-relaxed">{t.featureDailyDesc}</p>
              </div>
            </div>

            <div className="flex items-start gap-4 pb-4 border-b border-white/10">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <PlaySquare className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-[#F2F7F4]">{t.featureAdmobTitle}</h2>
                <p className="text-xs text-[#9AB0A3] mt-0.5 leading-relaxed">{t.featureAdmobDesc}</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-[#F2F7F4]">{t.featurePayoutTitle}</h2>
                <p className="text-xs text-[#9AB0A3] mt-0.5 leading-relaxed">{t.featurePayoutDesc}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right authentication card */}
        <section className="lg:col-span-6 bg-[#0D1411] border border-white/8 rounded-3xl p-6 sm:p-8 lg:p-10 flex flex-col justify-center order-1 lg:order-2">
          <div className="flex items-center gap-1 p-1 bg-[#070B09] border border-white/8 rounded-xl mb-7" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`flex-1 min-h-[40px] px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login' ? 'bg-[#121C17] text-[#F2F7F4] border border-emerald-500/30' : 'text-[#9AB0A3] hover:text-[#F2F7F4]'
              }`}
            >
              {t.signIn}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`flex-1 min-h-[40px] px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register' ? 'bg-[#121C17] text-[#F2F7F4] border border-emerald-500/30' : 'text-[#9AB0A3] hover:text-[#F2F7F4]'
              }`}
            >
              {t.register}
            </button>
            {showAdminSetupTab && (
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'admin'}
                onClick={() => switchMode('admin')}
                className={`flex-1 min-h-[40px] px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'admin' ? 'bg-[#121C17] text-emerald-400 border border-emerald-500/30' : 'text-[#9AB0A3] hover:text-[#F2F7F4]'
                }`}
              >
                {config.envAdminConfigured ? t.adminSignIn : t.adminSetup}
              </button>
            )}
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[#F2F7F4]">
              {mode === 'login' && t.welcomeBack}
              {mode === 'register' && t.joinTitle}
              {mode === 'admin' && (config.envAdminConfigured ? t.adminSignIn : t.firstRunAdminTitle)}
            </h2>
            <p className="text-sm text-[#9AB0A3] mt-1.5 leading-relaxed">
              {mode === 'admin'
                ? config.envAdminConfigured
                  ? t.adminPasscodeDesc
                  : t.firstRunAdminDesc
                : t.authSubtitle}
            </p>
          </div>

          {error && (
            <div role="alert" className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'admin' && config.envAdminConfigured ? (
              <div>
                <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                  {t.adminPasscode}
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  required
                  className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500"
                />
              </div>
            ) : (
              <>
                {(mode === 'register' || mode === 'admin') && (
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.fullName}
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      autoComplete="name"
                      placeholder="e.g. Ayesha Khan"
                      className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                    {t.email}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                    className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 text-start"
                  />
                </div>

                <div className={mode === 'login' ? '' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
                  <div>
                    <label htmlFor="auth-password" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.password}
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        className="w-full h-11 ps-4 pe-11 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 text-start"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? t.hidePassword : t.showPassword}
                        className="absolute top-1/2 -translate-y-1/2 end-2 w-8 h-8 rounded-lg flex items-center justify-center text-[#8BA295] hover:text-[#F2F7F4] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {(mode === 'register' || mode === 'admin') && (
                    <div>
                      <label htmlFor="auth-confirm" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                        {t.confirmPassword}
                      </label>
                      <input
                        id="auth-confirm"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 text-start"
                      />
                    </div>
                  )}
                </div>

                {mode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="auth-phone" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                        {t.phoneOptional}
                      </label>
                      <input
                        id="auth-phone"
                        type="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="03001234567"
                        className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 tabular-nums text-start"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-ref" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                        {t.referralCodeOptional}
                      </label>
                      <input
                        id="auth-ref"
                        type="text"
                        dir="ltr"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="MHR-XXXX"
                        className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 font-mono text-start"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] mt-2 rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-60 text-[#04140D] font-bold text-sm transition-colors cursor-pointer"
            >
              {busy
                ? t.loading
                : mode === 'login'
                  ? t.signIn
                  : mode === 'register'
                    ? t.createAccount
                    : config.envAdminConfigured
                      ? t.unlockAdmin
                      : t.claimAdminButton}
            </button>
          </form>

          {mode !== 'admin' && (
            <p className="mt-4 text-center text-xs text-[#9AB0A3]">
              {mode === 'login' ? t.noAccount : t.haveAccount}{' '}
              <button
                type="button"
                onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                className="font-semibold text-emerald-400 hover:text-emerald-300 underline-offset-2 hover:underline cursor-pointer"
              >
                {mode === 'login' ? t.register : t.signIn}
              </button>
            </p>
          )}

          {/* Transparent Rewards Notice */}
          <div className="mt-7 pt-5 border-t border-white/8 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#C4D3CB]">{t.honestNoticeTitle}</p>
              <p className="text-xs text-[#8BA295] mt-1 leading-relaxed">{t.honestNoticeBody}</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
