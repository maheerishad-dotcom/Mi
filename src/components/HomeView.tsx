import { Gift, PlaySquare, ArrowRight, CheckCircle2, ShieldAlert, ListChecks } from 'lucide-react';
import type { Language, PointTransaction, PublicAppConfig, RewardTask, UserProfile } from '../types';
import type { Translations } from '../lib/i18n';
import {
  calculateWithdrawalProgress,
  computeDailyClaimOutcome,
  formatPkr,
  formatPoints,
  getTaskCompletionKey,
  getUtcDateKey,
  pointsToPkr,
} from '../lib/rewardsRules';

const CARD_BG_SRC = '/src/assets/images/wallet_card_bg_1798456166397.jpg';

interface HomeViewProps {
  user: UserProfile;
  config: PublicAppConfig;
  tasks: RewardTask[];
  transactions: PointTransaction[];
  lang: Language;
  t: Translations;
  claimingDaily: boolean;
  onClaimDaily: () => void;
  onOpenAdModal: () => void;
  onNavigate: (tab: 'tasks' | 'wallet' | 'referrals') => void;
}

export function HomeView({
  user,
  config,
  tasks,
  transactions,
  lang,
  t,
  claimingDaily,
  onClaimDaily,
  onOpenAdModal,
  onNavigate,
}: HomeViewProps) {
  const todayKey = getUtcDateKey();
  const dailyState = computeDailyClaimOutcome({
    lastClaimDate: user.lastDailyClaimDate,
    currentStreakDay: user.streakDay,
    todayKey,
    dailyRewards: config.dailyLoginRewards,
  });

  const pkrEquivalent = pointsToPkr(user.points, config.pointsPerPkr);
  const adsRemaining = Math.max(0, config.admobDailyLimit - user.adsWatchedToday);
  const adsPct = Math.min(100, Math.round((user.adsWatchedToday / Math.max(1, config.admobDailyLimit)) * 100));
  const goal100 = calculateWithdrawalProgress(user.points, 100, config.pointsPerPkr);
  const completedTodayCount = tasks.filter((item) =>
    user.completedTaskIds.includes(getTaskCompletionKey(item, todayKey))
  ).length;
  const topTasks = tasks.slice(0, 3);
  const recentTx = transactions.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Greeting header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#9AB0A3]">
            {t.greeting}, <span className="text-[#F2F7F4] font-semibold">{user.name}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F7F4] mt-0.5">
            {t.appName}
          </h1>
        </div>
        <div className="text-xs text-[#9AB0A3] tabular-nums">
          {t.rateLabel}: {config.pointsPerPkr} {t.pointsLabel} = Rs. 1
        </div>
      </div>

      {/* Hero balance card + quick rewarded ad split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-[#0D1411] p-6 sm:p-8 flex flex-col justify-between min-h-[220px]">
          <img
            src={CARD_BG_SRC}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#070B09]/85 via-[#070B09]/60 to-emerald-950/50" />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#B8CCC0]">{t.currentBalance}</p>
              <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
                <span className="font-display font-bold text-4xl sm:text-5xl text-[#F2F7F4] tabular-nums">
                  {formatPoints(user.points)}
                </span>
                <span className="text-base font-semibold text-emerald-400">{t.pointsLabel}</span>
              </div>
              <p className="text-sm text-[#B8CCC0] mt-2 tabular-nums">
                {t.estimatedValue}: <span className="text-[#F2F7F4] font-semibold">{formatPkr(pkrEquivalent)}</span>
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-5 space-y-4">
            <div className="space-y-1.5 max-w-md">
              <div className="flex items-center justify-between gap-2 text-xs text-[#B8CCC0] tabular-nums">
                <span>{t.nextWithdrawalGoal}</span>
                <span className="font-semibold text-emerald-300">
                  {goal100.remaining > 0
                    ? `${formatPoints(goal100.remaining)} ${t.morePointsNeeded}`
                    : t.goalReachedReady}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                <div
                  className="h-full bg-[#10B981] transition-[width] duration-300"
                  style={{ width: `${goal100.percent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('wallet')}
                className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-[#0EA472] text-[#04140D] font-bold text-sm transition-colors cursor-pointer"
              >
                {t.navWallet}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="min-h-[44px] px-5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-[#F2F7F4] font-semibold text-sm transition-colors cursor-pointer"
              >
                {t.navTasks} ({completedTodayCount}/{tasks.length})
              </button>
            </div>
          </div>
        </section>

        {/* AdMob Rewarded Ads Card */}
        <section className="lg:col-span-5 rounded-3xl bg-[#0D1411] border border-white/8 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-400">
                {config.admobMode === 'test' ? t.testModeLabel : t.liveModeLabel}
              </span>
              <span className="text-[#9AB0A3] tabular-nums">
                {t.adsTodayLabel}: {user.adsWatchedToday}/{config.admobDailyLimit}
              </span>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <PlaySquare className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.rewardedAdsTitle}</h2>
                <p className="text-xs text-[#9AB0A3] mt-1 leading-relaxed">{t.rewardedAdsDesc}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5 pt-3 border-t border-white/8">
              <div className="flex items-center justify-between text-xs text-[#9AB0A3] tabular-nums">
                <span>
                  +{config.admobRewardPoints} {t.pointsLabel} {t.perAdLabel}
                </span>
                <span>
                  {adsRemaining} {t.adsLeftLabel}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                <div
                  className="h-full bg-[#10B981] transition-[width] duration-300"
                  style={{ width: `${adsPct}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              disabled={adsRemaining <= 0}
              onClick={onOpenAdModal}
              className="w-full min-h-[44px] rounded-xl bg-[#121C17] hover:bg-emerald-500/15 disabled:opacity-50 disabled:cursor-not-allowed border border-emerald-500/35 text-emerald-300 font-semibold text-sm transition-colors cursor-pointer"
            >
              {adsRemaining <= 0
                ? t.dailyLimitReached
                : config.admobMode === 'test'
                  ? t.watchTestAd
                  : t.watchLiveAd}
            </button>
          </div>
        </section>
      </div>

      {/* Reward pool transparency notice */}
      <section className="rounded-2xl bg-[#0D1411] border border-white/8 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className={`w-5 h-5 shrink-0 mt-0.5 ${config.rewardPoolPkr > 0 ? 'text-emerald-400' : 'text-amber-400'}`}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-[#F2F7F4]">
              {t.rewardPoolTitle}: <span className="tabular-nums">{formatPkr(config.rewardPoolPkr)}</span>
            </p>
            <p className="text-xs text-[#9AB0A3] mt-0.5 leading-relaxed">
              {config.rewardPoolPkr > 0 ? t.poolAvailable : t.poolEmptyWarning}
            </p>
          </div>
        </div>
      </section>

      {/* Daily Login 7-Day Streak */}
      <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.dailyLoginTitle}</h2>
              <p className="text-xs text-[#9AB0A3] mt-0.5">
                {t.dailyLoginDesc} · {t.dailyResetNote}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!dailyState.canClaim || claimingDaily}
            onClick={onClaimDaily}
            className={`min-h-[44px] px-5 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dailyState.canClaim
                ? 'bg-[#10B981] hover:bg-[#0EA472] text-[#04140D]'
                : 'bg-white/6 text-[#9AB0A3] cursor-not-allowed'
            }`}
          >
            {claimingDaily
              ? t.loading
              : dailyState.canClaim
                ? `${t.claimToday} (+${dailyState.rewardPoints})`
                : t.claimedToday}
          </button>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
          {config.dailyLoginRewards.map((pts, index) => {
            const dayNum = index + 1;
            const claimed = dailyState.canClaim
              ? dayNum < dailyState.nextStreakDay
              : dayNum <= user.streakDay;
            const isTodayTarget = dailyState.canClaim && dayNum === dailyState.nextStreakDay;
            return (
              <div
                key={dayNum}
                className={`rounded-2xl p-3 text-center border transition-colors ${
                  isTodayTarget
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-[#F2F7F4]'
                    : claimed
                      ? 'bg-emerald-950/40 border-emerald-500/20 text-emerald-300'
                      : 'bg-[#070B09] border-white/8 text-[#9AB0A3]'
                }`}
              >
                <div className="text-[11px] font-medium">
                  {t.dayLabel} {dayNum}
                </div>
                <div className="mt-1.5 font-display font-bold text-sm tabular-nums flex items-center justify-center gap-1">
                  {claimed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  ) : (
                    `+${pts}`
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Tasks + Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-3xl bg-[#0D1411] border border-white/8 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.featuredTasksTitle}</h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t.viewAllTasks}</span>
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>

          {topTasks.length === 0 ? (
            <p className="text-sm text-[#9AB0A3] py-6 text-center">{t.noTasksFound}</p>
          ) : (
            <div className="divide-y divide-white/8">
              {topTasks.map((task) => {
                const done = user.completedTaskIds.includes(getTaskCompletionKey(task, todayKey));
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-start hover:bg-white/[0.02] rounded-xl px-2 -mx-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F2F7F4] truncate">
                        {lang === 'ur' ? task.titleUr : task.titleEn}
                      </p>
                      <p className="text-xs text-[#9AB0A3] mt-0.5 flex items-center gap-1.5">
                        <span>
                          {task.category === 'daily'
                            ? t.filterDaily
                            : task.category === 'social'
                              ? t.filterSocial
                              : task.category === 'survey'
                                ? t.filterSurvey
                                : task.category === 'video'
                                  ? t.filterVideo
                                  : t.filterReferral}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.repeatableDaily ? t.repeatableDaily : t.oneTimeTask}</span>
                      </p>
                    </div>
                    <div className="text-end shrink-0 tabular-nums">
                      <span className="text-sm font-bold text-emerald-400">+{task.points}</span>
                      <div className="text-[11px] text-[#8BA295]">
                        {done ? t.taskCompleted : t.pointsLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-3xl bg-[#0D1411] border border-white/8 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.recentActivityTitle}</h2>
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              {t.navWallet}
            </button>
          </div>

          {recentTx.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <ListChecks className="w-7 h-7 text-[#5F7568] mx-auto" aria-hidden="true" />
              <p className="text-xs text-[#9AB0A3] max-w-xs mx-auto leading-relaxed">
                {t.noActivityYet}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {recentTx.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F2F7F4] truncate">
                      {lang === 'ur' ? tx.descriptionUr : tx.descriptionEn}
                    </p>
                    <p className="text-[11px] text-[#8BA295] tabular-nums mt-0.5">
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      tx.points >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {tx.points >= 0 ? `+${tx.points}` : tx.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
