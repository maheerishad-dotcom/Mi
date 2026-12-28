import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import type {
  ActivityEvent,
  AdminUserSummary,
  AppSettings,
  Language,
  PointTransaction,
  PublicAppConfig,
  ReferralRecord,
  RewardTask,
  TaskCategory,
  UserProfile,
  WithdrawalRequest,
} from './src/types';
import {
  DEFAULT_APP_SETTINGS,
  WITHDRAWAL_OPTIONS_PKR,
  canEnableLiveAdmob,
  computeDailyClaimOutcome,
  evaluateRewardCallbackGrant,
  evaluateWithdrawalEligibility,
  generateReferralCode,
  getTaskCompletionKey,
  getUtcDateKey,
  isValidAdmobAppId,
  isValidAdmobUnitId,
  normalizePakistaniMobile,
  pointsToPkr,
  recalculateLedgerBalance,
  resolveAdmobEnvConfig,
  validateDailyLoginRewardsArray,
  validateEmail,
  validateSafeExternalUrl,
} from './src/lib/rewardsRules';

dotenv.config();

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

interface DataStore {
  users: StoredUser[];
  tasks: RewardTask[];
  transactions: PointTransaction[];
  withdrawals: WithdrawalRequest[];
  activity: ActivityEvent[];
  settings: AppSettings;
}

interface SessionRecord {
  userId: string;
  role: 'user' | 'admin';
  expiresAt: number;
}

interface AdNonceRecord {
  userId: string;
  mode: 'test' | 'live';
  rewardPoints: number;
  minWatchSeconds: number;
  startedAt: number;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const STORE_BACKUP_PATH = path.resolve(DATA_DIR, 'store.backup.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const AD_COOLDOWN_MS = 3_000;

// In-memory session map keyed by SHA-256 hash of opaque Bearer token.
const sessions = new Map<string, SessionRecord>();
// In-memory single-use ad verification nonces.
const adNonces = new Map<string, AdNonceRecord>();
// Tracks last completed rewarded ad timestamp per user for anti-spam cooldown.
const lastAdCompletedAt = new Map<string, number>();
// Tracks processed Google AdMob SSV transaction IDs to prevent replay attacks.
const processedSsvTxIds = new Set<string>();
// Cached Google AdMob public ECDSA verifier keys.
let cachedAdmobKeys: { fetchedAt: number; keys: Map<string, string> } | null = null;
// Lightweight in-memory rate limit bucket for auth endpoints.
const authAttempts = new Map<string, { count: number; resetAt: number }>();

const SEEDED_TASKS: RewardTask[] = [
  {
    id: 'task-daily-checkin-guide',
    titleEn: 'Read today’s community update',
    titleUr: 'آج کی کمیونٹی اپ ڈیٹ پڑھیں',
    descriptionEn: 'Review how daily rewards, AdMob test ads, and manual payout verification work in Maheer Earning.',
    descriptionUr: 'جانیں کہ ماہیر ارننگ میں روزانہ انعامات، ٹیسٹ اشتہارات اور ادائیگی کی تصدیق کیسے کام کرتی ہے۔',
    category: 'daily',
    points: 10,
    repeatableDaily: true,
    actionUrl: '',
    verificationHintEn: 'Confirm after reading the update.',
    verificationHintUr: 'پڑھنے کے بعد تصدیق کریں۔',
    active: true,
    createdAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
  },
  {
    id: 'task-profile-review',
    titleEn: 'Complete your account profile',
    titleUr: 'اپنی پروفائل مکمل کریں',
    descriptionEn: 'Verify your preferred language (English or Urdu) and add your contact mobile number in Profile settings.',
    descriptionUr: 'پروفائل سیٹنگز میں اپنی زبان اور رابطہ موبائل نمبر کی تصدیق کریں۔',
    category: 'survey',
    points: 20,
    repeatableDaily: false,
    actionUrl: '',
    verificationHintEn: 'Confirm once your profile details are updated.',
    verificationHintUr: 'پروفائل محفوظ کرنے کے بعد تصدیق کریں۔',
    active: true,
    createdAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
  },
  {
    id: 'task-daily-poll',
    titleEn: 'Quick preference check-in',
    titleUr: 'مختصر پسندیدہ آپشن سروے',
    descriptionEn: 'Help prioritize upcoming reward tasks by confirming your daily check-in participation.',
    descriptionUr: 'نئے ٹاسکس کی ترجیح کے لیے اپنی روزانہ شمولیت کی تصدیق کریں۔',
    category: 'survey',
    points: 15,
    repeatableDaily: true,
    actionUrl: '',
    verificationHintEn: 'One claim allowed per UTC day.',
    verificationHintUr: 'روزانہ ایک مرتبہ حاصل کیا جا سکتا ہے۔',
    active: true,
    createdAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
  },
  {
    id: 'task-share-referral',
    titleEn: 'Share Maheer Earning invite link',
    titleUr: 'ماہیر ارننگ دعوتی لنک شیئر کریں',
    descriptionEn: 'Open the Referrals tab and copy your personal referral code to invite friends honestly.',
    descriptionUr: 'ریفرل سیکشن سے اپنا ذاتی کوڈ کاپی کر کے دوستوں سے شیئر کریں۔',
    category: 'social',
    points: 25,
    repeatableDaily: false,
    actionUrl: '',
    verificationHintEn: 'Bonus is also earned each time a friend registers with your code.',
    verificationHintUr: 'ہر دوست کی رجسٹریشن پر اضافی بونس الگ سے ملے گا۔',
    active: true,
    createdAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
  },
];

function createDefaultStore(): DataStore {
  return {
    users: [],
    tasks: [...SEEDED_TASKS],
    transactions: [],
    withdrawals: [],
    activity: [],
    settings: { ...DEFAULT_APP_SETTINGS },
  };
}

function parseStoreJson(raw: string): DataStore {
  const parsed = JSON.parse(raw) as Partial<DataStore>;
  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [...SEEDED_TASKS],
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
    activity: Array.isArray(parsed.activity) ? parsed.activity : [],
    settings: {
      ...DEFAULT_APP_SETTINGS,
      ...(parsed.settings ?? {}),
    },
  };
}

function loadStore(): DataStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      if (fs.existsSync(STORE_BACKUP_PATH)) {
        const backupRaw = fs.readFileSync(STORE_BACKUP_PATH, 'utf-8');
        const recovered = parseStoreJson(backupRaw);
        saveStore(recovered);
        return recovered;
      }
      const fresh = createDefaultStore();
      saveStore(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    return parseStoreJson(raw);
  } catch (err) {
    console.error('Primary store unreadable, checking backup:', err);
    try {
      if (fs.existsSync(STORE_BACKUP_PATH)) {
        const backupRaw = fs.readFileSync(STORE_BACKUP_PATH, 'utf-8');
        const recovered = parseStoreJson(backupRaw);
        saveStore(recovered);
        return recovered;
      }
    } catch (backupErr) {
      console.error('Backup store unreadable:', backupErr);
    }
    return createDefaultStore();
  }
}

