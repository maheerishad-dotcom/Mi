import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
  OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
  buildAndroidAdmobPropertiesText,
  calculateWithdrawalProgress,
  canEnableLiveAdmob,
  computeDailyClaimOutcome,
  escapeCsvCell,
  evaluateWithdrawalEligibility,
  getActiveAdmobIds,
  getTaskCompletionKey,
  isValidPakistaniMobile,
  isValidWithdrawalAmount,
  maskPhoneNumber,
  normalizePakistaniMobile,
  pkrToPoints,
  pointsToPkr,
  recalculateLedgerBalance,
  resolveAdmobEnvConfig,
  evaluateRewardCallbackGrant,
  validateAdmobBridgePayload,
  validateDailyLoginRewardsArray,
  validateSafeExternalUrl,
} from './rewardsRules';

test('points and PKR conversions round accurately', () => {
  assert.equal(pointsToPkr(1000, 10), 100);
  assert.equal(pointsToPkr(5000, 10), 500);
  assert.equal(pointsToPkr(10000, 10), 1000);
  assert.equal(pointsToPkr(-50, 10), 0);
  assert.equal(pkrToPoints(100, 10), 1000);
  assert.equal(pkrToPoints(500, 10), 5000);
  assert.equal(pkrToPoints(1000, 10), 10000);
});

test('withdrawal options strictly allow Rs. 100, 500, and 1000', () => {
  assert.equal(isValidWithdrawalAmount(100), true);
  assert.equal(isValidWithdrawalAmount(500), true);
  assert.equal(isValidWithdrawalAmount(1000), true);
  assert.equal(isValidWithdrawalAmount(50), false);
  assert.equal(isValidWithdrawalAmount(250), false);
  assert.equal(isValidWithdrawalAmount(1500), false);
});

test('Pakistani Easypaisa/JazzCash mobile normalization and validation', () => {
  assert.equal(isValidPakistaniMobile('03001234567'), true);
  assert.equal(isValidPakistaniMobile('03451234567'), true);
  assert.equal(normalizePakistaniMobile('+92 300-1234567'), '03001234567');
  assert.equal(normalizePakistaniMobile('923121234567'), '03121234567');
  assert.equal(isValidPakistaniMobile('02131234567'), false);
  assert.equal(isValidPakistaniMobile('030012345'), false);
  assert.equal(maskPhoneNumber('03001234567'), '0300****567');
});

test('AdMob live mode gate blocks unapproved or test publisher IDs', () => {
  assert.equal(
    canEnableLiveAdmob({
      admobApproved: false,
      admobLiveAppId: 'ca-app-pub-1234567890123456~1234567890',
      admobLiveRewardedUnitId: 'ca-app-pub-1234567890123456/0987654321',
    }).allowed,
    false
  );
  assert.equal(
    canEnableLiveAdmob({
      admobApproved: true,
      admobLiveAppId: OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
      admobLiveRewardedUnitId: OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
    }).allowed,
    false
  );
  assert.equal(
    canEnableLiveAdmob({
      admobApproved: true,
      admobLiveAppId: 'ca-app-pub-1234567890123456~1234567890',
      admobLiveRewardedUnitId: 'ca-app-pub-1234567890123456/0987654321',
    }).allowed,
    true
  );

  const fallbackIds = getActiveAdmobIds({
    pointsPerPkr: 10,
    dailyLoginRewards: [10],
    referralBonusPoints: 50,
    admobRewardPoints: 15,
    admobDailyLimit: 5,
    admobMinWatchSeconds: 5,
    admobMode: 'live',
    admobApproved: false,
    admobTestAppId: OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
    admobTestRewardedUnitId: OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
    admobLiveAppId: '',
    admobLiveRewardedUnitId: '',
    rewardPoolPkr: 0,
    withdrawalsEnabled: true,
  });
  assert.equal(fallbackIds.mode, 'test');
  assert.equal(fallbackIds.rewardedUnitId, OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID);
});

