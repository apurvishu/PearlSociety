# Pearl Society — Android Mobile App

> React Native (Expo SDK 58 + TypeScript) client for the Pearl Society housing society payment & ledger management platform.

## 1. Prerequisites

- **Node.js** 18+ (tested with v26.12.0)
- **Java JDK** 17+ (`JAVA_HOME` configured)
- **Android SDK** (`ANDROID_HOME`, platform-tools `adb`, build-tools `35.0.0+`, emulator)
- Existing Pearl Society Spring Boot backend (`/api/v1`) running locally (`http://10.0.2.2:8080/api/v1` from Android emulator) or deployed over HTTPS

## 2. Environment Configuration

Configuration is resolved in [`src/config/env.ts`](src/config/env.ts) and [`app.config.ts`](app.config.ts).

| Variable | Values | Notes |
|---|---|---|
| `EXPO_PUBLIC_APP_ENV` | `local` \| `staging` \| `production` | Defaults to `local` (staging-first safety) |
| `EXPO_PUBLIC_API_URL` | `https://.../api/v1` | Defaults to `http://10.0.2.2:8080/api/v1` in `local`; HTTPS **required** in `staging` & `production` |
| `EXPO_PUBLIC_WEB_PORTAL_URL` | `https://pearlsociety.pages.dev` | Fallback web service URL |

**Security rules:**
- Cleartext HTTP is blocked in `staging` and `production` (`usesCleartextTraffic=false`).
- Never commit `.env*.local`, signing keystores (`*.jks`, `*.keystore`), or credentials.

## 3. Local Setup & Running

```bash
cd mobile
npm install
```

Run checks:
```bash
npm run typecheck
npm run lint
npm test -- --watchAll=false
npx expo-doctor
```

Start Metro / run on Android emulator or USB device:
```bash
EXPO_PUBLIC_APP_ENV=local EXPO_PUBLIC_API_URL=http://10.0.2.2:8080/api/v1 npx expo run:android
```

## 4. Architecture & Role Capabilities

The mobile app mirrors the **exact** role enforcement implemented in the Java Spring Boot backend:
- **Resident (`resident`)**: Dashboard dues & invoices, Society UPI details, Camera/Gallery/PDF proof upload (`X-Idempotency-Key`, <= 5 MB), submissions status timeline & private proof preview, personal ledger, opt-in redacted society ledger (when enabled), notifications, account/password management.
- **Treasurer (`treasurer`)**: Submissions review queue, private proof inspection, approve/reject with confirmed bank transaction & notes, bank statement import (CSV/XLSX/PDF/image <= 10 MB), import confirmation & circular-evidence checks, bank transaction edits/deletes (unconfirmed), society ledger, decisions, and audit logs. *(Admin-only invoice/dashboard/member endpoints are withheld.)*
- **Admin (`admin`)**: Full Treasurer capabilities plus Admin Dashboard metrics, monthly invoice generation, ad-hoc bills (with preview & idempotency), manual cash/cheque invoice settlement, payment reminders, join request approval/rejection, treasurer promotion, and building/flat management.

### Native Auth & Session Design
- React Native Android `fetch` uses `credentials: 'omit'` so OkHttp sets `CookieJar.NO_COOKIES` and never writes the `ps_refresh` cookie into unencrypted WebView SQLite storage.
- `Set-Cookie: ps_refresh=...` is parsed on login, OTP verification, and refresh, persisted exclusively in Android Keystore-backed `expo-secure-store`, and sent explicitly on `POST /auth/refresh` and `POST /auth/logout`.
- Concurrent 401 responses share a single-flight refresh mutex (`tryRefreshAccessToken`).

## 5. Building a Signed Tester Release APK

Keep the release keystore and passwords outside Git (e.g. `~/.android/`):

```bash
export EXPO_PUBLIC_APP_ENV=production
export EXPO_PUBLIC_API_URL=https://pearlsociety-tyvu.onrender.com/api/v1

export PEARL_KEYSTORE_PATH="$HOME/.android/pearlsociety-release.jks"
export PEARL_KEYSTORE_PASSWORD="<keystore-password>"
export PEARL_KEY_ALIAS="pearl-release"
export PEARL_KEY_PASSWORD="<key-password>"

npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease
```

The signed APK is output to `android/app/build/outputs/apk/release/app-release.apk`.