function saveStore(data: DataStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.tmp`);
  if (
    !tmpPath.startsWith(DATA_DIR + path.sep) ||
    !STORE_PATH.startsWith(DATA_DIR + path.sep) ||
    !STORE_BACKUP_PATH.startsWith(DATA_DIR + path.sep)
  ) {
    throw new Error('Invalid storage path');
  }
  const serialized = JSON.stringify(data, null, 2);
  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeFileSync(fd, serialized, 'utf-8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      fs.copyFileSync(STORE_PATH, STORE_BACKUP_PATH);
      fs.chmodSync(STORE_BACKUP_PATH, 0o600);
    } catch {
      // ignore backup copy error on restricted FS
    }
  }
  fs.renameSync(tmpPath, STORE_PATH);
  try {
    fs.chmodSync(STORE_PATH, 0o600);
  } catch {
    // ignore chmod error on restricted FS
  }
}

let store = loadStore();

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

function verifySecretString(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf-8');
  const b = Buffer.from(expected, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const computed = crypto.scryptSync(password, storedSalt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createSession(userId: string, role: 'user' | 'admin'): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(hashToken(token), {
    userId,
    role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function hasClaimedAdmin(): boolean {
  return store.users.some((u) => u.role === 'admin');
}

function buildPublicConfig(): PublicAppConfig {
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
    admobApproved: store.settings.admobApproved || activeAd.source === 'env',
    admobEnvConfigured: activeAd.envConfigured,
    admobSsvEnabled: activeAd.ssvEnabled,
    admobConfigSource: activeAd.source,
    activeAdmobAppId: activeAd.appId,
    activeAdmobRewardedUnitId: activeAd.rewardedUnitId,
    rewardPoolPkr: store.settings.rewardPoolPkr,
    withdrawalsEnabled: store.settings.withdrawalsEnabled,
  };
}

function sanitizeUser(u: StoredUser): UserProfile {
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
    lastActiveAt: u.lastActiveAt,
  };
}

function recordActivity(userId: string, userName: string, action: string, detail: string): void {
  store.activity.unshift({
    id: `act-${crypto.randomUUID()}`,
    userId,
    userName,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (store.activity.length > 200) {
    store.activity.length = 200;
  }
}

function addTransaction(params: {
  userId: string;
  type: PointTransaction['type'];
  points: number;
  descriptionEn: string;
  descriptionUr: string;
  referenceId?: string;
}): PointTransaction {
  const tx: PointTransaction = {
    id: `tx-${crypto.randomUUID()}`,
    userId: params.userId,
    type: params.type,
    points: params.points,
    descriptionEn: params.descriptionEn,
    descriptionUr: params.descriptionUr,
    referenceId: params.referenceId,
    createdAt: new Date().toISOString(),
  };
  store.transactions.unshift(tx);
  if (store.transactions.length > 2000) {
    store.transactions.length = 2000;
  }
  return tx;
}

function checkRateLimit(req: Request, res: Response, keySuffix: string, maxRequests = 20): boolean {
  const ip = req.ip || 'local';
  const key = `${ip}:${keySuffix}`;
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxRequests) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return false;
  }
  entry.count += 1;
  return true;
}

interface AuthedRequest extends Request {
  session?: SessionRecord;
  currentUser?: StoredUser;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const hashed = hashToken(token);
  const session = sessions.get(hashed);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(hashed);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  user.lastActiveAt = new Date().toISOString();
  req.session = session;
  req.currentUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.session?.role !== 'admin' && req.currentUser?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    next();
  });
}

function createUniqueReferralCode(name: string): string {
  for (let i = 0; i < 12; i += 1) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = generateReferralCode(name, suffix);
    if (!store.users.some((u) => u.referralCode === candidate)) {
      return candidate;
    }
  }
  return `MHR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function getEnvAdminUser(): StoredUser {
  const existing = store.users.find((u) => u.id === 'env-admin');
  if (existing) return existing;
  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(crypto.randomBytes(32).toString('hex'));
  const admin: StoredUser = {
    id: 'env-admin',
    name: 'Administrator',
    email: 'admin@maheer-earning.local',
    phone: '',
    role: 'admin',
    language: 'en',
    referralCode: 'MHR-ADMIN',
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
    passwordSalt: salt,
  };
  store.users.push(admin);
  saveStore(store);
  return admin;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Basic security headers appropriate for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Public configuration
app.get('/api/config', (_req, res) => {
  res.json(buildPublicConfig());
});

// Register new user
app.post('/api/auth/register', (req, res) => {
  if (!checkRateLimit(req, res, 'register', 15)) return;
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const rawPhone = String(req.body?.phone ?? '').trim();
  const rawRefCode = String(req.body?.referralCode ?? '').trim().toUpperCase();
  const language: Language = req.body?.language === 'ur' ? 'ur' : 'en';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let phone = '';
  if (rawPhone) {
    phone = normalizePakistaniMobile(rawPhone);
    if (!/^03\d{9}$/.test(phone)) {
      res.status(400).json({ error: 'Mobile number must be a valid Pakistani number (03XXXXXXXXX).' });
      return;
    }
  }

  let referrer: StoredUser | undefined;
  if (rawRefCode) {
    referrer = store.users.find((u) => u.referralCode === rawRefCode);
    if (!referrer) {
      res.status(400).json({ error: 'Referral code not found. Leave blank or check the code.' });
      return;
    }
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(password);
  const newUser: StoredUser = {
    id: `usr-${crypto.randomUUID()}`,
    name,
    email,
    phone,
    role: 'user',
    language,
    referralCode: createUniqueReferralCode(name),
    referredBy: referrer ? referrer.id : null,
    points: 0, // Always starts at 0 points — no fake earnings!
    streakDay: 0,
    lastDailyClaimDate: null,
    adsWatchedToday: 0,
    adsWatchedDate: null,
    completedTaskIds: [],
    createdAt: now,
    lastActiveAt: now,
    passwordHash: hash,
    passwordSalt: salt,
  };

  store.users.push(newUser);
  recordActivity(newUser.id, newUser.name, 'Registered', 'Created a new account.');

  if (referrer && store.settings.referralBonusPoints > 0) {
    const bonus = Math.floor(store.settings.referralBonusPoints);
    referrer.points += bonus;
    addTransaction({
      userId: referrer.id,
      type: 'referral_bonus',
      points: bonus,
      descriptionEn: `Referral bonus: ${newUser.name} joined`,
      descriptionUr: `ریفرل بونس: ${newUser.name} شامل ہوئے`,
      referenceId: newUser.id,
    });
    recordActivity(referrer.id, referrer.name, 'Referral Bonus', `Earned +${bonus} pts from inviting ${newUser.name}`);
  }

  saveStore(store);
  const token = createSession(newUser.id, newUser.role);
  res.status(201).json({ token, user: sanitizeUser(newUser), config: buildPublicConfig() });
});

// Login
app.post('/api/auth/login', (req, res) => {
  if (!checkRateLimit(req, res, 'login', 20)) return;
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = store.users.find((u) => u.email === email && u.id !== 'env-admin');
  if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  user.lastActiveAt = new Date().toISOString();
  recordActivity(user.id, user.name, 'Signed In', 'Logged into account.');
  saveStore(store);
  const token = createSession(user.id, user.role);
  res.json({ token, user: sanitizeUser(user), config: buildPublicConfig() });
});

// One-time first-run admin setup/claim when ADMIN_PASSCODE env var is unset and no admin exists yet
app.post('/api/auth/setup-admin', (req, res) => {
  if (!checkRateLimit(req, res, 'setup-admin', 10)) return;
  if (getEnvAdminPasscode()) {
    res.status(403).json({ error: 'Admin access is managed via server ADMIN_PASSCODE.' });
    return;
  }
  if (hasClaimedAdmin()) {
    res.status(403).json({ error: 'An administrator account has already been claimed.' });
    return;
  }

  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const language: Language = req.body?.language === 'ur' ? 'ur' : 'en';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'Email is already registered. Use a separate admin email.' });
    return;
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(password);
  const adminUser: StoredUser = {
    id: `usr-${crypto.randomUUID()}`,
    name,
    email,
    phone: '',
    role: 'admin',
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
    passwordSalt: salt,
  };
  store.users.push(adminUser);
  recordActivity(adminUser.id, adminUser.name, 'Admin Claimed', 'First-run administrator account configured.');
  saveStore(store);

  const token = createSession(adminUser.id, 'admin');
  res.status(201).json({ token, user: sanitizeUser(adminUser), config: buildPublicConfig() });
});

// Env-configured admin passcode login (overrides claimed fallback)
app.post('/api/auth/admin-passcode', (req, res) => {
  if (!checkRateLimit(req, res, 'admin-passcode', 10)) return;
  const envPass = getEnvAdminPasscode();
  if (!envPass) {
    res.status(403).json({ error: 'Server ADMIN_PASSCODE is not configured.' });
    return;
  }
  const passcode = String(req.body?.passcode ?? '').trim();
  if (!verifySecretString(passcode, envPass)) {
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }
  const adminUser = getEnvAdminUser();
  adminUser.lastActiveAt = new Date().toISOString();
  saveStore(store);
  const token = createSession(adminUser.id, 'admin');
  res.json({ token, user: sanitizeUser(adminUser), config: buildPublicConfig() });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) {
    sessions.delete(hashToken(token));
  }
  res.json({ ok: true });
});

