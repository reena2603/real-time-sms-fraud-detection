# Reenaware Security

> **Final Year University Project** — Mobile Money SMS Fraud Detection for Tanzania  
> Built with React Native 0.73 (Android) + FastAPI + Machine Learning

---

## Overview

Reenaware Security is an Android application that protects Tanzanian mobile money users from SMS fraud. The app reads the user's SMS inbox in real time, sends each message to a machine learning backend, and surfaces a risk score, fraud label, and specific fraud signals — all from a polished, dark-themed mobile interface.

The project was built as a final year university capstone to demonstrate the practical application of natural language processing and machine learning in a real consumer-facing Android app.

---

## Features

- 📨 **Real-time SMS monitoring** — reads inbox on launch and listens for new messages via Android broadcast receiver
- 🤖 **ML-powered fraud analysis** — each message is scored by a FastAPI backend running a model trained on Tanzanian mobile money fraud patterns
- 🚨 **Instant fraud alerts** — high/medium risk messages trigger a push notification via Notifee
- 📊 **Live statistics** — scanned, fraud, and safe message counts update in real time
- 🔍 **Risk detail view** — per-message screen showing risk score, animated progress bar, fraud signals, and safety tips
- ⚙️ **Configurable API endpoint** — saved to device storage, testable in-app
- 🛡️ **Splash screen + polish** — smooth launch experience, pull-to-refresh, Android back button handling

---

## Tech Stack

### Mobile (this repository)

| Library                                   | Version | Purpose                  |
| ----------------------------------------- | ------- | ------------------------ |
| React Native                              | 0.73.0  | Mobile framework         |
| TypeScript                                | —       | Type safety              |
| @react-navigation/native                  | 6.1.18  | Navigation container     |
| @react-navigation/native-stack            | 6.11.0  | Stack navigator          |
| react-native-screens                      | 3.29.0  | Native screen primitives |
| react-native-safe-area-context            | 4.8.2   | Safe area insets         |
| @notifee/react-native                     | 9.1.8   | Push notifications       |
| react-native-get-sms-android              | —       | SMS inbox access         |
| react-native-sms-retriever                | —       | Live SMS listener        |
| react-native-permissions                  | —       | Runtime permissions      |
| @react-native-async-storage/async-storage | 1.23.1  | Persistent settings      |
| axios                                     | —       | HTTP client              |
| date-fns                                  | —       | Date formatting          |
| react-native-vector-icons                 | —       | Icon fonts               |

### Backend (separate repository)

| Component     | Technology                  |
| ------------- | --------------------------- |
| API framework | FastAPI (Python)            |
| ML inference  | Scikit-learn / custom model |
| Server        | Uvicorn                     |

### Build toolchain

| Tool                   | Version                    |
| ---------------------- | -------------------------- |
| JDK                    | **17** (required — not 21) |
| Kotlin                 | 1.9.25                     |
| Android Gradle Plugin  | 8.1.1                      |
| Gradle                 | 8.3                        |
| compileSdk / targetSdk | 34                         |
| minSdk                 | 23 (Android 6.0+)          |

---

## Architecture

```
src/
├── models/
│   └── MessageResult.ts        # Core data interface + helper functions
│
├── services/
│   ├── api.ts                  # FastAPI client (checkHealth, analyseMessage, analyseBatch)
│   ├── smsService.ts           # SMS inbox reader + live listener
│   └── notificationService.ts  # Notifee channel + fraud alert notifications
│
├── screens/
│   ├── HomeScreen.tsx          # Dashboard — stats, filter chips, message list
│   ├── DetailScreen.tsx        # Per-message audit report with animated risk bar
│   └── SettingsScreen.tsx      # API URL config, about, how it works, disclaimer
│
├── components/
│   └── MessageCard.tsx         # List card (colour accent bar, pulsing scan indicator)
│
└── theme.ts                    # COLORS and FONTS design tokens
```

---

## API Contract

The app connects to a FastAPI backend at `http://10.0.2.2:8000` (Android emulator alias for host `localhost`).

### `GET /health`

Returns `200 OK` when the server is running.

### `POST /analyse`

**Request:**

```json
{
  "body": "Dear customer, your M-Pesa account has been suspended...",
  "sender": "M-PESA"
}
```

