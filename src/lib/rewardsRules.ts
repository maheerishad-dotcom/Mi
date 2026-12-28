import type { AppSettings, PaymentMethod, RewardTask } from '../types';

export const WITHDRAWAL_OPTIONS_PKR = [100, 500, 1000] as const;
export type WithdrawalAmountPkr = (typeof WITHDRAWAL_OPTIONS_PKR)[number];

export const OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
export const OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID = 'ca-app-pub-3940256099942544/5224354917';
export const GOOGLE_TEST_PUBLISHER_PREFIX = 'ca-app-pub-3940256099942544';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  pointsPerPkr: 10,
  dailyLoginRewards: [10, 15, 20, 25, 35, 50, 75],
  referralBonusPoints: 50,
  admobRewardPoints: 15,
  admobDailyLimit: 5,
  admobMinWatchSeconds: 5,
  admobMode: 'test',
  admobApproved: false,
  admobTestAppId: OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
  admobTestRewardedUnitId: OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
  admobLiveAppId: 'ca-app-pub-3824433600985393~3198327483',
  admobLiveRewardedUnitId: 'ca-app-pub-3824433600985393/7731158389',
  rewardPoolPkr: 0,
  withdrawalsEnabled: true,
};

export function pointsToPkr(points: number, pointsPerPkr: number): number {
  if (!Number.isFinite(points) || !Number.isFinite(pointsPerPkr) || pointsPerPkr <= 0) {
    return 0;
  }
  return Math.floor((Math.max(0, points) / pointsPerPkr) * 100) / 100;
}

export function pkrToPoints(amountPkr: number, pointsPerPkr: number): number {
  if (!Number.isFinite(amountPkr) || !Number.isFinite(pointsPerPkr) || pointsPerPkr <= 0) {
    return 0;
  }
  return Math.ceil(Math.max(0, amountPkr) * pointsPerPkr);
}

export function isValidWithdrawalAmount(amountPkr: number): amountPkr is WithdrawalAmountPkr {
  return (WITHDRAWAL_OPTIONS_PKR as readonly number[]).includes(amountPkr);
}

export function isValidPakistaniMobile(phone: string): boolean {
  return /^03\d{9}$/.test(phone.trim());
}

export function normalizePakistaniMobile(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+923') && digits.length === 13) {
    return '0' + digits.slice(3);
  }
  if (digits.startsWith('923') && digits.length === 12) {
    return '0' + digits.slice(2);
  }
  return digits;
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function validateSafeExternalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidAdmobAppId(id: string): boolean {
  return /^ca-app-pub-\d{16}~\d{10}$/.test(id.trim());
}

export function isValidAdmobUnitId(id: string): boolean {
  return /^ca-app-pub-\d{16}\/\d{10}$/.test(id.trim());
}

export function canEnableLiveAdmob(settings: Pick<
  AppSettings,
  'admobApproved' | 'admobLiveAppId' | 'admobLiveRewardedUnitId'
>): { allowed: boolean; reason?: string } {
  if (!settings.admobApproved) {
    return {
      allowed: false,
      reason: 'AdMob production approval must be confirmed before enabling live ads.',
    };
  }
  const appId = settings.admobLiveAppId.trim();
  const unitId = settings.admobLiveRewardedUnitId.trim();
  if (!isValidAdmobAppId(appId)) {
    return {
      allowed: false,
      reason: 'Live AdMob App ID must match ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX.',
    };
  }
  if (!isValidAdmobUnitId(unitId)) {
    return {
      allowed: false,
      reason: 'Live Rewarded Ad Unit ID must match ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX.',
    };
  }
  if (appId.startsWith(GOOGLE_TEST_PUBLISHER_PREFIX) || unitId.startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)) {
    return {
      allowed: false,
      reason: 'Live mode cannot use Google test publisher IDs.',
    };
  }
  return { allowed: true };
}

