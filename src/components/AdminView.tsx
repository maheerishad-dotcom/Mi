import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  X,
  CheckCircle2,
  AlertCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Download,
  Copy,
  Check,
  Smartphone,
} from 'lucide-react';
import type {
  AdminOverview,
  AdminUserSummary,
  AppSettings,
  Language,
  LedgerAuditResult,
  PublicAppConfig,
  RewardTask,
  TaskCategory,
  WithdrawalRequest,
  WithdrawalStatus,
} from '../types';
import type { Translations } from '../lib/i18n';
import { api, ApiError } from '../lib/api';
import {
  GOOGLE_TEST_PUBLISHER_PREFIX,
  OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
  OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
  buildAndroidAdmobPropertiesText,
  escapeCsvCell,
  formatPkr,
  formatPoints,
  isValidAdmobAppId,
  isValidAdmobUnitId,
} from '../lib/rewardsRules';

type AdminTab = 'overview' | 'withdrawals' | 'tasks' | 'users' | 'settings';
type WithdrawalFilter = 'all' | WithdrawalStatus;

function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface AdminViewProps {
  lang: Language;
  config: PublicAppConfig;
  t: Translations;
  onConfigUpdated: (config: PublicAppConfig) => void;
  onDataChanged: () => void;
  onBack: () => void;
}

const EMPTY_TASK_FORM = {
  titleEn: '',
  titleUr: '',
  descriptionEn: '',
  descriptionUr: '',
  category: 'daily' as TaskCategory,
  points: 15,
  repeatableDaily: true,
  actionUrl: '',
  active: true,
};