// Authenticated user dashboard bundle
app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const transactions = store.transactions.filter((t) => t.userId === user.id).slice(0, 100);
  const withdrawals = store.withdrawals.filter((w) => w.userId === user.id).slice(0, 50);
  const tasks = store.tasks.filter((t) => t.active);
  const referrals: ReferralRecord[] = store.users
    .filter((u) => u.referredBy === user.id)
    .map((u) => {
      const tx = store.transactions.find(
        (t) => t.userId === user.id && t.type === 'referral_bonus' && t.referenceId === u.id
      );
      return {
        id: u.id,
        referredUserName: u.name,
        joinedAt: u.createdAt,
        bonusPoints: tx?.points ?? 0,
        status: 'credited',
      };
    });

  saveStore(store);
  res.json({
    user: sanitizeUser(user),
    config: buildPublicConfig(),
    tasks,
    transactions,
    withdrawals,
    referrals,
  });
});

app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const name = String(req.body?.name ?? '').trim();
  const rawPhone = String(req.body?.phone ?? '').trim();
  const language: Language = req.body?.language === 'ur' ? 'ur' : 'en';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    return;
  }
  let phone = '';
  if (rawPhone) {
    phone = normalizePakistaniMobile(rawPhone);
    if (!/^03\d{9}$/.test(phone)) {
      res.status(400).json({ error: 'Enter a valid Pakistani mobile number (03XXXXXXXXX).' });
      return;
    }
  }
  user.name = name;
  user.phone = phone;
  user.language = language;
  recordActivity(user.id, user.name, 'Profile Updated', 'Updated account details.');
  saveStore(store);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/profile/password', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  if (user.id === 'env-admin') {
    res.status(400).json({ error: 'Change ADMIN_PASSCODE in server environment secrets.' });
    return;
  }
  const currentPassword = String(req.body?.currentPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');
  if (!verifyPassword(currentPassword, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }
  const { hash, salt } = hashPassword(newPassword);
  user.passwordHash = hash;
  user.passwordSalt = salt;
  recordActivity(user.id, user.name, 'Password Changed', 'Updated account password.');
  saveStore(store);
  res.json({ ok: true });
});

