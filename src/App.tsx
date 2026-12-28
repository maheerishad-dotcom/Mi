/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Home, ListChecks, Users, Wallet, User, Shield, Globe, CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  Language,
  PaymentMethod,
  PointTransaction,
  PublicAppConfig,
  ReferralRecord,
  RewardTask,
  UserProfile,
  WithdrawalRequest,
} from './types';
import { getDirection, translations } from './lib/i18n';
import { api, ApiError, setAuthToken, type AuthResponse } from './lib/api';
import { DEFAULT_APP_SETTINGS, WITHDRAWAL_OPTIONS_PKR } from './lib/rewardsRules';
import { AuthView } from './components/AuthView';
import { HomeView } from './components/HomeView';
import { TasksView } from './components/TasksView';
import { ReferralsView } from './components/ReferralsView';
import { WalletView } from './components/WalletView';
import { ProfileView } from './components/ProfileView';
import { AdminView } from './components/AdminView';
import { AdMobModal } from './components/AdMobModal';

type AppTab = 'home' | 'tasks' | 'referrals' | 'wallet' | 'profile' | 'admin';

const LOGO_SRC = '/src/assets/images/maheer_logo_mark_1798456165164.jpg';

const INITIAL_CONFIG: PublicAppConfig = {
  hasAdmin: false,
  envAdminConfigured: false,
  pointsPerPkr: DEFAULT_APP_SETTINGS.pointsPerPkr,
  withdrawalOptionsPkr: [...WITHDRAWAL_OPTIONS_PKR],
  dailyLoginRewards: DEFAULT_APP_SETTINGS.dailyLoginRewards,
  referralBonusPoints: DEFAULT_APP_SETTINGS.referralBonusPoints,
  admobRewardPoints: DEFAULT_APP_SETTINGS.admobRewardPoints,
  admobDailyLimit: DEFAULT_APP_SETTINGS.admobDailyLimit,
  admobMinWatchSeconds: DEFAULT_APP_SETTINGS.admobMinWatchSeconds,
  admobMode: 'test',
  admobApproved: false,
  admobEnvConfigured: false,
  admobSsvEnabled: false,
  admobConfigSource: 'test',
  activeAdmobAppId: DEFAULT_APP_SETTINGS.admobTestAppId,
  activeAdmobRewardedUnitId: DEFAULT_APP_SETTINGS.admobTestRewardedUnitId,
  rewardPoolPkr: 0,
  withdrawalsEnabled: true,
};

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      return window.localStorage.getItem('maheer_lang') === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });
  const [config, setConfig] = useState<PublicAppConfig>(INITIAL_CONFIG);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<RewardTask[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [booting, setBooting] = useState(true);
  const [claimingDaily, setClaimingDaily] = useState(false);
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [logoBroken, setLogoBroken] = useState(false);

  const t = translations[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = getDirection(lang);
    try {
      window.localStorage.setItem('maheer_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    api
      .getConfig()
      .then((cfg) => {
        if (!cancelled) setConfig(cfg);
      })
      .catch(() => {
        // Keep safe defaults until server responds
      })
      .finally(() => {
        if (!cancelled) setBooting(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await api.me();
      setUser(data.user);
      setConfig(data.config);
      setTasks(data.tasks);
      setTransactions(data.transactions);
      setWithdrawals(data.withdrawals);
      setReferrals(data.referrals);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setUser(null);
      }
    }
  }, []);

  async function handleAuthenticated(auth: AuthResponse) {
    setUser(auth.user);
    setConfig(auth.config);
    setLang(auth.user.language || lang);
    setActiveTab(auth.user.role === 'admin' ? 'admin' : 'home');
    await refreshMe();
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // proceed clearing client memory
    }
    setAuthToken(null);
    setUser(null);
    setTasks([]);
    setTransactions([]);
    setWithdrawals([]);
    setReferrals([]);
    setActiveTab('home');
    api.getConfig().then(setConfig).catch(() => {});
  }

  async function handleClaimDaily() {
    if (claimingDaily) return;
    setClaimingDaily(true);
    try {
      const res = await api.claimDailyReward();
      setUser(res.user);
      setTransactions((prev) => [res.transaction, ...prev]);
      showToast('ok', `+${res.rewardPoints} ${t.pointsLabel} — ${t.claimedToday}`);
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setClaimingDaily(false);
    }
  }

  async function handleCompleteTask(taskId: string) {
    const res = await api.completeTask(taskId);
    setUser(res.user);
    setTransactions((prev) => [res.transaction, ...prev]);
    showToast('ok', `+${res.rewardPoints} ${t.pointsLabel} — ${t.taskCompleted}`);
  }

  async function handleSubmitWithdrawal(payload: {
    amountPkr: number;
    method: PaymentMethod;
    accountTitle: string;
    accountNumber: string;
  }) {
    const res = await api.submitWithdrawal(payload);
    setUser(res.user);
    setWithdrawals((prev) => [res.withdrawal, ...prev]);
    setTransactions((prev) => [res.transaction, ...prev]);
  }

  async function handleCancelWithdrawal(id: string) {
    const res = await api.cancelWithdrawal(id);
    setUser(res.user);
    setWithdrawals((prev) => prev.map((w) => (w.id === id ? res.withdrawal : w)));
    setTransactions((prev) => [res.transaction, ...prev]);
    showToast('ok', t.requestCancelled);
  }

  function handleAdRewardClaimed(nextUser: UserProfile, tx: PointTransaction, rewardPoints: number) {
    setUser(nextUser);
    setTransactions((prev) => [tx, ...prev]);
    showToast('ok', `+${rewardPoints} ${t.pointsLabel} — ${t.admobVerifiedSuccess}`);
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[#070B09] text-[#F2F7F4] flex items-center justify-center">
        <div className="text-sm text-[#9AB0A3]">{t.loading}</div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        lang={lang}
        onChangeLang={setLang}
        t={t}
        config={config}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const navItems: { id: AppTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'tasks', label: t.navTasks, icon: ListChecks },
    { id: 'referrals', label: t.navReferrals, icon: Users },
    { id: 'wallet', label: t.navWallet, icon: Wallet },
    { id: 'profile', label: t.navProfile, icon: User },
  ];

  if (user.role === 'admin') {
    navItems.push({ id: 'admin', label: t.navAdmin, icon: Shield });
  }

  return (
    <div className="min-h-screen bg-[#070B09] text-[#F2F7F4] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-e border-white/8 bg-[#0A100D] sticky top-0 h-screen p-5 justify-between">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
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
                <span className="font-display font-bold text-emerald-400">M</span>
              </div>
            )}
            <span className="font-display font-bold text-lg tracking-tight truncate">
              {t.appName}
            </span>
          </div>

          <nav className="space-y-1.5" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                      : 'text-[#9AB0A3] hover:text-[#F2F7F4] hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Language switcher in sidebar footer */}
        <div className="pt-4 border-t border-white/8 space-y-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#070B09] border border-white/8">
            <Globe className="w-3.5 h-3.5 text-[#8BA295] ms-1.5 me-1 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                lang === 'en' ? 'bg-[#10B981] text-[#04140D]' : 'text-[#9AB0A3]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('ur')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                lang === 'ur' ? 'bg-[#10B981] text-[#04140D]' : 'text-[#9AB0A3]'
              }`}
            >
              اردو
            </button>
          </div>
          <p className="text-[11px] text-[#8BA295] px-1 truncate">
            {config.admobMode === 'test' ? t.testModeLabel : t.liveModeLabel}
          </p>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact mobile top bar (52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-[#070B09]/92 backdrop-blur-md border-b border-white/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {!logoBroken ? (
              <img
                src={LOGO_SRC}
                alt="Maheer Earning logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoBroken(true)}
                className="w-7 h-7 rounded-lg object-cover shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-lg bg-emerald-950 flex items-center justify-center shrink-0">
                <span className="font-display font-bold text-emerald-400 text-xs">M</span>
              </div>
            )}
            <span className="font-display font-bold text-base truncate">{t.appName}</span>
          </div>

          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
            className="min-h-[34px] px-3 rounded-lg bg-[#0D1411] border border-white/10 text-xs font-semibold text-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'en' ? t.langUrdu : t.langEnglish}
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 pb-24 lg:pb-10">
          {activeTab === 'home' && (
            <HomeView
              user={user}
              config={config}
              tasks={tasks}
              transactions={transactions}
              lang={lang}
              t={t}
              claimingDaily={claimingDaily}
              onClaimDaily={handleClaimDaily}
              onOpenAdModal={() => setAdModalOpen(true)}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              user={user}
              config={config}
              tasks={tasks}
              lang={lang}
              t={t}
              onCompleteTask={handleCompleteTask}
              onOpenAdModal={() => setAdModalOpen(true)}
            />
          )}

          {activeTab === 'referrals' && (
            <ReferralsView user={user} config={config} referrals={referrals} t={t} />
          )}

          {activeTab === 'wallet' && (
            <WalletView
              user={user}
              config={config}
              transactions={transactions}
              withdrawals={withdrawals}
              lang={lang}
              t={t}
              onSubmitWithdrawal={handleSubmitWithdrawal}
              onCancelWithdrawal={handleCancelWithdrawal}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              user={user}
              lang={lang}
              t={t}
              onChangeLang={setLang}
              onProfileUpdated={(updated) => setUser(updated)}
              onOpenAdmin={() => setActiveTab('admin')}
              onLogout={handleLogout}
            />
          )}

          {activeTab === 'admin' && user.role === 'admin' && (
            <AdminView
              lang={lang}
              config={config}
              t={t}
              onConfigUpdated={(cfg) => setConfig(cfg)}
              onDataChanged={refreshMe}
              onBack={() => setActiveTab('home')}
            />
          )}
        </main>
      </div>

      {/* Mobile bottom thumb tab bar (60px, well within 15% mobile sticky cap combined with 52px top bar) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe bg-[#0A100D]/95 backdrop-blur-md border-t border-white/10 grid grid-flow-col auto-cols-fr items-center px-1"
        aria-label="Mobile navigation"
      >
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-emerald-400' : 'text-[#8BA295]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 end-4 z-50 max-w-sm px-4 py-3 rounded-2xl border text-sm font-medium flex items-center gap-2.5 shadow-xl ${
            toast.type === 'ok'
              ? 'bg-[#0D1A13] border-emerald-500/40 text-emerald-100'
              : 'bg-[#1A0D10] border-rose-500/40 text-rose-100'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <AdMobModal
        open={adModalOpen}
        userId={user.id}
        onClose={() => setAdModalOpen(false)}
        t={t}
        onRewardClaimed={handleAdRewardClaimed}
      />
    </div>
  );
}
