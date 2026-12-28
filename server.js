// server.ts
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

// src/lib/rewardsRules.ts
var WITHDRAWAL_OPTIONS_PKR = [100, 500, 1e3];
var OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID = "ca-app-pub-3940256099942544~3347511713";
var OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID = "ca-app-pub-3940256099942544/5224354917";
var GOOGLE_TEST_PUBLISHER_PREFIX = "ca-app-pub-3940256099942544";
var DEFAULT_APP_SETTINGS = {
  pointsPerPkr: 10,
  dailyLoginRewards: [10, 15, 20, 25, 35, 50, 75],
  referralBonusPoints: 50,
  admobRewardPoints: 15,
  admobDailyLimit: 5,
  admobMinWatchSeconds: 5,
  admobMode: "test",
  admobApproved: false,
  admobTestAppId: OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
  admobTestRewardedUnitId: OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
  admobLiveAppId: "ca-app-pub-3824433600985393~3198327483",
  admobLiveRewardedUnitId: "ca-app-pub-3824433600985393/7731158389",
  rewardPoolPkr: 0,
  withdrawalsEnabled: true
};
function pointsToPkr(points, pointsPerPkr) {
  if (!Number.isFinite(points) || !Number.isFinite(pointsPerPkr) || pointsPerPkr <= 0) {
    return 0;
  }
  return Math.floor(Math.max(0, points) / pointsPerPkr * 100) / 100;
}
function pkrToPoints(amountPkr, pointsPerPkr) {
  if (!Number.isFinite(amountPkr) || !Number.isFinite(pointsPerPkr) || pointsPerPkr <= 0) {
    return 0;
  }
  return Math.ceil(Math.max(0, amountPkr) * pointsPerPkr);
}
function isValidWithdrawalAmount(amountPkr) {
  return WITHDRAWAL_OPTIONS_PKR.includes(amountPkr);
}
function isValidPakistaniMobile(phone) {
  return /^03\d{9}$/.test(phone.trim());
}
function normalizePakistaniMobile(phone) {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+923") && digits.length === 13) {
    return "0" + digits.slice(3);
  }
  if (digits.startsWith("923") && digits.length === 12) {
    return "0" + digits.slice(2);
  }
  return digits;
}
function validateEmail(email) {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}
function validateSafeExternalUrl(url) {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function isValidAdmobAppId(id) {
  return /^ca-app-pub-\d{16}~\d{10}$/.test(id.trim());
}
function isValidAdmobUnitId(id) {
  return /^ca-app-pub-\d{16}\/\d{10}$/.test(id.trim());
}
function canEnableLiveAdmob(settings) {
  if (!settings.admobApproved) {
    return {
      allowed: false,
      reason: "AdMob production approval must be confirmed before enabling live ads."
    };
  }
  const appId = settings.admobLiveAppId.trim();
  const unitId = settings.admobLiveRewardedUnitId.trim();
  if (!isValidAdmobAppId(appId)) {
    return {
      allowed: false,
      reason: "Live AdMob App ID must match ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX."
    };
  }
  if (!isValidAdmobUnitId(unitId)) {
    return {
      allowed: false,
      reason: "Live Rewarded Ad Unit ID must match ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX."
    };
  }
  if (appId.startsWith(GOOGLE_TEST_PUBLISHER_PREFIX) || unitId.startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)) {
    return {
      allowed: false,
      reason: "Live mode cannot use Google test publisher IDs."
    };
  }
  return { allowed: true };
}
function getUtcDateKey(now = /* @__PURE__ */ new Date()) {
  return now.toISOString().slice(0, 10);
}
function getPreviousUtcDateKey(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}
function computeDailyClaimOutcome(params) {
  const { lastClaimDate, currentStreakDay, todayKey, dailyRewards } = params;
  if (lastClaimDate === todayKey) {
    return { canClaim: false, nextStreakDay: currentStreakDay, rewardPoints: 0 };
  }
  const yesterdayKey = getPreviousUtcDateKey(todayKey);
  const continued = lastClaimDate === yesterdayKey;
  const maxDays = Math.max(1, dailyRewards.length);
  const nextStreakDay = continued ? currentStreakDay % maxDays + 1 : 1;
  const rewardPoints = Math.max(0, Math.floor(dailyRewards[nextStreakDay - 1] ?? dailyRewards[0] ?? 10));
  return { canClaim: true, nextStreakDay, rewardPoints };
}
function getTaskCompletionKey(task, todayKey) {
  return task.repeatableDaily ? `${task.id}::${todayKey}` : task.id;
}
function evaluateWithdrawalEligibility(params) {
  if (!params.withdrawalsEnabled) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: "",
      errorKey: "errorWithdrawalsPaused"
    };
  }
  if (!isValidWithdrawalAmount(params.amountPkr)) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: "",
      errorKey: "errorInvalidAmount"
    };
  }
  if (params.method !== "easypaisa" && params.method !== "jazzcash") {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: "",
      errorKey: "errorInvalidMethod"
    };
  }
  const title = params.accountTitle.trim();
  if (title.length < 3 || title.length > 80) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber: "",
      errorKey: "errorInvalidAccountTitle"
    };
  }
  const normalizedNumber = normalizePakistaniMobile(params.accountNumber);
  if (!isValidPakistaniMobile(normalizedNumber)) {
    return {
      ok: false,
      requiredPoints: 0,
      normalizedNumber,
      errorKey: "errorInvalidPhone"
    };
  }
  const requiredPoints = pkrToPoints(params.amountPkr, params.pointsPerPkr);
  if (params.userPoints < requiredPoints) {
    return {
      ok: false,
      requiredPoints,
      normalizedNumber,
      errorKey: "errorInsufficientPoints"
    };
  }
  return { ok: true, requiredPoints, normalizedNumber };
}
function generateReferralCode(name, uniqueSuffix) {
  const cleanName = name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(2, "M");
  const suffix = uniqueSuffix.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  return `MHR-${cleanName}${suffix}`;
}
function recalculateLedgerBalance(transactions, userId) {
  let sum = 0;
  for (const tx of transactions) {
    if (tx.userId === userId && Number.isFinite(tx.points)) {
      sum += tx.points;
    }
  }
  return sum;
}
function validateDailyLoginRewardsArray(input) {
  if (!Array.isArray(input) || input.length !== 7) return null;
  const result = [];
  for (const item of input) {
    const val = Math.floor(Number(item));
    if (!Number.isFinite(val) || val < 1 || val > 500) return null;
    result.push(val);
  }
  return result;
}
function resolveAdmobEnvConfig(env, settings) {
  const envAppId = String(env.ADMOB_APP_ID ?? "").trim();
  const envUnitId = String(env.ADMOB_REWARDED_UNIT_ID ?? "").trim();
  const envApproved = String(env.ADMOB_APPROVED ?? "").trim().toLowerCase() === "true";
  const envWantsLive = String(env.ADMOB_MODE ?? "").trim().toLowerCase() === "live";
  const ssvEnabled = String(env.ADMOB_SSV_CALLBACK_ENABLED ?? "").trim().toLowerCase() === "true";
  const envHasPlaceholders = Boolean(envAppId) && Boolean(envUnitId) && !envAppId.includes("YOUR_ADMOB") && !envUnitId.includes("YOUR_ADMOB");
  const envConfigured = envHasPlaceholders && isValidAdmobAppId(envAppId) && isValidAdmobUnitId(envUnitId);
  const testAppId = settings.admobTestAppId.trim() || OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID;
  const testUnitId = settings.admobTestRewardedUnitId.trim() || OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID;
  if (envWantsLive && envApproved && envConfigured) {
    const envCheck = canEnableLiveAdmob({
      admobApproved: true,
      admobLiveAppId: envAppId,
      admobLiveRewardedUnitId: envUnitId
    });
    if (envCheck.allowed) {
      return {
        mode: "live",
        appId: envAppId,
        rewardedUnitId: envUnitId,
        source: "env",
        envConfigured: true,
        ssvEnabled
      };
    }
  }
  if (settings.admobMode === "live" && canEnableLiveAdmob(settings).allowed) {
    return {
      mode: "live",
      appId: settings.admobLiveAppId.trim(),
      rewardedUnitId: settings.admobLiveRewardedUnitId.trim(),
      source: "admin",
      envConfigured,
      ssvEnabled
    };
  }
  return {
    mode: "test",
    appId: testAppId,
    rewardedUnitId: testUnitId,
    source: "test",
    envConfigured,
    ssvEnabled
  };
}
function evaluateRewardCallbackGrant(params) {
  if (!params.sessionUserId || params.sessionUserId !== params.requestUserId) {
    return { allowed: false, error: "Invalid or expired ad verification session." };
  }
  if (!params.rewardCallbackConfirmed) {
    return {
      allowed: false,
      error: "Reward points are granted only after the ad reward callback confirms completion."
    };
  }
  if (params.source === "web_test") {
    if (params.sessionMode === "live") {
      return {
        allowed: false,
        error: "Live rewarded ads must be completed inside the Android app via Google Mobile Ads SDK."
      };
    }
    if (params.elapsedSec + 0.5 < params.minWatchSeconds) {
      return {
        allowed: false,
        error: "Please wait until the rewarded ad finishes before claiming."
      };
    }
  } else if (params.elapsedSec < 1) {
    return {
      allowed: false,
      error: "Reward callback received too early to verify."
    };
  }
  return { allowed: true };
}

