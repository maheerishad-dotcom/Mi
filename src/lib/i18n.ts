import type { Language } from '../types';

export interface Translations {
  appName: string;
  tagline: string;
  langEnglish: string;
  langUrdu: string;

  // Navigation
  navHome: string;
  navTasks: string;
  navReferrals: string;
  navWallet: string;
  navProfile: string;
  navAdmin: string;

  // Auth
  signIn: string;
  register: string;
  adminSetup: string;
  adminSignIn: string;
  email: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  phoneOptional: string;
  referralCodeOptional: string;
  preferredLanguage: string;
  createAccount: string;
  haveAccount: string;
  noAccount: string;
  welcomeBack: string;
  joinTitle: string;
  authSubtitle: string;
  firstRunAdminTitle: string;
  firstRunAdminDesc: string;
  claimAdminButton: string;
  adminPasscode: string;
  adminPasscodeDesc: string;
  unlockAdmin: string;
  honestNoticeTitle: string;
  honestNoticeBody: string;
  authHeroHeading: string;
  authHeroBody: string;
  featureDailyTitle: string;
  featureDailyDesc: string;
  featureAdmobTitle: string;
  featureAdmobDesc: string;
  featurePayoutTitle: string;
  featurePayoutDesc: string;

  // Home
  greeting: string;
  currentBalance: string;
  estimatedValue: string;
  pointsLabel: string;
  rateLabel: string;
  dailyLoginTitle: string;
  dailyLoginDesc: string;
  dayLabel: string;
  claimToday: string;
  claimedToday: string;
  streakCount: string;
  rewardedAdsTitle: string;
  rewardedAdsDesc: string;
  testModeLabel: string;
  liveModeLabel: string;
  adsTodayLabel: string;
  watchTestAd: string;
  watchLiveAd: string;
  dailyLimitReached: string;
  rewardPoolTitle: string;
  poolAvailable: string;
  poolEmptyWarning: string;
  featuredTasksTitle: string;
  viewAllTasks: string;
  recentActivityTitle: string;
  noActivityYet: string;

  // Tasks
  tasksTitle: string;
  tasksSubtitle: string;
  filterAll: string;
  filterDaily: string;
  filterSocial: string;
  filterSurvey: string;
  filterVideo: string;
  filterReferral: string;
  completeTask: string;
  taskCompleted: string;
  repeatableDaily: string;
  oneTimeTask: string;
  openTaskLink: string;
  confirmTaskHeading: string;
  confirmTaskNote: string;
  submitVerification: string;
  cancel: string;
  noTasksFound: string;

  // AdMob Modal
  admobModalTitleTest: string;
  admobModalTitleLive: string;
  admobDisclosureTest: string;
  admobDisclosureLive: string;
  admobUnitIdLabel: string;
  admobAppIdLabel: string;
  admobSecondsLeft: string;
  admobReadyToClaim: string;
  admobClaimReward: string;
  admobCloseEarlyWarning: string;
  admobLoading: string;
  admobVerifiedSuccess: string;

  // Referrals
  referralsTitle: string;
  referralsSubtitle: string;
  yourReferralCode: string;
  copyCode: string;
  copied: string;
  shareInvite: string;
  shareMessageTemplate: string;
  referralBonusPerFriend: string;
  totalInvited: string;
  totalEarnedReferrals: string;
  invitedFriendsList: string;
  noReferralsYet: string;
  howReferralsWork: string;
  referralStep1: string;
  referralStep2: string;
  referralStep3: string;

  // Wallet
  walletTitle: string;
  walletSubtitle: string;
  withdrawSectionTitle: string;
  selectAmount: string;
  requiredLabel: string;
  selectMethod: string;
  easypaisa: string;
  jazzcash: string;
  accountTitle: string;
  accountTitlePlaceholder: string;
  mobileNumber: string;
  mobileNumberPlaceholder: string;
  submitWithdrawal: string;
  withdrawalNote: string;
  withdrawalSubmitted: string;
  withdrawalsPausedBanner: string;
  pointsHistoryTitle: string;
  withdrawalRequestsTitle: string;
  noWithdrawalsYet: string;
  noTransactionsYet: string;
  statusPending: string;
  statusApproved: string;
  statusRejected: string;
  transactionRefLabel: string;
  adminNoteLabel: string;
  refundedNote: string;
  dateLabel: string;

  // Profile
  profileTitle: string;
  profileSubtitle: string;
  saveChanges: string;
  profileSaved: string;
  securitySection: string;
  currentPassword: string;
  newPassword: string;
  updatePassword: string;
  passwordUpdated: string;
  languageSettings: string;
  openAdminPanel: string;
  adminAccessNote: string;
  signOut: string;
  memberSince: string;

  // Admin
  adminTitle: string;
  adminSubtitle: string;
  adminTabOverview: string;
  adminTabWithdrawals: string;
  adminTabTasks: string;
  adminTabUsers: string;
  adminTabSettings: string;
  totalUsers: string;
  outstandingLiability: string;
  availablePool: string;
  pendingWithdrawals: string;
  paidWithdrawals: string;
  activeTasks: string;
  approveAction: string;
  rejectAction: string;
  approveModalTitle: string;
  rejectModalTitle: string;
  manualTidLabel: string;
  manualTidPlaceholder: string;
  adminNotePlaceholder: string;
  confirmApprove: string;
  confirmReject: string;
  rejectRefundHint: string;
  addTask: string;
  editTask: string;
  deleteTask: string;
  saveTask: string;
  taskTitleEn: string;
  taskTitleUr: string;
  taskDescEn: string;
  taskDescUr: string;
  taskCategory: string;
  taskPoints: string;
  taskActionUrl: string;
  taskRepeatable: string;
  taskActive: string;
  taskStatusActive: string;
  taskStatusHidden: string;
  adjustPoints: string;
  adjustPointsTitle: string;
  adjustmentDelta: string;
  adjustmentReason: string;
  applyAdjustment: string;
  userActivityLog: string;
  admobConfigTitle: string;
  admobModeLabel: string;
  admobApprovedLabel: string;
  admobApprovedWarning: string;
  admobLiveAppIdLabel: string;
  admobLiveUnitIdLabel: string;
  rewardPoolConfigTitle: string;
  rewardPoolInputLabel: string;
  rewardPoolHelper: string;
  pointsPerPkrLabel: string;
  admobRewardPointsLabel: string;
  admobDailyLimitLabel: string;
  referralBonusLabel: string;
  withdrawalsEnabledLabel: string;
  saveSettings: string;
  settingsSaved: string;
  androidIntegrationGuide: string;

