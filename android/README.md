# Maheer Earning — Native Android App (Google AdMob Rewarded Ads)

This folder is the native Android Studio project for **Maheer Earning**. It runs all existing app features (Signup/Login, Daily Check-In Rewards, Tasks, Referrals, Wallet & History, Easypaisa/JazzCash Withdrawals, Urdu/English RTL, and Admin Dashboard) inside a hardened Android `WebView` paired with the official **Google Mobile Ads SDK** (`com.google.android.gms:play-services-ads:23.6.0`).

## Configured AdMob IDs

Both of your Maheer Earning AdMob IDs are already wired into the project in safe **Test Mode**:
- **AdMob App ID:** `ca-app-pub-3824433600985393~3198327483`
- **Rewarded Ad Unit ID:** `ca-app-pub-3824433600985393/7731158389`

They are configured in:
- `android/admob.properties` (and `android/admob.properties.example`)
- `android/app/build.gradle.kts` (injected into `AndroidManifest.xml` as `${ADMOB_APP_ID}` and into `BuildConfig`)
- `android/app/src/main/java/com/maheer/earning/ads/MaheerAdMobManager.kt` (`LIVE_APP_ID` / `LIVE_REWARDED_UNIT_ID`)

### Enabling Live Ads After Google AdMob Approval
When you are ready to build the **final live release APK/AAB**, open `android/admob.properties` and change ONLY these two lines:
```properties
ADMOB_USE_TEST_ADS=false
ADMOB_APPROVED=true
```
(Also update **Admin Dashboard → AdMob & Pool** inside the app if you want live mode reflected server-side.)

> **Safety lock:** Debug builds and unapproved release builds **always** use Google's official test IDs automatically:
> - Test App ID: `ca-app-pub-3940256099942544~3347511713`
> - Test Rewarded Ad Unit ID: `ca-app-pub-3940256099942544/5224354917`

## How to Build the Android APK

### Option A — Android Studio (Recommended)
1. Open **Android Studio** and select **File → Open**, then choose the `android/` directory.
2. Let Android Studio sync Gradle and generate `local.properties` automatically (or copy `local.properties.example` to `local.properties` with your `sdk.dir`).
3. **Debug APK (Test Ads enforced):** Choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**. Your APK will be created at:
   `android/app/build/outputs/apk/debug/app-debug.apk`
4. **Signed Release APK / App Bundle (Live Ads after approval):** Create `android/admob.properties` with your approved IDs (`ADMOB_USE_TEST_ADS=false`, `ADMOB_APPROVED=true`), then choose **Build → Generate Signed Bundle / APK**.

### Option B — Command Line (Gradle)
From inside the `android/` folder (with Java 17 and Android SDK installed):
- **Debug APK (always uses Google test IDs):**
  `gradle assembleDebug` (or `./gradlew assembleDebug` after generating a wrapper in Android Studio)
- **Release APK (uses `android/admob.properties`, or Gradle `-P` flags):**
  `gradle assembleRelease -PADMOB_USE_TEST_ADS=false -PADMOB_APPROVED=true -PADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY -PADMOB_REWARDED_AD_UNIT_ID=ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ`

Output locations:
- Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`
- Release APK: `android/app/build/outputs/apk/release/app-release.apk`

> Tip: You can also export a ready-to-paste `android/admob.properties` file directly from the app under **Admin Dashboard → AdMob & Pool**.

## Key Files

- `app/build.gradle.kts` — Official Google Mobile Ads SDK dependency and secure build-time ID injection (locks debug/unapproved builds to test IDs)
- `app/src/main/AndroidManifest.xml` — Permissions, RTL support, network security config, and `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${ADMOB_APP_ID}" />`
- `app/src/main/java/com/maheer/earning/MainActivity.kt` — Hardened WebView shell with obsidian green-and-black system bars, swipe-to-refresh, offline retry, and safe external link handling
- `app/src/main/java/com/maheer/earning/ads/MaheerAdMobManager.kt` — `MobileAds.initialize`, `RewardedAd.load`, `ServerSideVerificationOptions`, and `OnUserEarnedRewardListener`
- `app/src/main/java/com/maheer/earning/ads/MaheerWebViewBridge.kt` — Origin-verified JavaScript bridge (`window.MaheerAndroidAdMob`) connecting the web app to the native SDK
- `admob.properties.example` — Secure placeholder configuration template for your real AdMob IDs