// server.ts
dotenv.config();
var PORT = Number(process.env.PORT || 3e3);
var DATA_DIR = path.resolve(process.cwd(), "data");
var STORE_PATH = path.resolve(DATA_DIR, "store.json");
var STORE_BACKUP_PATH = path.resolve(DATA_DIR, "store.backup.json");
var SESSION_TTL_MS = 1e3 * 60 * 60 * 24;
var AD_COOLDOWN_MS = 3e3;
var sessions = /* @__PURE__ */ new Map();
var adNonces = /* @__PURE__ */ new Map();
var lastAdCompletedAt = /* @__PURE__ */ new Map();
var processedSsvTxIds = /* @__PURE__ */ new Set();
var cachedAdmobKeys = null;
var authAttempts = /* @__PURE__ */ new Map();
var SEEDED_TASKS = [
  {
    id: "task-daily-checkin-guide",
    titleEn: "Read today\u2019s community update",
    titleUr: "\u0622\u062C \u06A9\u06CC \u06A9\u0645\u06CC\u0648\u0646\u0679\u06CC \u0627\u067E \u0688\u06CC\u0679 \u067E\u0691\u06BE\u06CC\u06BA",
    descriptionEn: "Review how daily rewards, AdMob test ads, and manual payout verification work in Maheer Earning.",
    descriptionUr: "\u062C\u0627\u0646\u06CC\u06BA \u06A9\u06C1 \u0645\u0627\u06C1\u06CC\u0631 \u0627\u0631\u0646\u0646\u06AF \u0645\u06CC\u06BA \u0631\u0648\u0632\u0627\u0646\u06C1 \u0627\u0646\u0639\u0627\u0645\u0627\u062A\u060C \u0679\u06CC\u0633\u0679 \u0627\u0634\u062A\u06C1\u0627\u0631\u0627\u062A \u0627\u0648\u0631 \u0627\u062F\u0627\u0626\u06CC\u06AF\u06CC \u06A9\u06CC \u062A\u0635\u062F\u06CC\u0642 \u06A9\u06CC\u0633\u06D2 \u06A9\u0627\u0645 \u06A9\u0631\u062A\u06CC \u06C1\u06D2\u06D4",
    category: "daily",
    points: 10,
    repeatableDaily: true,
    actionUrl: "",
    verificationHintEn: "Confirm after reading the update.",
    verificationHintUr: "\u067E\u0691\u06BE\u0646\u06D2 \u06A9\u06D2 \u0628\u0639\u062F \u062A\u0635\u062F\u06CC\u0642 \u06A9\u0631\u06CC\u06BA\u06D4",
    active: true,
    createdAt: (/* @__PURE__ */ new Date("2026-12-01T00:00:00.000Z")).toISOString()
  },
  {
    id: "task-profile-review",
    titleEn: "Complete your account profile",
    titleUr: "\u0627\u067E\u0646\u06CC \u067E\u0631\u0648\u0641\u0627\u0626\u0644 \u0645\u06A9\u0645\u0644 \u06A9\u0631\u06CC\u06BA",
    descriptionEn: "Verify your preferred language (English or Urdu) and add your contact mobile number in Profile settings.",
    descriptionUr: "\u067E\u0631\u0648\u0641\u0627\u0626\u0644 \u0633\u06CC\u0679\u0646\u06AF\u0632 \u0645\u06CC\u06BA \u0627\u067E\u0646\u06CC \u0632\u0628\u0627\u0646 \u0627\u0648\u0631 \u0631\u0627\u0628\u0637\u06C1 \u0645\u0648\u0628\u0627\u0626\u0644 \u0646\u0645\u0628\u0631 \u06A9\u06CC \u062A\u0635\u062F\u06CC\u0642 \u06A9\u0631\u06CC\u06BA\u06D4",
    category: "survey",
    points: 20,
    repeatableDaily: false,
    actionUrl: "",
    verificationHintEn: "Confirm once your profile details are updated.",
    verificationHintUr: "\u067E\u0631\u0648\u0641\u0627\u0626\u0644 \u0645\u062D\u0641\u0648\u0638 \u06A9\u0631\u0646\u06D2 \u06A9\u06D2 \u0628\u0639\u062F \u062A\u0635\u062F\u06CC\u0642 \u06A9\u0631\u06CC\u06BA\u06D4",
    active: true,
    createdAt: (/* @__PURE__ */ new Date("2026-12-01T00:00:00.000Z")).toISOString()
  },
  {
    id: "task-daily-poll",
    titleEn: "Quick preference check-in",
    titleUr: "\u0645\u062E\u062A\u0635\u0631 \u067E\u0633\u0646\u062F\u06CC\u062F\u06C1 \u0622\u067E\u0634\u0646 \u0633\u0631\u0648\u06D2",
    descriptionEn: "Help prioritize upcoming reward tasks by confirming your daily check-in participation.",
    descriptionUr: "\u0646\u0626\u06D2 \u0679\u0627\u0633\u06A9\u0633 \u06A9\u06CC \u062A\u0631\u062C\u06CC\u062D \u06A9\u06D2 \u0644\u06CC\u06D2 \u0627\u067E\u0646\u06CC \u0631\u0648\u0632\u0627\u0646\u06C1 \u0634\u0645\u0648\u0644\u06CC\u062A \u06A9\u06CC \u062A\u0635\u062F\u06CC\u0642 \u06A9\u0631\u06CC\u06BA\u06D4",
    category: "survey",
    points: 15,
    repeatableDaily: true,
    actionUrl: "",
    verificationHintEn: "One claim allowed per UTC day.",
    verificationHintUr: "\u0631\u0648\u0632\u0627\u0646\u06C1 \u0627\u06CC\u06A9 \u0645\u0631\u062A\u0628\u06C1 \u062D\u0627\u0635\u0644 \u06A9\u06CC\u0627 \u062C\u0627 \u0633\u06A9\u062A\u0627 \u06C1\u06D2\u06D4",
    active: true,
    createdAt: (/* @__PURE__ */ new Date("2026-12-01T00:00:00.000Z")).toISOString()
  },
  {
    id: "task-share-referral",
    titleEn: "Share Maheer Earning invite link",
    titleUr: "\u0645\u0627\u06C1\u06CC\u0631 \u0627\u0631\u0646\u0646\u06AF \u062F\u0639\u0648\u062A\u06CC \u0644\u0646\u06A9 \u0634\u06CC\u0626\u0631 \u06A9\u0631\u06CC\u06BA",
    descriptionEn: "Open the Referrals tab and copy your personal referral code to invite friends honestly.",
    descriptionUr: "\u0631\u06CC\u0641\u0631\u0644 \u0633\u06CC\u06A9\u0634\u0646 \u0633\u06D2 \u0627\u067E\u0646\u0627 \u0630\u0627\u062A\u06CC \u06A9\u0648\u0688 \u06A9\u0627\u067E\u06CC \u06A9\u0631 \u06A9\u06D2 \u062F\u0648\u0633\u062A\u0648\u06BA \u0633\u06D2 \u0634\u06CC\u0626\u0631 \u06A9\u0631\u06CC\u06BA\u06D4",
    category: "social",
    points: 25,
    repeatableDaily: false,
    actionUrl: "",
    verificationHintEn: "Bonus is also earned each time a friend registers with your code.",
    verificationHintUr: "\u06C1\u0631 \u062F\u0648\u0633\u062A \u06A9\u06CC \u0631\u062C\u0633\u0679\u0631\u06CC\u0634\u0646 \u067E\u0631 \u0627\u0636\u0627\u0641\u06CC \u0628\u0648\u0646\u0633 \u0627\u0644\u06AF \u0633\u06D2 \u0645\u0644\u06D2 \u06AF\u0627\u06D4",
    active: true,
    createdAt: (/* @__PURE__ */ new Date("2026-12-01T00:00:00.000Z")).toISOString()
  }
];
function createDefaultStore() {
  return {
    users: [],
    tasks: [...SEEDED_TASKS],
    transactions: [],
    withdrawals: [],
    activity: [],
    settings: { ...DEFAULT_APP_SETTINGS }
  };
}
function parseStoreJson(raw) {
  const parsed = JSON.parse(raw);
  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [...SEEDED_TASKS],
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
    activity: Array.isArray(parsed.activity) ? parsed.activity : [],
    settings: {
      ...DEFAULT_APP_SETTINGS,
      ...parsed.settings ?? {}
    }
  };
}
function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      if (fs.existsSync(STORE_BACKUP_PATH)) {
        const backupRaw = fs.readFileSync(STORE_BACKUP_PATH, "utf-8");
        const recovered = parseStoreJson(backupRaw);
        saveStore(recovered);
        return recovered;
      }
      const fresh = createDefaultStore();
      saveStore(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(STORE_PATH, "utf-8");
    return parseStoreJson(raw);
  } catch (err) {
    console.error("Primary store unreadable, checking backup:", err);
    try {
      if (fs.existsSync(STORE_BACKUP_PATH)) {
        const backupRaw = fs.readFileSync(STORE_BACKUP_PATH, "utf-8");
        const recovered = parseStoreJson(backupRaw);
        saveStore(recovered);
        return recovered;
      }
    } catch (backupErr) {
      console.error("Backup store unreadable:", backupErr);
    }
    return createDefaultStore();
  }
}
function saveStore(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 448 });
  }
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep) || !STORE_PATH.startsWith(DATA_DIR + path.sep) || !STORE_BACKUP_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error("Invalid storage path");
  }
  const serialized = JSON.stringify(data, null, 2);
  const fd = fs.openSync(tmpPath, "w", 384);
  try {
    fs.writeFileSync(fd, serialized, "utf-8");
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      fs.copyFileSync(STORE_PATH, STORE_BACKUP_PATH);
      fs.chmodSync(STORE_BACKUP_PATH, 384);
    } catch {
    }
  }
  fs.renameSync(tmpPath, STORE_PATH);
  try {
    fs.chmodSync(STORE_PATH, 384);
  } catch {
  }
}
var store = loadStore();
function hashPassword(password, salt) {
  const actualSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return { hash, salt: actualSalt };
}
function verifySecretString(input, expected) {
  const a = Buffer.from(input, "utf-8");
  const b = Buffer.from(expected, "utf-8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
function verifyPassword(password, storedHash, storedSalt) {
  const computed = crypto.scryptSync(password, storedSalt, 64);
  const expected = Buffer.from(storedHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function createSession(userId, role) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(hashToken(token), {
    userId,
    role,
    expiresAt: Date.now() + SESSION_TTL_MS
  });
  return token;
}
function getEnvAdminPasscode() {
  return (process.env.ADMIN_PASSCODE || "").trim();
}
function hasClaimedAdmin() {
  return store.users.some((u) => u.role === "admin");
}
function buildPublicConfig() {
  const activeAd = resolveAdmobEnvConfig(process.env, store.settings);
  const envPass = getEnvAdminPasscode();
  return {
    hasAdmin: Boolean(envPass) || hasClaimedAdmin(),
    envAdminConfigured: Boolean(envPass),
    pointsPerPkr: store.settings.pointsPerPkr,
    withdrawalOptionsPkr: [...WITHDRAWAL_OPTIONS_PKR],
    dailyLoginRewards: store.settings.dailyLoginRewards,
    referralBonusPoints: store.settings.referralBonusPoints,
    admobRewardPoints: store.settings.admobRewardPoints,
    admobDailyLimit: store.settings.admobDailyLimit,
    admobMinWatchSeconds: store.settings.admobMinWatchSeconds,
    admobMode: activeAd.mode,
    admobApproved: store.settings.admobApproved || activeAd.source === "env",
    admobEnvConfigured: activeAd.envConfigured,
    admobSsvEnabled: activeAd.ssvEnabled,
    admobConfigSource: activeAd.source,
    activeAdmobAppId: activeAd.appId,
    activeAdmobRewardedUnitId: activeAd.rewardedUnitId,
    rewardPoolPkr: store.settings.rewardPoolPkr,
    withdrawalsEnabled: store.settings.withdrawalsEnabled
  };
}
function sanitizeUser(u) {
  const today = getUtcDateKey();
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    language: u.language,
    referralCode: u.referralCode,
    referredBy: u.referredBy,
    points: u.points,
    streakDay: u.streakDay,
    lastDailyClaimDate: u.lastDailyClaimDate,
    adsWatchedToday: u.adsWatchedDate === today ? u.adsWatchedToday : 0,
    adsWatchedDate: u.adsWatchedDate,
    completedTaskIds: u.completedTaskIds,
    createdAt: u.createdAt,
    lastActiveAt: u.lastActiveAt
  };
}
function recordActivity(userId, userName, action, detail) {
  store.activity.unshift({
    id: `act-${crypto.randomUUID()}`,
    userId,
    userName,
    action,
    detail,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (store.activity.length > 200) {
    store.activity.length = 200;
  }
}
function addTransaction(params) {
  const tx = {
    id: `tx-${crypto.randomUUID()}`,
    userId: params.userId,
    type: params.type,
    points: params.points,
    descriptionEn: params.descriptionEn,
    descriptionUr: params.descriptionUr,
    referenceId: params.referenceId,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.transactions.unshift(tx);
  if (store.transactions.length > 2e3) {
    store.transactions.length = 2e3;
  }
  return tx;
}
function checkRateLimit(req, res, keySuffix, maxRequests = 20) {
  const ip = req.ip || "local";
  const key = `${ip}:${keySuffix}`;
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + 6e4 });
    return true;
  }
  if (entry.count >= maxRequests) {
    res.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
    return false;
  }
  entry.count += 1;
  return true;
}
function getBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}
function requireAuth(req, res, next) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const hashed = hashToken(token);
  const session = sessions.get(hashed);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(hashed);
    res.status(401).json({ error: "Session expired. Please sign in again." });
    return;
  }
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: "Account not found." });
    return;
  }
  user.lastActiveAt = (/* @__PURE__ */ new Date()).toISOString();
  req.session = session;
  req.currentUser = user;
  next();
}
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.session?.role !== "admin" && req.currentUser?.role !== "admin") {
      res.status(403).json({ error: "Administrator access required." });
      return;
    }
    next();
  });
}
function createUniqueReferralCode(name) {
  for (let i = 0; i < 12; i += 1) {
    const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
    const candidate = generateReferralCode(name, suffix);
    if (!store.users.some((u) => u.referralCode === candidate)) {
      return candidate;
    }
  }
  return `MHR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}
function getEnvAdminUser() {
  const existing = store.users.find((u) => u.id === "env-admin");
  if (existing) return existing;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { hash, salt } = hashPassword(crypto.randomBytes(32).toString("hex"));
  const admin = {
    id: "env-admin",
    name: "Administrator",
    email: "admin@maheer-earning.local",
    phone: "",
    role: "admin",
    language: "en",
    referralCode: "MHR-ADMIN",
    referredBy: null,
    points: 0,
    streakDay: 0,
    lastDailyClaimDate: null,
    adsWatchedToday: 0,
    adsWatchedDate: null,
    completedTaskIds: [],
    createdAt: now,
    lastActiveAt: now,
    passwordHash: hash,
    passwordSalt: salt
  };
  store.users.push(admin);
  saveStore(store);
  return admin;
}
var app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "256kb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});
app.get("/api/config", (_req, res) => {
  res.json(buildPublicConfig());
});
app.post("/api/auth/register", (req, res) => {
  if (!checkRateLimit(req, res, "register", 15)) return;
  const name = String(req.body?.name ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const rawPhone = String(req.body?.phone ?? "").trim();
  const rawRefCode = String(req.body?.referralCode ?? "").trim().toUpperCase();
  const language = req.body?.language === "ur" ? "ur" : "en";
  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: "Name must be between 2 and 80 characters." });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: "Password must be at least 8 characters long." });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }
  let phone = "";
  if (rawPhone) {
    phone = normalizePakistaniMobile(rawPhone);
    if (!/^03\d{9}$/.test(phone)) {
      res.status(400).json({ error: "Mobile number must be a valid Pakistani number (03XXXXXXXXX)." });
      return;
    }
  }
  let referrer;
  if (rawRefCode) {
    referrer = store.users.find((u) => u.referralCode === rawRefCode);
    if (!referrer) {
      res.status(400).json({ error: "Referral code not found. Leave blank or check the code." });
      return;
    }
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { hash, salt } = hashPassword(password);
  const newUser = {
    id: `usr-${crypto.randomUUID()}`,
    name,
    email,
    phone,
    role: "user",
    language,
    referralCode: createUniqueReferralCode(name),
    referredBy: referrer ? referrer.id : null,
    points: 0,
    // Always starts at 0 points — no fake earnings!
    streakDay: 0,
    lastDailyClaimDate: null,
    adsWatchedToday: 0,
    adsWatchedDate: null,
    completedTaskIds: [],
    createdAt: now,
    lastActiveAt: now,
    passwordHash: hash,
    passwordSalt: salt
  };
  store.users.push(newUser);
  recordActivity(newUser.id, newUser.name, "Registered", "Created a new account.");
  if (referrer && store.settings.referralBonusPoints > 0) {
    const bonus = Math.floor(store.settings.referralBonusPoints);
    referrer.points += bonus;
    addTransaction({
      userId: referrer.id,
      type: "referral_bonus",
      points: bonus,
      descriptionEn: `Referral bonus: ${newUser.name} joined`,
      descriptionUr: `\u0631\u06CC\u0641\u0631\u0644 \u0628\u0648\u0646\u0633: ${newUser.name} \u0634\u0627\u0645\u0644 \u06C1\u0648\u0626\u06D2`,
      referenceId: newUser.id
    });
    recordActivity(referrer.id, referrer.name, "Referral Bonus", `Earned +${bonus} pts from inviting ${newUser.name}`);
  }
  saveStore(store);
  const token = createSession(newUser.id, newUser.role);
  res.status(201).json({ token, user: sanitizeUser(newUser), config: buildPublicConfig() });
});
app.post("/api/auth/login", (req, res) => {
  if (!checkRateLimit(req, res, "login", 20)) return;
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }
  const user = store.users.find((u) => u.email === email && u.id !== "env-admin");
  if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  user.lastActiveAt = (/* @__PURE__ */ new Date()).toISOString();
  recordActivity(user.id, user.name, "Signed In", "Logged into account.");
  saveStore(store);
  const token = createSession(user.id, user.role);
  res.json({ token, user: sanitizeUser(user), config: buildPublicConfig() });
});
app.post("/api/auth/setup-admin", (req, res) => {
  if (!checkRateLimit(req, res, "setup-admin", 10)) return;
  if (getEnvAdminPasscode()) {
    res.status(403).json({ error: "Admin access is managed via server ADMIN_PASSCODE." });
    return;
  }
  if (hasClaimedAdmin()) {
    res.status(403).json({ error: "An administrator account has already been claimed." });
    return;
  }
  const name = String(req.body?.name ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const language = req.body?.language === "ur" ? "ur" : "en";
  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: "Name must be between 2 and 80 characters." });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: "Admin password must be at least 8 characters long." });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: "Email is already registered. Use a separate admin email." });
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { hash, salt } = hashPassword(password);
  const adminUser = {
    id: `usr-${crypto.randomUUID()}`,
    name,
    email,
    phone: "",
    role: "admin",
    language,
    referralCode: createUniqueReferralCode(name),
    referredBy: null,
    points: 0,
    streakDay: 0,
    lastDailyClaimDate: null,
    adsWatchedToday: 0,
    adsWatchedDate: null,
    completedTaskIds: [],
    createdAt: now,
    lastActiveAt: now,
    passwordHash: hash,
    passwordSalt: salt
  };
  store.users.push(adminUser);
  recordActivity(adminUser.id, adminUser.name, "Admin Claimed", "First-run administrator account configured.");
  saveStore(store);
  const token = createSession(adminUser.id, "admin");
  res.status(201).json({ token, user: sanitizeUser(adminUser), config: buildPublicConfig() });
});
app.post("/api/auth/admin-passcode", (req, res) => {
  if (!checkRateLimit(req, res, "admin-passcode", 10)) return;
  const envPass = getEnvAdminPasscode();
  if (!envPass) {
    res.status(403).json({ error: "Server ADMIN_PASSCODE is not configured." });
    return;
  }
  const passcode = String(req.body?.passcode ?? "").trim();
  if (!verifySecretString(passcode, envPass)) {
    res.status(401).json({ error: "Invalid admin passcode." });
    return;
  }
  const adminUser = getEnvAdminUser();
  adminUser.lastActiveAt = (/* @__PURE__ */ new Date()).toISOString();
  saveStore(store);
  const token = createSession(adminUser.id, "admin");
  res.json({ token, user: sanitizeUser(adminUser), config: buildPublicConfig() });
});
app.post("/api/auth/logout", (req, res) => {
  const token = getBearerToken(req);
  if (token) {
    sessions.delete(hashToken(token));
  }
  res.json({ ok: true });
});
app.get("/api/me", requireAuth, (req, res) => {
  const user = req.currentUser;
  const transactions = store.transactions.filter((t) => t.userId === user.id).slice(0, 100);
  const withdrawals = store.withdrawals.filter((w) => w.userId === user.id).slice(0, 50);
  const tasks = store.tasks.filter((t) => t.active);
  const referrals = store.users.filter((u) => u.referredBy === user.id).map((u) => {
    const tx = store.transactions.find(
      (t) => t.userId === user.id && t.type === "referral_bonus" && t.referenceId === u.id
    );
    return {
      id: u.id,
      referredUserName: u.name,
      joinedAt: u.createdAt,
      bonusPoints: tx?.points ?? 0,
      status: "credited"
    };
  });
  saveStore(store);
  res.json({
    user: sanitizeUser(user),
    config: buildPublicConfig(),
    tasks,
    transactions,
    withdrawals,
    referrals
  });
});
app.patch("/api/profile", requireAuth, (req, res) => {
  const user = req.currentUser;
  const name = String(req.body?.name ?? "").trim();
  const rawPhone = String(req.body?.phone ?? "").trim();
  const language = req.body?.language === "ur" ? "ur" : "en";
  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: "Name must be between 2 and 80 characters." });
    return;
  }
  let phone = "";
  if (rawPhone) {
    phone = normalizePakistaniMobile(rawPhone);
    if (!/^03\d{9}$/.test(phone)) {
      res.status(400).json({ error: "Enter a valid Pakistani mobile number (03XXXXXXXXX)." });
      return;
    }
  }
  user.name = name;
  user.phone = phone;
  user.language = language;
  recordActivity(user.id, user.name, "Profile Updated", "Updated account details.");
  saveStore(store);
  res.json({ user: sanitizeUser(user) });
});
app.post("/api/profile/password", requireAuth, (req, res) => {
  const user = req.currentUser;
  if (user.id === "env-admin") {
    res.status(400).json({ error: "Change ADMIN_PASSCODE in server environment secrets." });
    return;
  }
  const currentPassword = String(req.body?.currentPassword ?? "");
  const newPassword = String(req.body?.newPassword ?? "");
  if (!verifyPassword(currentPassword, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: "Current password is incorrect." });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: "New password must be at least 8 characters." });
    return;
  }
  const { hash, salt } = hashPassword(newPassword);
  user.passwordHash = hash;
  user.passwordSalt = salt;
  recordActivity(user.id, user.name, "Password Changed", "Updated account password.");
  saveStore(store);
  res.json({ ok: true });
});
app.post("/api/rewards/daily", requireAuth, (req, res) => {
  const user = req.currentUser;
  const todayKey = getUtcDateKey();
  const outcome = computeDailyClaimOutcome({
    lastClaimDate: user.lastDailyClaimDate,
    currentStreakDay: user.streakDay,
    todayKey,
    dailyRewards: store.settings.dailyLoginRewards
  });
  if (!outcome.canClaim) {
    res.status(409).json({ error: "Daily login reward already claimed today." });
    return;
  }
  user.lastDailyClaimDate = todayKey;
  user.streakDay = outcome.nextStreakDay;
  user.points += outcome.rewardPoints;
  const tx = addTransaction({
    userId: user.id,
    type: "daily_login",
    points: outcome.rewardPoints,
    descriptionEn: `Daily login reward (Day ${outcome.nextStreakDay})`,
    descriptionUr: `\u0631\u0648\u0632\u0627\u0646\u06C1 \u0644\u0627\u06AF \u0627\u0646 \u0627\u0646\u0639\u0627\u0645 (\u062F\u0646 ${outcome.nextStreakDay})`
  });
  recordActivity(user.id, user.name, "Daily Reward", `Claimed Day ${outcome.nextStreakDay} (+${outcome.rewardPoints} pts)`);
  saveStore(store);
  res.json({ user: sanitizeUser(user), rewardPoints: outcome.rewardPoints, transaction: tx });
});
app.post("/api/tasks/:taskId/complete", requireAuth, (req, res) => {
  const user = req.currentUser;
  const taskId = String(req.params.taskId ?? "").trim();
  const task = store.tasks.find((t) => t.id === taskId && t.active);
  if (!task) {
    res.status(404).json({ error: "Task not found or no longer active." });
    return;
  }
  const todayKey = getUtcDateKey();
  const completionKey = getTaskCompletionKey(task, todayKey);
  if (user.completedTaskIds.includes(completionKey)) {
    res.status(409).json({ error: "You have already completed this task." });
    return;
  }
  user.completedTaskIds.push(completionKey);
  user.points += task.points;
  const tx = addTransaction({
    userId: user.id,
    type: "task_reward",
    points: task.points,
    descriptionEn: `Task: ${task.titleEn}`,
    descriptionUr: `\u0679\u0627\u0633\u06A9: ${task.titleUr}`,
    referenceId: task.id
  });
  recordActivity(user.id, user.name, "Task Completed", `${task.titleEn} (+${task.points} pts)`);
  saveStore(store);
  res.json({ user: sanitizeUser(user), rewardPoints: task.points, transaction: tx });
});
app.post("/api/ads/start", requireAuth, (req, res) => {
  const user = req.currentUser;
  const todayKey = getUtcDateKey();
  const watchedToday = user.adsWatchedDate === todayKey ? user.adsWatchedToday : 0;
  if (watchedToday >= store.settings.admobDailyLimit) {
    res.status(429).json({ error: "Daily rewarded ad limit reached. Please come back tomorrow." });
    return;
  }
  const lastDone = lastAdCompletedAt.get(user.id) ?? 0;
  if (Date.now() - lastDone < AD_COOLDOWN_MS) {
    res.status(429).json({ error: "Please wait a moment before starting another rewarded ad." });
    return;
  }
  for (const [k, v] of adNonces.entries()) {
    if (v.userId === user.id) adNonces.delete(k);
  }
  const active = resolveAdmobEnvConfig(process.env, store.settings);
  const nonce = crypto.randomBytes(16).toString("hex");
  const minWatchSeconds = Math.max(3, Math.min(60, store.settings.admobMinWatchSeconds));
  const rewardPoints = Math.max(1, Math.floor(store.settings.admobRewardPoints));
  adNonces.set(nonce, {
    userId: user.id,
    mode: active.mode,
    rewardPoints,
    minWatchSeconds,
    startedAt: Date.now()
  });
  const cutoff = Date.now() - 10 * 6e4;
  for (const [k, v] of adNonces.entries()) {
    if (v.startedAt < cutoff) adNonces.delete(k);
  }
  res.json({
    nonce,
    mode: active.mode,
    appId: active.appId,
    rewardedUnitId: active.rewardedUnitId,
    minWatchSeconds,
    rewardPoints,
    adsWatchedToday: watchedToday,
    dailyLimit: store.settings.admobDailyLimit
  });
});
function grantVerifiedAdReward(user, session, labelSuffix) {
  const todayKey = getUtcDateKey();
  if (user.adsWatchedDate !== todayKey) {
    user.adsWatchedDate = todayKey;
    user.adsWatchedToday = 0;
  }
  if (user.adsWatchedToday >= store.settings.admobDailyLimit) {
    return null;
  }
  user.adsWatchedToday += 1;
  user.points += session.rewardPoints;
  lastAdCompletedAt.set(user.id, Date.now());
  const isTest = session.mode === "test";
  const tx = addTransaction({
    userId: user.id,
    type: isTest ? "admob_test_reward" : "admob_live_reward",
    points: session.rewardPoints,
    descriptionEn: isTest ? `AdMob test rewarded ad completed (${labelSuffix})` : `AdMob rewarded ad completed (${labelSuffix})`,
    descriptionUr: isTest ? "\u0627\u06CC\u0688\u0645\u0648\u0628 \u0679\u06CC\u0633\u0679 \u0627\u0634\u062A\u06C1\u0627\u0631 \u0645\u06A9\u0645\u0644" : "\u0627\u06CC\u0688\u0645\u0648\u0628 \u0627\u0646\u0639\u0627\u0645\u06CC \u0627\u0634\u062A\u06C1\u0627\u0631 \u0645\u06A9\u0645\u0644"
  });
  recordActivity(
    user.id,
    user.name,
    isTest ? "AdMob Test Ad" : "AdMob Live Ad",
    `Verified callback (${labelSuffix}, +${session.rewardPoints} pts)`
  );
  saveStore(store);
  return { rewardPoints: session.rewardPoints, transaction: tx };
}
app.post("/api/ads/complete", requireAuth, (req, res) => {
  const user = req.currentUser;
  const nonce = String(req.body?.nonce ?? "").trim();
  const rewardCallbackConfirmed = req.body?.rewardCallbackConfirmed === true;
  const source = req.body?.source === "android_sdk" ? "android_sdk" : "web_test";
  const session = adNonces.get(nonce);
  if (!session) {
    res.status(400).json({ error: "Invalid or expired ad verification session." });
    return;
  }
  const elapsedSec = (Date.now() - session.startedAt) / 1e3;
  const grantCheck = evaluateRewardCallbackGrant({
    sessionUserId: session.userId,
    requestUserId: user.id,
    rewardCallbackConfirmed,
    source,
    elapsedSec,
    minWatchSeconds: session.minWatchSeconds,
    sessionMode: session.mode
  });
  if (!grantCheck.allowed) {
    res.status(400).json({ error: grantCheck.error || "Ad reward callback could not be verified." });
    return;
  }
  adNonces.delete(nonce);
  const granted = grantVerifiedAdReward(
    user,
    session,
    source === "android_sdk" ? "Android SDK callback" : "Web test preview"
  );
  if (!granted) {
    res.status(429).json({ error: "Daily rewarded ad limit reached." });
    return;
  }
  res.json({
    user: sanitizeUser(user),
    rewardPoints: granted.rewardPoints,
    transaction: granted.transaction
  });
});
async function fetchGoogleAdmobVerifierKey(keyId) {
  const now = Date.now();
  if (!cachedAdmobKeys || now - cachedAdmobKeys.fetchedAt > 6 * 60 * 6e4) {
    const resp = await fetch("https://www.gstatic.com/admob/reward/verifier-keys.json");
    if (!resp.ok) return null;
    const json = await resp.json();
    const map = /* @__PURE__ */ new Map();
    for (const k of json.keys ?? []) {
      map.set(String(k.keyId), k.pem);
    }
    cachedAdmobKeys = { fetchedAt: now, keys: map };
  }
  return cachedAdmobKeys.keys.get(keyId) ?? null;
}
app.get("/api/ads/ssv", async (req, res) => {
  if (String(process.env.ADMOB_SSV_CALLBACK_ENABLED ?? "").toLowerCase() !== "true") {
    res.status(501).json({ error: "AdMob Server-Side Verification (SSV) callback is not enabled." });
    return;
  }
  const rawQuery = req.originalUrl.includes("?") ? req.originalUrl.split("?")[1] : "";
  const sigIndex = rawQuery.indexOf("&signature=");
  if (sigIndex === -1) {
    res.status(400).json({ error: "Missing SSV signature." });
    return;
  }
  const payloadToVerify = rawQuery.slice(0, sigIndex);
  const signatureB64 = String(req.query.signature ?? "");
  const keyId = String(req.query.key_id ?? "");
  const txId = String(req.query.transaction_id ?? "");
  const nonce = String(req.query.custom_data ?? "").trim();
  const userId = String(req.query.user_id ?? "").trim();
  if (!signatureB64 || !keyId || !txId || !nonce || !userId) {
    res.status(400).json({ error: "Incomplete SSV parameters." });
    return;
  }
  if (processedSsvTxIds.has(txId)) {
    res.status(200).json({ ok: true, duplicate: true });
    return;
  }
  try {
    const pem = await fetchGoogleAdmobVerifierKey(keyId);
    if (!pem) {
      res.status(403).json({ error: "Unknown AdMob verifier key." });
      return;
    }
    const normalizedSig = signatureB64.replace(/-/g, "+").replace(/_/g, "/");
    const isValid = crypto.verify(
      "sha256",
      Buffer.from(payloadToVerify, "utf-8"),
      pem,
      Buffer.from(normalizedSig, "base64")
    );
    if (!isValid) {
      res.status(403).json({ error: "Invalid AdMob SSV signature." });
      return;
    }
    const session = adNonces.get(nonce);
    const user = store.users.find((u) => u.id === userId);
    if (!session || !user || session.userId !== user.id) {
      res.status(200).json({ ok: true, skipped: true });
      return;
    }
    adNonces.delete(nonce);
    processedSsvTxIds.add(txId);
    grantVerifiedAdReward(user, session, "Google SSV");
    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to verify SSV callback." });
  }
});
app.post("/api/withdrawals", requireAuth, (req, res) => {
  const user = req.currentUser;
  const amountPkr = Number(req.body?.amountPkr);
  const method = req.body?.method === "jazzcash" ? "jazzcash" : req.body?.method === "easypaisa" ? "easypaisa" : "";
  const accountTitle = String(req.body?.accountTitle ?? "").trim();
  const accountNumber = String(req.body?.accountNumber ?? "").trim();
  if (!method) {
    res.status(400).json({ error: "Please select Easypaisa or JazzCash." });
    return;
  }
  const check = evaluateWithdrawalEligibility({
    userPoints: user.points,
    amountPkr,
    pointsPerPkr: store.settings.pointsPerPkr,
    method,
    accountTitle,
    accountNumber,
    withdrawalsEnabled: store.settings.withdrawalsEnabled
  });
  if (!check.ok) {
    const messages = {
      errorWithdrawalsPaused: "Withdrawals are currently paused until verified funds are available.",
      errorInvalidAmount: "Only Rs. 100, Rs. 500, and Rs. 1,000 withdrawal requests are supported.",
      errorInvalidMethod: "Please select Easypaisa or JazzCash.",
      errorInvalidAccountTitle: "Account holder name must be between 3 and 80 characters.",
      errorInvalidPhone: "Enter a valid Pakistani mobile number (03XXXXXXXXX).",
      errorInsufficientPoints: `Insufficient points. You need ${check.requiredPoints.toLocaleString("en-US")} points for Rs. ${amountPkr}.`
    };
    res.status(400).json({ error: messages[check.errorKey ?? ""] || "Invalid withdrawal request." });
    return;
  }
  user.points -= check.requiredPoints;
  const withdrawal = {
    id: `wd-${crypto.randomUUID()}`,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    method,
    accountTitle,
    accountNumber: check.normalizedNumber,
    amountPkr,
    pointsDeducted: check.requiredPoints,
    status: "pending",
    transactionRef: "",
    adminNote: "",
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    reviewedAt: null,
    reviewedBy: null
  };
  store.withdrawals.unshift(withdrawal);
  const methodLabel = method === "easypaisa" ? "Easypaisa" : "JazzCash";
  const tx = addTransaction({
    userId: user.id,
    type: "withdrawal_request",
    points: -check.requiredPoints,
    descriptionEn: `Withdrawal request: Rs. ${amountPkr} via ${methodLabel} (Pending)`,
    descriptionUr: `\u0631\u0642\u0645 \u0646\u06A9\u0627\u0644\u0646\u06D2 \u06A9\u06CC \u062F\u0631\u062E\u0648\u0627\u0633\u062A: Rs. ${amountPkr} \u0628\u0630\u0631\u06CC\u0639\u06C1 ${method === "easypaisa" ? "\u0627\u06CC\u0632\u06CC \u067E\u06CC\u0633\u06C1" : "\u062C\u0627\u0632 \u06A9\u06CC\u0634"} (\u0632\u06CC\u0631 \u0627\u0644\u062A\u0648\u0627\u0621)`,
    referenceId: withdrawal.id
  });
  recordActivity(
    user.id,
    user.name,
    "Withdrawal Requested",
    `Rs. ${amountPkr} via ${methodLabel} (${check.requiredPoints} pts reserved)`
  );
  saveStore(store);
  res.status(201).json({ user: sanitizeUser(user), withdrawal, transaction: tx });
});
app.post("/api/withdrawals/:id/cancel", requireAuth, (req, res) => {
  const user = req.currentUser;
  const id = String(req.params.id ?? "");
  const wd = store.withdrawals.find((w) => w.id === id && w.userId === user.id);
  if (!wd) {
    res.status(404).json({ error: "Withdrawal request not found." });
    return;
  }
  if (wd.status !== "pending") {
    res.status(409).json({ error: "Only pending withdrawal requests can be cancelled." });
    return;
  }
  wd.status = "rejected";
  wd.adminNote = "Cancelled by user";
  wd.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
  wd.reviewedBy = user.name;
  user.points += wd.pointsDeducted;
  const tx = addTransaction({
    userId: user.id,
    type: "withdrawal_refund",
    points: wd.pointsDeducted,
    descriptionEn: `Refund: Rs. ${wd.amountPkr} withdrawal cancelled`,
    descriptionUr: `\u0648\u0627\u067E\u0633\u06CC: Rs. ${wd.amountPkr} \u06A9\u06CC \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0646\u0633\u0648\u062E`,
    referenceId: wd.id
  });
  recordActivity(
    user.id,
    user.name,
    "Withdrawal Cancelled",
    `Cancelled Rs. ${wd.amountPkr}; +${wd.pointsDeducted} pts refunded`
  );
  saveStore(store);
  res.json({ user: sanitizeUser(user), withdrawal: wd, transaction: tx });
});
app.get("/api/admin/audit-ledger", requireAdmin, (_req, res) => {
  const realUsers = store.users.filter((u) => u.id !== "env-admin");
  const entries = realUsers.map((u) => {
    const ledgerPoints = recalculateLedgerBalance(store.transactions, u.id);
    const discrepancy = u.points - ledgerPoints;
    return {
      userId: u.id,
      userName: u.name,
      storedPoints: u.points,
      ledgerPoints,
      discrepancy,
      matched: discrepancy === 0
    };
  });
  res.json({
    checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
    totalChecked: entries.length,
    allMatched: entries.every((e) => e.matched),
    entries
  });
});
app.get("/api/admin/overview", requireAdmin, (_req, res) => {
  const realUsers = store.users.filter((u) => u.id !== "env-admin");
  const totalPointsOutstanding = realUsers.reduce((sum, u) => sum + Math.max(0, u.points), 0);
  const pendingWithdrawals = store.withdrawals.filter((w) => w.status === "pending");
  const approvedWithdrawals = store.withdrawals.filter((w) => w.status === "approved");
  res.json({
    totalUsers: realUsers.length,
    totalPointsOutstanding,
    liabilityPkr: pointsToPkr(totalPointsOutstanding, store.settings.pointsPerPkr),
    rewardPoolPkr: store.settings.rewardPoolPkr,
    pendingWithdrawalsCount: pendingWithdrawals.length,
    pendingWithdrawalsPkr: pendingWithdrawals.reduce((sum, w) => sum + w.amountPkr, 0),
    approvedWithdrawalsPkr: approvedWithdrawals.reduce((sum, w) => sum + w.amountPkr, 0),
    activeTasksCount: store.tasks.filter((t) => t.active).length,
    recentActivity: store.activity.slice(0, 40)
  });
});
app.get("/api/admin/withdrawals", requireAdmin, (_req, res) => {
  res.json({ withdrawals: store.withdrawals });
});
app.post("/api/admin/withdrawals/:id/review", requireAdmin, (req, res) => {
  const admin = req.currentUser;
  const id = String(req.params.id ?? "");
  const action = req.body?.action;
  const transactionRef = String(req.body?.transactionRef ?? "").trim();
  const adminNote = String(req.body?.adminNote ?? "").trim().slice(0, 240);
  const wd = store.withdrawals.find((w) => w.id === id);
  if (!wd) {
    res.status(404).json({ error: "Withdrawal request not found." });
    return;
  }
  if (wd.status !== "pending") {
    res.status(409).json({ error: "This withdrawal request has already been reviewed." });
    return;
  }
  if (action === "approve") {
    if (transactionRef.length < 4 || transactionRef.length > 80) {
      res.status(400).json({
        error: "Enter the real Easypaisa or JazzCash Transaction ID (4\u201380 chars) before approving."
      });
      return;
    }
    if (store.settings.rewardPoolPkr < wd.amountPkr) {
      res.status(400).json({
        error: `Reward pool only has Rs. ${store.settings.rewardPoolPkr}. Fund the pool before approving Rs. ${wd.amountPkr}.`
      });
      return;
    }
    store.settings.rewardPoolPkr = Math.max(0, store.settings.rewardPoolPkr - wd.amountPkr);
    wd.status = "approved";
    wd.transactionRef = transactionRef;
    wd.adminNote = adminNote;
    wd.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
    wd.reviewedBy = admin.name;
    recordActivity(
      wd.userId,
      wd.userName,
      "Withdrawal Approved",
      `Rs. ${wd.amountPkr} approved by ${admin.name} (Ref: ${transactionRef})`
    );
  } else if (action === "reject") {
    wd.status = "rejected";
    wd.adminNote = adminNote || "Rejected after review.";
    wd.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
    wd.reviewedBy = admin.name;
    const owner = store.users.find((u) => u.id === wd.userId);
    if (owner) {
      owner.points += wd.pointsDeducted;
      addTransaction({
        userId: owner.id,
        type: "withdrawal_refund",
        points: wd.pointsDeducted,
        descriptionEn: `Refund: Rs. ${wd.amountPkr} withdrawal rejected`,
        descriptionUr: `\u0648\u0627\u067E\u0633\u06CC: Rs. ${wd.amountPkr} \u06A9\u06CC \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0645\u0633\u062A\u0631\u062F`,
        referenceId: wd.id
      });
    }
    recordActivity(
      wd.userId,
      wd.userName,
      "Withdrawal Rejected",
      `Rs. ${wd.amountPkr} rejected; +${wd.pointsDeducted} pts refunded`
    );
  } else {
    res.status(400).json({ error: "Invalid review action." });
    return;
  }
  saveStore(store);
  res.json({ withdrawal: wd });
});
app.get("/api/admin/tasks", requireAdmin, (_req, res) => {
  res.json({ tasks: store.tasks });
});
var VALID_CATEGORIES = ["daily", "social", "survey", "video", "referral"];
app.post("/api/admin/tasks", requireAdmin, (req, res) => {
  const admin = req.currentUser;
  const titleEn = String(req.body?.titleEn ?? "").trim();
  const titleUr = String(req.body?.titleUr ?? "").trim() || titleEn;
  const descriptionEn = String(req.body?.descriptionEn ?? "").trim();
  const descriptionUr = String(req.body?.descriptionUr ?? "").trim() || descriptionEn;
  const category = VALID_CATEGORIES.includes(req.body?.category) ? req.body.category : "daily";
  const points = Math.floor(Number(req.body?.points));
  const repeatableDaily = Boolean(req.body?.repeatableDaily);
  const actionUrl = String(req.body?.actionUrl ?? "").trim();
  const active = req.body?.active !== false;
  if (titleEn.length < 3 || titleEn.length > 100) {
    res.status(400).json({ error: "English title must be 3\u2013100 characters." });
    return;
  }
  if (descriptionEn.length < 5 || descriptionEn.length > 400) {
    res.status(400).json({ error: "English description must be 5\u2013400 characters." });
    return;
  }
  if (!Number.isFinite(points) || points < 1 || points > 1e3) {
    res.status(400).json({ error: "Points must be between 1 and 1,000." });
    return;
  }
  if (!validateSafeExternalUrl(actionUrl)) {
    res.status(400).json({ error: "Action URL must start with https:// or http://." });
    return;
  }
  const task = {
    id: `task-${crypto.randomUUID()}`,
    titleEn,
    titleUr,
    descriptionEn,
    descriptionUr,
    category,
    points,
    repeatableDaily,
    actionUrl,
    verificationHintEn: repeatableDaily ? "Repeatable once per day." : "One-time completion per account.",
    verificationHintUr: repeatableDaily ? "\u0631\u0648\u0632\u0627\u0646\u06C1 \u0627\u06CC\u06A9 \u0645\u0631\u062A\u0628\u06C1 \u0645\u06A9\u0645\u0644 \u06A9\u06CC\u0627 \u062C\u0627 \u0633\u06A9\u062A\u0627 \u06C1\u06D2\u06D4" : "\u0641\u06CC \u0627\u06A9\u0627\u0624\u0646\u0679 \u0627\u06CC\u06A9 \u0645\u0631\u062A\u0628\u06C1\u06D4",
    active,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  store.tasks.unshift(task);
  recordActivity(admin.id, admin.name, "Task Added", `${titleEn} (+${points} pts)`);
  saveStore(store);
  res.status(201).json({ task });
});
app.patch("/api/admin/tasks/:id", requireAdmin, (req, res) => {
  const admin = req.currentUser;
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ error: "Task not found." });
    return;
  }
  if (req.body?.titleEn !== void 0) {
    const val = String(req.body.titleEn).trim();
    if (val.length < 3 || val.length > 100) {
      res.status(400).json({ error: "English title must be 3\u2013100 characters." });
      return;
    }
    task.titleEn = val;
  }
  if (req.body?.titleUr !== void 0) {
    task.titleUr = String(req.body.titleUr).trim() || task.titleEn;
  }
  if (req.body?.descriptionEn !== void 0) {
    const val = String(req.body.descriptionEn).trim();
    if (val.length < 5 || val.length > 400) {
      res.status(400).json({ error: "Description must be 5\u2013400 characters." });
      return;
    }
    task.descriptionEn = val;
  }
  if (req.body?.descriptionUr !== void 0) {
    task.descriptionUr = String(req.body.descriptionUr).trim() || task.descriptionEn;
  }
  if (req.body?.category !== void 0 && VALID_CATEGORIES.includes(req.body.category)) {
    task.category = req.body.category;
  }
  if (req.body?.points !== void 0) {
    const pts = Math.floor(Number(req.body.points));
    if (!Number.isFinite(pts) || pts < 1 || pts > 1e3) {
      res.status(400).json({ error: "Points must be between 1 and 1,000." });
      return;
    }
    task.points = pts;
  }
  if (req.body?.repeatableDaily !== void 0) {
    task.repeatableDaily = Boolean(req.body.repeatableDaily);
  }
  if (req.body?.actionUrl !== void 0) {
    const url = String(req.body.actionUrl).trim();
    if (!validateSafeExternalUrl(url)) {
      res.status(400).json({ error: "Action URL must start with https:// or http://." });
      return;
    }
    task.actionUrl = url;
  }
  if (req.body?.active !== void 0) {
    task.active = Boolean(req.body.active);
  }
  recordActivity(admin.id, admin.name, "Task Updated", `${task.titleEn} (${task.active ? "active" : "hidden"})`);
  saveStore(store);
  res.json({ task });
});
app.delete("/api/admin/tasks/:id", requireAdmin, (req, res) => {
  const admin = req.currentUser;
  const idx = store.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "Task not found." });
    return;
  }
  const [removed] = store.tasks.splice(idx, 1);
  recordActivity(admin.id, admin.name, "Task Deleted", removed.titleEn);
  saveStore(store);
  res.json({ ok: true });
});
app.get("/api/admin/users", requireAdmin, (_req, res) => {
  const today = getUtcDateKey();
  const users = store.users.filter((u) => u.id !== "env-admin").map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    language: u.language,
    points: u.points,
    streakDay: u.streakDay,
    referralCode: u.referralCode,
    completedTasksCount: u.completedTaskIds.length,
    adsWatchedToday: u.adsWatchedDate === today ? u.adsWatchedToday : 0,
    createdAt: u.createdAt,
    lastActiveAt: u.lastActiveAt
  }));
  res.json({ users });
});
app.post("/api/admin/users/:userId/points", requireAdmin, (req, res) => {
  const admin = req.currentUser;
  const user = store.users.find((u) => u.id === req.params.userId && u.id !== "env-admin");
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const delta = Math.floor(Number(req.body?.delta));
  const reason = String(req.body?.reason ?? "").trim().slice(0, 160);
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 5e4) {
    res.status(400).json({ error: "Enter a non-zero points adjustment between -50,000 and 50,000." });
    return;
  }
  if (reason.length < 3) {
    res.status(400).json({ error: "Please provide a brief reason for the adjustment." });
    return;
  }
  if (user.points + delta < 0) {
    res.status(400).json({ error: "Adjustment would make user balance negative." });
    return;
  }
  user.points += delta;
  const tx = addTransaction({
    userId: user.id,
    type: "admin_adjustment",
    points: delta,
    descriptionEn: `Admin adjustment: ${reason}`,
    descriptionUr: `\u0627\u06CC\u0688\u0645\u0646 \u0627\u06CC\u0688\u062C\u0633\u0679\u0645\u0646\u0679: ${reason}`
  });
  recordActivity(admin.id, admin.name, "Points Adjusted", `${user.name} (${delta > 0 ? "+" : ""}${delta} pts): ${reason}`);
  saveStore(store);
  const today = getUtcDateKey();
  const summary = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    language: user.language,
    points: user.points,
    streakDay: user.streakDay,
    referralCode: user.referralCode,
    completedTasksCount: user.completedTaskIds.length,
    adsWatchedToday: user.adsWatchedDate === today ? user.adsWatchedToday : 0,
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt
  };
  res.json({ user: summary, transaction: tx });
});
app.get("/api/admin/settings", requireAdmin, (_req, res) => {
  res.json({ settings: store.settings });
});
app.patch("/api/admin/settings", requireAdmin, (req, res) => {
  const admin = req.currentUser;
  const next = { ...store.settings };
  if (req.body?.pointsPerPkr !== void 0) {
    const val = Math.floor(Number(req.body.pointsPerPkr));
    if (!Number.isFinite(val) || val < 1 || val > 1e3) {
      res.status(400).json({ error: "Points per Rs. 1 must be between 1 and 1,000." });
      return;
    }
    next.pointsPerPkr = val;
  }
  if (req.body?.referralBonusPoints !== void 0) {
    const val = Math.floor(Number(req.body.referralBonusPoints));
    if (!Number.isFinite(val) || val < 0 || val > 2e3) {
      res.status(400).json({ error: "Referral bonus must be between 0 and 2,000 points." });
      return;
    }
    next.referralBonusPoints = val;
  }
  if (req.body?.admobRewardPoints !== void 0) {
    const val = Math.floor(Number(req.body.admobRewardPoints));
    if (!Number.isFinite(val) || val < 1 || val > 500) {
      res.status(400).json({ error: "AdMob reward must be between 1 and 500 points." });
      return;
    }
    next.admobRewardPoints = val;
  }
  if (req.body?.admobDailyLimit !== void 0) {
    const val = Math.floor(Number(req.body.admobDailyLimit));
    if (!Number.isFinite(val) || val < 1 || val > 50) {
      res.status(400).json({ error: "Daily ad limit must be between 1 and 50." });
      return;
    }
    next.admobDailyLimit = val;
  }
  if (req.body?.dailyLoginRewards !== void 0) {
    const validated = validateDailyLoginRewardsArray(req.body.dailyLoginRewards);
    if (!validated) {
      res.status(400).json({ error: "Daily login rewards must be 7 numbers between 1 and 500." });
      return;
    }
    next.dailyLoginRewards = validated;
  }
  if (req.body?.admobMinWatchSeconds !== void 0) {
    const val = Math.floor(Number(req.body.admobMinWatchSeconds));
    if (!Number.isFinite(val) || val < 3 || val > 60) {
      res.status(400).json({ error: "Ad countdown seconds must be between 3 and 60." });
      return;
    }
    next.admobMinWatchSeconds = val;
  }
  if (req.body?.rewardPoolPkr !== void 0) {
    const val = Math.floor(Number(req.body.rewardPoolPkr));
    if (!Number.isFinite(val) || val < 0 || val > 1e7) {
      res.status(400).json({ error: "Reward pool must be a non-negative PKR amount." });
      return;
    }
    next.rewardPoolPkr = val;
  }
  if (req.body?.withdrawalsEnabled !== void 0) {
    next.withdrawalsEnabled = Boolean(req.body.withdrawalsEnabled);
  }
  if (req.body?.admobApproved !== void 0) {
    next.admobApproved = Boolean(req.body.admobApproved);
  }
  if (req.body?.admobLiveAppId !== void 0) {
    const val = String(req.body.admobLiveAppId).trim();
    if (val && !isValidAdmobAppId(val)) {
      res.status(400).json({ error: "Live AdMob App ID must match ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX." });
      return;
    }
    next.admobLiveAppId = val;
  }
  if (req.body?.admobLiveRewardedUnitId !== void 0) {
    const val = String(req.body.admobLiveRewardedUnitId).trim();
    if (val && !isValidAdmobUnitId(val)) {
      res.status(400).json({ error: "Live Rewarded Ad Unit ID must match ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX." });
      return;
    }
    next.admobLiveRewardedUnitId = val;
  }
  if (req.body?.admobMode !== void 0) {
    next.admobMode = req.body.admobMode === "live" ? "live" : "test";
  }
  if (next.admobMode === "live") {
    const liveCheck = canEnableLiveAdmob(next);
    if (!liveCheck.allowed) {
      res.status(400).json({ error: liveCheck.reason || "Live AdMob cannot be enabled yet." });
      return;
    }
  }
  store.settings = next;
  recordActivity(admin.id, admin.name, "Settings Updated", `Mode: ${next.admobMode}, Pool: Rs. ${next.rewardPoolPkr}`);
  saveStore(store);
  res.json({ settings: store.settings, config: buildPublicConfig() });
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Maheer Earning server running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
