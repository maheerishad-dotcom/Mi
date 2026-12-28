package com.maheer.earning.ads

import android.app.Activity
import android.content.Context
import android.util.Log
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.OnUserEarnedRewardListener
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import com.google.android.gms.ads.rewarded.ServerSideVerificationOptions
import com.maheer.earning.BuildConfig

/**
 * Official Google Mobile Ads SDK wrapper for Maheer Earning.
 *
 * Security & policy guarantees:
 * - Always uses Google's official test rewarded ad unit ID in debug builds
 *   and in release builds until `android/admob.properties` confirms approval
 *   with valid non-test IDs.
 * - Grants reward ONLY inside Google's `OnUserEarnedRewardListener` callback.
 * - Attaches the server-issued `nonce` and `userId` via `ServerSideVerificationOptions`
 *   so optional AdMob Server-Side Verification (SSV) can authenticate rewards on the backend.
 */
class MaheerAdMobManager(private val appContext: Context) {

    interface RewardCallback {
        fun onRewardEarned(nonce: String, rewardAmount: Int, rewardType: String)
        fun onAdDismissed(nonce: String, rewardEarned: Boolean)
        fun onAdFailed(nonce: String, errorMessage: String)
    }

    companion object {
        private const val TAG = "MaheerAdMob"
        const val TEST_APP_ID = "ca-app-pub-3940256099942544~3347511713"
        const val TEST_REWARDED_UNIT_ID = "ca-app-pub-3940256099942544/5224354917"
        const val LIVE_APP_ID = "ca-app-pub-3824433600985393~3198327483"
        const val LIVE_REWARDED_UNIT_ID = "ca-app-pub-3824433600985393/7731158389"
    }

    private var rewardedAd: RewardedAd? = null
    private var isLoading = false

    fun initialize(onReady: (() -> Unit)? = null) {
        MobileAds.initialize(appContext) {
            Log.d(
                TAG,
                "Google Mobile Ads SDK initialized (mode=${if (isTestMode()) "TEST" else "LIVE"}, appId=${activeAppId()}, unitId=${activeAdUnitId()})"
            )
            preloadRewardedAd()
            onReady?.invoke()
        }
    }

    fun isTestMode(): Boolean = BuildConfig.ADMOB_IS_TEST_MODE

    fun isAdLoaded(): Boolean = rewardedAd != null

    fun activeAppId(): String {
        return if (BuildConfig.ADMOB_IS_TEST_MODE) {
            TEST_APP_ID
        } else {
            BuildConfig.ADMOB_APP_ID.ifBlank { LIVE_APP_ID }
        }
    }

    fun activeAdUnitId(): String {
        return if (BuildConfig.ADMOB_IS_TEST_MODE) {
            TEST_REWARDED_UNIT_ID
        } else {
            BuildConfig.ADMOB_REWARDED_AD_UNIT_ID.ifBlank { LIVE_REWARDED_UNIT_ID }
        }
    }

    fun preloadRewardedAd(onLoaded: (() -> Unit)? = null, onFailed: ((String) -> Unit)? = null) {
        if (isLoading || rewardedAd != null) {
            if (rewardedAd != null) onLoaded?.invoke()
            return
        }
        isLoading = true
        val adRequest = AdRequest.Builder().build()

        RewardedAd.load(
            appContext,
            activeAdUnitId(),
            adRequest,
            object : RewardedAdLoadCallback() {
                override fun onAdLoaded(ad: RewardedAd) {
                    isLoading = false
                    rewardedAd = ad
                    Log.d(TAG, "Rewarded ad loaded (${if (isTestMode()) "TEST" else "LIVE"})")
                    onLoaded?.invoke()
                }

                override fun onAdFailedToLoad(loadAdError: LoadAdError) {
                    isLoading = false
                    rewardedAd = null
                    Log.w(TAG, "Rewarded ad failed to load (code=${loadAdError.code}): ${loadAdError.message}")
                    onFailed?.invoke(loadAdError.message)
                }
            }
        )
    }

    fun showRewardedAd(
        activity: Activity,
        nonce: String,
        userId: String,
        callback: RewardCallback
    ) {
        val ad = rewardedAd
        if (ad == null) {
            preloadRewardedAd(
                onLoaded = {
                    activity.runOnUiThread {
                        if (!activity.isFinishing && !activity.isDestroyed) {
                            showRewardedAd(activity, nonce, userId, callback)
                        } else {
                            callback.onAdFailed(nonce, "Activity is no longer active.")
                        }
                    }
                },
                onFailed = { message -> callback.onAdFailed(nonce, message) }
            )
            return
        }

        // Attach single-use server nonce + user ID for optional Google SSV verification.
        val ssvOptions = ServerSideVerificationOptions.Builder()
            .setUserId(userId)
            .setCustomData(nonce)
            .build()
        ad.setServerSideVerificationOptions(ssvOptions)
        ad.setImmersiveMode(true)

        var rewardEarned = false

        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                rewardedAd = null
                preloadRewardedAd()
                callback.onAdDismissed(nonce, rewardEarned)
            }

            override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                rewardedAd = null
                preloadRewardedAd()
                callback.onAdFailed(nonce, adError.message)
            }
        }

        // Points are granted ONLY when Google's official reward callback fires.
        ad.show(
            activity,
            OnUserEarnedRewardListener { rewardItem ->
                rewardEarned = true
                callback.onRewardEarned(
                    nonce = nonce,
                    rewardAmount = rewardItem.amount,
                    rewardType = rewardItem.type
                )
            }
        )
    }
}