// Daily Login Reward
app.post('/api/rewards/daily', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const todayKey = getUtcDateKey();
  const outcome = computeDailyClaimOutcome({
    lastClaimDate: user.lastDailyClaimDate,
    currentStreakDay: user.streakDay,
    todayKey,
    dailyRewards: store.settings.dailyLoginRewards,
  });

  if (!outcome.canClaim) {
    res.status(409).json({ error: 'Daily login reward already claimed today.' });
    return;
  }

  user.lastDailyClaimDate = todayKey;
  user.streakDay = outcome.nextStreakDay;
  user.points += outcome.rewardPoints;

  const tx = addTransaction({
    userId: user.id,
    type: 'daily_login',
    points: outcome.rewardPoints,
    descriptionEn: `Daily login reward (Day ${outcome.nextStreakDay})`,
    descriptionUr: `روزانہ لاگ ان انعام (دن ${outcome.nextStreakDay})`,
  });
  recordActivity(user.id, user.name, 'Daily Reward', `Claimed Day ${outcome.nextStreakDay} (+${outcome.rewardPoints} pts)`);
  saveStore(store);

  res.json({ user: sanitizeUser(user), rewardPoints: outcome.rewardPoints, transaction: tx });
});

// Complete Task
app.post('/api/tasks/:taskId/complete', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const taskId = String(req.params.taskId ?? '').trim();
  const task = store.tasks.find((t) => t.id === taskId && t.active);
  if (!task) {
    res.status(404).json({ error: 'Task not found or no longer active.' });
    return;
  }

  const todayKey = getUtcDateKey();
  const completionKey = getTaskCompletionKey(task, todayKey);
  if (user.completedTaskIds.includes(completionKey)) {
    res.status(409).json({ error: 'You have already completed this task.' });
    return;
  }

  user.completedTaskIds.push(completionKey);
  user.points += task.points;
  const tx = addTransaction({
    userId: user.id,
    type: 'task_reward',
    points: task.points,
    descriptionEn: `Task: ${task.titleEn}`,
    descriptionUr: `ٹاسک: ${task.titleUr}`,
    referenceId: task.id,
  });
  recordActivity(user.id, user.name, 'Task Completed', `${task.titleEn} (+${task.points} pts)`);
  saveStore(store);

  res.json({ user: sanitizeUser(user), rewardPoints: task.points, transaction: tx });
});

// Google AdMob Rewarded Ad (two-step nonce verification)
app.post('/api/ads/start', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const todayKey = getUtcDateKey();
  const watchedToday = user.adsWatchedDate === todayKey ? user.adsWatchedToday : 0;
  if (watchedToday >= store.settings.admobDailyLimit) {
    res.status(429).json({ error: 'Daily rewarded ad limit reached. Please come back tomorrow.' });
    return;
  }

  const lastDone = lastAdCompletedAt.get(user.id) ?? 0;
  if (Date.now() - lastDone < AD_COOLDOWN_MS) {
    res.status(429).json({ error: 'Please wait a moment before starting another rewarded ad.' });
    return;
  }

  // Invalidate any prior uncompleted nonce for this user so multi-tab claims are impossible.
  for (const [k, v] of adNonces.entries()) {
    if (v.userId === user.id) adNonces.delete(k);
  }

  const active = resolveAdmobEnvConfig(process.env, store.settings);
  const nonce = crypto.randomBytes(16).toString('hex');
  const minWatchSeconds = Math.max(3, Math.min(60, store.settings.admobMinWatchSeconds));
  const rewardPoints = Math.max(1, Math.floor(store.settings.admobRewardPoints));

  adNonces.set(nonce, {
    userId: user.id,
    mode: active.mode,
    rewardPoints,
    minWatchSeconds,
    startedAt: Date.now(),
  });

  // Clean up stale nonces older than 10 minutes
  const cutoff = Date.now() - 10 * 60_000;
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
    dailyLimit: store.settings.admobDailyLimit,
  });
});

function grantVerifiedAdReward(
  user: StoredUser,
  session: AdNonceRecord,
  labelSuffix: string
): { rewardPoints: number; transaction: PointTransaction } | null {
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

  const isTest = session.mode === 'test';
  const tx = addTransaction({
    userId: user.id,
    type: isTest ? 'admob_test_reward' : 'admob_live_reward',
    points: session.rewardPoints,
    descriptionEn: isTest
      ? `AdMob test rewarded ad completed (${labelSuffix})`
      : `AdMob rewarded ad completed (${labelSuffix})`,
    descriptionUr: isTest
      ? 'ایڈموب ٹیسٹ اشتہار مکمل'
      : 'ایڈموب انعامی اشتہار مکمل',
  });
  recordActivity(
    user.id,
    user.name,
    isTest ? 'AdMob Test Ad' : 'AdMob Live Ad',
    `Verified callback (${labelSuffix}, +${session.rewardPoints} pts)`
  );
  saveStore(store);
  return { rewardPoints: session.rewardPoints, transaction: tx };
}