  // Errors & Feedback
  errorGeneric: string;
  errorInvalidAmount: string;
  errorInvalidMethod: string;
  errorInvalidAccountTitle: string;
  errorInvalidPhone: string;
  errorInsufficientPoints: string;
  errorWithdrawalsPaused: string;
  errorEmailInvalid: string;
  errorPasswordShort: string;
  errorPasswordsMismatch: string;
  errorNameShort: string;
  backToApp: string;
  loading: string;
  searchUsers: string;

  // Improvements & full localization
  showPassword: string;
  hidePassword: string;
  adsLeftLabel: string;
  perAdLabel: string;
  tasksCompletedStat: string;
  nextWithdrawalGoal: string;
  morePointsNeeded: string;
  goalReachedReady: string;
  dailyResetNote: string;
  tasksProgressLabel: string;
  yourInviteLink: string;
  copyLink: string;
  shareWhatsApp: string;
  totalEarnedLabel: string;
  totalReservedLabel: string;
  filterEarned: string;
  filterWithdrawals: string;
  cancelRequest: string;
  confirmCancelRequest: string;
  requestCancelled: string;
  confirmWithdrawalTitle: string;
  confirmWithdrawalBody: string;
  confirmAndSubmit: string;
  colEntry: string;
  colUser: string;
  colMethodAccount: string;
  colAmount: string;
  colStatus: string;
  colAction: string;
  colRole: string;
  colPoints: string;
  colTasksAds: string;
  filterPending: string;
  filterApproved: string;
  filterRejected: string;
  exportCsv: string;
  auditLedger: string;
  auditMatchedAll: string;
  auditMismatchFound: string;
  dailyRewardsConfigTitle: string;
  pendingCountNote: string;
  admobNativeWaiting: string;
  admobNativeIncomplete: string;
  admobWebPreviewNotice: string;
  admobWhereToEnterTitle: string;
  admobWhereAndroidFile: string;
  admobWhereServerEnv: string;
  admobWhereAdminPanel: string;
  admobSsvEndpointLabel: string;
  admobStatusUsingTest: string;
  admobStatusEnvConfigured: string;
  admobSdkBadgeNative: string;
  admobRetryAd: string;
  admobLiveRequiresAndroid: string;
  admobFormatValid: string;
  admobFormatAppIdInvalid: string;
  admobFormatUnitIdInvalid: string;
  admobTestIdWarning: string;
  admobExportPropsTitle: string;
  admobCopyProps: string;
  admobDownloadProps: string;
  admobApkGuideTitle: string;
  admobApkStep1: string;
  admobApkStep2: string;
  admobApkStep3: string;
}

