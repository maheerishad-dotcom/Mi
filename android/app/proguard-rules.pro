# ProGuard / R8 rules for Maheer Earning native Android app

# Keep Google Mobile Ads SDK classes and annotations
-keep class com.google.android.gms.ads.** { *; }
-keep interface com.google.android.gms.ads.** { *; }
-dontwarn com.google.android.gms.ads.**

# Keep JavaScript bridge methods exposed to the Maheer Earning WebView
-keepclassmembers class com.maheer.earning.ads.MaheerWebViewBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.maheer.earning.ads.MaheerWebViewBridge { *; }
-keep class com.maheer.earning.ads.MaheerAdMobManager { *; }