app.post('/api/ads/complete', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const nonce = String(req.body?.nonce ?? '').trim();
  const rewardCallbackConfirmed = req.body?.rewardCallbackConfirmed === true;
  const source: 'android_sdk' | 'web_test' =
    req.body?.source === 'android_sdk' ? 'android_sdk' : 'web_test';

  const session = adNonces.get(nonce);
  if (!session) {
    res.status(400).json({ error: 'Invalid or expired ad verification session.' });
    return;
  }

  const elapsedSec = (Date.now() - session.startedAt) / 1000;
  const grantCheck = evaluateRewardCallbackGrant({
    sessionUserId: session.userId,
    requestUserId: user.id,
    rewardCallbackConfirmed,
    source,
    elapsedSec,
    minWatchSeconds: session.minWatchSeconds,
    sessionMode: session.mode,
  });
  if (!grantCheck.allowed) {
    res.status(400).json({ error: grantCheck.error || 'Ad reward callback could not be verified.' });
    return;
  }

  adNonces.delete(nonce);

  const granted = grantVerifiedAdReward(
    user,
    session,
    source === 'android_sdk' ? 'Android SDK callback' : 'Web test preview'
  );
  if (!granted) {
    res.status(429).json({ error: 'Daily rewarded ad limit reached.' });
    return;
  }

  res.json({
    user: sanitizeUser(user),
    rewardPoints: granted.rewardPoints,
    transaction: granted.transaction,
  });
});

// Optional Google AdMob Server-Side Verification (SSV) ECDSA callback endpoint.
// Strictly disabled unless ADMOB_SSV_CALLBACK_ENABLED="true" in server environment.
async function fetchGoogleAdmobVerifierKey(keyId: string): Promise<string | null> {
  const now = Date.now();
  if (!cachedAdmobKeys || now - cachedAdmobKeys.fetchedAt > 6 * 60 * 60_000) {
    const resp = await fetch('https://www.gstatic.com/admob/reward/verifier-keys.json');
    if (!resp.ok) return null;
    const json = (await resp.json()) as { keys?: Array<{ keyId: number; pem: string }> };
    const map = new Map<string, string>();
    for (const k of json.keys ?? []) {
      map.set(String(k.keyId), k.pem);
    }
    cachedAdmobKeys = { fetchedAt: now, keys: map };
  }
  return cachedAdmobKeys.keys.get(keyId) ?? null;
}

app.get('/api/ads/ssv', async (req, res) => {
  if (String(process.env.ADMOB_SSV_CALLBACK_ENABLED ?? '').toLowerCase() !== 'true') {
    res.status(501).json({ error: 'AdMob Server-Side Verification (SSV) callback is not enabled.' });
    return;
  }
  const rawQuery = req.originalUrl.includes('?') ? req.originalUrl.split('?')[1] : '';
  const sigIndex = rawQuery.indexOf('&signature=');
  if (sigIndex === -1) {
    res.status(400).json({ error: 'Missing SSV signature.' });
    return;
  }
  const payloadToVerify = rawQuery.slice(0, sigIndex);
  const signatureB64 = String(req.query.signature ?? '');
  const keyId = String(req.query.key_id ?? '');
  const txId = String(req.query.transaction_id ?? '');
  const nonce = String(req.query.custom_data ?? '').trim();
  const userId = String(req.query.user_id ?? '').trim();

  if (!signatureB64 || !keyId || !txId || !nonce || !userId) {
    res.status(400).json({ error: 'Incomplete SSV parameters.' });
    return;
  }
  if (processedSsvTxIds.has(txId)) {
    res.status(200).json({ ok: true, duplicate: true });
    return;
  }

  try {
    const pem = await fetchGoogleAdmobVerifierKey(keyId);
    if (!pem) {
      res.status(403).json({ error: 'Unknown AdMob verifier key.' });
      return;
    }
    const normalizedSig = signatureB64.replace(/-/g, '+').replace(/_/g, '/');
    const isValid = crypto.verify(
      'sha256',
      Buffer.from(payloadToVerify, 'utf-8'),
      pem,
      Buffer.from(normalizedSig, 'base64')
    );
    if (!isValid) {
      res.status(403).json({ error: 'Invalid AdMob SSV signature.' });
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
    grantVerifiedAdReward(user, session, 'Google SSV');
    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to verify SSV callback.' });
  }
});

// Withdrawal Request (Easypaisa / JazzCash)
app.post('/api/withdrawals', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const amountPkr = Number(req.body?.amountPkr);
  const method = req.body?.method === 'jazzcash' ? 'jazzcash' : req.body?.method === 'easypaisa' ? 'easypaisa' : '';
  const accountTitle = String(req.body?.accountTitle ?? '').trim();
  const accountNumber = String(req.body?.accountNumber ?? '').trim();

  if (!method) {
    res.status(400).json({ error: 'Please select Easypaisa or JazzCash.' });
    return;
  }

  const check = evaluateWithdrawalEligibility({
    userPoints: user.points,
    amountPkr,
    pointsPerPkr: store.settings.pointsPerPkr,
    method,
    accountTitle,
    accountNumber,
    withdrawalsEnabled: store.settings.withdrawalsEnabled,
  });

  if (!check.ok) {
    const messages: Record<string, string> = {
      errorWithdrawalsPaused: 'Withdrawals are currently paused until verified funds are available.',
      errorInvalidAmount: 'Only Rs. 100, Rs. 500, and Rs. 1,000 withdrawal requests are supported.',
      errorInvalidMethod: 'Please select Easypaisa or JazzCash.',
      errorInvalidAccountTitle: 'Account holder name must be between 3 and 80 characters.',
      errorInvalidPhone: 'Enter a valid Pakistani mobile number (03XXXXXXXXX).',
      errorInsufficientPoints: `Insufficient points. You need ${check.requiredPoints.toLocaleString('en-US')} points for Rs. ${amountPkr}.`,
    };
    res.status(400).json({ error: messages[check.errorKey ?? ''] || 'Invalid withdrawal request.' });
    return;
  }

  user.points -= check.requiredPoints;
  const withdrawal: WithdrawalRequest = {
    id: `wd-${crypto.randomUUID()}`,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    method,
    accountTitle,
    accountNumber: check.normalizedNumber,
    amountPkr,
    pointsDeducted: check.requiredPoints,
    status: 'pending',
    transactionRef: '',
    adminNote: '',
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
  };
  store.withdrawals.unshift(withdrawal);

  const methodLabel = method === 'easypaisa' ? 'Easypaisa' : 'JazzCash';
  const tx = addTransaction({
    userId: user.id,
    type: 'withdrawal_request',
    points: -check.requiredPoints,
    descriptionEn: `Withdrawal request: Rs. ${amountPkr} via ${methodLabel} (Pending)`,
    descriptionUr: `رقم نکالنے کی درخواست: Rs. ${amountPkr} بذریعہ ${method === 'easypaisa' ? 'ایزی پیسہ' : 'جاز کیش'} (زیر التواء)`,
    referenceId: withdrawal.id,
  });
  recordActivity(
    user.id,
    user.name,
    'Withdrawal Requested',
    `Rs. ${amountPkr} via ${methodLabel} (${check.requiredPoints} pts reserved)`
  );
  saveStore(store);

  res.status(201).json({ user: sanitizeUser(user), withdrawal, transaction: tx });
});