export function getActiveAdmobIds(settings: AppSettings): {
  mode: 'test' | 'live';
  appId: string;
  rewardedUnitId: string;
} {
  if (settings.admobMode === 'live' && canEnableLiveAdmob(settings).allowed) {
    return {
      mode: 'live',
      appId: settings.admobLiveAppId.trim(),
      rewardedUnitId: settings.admobLiveRewardedUnitId.trim(),
    };
  }
  return {
    mode: 'test',
    appId: settings.admobTestAppId.trim() || OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
    rewardedUnitId: settings.admobTestRewardedUnitId.trim() || OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
  };
}

export function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getPreviousUtcDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function computeDailyClaimOutcome(params: {
  lastClaimDate: string | null;
  currentStreakDay: number;
  todayKey: string;
  dailyRewards: number[];
}): { canClaim: boolean; nextStreakDay: number; rewardPoints: number } {
  const { lastClaimDate, currentStreakDay, todayKey, dailyRewards } = params;
  if (lastClaimDate === todayKey) {
    return { canClaim: false, nextStreakDay: currentStreakDay, rewardPoints: 0 };
  }
  const yesterdayKey = getPreviousUtcDateKey(todayKey);
  const continued = lastClaimDate === yesterdayKey;
  const maxDays = Math.max(1, dailyRewards.length);
  const nextStreakDay = continued ? (currentStreakDay % maxDays) + 1 : 1;
  const rewardPoints = Math.max(0, Math.floor(dailyRewards[nextStreakDay - 1] ?? dailyRewards[0] ?? 10));
  return { canClaim: true, nextStreakDay, rewardPoints };
}

export function getTaskCompletionKey(task: Pick<RewardTask, 'id' | 'repeatableDaily'>, todayKey: string): string {
  return task.repeatableDaily ? `${task.id}::${todayKey}` : task.id;
}

export function evaluateWithdrawalEligibility(params: {
  userPoints: number;
  amountPkr: number;
  pointsPerPkr: number;
  method: PaymentMethod;
  accountTitle: string;
  accountNumber: string;
  withdrawalsEnabled: boolean;
}): { ok: boolean; requiredPoints: number; normalizedNumber: string; errorKey?: string } {
  if (!params.withdrawalsEnabled) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: '',
      errorKey: 'errorWithdrawalsPaused',
    };
  }
  if (!isValidWithdrawalAmount(params.amountPkr)) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: '',
      errorKey: 'errorInvalidAmount',
    };
  }
  if (params.method !== 'easypaisa' && params.method !== 'jazzcash') {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: '',
      errorKey: 'errorInvalidMethod',
    };
  }
  const title = params.accountTitle.trim();
  if (title.length < 3 || title.length > 80) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: '',
      errorKey: 'errorInvalidAccountTitle',
    };
  }
  const normalizedNumber = normalizePakistaniMobile(params.accountNumber);
  if (!isValidPakistaniMobile(normalizedNumber)) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber,
      errorKey: 'errorInvalidPhone',
    };
  }
  const requiredPoints = pkrToPoints(params.amountPkr, params.pointsPerPkr);
  if (params.userPoints < requiredPoints) {
    return {
      ok: false,
      requiredPoints,
      normalizedNumber,
      errorKey: 'errorInsufficientPoints',
    };
  }
  return { ok: true, requiredPoints, normalizedNumber };
}

export function formatPoints(points: number): string {
  return Math.round(points).toLocaleString('en-US');
}

