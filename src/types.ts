export type Language = 'en' | 'ur';
export type UserRole = 'user' | 'admin';
export type PaymentMethod = 'easypaisa' | 'jazzcash';
export type WithdrawalStatus = 'pending' | 'approved' | 'rejected';
export type TaskCategory = 'daily' | 'social' | 'survey' | 'video' | 'referral';

export type TransactionType =
  | 'daily_login'
  | 'task_reward'
  | 'admob_test_reward'
  | 'admob_live_reward'
  | 'referral_bonus'
  | 'admin_adjustment'
  | 'withdrawal_request'
  | 'withdrawal_refund';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  language: Language;
  referralCode: string;
  referredBy: string | null;
  points: number;
  streakDay: number; // 0..7
  lastDailyClaimDate: string | null; // YYYY-MM-DD (UTC)
  adsWatchedToday: number;
  adsWatchedDate: string | null; // YYYY-MM-DD (UTC)
  completedTaskIds: string[];
  createdAt: string;
  lastActiveAt: string;
}

export interface RewardTask {
  id: string;
  titleEn: string;
  titleUr: string;
  descriptionEn: string;
  descriptionUr: string;
  category: TaskCategory;
  points: number;
  repeatableDaily: boolean;
  actionUrl: string;
  verificationHintEn: string;
  verificationHintUr: string;
  active: boolean;
  createdAt: string;
}

export interface PointTransaction {
  id: string;
  userId: string;
  type: TransactionType;
  points: number; // positive credit or negative debit
  descriptionEn: string;
  descriptionUr: string;
  referenceId?: string;
  createdAt: string;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  method: PaymentMethod;
  accountTitle: string;
  accountNumber: string;
  amountPkr: number; // 100 | 500 | 1000
  pointsDeducted: number;
  status: WithdrawalStatus;
  transactionRef: string; // Entered manually by admin on approval
  adminNote: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface ReferralRecord {
  id: string;
  referredUserName: string;
  joinedAt: string;
  bonusPoints: number;
  status: 'credited';
}

export interface ActivityEvent {
  id: string;
  userId: string;
  userName: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface AppSettings {
  pointsPerPkr: number; // e.g. 10 pts = Rs. 1
  dailyLoginRewards: number[]; // length 7
  referralBonusPoints: number;
  admobRewardPoints: number;
  admobDailyLimit: number;
  admobMinWatchSeconds: number;
  admobMode: 'test' | 'live';
  admobApproved: boolean;
  admobTestAppId: string;
  admobTestRewardedUnitId: string;
  admobLiveAppId: string;
  admobLiveRewardedUnitId: string;
  rewardPoolPkr: number; // Transparent real available reward pool balance
  withdrawalsEnabled: boolean;
}

export interface PublicAppConfig {
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  pointsPerPkr: number;
  withdrawalOptionsPkr: number[];
  dailyLoginRewards: number[];
  referralBonusPoints: number;
  admobRewardPoints: number;
  admobDailyLimit: number;
  admobMinWatchSeconds: number;
  admobMode: 'test' | 'live';
  admobApproved: boolean;
  admobEnvConfigured: boolean;
  admobSsvEnabled: boolean;
  admobConfigSource: 'env' | 'admin' | 'test';
  activeAdmobAppId: string;
  activeAdmobRewardedUnitId: string;
  rewardPoolPkr: number;
  withdrawalsEnabled: boolean;
}

export type AdRewardSource = 'android_sdk' | 'web_test';

export type AdMobBridgeStatus =
  | 'earned'
  | 'dismissed_earned'
  | 'dismissed_incomplete'
  | 'failed';

export interface AdMobBridgePayload {
  status: AdMobBridgeStatus;
  nonce: string;
  rewardAmount: number;
  rewardType: string;
  error?: string;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  language: Language;
  points: number;
  streakDay: number;
  referralCode: string;
  completedTasksCount: number;
  adsWatchedToday: number;
  createdAt: string;
  lastActiveAt: string;
}

export interface AdminOverview {
  totalUsers: number;
  totalPointsOutstanding: number;
  liabilityPkr: number;
  rewardPoolPkr: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsPkr: number;
  approvedWithdrawalsPkr: number;
  activeTasksCount: number;
  recentActivity: ActivityEvent[];
}

export interface LedgerAuditEntry {
  userId: string;
  userName: string;
  storedPoints: number;
  ledgerPoints: number;
  discrepancy: number;
  matched: boolean;
}

export interface LedgerAuditResult {
  checkedAt: string;
  totalChecked: number;
  allMatched: boolean;
  entries: LedgerAuditEntry[];
}