// User cancels their own pending withdrawal request (refunds points atomically)
app.post('/api/withdrawals/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const id = String(req.params.id ?? '');
  const wd = store.withdrawals.find((w) => w.id === id && w.userId === user.id);
  if (!wd) {
    res.status(404).json({ error: 'Withdrawal request not found.' });
    return;
  }
  if (wd.status !== 'pending') {
    res.status(409).json({ error: 'Only pending withdrawal requests can be cancelled.' });
    return;
  }

  wd.status = 'rejected';
  wd.adminNote = 'Cancelled by user';
  wd.reviewedAt = new Date().toISOString();
  wd.reviewedBy = user.name;
  user.points += wd.pointsDeducted;

  const tx = addTransaction({
    userId: user.id,
    type: 'withdrawal_refund',
    points: wd.pointsDeducted,
    descriptionEn: `Refund: Rs. ${wd.amountPkr} withdrawal cancelled`,
    descriptionUr: `واپسی: Rs. ${wd.amountPkr} کی درخواست منسوخ`,
    referenceId: wd.id,
  });
  recordActivity(
    user.id,
    user.name,
    'Withdrawal Cancelled',
    `Cancelled Rs. ${wd.amountPkr}; +${wd.pointsDeducted} pts refunded`
  );
  saveStore(store);

  res.json({ user: sanitizeUser(user), withdrawal: wd, transaction: tx });
});

// ======================== ADMIN ROUTES ========================

app.get('/api/admin/audit-ledger', requireAdmin, (_req, res) => {
  const realUsers = store.users.filter((u) => u.id !== 'env-admin');
  const entries = realUsers.map((u) => {
    const ledgerPoints = recalculateLedgerBalance(store.transactions, u.id);
    const discrepancy = u.points - ledgerPoints;
    return {
      userId: u.id,
      userName: u.name,
      storedPoints: u.points,
      ledgerPoints,
      discrepancy,
      matched: discrepancy === 0,
    };
  });
  res.json({
    checkedAt: new Date().toISOString(),
    totalChecked: entries.length,
    allMatched: entries.every((e) => e.matched),
    entries,
  });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const realUsers = store.users.filter((u) => u.id !== 'env-admin');
  const totalPointsOutstanding = realUsers.reduce((sum, u) => sum + Math.max(0, u.points), 0);
  const pendingWithdrawals = store.withdrawals.filter((w) => w.status === 'pending');
  const approvedWithdrawals = store.withdrawals.filter((w) => w.status === 'approved');
  res.json({
    totalUsers: realUsers.length,
    totalPointsOutstanding,
    liabilityPkr: pointsToPkr(totalPointsOutstanding, store.settings.pointsPerPkr),
    rewardPoolPkr: store.settings.rewardPoolPkr,
    pendingWithdrawalsCount: pendingWithdrawals.length,
    pendingWithdrawalsPkr: pendingWithdrawals.reduce((sum, w) => sum + w.amountPkr, 0),
    approvedWithdrawalsPkr: approvedWithdrawals.reduce((sum, w) => sum + w.amountPkr, 0),
    activeTasksCount: store.tasks.filter((t) => t.active).length,
    recentActivity: store.activity.slice(0, 40),
  });
});

app.get('/api/admin/withdrawals', requireAdmin, (_req, res) => {
  res.json({ withdrawals: store.withdrawals });
});

app.post('/api/admin/withdrawals/:id/review', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.currentUser!;
  const id = String(req.params.id ?? '');
  const action = req.body?.action;
  const transactionRef = String(req.body?.transactionRef ?? '').trim();
  const adminNote = String(req.body?.adminNote ?? '').trim().slice(0, 240);

  const wd = store.withdrawals.find((w) => w.id === id);
  if (!wd) {
    res.status(404).json({ error: 'Withdrawal request not found.' });
    return;
  }
  if (wd.status !== 'pending') {
    res.status(409).json({ error: 'This withdrawal request has already been reviewed.' });
    return;
  }

  if (action === 'approve') {
    if (transactionRef.length < 4 || transactionRef.length > 80) {
      res.status(400).json({
        error: 'Enter the real Easypaisa or JazzCash Transaction ID (4–80 chars) before approving.',
      });
      return;
    }
    if (store.settings.rewardPoolPkr < wd.amountPkr) {
      res.status(400).json({
        error: `Reward pool only has Rs. ${store.settings.rewardPoolPkr}. Fund the pool before approving Rs. ${wd.amountPkr}.`,
      });
      return;
    }
    store.settings.rewardPoolPkr = Math.max(0, store.settings.rewardPoolPkr - wd.amountPkr);
    wd.status = 'approved';
    wd.transactionRef = transactionRef;
    wd.adminNote = adminNote;
    wd.reviewedAt = new Date().toISOString();
    wd.reviewedBy = admin.name;
    recordActivity(
      wd.userId,
      wd.userName,
      'Withdrawal Approved',
      `Rs. ${wd.amountPkr} approved by ${admin.name} (Ref: ${transactionRef})`
    );
  } else if (action === 'reject') {
    wd.status = 'rejected';
    wd.adminNote = adminNote || 'Rejected after review.';
    wd.reviewedAt = new Date().toISOString();
    wd.reviewedBy = admin.name;
    const owner = store.users.find((u) => u.id === wd.userId);
    if (owner) {
      owner.points += wd.pointsDeducted;
      addTransaction({
        userId: owner.id,
        type: 'withdrawal_refund',
        points: wd.pointsDeducted,
        descriptionEn: `Refund: Rs. ${wd.amountPkr} withdrawal rejected`,
        descriptionUr: `واپسی: Rs. ${wd.amountPkr} کی درخواست مسترد`,
        referenceId: wd.id,
      });
    }
    recordActivity(
      wd.userId,
      wd.userName,
      'Withdrawal Rejected',
      `Rs. ${wd.amountPkr} rejected; +${wd.pointsDeducted} pts refunded`
    );
  } else {
    res.status(400).json({ error: 'Invalid review action.' });
    return;
  }

  saveStore(store);
  res.json({ withdrawal: wd });
});