test('daily login streak increments consecutively, blocks duplicate claims, and resets after gap', () => {
  const rewards = [10, 15, 20, 25, 35, 50, 75];
  const day1 = computeDailyClaimOutcome({
    lastClaimDate: null,
    currentStreakDay: 0,
    todayKey: '2026-12-28',
    dailyRewards: rewards,
  });
  assert.deepEqual(day1, { canClaim: true, nextStreakDay: 1, rewardPoints: 10 });

  const sameDay = computeDailyClaimOutcome({
    lastClaimDate: '2026-12-28',
    currentStreakDay: 1,
    todayKey: '2026-12-28',
    dailyRewards: rewards,
  });
  assert.equal(sameDay.canClaim, false);

  const day2 = computeDailyClaimOutcome({
    lastClaimDate: '2026-12-27',
    currentStreakDay: 1,
    todayKey: '2026-12-28',
    dailyRewards: rewards,
  });
  assert.deepEqual(day2, { canClaim: true, nextStreakDay: 2, rewardPoints: 15 });

  const afterGap = computeDailyClaimOutcome({
    lastClaimDate: '2026-12-20',
    currentStreakDay: 5,
    todayKey: '2026-12-28',
    dailyRewards: rewards,
  });
  assert.deepEqual(afterGap, { canClaim: true, nextStreakDay: 1, rewardPoints: 10 });

  const wrap = computeDailyClaimOutcome({
    lastClaimDate: '2026-12-27',
    currentStreakDay: 7,
    todayKey: '2026-12-28',
    dailyRewards: rewards,
  });
  assert.deepEqual(wrap, { canClaim: true, nextStreakDay: 1, rewardPoints: 10 });
});