const en: Translations = {
  appName: 'Maheer Earning',
  tagline: 'Verified points & transparent rewards wallet',
  langEnglish: 'English',
  langUrdu: 'اردو',

  navHome: 'Home',
  navTasks: 'Tasks',
  navReferrals: 'Referrals',
  navWallet: 'Wallet',
  navProfile: 'Profile',
  navAdmin: 'Admin',

  signIn: 'Sign In',
  register: 'Register',
  adminSetup: 'Admin Setup',
  adminSignIn: 'Admin Access',
  email: 'Email address',
  password: 'Password',
  confirmPassword: 'Confirm password',
  fullName: 'Full name',
  phoneOptional: 'Mobile number (optional)',
  referralCodeOptional: 'Referral code (optional)',
  preferredLanguage: 'Preferred language',
  createAccount: 'Create Account',
  haveAccount: 'Already have an account?',
  noAccount: 'Need an account?',
  welcomeBack: 'Welcome back',
  joinTitle: 'Create your account',
  authSubtitle: 'Sign in securely to track daily check-ins, tasks, referrals, and withdrawal requests.',
  firstRunAdminTitle: 'First-Run Admin Setup',
  firstRunAdminDesc: 'No admin account has been configured yet. Claim the administrator account once with a strong password to lock setup.',
  claimAdminButton: 'Claim Admin Account',
  adminPasscode: 'Admin Passcode',
  adminPasscodeDesc: 'Enter the server-configured admin passcode to manage tasks, withdrawals, and AdMob settings.',
  unlockAdmin: 'Unlock Admin Panel',
  honestNoticeTitle: 'Transparent Rewards Policy',
  honestNoticeBody: 'All new accounts start at 0 points (Rs. 0). Google AdMob uses official test ads during development. Withdrawal requests remain pending until verified reward funds are available and an administrator records a real Easypaisa or JazzCash transfer reference.',
  authHeroHeading: 'Earn transparently. Track every point.',
  authHeroBody: 'A mobile-first Urdu and English rewards wallet built for Pakistan with daily login streaks, verified tasks, referrals, and manual payout review.',
  featureDailyTitle: 'Daily check-ins & tasks',
  featureDailyDesc: 'Earn real points with consecutive streaks and verified community actions.',
  featureAdmobTitle: 'Google AdMob test mode',
  featureAdmobDesc: 'Official test unit IDs active in development; live ads stay locked until approved.',
  featurePayoutTitle: 'Easypaisa & JazzCash',
  featurePayoutDesc: 'Request Rs. 100, Rs. 500, or Rs. 1,000 when points and real pool funds qualify.',

  greeting: 'Hello',
  currentBalance: 'Available Balance',
  estimatedValue: 'Equivalent Value',
  pointsLabel: 'pts',
  rateLabel: 'Conversion rate',
  dailyLoginTitle: 'Daily Login Streak',
  dailyLoginDesc: 'Check in every day to build your 7-day bonus streak.',
  dayLabel: 'Day',
  claimToday: 'Claim Reward',
  claimedToday: 'Claimed Today',
  streakCount: 'Day streak',
  rewardedAdsTitle: 'Rewarded Video Ads',
  rewardedAdsDesc: 'Watch a rewarded video to earn points after full server verification.',
  testModeLabel: 'AdMob Test Mode',
  liveModeLabel: 'AdMob Live Mode',
  adsTodayLabel: 'Today',
  watchTestAd: 'Watch Test Ad',
  watchLiveAd: 'Watch Rewarded Ad',
  dailyLimitReached: 'Daily Limit Reached',
  rewardPoolTitle: 'Reward Fund Pool',
  poolAvailable: 'Verified available funds',
  poolEmptyWarning: 'No verified funds are currently allocated. Withdrawal requests are queued for manual review once real funds are available.',
  featuredTasksTitle: 'Available Tasks',
  viewAllTasks: 'View all',
  recentActivityTitle: 'Recent Points History',
  noActivityYet: 'No point activity yet. Claim your daily reward or complete a task to get started.',

  tasksTitle: 'Earn Points',
  tasksSubtitle: 'Complete genuine tasks below. Points are credited after verification.',
  filterAll: 'All',
  filterDaily: 'Daily',
  filterSocial: 'Social',
  filterSurvey: 'Survey',
  filterVideo: 'Video',
  filterReferral: 'Referral',
  completeTask: 'Complete Task',
  taskCompleted: 'Completed',
  repeatableDaily: 'Resets daily',
  oneTimeTask: 'One-time',
  openTaskLink: 'Open task link',
  confirmTaskHeading: 'Confirm task completion',
  confirmTaskNote: 'Confirm that you have completed this task honestly. Points are logged in your account history.',
  submitVerification: 'Confirm & Claim Points',
  cancel: 'Cancel',
  noTasksFound: 'No tasks match this filter right now.',

  admobModalTitleTest: 'Google AdMob — Test Rewarded Ad',
  admobModalTitleLive: 'Google AdMob — Rewarded Ad',
  admobDisclosureTest: 'Development Mode: This is a Google AdMob test ad placeholder using official test unit IDs. No live advertiser revenue is generated until AdMob approval.',
  admobDisclosureLive: 'Complete the full viewing countdown so the server can verify and credit your reward.',
  admobUnitIdLabel: 'Ad Unit ID',
  admobAppIdLabel: 'App ID',
  admobSecondsLeft: 'seconds remaining',
  admobReadyToClaim: 'Viewing complete — ready to verify',
  admobClaimReward: 'Claim Points',
  admobCloseEarlyWarning: 'Closing now will forfeit this reward.',
  admobLoading: 'Verifying session with server...',
  admobVerifiedSuccess: 'Points verified and added to your wallet.',

  referralsTitle: 'Invite Friends',
  referralsSubtitle: 'Share your personal referral code. Earn bonus points when a friend registers with it.',
  yourReferralCode: 'Your referral code',
  copyCode: 'Copy Code',
  copied: 'Copied',
  shareInvite: 'Share Message',
  shareMessageTemplate: 'Join me on Maheer Earning! Use my referral code {code} when registering to start earning reward points.',
  referralBonusPerFriend: 'Bonus per verified sign-up',
  totalInvited: 'Friends joined',
  totalEarnedReferrals: 'Referral points earned',
  invitedFriendsList: 'Referred Friends',
  noReferralsYet: 'No friends have joined with your code yet. Share your code to start earning referral bonuses.',
  howReferralsWork: 'How referrals work',
  referralStep1: 'Share your unique code with friends on WhatsApp or SMS.',
  referralStep2: 'Your friend enters your code during account registration.',
  referralStep3: 'Once their account is created, bonus points are credited to your wallet history.',

  walletTitle: 'Wallet & Withdrawals',
  walletSubtitle: 'Review your real points ledger and submit payout requests via Easypaisa or JazzCash.',
  withdrawSectionTitle: 'Request Withdrawal',
  selectAmount: 'Select withdrawal amount',
  requiredLabel: 'Requires',
  selectMethod: 'Payment method',
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
  accountTitle: 'Account holder name',
  accountTitlePlaceholder: 'Name registered on Easypaisa / JazzCash',
  mobileNumber: 'Mobile account number',
  mobileNumberPlaceholder: '03001234567',
  submitWithdrawal: 'Submit Request',
  withdrawalNote: 'Points are reserved immediately and status starts as Pending. Payouts are processed manually only after real reward funds are verified.',
  withdrawalSubmitted: 'Withdrawal request submitted with Pending status.',
  withdrawalsPausedBanner: 'Withdrawals are currently paused by the administrator until verified reward funds are added.',
  pointsHistoryTitle: 'Points History',
  withdrawalRequestsTitle: 'Withdrawal Requests',
  noWithdrawalsYet: 'No withdrawal requests submitted yet.',
  noTransactionsYet: 'Your points history will appear here once you claim rewards.',
  statusPending: 'Pending',
  statusApproved: 'Approved',
  statusRejected: 'Rejected',
  transactionRefLabel: 'Transfer Ref',
  adminNoteLabel: 'Admin Note',
  refundedNote: 'Points refunded',
  dateLabel: 'Date',

  profileTitle: 'Profile & Settings',
  profileSubtitle: 'Manage your personal details, language preference, and account security.',
  saveChanges: 'Save Changes',
  profileSaved: 'Profile updated successfully.',
  securitySection: 'Change Password',
  currentPassword: 'Current password',
  newPassword: 'New password (min 8 chars)',
  updatePassword: 'Update Password',
  passwordUpdated: 'Password updated successfully.',
  languageSettings: 'App Language',
  openAdminPanel: 'Open Admin Dashboard',
  adminAccessNote: 'Manage tasks, review withdrawal requests, adjust points, and configure AdMob approval.',
  signOut: 'Sign Out',
  memberSince: 'Member since',

  adminTitle: 'Admin Dashboard',
  adminSubtitle: 'Monitor user activity, manage tasks, review Easypaisa/JazzCash payouts, and control AdMob rollout.',
  adminTabOverview: 'Overview',
  adminTabWithdrawals: 'Withdrawals',
  adminTabTasks: 'Tasks',
  adminTabUsers: 'Users & Activity',
  adminTabSettings: 'AdMob & Pool',
  totalUsers: 'Registered Users',
  outstandingLiability: 'Points Liability',
  availablePool: 'Reward Pool Funds',
  pendingWithdrawals: 'Pending Requests',
  paidWithdrawals: 'Approved Payouts',
  activeTasks: 'Active Tasks',
  approveAction: 'Approve',
  rejectAction: 'Reject',
  approveModalTitle: 'Approve Withdrawal',
  rejectModalTitle: 'Reject Withdrawal',
  manualTidLabel: 'Real Easypaisa / JazzCash Transaction ID',
  manualTidPlaceholder: 'Enter verified transfer ID (required)',
  adminNotePlaceholder: 'Optional note or rejection reason',
  confirmApprove: 'Confirm Approval',
  confirmReject: 'Reject & Refund Points',
  rejectRefundHint: 'Rejecting automatically refunds the reserved points back to the user.',
  addTask: 'Add Task',
  editTask: 'Edit Task',
  deleteTask: 'Delete',
  saveTask: 'Save Task',
  taskTitleEn: 'Title (English)',
  taskTitleUr: 'Title (Urdu)',
  taskDescEn: 'Description (English)',
  taskDescUr: 'Description (Urdu)',
  taskCategory: 'Category',
  taskPoints: 'Reward Points',
  taskActionUrl: 'Action URL (optional, https://)',
  taskRepeatable: 'Repeatable every day',
  taskActive: 'Task is visible to users',
  taskStatusActive: 'Active',
  taskStatusHidden: 'Hidden',
  adjustPoints: 'Adjust Points',
  adjustPointsTitle: 'Adjust User Points',
  adjustmentDelta: 'Points change (+ to add, - to deduct)',
  adjustmentReason: 'Reason (shown in user ledger)',
  applyAdjustment: 'Apply Adjustment',
  userActivityLog: 'Recent Platform Activity',
  admobConfigTitle: 'Google AdMob Configuration',
  admobModeLabel: 'Ad Serving Mode',
  admobApprovedLabel: 'Confirm Google AdMob production approval',
  admobApprovedWarning: 'Keep Test Mode active during development. Live ads cannot be turned on until you confirm approval and provide valid non-test AdMob IDs.',
  admobLiveAppIdLabel: 'Live AdMob App ID',
  admobLiveUnitIdLabel: 'Live Rewarded Ad Unit ID',
  rewardPoolConfigTitle: 'Reward Pool & Payout Controls',
  rewardPoolInputLabel: 'Verified available reward funds (PKR)',
  rewardPoolHelper: 'Do not enter estimated revenue. Update only when real funds are available for Easypaisa / JazzCash payouts.',
  pointsPerPkrLabel: 'Points per Rs. 1',
  admobRewardPointsLabel: 'Points per rewarded ad',
  admobDailyLimitLabel: 'Daily ad limit per user',
  referralBonusLabel: 'Referral bonus points',
  withdrawalsEnabledLabel: 'Allow new withdrawal requests',
  saveSettings: 'Save Configuration',
  settingsSaved: 'Configuration saved.',
  androidIntegrationGuide: 'Android AdMob Integration Reference',

  errorGeneric: 'Something went wrong. Please try again.',
  errorInvalidAmount: 'Please choose Rs. 100, Rs. 500, or Rs. 1,000.',
  errorInvalidMethod: 'Please select Easypaisa or JazzCash.',
  errorInvalidAccountTitle: 'Account holder name must be 3–80 characters.',
  errorInvalidPhone: 'Enter a valid Pakistani mobile number (03XXXXXXXXX).',
  errorInsufficientPoints: 'You do not have enough points for this withdrawal amount.',
  errorWithdrawalsPaused: 'Withdrawals are currently paused.',
  errorEmailInvalid: 'Please enter a valid email address.',
  errorPasswordShort: 'Password must be at least 8 characters.',
  errorPasswordsMismatch: 'Passwords do not match.',
  errorNameShort: 'Name must be at least 2 characters.',
  backToApp: 'Back to App',
  loading: 'Loading...',
  searchUsers: 'Search users by name or email',

  showPassword: 'Show password',
  hidePassword: 'Hide password',
  adsLeftLabel: 'left',
  perAdLabel: 'per ad',
  tasksCompletedStat: 'Tasks completed',
  nextWithdrawalGoal: 'Progress to Rs. 100 payout',
  morePointsNeeded: 'more pts needed',
  goalReachedReady: 'Eligible to request Rs. 100',
  dailyResetNote: 'Resets daily at 00:00 UTC (05:00 PKT)',
  tasksProgressLabel: 'tasks completed',
  yourInviteLink: 'Direct invite link',
  copyLink: 'Copy Link',
  shareWhatsApp: 'Share on WhatsApp',
  totalEarnedLabel: 'Total earned',
  totalReservedLabel: 'Withdrawn / reserved',
  filterEarned: 'Earned',
  filterWithdrawals: 'Withdrawals',
  cancelRequest: 'Cancel request',
  confirmCancelRequest: 'Cancel & refund points?',
  requestCancelled: 'Request cancelled and points refunded.',
  confirmWithdrawalTitle: 'Confirm withdrawal request',
  confirmWithdrawalBody: 'Points will be reserved immediately and reviewed manually once real funds are available.',
  confirmAndSubmit: 'Confirm Request',
  colEntry: 'Entry',
  colUser: 'User',
  colMethodAccount: 'Method / Account',
  colAmount: 'Amount',
  colStatus: 'Status',
  colAction: 'Action',
  colRole: 'Role',
  colPoints: 'Points',
  colTasksAds: 'Tasks / Ads',
  filterPending: 'Pending',
  filterApproved: 'Approved',
  filterRejected: 'Rejected',
  exportCsv: 'Export CSV',
  auditLedger: 'Verify Ledger Integrity',
  auditMatchedAll: 'All user balances match their transaction ledger exactly.',
  auditMismatchFound: 'Discrepancy detected — review affected accounts below.',
  dailyRewardsConfigTitle: '7-Day Daily Check-In Rewards (Points)',
  pendingCountNote: 'pending withdrawal requests',
  admobNativeWaiting: 'Opening Google Mobile Ads rewarded video. Complete the ad to trigger the reward callback.',
  admobNativeIncomplete: 'The ad was closed before completion. No points were granted.',
  admobWebPreviewNotice: 'Web preview uses Google’s official test countdown. Real Google Mobile Ads SDK rewarded videos run inside the Android app wrapper.',
  admobWhereToEnterTitle: 'Where to enter your real AdMob IDs',
  admobWhereAndroidFile: 'Android app: copy android/admob.properties.example to android/admob.properties and set ADMOB_APP_ID, ADMOB_REWARDED_AD_UNIT_ID, ADMOB_USE_TEST_ADS=false, and ADMOB_APPROVED=true.',
  admobWhereServerEnv: 'Server backend: set ADMOB_APP_ID, ADMOB_REWARDED_UNIT_ID, ADMOB_MODE=live, and ADMOB_APPROVED=true in .env or AI Studio Secrets.',
  admobWhereAdminPanel: 'Admin panel: enter both approved IDs below, check confirmation, switch to Live Mode, and save.',
  admobSsvEndpointLabel: 'Optional Google SSV Callback',
  admobStatusUsingTest: 'Currently serving Google official test IDs',
  admobStatusEnvConfigured: 'Valid server environment IDs detected',
  admobSdkBadgeNative: 'Official Google Mobile Ads SDK',
  admobRetryAd: 'Retry Ad',
  admobLiveRequiresAndroid: 'Live Google AdMob rewarded videos run inside the compiled Android APK using the official Google Mobile Ads SDK.',
  admobFormatValid: 'Valid format',
  admobFormatAppIdInvalid: 'Must match ca-app-pub-16digits~10digits (note the ~ tilde).',
  admobFormatUnitIdInvalid: 'Must match ca-app-pub-16digits/10digits (note the / slash).',
  admobTestIdWarning: 'This is Google’s test publisher ID — live mode requires your own approved publisher ID.',
  admobExportPropsTitle: 'Generated android/admob.properties',
  admobCopyProps: 'Copy File',
  admobDownloadProps: 'Download admob.properties',
  admobApkGuideTitle: 'How to Build the Android APK',
  admobApkStep1: 'Open the android/ folder in Android Studio and let Gradle sync (play-services-ads:23.6.0).',
  admobApkStep2: 'For testing, choose Build → Build APK(s) or run `gradle assembleDebug` (always uses official test ads).',
  admobApkStep3: 'After AdMob approval, save android/admob.properties with your real IDs and build a Signed Bundle / APK.',
};

