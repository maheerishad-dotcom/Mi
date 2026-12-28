import { useState } from 'react';
import { CheckCircle2, ExternalLink, PlaySquare, X, AlertCircle } from 'lucide-react';
import type { Language, PublicAppConfig, RewardTask, TaskCategory, UserProfile } from '../types';
import type { Translations } from '../lib/i18n';
import { getTaskCompletionKey, getUtcDateKey, validateSafeExternalUrl } from '../lib/rewardsRules';

interface TasksViewProps {
  user: UserProfile;
  config: PublicAppConfig;
  tasks: RewardTask[];
  lang: Language;
  t: Translations;
  onCompleteTask: (taskId: string) => Promise<void>;
  onOpenAdModal: () => void;
}

type FilterValue = 'all' | TaskCategory;

export function TasksView({
  user,
  config,
  tasks,
  lang,
  t,
  onCompleteTask,
  onOpenAdModal,
}: TasksViewProps) {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [selectedTask, setSelectedTask] = useState<RewardTask | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayKey = getUtcDateKey();
  const filtered = filter === 'all' ? tasks : tasks.filter((item) => item.category === filter);
  const completedCount = tasks.filter((item) =>
    user.completedTaskIds.includes(getTaskCompletionKey(item, todayKey))
  ).length;
  const adsRemaining = Math.max(0, config.admobDailyLimit - user.adsWatchedToday);
  const adsPct = Math.min(100, Math.round((user.adsWatchedToday / Math.max(1, config.admobDailyLimit)) * 100));

  const filterTabs: { id: FilterValue; label: string }[] = [
    { id: 'all', label: t.filterAll },
    { id: 'daily', label: t.filterDaily },
    { id: 'social', label: t.filterSocial },
    { id: 'survey', label: t.filterSurvey },
    { id: 'video', label: t.filterVideo },
    { id: 'referral', label: t.filterReferral },
  ];

  async function handleConfirmTask() {
    if (!selectedTask || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onCompleteTask(selectedTask.id);
      setSelectedTask(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F7F4]">{t.tasksTitle}</h1>
          <p className="text-sm text-[#9AB0A3] mt-1">{t.tasksSubtitle}</p>
        </div>
        <div className="text-xs text-[#9AB0A3] tabular-nums">
          <span className="font-bold text-emerald-400">
            {completedCount}/{tasks.length}
          </span>{' '}
          {t.tasksProgressLabel} · {t.dailyResetNote}
        </div>
      </div>

      {/* Rewarded Video Ad banner card */}
      <section className="rounded-2xl bg-[#0D1411] border border-emerald-500/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center shrink-0">
            <PlaySquare className="w-5 h-5 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-sm font-bold text-[#F2F7F4]">
              {config.admobMode === 'test' ? t.testModeLabel : t.liveModeLabel} — +{config.admobRewardPoints}{' '}
              {t.pointsLabel}
            </p>
            <p className="text-xs text-[#9AB0A3] tabular-nums">
              {t.adsTodayLabel}: {user.adsWatchedToday}/{config.admobDailyLimit} · {adsRemaining}{' '}
              {t.adsLeftLabel}
            </p>
            <div className="h-1.5 max-w-xs rounded-full bg-white/8 overflow-hidden">
              <div
                className="h-full bg-[#10B981] transition-[width] duration-300"
                style={{ width: `${adsPct}%` }}
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={adsRemaining <= 0}
          onClick={onOpenAdModal}
          className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-50 disabled:cursor-not-allowed text-[#04140D] font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          {adsRemaining <= 0
            ? t.dailyLimitReached
            : config.admobMode === 'test'
              ? t.watchTestAd
              : t.watchLiveAd}
        </button>
      </section>

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === tab.id
                ? 'bg-[#10B981] text-[#04140D]'
                : 'bg-[#0D1411] border border-white/8 text-[#9AB0A3] hover:text-[#F2F7F4]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tasks Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#0D1411] border border-white/8 p-10 text-center text-sm text-[#9AB0A3]">
          {t.noTasksFound}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((task) => {
            const done = user.completedTaskIds.includes(getTaskCompletionKey(task, todayKey));
            return (
              <article
                key={task.id}
                className="rounded-2xl bg-[#0D1411] border border-white/8 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-xs text-[#9AB0A3]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium">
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
                    </div>
                    <span className="font-bold text-emerald-400 tabular-nums">
                      +{task.points} {t.pointsLabel}
                    </span>
                  </div>
                  <h2 className="font-display font-bold text-base text-[#F2F7F4]">
                    {lang === 'ur' ? task.titleUr : task.titleEn}
                  </h2>
                  <p className="text-xs text-[#9AB0A3] leading-relaxed">
                    {lang === 'ur' ? task.descriptionUr : task.descriptionEn}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/8">
                  <span className="text-[11px] text-[#8BA295] truncate">
                    {lang === 'ur' ? task.verificationHintUr : task.verificationHintEn}
                  </span>
                  {done ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      {t.taskCompleted}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSelectedTask(task);
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[#121C17] hover:bg-[#10B981] hover:text-[#04140D] border border-emerald-500/35 text-emerald-300 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.completeTask}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirmation dialog */}
      {selectedTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-confirm-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#0D1411] border border-white/12 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="task-confirm-title" className="font-display font-bold text-lg text-[#F2F7F4]">
                  {t.confirmTaskHeading}
                </h2>
                <p className="text-xs text-emerald-400 font-semibold tabular-nums mt-0.5">
                  +{selectedTask.points} {t.pointsLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9AB0A3] hover:text-[#F2F7F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#070B09] border border-white/8 p-4 space-y-2">
              <p className="text-sm font-semibold text-[#F2F7F4]">
                {lang === 'ur' ? selectedTask.titleUr : selectedTask.titleEn}
              </p>
              <p className="text-xs text-[#9AB0A3] leading-relaxed">
                {lang === 'ur' ? selectedTask.descriptionUr : selectedTask.descriptionEn}
              </p>
              {selectedTask.actionUrl && validateSafeExternalUrl(selectedTask.actionUrl) && (
                <a
                  href={selectedTask.actionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 pt-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.openTaskLink}
                </a>
              )}
            </div>

            <p className="text-xs text-[#9AB0A3] leading-relaxed">{t.confirmTaskNote}</p>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-[#C4D3CB] font-semibold text-sm cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmTask}
                className="flex-1 min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-60 text-[#04140D] font-bold text-sm cursor-pointer"
              >
                {busy ? t.loading : t.submitVerification}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
