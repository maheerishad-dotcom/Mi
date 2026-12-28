import { useEffect, useRef, useState } from 'react';
import { X, ShieldAlert, CheckCircle2, PlaySquare } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import { api, ApiError } from '../lib/api';
import {
  getAndroidAdMobAppId,
  getAndroidAdMobUnitId,
  isAndroidAdMobAvailable,
  showNativeRewardedAd,
} from '../lib/admobBridge';
import type { PointTransaction, UserProfile } from '../types';

interface AdMobModalProps {
  open: boolean;
  userId: string;
  onClose: () => void;
  t: Translations;
  onRewardClaimed: (user: UserProfile, transaction: PointTransaction, rewardPoints: number) => void;
}

interface AdSessionState {
  nonce: string;
  mode: 'test' | 'live';
  appId: string;
  rewardedUnitId: string;
  minWatchSeconds: number;
  rewardPoints: number;
}

export function AdMobModal({ open, userId, onClose, t, onRewardClaimed }: AdMobModalProps) {
  const [session, setSession] = useState<AdSessionState | null>(null);
  const [remaining, setRemaining] = useState(5);
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [nativeActive, setNativeActive] = useState(false);
  const [nativeWaiting, setNativeWaiting] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const cleanupRef = useRef<(() => void) | null>(null);
  const onRewardClaimedRef = useRef(onRewardClaimed);
  onRewardClaimedRef.current = onRewardClaimed;

  useEffect(() => {
    if (!open) {
      cleanupRef.current?.();
      cleanupRef.current = null;
      setSession(null);
      setRemaining(5);
      setError(null);
      setCompleted(false);
      setClaiming(false);
      setNativeActive(false);
      setNativeWaiting(false);
      return;
    }

    let cancelled = false;
    const hasNativeBridge = isAndroidAdMobAvailable();
    setNativeActive(hasNativeBridge);

    async function init() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.startAdSession();
        if (cancelled) return;
        setSession(res);
        setRemaining(res.minWatchSeconds);

        if (hasNativeBridge) {
          setNativeWaiting(true);
          cleanupRef.current = showNativeRewardedAd({
            nonce: res.nonce,
            userId,
            onEarned: async (payload) => {
              setNativeWaiting(false);
              setClaiming(true);
              try {
                const done = await api.completeAdSession(res.nonce, {
                  rewardCallbackConfirmed: true,
                  source: 'android_sdk',
                  rewardAmount: payload.rewardAmount,
                  rewardType: payload.rewardType,
                });
                setCompleted(true);
                onRewardClaimedRef.current(done.user, done.transaction, done.rewardPoints);
              } catch (err) {
                setError(err instanceof ApiError ? err.message : t.errorGeneric);
              } finally {
                setClaiming(false);
              }
            },
            onDismissedIncomplete: () => {
              setNativeWaiting(false);
              setError(t.admobNativeIncomplete);
            },
            onFailed: (message) => {
              setNativeWaiting(false);
              setError(message || t.errorGeneric);
            },
          });
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : t.errorGeneric);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [open, userId, retryToken, t.admobNativeIncomplete, t.errorGeneric]);

  useEffect(() => {
    if (!open || !session || nativeActive || remaining <= 0 || completed) return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, session, nativeActive, remaining, completed]);

  async function handleWebTestCallbackClaim() {
    if (!session || claiming || remaining > 0 || nativeActive) return;
    setClaiming(true);
    setError(null);
    try {
      const res = await api.completeAdSession(session.nonce, {
        rewardCallbackConfirmed: true,
        source: 'web_test',
      });
      setCompleted(true);
      onRewardClaimed(res.user, res.transaction, res.rewardPoints);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.errorGeneric);
    } finally {
      setClaiming(false);
    }
  }

  if (!open) return null;

  const progressPct = session
    ? Math.min(100, Math.round(((session.minWatchSeconds - remaining) / session.minWatchSeconds) * 100))
    : 0;
  const displayedAppId = (nativeActive && getAndroidAdMobAppId()) || session?.appId || '';
  const displayedUnitId = (nativeActive && getAndroidAdMobUnitId()) || session?.rewardedUnitId || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admob-modal-title"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#0D1411] border border-emerald-500/25 overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-white/8">
          <div className="min-w-0">
            <h2 id="admob-modal-title" className="font-display font-bold text-base text-[#F2F7F4] truncate">
              {session?.mode === 'live' ? t.admobModalTitleLive : t.admobModalTitleTest}
            </h2>
            {session && (
              <p className="text-xs text-[#9AB0A3] font-mono tabular-nums mt-0.5 truncate" dir="ltr">
                {t.admobUnitIdLabel}: {displayedUnitId}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#9AB0A3] hover:text-[#F2F7F4] hover:bg-white/5 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {loading ? (
            <div className="py-12 text-center text-sm text-[#9AB0A3]">{t.admobLoading}</div>
          ) : error && !session ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : completed ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" aria-hidden="true" />
              </div>
              <p className="font-display font-bold text-lg text-[#F2F7F4]">
                +{session?.rewardPoints} {t.pointsLabel}
              </p>
              <p className="text-sm text-[#9AB0A3]">{t.admobVerifiedSuccess}</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 min-h-[44px] px-6 rounded-xl bg-[#10B981] hover:bg-[#0EA472] text-[#04140D] font-bold text-sm cursor-pointer"
              >
                {t.navHome}
              </button>
            </div>
          ) : session ? (
            <>
              {/* AdMob test/live creative frame */}
              <div className="rounded-2xl bg-[#070B09] border border-white/10 p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center">
                  <PlaySquare className="w-7 h-7 text-emerald-400" aria-hidden="true" />
                </div>

                <div>
                  <p className="text-xs font-semibold text-emerald-400">
                    {nativeActive ? `${t.admobSdkBadgeNative} · ` : ''}
                    {session.mode === 'test' ? t.testModeLabel : t.liveModeLabel}
                  </p>
                  <p className="text-sm text-[#D6E3DC] mt-2 leading-relaxed">
                    {nativeActive
                      ? t.admobNativeWaiting
                      : session.mode === 'live'
                        ? t.admobLiveRequiresAndroid
                        : t.admobDisclosureTest}
                  </p>
                  {!nativeActive && session.mode === 'test' && (
                    <p className="text-xs text-[#8BA295] mt-2 leading-relaxed">
                      {t.admobWebPreviewNotice}
                    </p>
                  )}
                </div>

                {!nativeActive && session.mode === 'test' && (
                  <div className="pt-2 space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#9AB0A3] tabular-nums">
                      <span>
                        {remaining > 0 ? `${remaining} ${t.admobSecondsLeft}` : t.admobReadyToClaim}
                      </span>
                      <span className="text-emerald-400 font-semibold">
                        +{session.rewardPoints} {t.pointsLabel}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full bg-[#10B981] transition-[width] duration-700 ease-linear"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="text-xs text-[#8BA295] font-mono space-y-1 break-all" dir="ltr">
                <div>{t.admobAppIdLabel}: {displayedAppId}</div>
                <div>{t.admobUnitIdLabel}: {displayedUnitId}</div>
              </div>

              {error && (
                <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-[#C4D3CB] font-semibold text-sm cursor-pointer"
                >
                  {t.cancel}
                </button>
                {!nativeActive && session.mode === 'test' && (
                  <button
                    type="button"
                    disabled={remaining > 0 || claiming}
                    onClick={handleWebTestCallbackClaim}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA472] disabled:opacity-45 disabled:cursor-not-allowed text-[#04140D] font-bold text-sm cursor-pointer"
                  >
                    {claiming ? t.loading : t.admobClaimReward}
                  </button>
                )}
                {nativeActive && nativeWaiting && (
                  <div className="flex-1 min-h-[44px] px-3 rounded-xl bg-white/5 text-[#9AB0A3] text-xs font-semibold flex items-center justify-center">
                    {claiming ? t.loading : t.admobLoading}
                  </div>
                )}
                {nativeActive && !nativeWaiting && !completed && error && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setRetryToken((prev) => prev + 1);
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA472] text-[#04140D] font-bold text-sm cursor-pointer"
                  >
                    {t.admobRetryAd}
                  </button>
                )}
              </div>
              {!nativeActive && session.mode === 'test' && remaining > 0 && (
                <p className="text-center text-xs text-[#8BA295]">{t.admobCloseEarlyWarning}</p>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