**Response:**

```json
{
  "score": 0.92,
  "label": "fraud",
  "risk_level": "high",
  "reasons": [
    "Urgency language detected",
    "Requests account credentials",
    "Impersonates telecom provider"
  ]
}
```

### `POST /analyse/batch`

Accepts an array of `{ body, sender }` objects and returns results in the same order.

### Risk levels

| `risk_level` | Meaning                           | Notification sent? |
| ------------ | --------------------------------- | ------------------ |
| `high`       | Likely fraud                      | ✅ Yes             |
| `medium`     | Suspicious                        | ✅ Yes             |
| `low`        | Likely legitimate                 | No                 |
| `unknown`    | API unreachable / not yet scanned | No                 |

---

## Data Flow

```
App launch
    │
    ├── requestAppPermissions()   READ_SMS, POST_NOTIFICATIONS
    ├── initNotifications()       create Notifee channel
    ├── checkHealth()             set API Online/Offline badge
    ├── fetchInbox(50)            read SMS inbox → unscanned MessageResult[]
    │       └── for each message → analyseMessage() → patch state by id
    │
    └── startListening()          Android SMS broadcast receiver
            └── new message arrives
                    ├── prepend to list (isScanned: false, pulsing indicator)
                    ├── analyseMessage()
                    ├── update in state
                    └── showFraudAlert() if high/medium risk
```

---

## Screens

### 🏠 Home Screen

Dashboard showing live stats (scanned / fraud / safe), horizontal filter chips (All / High Risk / Suspicious / Safe), and a scrollable message list. Supports pull-to-refresh, a scan progress banner while analysis runs, and an Android hardware back button exit dialog.

### 🔍 Detail Screen

Full audit report for a single message. Animated risk score bar (fills on mount), full message body, fraud signal breakdown with icon rows, safety tips specific to Tanzanian telecoms (M-Pesa, Tigo Pesa, Airtel Money), and Mark as Safe / Close action buttons.

### ⚙️ Settings Screen

Change and test the backend API URL (saved to AsyncStorage). Includes an explanation of how the app works step by step, app metadata, and a university prototype disclaimer.

---

## Running the App

> See [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) for the complete setup walkthrough — Android SDK, JDK 17, AVD creation, environment variables, and common error fixes.

**Quick start (environment already configured):**

```powershell
# Terminal 1 — start Metro bundler
cd ReenawareSecurity
npm start

# Terminal 2 — build and install on emulator/device
cd ReenawareSecurity
npx react-native run-android
```

The backend must be running on port 8000 for fraud analysis. Without it, the app runs in offline mode and marks all results as `unknown`.

---

## Permissions

| Permission           | Required for                           |
| -------------------- | -------------------------------------- |
| `READ_SMS`           | Reading the existing SMS inbox         |
| `RECEIVE_SMS`        | Listening for new incoming messages    |
| `POST_NOTIFICATIONS` | Displaying fraud alert notifications   |
| `INTERNET`           | Communicating with the FastAPI backend |

Cleartext (HTTP) traffic is enabled in `AndroidManifest.xml` to support local development without HTTPS.

---

## Design System

All colours and fonts are defined in `src/theme.ts`:

```typescript
COLORS.BACKGROUND  '#0A0D0F'   // App background
COLORS.SURFACE     '#111518'   // Card surface
COLORS.PRIMARY     '#00E5A0'   // Green accent
COLORS.DANGER      '#FF4D6D'   // High risk / error
COLORS.WARNING     '#FFD166'   // Medium risk / warning
COLORS.TEXT        '#E8EDF2'   // Primary text
COLORS.MUTED       '#6B7A87'   // Secondary text / labels
COLORS.BORDER      '#1E262D'   // Card borders / dividers

FONTS.HEADING  'Syne-Bold'
FONTS.MONO     'DMMono-Regular'
```

---

## Project Context

Tanzania has high mobile money adoption (M-Pesa, Tigo Pesa, Airtel Money) and a correspondingly high rate of SMS-based financial fraud targeting everyday users. This project was built to address that gap with a practical, device-native solution.

The ML model was trained on synthetic Tanzanian mobile money fraud patterns, as real labelled datasets are not publicly available for this region.

---

## License

This project was created for academic purposes. All rights reserved.