app.get('/api/admin/tasks', requireAdmin, (_req, res) => {
  res.json({ tasks: store.tasks });
});

const VALID_CATEGORIES: TaskCategory[] = ['daily', 'social', 'survey', 'video', 'referral'];

app.post('/api/admin/tasks', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.currentUser!;
  const titleEn = String(req.body?.titleEn ?? '').trim();
  const titleUr = String(req.body?.titleUr ?? '').trim() || titleEn;
  const descriptionEn = String(req.body?.descriptionEn ?? '').trim();
  const descriptionUr = String(req.body?.descriptionUr ?? '').trim() || descriptionEn;
  const category = VALID_CATEGORIES.includes(req.body?.category) ? (req.body.category as TaskCategory) : 'daily';
  const points = Math.floor(Number(req.body?.points));
  const repeatableDaily = Boolean(req.body?.repeatableDaily);
  const actionUrl = String(req.body?.actionUrl ?? '').trim();
  const active = req.body?.active !== false;

  if (titleEn.length < 3 || titleEn.length > 100) {
    res.status(400).json({ error: 'English title must be 3–100 characters.' });
    return;
  }
  if (descriptionEn.length < 5 || descriptionEn.length > 400) {
    res.status(400).json({ error: 'English description must be 5–400 characters.' });
    return;
  }
  if (!Number.isFinite(points) || points < 1 || points > 1000) {
    res.status(400).json({ error: 'Points must be between 1 and 1,000.' });
    return;
  }
  if (!validateSafeExternalUrl(actionUrl)) {
    res.status(400).json({ error: 'Action URL must start with https:// or http://.' });
    return;
  }

  const task: RewardTask = {
    id: `task-${crypto.randomUUID()}`,
    titleEn,
    titleUr,
    descriptionEn,
    descriptionUr,
    category,
    points,
    repeatableDaily,
    actionUrl,
    verificationHintEn: repeatableDaily ? 'Repeatable once per day.' : 'One-time completion per account.',
    verificationHintUr: repeatableDaily ? 'روزانہ ایک مرتبہ مکمل کیا جا سکتا ہے۔' : 'فی اکاؤنٹ ایک مرتبہ۔',
    active,
    createdAt: new Date().toISOString(),
  };
  store.tasks.unshift(task);
  recordActivity(admin.id, admin.name, 'Task Added', `${titleEn} (+${points} pts)`);
  saveStore(store);
  res.status(201).json({ task });
});

app.patch('/api/admin/tasks/:id', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.currentUser!;
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  if (req.body?.titleEn !== undefined) {
    const val = String(req.body.titleEn).trim();
    if (val.length < 3 || val.length > 100) {
      res.status(400).json({ error: 'English title must be 3–100 characters.' });
      return;
    }
    task.titleEn = val;
  }
  if (req.body?.titleUr !== undefined) {
    task.titleUr = String(req.body.titleUr).trim() || task.titleEn;
  }
  if (req.body?.descriptionEn !== undefined) {
    const val = String(req.body.descriptionEn).trim();
    if (val.length < 5 || val.length > 400) {
      res.status(400).json({ error: 'Description must be 5–400 characters.' });
      return;
    }
    task.descriptionEn = val;
  }
  if (req.body?.descriptionUr !== undefined) {
    task.descriptionUr = String(req.body.descriptionUr).trim() || task.descriptionEn;
  }
  if (req.body?.category !== undefined && VALID_CATEGORIES.includes(req.body.category)) {
    task.category = req.body.category;
  }
  if (req.body?.points !== undefined) {
    const pts = Math.floor(Number(req.body.points));
    if (!Number.isFinite(pts) || pts < 1 || pts > 1000) {
      res.status(400).json({ error: 'Points must be between 1 and 1,000.' });
      return;
    }
    task.points = pts;
  }
  if (req.body?.repeatableDaily !== undefined) {
    task.repeatableDaily = Boolean(req.body.repeatableDaily);
  }
  if (req.body?.actionUrl !== undefined) {
    const url = String(req.body.actionUrl).trim();
    if (!validateSafeExternalUrl(url)) {
      res.status(400).json({ error: 'Action URL must start with https:// or http://.' });
      return;
    }
    task.actionUrl = url;
  }
  if (req.body?.active !== undefined) {
    task.active = Boolean(req.body.active);
  }
  recordActivity(admin.id, admin.name, 'Task Updated', `${task.titleEn} (${task.active ? 'active' : 'hidden'})`);
  saveStore(store);
  res.json({ task });
});

