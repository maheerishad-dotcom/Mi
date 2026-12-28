package com.maheer.earning

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.maheer.earning.ads.MaheerAdMobManager
import com.maheer.earning.ads.MaheerWebViewBridge
import com.maheer.earning.databinding.ActivityMainBinding

/**
 * Native Android shell for Maheer Earning.
 *
 * Keeps all existing app features (authentication, daily login rewards, tasks,
 * referrals, Easypaisa/JazzCash withdrawals, Urdu/English RTL, Admin panel)
 * inside a hardened WebView paired with the official Google Mobile Ads SDK.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var adManager: MaheerAdMobManager
    private val appUrl: String = BuildConfig.MAHEER_APP_URL
    private val appHost: String? = Uri.parse(appUrl).host?.lowercase()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Edge-to-edge obsidian green-and-black system bar styling
        WindowCompat.setDecorFitsSystemWindows(window, true)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        adManager = MaheerAdMobManager(applicationContext)
        adManager.initialize()

        configureSwipeRefresh()
        configureWebView()
        configureOfflineRetry()
        configureBackNavigation()

        if (savedInstanceState != null) {
            binding.webView.restoreState(savedInstanceState)
        } else {
            loadApp()
        }
    }

    private fun configureSwipeRefresh() {
        binding.swipeRefresh.setColorSchemeResources(R.color.maheer_emerald)
        binding.swipeRefresh.setProgressBackgroundColorSchemeResource(R.color.maheer_surface)
        binding.swipeRefresh.setOnRefreshListener {
            binding.webView.reload()
        }
        // Only enable pull-to-refresh when the WebView is scrolled to the very top.
        binding.webView.setOnScrollChangeListener { _, _, scrollY, _, _ ->
            binding.swipeRefresh.isEnabled = scrollY == 0
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val webView = binding.webView
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
            builtInZoomControls = false
            displayZoomControls = false
            setSupportZoom(false)

            // Security hardening: block local file/content access and mixed HTTP/HTTPS content.
            allowFileAccess = false
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = false
        }

        // Register native Google Mobile Ads rewarded video bridge
        webView.addJavascriptInterface(
            MaheerWebViewBridge(this, webView, adManager, appUrl),
            "MaheerAndroidAdMob"
        )

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                binding.progressBar.progress = newProgress
                binding.progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                binding.offlineContainer.visibility = View.GONE
                binding.progressBar.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                binding.swipeRefresh.isRefreshing = false
                binding.progressBar.visibility = View.GONE
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    binding.swipeRefresh.isRefreshing = false
                    binding.progressBar.visibility = View.GONE
                    binding.offlineContainer.visibility = View.VISIBLE
                }
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return true
                val scheme = uri.scheme?.lowercase() ?: return true
                val host = uri.host?.lowercase()

                // Keep Maheer Earning pages inside the WebView
                if ((scheme == "https" || (BuildConfig.DEBUG && scheme == "http" && (host == "10.0.2.2" || host == "localhost"))) &&
                    host == appHost
                ) {
                    return false
                }

                // Allow external HTTPS links (e.g. WhatsApp invite share https://wa.me/...) in the browser/app
                if (scheme == "https") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                        // Ignore if no handler is installed on the device
                    }
                }
                return true
            }
        }
    }

    private fun configureOfflineRetry() {
        binding.retryButton.setOnClickListener {
            binding.offlineContainer.visibility = View.GONE
            loadApp()
        }
    }

    private fun configureBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (binding.webView.canGoBack()) {
                    binding.webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun loadApp() {
        binding.offlineContainer.visibility = View.GONE
        binding.progressBar.visibility = View.VISIBLE
        binding.webView.loadUrl(appUrl)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        binding.webView.saveState(outState)
    }

    override fun onDestroy() {
        binding.webView.removeJavascriptInterface("MaheerAndroidAdMob")
        binding.webView.destroy()
        super.onDestroy()
    }
}
