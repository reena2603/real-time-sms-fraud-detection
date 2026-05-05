# Reenaware Security — Developer Setup Guide

A React Native 0.73.0 Android app for Tanzanian mobile money SMS fraud detection.

---

## Prerequisites

Before you can run this project, make sure you have the following installed:

| Tool             | Required Version                    | Download                             |
| ---------------- | ----------------------------------- | ------------------------------------ |
| Node.js          | 18.x or 20.x                        | https://nodejs.org                   |
| JDK              | **17 exactly** (not 21, not 11)     | https://adoptium.net                 |
| Android Studio   | Latest                              | https://developer.android.com/studio |
| React Native CLI | (bundled — do not install globally) | —                                    |

> ⚠️ **JDK 17 is required.** JDK 21 is incompatible with AGP 8.1.1 and will cause `jlink` build failures.

---

## 1 — Environment Setup

### 1.1 Android SDK

After installing Android Studio, open it and go to **SDK Manager** → install:

- Android SDK Platform **34**
- Android SDK Build-Tools **34.x**
- Android Emulator
- Android SDK Platform-Tools

The SDK is installed at:

```
C:\Users\<YOU>\AppData\Local\Android\Sdk
```

### 1.2 Environment Variables

Add the following to your **User** environment variables (search "Edit environment variables" in Start):

| Variable       | Value                                      |
| -------------- | ------------------------------------------ |
| `ANDROID_HOME` | `C:\Users\<YOU>\AppData\Local\Android\Sdk` |

Then add these two entries to your **PATH**:

```
C:\Users\<YOU>\AppData\Local\Android\Sdk\platform-tools
C:\Users\<YOU>\AppData\Local\Android\Sdk\emulator
```

Verify it works by opening a **new** terminal and running:

```powershell
adb version
emulator -list-avds
```

### 1.3 JDK 17 — Pin in Gradle

The project already has JDK 17 pinned inside `android/gradle.properties`:

```
org.gradle.java.home=C\:\\Program Files\\Java\\jdk-17
```

If your JDK 17 is installed elsewhere, update that path. Find yours with:

```powershell
# In PowerShell
Get-ChildItem "C:\Program Files\Java"
```

### 1.4 local.properties

Gradle needs to know where your Android SDK is. Create (or verify) the file at:

```
android/local.properties
```

It must contain **exactly** this (with your username substituted), using escaped backslashes:

```
sdk.dir=C\:\\Users\\<YOU>\\AppData\\Local\\Android\\Sdk
```

> ⚠️ This file is in `.gitignore` and is **not committed**. Every developer must create it manually.

---

## 2 — Install Dependencies

```powershell
cd ReenawareSecurity
npm install
```

### Known version constraints — do not upgrade these

| Package                                     | Pinned version | Reason                                  |
| ------------------------------------------- | -------------- | --------------------------------------- |
| `@react-native-async-storage/async-storage` | `1.23.1`       | v2.x requires Kotlin 2.1+               |
| `react-native-screens`                      | `3.29.0`       | v4.x uses `BaseReactPackage` (RN 0.74+) |
| `react-native-safe-area-context`            | `4.8.2`        | v5.x requires RN 0.74+                  |
| `@react-navigation/native`                  | `6.1.18`       | v7.x requires RN 0.74+                  |
| `@react-navigation/native-stack`            | `6.11.0`       | v7.x requires RN 0.74+                  |

---

## 3 — Create an Android Virtual Device (Emulator)

1. Open **Android Studio**
2. Go to **Device Manager** (right-hand panel or via _View → Tool Windows → Device Manager_)
3. Click **Create Device**
4. Select **Pixel 7 Pro** → Next
5. Select API Level **34** (Android 14) → Download if needed → Next
6. Name it anything (e.g. `Pixel_7_Pro`) → Finish

To list your AVDs from the terminal:

```powershell
emulator -list-avds
```

---

## 4 — Running the App

You need **two terminals** open simultaneously.

### Terminal 1 — Start Metro Bundler

```powershell
cd ReenawareSecurity
npm start
```

Wait until you see:

```
Dev server ready
```

If you see stale cache errors, use the fresh start instead:

```powershell
npm run start:fresh
```

### Terminal 2 — Build and Deploy to Emulator

First, launch the emulator from Android Studio → Device Manager → ▶ Play button.

Or launch it from the terminal:

