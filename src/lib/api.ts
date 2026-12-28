import type {
  AdminOverview,
  AdminUserSummary,
  AppSettings,
  Language,
  LedgerAuditResult,
  PaymentMethod,
  PointTransaction,
  PublicAppConfig,
  ReferralRecord,
  RewardTask,
  TaskCategory,
  UserProfile,
  WithdrawalRequest,
} from '../types';

// Keep auth token strictly in JS/React memory (never localStorage or sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(path, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || 'Request failed', res.status);
  }
  return data as T;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  config: PublicAppConfig;
}

export const api = {
  getConfig: () => request<PublicAppConfig>('/api/config'),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    referralCode?: string;
    language: Language;
  }) => request<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  setupAdmin: (payload: { name: string; email: string; password: string; language: Language }) =>
    request<AuthResponse>('/api/auth/setup-admin', { method: 'POST', body: JSON.stringify(payload) }),

  adminPasscodeLogin: (payload: { passcode: string }) =>
    request<AuthResponse>('/api/auth/admin-passcode', { method: 'POST', body: JSON.stringify(payload) }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () =>
    request<{
      user: UserProfile;
      config: PublicAppConfig;
      tasks: RewardTask[];
      transactions: PointTransaction[];
      withdrawals: WithdrawalRequest[];
      referrals: ReferralRecord[];
    }>('/api/me'),

  updateProfile: (payload: { name: string; phone: string; language: Language }) =>
    request<{ user: UserProfile }>('/api/profile', { method: 'PATCH', body: JSON.stringify(payload) }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/profile/password', { method: 'POST', body: JSON.stringify(payload) }),

  claimDailyReward: () =>
    request<{ user: UserProfile; rewardPoints: number; transaction: PointTransaction }>('/api/rewards/daily', {
      method: 'POST',
    }),

  completeTask: (taskId: string) =>
    request<{ user: UserProfile; rewardPoints: number; transaction: PointTransaction }>(
      `/api/tasks/${encodeURIComponent(taskId)}/complete`,
      { method: 'POST' }
    ),

  startAdSession: () =>
    request<{
      nonce: string;
      mode: 'test' | 'live';
      appId: string;
      rewardedUnitId: string;
      minWatchSeconds: number;
      rewardPoints: number;
      adsWatchedToday: number;
      dailyLimit: number;
    }>('/api/ads/start', { method: 'POST' }),

  completeAdSession: (
    nonce: string,
    payload: { rewardCallbackConfirmed: boolean; source: 'android_sdk' | 'web_test'; rewardAmount?: number; rewardType?: string }
  ) =>
    request<{ user: UserProfile; rewardPoints: number; transaction: PointTransaction }>('/api/ads/complete', {
      method: 'POST',
      body: JSON.stringify({ nonce, ...payload }),
    }),

  submitWithdrawal: (payload: {
    amountPkr: number;
    method: PaymentMethod;
    accountTitle: string;
    accountNumber: string;
  }) =>
    request<{ user: UserProfile; withdrawal: WithdrawalRequest; transaction: PointTransaction }>(
      '/api/withdrawals',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  cancelWithdrawal: (id: string) =>
    request<{ user: UserProfile; withdrawal: WithdrawalRequest; transaction: PointTransaction }>(
      `/api/withdrawals/${encodeURIComponent(id)}/cancel`,
      { method: 'POST' }
    ),

  // Admin endpoints
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),
  adminAuditLedger: () => request<LedgerAuditResult>('/api/admin/audit-ledger'),
  adminWithdrawals: () => request<{ withdrawals: WithdrawalRequest[] }>('/api/admin/withdrawals'),
  adminReviewWithdrawal: (
    id: string,
    payload: { action: 'approve' | 'reject'; transactionRef?: string; adminNote?: string }
  ) =>
    request<{ withdrawal: WithdrawalRequest }>(`/api/admin/withdrawals/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminTasks: () => request<{ tasks: RewardTask[] }>('/api/admin/tasks'),
  adminCreateTask: (payload: {
    titleEn: string;
    titleUr: string;
    descriptionEn: string;
    descriptionUr: string;
    category: TaskCategory;
    points: number;
    repeatableDaily: boolean;
    actionUrl: string;
    active: boolean;
  }) => request<{ task: RewardTask }>('/api/admin/tasks', { method: 'POST', body: JSON.stringify(payload) }),

  adminUpdateTask: (
    id: string,
    payload: Partial<{
      titleEn: string;
      titleUr: string;
      descriptionEn: string;
      descriptionUr: string;
      category: TaskCategory;
      points: number;
      repeatableDaily: boolean;
      actionUrl: string;
      active: boolean;
    }>
  ) =>
    request<{ task: RewardTask }>(`/api/admin/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminDeleteTask: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  adminUsers: () => request<{ users: AdminUserSummary[] }>('/api/admin/users'),
  adminAdjustPoints: (userId: string, payload: { delta: number; reason: string }) =>
    request<{ user: AdminUserSummary; transaction: PointTransaction }>(
      `/api/admin/users/${encodeURIComponent(userId)}/points`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  adminGetSettings: () => request<{ settings: AppSettings }>('/api/admin/settings'),
  adminUpdateSettings: (payload: Partial<AppSettings>) =>
    request<{ settings: AppSettings; config: PublicAppConfig }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
