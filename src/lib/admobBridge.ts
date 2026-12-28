import type { AdMobBridgePayload } from '../types';
import { validateAdmobBridgePayload } from './rewardsRules';

interface NativeAndroidAdMobInterface {
  isAvailable: () => boolean;
  getMode?: () => 'test' | 'live';
  getAppId?: () => string;
  getActiveAdUnitId?: () => string;
  isAdReady?: () => boolean;
  preloadAd?: () => void;
  showRewardedAd: (nonce: string, userId: string) => void;
}

declare global {
  interface Window {
    MaheerAndroidAdMob?: NativeAndroidAdMobInterface;
    __maheerAdMobCallback?: (payload: unknown) => void;
  }
}

export function isAndroidAdMobAvailable(): boolean {
  try {
    return Boolean(
      typeof window !== 'undefined' &&
        window.MaheerAndroidAdMob &&
        typeof window.MaheerAndroidAdMob.showRewardedAd === 'function' &&
        window.MaheerAndroidAdMob.isAvailable()
    );
  } catch {
    return false;
  }
}

export function getAndroidAdMobMode(): 'test' | 'live' | null {
  if (!isAndroidAdMobAvailable()) return null;
  try {
    const mode = window.MaheerAndroidAdMob?.getMode?.();
    return mode === 'live' ? 'live' : 'test';
  } catch {
    return 'test';
  }
}

export function getAndroidAdMobAppId(): string | null {
  if (!isAndroidAdMobAvailable()) return null;
  try {
    const id = window.MaheerAndroidAdMob?.getAppId?.();
    return typeof id === 'string' && id.trim() ? id.trim() : null;
  } catch {
    return null;
  }
}

export function getAndroidAdMobUnitId(): string | null {
  if (!isAndroidAdMobAvailable()) return null;
  try {
    const id = window.MaheerAndroidAdMob?.getActiveAdUnitId?.();
    return typeof id === 'string' && id.trim() ? id.trim() : null;
  } catch {
    return null;
  }
}

export function preloadAndroidAd(): void {
  if (!isAndroidAdMobAvailable()) return;
  try {
    window.MaheerAndroidAdMob?.preloadAd?.();
  } catch {
    // ignore preload errors
  }
}

export interface NativeAdWatchHandlers {
  nonce: string;
  userId: string;
  onEarned: (payload: AdMobBridgePayload) => void;
  onDismissedIncomplete: () => void;
  onFailed: (message: string) => void;
}

/**
 * Triggers the native Android Google Mobile Ads SDK RewardedAd via WebView bridge.
 * Returns a cleanup function that unregisters the callback handler safely.
 */
export function showNativeRewardedAd(handlers: NativeAdWatchHandlers): () => void {
  if (!isAndroidAdMobAvailable() || !window.MaheerAndroidAdMob) {
    handlers.onFailed('Native Android Google Mobile Ads SDK bridge is not available in this browser.');
    return () => {};
  }

  let rewardTriggered = false;

  const listener = (raw: unknown) => {
    const parsed = validateAdmobBridgePayload(raw);
    if (!parsed || parsed.nonce !== handlers.nonce) return;

    if (parsed.status === 'earned') {
      rewardTriggered = true;
      handlers.onEarned(parsed);
      return;
    }

    if (parsed.status === 'dismissed_incomplete') {
      if (!rewardTriggered) {
        handlers.onDismissedIncomplete();
      }
      window.__maheerAdMobCallback = undefined;
      return;
    }

    if (parsed.status === 'dismissed_earned') {
      window.__maheerAdMobCallback = undefined;
      return;
    }

    if (parsed.status === 'failed') {
      handlers.onFailed(parsed.error || 'Rewarded ad failed to load. Please try again.');
      window.__maheerAdMobCallback = undefined;
    }
  };

  window.__maheerAdMobCallback = listener;
  try {
    window.MaheerAndroidAdMob.showRewardedAd(handlers.nonce, handlers.userId);
  } catch (err) {
    window.__maheerAdMobCallback = undefined;
    handlers.onFailed(err instanceof Error ? err.message : 'Unable to launch native rewarded ad.');
  }

  return () => {
    if (window.__maheerAdMobCallback === listener) {
      window.__maheerAdMobCallback = undefined;
    }
  };
}