export function AdminView({ lang, config, t, onConfigUpdated, onDataChanged, onBack }: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [tasks, setTasks] = useState<RewardTask[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [withdrawalFilter, setWithdrawalFilter] = useState<WithdrawalFilter>('all');

  // Ledger integrity audit
  const [auditResult, setAuditResult] = useState<LedgerAuditResult | null>(null);
  const [auditBusy, setAuditBusy] = useState(false);

  // Withdrawal review modal
  const [reviewModal, setReviewModal] = useState<{
    withdrawal: WithdrawalRequest;
    action: 'approve' | 'reject';
  } | null>(null);
  const [reviewRef, setReviewRef] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Task editor modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK_FORM);
  const [taskBusy, setTaskBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Points adjustment modal
  const [adjustUser, setAdjustUser] = useState<AdminUserSummary | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('50');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustBusy, setAdjustBusy] = useState(false);

  const [savingSettings, setSavingSettings] = useState(false);
  const [copiedProps, setCopiedProps] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, wd, tk, us, st] = await Promise.all([
        api.adminOverview(),
        api.adminWithdrawals(),
        api.adminTasks(),
        api.adminUsers(),
        api.adminGetSettings(),
      ]);
      setOverview(ov);
      setWithdrawals(wd.withdrawals);
      setTasks(tk.tasks);
      setUsers(us.users);
      setSettings(st.settings);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [t.errorGeneric]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function flashNotice(msg: string) {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  }

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reviewModal || reviewBusy) return;
    setReviewBusy(true);
    setModalError(null);
    setError(null);
    try {
      await api.adminReviewWithdrawal(reviewModal.withdrawal.id, {
        action: reviewModal.action,
        transactionRef: reviewRef.trim(),
        adminNote: reviewNote.trim(),
      });
      setReviewModal(null);
      setReviewRef('');
      setReviewNote('');
      flashNotice(reviewModal.action === 'approve' ? t.statusApproved : t.statusRejected);
      await loadAll();
      onDataChanged();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setReviewBusy(false);
    }
  }

  function openNewTask() {
    setEditingTaskId(null);
    setTaskForm(EMPTY_TASK_FORM);
    setModalError(null);
    setTaskModalOpen(true);
  }

  function openEditTask(task: RewardTask) {
    setEditingTaskId(task.id);
    setTaskForm({
      titleEn: task.titleEn,
      titleUr: task.titleUr,
      descriptionEn: task.descriptionEn,
      descriptionUr: task.descriptionUr,
      category: task.category,
      points: task.points,
      repeatableDaily: task.repeatableDaily,
      actionUrl: task.actionUrl,
      active: task.active,
    });
    setModalError(null);
    setTaskModalOpen(true);
  }

  async function handleSaveTask(e: FormEvent) {
    e.preventDefault();
    setTaskBusy(true);
    setModalError(null);
    setError(null);
    try {
      if (editingTaskId) {
        await api.adminUpdateTask(editingTaskId, taskForm);
      } else {
        await api.adminCreateTask(taskForm);
      }
      setTaskModalOpen(false);
      flashNotice(t.saveTask);
      await loadAll();
      onDataChanged();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setTaskBusy(false);
    }
  }

  async function handleDeleteTask(id: string) {
    setError(null);
    try {
      await api.adminDeleteTask(id);
      setConfirmDeleteId(null);
      await loadAll();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.errorGeneric);
    }
  }

  async function handleToggleTaskActive(task: RewardTask) {
    try {
      await api.adminUpdateTask(task.id, { active: !task.active });
      await loadAll();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.errorGeneric);
    }
  }

  async function handleAdjustPoints(e: FormEvent) {
    e.preventDefault();
    if (!adjustUser || adjustBusy) return;
    setAdjustBusy(true);
    setModalError(null);
    setError(null);
    try {
      await api.adminAdjustPoints(adjustUser.id, {
        delta: Number(adjustDelta),
        reason: adjustReason.trim(),
      });
      setAdjustUser(null);
      setAdjustDelta('50');
      setAdjustReason('');
      flashNotice(t.applyAdjustment);
      await loadAll();
      onDataChanged();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setAdjustBusy(false);
    }
  }

  async function handleAuditLedger() {
    if (auditBusy) return;
    setAuditBusy(true);
    setError(null);
    try {
      const result = await api.adminAuditLedger();
      setAuditResult(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setAuditBusy(false);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setError(null);
    try {
      const res = await api.adminUpdateSettings(settings);
      setSettings(res.settings);
      onConfigUpdated(res.config);
      flashNotice(t.settingsSaved);
      await loadAll();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setSavingSettings(false);
    }
  }

  function handleExportWithdrawalsCsv() {
    downloadCsv(
      `maheer-withdrawals-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'User', 'Email', 'Method', 'Account Title', 'Account Number', 'Amount PKR', 'Points Deducted', 'Status', 'Transfer Ref', 'Admin Note', 'Created At'],
      filteredWithdrawals.map((wd) => [
        wd.id,
        wd.userName,
        wd.userEmail,
        wd.method,
        wd.accountTitle,
        wd.accountNumber,
        wd.amountPkr,
        wd.pointsDeducted,
        wd.status,
        wd.transactionRef,
        wd.adminNote,
        wd.createdAt,
      ])
    );
  }

  function handleExportUsersCsv() {
    downloadCsv(
      `maheer-users-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Name', 'Email', 'Phone', 'Role', 'Points', 'Streak Day', 'Referral Code', 'Completed Tasks', 'Ads Today', 'Created At'],
      filteredUsers.map((u) => [
        u.id,
        u.name,
        u.email,
        u.phone,
        u.role,
        u.points,
        u.streakDay,
        u.referralCode,
        u.completedTasksCount,
        u.adsWatchedToday,
        u.createdAt,
      ])
    );
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: t.adminTabOverview },
    { id: 'withdrawals', label: `${t.adminTabWithdrawals} (${overview?.pendingWithdrawalsCount ?? 0})` },
    { id: 'tasks', label: t.adminTabTasks },
    { id: 'users', label: t.adminTabUsers },
    { id: 'settings', label: t.adminTabSettings },
  ];

  const filteredWithdrawals = withdrawals.filter((wd) => {
    if (withdrawalFilter === 'all') return true;
    return wd.status === withdrawalFilter;
  });

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F7F4]">{t.adminTitle}</h1>
          <p className="text-sm text-[#9AB0A3] mt-1">{t.adminSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-4 rounded-xl bg-white/6 hover:bg-white/10 border border-white/10 text-sm font-semibold text-[#F2F7F4] whitespace-nowrap cursor-pointer"
        >
          {t.backToApp}
        </button>
      </div>

      {/* Admin tab selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-[#10B981] text-[#04140D]'
                : 'bg-[#0D1411] border border-white/8 text-[#9AB0A3] hover:text-[#F2F7F4]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div role="status" className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {loading && !overview ? (
        <div className="py-16 text-center text-sm text-[#9AB0A3]">{t.loading}</div>
      ) : (
        <>
          {/* OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
                  <p className="text-xs text-[#9AB0A3]">{t.totalUsers}</p>
                  <p className="font-display font-bold text-3xl text-[#F2F7F4] tabular-nums mt-1">
                    {overview.totalUsers}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
                  <p className="text-xs text-[#9AB0A3]">{t.availablePool}</p>
                  <p
                    className={`font-display font-bold text-3xl tabular-nums mt-1 ${
                      overview.rewardPoolPkr > 0 ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {formatPkr(overview.rewardPoolPkr)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
                  <p className="text-xs text-[#9AB0A3]">{t.outstandingLiability}</p>
                  <p className="font-display font-bold text-3xl text-[#F2F7F4] tabular-nums mt-1">
                    {formatPkr(overview.liabilityPkr)}
                  </p>
                  <p className="text-xs text-[#8BA295] tabular-nums mt-0.5">
                    {formatPoints(overview.totalPointsOutstanding)} {t.pointsLabel}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
                  <p className="text-xs text-[#9AB0A3]">{t.pendingWithdrawals}</p>
                  <p className="font-display font-bold text-3xl text-amber-400 tabular-nums mt-1">
                    {overview.pendingWithdrawalsCount}
                  </p>
                  <p className="text-xs text-[#8BA295] tabular-nums mt-0.5">
                    {formatPkr(overview.pendingWithdrawalsPkr)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
                  <p className="text-xs text-[#9AB0A3]">{t.paidWithdrawals}</p>
                  <p className="font-display font-bold text-3xl text-emerald-400 tabular-nums mt-1">
                    {formatPkr(overview.approvedWithdrawalsPkr)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
                  <p className="text-xs text-[#9AB0A3]">{t.activeTasks}</p>
                  <p className="font-display font-bold text-3xl text-[#F2F7F4] tabular-nums mt-1">
                    {overview.activeTasksCount}
                  </p>
                </div>
              </div>

              <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.auditLedger}</h2>
                  <button
                    type="button"
                    disabled={auditBusy}
                    onClick={handleAuditLedger}
                    className="min-h-[40px] px-4 rounded-xl bg-[#121C17] hover:bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>{auditBusy ? t.loading : t.auditLedger}</span>
                  </button>
                </div>

                {auditResult && (
                  <div
                    className={`rounded-2xl border p-4 space-y-3 text-xs ${
                      auditResult.allMatched
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {auditResult.allMatched ? t.auditMatchedAll : t.auditMismatchFound}
                      </span>
                      <span className="tabular-nums opacity-80">
                        {auditResult.totalChecked} · {new Date(auditResult.checkedAt).toLocaleString()}
                      </span>
                    </div>
                    {!auditResult.allMatched && (
                      <div className="divide-y divide-rose-400/20">
                        {auditResult.entries
                          .filter((entry) => !entry.matched)
                          .map((entry) => (
                            <div key={entry.userId} className="py-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold">{entry.userName}</span>
                              <span className="tabular-nums">
                                {formatPoints(entry.storedPoints)} / {formatPoints(entry.ledgerPoints)} ({entry.discrepancy >= 0 ? `+${entry.discrepancy}` : entry.discrepancy})
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-6">
                <h2 className="font-display font-bold text-lg text-[#F2F7F4] mb-4">{t.userActivityLog}</h2>
                {overview.recentActivity.length === 0 ? (
                  <p className="text-sm text-[#9AB0A3] py-6 text-center">{t.noActivityYet}</p>
                ) : (
                  <div className="divide-y divide-white/6">
                    {overview.recentActivity.map((act) => (
                      <div key={act.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <span className="font-semibold text-[#F2F7F4]">{act.userName}</span>
                          <span className="text-[#8BA295] mx-2">·</span>
                          <span className="text-emerald-400 font-medium">{act.action}</span>
                          <span className="text-[#9AB0A3] block sm:inline sm:ms-2 text-xs">{act.detail}</span>
                        </div>
                        <span className="text-xs text-[#8BA295] tabular-nums shrink-0">
                          {new Date(act.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* WITHDRAWALS */}
          {tab === 'withdrawals' && (
            <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.withdrawalRequestsTitle}</h2>
                <button
                  type="button"
                  disabled={filteredWithdrawals.length === 0}
                  onClick={handleExportWithdrawalsCsv}
                  className="min-h-[38px] px-3.5 rounded-xl bg-white/6 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs font-semibold text-[#F2F7F4] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.exportCsv}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {([
                  { id: 'all', label: t.filterAll },
                  { id: 'pending', label: t.filterPending },
                  { id: 'approved', label: t.filterApproved },
                  { id: 'rejected', label: t.filterRejected },
                ] as { id: WithdrawalFilter; label: string }[]).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setWithdrawalFilter(item.id)}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      withdrawalFilter === item.id
                        ? 'bg-[#10B981] text-[#04140D]'
                        : 'bg-[#070B09] border border-white/10 text-[#9AB0A3] hover:text-[#F2F7F4]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {filteredWithdrawals.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#9AB0A3]">{t.noWithdrawalsYet}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse min-w-[700px]">
                    <thead>
                      <tr className="border-b border-white/10 text-xs text-[#9AB0A3]">
                        <th className="py-2.5 pe-4 text-start font-medium">{t.colUser}</th>
                        <th className="py-2.5 px-3 text-start font-medium">{t.colMethodAccount}</th>
                        <th className="py-2.5 px-3 text-end font-medium">{t.colAmount}</th>
                        <th className="py-2.5 px-3 text-start font-medium">{t.colStatus}</th>
                        <th className="py-2.5 ps-3 text-end font-medium">{t.colAction}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6 text-sm">
                      {filteredWithdrawals.map((wd) => (
                        <tr key={wd.id}>
                          <td className="py-3.5 pe-4">
                            <p className="font-semibold text-[#F2F7F4]">{wd.userName}</p>
                            <p className="text-xs text-[#8BA295]" dir="ltr">{wd.userEmail}</p>
                          </td>
                          <td className="py-3.5 px-3 text-xs text-[#C4D3CB]">
                            <p className="font-semibold">{wd.method === 'easypaisa' ? t.easypaisa : t.jazzcash}</p>
                            <p className="tabular-nums">
                              {wd.accountTitle} · <span dir="ltr">{wd.accountNumber}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-end font-bold tabular-nums text-[#F2F7F4]">
                            Rs. {wd.amountPkr}
                            <div className="text-[11px] font-normal text-[#8BA295]">
                              {formatPoints(wd.pointsDeducted)} {t.pointsLabel}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-xs">
                            <span
                              className={`font-semibold ${
                                wd.status === 'approved'
                                  ? 'text-emerald-400'
                                  : wd.status === 'rejected'
                                    ? 'text-rose-400'
                                    : 'text-amber-400'
                              }`}
                            >
                              {wd.status === 'approved'
                                ? t.statusApproved
                                : wd.status === 'rejected'
                                  ? t.statusRejected
                                  : t.statusPending}
                            </span>
                            {wd.transactionRef && (
                              <div className="font-mono text-[11px] text-[#9AB0A3] mt-0.5" dir="ltr">
                                {wd.transactionRef}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 ps-3 text-end">
                            {wd.status === 'pending' ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewModal({ withdrawal: wd, action: 'approve' });
                                    setReviewRef('');
                                    setReviewNote('');
                                    setModalError(null);
                                    setError(null);
                                  }}
                                  className="min-h-[36px] px-3 rounded-lg bg-[#10B981] text-[#04140D] font-bold text-xs cursor-pointer"
                                >
                                  {t.approveAction}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewModal({ withdrawal: wd, action: 'reject' });
                                    setReviewRef('');
                                    setReviewNote('');
                                    setModalError(null);
                                    setError(null);
                                  }}
                                  className="min-h-[36px] px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 font-semibold text-xs cursor-pointer"
                                >
                                  {t.rejectAction}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-[#8BA295] tabular-nums">
                                {wd.reviewedAt ? new Date(wd.reviewedAt).toLocaleDateString() : '—'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TASKS */}
          {tab === 'tasks' && (
            <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.adminTabTasks}</h2>
                <button
                  type="button"
                  onClick={openNewTask}
                  className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA472] text-[#04140D] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{t.addTask}</span>
                </button>
              </div>

              <div className="divide-y divide-white/8">
                {tasks.map((task) => (
                  <div key={task.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[#F2F7F4]">
                          {lang === 'ur' && task.titleUr ? task.titleUr : task.titleEn}
                        </h3>
                        {task.titleUr && task.titleEn && (
                          <span className="text-xs text-[#8BA295]">
                            ({lang === 'ur' ? task.titleEn : task.titleUr})
                          </span>
                        )}
                        <span className="text-xs text-[#9AB0A3]">·</span>
                        <span className="text-xs text-emerald-400 font-semibold tabular-nums">
                          +{task.points} {t.pointsLabel}
                        </span>
                        <span className="text-xs text-[#9AB0A3]">·</span>
                        <span className={`text-xs font-medium ${task.active ? 'text-emerald-300' : 'text-[#8BA295]'}`}>
                          {task.active ? t.taskStatusActive : t.taskStatusHidden}
                        </span>
                      </div>
                      <p className="text-xs text-[#9AB0A3] truncate">
                        {lang === 'ur' && task.descriptionUr ? task.descriptionUr : task.descriptionEn}
                      </p>
                      <p className="text-[11px] text-[#8BA295] capitalize">
                        {task.category} · {task.repeatableDaily ? t.repeatableDaily : t.oneTimeTask}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleTaskActive(task)}
                        className="min-h-[36px] px-3 rounded-lg bg-white/6 hover:bg-white/10 text-xs font-semibold text-[#C4D3CB] cursor-pointer"
                      >
                        {task.active ? t.taskStatusHidden : t.taskStatusActive}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditTask(task)}
                        aria-label={`${t.editTask}: ${task.titleEn}`}
                        className="w-9 h-9 rounded-lg bg-white/6 hover:bg-white/12 flex items-center justify-center text-[#C4D3CB] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {confirmDeleteId === task.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                        >
                          {t.deleteTask}?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(task.id)}
                          aria-label={`${t.deleteTask}: ${task.titleEn}`}
                          className="w-9 h-9 rounded-lg bg-rose-500/12 hover:bg-rose-500/25 flex items-center justify-center text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* USERS & ACTIVITY */}
          {tab === 'users' && (
            <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.adminTabUsers}</h2>
                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-[#8BA295] absolute top-1/2 -translate-y-1/2 start-3.5" aria-hidden="true" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder={t.searchUsers}
                      className="w-full h-10 ps-10 pe-3 rounded-xl bg-[#070B09] border border-white/12 text-xs text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={filteredUsers.length === 0}
                    onClick={handleExportUsersCsv}
                    className="min-h-[40px] px-3.5 rounded-xl bg-white/6 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs font-semibold text-[#F2F7F4] inline-flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.exportCsv}</span>
                  </button>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#9AB0A3]">{t.noActivityYet}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse min-w-[680px]">
                    <thead>
                      <tr className="border-b border-white/10 text-xs text-[#9AB0A3]">
                        <th className="py-2.5 pe-4 text-start font-medium">{t.colUser}</th>
                        <th className="py-2.5 px-3 text-start font-medium">{t.colRole}</th>
                        <th className="py-2.5 px-3 text-end font-medium">{t.colPoints}</th>
                        <th className="py-2.5 px-3 text-end font-medium">{t.colTasksAds}</th>
                        <th className="py-2.5 ps-3 text-end font-medium">{t.colAction}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6 text-sm">
                      {filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3.5 pe-4">
                            <p className="font-semibold text-[#F2F7F4]">{u.name}</p>
                            <p className="text-xs text-[#8BA295]" dir="ltr">
                              {u.email}
                              {u.phone ? ` · ${u.phone}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-xs capitalize text-[#C4D3CB]">{u.role}</td>
                          <td className="py-3.5 px-3 text-end font-bold text-emerald-400 tabular-nums">
                            {formatPoints(u.points)}
                          </td>
                          <td className="py-3.5 px-3 text-end text-xs text-[#9AB0A3] tabular-nums">
                            {u.completedTasksCount} / {u.adsWatchedToday}
                          </td>
                          <td className="py-3.5 ps-3 text-end">
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustUser(u);
                                setAdjustDelta('50');
                                setAdjustReason('');
                                setModalError(null);
                                setError(null);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#121C17] hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.adjustPoints}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* ADMOB & REWARD POOL SETTINGS */}
          {tab === 'settings' && settings && (
            <form onSubmit={handleSaveSettings} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* AdMob Gate */}
              <section className="lg:col-span-7 rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-5">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.admobConfigTitle}</h2>
                  <p className="text-xs text-[#9AB0A3] mt-1 leading-relaxed">{t.admobApprovedWarning}</p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, admobMode: 'test' })}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold cursor-pointer ${
                      settings.admobMode === 'test'
                        ? 'bg-[#10B981] border-[#10B981] text-[#04140D]'
                        : 'bg-[#070B09] border-white/10 text-[#C4D3CB]'
                    }`}
                  >
                    {t.testModeLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, admobMode: 'live' })}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold cursor-pointer ${
                      settings.admobMode === 'live'
                        ? 'bg-amber-400 border-amber-400 text-[#1A1200]'
                        : 'bg-[#070B09] border-white/10 text-[#C4D3CB]'
                    }`}
                  >
                    {t.liveModeLabel}
                  </button>
                </div>

                <div className="rounded-2xl bg-[#070B09] border border-white/8 p-4 text-xs font-mono text-[#9AB0A3] space-y-1.5 break-all" dir="ltr">
                  <div className="text-[#C4D3CB] font-sans font-semibold mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span>{t.androidIntegrationGuide}</span>
                    <span className={config.admobEnvConfigured ? 'text-emerald-400' : 'text-amber-300'}>
                      {config.admobEnvConfigured ? t.admobStatusEnvConfigured : t.admobStatusUsingTest}
                    </span>
                  </div>
                  <div>Test App ID: {OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID}</div>
                  <div>Test Rewarded Unit: {OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID}</div>
                  <div className="pt-1 text-[#8BA295]">
                    {t.admobSsvEndpointLabel}: GET /api/ads/ssv ({config.admobSsvEnabled ? 'enabled' : 'disabled'})
                  </div>
                </div>

                <div className="rounded-2xl bg-[#070B09] border border-emerald-500/20 p-4 space-y-2 text-xs text-[#C4D3CB] leading-relaxed">
                  <p className="font-semibold text-[#F2F7F4]">{t.admobWhereToEnterTitle}</p>
                  <ul className="space-y-1.5 list-disc ps-4 text-[#9AB0A3]">
                    <li>{t.admobWhereAndroidFile}</li>
                    <li>{t.admobWhereServerEnv}</li>
                    <li>{t.admobWhereAdminPanel}</li>
                  </ul>
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#070B09] border border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.admobApproved}
                    onChange={(e) => setSettings({ ...settings, admobApproved: e.target.checked })}
                    className="mt-1 accent-[#10B981]"
                  />
                  <span className="text-xs text-[#C4D3CB] leading-relaxed">{t.admobApprovedLabel}</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="admob-live-app" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.admobLiveAppIdLabel}
                    </label>
                    <input
                      id="admob-live-app"
                      type="text"
                      dir="ltr"
                      value={settings.admobLiveAppId}
                      onChange={(e) => setSettings({ ...settings, admobLiveAppId: e.target.value })}
                      placeholder="ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-xs font-mono text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 text-start"
                    />
                    {settings.admobLiveAppId.trim() && (
                      <p
                        className={`text-[11px] mt-1 ${
                          settings.admobLiveAppId.trim().startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)
                            ? 'text-amber-300'
                            : isValidAdmobAppId(settings.admobLiveAppId)
                              ? 'text-emerald-400'
                              : 'text-rose-300'
                        }`}
                      >
                        {settings.admobLiveAppId.trim().startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)
                          ? t.admobTestIdWarning
                          : isValidAdmobAppId(settings.admobLiveAppId)
                            ? t.admobFormatValid
                            : t.admobFormatAppIdInvalid}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="admob-live-unit" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.admobLiveUnitIdLabel}
                    </label>
                    <input
                      id="admob-live-unit"
                      type="text"
                      dir="ltr"
                      value={settings.admobLiveRewardedUnitId}
                      onChange={(e) => setSettings({ ...settings, admobLiveRewardedUnitId: e.target.value })}
                      placeholder="ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-xs font-mono text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 text-start"
                    />
                    {settings.admobLiveRewardedUnitId.trim() && (
                      <p
                        className={`text-[11px] mt-1 ${
                          settings.admobLiveRewardedUnitId.trim().startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)
                            ? 'text-amber-300'
                            : isValidAdmobUnitId(settings.admobLiveRewardedUnitId)
                              ? 'text-emerald-400'
                              : 'text-rose-300'
                        }`}
                      >
                        {settings.admobLiveRewardedUnitId.trim().startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)
                          ? t.admobTestIdWarning
                          : isValidAdmobUnitId(settings.admobLiveRewardedUnitId)
                            ? t.admobFormatValid
                            : t.admobFormatUnitIdInvalid}
                      </p>
                    )}
                  </div>
                </div>

                {/* Generated android/admob.properties export + APK build guide */}
                {(() => {
                  const propsContent = buildAndroidAdmobPropertiesText({
                    admobMode: settings.admobMode,
                    admobApproved: settings.admobApproved,
                    admobLiveAppId: settings.admobLiveAppId,
                    admobLiveRewardedUnitId: settings.admobLiveRewardedUnitId,
                    appUrl: typeof window !== 'undefined' ? window.location.origin : '',
                  });
                  return (
                    <div className="space-y-4 pt-2 border-t border-white/8">
                      <div className="rounded-2xl bg-[#070B09] border border-white/10 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F2F7F4]">{t.admobExportPropsTitle}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(propsContent);
                                  setCopiedProps(true);
                                  window.setTimeout(() => setCopiedProps(false), 2000);
                                } catch {
                                  // ignore clipboard refusal
                                }
                              }}
                              className="min-h-[34px] px-3 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-[11px] font-semibold text-[#F2F7F4] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {copiedProps ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedProps ? t.copied : t.admobCopyProps}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const blob = new Blob([propsContent], { type: 'text/plain;charset=utf-8;' });
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.href = url;
                                link.setAttribute('download', 'admob.properties');
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                URL.revokeObjectURL(url);
                              }}
                              className="min-h-[34px] px-3 rounded-lg bg-[#121C17] hover:bg-emerald-500/20 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{t.admobDownloadProps}</span>
                            </button>
                          </div>
                        </div>
                        <pre className="text-[11px] font-mono text-[#9AB0A3] overflow-x-auto leading-relaxed whitespace-pre-wrap break-all" dir="ltr">
                          {propsContent}
                        </pre>
                      </div>

                      <div className="rounded-2xl bg-[#070B09] border border-white/8 p-4 space-y-2 text-xs">
                        <div className="flex items-center gap-2 font-semibold text-[#F2F7F4]">
                          <Smartphone className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                          <span>{t.admobApkGuideTitle}</span>
                        </div>
                        <ol className="list-decimal ps-5 space-y-1 text-[#9AB0A3] leading-relaxed">
                          <li>{t.admobApkStep1}</li>
                          <li>{t.admobApkStep2}</li>
                          <li>{t.admobApkStep3}</li>
                        </ol>
                      </div>
                    </div>
                  );
                })()}
              </section>

              {/* Reward Pool & Economics */}
              <section className="lg:col-span-5 rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-4">
                <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.rewardPoolConfigTitle}</h2>

                <div>
                  <label htmlFor="pool-pkr" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                    {t.rewardPoolInputLabel}
                  </label>
                  <input
                    id="pool-pkr"
                    type="number"
                    min={0}
                    step={1}
                    value={settings.rewardPoolPkr}
                    onChange={(e) => setSettings({ ...settings, rewardPoolPkr: Number(e.target.value) })}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-[#8BA295] mt-1">{t.rewardPoolHelper}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="pts-per-pkr" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.pointsPerPkrLabel}
                    </label>
                    <input
                      id="pts-per-pkr"
                      type="number"
                      min={1}
                      max={1000}
                      value={settings.pointsPerPkr}
                      onChange={(e) => setSettings({ ...settings, pointsPerPkr: Number(e.target.value) })}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="ref-bonus" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.referralBonusLabel}
                    </label>
                    <input
                      id="ref-bonus"
                      type="number"
                      min={0}
                      max={2000}
                      value={settings.referralBonusPoints}
                      onChange={(e) => setSettings({ ...settings, referralBonusPoints: Number(e.target.value) })}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ad-pts" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.admobRewardPointsLabel}
                    </label>
                    <input
                      id="ad-pts"
                      type="number"
                      min={1}
                      max={500}
                      value={settings.admobRewardPoints}
                      onChange={(e) => setSettings({ ...settings, admobRewardPoints: Number(e.target.value) })}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="ad-limit" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                      {t.admobDailyLimitLabel}
                    </label>
                    <input
                      id="ad-limit"
                      type="number"
                      min={1}
                      max={50}
                      value={settings.admobDailyLimit}
                      onChange={(e) => setSettings({ ...settings, admobDailyLimit: Number(e.target.value) })}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#C4D3CB]">{t.dailyRewardsConfigTitle}</p>
                  <div className="grid grid-cols-7 gap-1.5">
                    {settings.dailyLoginRewards.map((pts, idx) => (
                      <div key={idx} className="space-y-1">
                        <label
                          htmlFor={`daily-rew-${idx}`}
                          className="block text-[10px] text-center text-[#8BA295] tabular-nums"
                        >
                          D{idx + 1}
                        </label>
                        <input
                          id={`daily-rew-${idx}`}
                          type="number"
                          min={1}
                          max={500}
                          value={pts}
                          onChange={(e) => {
                            const next = [...settings.dailyLoginRewards];
                            next[idx] = Number(e.target.value);
                            setSettings({ ...settings, dailyLoginRewards: next });
                          }}
                          className="w-full h-9 px-1 rounded-lg bg-[#070B09] border border-white/12 text-xs text-center text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-3 p-3 rounded-xl bg-[#070B09] border border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.withdrawalsEnabled}
                    onChange={(e) => setSettings({ ...settings, withdrawalsEnabled: e.target.checked })}
                    className="accent-[#10B981]"
                  />
                  <span className="text-xs text-[#C4D3CB]">{t.withdrawalsEnabledLabel}</span>
                </label>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-60 text-[#04140D] font-bold text-sm cursor-pointer"
                >
                  {savingSettings ? t.loading : t.saveSettings}
                </button>
              </section>
            </form>
          )}
        </>
      )}

      {/* Withdrawal Review Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" role="dialog" aria-modal="true">
          <form onSubmit={handleReviewSubmit} className="w-full max-w-md rounded-3xl bg-[#0D1411] border border-white/12 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display font-bold text-lg text-[#F2F7F4]">
                {reviewModal.action === 'approve' ? t.approveModalTitle : t.rejectModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setReviewModal(null);
                  setModalError(null);
                }}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9AB0A3] hover:text-[#F2F7F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-[#070B09] border border-white/8 text-xs text-[#C4D3CB] space-y-1">
              <div className="font-bold text-[#F2F7F4] tabular-nums">
                Rs. {reviewModal.withdrawal.amountPkr} · {reviewModal.withdrawal.method === 'easypaisa' ? t.easypaisa : t.jazzcash}
              </div>
              <div>
                {reviewModal.withdrawal.accountTitle} · <span dir="ltr">{reviewModal.withdrawal.accountNumber}</span>
              </div>
            </div>

            {reviewModal.action === 'approve' ? (
              <div>
                <label htmlFor="review-tid" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                  {t.manualTidLabel}
                </label>
                <input
                  id="review-tid"
                  type="text"
                  dir="ltr"
                  required
                  value={reviewRef}
                  onChange={(e) => setReviewRef(e.target.value)}
                  placeholder={t.manualTidPlaceholder}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm font-mono text-[#F2F7F4] focus:outline-none focus:border-emerald-500 text-start"
                />
              </div>
            ) : (
              <div className="flex items-start gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl p-3">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.rejectRefundHint}</span>
              </div>
            )}

            <div>
              <label htmlFor="review-note" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                {t.adminNoteLabel}
              </label>
              <input
                id="review-note"
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder={t.adminNotePlaceholder}
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setReviewModal(null);
                  setModalError(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-white/6 text-[#C4D3CB] font-semibold text-sm cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={reviewBusy}
                className={`flex-1 min-h-[44px] rounded-xl font-bold text-sm cursor-pointer ${
                  reviewModal.action === 'approve'
                    ? 'bg-[#10B981] text-[#04140D]'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {reviewBusy
                  ? t.loading
                  : reviewModal.action === 'approve'
                    ? t.confirmApprove
                    : t.confirmReject}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Task Editor Modal */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveTask} className="w-full max-w-lg rounded-3xl bg-[#0D1411] border border-white/12 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#F2F7F4]">
                {editingTaskId ? t.editTask : t.addTask}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setTaskModalOpen(false);
                  setModalError(null);
                }}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9AB0A3] hover:text-[#F2F7F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tk-title-en" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                  {t.taskTitleEn}
                </label>
                <input
                  id="tk-title-en"
                  type="text"
                  required
                  value={taskForm.titleEn}
                  onChange={(e) => setTaskForm({ ...taskForm, titleEn: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="tk-title-ur" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                  {t.taskTitleUr}
                </label>
                <input
                  id="tk-title-ur"
                  type="text"
                  dir="rtl"
                  value={taskForm.titleUr}
                  onChange={(e) => setTaskForm({ ...taskForm, titleUr: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tk-desc-en" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                {t.taskDescEn}
              </label>
              <textarea
                id="tk-desc-en"
                required
                rows={2}
                value={taskForm.descriptionEn}
                onChange={(e) => setTaskForm({ ...taskForm, descriptionEn: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="tk-desc-ur" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                {t.taskDescUr}
              </label>
              <textarea
                id="tk-desc-ur"
                rows={2}
                dir="rtl"
                value={taskForm.descriptionUr}
                onChange={(e) => setTaskForm({ ...taskForm, descriptionUr: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tk-cat" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                  {t.taskCategory}
                </label>
                <select
                  id="tk-cat"
                  value={taskForm.category}
                  onChange={(e) => setTaskForm({ ...taskForm, category: e.target.value as TaskCategory })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
                >
                  <option value="daily">{t.filterDaily}</option>
                  <option value="social">{t.filterSocial}</option>
                  <option value="survey">{t.filterSurvey}</option>
                  <option value="video">{t.filterVideo}</option>
                  <option value="referral">{t.filterReferral}</option>
                </select>
              </div>
              <div>
                <label htmlFor="tk-pts" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                  {t.taskPoints}
                </label>
                <input
                  id="tk-pts"
                  type="number"
                  required
                  min={1}
                  max={1000}
                  value={taskForm.points}
                  onChange={(e) => setTaskForm({ ...taskForm, points: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tk-url" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                {t.taskActionUrl}
              </label>
              <input
                id="tk-url"
                type="url"
                dir="ltr"
                value={taskForm.actionUrl}
                onChange={(e) => setTaskForm({ ...taskForm, actionUrl: e.target.value })}
                placeholder="https://..."
                className="w-full h-10 px-3 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500 text-start"
              />
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-xs text-[#C4D3CB]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={taskForm.repeatableDaily}
                  onChange={(e) => setTaskForm({ ...taskForm, repeatableDaily: e.target.checked })}
                  className="accent-[#10B981]"
                />
                <span>{t.taskRepeatable}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={taskForm.active}
                  onChange={(e) => setTaskForm({ ...taskForm, active: e.target.checked })}
                  className="accent-[#10B981]"
                />
                <span>{t.taskActive}</span>
              </label>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-white/6 text-[#C4D3CB] font-semibold text-sm cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={taskBusy}
                className="flex-1 min-h-[44px] rounded-xl bg-[#10B981] text-[#04140D] font-bold text-sm cursor-pointer"
              >
                {taskBusy ? t.loading : t.saveTask}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Adjust User Points Modal */}
      {adjustUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" role="dialog" aria-modal="true">
          <form onSubmit={handleAdjustPoints} className="w-full max-w-md rounded-3xl bg-[#0D1411] border border-white/12 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#F2F7F4]">{t.adjustPointsTitle}</h3>
              <button
                type="button"
                onClick={() => {
                  setAdjustUser(null);
                  setModalError(null);
                }}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9AB0A3] hover:text-[#F2F7F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {modalError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            )}
            <p className="text-xs text-[#9AB0A3]">
              {adjustUser.name} · {t.colPoints}:{' '}
              <span className="text-emerald-400 font-bold tabular-nums">
                {formatPoints(adjustUser.points)} {t.pointsLabel}
              </span>
            </p>
            <div>
              <label htmlFor="adj-delta" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                {t.adjustmentDelta}
              </label>
              <input
                id="adj-delta"
                type="number"
                dir="ltr"
                required
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] tabular-nums focus:outline-none focus:border-emerald-500 text-start"
              />
            </div>
            <div>
              <label htmlFor="adj-reason" className="block text-xs font-medium text-[#C4D3CB] mb-1">
                {t.adjustmentReason}
              </label>
              <input
                id="adj-reason"
                type="text"
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder={t.adminNotePlaceholder}
                className="w-full h-11 px-3.5 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setAdjustUser(null);
                  setModalError(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-white/6 text-[#C4D3CB] font-semibold text-sm cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={adjustBusy}
                className="flex-1 min-h-[44px] rounded-xl bg-[#10B981] text-[#04140D] font-bold text-sm cursor-pointer"
              >
                {adjustBusy ? t.loading : t.applyAdjustment}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
