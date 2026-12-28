import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ShieldAlert, CheckCircle2, AlertCircle, Wallet, X } from 'lucide-react';
import type {
  Language,
  PaymentMethod,
  PointTransaction,
  PublicAppConfig,
  UserProfile,
  WithdrawalRequest,
} from '../types';
import type { Translations } from '../lib/i18n';
import {
  WITHDRAWAL_OPTIONS_PKR,
  calculateWithdrawalProgress,
  evaluateWithdrawalEligibility,
  formatPkr,
  formatPoints,
  pkrToPoints,
  pointsToPkr,
} from '../lib/rewardsRules';

type LedgerFilter = 'all' | 'earned' | 'withdrawals';

interface WalletViewProps {
  user: UserProfile;
  config: PublicAppConfig;
  transactions: PointTransaction[];
  withdrawals: WithdrawalRequest[];
  lang: Language;
  t: Translations;
  onSubmitWithdrawal: (payload: {
    amountPkr: number;
    method: PaymentMethod;
    accountTitle: string;
    accountNumber: string;
  }) => Promise<void>;
  onCancelWithdrawal: (id: string) => Promise<void>;
}

export function WalletView({
  user,
  config,
  transactions,
  withdrawals,
  lang,
  t,
  onSubmitWithdrawal,
  onCancelWithdrawal,
}: WalletViewProps) {
  const [selectedAmount, setSelectedAmount] = useState<number>(WITHDRAWAL_OPTIONS_PKR[0]);
  const [method, setMethod] = useState<PaymentMethod>('easypaisa');
  const [accountTitle, setAccountTitle] = useState(user.name);
  const [accountNumber, setAccountNumber] = useState(user.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Confirm modal before submitting withdrawal
  const [pendingConfirm, setPendingConfirm] = useState<{
    amountPkr: number;
    method: PaymentMethod;
    accountTitle: string;
    accountNumber: string;
    requiredPoints: number;
  } | null>(null);

  // Inline cancel confirmation for pending rows
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Ledger filter
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');

  const prevUserName = useRef(user.name);
  const prevUserPhone = useRef(user.phone);

  useEffect(() => {
    setAccountTitle((curr) =>
      !curr.trim() || curr === prevUserName.current ? user.name : curr
    );
    prevUserName.current = user.name;
  }, [user.name]);

  useEffect(() => {
    setAccountNumber((curr) =>
      !curr.trim() || curr === prevUserPhone.current ? user.phone : curr
    );
    prevUserPhone.current = user.phone;
  }, [user.phone]);

  const pkrEquivalent = pointsToPkr(user.points, config.pointsPerPkr);
  const progress = calculateWithdrawalProgress(user.points, selectedAmount, config.pointsPerPkr);

  const totalEarned = transactions.reduce(
    (sum, tx) => (tx.points > 0 && tx.type !== 'withdrawal_refund' ? sum + tx.points : sum),
    0
  );
  const totalReserved = Math.max(
    0,
    transactions.reduce((sum, tx) => {
      if (tx.type === 'withdrawal_request') return sum + Math.abs(tx.points);
      if (tx.type === 'withdrawal_refund') return sum - Math.abs(tx.points);
      return sum;
    }, 0)
  );

  const filteredTransactions = transactions.filter((tx) => {
    if (ledgerFilter === 'earned') {
      return tx.points > 0 && tx.type !== 'withdrawal_refund';
    }
    if (ledgerFilter === 'withdrawals') {
      return tx.type === 'withdrawal_request' || tx.type === 'withdrawal_refund';
    }
    return true;
  });

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const check = evaluateWithdrawalEligibility({
      userPoints: user.points,
      amountPkr: selectedAmount,
      pointsPerPkr: config.pointsPerPkr,
      method,
      accountTitle,
      accountNumber,
      withdrawalsEnabled: config.withdrawalsEnabled,
    });
    if (!check.ok) {
      const msg = (t as unknown as Record<string, string>)[check.errorKey ?? 'errorGeneric'] || t.errorGeneric;
      setError(msg);
      return;
    }

    setPendingConfirm({
      amountPkr: selectedAmount,
      method,
      accountTitle: accountTitle.trim(),
      accountNumber: check.normalizedNumber,
      requiredPoints: check.requiredPoints,
    });
  }

  async function handleConfirmWithdrawal() {
    if (!pendingConfirm || busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await onSubmitWithdrawal({
        amountPkr: pendingConfirm.amountPkr,
        method: pendingConfirm.method,
        accountTitle: pendingConfirm.accountTitle,
        accountNumber: pendingConfirm.accountNumber,
      });
      setPendingConfirm(null);
      setSuccess(t.withdrawalSubmitted);
    } catch (err) {
      setPendingConfirm(null);
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelRequest(id: string) {
    if (cancellingId) return;
    setCancellingId(id);
    setError(null);
    setSuccess(null);
    try {
      await onCancelWithdrawal(id);
      setConfirmCancelId(null);
      setSuccess(t.requestCancelled);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setCancellingId(null);
    }
  }

  function renderStatusLabel(status: WithdrawalRequest['status']) {
    if (status === 'approved') {
      return <span className="text-xs font-semibold text-emerald-400">{t.statusApproved}</span>;
    }
    if (status === 'rejected') {
      return <span className="text-xs font-semibold text-rose-400">{t.statusRejected}</span>;
    }
    return <span className="text-xs font-semibold text-amber-400">{t.statusPending}</span>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F7F4]">{t.walletTitle}</h1>
          <p className="text-sm text-[#9AB0A3] mt-1">{t.walletSubtitle}</p>
        </div>
        <div className="text-end">
          <div className="text-xs text-[#9AB0A3]">{t.currentBalance}</div>
          <div className="font-display font-bold text-xl text-[#F2F7F4] tabular-nums">
            {formatPoints(user.points)} {t.pointsLabel}{' '}
            <span className="text-sm font-medium text-emerald-400">({formatPkr(pkrEquivalent)})</span>
          </div>
        </div>
      </div>

      {/* Reward pool honesty note */}
      <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-4 flex items-start gap-3">
        <ShieldAlert
          className={`w-5 h-5 shrink-0 mt-0.5 ${config.rewardPoolPkr > 0 ? 'text-emerald-400' : 'text-amber-400'}`}
          aria-hidden="true"
        />
        <div className="text-xs text-[#C4D3CB] leading-relaxed">
          <span className="font-semibold text-[#F2F7F4]">
            {t.rewardPoolTitle}: <span dir="ltr">{formatPkr(config.rewardPoolPkr)}</span>.
          </span>{' '}
          {config.rewardPoolPkr > 0 ? t.poolAvailable : t.poolEmptyWarning}
        </div>
      </div>

      {!config.withdrawalsEnabled && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-sm text-amber-200">
          {t.withdrawalsPausedBanner}
        </div>
      )}

      {/* Withdrawal Form + Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 rounded-3xl bg-[#0D1411] border border-white/8 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            </div>
            <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.withdrawSectionTitle}</h2>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-5">
            {/* Rs. 100 / 500 / 1000 selector */}
            <div>
              <p className="text-xs font-medium text-[#C4D3CB] mb-2">{t.selectAmount}</p>
              <div className="grid grid-cols-3 gap-2.5">
                {config.withdrawalOptionsPkr.map((amt) => {
                  const ptsNeeded = pkrToPoints(amt, config.pointsPerPkr);
                  const active = selectedAmount === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        setSelectedAmount(amt);
                        setError(null);
                      }}
                      className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-500 text-[#F2F7F4]'
                          : 'bg-[#070B09] border-white/10 text-[#C4D3CB] hover:border-white/25'
                      }`}
                    >
                      <div className="font-display font-bold text-sm sm:text-base tabular-nums whitespace-nowrap" dir="ltr">
                        Rs. {amt}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-[#9AB0A3] tabular-nums mt-0.5 leading-tight">
                        <span dir="ltr">{formatPoints(ptsNeeded)}</span> {t.pointsLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected amount payout progress bar */}
              <div className="mt-3 p-3 rounded-xl bg-[#070B09] border border-white/8 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#9AB0A3] tabular-nums">
                    <span dir="ltr">{formatPoints(user.points)} / {formatPoints(progress.required)}</span> {t.pointsLabel}
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      progress.remaining === 0 ? 'text-emerald-400' : 'text-[#C4D3CB]'
                    }`}
                  >
                    {progress.remaining === 0
                      ? '100%'
                      : `${formatPoints(progress.remaining)} ${t.morePointsNeeded}`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Easypaisa / JazzCash selector */}
            <div>
              <p className="text-xs font-medium text-[#C4D3CB] mb-2">{t.selectMethod}</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMethod('easypaisa')}
                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    method === 'easypaisa'
                      ? 'bg-[#10B981] border-[#10B981] text-[#04140D]'
                      : 'bg-[#070B09] border-white/10 text-[#C4D3CB] hover:border-white/25'
                  }`}
                >
                  {t.easypaisa}
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('jazzcash')}
                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    method === 'jazzcash'
                      ? 'bg-[#10B981] border-[#10B981] text-[#04140D]'
                      : 'bg-[#070B09] border-white/10 text-[#C4D3CB] hover:border-white/25'
                  }`}
                >
                  {t.jazzcash}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="wd-title" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                {t.accountTitle}
              </label>
              <input
                id="wd-title"
                type="text"
                value={accountTitle}
                onChange={(e) => setAccountTitle(e.target.value)}
                placeholder={t.accountTitlePlaceholder}
                required
                className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="wd-phone" className="block text-xs font-medium text-[#C4D3CB] mb-1.5">
                {t.mobileNumber}
              </label>
              <input
                id="wd-phone"
                type="tel"
                dir="ltr"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={t.mobileNumberPlaceholder}
                required
                className="w-full h-11 px-4 rounded-xl bg-[#070B09] border border-white/12 text-sm text-[#F2F7F4] placeholder-[#5F7568] focus:outline-none focus:border-emerald-500 tabular-nums text-start"
              />
            </div>

            {error && (
              <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div role="status" className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{success}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !config.withdrawalsEnabled}
              className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-50 disabled:cursor-not-allowed text-[#04140D] font-bold text-sm transition-colors cursor-pointer"
            >
              {busy ? t.loading : `${t.submitWithdrawal} — Rs. ${selectedAmount}`}
            </button>
            <p className="text-xs text-[#8BA295] leading-relaxed">{t.withdrawalNote}</p>
          </form>
        </section>

        {/* Withdrawal Requests History */}
        <section className="lg:col-span-6 rounded-3xl bg-[#0D1411] border border-white/8 p-6 flex flex-col">
          <h2 className="font-display font-bold text-lg text-[#F2F7F4] mb-4">{t.withdrawalRequestsTitle}</h2>
          {withdrawals.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-sm text-[#9AB0A3] text-center">
              {t.noWithdrawalsYet}
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {withdrawals.map((wd) => (
                <div key={wd.id} className="py-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display font-bold text-base text-[#F2F7F4] tabular-nums">
                      Rs. {wd.amountPkr}
                    </span>
                    {renderStatusLabel(wd.status)}
                  </div>
                  <div className="text-xs text-[#9AB0A3] flex flex-wrap items-center gap-1.5 tabular-nums">
                    <span>{wd.method === 'easypaisa' ? t.easypaisa : t.jazzcash}</span>
                    <span aria-hidden="true">·</span>
                    <span>{wd.accountNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(wd.createdAt).toLocaleDateString()}</span>
                  </div>
                  {wd.transactionRef && (
                    <p className="text-xs text-emerald-300 font-mono">
                      {t.transactionRefLabel}: {wd.transactionRef}
                    </p>
                  )}
                  {wd.adminNote && (
                    <p className="text-xs text-[#9AB0A3]">
                      {t.adminNoteLabel}: {wd.adminNote}
                      {wd.status === 'rejected' ? ` (${t.refundedNote})` : ''}
                    </p>
                  )}
                  {wd.status === 'pending' && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      {confirmCancelId === wd.id ? (
                        <>
                          <button
                            type="button"
                            disabled={cancellingId === wd.id}
                            onClick={() => handleCancelRequest(wd.id)}
                            className="min-h-[34px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                          >
                            {cancellingId === wd.id ? t.loading : t.confirmCancelRequest}
                          </button>
                          <button
                            type="button"
                            disabled={cancellingId === wd.id}
                            onClick={() => setConfirmCancelId(null)}
                            className="min-h-[34px] px-3 rounded-lg bg-white/6 hover:bg-white/10 text-[#C4D3CB] text-xs font-semibold cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(wd.id)}
                          className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-[#C4D3CB] hover:text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {t.cancelRequest}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Points History Ledger */}
      <section className="rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.pointsHistoryTitle}</h2>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-[#9AB0A3]">{t.totalEarnedLabel}: </span>
              <span className="font-bold text-emerald-400 tabular-nums">
                +{formatPoints(totalEarned)} {t.pointsLabel}
              </span>
            </div>
            <div>
              <span className="text-[#9AB0A3]">{t.totalReservedLabel}: </span>
              <span className="font-bold text-[#F2F7F4] tabular-nums">
                {formatPoints(totalReserved)} {t.pointsLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {([
            { id: 'all', label: t.filterAll },
            { id: 'earned', label: t.filterEarned },
            { id: 'withdrawals', label: t.filterWithdrawals },
          ] as { id: LedgerFilter; label: string }[]).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLedgerFilter(item.id)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ledgerFilter === item.id
                  ? 'bg-[#10B981] text-[#04140D]'
                  : 'bg-[#070B09] border border-white/10 text-[#9AB0A3] hover:text-[#F2F7F4]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {filteredTransactions.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#9AB0A3]">{t.noTransactionsYet}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse min-w-[480px]">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#9AB0A3]">
                  <th className="py-2.5 pe-4 text-start font-medium">{t.colEntry}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{t.dateLabel}</th>
                  <th className="py-2.5 ps-4 text-end font-medium">{t.pointsLabel}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pe-4 text-[#F2F7F4]">
                      {lang === 'ur' ? tx.descriptionUr : tx.descriptionEn}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#9AB0A3] tabular-nums whitespace-nowrap">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td
                      className={`py-3 ps-4 text-end font-bold tabular-nums whitespace-nowrap ${
                        tx.points >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {tx.points >= 0 ? `+${formatPoints(tx.points)}` : formatPoints(tx.points)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Confirm Withdrawal Modal */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#0D1411] border border-white/12 p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display font-bold text-lg text-[#F2F7F4]">
                {t.confirmWithdrawalTitle}
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingConfirm(null)}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9AB0A3] hover:text-[#F2F7F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#070B09] border border-white/8 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9AB0A3]">{t.colAmount}</span>
                <span className="font-display font-bold text-[#F2F7F4] tabular-nums">
                  Rs. {pendingConfirm.amountPkr}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9AB0A3]">{t.colPoints}</span>
                <span className="font-bold text-amber-400 tabular-nums">
                  -{formatPoints(pendingConfirm.requiredPoints)} {t.pointsLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9AB0A3]">{t.selectMethod}</span>
                <span className="font-semibold text-[#F2F7F4]">
                  {pendingConfirm.method === 'easypaisa' ? t.easypaisa : t.jazzcash}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9AB0A3]">{t.accountTitle}</span>
                <span className="text-[#F2F7F4] text-end truncate max-w-[60%]">
                  {pendingConfirm.accountTitle}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#9AB0A3]">{t.mobileNumber}</span>
                <span className="text-[#F2F7F4] tabular-nums" dir="ltr">
                  {pendingConfirm.accountNumber}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#9AB0A3] leading-relaxed">{t.confirmWithdrawalBody}</p>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingConfirm(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-white/6 hover:bg-white/10 text-[#C4D3CB] font-semibold text-sm cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmWithdrawal}
                className="flex-1 min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-60 text-[#04140D] font-bold text-sm cursor-pointer"
              >
                {busy ? t.loading : t.confirmAndSubmit}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

