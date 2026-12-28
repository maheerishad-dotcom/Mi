// Native Android app module for Maheer Earning
// Integrates the official Google Mobile Ads SDK (play-services-ads)
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val admobProps = Properties().apply {
    val file = rootProject.file("admob.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

fun readAdmobSetting(name: String, defaultValue: String = ""): String {
    val fromFile = admobProps.getProperty(name)?.trim()
    if (!fromFile.isNullOrEmpty()) return fromFile
    val fromGradle = (project.findProperty(name) as? String)?.trim()
    if (!fromGradle.isNullOrEmpty()) return fromGradle
    val fromEnv = System.getenv(name)?.trim()
    if (!fromEnv.isNullOrEmpty()) return fromEnv
    return defaultValue
}

val googleTestAppId = "ca-app-pub-3940256099942544~3347511713"
val googleTestRewardedUnitId = "ca-app-pub-3940256099942544/5224354917"
val defaultLiveAppId = "ca-app-pub-3824433600985393~3198327483"
val defaultLiveRewardedUnitId = "ca-app-pub-3824433600985393/7731158389"
val defaultAppUrl = "https://ais-pre-5mhwl6f4eaf7dno7t76kym-249586235987.asia-northeast1.run.app"

val admobUseTestAds = readAdmobSetting("ADMOB_USE_TEST_ADS", "true").toBoolean()
val admobApproved = readAdmobSetting("ADMOB_APPROVED", "false").toBoolean()
val rawAppId = readAdmobSetting("ADMOB_APP_ID", defaultLiveAppId)
val rawRewardedUnitId = readAdmobSetting("ADMOB_REWARDED_AD_UNIT_ID", defaultLiveRewardedUnitId)
val configuredAppUrl = readAdmobSetting("MAHEER_APP_URL", defaultAppUrl)
    .takeIf { it.startsWith("https://") || it.startsWith("http://10.0.2.2:") || it.startsWith("http://localhost:") }
    ?: defaultAppUrl

val hasValidLiveAppId = Regex("^ca-app-pub-\\d{16}~\\d{10}$").matches(rawAppId) &&
    !rawAppId.startsWith("ca-app-pub-3940256099942544")
val hasValidLiveUnitId = Regex("^ca-app-pub-\\d{16}/\\d{10}$").matches(rawRewardedUnitId) &&
    !rawRewardedUnitId.startsWith("ca-app-pub-3940256099942544")

val canUseLiveAds = !admobUseTestAds && admobApproved && hasValidLiveAppId && hasValidLiveUnitId

logger.lifecycle(
    "[Maheer Earning] AdMob release mode: " +
        if (canUseLiveAds) "LIVE (approved IDs injected)" else "TEST (official Google test IDs active)"
)

android {
    namespace = "com.maheer.earning"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.maheer.earning"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "MAHEER_APP_URL", "\"$configuredAppUrl\"")
    }

    buildFeatures {
        buildConfig = true
        viewBinding = true
    }

    buildTypes {
        getByName("debug") {
            // Strictly enforce Google's official test IDs during development.
            manifestPlaceholders["ADMOB_APP_ID"] = googleTestAppId
            buildConfigField("String", "ADMOB_APP_ID", "\"$googleTestAppId\"")
            buildConfigField("String", "ADMOB_REWARDED_AD_UNIT_ID", "\"$googleTestRewardedUnitId\"")
            buildConfigField("Boolean", "ADMOB_IS_TEST_MODE", "true")
        }
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // Keep Google test IDs until ADMOB_USE_TEST_ADS=false, ADMOB_APPROVED=true, and valid non-test IDs exist.
            val activeAppId = if (canUseLiveAds) rawAppId else googleTestAppId
            val activeUnitId = if (canUseLiveAds) rawRewardedUnitId else googleTestRewardedUnitId
            manifestPlaceholders["ADMOB_APP_ID"] = activeAppId
            buildConfigField("String", "ADMOB_APP_ID", "\"$activeAppId\"")
            buildConfigField("String", "ADMOB_REWARDED_AD_UNIT_ID", "\"$activeUnitId\"")
            buildConfigField("Boolean", "ADMOB_IS_TEST_MODE", (!canUseLiveAds).toString())

            // Release builds require HTTPS URLs.
            val releaseUrl = if (configuredAppUrl.startsWith("https://")) configuredAppUrl else defaultAppUrl
            buildConfigField("String", "MAHEER_APP_URL", "\"$releaseUrl\"")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("com.google.android.material:material:1.12.0")

    // Official Google Mobile Ads SDK for Android
    implementation("com.google.android.gms:play-services-ads:23.6.0")
}