const ur: Translations = {
  appName: 'ماہیر ارننگ',
  tagline: 'شفاف پوائنٹس اور محفوظ انعامات والا والٹ',
  langEnglish: 'English',
  langUrdu: 'اردو',

  navHome: 'ہوم',
  navTasks: 'ٹاسکس',
  navReferrals: 'ریفرل',
  navWallet: 'والٹ',
  navProfile: 'پروفائل',
  navAdmin: 'ایڈمن',

  signIn: 'سائن ان',
  register: 'اکاؤنٹ بنائیں',
  adminSetup: 'ایڈمن سیٹ اپ',
  adminSignIn: 'ایڈمن رسائی',
  email: 'ای میل ایڈریس',
  password: 'پاس ورڈ',
  confirmPassword: 'پاس ورڈ کی تصدیق کریں',
  fullName: 'پورا نام',
  phoneOptional: 'موبائل نمبر (اختیاری)',
  referralCodeOptional: 'ریفرل کوڈ (اختیاری)',
  preferredLanguage: 'پسندیدہ زبان',
  createAccount: 'اکاؤنٹ رجسٹر کریں',
  haveAccount: 'پہلے سے اکاؤنٹ موجود ہے؟',
  noAccount: 'نیا اکاؤنٹ بنانا ہے؟',
  welcomeBack: 'خوش آمدید',
  joinTitle: 'اپنا اکاؤنٹ بنائیں',
  authSubtitle: 'روزانہ انعامات، ٹاسکس، ریفرل اور رقم نکالنے کی درخواستوں کے لیے محفوظ طریقے سے سائن ان کریں۔',
  firstRunAdminTitle: 'پہلا ایڈمن سیٹ اپ',
  firstRunAdminDesc: 'ابھی کوئی ایڈمن اکاؤنٹ موجود نہیں ہے۔ مضبوط پاس ورڈ کے ساتھ ایک مرتبہ ایڈمن اکاؤنٹ سیٹ اپ کریں۔',
  claimAdminButton: 'ایڈمن اکاؤنٹ بنائیں',
  adminPasscode: 'ایڈمن پاس کوڈ',
  adminPasscodeDesc: 'ٹاسکس، ادائیگیوں اور ایڈموب سیٹنگز کے لیے سرور کا ایڈمن پاس کوڈ درج کریں۔',
  unlockAdmin: 'ایڈمن پینل کھولیں',
  honestNoticeTitle: 'شفاف انعامات کی پالیسی',
  honestNoticeBody: 'تمام نئے اکاؤنٹس 0 پوائنٹس (Rs. 0) سے شروع ہوتے ہیں۔ ڈیولپمنٹ کے دوران گوگل ایڈموب کے آفیشل ٹیسٹ اشتہارات استعمال کیے جا رہے ہیں۔ رقم نکلوانے کی درخواستیں تصدیق شدہ فنڈز کی دستیابی تک زیر التواء (Pending) رہتی ہیں۔',
  authHeroHeading: 'شفاف طریقے سے کمائیں۔ ہر پوائنٹ کا حساب رکھیں۔',
  authHeroBody: 'پاکستان کے لیے اردو اور انگریزی میں جدید انعامات والٹ — روزانہ چیک ان، ٹاسکس، ریفرلز اور ایزی پیسہ / جاز کیش درخواستوں کے ساتھ۔',
  featureDailyTitle: 'روزانہ چیک ان اور ٹاسکس',
  featureDailyDesc: 'مسلسل لاگ ان اور مصدقہ ٹاسکس کے ذریعے حقیقی پوائنٹس حاصل کریں۔',
  featureAdmobTitle: 'گوگل ایڈموب ٹیسٹ موڈ',
  featureAdmobDesc: 'تیاری کے مرحلے میں آفیشل ٹیسٹ یونٹ آئی ڈیز فعال ہیں؛ منظوری کے بغیر لائیو اشتہارات بند رہتے ہیں۔',
  featurePayoutTitle: 'ایزی پیسہ اور جاز کیش',
  featurePayoutDesc: 'مطلوبہ پوائنٹس اور فنڈز کی دستیابی پر 100، 500 یا 1,000 روپے کی درخواست جمع کریں۔',

  greeting: 'السلام علیکم',
  currentBalance: 'دستیاب بیلنس',
  estimatedValue: 'مساوی مالیت',
  pointsLabel: 'پوائنٹس',
  rateLabel: 'تبادلہ ریٹ',
  dailyLoginTitle: 'روزانہ لاگ ان انعام',
  dailyLoginDesc: 'ہر روز لاگ ان ہو کر اپنا 7 دن کا بونس سلسلہ مکمل کریں۔',
  dayLabel: 'دن',
  claimToday: 'انعام حاصل کریں',
  claimedToday: 'آج حاصل کر لیا گیا',
  streakCount: 'دن کا سلسلہ',
  rewardedAdsTitle: 'ویڈیو اشتہارات دیکھیں',
  rewardedAdsDesc: 'مکمل ویڈیو دیکھیں اور سرور کی تصدیق کے بعد پوائنٹس حاصل کریں۔',
  testModeLabel: 'ایڈموب ٹیسٹ موڈ',
  liveModeLabel: 'ایڈموب لائیو موڈ',
  adsTodayLabel: 'آج',
  watchTestAd: 'ٹیسٹ اشتہار دیکھیں',
  watchLiveAd: 'اشتہار دیکھیں',
  dailyLimitReached: 'آج کی حد مکمل',
  rewardPoolTitle: 'دستیاب ریوارڈ فنڈ پول',
  poolAvailable: 'تصدیق شدہ دستیاب فنڈز',
  poolEmptyWarning: 'فی الحال کوئی تصدیق شدہ فنڈ موجود نہیں ہے۔ رقم نکلوانے کی درخواستیں حقیقی فنڈز دستیاب ہونے پر ہی منظور کی جائیں گی۔',
  featuredTasksTitle: 'دستیاب ٹاسکس',
  viewAllTasks: 'سب دیکھیں',
  recentActivityTitle: 'حالیہ پوائنٹس ہسٹری',
  noActivityYet: 'ابھی کوئی سرگرمی نہیں ہے۔ شروع کرنے کے لیے روزانہ انعام حاصل کریں یا کوئی ٹاسک مکمل کریں۔',

  tasksTitle: 'پوائنٹس حاصل کریں',
  tasksSubtitle: 'نیچے دیے گئے ٹاسکس مکمل کریں۔ تصدیق کے بعد پوائنٹس شامل کر دیے جائیں گے۔',
  filterAll: 'تمام',
  filterDaily: 'روزانہ',
  filterSocial: 'سوشل',
  filterSurvey: 'سروے',
  filterVideo: 'ویڈیو',
  filterReferral: 'ریفرل',
  completeTask: 'ٹاسک مکمل کریں',
  taskCompleted: 'مکمل ہو گیا',
  repeatableDaily: 'روزانہ دستیاب',
  oneTimeTask: 'ایک مرتبہ',
  openTaskLink: 'ٹاسک لنک کھولیں',
  confirmTaskHeading: 'ٹاسک کی تکمیل کی تصدیق کریں',
  confirmTaskNote: 'تصدیق کریں کہ آپ نے یہ ٹاسک ایمانداری سے مکمل کیا ہے۔ پوائنٹس آپ کی ہسٹری میں درج ہوں گے۔',
  submitVerification: 'تصدیق کریں اور پوائنٹس لیں',
  cancel: 'منسوخ کریں',
  noTasksFound: 'اس کیٹیگری میں فی الحال کوئی ٹاسک موجود نہیں۔',

  admobModalTitleTest: 'گوگل ایڈموب — ٹیسٹ اشتہار',
  admobModalTitleLive: 'گوگل ایڈموب — انعامی اشتہار',
  admobDisclosureTest: 'ڈیولپمنٹ موڈ: یہ گوگل ایڈموب کے آفیشل ٹیسٹ یونٹ آئی ڈی پر مبنی ٹیسٹ اشتہار ہے۔ منظوری سے قبل کوئی حقیقی اشتہاری آمدنی نہیں بنتی۔',
  admobDisclosureLive: 'مکمل وقت تک اشتہار دیکھیں تاکہ سرور آپ کے انعام کی تصدیق کر سکے۔',
  admobUnitIdLabel: 'ایڈ یونٹ آئی ڈی',
  admobAppIdLabel: 'ایپ آئی ڈی',
  admobSecondsLeft: 'سیکنڈ باقی ہیں',
  admobReadyToClaim: 'دورانیہ مکمل — تصدیق کے لیے تیار',
  admobClaimReward: 'پوائنٹس حاصل کریں',
  admobCloseEarlyWarning: 'پہلے بند کرنے پر یہ انعام ضائع ہو جائے گا۔',
  admobLoading: 'سرور سے تصدیق ہو رہی ہے...',
  admobVerifiedSuccess: 'پوائنٹس تصدیق کے بعد والٹ میں شامل ہو گئے۔',

  referralsTitle: 'دوستوں کو مدعو کریں',
  referralsSubtitle: 'اپنا ذاتی ریفرل کوڈ شیئر کریں اور دوست کے شامل ہونے پر بونس پوائنٹس حاصل کریں۔',
  yourReferralCode: 'آپ کا ریفرل کوڈ',
  copyCode: 'کوڈ کاپی کریں',
  copied: 'کاپی ہو گیا',
  shareInvite: 'پیغام شیئر کریں',
  shareMessageTemplate: 'ماہیر ارننگ پر شامل ہوں! رجسٹریشن کے وقت میرا ریفرل کوڈ {code} درج کریں اور پوائنٹس کمانا شروع کریں۔',
  referralBonusPerFriend: 'ہر نئی رجسٹریشن پر بونس',
  totalInvited: 'مدعو کردہ دوست',
  totalEarnedReferrals: 'ریفرل سے حاصل پوائنٹس',
  invitedFriendsList: 'شامل ہونے والے دوست',
  noReferralsYet: 'ابھی کسی دوست نے آپ کے کوڈ سے اکاؤنٹ نہیں بنایا۔ شروع کرنے کے لیے کوڈ شیئر کریں۔',
  howReferralsWork: 'ریفرل سسٹم کیسے کام کرتا ہے',
  referralStep1: 'اپنا کوڈ واٹس ایپ یا ایس ایم ایس کے ذریعے دوستوں سے شیئر کریں۔',
  referralStep2: 'آپ کا دوست اکاؤنٹ بناتے وقت یہ کوڈ درج کرے۔',
  referralStep3: 'اکاؤنٹ بنتے ہی بونس پوائنٹس آپ کے والٹ میں درج ہو جاتے ہیں۔',

  walletTitle: 'والٹ اور رقم نکالنا',
  walletSubtitle: 'اپنی پوائنٹس ہسٹری دیکھیں اور ایزی پیسہ یا جاز کیش کی درخواست جمع کریں۔',
  withdrawSectionTitle: 'رقم نکالنے کی درخواست',
  selectAmount: 'رقم منتخب کریں',
  requiredLabel: 'مطلوب',
  selectMethod: 'ادائیگی کا طریقہ',
  easypaisa: 'ایزی پیسہ',
  jazzcash: 'جاز کیش',
  accountTitle: 'اکاؤنٹ ہولڈر کا نام',
  accountTitlePlaceholder: 'ایزی پیسہ / جاز کیش پر درج نام',
  mobileNumber: 'موبائل اکاؤنٹ نمبر',
  mobileNumberPlaceholder: '03001234567',
  submitWithdrawal: 'درخواست جمع کریں',
  withdrawalNote: 'پوائنٹس فوراً محفوظ کر لیے جاتے ہیں اور درخواست زیر التواء (Pending) رہتی ہے۔ ادائیگی حقیقی فنڈز کی تصدیق کے بعد دستی طور پر کی جاتی ہے۔',
  withdrawalSubmitted: 'آپ کی درخواست زیر التواء (Pending) کے طور پر جمع ہو گئی ہے۔',
  withdrawalsPausedBanner: 'تصدیق شدہ فنڈز شامل ہونے تک ایڈمن نے نئی درخواستیں عارضی طور پر معطل کر رکھی ہیں۔',
  pointsHistoryTitle: 'پوائنٹس کی تاریخ',
  withdrawalRequestsTitle: 'ادائیگی کی درخواستیں',
  noWithdrawalsYet: 'ابھی کوئی ادائیگی کی درخواست جمع نہیں کی گئی۔',
  noTransactionsYet: 'انعامات حاصل کرنے کے بعد آپ کی ہسٹری یہاں نظر آئے گی۔',
  statusPending: 'زیر التواء',
  statusApproved: 'منظور شدہ',
  statusRejected: 'مسترد شدہ',
  transactionRefLabel: 'ٹرانزیکشن ریفرنس',
  adminNoteLabel: 'ایڈمن نوٹ',
  refundedNote: 'پوائنٹس واپس کر دیے گئے',
  dateLabel: 'تاریخ',

  profileTitle: 'پروفائل اور سیٹنگز',
  profileSubtitle: 'ذاتی تفصیلات، زبان اور اکاؤنٹ سیکیورٹی منظم کریں۔',
  saveChanges: 'تبدیلیاں محفوظ کریں',
  profileSaved: 'پروفائل کامیابی سے اپ ڈیٹ ہو گئی۔',
  securitySection: 'پاس ورڈ تبدیل کریں',
  currentPassword: 'موجودہ پاس ورڈ',
  newPassword: 'نیا پاس ورڈ (کم از کم 8 حروف)',
  updatePassword: 'پاس ورڈ اپ ڈیٹ کریں',
  passwordUpdated: 'پاس ورڈ کامیابی سے تبدیل ہو گیا۔',
  languageSettings: 'ایپ کی زبان',
  openAdminPanel: 'ایڈمن ڈیش بورڈ کھولیں',
  adminAccessNote: 'ٹاسکس، ادائیگیاں، صارفین کے پوائنٹس اور ایڈموب سیٹنگز منظم کریں۔',
  signOut: 'سائن آؤٹ',
  memberSince: 'شامل ہونے کی تاریخ',

  adminTitle: 'ایڈمن ڈیش بورڈ',
  adminSubtitle: 'صارفین کی سرگرمی، ٹاسکس، ایزی پیسہ/جاز کیش درخواستوں اور ایڈموب منظوری کا انتظام کریں۔',
  adminTabOverview: 'جائزہ',
  adminTabWithdrawals: 'ادائیگیاں',
  adminTabTasks: 'ٹاسکس',
  adminTabUsers: 'صارفین اور سرگرمی',
  adminTabSettings: 'ایڈموب اور فنڈ پول',
  totalUsers: 'رجسٹرڈ صارفین',
  outstandingLiability: 'مجموعی پوائنٹس واجبات',
  availablePool: 'دستیاب فنڈ پول',
  pendingWithdrawals: 'زیر التواء درخواستیں',
  paidWithdrawals: 'منظور شدہ ادائیگیاں',
  activeTasks: 'فعال ٹاسکس',
  approveAction: 'منظور کریں',
  rejectAction: 'مسترد کریں',
  approveModalTitle: 'درخواست منظور کریں',
  rejectModalTitle: 'درخواست مسترد کریں',
  manualTidLabel: 'حقیقی ایزی پیسہ / جاز کیش ٹرانزیکشن آئی ڈی',
  manualTidPlaceholder: 'تصدیق شدہ ٹرانزیکشن آئی ڈی درج کریں',
  adminNotePlaceholder: 'اختیاری نوٹ یا وجہ',
  confirmApprove: 'منظوری کی تصدیق کریں',
  confirmReject: 'مسترد کریں اور پوائنٹس واپس کریں',
  rejectRefundHint: 'مسترد کرنے پر پوائنٹس خودکار طور پر صارف کے والٹ میں واپس ہو جائیں گے۔',
  addTask: 'ٹاسک شامل کریں',
  editTask: 'ٹاسک ترمیم کریں',
  deleteTask: 'حذف کریں',
  saveTask: 'ٹاسک محفوظ کریں',
  taskTitleEn: 'عنوان (انگریزی)',
  taskTitleUr: 'عنوان (اردو)',
  taskDescEn: 'تفصیل (انگریزی)',
  taskDescUr: 'تفصیل (اردو)',
  taskCategory: 'کیٹیگری',
  taskPoints: 'انعامی پوائنٹس',
  taskActionUrl: 'ٹاسک لنک (اختیاری، https://)',
  taskRepeatable: 'روزانہ دوبارہ دستیاب',
  taskActive: 'صارفین کے لیے فعال',
  taskStatusActive: 'فعال',
  taskStatusHidden: 'پوشیدہ',
  adjustPoints: 'پوائنٹس ایڈجسٹ کریں',
  adjustPointsTitle: 'صارف کے پوائنٹس تبدیل کریں',
  adjustmentDelta: 'تبدیلی (+ شامل کرنے یا - کٹوتی کے لیے)',
  adjustmentReason: 'وجہ (صارف کی ہسٹری میں ظاہر ہوگی)',
  applyAdjustment: 'تبدیلی لاگو کریں',
  userActivityLog: 'حالیہ پلیٹ فارم سرگرمی',
  admobConfigTitle: 'گوگل ایڈموب سیٹنگز',
  admobModeLabel: 'اشتہارات کا موڈ',
  admobApprovedLabel: 'گوگل ایڈموب پروڈکشن منظوری کی تصدیق کریں',
  admobApprovedWarning: 'ڈیولپمنٹ کے دوران ٹیسٹ موڈ فعال رکھیں۔ منظوری اور درست لائیو آئی ڈیز کے بغیر حقیقی اشتہارات فعال نہیں ہو سکتے۔',
  admobLiveAppIdLabel: 'لائیو ایڈموب ایپ آئی ڈی',
  admobLiveUnitIdLabel: 'لائیو ریوارڈڈ ایڈ یونٹ آئی ڈی',
  rewardPoolConfigTitle: 'ریوارڈ فنڈ پول اور ادائیگی کنٹرولز',
  rewardPoolInputLabel: 'تصدیق شدہ دستیاب فنڈز (روپے)',
  rewardPoolHelper: 'فرضی آمدنی درج نہ کریں۔ صرف حقیقی دستیاب فنڈز درج کریں۔',
  pointsPerPkrLabel: '1 روپے کے برابر پوائنٹس',
  admobRewardPointsLabel: 'ہر اشتہار پر پوائنٹس',
  admobDailyLimitLabel: 'روزانہ اشتہارات کی حد',
  referralBonusLabel: 'ریفرل بونس پوائنٹس',
  withdrawalsEnabledLabel: 'نئی درخواستوں کی اجازت دیں',
  saveSettings: 'سیٹنگز محفوظ کریں',
  settingsSaved: 'سیٹنگز محفوظ ہو گئیں۔',
  androidIntegrationGuide: 'اینڈرائیڈ ایڈموب رہنمائی',

  errorGeneric: 'کوئی مسئلہ پیش آیا۔ دوبارہ کوشش کریں۔',
  errorInvalidAmount: 'براہ کرم 100، 500 یا 1,000 روپے منتخب کریں۔',
  errorInvalidMethod: 'براہ کرم ایزی پیسہ یا جاز کیش منتخب کریں۔',
  errorInvalidAccountTitle: 'اکاؤنٹ ہولڈر کا نام 3 سے 80 حروف کا ہونا چاہیے۔',
  errorInvalidPhone: 'درست پاکستانی موبائل نمبر درج کریں (03XXXXXXXXX)۔',
  errorInsufficientPoints: 'اس رقم کے لیے آپ کے پاس کافی پوائنٹس موجود نہیں ہیں۔',
  errorWithdrawalsPaused: 'اس وقت ادائیگی کی درخواستیں معطل ہیں۔',
  errorEmailInvalid: 'درست ای میل ایڈریس درج کریں۔',
  errorPasswordShort: 'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔',
  errorPasswordsMismatch: 'دونوں پاس ورڈ ایک جیسے نہیں ہیں۔',
  errorNameShort: 'نام کم از کم 2 حروف کا ہونا چاہیے۔',
  backToApp: 'ایپ پر واپس جائیں',
  loading: 'لوڈ ہو رہا ہے...',
  searchUsers: 'نام یا ای میل سے صارف تلاش کریں',

  showPassword: 'پاس ورڈ دکھائیں',
  hidePassword: 'پاس ورڈ چھپائیں',
  adsLeftLabel: 'باقی',
  perAdLabel: 'فی اشتہار',
  tasksCompletedStat: 'مکمل ٹاسکس',
  nextWithdrawalGoal: 'Rs. 100 کی حد تک پیش رفت',
  morePointsNeeded: 'مزید پوائنٹس درکار',
  goalReachedReady: 'Rs. 100 کی درخواست کے لیے اہل',
  dailyResetNote: 'روزانہ رات 00:00 UTC (صبح 05:00 PKT) پر ری سیٹ',
  tasksProgressLabel: 'ٹاسکس مکمل',
  yourInviteLink: 'براہِ راست دعوتی لنک',
  copyLink: 'لنک کاپی کریں',
  shareWhatsApp: 'واٹس ایپ پر شیئر کریں',
  totalEarnedLabel: 'کل کمائے گئے',
  totalReservedLabel: 'نکالے / محفوظ شدہ',
  filterEarned: 'کمائی',
  filterWithdrawals: 'ادائیگیاں',
  cancelRequest: 'درخواست منسوخ کریں',
  confirmCancelRequest: 'منسوخ کر کے پوائنٹس واپس لیں؟',
  requestCancelled: 'درخواست منسوخ ہو گئی اور پوائنٹس واپس مل گئے۔',
  confirmWithdrawalTitle: 'درخواست کی تصدیق کریں',
  confirmWithdrawalBody: 'پوائنٹس فوراً محفوظ کر لیے جائیں گے اور حقیقی فنڈز دستیاب ہونے پر دستی طور پر جائزہ لیا جائے گا۔',
  confirmAndSubmit: 'درخواست جمع کریں',
  colEntry: 'تفصیل',
  colUser: 'صارف',
  colMethodAccount: 'طریقہ / اکاؤنٹ',
  colAmount: 'رقم',
  colStatus: 'حالت',
  colAction: 'عمل',
  colRole: 'کردار',
  colPoints: 'پوائنٹس',
  colTasksAds: 'ٹاسکس / اشتہارات',
  filterPending: 'زیر التواء',
  filterApproved: 'منظور شدہ',
  filterRejected: 'مسترد شدہ',
  exportCsv: 'CSV ڈاؤن لوڈ',
  auditLedger: 'لیجر کا آڈٹ کریں',
  auditMatchedAll: 'تمام صارفین کا بیلنس ان کی ہسٹری سے بالکل مطابق ہے۔',
  auditMismatchFound: 'فرق پایا گیا — نیچے متاثرہ اکاؤنٹس دیکھیں۔',
  dailyRewardsConfigTitle: '7 دن کے روزانہ لاگ ان انعامات (پوائنٹس)',
  pendingCountNote: 'زیر التواء درخواستیں',
  admobNativeWaiting: 'گوگل ایڈموب انعامی ویڈیو کھل رہی ہے۔ انعام کے لیے ویڈیو مکمل دیکھیں۔',
  admobNativeIncomplete: 'اشتہار مکمل ہونے سے پہلے بند کر دیا گیا۔ کوئی پوائنٹ نہیں دیا گیا۔',
  admobWebPreviewNotice: 'ویب پری ویو میں گوگل کا آفیشل ٹیسٹ کاؤنٹ ڈاؤن استعمال ہو رہا ہے۔ حقیقی ایڈموب اشتہارات اینڈرائیڈ ایپ میں Google Mobile Ads SDK سے چلتے ہیں۔',
  admobWhereToEnterTitle: 'اپنے حقیقی ایڈموب آئی ڈیز کہاں درج کریں',
  admobWhereAndroidFile: 'اینڈرائیڈ ایپ: android/admob.properties.example کو android/admob.properties بنائیں اور اپنے حقیقی ADMOB_APP_ID اور ADMOB_REWARDED_AD_UNIT_ID درج کریں۔',
  admobWhereServerEnv: 'سرور بیک اینڈ: .env یا AI Studio Secrets میں ADMOB_APP_ID، ADMOB_REWARDED_UNIT_ID، ADMOB_MODE=live اور ADMOB_APPROVED=true درج کریں۔',
  admobWhereAdminPanel: 'ایڈمن پینل: نیچے دونوں منظور شدہ آئی ڈیز درج کریں، منظوری کی تصدیق کریں، لائیو موڈ منتخب کریں اور محفوظ کریں۔',
  admobSsvEndpointLabel: 'اختیاری گوگل SSV کال بیک',
  admobStatusUsingTest: 'فی الحال گوگل کے آفیشل ٹیسٹ آئی ڈیز فعال ہیں',
  admobStatusEnvConfigured: 'سرور ماحول میں درست آئی ڈیز موجود ہیں',
  admobSdkBadgeNative: 'آفیشل Google Mobile Ads SDK',
  admobRetryAd: 'دوبارہ کوشش کریں',
  admobLiveRequiresAndroid: 'لائیو گوگل ایڈموب انعامی اشتہارات صرف کمپائل شدہ اینڈرائیڈ APK میں آفیشل SDK کے ذریعے چلتے ہیں۔',
  admobFormatValid: 'درست فارمیٹ',
  admobFormatAppIdInvalid: 'فارمیٹ ca-app-pub-16digits~10digits ہونا چاہیے (~ کے ساتھ)۔',
  admobFormatUnitIdInvalid: 'فارمیٹ ca-app-pub-16digits/10digits ہونا چاہیے (/ کے ساتھ)۔',
  admobTestIdWarning: 'یہ گوگل کا ٹیسٹ پبلشر آئی ڈی ہے — لائیو موڈ کے لیے اپنا منظور شدہ آئی ڈی درج کریں۔',
  admobExportPropsTitle: 'تیار شدہ android/admob.properties فائل',
  admobCopyProps: 'کاپی کریں',
  admobDownloadProps: 'فائل ڈاؤن لوڈ کریں',
  admobApkGuideTitle: 'اینڈرائیڈ APK بنانے کا طریقہ',
  admobApkStep1: 'Android Studio میں android/ فولڈر کھولیں اور Gradle سنک مکمل ہونے دیں۔',
  admobApkStep2: 'ٹیسٹنگ کے لیے Build → Build APK(s) منتخب کریں یا `gradle assembleDebug` چلائیں (ٹیسٹ اشتہارات خودکار طور پر فعال رہتے ہیں)۔',
  admobApkStep3: 'گوگل ایڈموب کی منظوری کے بعد android/admob.properties میں اپنے حقیقی آئی ڈیز درج کر کے Signed APK بنائیں۔',
};

export const translations: Record<Language, Translations> = { en, ur };

export function getDirection(lang: Language): 'ltr' | 'rtl' {
  return lang === 'ur' ? 'rtl' : 'ltr';
}