```powershell
emulator -avd Pixel_7_Pro
```

Wait ~30–60 seconds for it to fully boot, then in a second terminal:

```powershell
cd ReenawareSecurity
npx react-native run-android
```

The first build takes **3–5 minutes**. Subsequent builds are faster (~30s) as Gradle caches tasks.

When successful you will see:

```
BUILD SUCCESSFUL
info Starting the app on "emulator-5554"...
```

---

## 5 — Backend (FastAPI)

The app communicates with a local FastAPI server. It must be running for fraud analysis to work.

The app connects to `http://10.0.2.2:8000` — this is the Android emulator's alias for `localhost` on the host machine.

Start the backend (from its own directory) before launching the app:

```powershell
# Example — adjust to your actual backend setup
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

If the backend is offline the app will still run — the API status badge in the header will show **● API Offline** and all scan results will fall back to `unknown`.

---

## 6 — Day-to-Day Development

After the initial build, you don't need to rebuild the APK for every JS/TS change.

| Action                        | Command                                                |
| ----------------------------- | ------------------------------------------------------ |
| Reload JS bundle              | Press **`r`** in the Metro terminal                    |
| Open Dev Menu on device       | Press **`d`** in Metro terminal, or shake the emulator |
| Clear Metro cache             | `npm run start:fresh`                                  |
| Full rebuild (native changes) | `npx react-native run-android`                         |
| Run TypeScript check          | `npx tsc --noEmit`                                     |
| Run linter                    | `npm run lint`                                         |

> 💡 You only need to run `npx react-native run-android` again if you change **native code** (Java/Kotlin files, `AndroidManifest.xml`, `build.gradle`, or add/remove a dependency).

---

## 7 — Project Structure

```
ReenawareSecurity/
├── android/                  # Native Android project
│   ├── app/build.gradle      # App-level Gradle config (AndroidX pins here)
│   ├── build.gradle          # Root Gradle (Kotlin version pinned here)
│   ├── gradle.properties     # JDK 17 path pinned here
│   └── local.properties      # ⚠️ Not committed — you must create this
├── src/
│   ├── components/
│   │   └── MessageCard.tsx   # SMS message list card UI
│   ├── models/
│   │   └── MessageResult.ts  # Core data interface + helper functions
│   ├── screens/
│   │   └── HomeScreen.tsx    # Main screen (stats, filters, message list)
│   ├── services/
│   │   ├── api.ts            # FastAPI client (analyseMessage, checkHealth)
│   │   ├── smsService.ts     # SMS inbox reader + live listener
│   │   └── notificationService.ts  # Notifee fraud alert notifications
│   └── theme.ts              # COLORS and FONTS design tokens
└── App.tsx                   # Root component (navigation + permissions)
```

---

## 8 — Permissions

The app requests these permissions at runtime on first launch:

| Permission           | Purpose                          |
| -------------------- | -------------------------------- |
| `READ_SMS`           | Read existing SMS inbox          |
| `RECEIVE_SMS`        | Listen for new incoming messages |
| `POST_NOTIFICATIONS` | Show fraud alert notifications   |

Grant all of them when prompted. If you accidentally deny one, go to **Settings → Apps → Reenaware Security → Permissions** on the emulator.

---

## 9 — Common Errors & Fixes

### `'"adb"' is not recognized`

`platform-tools` is not in your PATH. See [Section 1.2](#12-environment-variables).

### `SDK location not found` (Gradle build failure)

`android/local.properties` is missing or malformed. See [Section 1.4](#14-localproperties).

### `No emulators found as an output of emulator -list-avds`

No AVD has been created yet. See [Section 3](#3--create-an-android-virtual-device-emulator).  
Or `emulator` is not in your PATH. See [Section 1.2](#12-environment-variables).

### `Unable to load script` (Metro error on device)

Metro bundler is not running. Start it with `npm start` first.

### Build fails with `jlink` or Java compatibility errors

You are using the wrong JDK version. Confirm JDK 17 is set in `android/gradle.properties`.

### `FAILURE: Could not determine the dependencies of null`

Usually means `local.properties` exists but uses forward slashes or has a BOM character. Recreate it using the exact format in [Section 1.4](#14-localproperties).

### App installs but shows blank white screen

Metro is not running or the bundle failed to load. Check the Metro terminal for errors, then press **`r`** to reload.