test('withdrawal eligibility validates points, phone, method, and paused state', () => {
  assert.equal(
    evaluateWithdrawalEligibility({
      userPoints: 500,
      amountPkr: 100,
      pointsPerPkr: 10,
      method: 'easypaisa',
      accountTitle: 'Ali Ahmed',
      accountNumber: '03001234567',
      withdrawalsEnabled: true,
    }).errorKey,
    'errorInsufficientPoints'
  );

  assert.equal(
    evaluateWithdrawalEligibility({
      userPoints: 2000,
      amountPkr: 100,
      pointsPerPkr: 10,
      method: 'jazzcash',
      accountTitle: 'Ali Ahmed',
      accountNumber: '0300123',
      withdrawalsEnabled: true,
    }).errorKey,
    'errorInvalidPhone'
  );

  const ok = evaluateWithdrawalEligibility({
    userPoints: 1200,
    amountPkr: 100,
    pointsPerPkr: 10,
    method: 'jazzcash',
    accountTitle: 'Ali Ahmed',
    accountNumber: '+923001234567',
    withdrawalsEnabled: true,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.requiredPoints, 1000);
  assert.equal(ok.normalizedNumber, '03001234567');
});

test('task completion keys and safe URL check behave strictly', () => {
  assert.equal(getTaskCompletionKey({ id: 't1', repeatableDaily: true }, '2026-12-28'), 't1::2026-12-28');
  assert.equal(getTaskCompletionKey({ id: 't1', repeatableDaily: false }, '2026-12-28'), 't1');
  assert.equal(validateSafeExternalUrl('https://example.com'), true);
  assert.equal(validateSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(validateSafeExternalUrl('data:text/html,hi'), false);
});

test('withdrawal progress and ledger balance reconciliation compute exact values', () => {
  assert.deepEqual(calculateWithdrawalProgress(250, 100, 10), {
    required: 1000,
    remaining: 750,
    percent: 25,
  });
  assert.deepEqual(calculateWithdrawalProgress(1500, 100, 10), {
    required: 1000,
    remaining: 0,
    percent: 100,
  });

  const ledger = [
    { userId: 'u1', points: 10 },
    { userId: 'u1', points: 15 },
    { userId: 'u2', points: 50 },
    { userId: 'u1', points: -5 },
  ];
  assert.equal(recalculateLedgerBalance(ledger, 'u1'), 20);
  assert.equal(recalculateLedgerBalance(ledger, 'u2'), 50);
  assert.equal(recalculateLedgerBalance(ledger, 'u3'), 0);
});

test('daily login rewards array validation and CSV formula escaping', () => {
  assert.deepEqual(validateDailyLoginRewardsArray([10, 15, 20, 25, 35, 50, 75]), [10, 15, 20, 25, 35, 50, 75]);
  assert.equal(validateDailyLoginRewardsArray([10, 15]), null);
  assert.equal(validateDailyLoginRewardsArray([0, 10, 10, 10, 10, 10, 10]), null);
  assert.equal(validateDailyLoginRewardsArray([10, 10, 10, 10, 10, 10, 999]), null);

  assert.equal(escapeCsvCell('Ayesha'), 'Ayesha');
  assert.equal(escapeCsvCell('=CMD|calc'), "'=CMD|calc");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
});

test('AdMob env placeholder resolver defaults to official Google test IDs safely', () => {
  const baseSettings = {
    pointsPerPkr: 10,
    dailyLoginRewards: [10, 15, 20, 25, 35, 50, 75],
    referralBonusPoints: 50,
    admobRewardPoints: 15,
    admobDailyLimit: 5,
    admobMinWatchSeconds: 5,
    admobMode: 'test' as const,
    admobApproved: false,
    admobTestAppId: OFFICIAL_GOOGLE_ADMOB_TEST_APP_ID,
    admobTestRewardedUnitId: OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID,
    admobLiveAppId: '',
    admobLiveRewardedUnitId: '',
    rewardPoolPkr: 0,
    withdrawalsEnabled: true,
  };

  // Empty placeholders -> strictly test mode
  const empty = resolveAdmobEnvConfig({}, baseSettings);
  assert.equal(empty.mode, 'test');
  assert.equal(empty.source, 'test');
  assert.equal(empty.envConfigured, false);
  assert.equal(empty.rewardedUnitId, OFFICIAL_GOOGLE_ADMOB_TEST_REWARDED_UNIT_ID);

  // Unapproved env IDs -> still locked to test mode
  const unapproved = resolveAdmobEnvConfig(
    {
      ADMOB_APP_ID: 'ca-app-pub-1234567890123456~1234567890',
      ADMOB_REWARDED_UNIT_ID: 'ca-app-pub-1234567890123456/0987654321',
      ADMOB_MODE: 'live',
      ADMOB_APPROVED: 'false',
    },
    baseSettings
  );
  assert.equal(unapproved.mode, 'test');
  assert.equal(unapproved.envConfigured, true);

  // Approved valid live env IDs -> live mode sourced from env
  const live = resolveAdmobEnvConfig(
    {
      ADMOB_APP_ID: 'ca-app-pub-1234567890123456~1234567890',
      ADMOB_REWARDED_UNIT_ID: 'ca-app-pub-1234567890123456/0987654321',
      ADMOB_MODE: 'live',
      ADMOB_APPROVED: 'true',
      ADMOB_SSV_CALLBACK_ENABLED: 'true',
    },
    baseSettings
  );
  assert.equal(live.mode, 'live');
  assert.equal(live.source, 'env');
  assert.equal(live.ssvEnabled, true);
  assert.equal(live.appId, 'ca-app-pub-1234567890123456~1234567890');
});

test('reward callback grant strictly enforces rewardCallbackConfirmed, ownership, and source rules', () => {
  assert.equal(
    evaluateRewardCallbackGrant({
      sessionUserId: 'u1',
      requestUserId: 'u2',
      rewardCallbackConfirmed: true,
      source: 'web_test',
      elapsedSec: 10,
      minWatchSeconds: 5,
      sessionMode: 'test',
    }).allowed,
    false
  );
  assert.equal(
    evaluateRewardCallbackGrant({
      sessionUserId: 'u1',
      requestUserId: 'u1',
      rewardCallbackConfirmed: false,
      source: 'android_sdk',
      elapsedSec: 10,
      minWatchSeconds: 5,
      sessionMode: 'test',
    }).allowed,
    false
  );
  assert.equal(
    evaluateRewardCallbackGrant({
      sessionUserId: 'u1',
      requestUserId: 'u1',
      rewardCallbackConfirmed: true,
      source: 'web_test',
      elapsedSec: 10,
      minWatchSeconds: 5,
      sessionMode: 'live',
    }).allowed,
    false
  );
  assert.equal(
    evaluateRewardCallbackGrant({
      sessionUserId: 'u1',
      requestUserId: 'u1',
      rewardCallbackConfirmed: true,
      source: 'web_test',
      elapsedSec: 2,
      minWatchSeconds: 5,
      sessionMode: 'test',
    }).allowed,
    false
  );
  assert.equal(
    evaluateRewardCallbackGrant({
      sessionUserId: 'u1',
      requestUserId: 'u1',
      rewardCallbackConfirmed: true,
      source: 'android_sdk',
      elapsedSec: 3,
      minWatchSeconds: 5,
      sessionMode: 'live',
    }).allowed,
    true
  );
});

test('validateAdmobBridgePayload accepts valid native callbacks and rejects malformed payloads', () => {
  assert.equal(validateAdmobBridgePayload(null), null);
  assert.equal(validateAdmobBridgePayload({ status: 'hacked', nonce: 'abc' }), null);
  assert.equal(validateAdmobBridgePayload({ status: 'earned', nonce: '' }), null);
  const valid = validateAdmobBridgePayload({
    status: 'earned',
    nonce: 'nonce-123',
    rewardAmount: 15,
    rewardType: 'points',
  });
  assert.deepEqual(valid, {
    status: 'earned',
    nonce: 'nonce-123',
    rewardAmount: 15,
    rewardType: 'points',
    error: undefined,
  });
});

test('buildAndroidAdmobPropertiesText locks test mode unless approved valid non-test IDs exist', () => {
  const unapproved = buildAndroidAdmobPropertiesText({
    admobMode: 'live',
    admobApproved: false,
    admobLiveAppId: 'ca-app-pub-1234567890123456~1234567890',
    admobLiveRewardedUnitId: 'ca-app-pub-1234567890123456/0987654321',
    appUrl: 'https://example.com',
  });
  assert.match(unapproved, /ADMOB_USE_TEST_ADS=true/);
  assert.match(unapproved, /ADMOB_APPROVED=false/);

  const approved = buildAndroidAdmobPropertiesText({
    admobMode: 'live',
    admobApproved: true,
    admobLiveAppId: 'ca-app-pub-1234567890123456~1234567890',
    admobLiveRewardedUnitId: 'ca-app-pub-1234567890123456/0987654321',
    appUrl: 'https://example.com',
  });
  assert.match(approved, /ADMOB_USE_TEST_ADS=false/);
  assert.match(approved, /ADMOB_APPROVED=true/);
  assert.match(approved, /MAHEER_APP_URL=https:\/\/example\.com/);

  const fallbackUrl = buildAndroidAdmobPropertiesText({
    admobMode: 'test',
    admobApproved: false,
    admobLiveAppId: '',
    admobLiveRewardedUnitId: '',
    appUrl: 'http://insecure.local',
  });
  assert.match(fallbackUrl, /ADMOB_USE_TEST_ADS=true/);
  assert.match(fallbackUrl, /ADMOB_APP_ID=YOUR_ADMOB_APP_ID_HERE/);
  assert.match(fallbackUrl, /MAHEER_APP_URL=https:\/\//);
});
