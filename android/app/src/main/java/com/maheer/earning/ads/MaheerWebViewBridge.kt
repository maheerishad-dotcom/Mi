package com.maheer.earning.ads

import android.app.Activity
import android.net.Uri
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject

/**
 * Registers the JavaScript bridge (`window.MaheerAndroidAdMob`) connecting the
 * Maheer Earning web app to the native Android Google Mobile Ads SDK.
 *
 * Security hardening:
 * - Validates on the UI thread that the current WebView URL origin matches
 *   `BuildConfig.MAHEER_APP_URL` before launching any rewarded ad.
 * - Rejects empty/invalid nonces or user IDs.
 * - Never grants points directly — only forwards Google's official callback
 *   events back to the server-verified web session.
 */
class MaheerWebViewBridge(
    private val activity: Activity,
    private val webView: WebView,
    private val adManager: MaheerAdMobManager,
    private val allowedAppUrl: String
) {
    private val allowedUri: Uri = Uri.parse(allowedAppUrl)

    @JavascriptInterface
    fun isAvailable(): Boolean = true

    @JavascriptInterface
    fun getMode(): String = if (adManager.isTestMode()) "test" else "live"

    @JavascriptInterface
    fun getAppId(): String = adManager.activeAppId()

    @JavascriptInterface
    fun getActiveAdUnitId(): String = adManager.activeAdUnitId()

    @JavascriptInterface
    fun isAdReady(): Boolean = adManager.isAdLoaded()

    @JavascriptInterface
    fun preloadAd() {
        activity.runOnUiThread {
            if (isTrustedOrigin(webView.url)) {
                adManager.preloadRewardedAd()
            }
        }
    }

    @JavascriptInterface
    fun showRewardedAd(nonce: String, userId: String) {
        val cleanNonce = nonce.trim()
        val cleanUserId = userId.trim()

        if (cleanNonce.isEmpty() || cleanNonce.length > 128 || cleanUserId.isEmpty() || cleanUserId.length > 128) {
            dispatchToWeb("failed", cleanNonce, 0, "", "Missing or invalid verification nonce or user ID.")
            return
        }

        activity.runOnUiThread {
            if (!isTrustedOrigin(webView.url)) {
                dispatchToWeb("failed", cleanNonce, 0, "", "Untrusted origin blocked from invoking AdMob bridge.")
                return@runOnUiThread
            }

            if (activity.isFinishing || activity.isDestroyed) {
                dispatchToWeb("failed", cleanNonce, 0, "", "App activity is unavailable.")
                return@runOnUiThread
            }

            adManager.showRewardedAd(
                activity = activity,
                nonce = cleanNonce,
                userId = cleanUserId,
                callback = object : MaheerAdMobManager.RewardCallback {
                    override fun onRewardEarned(nonce: String, rewardAmount: Int, rewardType: String) {
                        dispatchToWeb("earned", nonce, rewardAmount, rewardType, null)
                    }

                    override fun onAdDismissed(nonce: String, rewardEarned: Boolean) {
                        dispatchToWeb(
                            if (rewardEarned) "dismissed_earned" else "dismissed_incomplete",
                            nonce,
                            0,
                            "",
                            null
                        )
                    }

                    override fun onAdFailed(nonce: String, errorMessage: String) {
                        dispatchToWeb("failed", nonce, 0, "", errorMessage)
                    }
                }
            )
        }
    }

    private fun isTrustedOrigin(currentUrl: String?): Boolean {
        if (currentUrl.isNullOrBlank()) return false
        val currentUri = Uri.parse(currentUrl)
        val expectedScheme = allowedUri.scheme?.lowercase() ?: return false
        val expectedHost = allowedUri.host?.lowercase() ?: return false
        val currentScheme = currentUri.scheme?.lowercase() ?: return false
        val currentHost = currentUri.host?.lowercase() ?: return false

        val expectedPort = if (allowedUri.port == -1) defaultPort(expectedScheme) else allowedUri.port
        val currentPort = if (currentUri.port == -1) defaultPort(currentScheme) else currentUri.port

        return currentScheme == expectedScheme &&
            currentHost == expectedHost &&
            currentPort == expectedPort
    }

    private fun defaultPort(scheme: String): Int = if (scheme == "https") 443 else 80

    private fun dispatchToWeb(
        status: String,
        nonce: String,
        rewardAmount: Int,
        rewardType: String,
        error: String?
    ) {
        val payload = JSONObject().apply {
            put("status", status)
            put("nonce", nonce)
            put("rewardAmount", rewardAmount)
            put("rewardType", rewardType)
            if (!error.isNullOrBlank()) {
                put("error", error)
            }
        }.toString()

        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.__maheerAdMobCallback && window.__maheerAdMobCallback($payload);",
                null
            )
        }
    }
}
