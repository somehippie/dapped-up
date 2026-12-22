import java.util.Properties

plugins {
    id("com.android.application")
}

// The key that signs releases. Git ignores the folder. Android only updates an installed app with a
// build signed by the same key, so keep a copy somewhere safe.
val signing = Properties().apply {
    rootProject.file("signing/keystore.properties").takeIf { it.exists() }?.reader()?.use(::load)
}

android {
    namespace = "io.github.somehippie.card"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.somehippie.card"
        minSdk = 26
        targetSdk = 36
        versionCode = 9
        versionName = "1.8"
    }

    signingConfigs {
        if (signing.containsKey("storeFile")) {
            create("release") {
                storeFile = rootProject.file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("storePassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false // about 40 KB of code; nothing to gain, and crashes stay readable
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

dependencies {
    // The app itself uses nothing but Android. This is for the tests.
    testImplementation("junit:junit:4.13.2")
}