app.delete('/api/admin/tasks/:id', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.currentUser!;
  const idx = store.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  const [removed] = store.tasks.splice(idx, 1);
  recordActivity(admin.id, admin.name, 'Task Deleted', removed.titleEn);
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const today = getUtcDateKey();
  const users: AdminUserSummary[] = store.users
    .filter((u) => u.id !== 'env-admin')
    .map((u) => ({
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
      lastActiveAt: u.lastActiveAt,
    }));
  res.json({ users });
});

app.post('/api/admin/users/:userId/points', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.currentUser!;
  const user = store.users.find((u) => u.id === req.params.userId && u.id !== 'env-admin');
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const delta = Math.floor(Number(req.body?.delta));
  const reason = String(req.body?.reason ?? '').trim().slice(0, 160);
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 50000) {
    res.status(400).json({ error: 'Enter a non-zero points adjustment between -50,000 and 50,000.' });
    return;
  }
  if (reason.length < 3) {
    res.status(400).json({ error: 'Please provide a brief reason for the adjustment.' });
    return;
  }
  if (user.points + delta < 0) {
    res.status(400).json({ error: 'Adjustment would make user balance negative.' });
    return;
  }

  user.points += delta;
  const tx = addTransaction({
    userId: user.id,
    type: 'admin_adjustment',
    points: delta,
    descriptionEn: `Admin adjustment: ${reason}`,
    descriptionUr: `ایڈمن ایڈجسٹمنٹ: ${reason}`,
  });
  recordActivity(admin.id, admin.name, 'Points Adjusted', `${user.name} (${delta > 0 ? '+' : ''}${delta} pts): ${reason}`);
  saveStore(store);

  const today = getUtcDateKey();
  const summary: AdminUserSummary = {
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
    lastActiveAt: user.lastActiveAt,
  };
  res.json({ user: summary, transaction: tx });
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json({ settings: store.settings });
});

app.patch('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.currentUser!;
  const next: AppSettings = { ...store.settings };

  if (req.body?.pointsPerPkr !== undefined) {
    const val = Math.floor(Number(req.body.pointsPerPkr));
    if (!Number.isFinite(val) || val < 1 || val > 1000) {
      res.status(400).json({ error: 'Points per Rs. 1 must be between 1 and 1,000.' });
      return;
    }
    next.pointsPerPkr = val;
  }
  if (req.body?.referralBonusPoints !== undefined) {
    const val = Math.floor(Number(req.body.referralBonusPoints));
    if (!Number.isFinite(val) || val < 0 || val > 2000) {
      res.status(400).json({ error: 'Referral bonus must be between 0 and 2,000 points.' });
      return;
    }
    next.referralBonusPoints = val;
  }
  if (req.body?.admobRewardPoints !== undefined) {
    const val = Math.floor(Number(req.body.admobRewardPoints));
    if (!Number.isFinite(val) || val < 1 || val > 500) {
      res.status(400).json({ error: 'AdMob reward must be between 1 and 500 points.' });
      return;
    }
    next.admobRewardPoints = val;
  }
  if (req.body?.admobDailyLimit !== undefined) {
    const val = Math.floor(Number(req.body.admobDailyLimit));
    if (!Number.isFinite(val) || val < 1 || val > 50) {
      res.status(400).json({ error: 'Daily ad limit must be between 1 and 50.' });
      return;
    }
    next.admobDailyLimit = val;
  }
  if (req.body?.dailyLoginRewards !== undefined) {
    const validated = validateDailyLoginRewardsArray(req.body.dailyLoginRewards);
    if (!validated) {
      res.status(400).json({ error: 'Daily login rewards must be 7 numbers between 1 and 500.' });
      return;
    }
    next.dailyLoginRewards = validated;
  }
  if (req.body?.admobMinWatchSeconds !== undefined) {
    const val = Math.floor(Number(req.body.admobMinWatchSeconds));
    if (!Number.isFinite(val) || val < 3 || val > 60) {
      res.status(400).json({ error: 'Ad countdown seconds must be between 3 and 60.' });
      return;
    }
    next.admobMinWatchSeconds = val;
  }
  if (req.body?.rewardPoolPkr !== undefined) {
    const val = Math.floor(Number(req.body.rewardPoolPkr));
    if (!Number.isFinite(val) || val < 0 || val > 10_000_000) {
      res.status(400).json({ error: 'Reward pool must be a non-negative PKR amount.' });
      return;
    }
    next.rewardPoolPkr = val;
  }
  if (req.body?.withdrawalsEnabled !== undefined) {
    next.withdrawalsEnabled = Boolean(req.body.withdrawalsEnabled);
  }
  if (req.body?.admobApproved !== undefined) {
    next.admobApproved = Boolean(req.body.admobApproved);
  }
  if (req.body?.admobLiveAppId !== undefined) {
    const val = String(req.body.admobLiveAppId).trim();
    if (val && !isValidAdmobAppId(val)) {
      res.status(400).json({ error: 'Live AdMob App ID must match ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX.' });
      return;
    }
    next.admobLiveAppId = val;
  }
  if (req.body?.admobLiveRewardedUnitId !== undefined) {
    const val = String(req.body.admobLiveRewardedUnitId).trim();
    if (val && !isValidAdmobUnitId(val)) {
      res.status(400).json({ error: 'Live Rewarded Ad Unit ID must match ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX.' });
      return;
    }
    next.admobLiveRewardedUnitId = val;
  }
  if (req.body?.admobMode !== undefined) {
    next.admobMode = req.body.admobMode === 'live' ? 'live' : 'test';
  }

  // Strictly enforce AdMob approval gate before allowing live ads
  if (next.admobMode === 'live') {
    const liveCheck = canEnableLiveAdmob(next);
    if (!liveCheck.allowed) {
      res.status(400).json({ error: liveCheck.reason || 'Live AdMob cannot be enabled yet.' });
      return;
    }
  }

  store.settings = next;
  recordActivity(admin.id, admin.name, 'Settings Updated', `Mode: ${next.admobMode}, Pool: Rs. ${next.rewardPoolPkr}`);
  saveStore(store);
  res.json({ settings: store.settings, config: buildPublicConfig() });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maheer Earning server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