export function formatPkr(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${num.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function maskPhoneNumber(phone: string): string {
  const clean = phone.trim();
  if (clean.length < 7) return clean;
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}

export function generateReferralCode(name: string, uniqueSuffix: string): string {
  const cleanName = name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(2, 'M');
  const suffix = uniqueSuffix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  return `MHR-${cleanName}${suffix}`;
}

export function calculateWithdrawalProgress(
  userPoints: number,
  targetAmountPkr: number,
  pointsPerPkr: number
): { required: number; remaining: number; percent: number } {
  const required = pkrToPoints(targetAmountPkr, pointsPerPkr);
  if (required <= 0) {
    return { required: 0, remaining: 0, percent: 0 };
  }
  const safePoints = Math.max(0, Math.floor(userPoints));
  const remaining = Math.max(0, required - safePoints);
  const percent = Math.min(100, Math.round((safePoints / required) * 100));
  return { required, remaining, percent };
}

export function recalculateLedgerBalance(
  transactions: Array<{ userId: string; points: number }>,
  userId: string
): number {
  let sum = 0;
  for (const tx of transactions) {
    if (tx.userId === userId && Number.isFinite(tx.points)) {
      sum += tx.points;
    }
  }
  return sum;
}

export function validateDailyLoginRewardsArray(input: unknown): number[] | null {
  if (!Array.isArray(input) || input.length !== 7) return null;
  const result: number[] = [];
  for (const item of input) {
    const val = Math.floor(Number(item));
    if (!Number.isFinite(val) || val < 1 || val > 500) return null;
    result.push(val);
  }
  return result;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  // Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface AdmobEnvInput {
  ADMOB_APP_ID?: string;
  ADMOB_REWARDED_UNIT_ID?: string;
  ADMOB_MODE?: string;
  ADMOB_APPROVED?: string;
  ADMOB_SSV_CALLBACK_ENABLED?: string;
  NODE_ENV?: string;
}

export interface ResolvedAdmobConfig {
  mode: 'test' | 'live';
  appId: string;
  rewardedUnitId: string;
  source: 'env' | 'admin' | 'test';
  envConfigured: boolean;
  ssvEnabled: boolean;
}

export function resolveAdmobEnvConfig(
  env: AdmobEnvInput,
  settings: AppSettings
): ResolvedAdmobConfig {
  const envAppId = String(env.ADMOB_APP_ID ?? '').trim();
  const envUnitId = String(env.ADMOB_REWARDED_UNIT_ID ?? '').trim();
  const envApproved = String(env.ADMOB_APPROVED ?? '').trim().toLowerCase() === 'true';
  const envWantsLive = String(env.ADMOB_MODE ?? '').trim().toLowerCase() === 'live';
  const ssvEnabled = String(env.ADMOB_SSV_CALLBACK_ENABLED ?? '').trim().toLowerCase() === 'true';

  const envHasPlaceholders =
    Boolean(envAppId) &&
    Boolean(envUnitId) &&
    !envAppId.includes('YOUR_ADMOB') &&
    !envUnitId.includes('YOUR_ADMOB');

  const envConfigured =
    envHasPlaceholders &&
    isValidAdmobAppId(envAppId) &&
    isValidAdmobUnitId(envUnitId);

  const testAppId = settings.admobTestAppId.trim() || OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID;
  const testUnitId = settings.admobTestRewardedUnitId.trim() || OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID;

  // Never serve live ads from .env unless explicitly set to live, approved, and valid non-test IDs.
  if (envWantsLive && envApproved && envConfigured) {
    const envCheck = canEnableLiveAdmob({
      admobApproved: true,
      admobLiveAppId: envAppId,
      admobLiveRewardedUnitId: envUnitId,
    });
    if (envCheck.allowed) {
      return {
        mode: 'live',
        appId: envAppId,
        rewardedUnitId: envUnitId,
        source: 'env',
        envConfigured: true,
        ssvEnabled,
      };
    }
  }

  // Otherwise check admin-saved live settings (still strictly gated by approval + non-test IDs).
  if (settings.admobMode === 'live' && canEnableLiveAdmob(settings).allowed) {
    return {
      mode: 'live',
      appId: settings.admobLiveAppId.trim(),
      rewardedUnitId: settings.admobLiveRewardedUnitId.trim(),
      source: 'admin',
      envConfigured,
      ssvEnabled,
    };
  }

  return {
    mode: 'test',
    appId: testAppId,
    rewardedUnitId: testUnitId,
    source: 'test',
    envConfigured,
    ssvEnabled,
  };
}

export function evaluateRewardCallbackGrant(params: {
  sessionUserId: string;
  requestUserId: string;
  rewardCallbackConfirmed: boolean;
  source: 'android_sdk' | 'web_test';
  elapsedSec: number;
  minWatchSeconds: number;
  sessionMode: 'test' | 'live';
}): { allowed: boolean; error?: string } {
  if (!params.sessionUserId || params.sessionUserId !== params.requestUserId) {
    return { allowed: false, error: 'Invalid or expired ad verification session.' };
  }
  if (!params.rewardCallbackConfirmed) {
    return {
      allowed: false,
      error: 'Reward points are granted only after the ad reward callback confirms completion.',
    };
  }
  if (params.source === 'web_test') {
    if (params.sessionMode === 'live') {
      return {
        allowed: false,
        error: 'Live rewarded ads must be completed inside the Android app via Google Mobile Ads SDK.',
      };
    }
    if (params.elapsedSec + 0.5 < params.minWatchSeconds) {
      return {
        allowed: false,
        error: 'Please wait until the rewarded ad finishes before claiming.',
      };
    }
  } else if (params.elapsedSec < 1) {
    // Even native callbacks must take at least 1 second after session start.
    return {
      allowed: false,
      error: 'Reward callback received too early to verify.',
    };
  }
  return { allowed: true };
}

export function validateAdmobBridgePayload(input: unknown): {
  status: 'earned' | 'dismissed_earned' | 'dismissed_incomplete' | 'failed';
  nonce: string;
  rewardAmount: number;
  rewardType: string;
  error?: string;
} | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  const status = obj.status;
  if (
    status !== 'earned' &&
    status !== 'dismissed_earned' &&
    status !== 'dismissed_incomplete' &&
    status !== 'failed'
  ) {
    return null;
  }
  const nonce = typeof obj.nonce === 'string' ? obj.nonce.trim() : '';
  if (!nonce) return null;
  const rewardAmount = Number.isFinite(Number(obj.rewardAmount))
    ? Math.max(0, Math.floor(Number(obj.rewardAmount)))
    : 0;
  const rewardType = typeof obj.rewardType === 'string' ? obj.rewardType.slice(0, 64) : '';
  const error = typeof obj.error === 'string' ? obj.error.slice(0, 240) : undefined;
  return { status, nonce, rewardAmount, rewardType, error };
}

export function buildAndroidAdmobPropertiesText(params: {
  admobMode: 'test' | 'live';
  admobApproved: boolean;
  admobLiveAppId: string;
  admobLiveRewardedUnitId: string;
  appUrl: string;
}): string {
  const cleanUrl = /^https:\/\/[^\s]+$/.test(params.appUrl.trim())
    ? params.appUrl.trim()
    : 'https://ais-pre-5mhwl6f4eaf7dno7t76kym-249586235987.asia-northeast1.run.app';
  const liveCheck = canEnableLiveAdmob({
    admobApproved: params.admobApproved,
    admobLiveAppId: params.admobLiveAppId,
    admobLiveRewardedUnitId: params.admobLiveRewardedUnitId,
  });
  const useLive = params.admobMode === 'live' && liveCheck.allowed;
  const appId = params.admobLiveAppId.trim() || 'YOUR_ADMOB_APP_ID_HERE';
  const unitId = params.admobLiveRewardedUnitId.trim() || 'YOUR_ADMOB_REWARDED_AD_UNIT_ID_HERE';

  return [
    '# Place this file at: android/admob.properties (gitignored)',
    '# Debug builds ALWAYS enforce Google official test IDs.',
    `ADMOB_USE_TEST_ADS=${useLive ? 'false' : 'true'}`,
    `ADMOB_APPROVED=${useLive ? 'true' : 'false'}`,
    `ADMOB_APP_ID=${appId}`,
    `ADMOB_REWARDED_AD_UNIT_ID=${unitId}`,
    `MAHEER_APP_URL=${cleanUrl}`,
    '',
  ].join('\n');
}
