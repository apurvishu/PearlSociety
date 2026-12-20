# Pearl Society Android App — Build Progress, Test Evidence & Tester Handoff

> **Last updated:** 2026-12-19
> **Status:** Phases 1–6 Complete — Signed Tester Release APK Built & Smoke-Tested
> **App Location:** `mobile/` (isolated Expo SDK 58 React Native + TypeScript project)
> **Provisional Android Application ID:** `in.pearlsociety.app`

---

## 1. Phase Completion Summary

| Phase | Scope | Status | Gate Evidence |
|---|---|---|---|
| Phase 1 | Discovery, API map, mobile foundation | Done | Audited all Spring Boot controllers/services; built capability matrix; isolated `mobile/` app with env validation, design tokens, typed API client, lint, typecheck |
| Phase 2 | Brand, startup, onboarding, auth, session | Done | `PearlMark` + `PearlSplash3D` (reduced-motion/static fallback, skip, a11y); Resident OTP/password/signup/reset, Admin/Treasurer password + OTP + forced password change; `SecureStore` + `credentials: 'omit'` verified against RN `NetworkingModule.kt` |
| Phase 3 | Resident mobile experience | Done | Resident dashboard & invoices, Society UPI banner, Camera/Gallery/PDF proof upload (`X-Idempotency-Key`, <= 5 MB), submissions timeline + private proof viewer, personal & opt-in society ledger |
| Phase 4 | Admin & treasurer experience | Done | Role-exact screens: Treasurer (`ReviewQueue`, `BankFeed`, `AuditLedger`, `Account`) and Admin (`AdminOverview`, `ReviewQueue`, `BankFeed`, `FlatsBilling`, `SocietyManage`, `AuditLedger`, `Account`) |
| Phase 5 | Production hardening, QA, security | Done | 22/22 automated Jest tests pass; `tsc --noEmit` & `expo lint` 0 errors; `expo-doctor` 20/20; `npm audit --omit=dev` 0 high/critical; AndroidManifest & MASVS review complete |
| Phase 6 | Android release APK & tester handoff | Done | Production release APK signed with dedicated release keystore outside repo, R8 minified, verified on Android 16 (API 36.1) emulator (clean install, upgrade install, cold launch, zero crashes/leaks) |

---

## 2. Verified Backend Endpoint & Role Capability Matrix

All endpoints live under `/api/v1` and use `ApiResponse<T>` (`{ success, data, error, meta }`).

### 2.1 Role Differences Discovered in Backend Code (vs Dated Docs)

1. **`treasurer` vs `admin` scope:**
   - `InvoiceService.requireSocietyAdmin`, `ReminderService.requireSocietyAdmin`, `MembershipService.requireSocietyAdmin`, and `SocietyStructureService.requireSocietyAdmin` strictly require `sm.role = 'admin'`. Calling `/admin/.../dashboard`, `/flats/summary`, `/invoices`, `/bills`, `/reminders`, `/memberships`, `/join-requests`, `/buildings`, or `/flats` as `treasurer` returns `403 FORBIDDEN`.
   - `PaymentSubmissionService.requireAdminOrTreasurer` and `BankImportService.requireAdminOrTreasurer` permit both `admin` and `treasurer` for review queues, private proof downloads, approve/reject, bank statement import/confirm/retry-reconcile, bank transactions, ledger, decisions, and audit logs.
   - **Mobile enforcement:** `TreasurerTabs` exposes ONLY Review Queue, Bank Feed, Ledger & Audit, and Account — never calling or rendering admin-only billing/member screens. Verified by automated test in `src/__tests__/roleMatrixAndScreens.test.tsx`.
2. **Rotating `ps_refresh` cookie in React Native Android:**
   - Backend `AuthController.refresh()` and `logout()` read only `@CookieValue(name = "ps_refresh")`.
   - Inspected `react-native@0.88.2` `NetworkingModule.kt`: passing `credentials: 'omit'` sets `OkHttp` `CookieJar.NO_COOKIES`, preventing unencrypted WebView `CookieManager` SQLite storage while still returning `Set-Cookie` headers and sending explicit `Cookie: ps_refresh=...` headers on `/auth/refresh` and `/auth/logout`.
   - `ps_refresh` is stored solely in Android Keystore-backed `expo-secure-store`; `access_token` stays in memory only; concurrent 401s share a single `refreshInFlight` mutex.
3. **`EXPO_PUBLIC_*` static inlining:**
   - Emulator release APK testing caught that passing `process.env` dynamically prevented `babel-preset-expo` from inlining `EXPO_PUBLIC_APP_ENV` and `EXPO_PUBLIC_API_URL`. Refactored `src/config/env.ts` to read direct `process.env.EXPO_PUBLIC_*` properties and re-verified on device.

---

## 3. Required Test & QA Matrix Evidence

| ID | Build / Env | Device / Runtime | Scope & Result | Status |
|---|---|---|---|---|
| `UNIT-ENV-01` | Local Jest (`jest-expo`) | Node v26.12.0 | HTTPS enforcement in `staging`/`production`, cleartext HTTP rejection, log redaction of tokens/cookies/passwords/OTPs/emails, file size/MIME/path-traversal sanitization (`envAndSecurity.test.ts`, 7 tests) | **PASS** |
| `UNIT-AUTH-02` | Local Jest (`jest-expo`) | Node v26.12.0 | `ps_refresh` cookie parsing/clearing, `credentials: 'omit'`, `SecureStore` persistence & rotation, single-flight 401 refresh mutex, 401 session-expired cleanup, logout cookie forwarding, `X-Idempotency-Key` upload preservation (`apiClientAndAuth.test.ts`, 5 tests) | **PASS** |
| `UNIT-SEC-03` | Local Jest (`jest-expo`) | Node v26.12.0 | URL-encoding of SQL metacharacters in search queries, 403/409/429/500 error code preservation, timeout/abort handling (`securityAndContract.test.ts`, 3 tests) | **PASS** |
| `UI-ROLE-04` | Local Jest + RNTL v14 | Node v26.12.0 | `PearlSplash3D` static fallback & skip accessibility, `UploadProofScreen` non-credit claim disclaimer, Resident/Treasurer/Admin navigation isolation, forced password change gate, Onboarding routing (`roleMatrixAndScreens.test.tsx`, 7 tests) | **PASS** |
| `STATIC-05` | `tsc --noEmit`, `expo lint`, `expo-doctor` | macOS host | TypeScript strict check: 0 errors; ESLint: 0 errors, 0 warnings; `expo-doctor`: 20/20 passed | **PASS** |
| `SCA-06` | `npm audit --omit=dev` | macOS host | 0 critical, 0 high vulnerabilities (26 moderate transitive in `css-what`, `glob`, `minimatch` via `react-native-svg`/Expo tooling) | **PASS (with note)** |
| `LIVE-API-07` | Production HTTPS (read-only) | `https://pearlsociety-tyvu.onrender.com/api/v1` | `GET /health` -> 200 UP; `GET /health/ready` -> 200 UP (`database: UP`); `GET /public/societies` -> 200 (`Pearl Heights`, id `60001`). No destructive or write tests run against production | **PASS** |
| `REL-SIGN-08` | `assembleRelease` (`1.0.0`, code `1`) | `apksigner` / `aapt2` (SDK 36.1.0) | Signed with RSA-2048 release keystore (`CN=Pearl Society Release`), APK Signature Scheme v2 verified; `allowBackup=false`, `usesCleartextTraffic=false`, `SYSTEM_ALERT_WINDOW` removed | **PASS** |
| `EMU-SMOKE-09` | Exact Release APK | Android 16 (API 36.1, `emulator-5554`) | Clean `adb install`, cold launch (`630ms`), production UI verified (no `LOCAL` badge), `Admin / Treasurer` portal switch verified; upgrade `adb install -r` (`575ms`); zero crashes/leaks in `logcat` | **PASS** |

---

## 4. OWASP MASVS / MASTG Checklist Summary

- **Storage (`MASVS-STORAGE`):** `ps_refresh` stored only in `expo-secure-store` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`); `access_token` kept in memory only; `android:allowBackup="false"`; WebView `CookieManager` bypassed via `credentials: 'omit'`; downloaded private proofs cached temporarily in app-private cache and deleted on modal close.
- **Network (`MASVS-NETWORK`):** `usesCleartextTraffic="false"` in `AndroidManifest.xml`; `env.ts` throws on `http://` in `staging`/`production`.
- **Auth (`MASVS-AUTH`):** Admin/treasurer forced password change enforced before portal access; single-flight refresh mutex prevents token replay collisions; expired/revoked refresh clears all secure storage.
- **Platform (`MASVS-PLATFORM`):** Only `MainActivity` is exported; `SYSTEM_ALERT_WINDOW`, `RECORD_AUDIO`, `READ_CONTACTS`, and location permissions are blocked; `X-Request-Id` and log redaction active.
- **Known Limitations:**
  - Live authenticated staging end-to-end flows (OTP email login, proof upload, bank CSV/PDF import, approval) could not be exercised without a staging backend instance and synthetic test accounts (production backend was not mutated per Section 3 hard boundaries).
  - Certificate pinning is not configured (relies on Android system CA + HTTPS/HSTS) to allow future Render/domain certificate rotation without bricking tester APKs.
  - Bulk/desktop-heavy setup workflows include a clear route to the Pearl Society web portal.

---

## 5. Tester Release APK & Handoff Package

- **Artifact Path:** `mobile/releases/pearl-society-v1.0.0-release.apk` (excluded from Git via `mobile/.gitignore`)
- **Size:** ~82 MB (`82M`, multi-ABI universal release APK: `armeabi-v7a`, `arm64-v8a`, `x86`, `x86_64`)
- **SHA-256 Checksum:** `eb780a818502af8cc262ca9fa4b72ede44f5f0c336f0f67d3825627d413fd11b`
- **Application ID:** `in.pearlsociety.app`
- **Version:** `1.0.0` (`versionCode: 1`)
- **Build Date:** 2026-12-19
- **Target / Min Android SDK:** `minSdkVersion 24` (Android 7.0) / `targetSdkVersion 36` (Android 16)
- **Signing Certificate:** `CN=Pearl Society Release, O=Pearl Society, L=Mumbai, ST=Maharashtra, C=IN` (SHA-256: `36:F8:26:C7:56:CA:BE:20:73:A4:41:98:47:8D:2D:05:DA:4E:6E:32:45:11:9E:CE:86:40:E6:42:1E:73:FB:BF`)
- **Configured API:** `https://pearlsociety-tyvu.onrender.com/api/v1` (TLS enforced; note Render free-tier cold starts may take ~30–45s on the very first request after idle)

### 5.1 Tester Install & Upgrade Instructions
1. Verify checksum before installing:
   `shasum -a 256 pearl-society-v1.0.0-release.apk` -> `eb780a818502af8cc262ca9fa4b72ede44f5f0c336f0f67d3825627d413fd11b`
2. On Android device, enable **Install unknown apps** for your file manager/browser (or install via USB `adb install pearl-society-v1.0.0-release.apk`).
3. To upgrade from a previous release APK signed with the same key, install directly or run `adb install -r pearl-society-v1.0.0-release.apk`. (If upgrading from an older debug-signed build, uninstall first.)

### 5.2 Test Account Process
- **Resident:** Tap **Resident -> Resident Sign Up**, select your society, enter flat number and email, verify the 6-digit OTP, then await Admin membership approval (or sign in with an existing approved resident account via Email OTP or Password).
- **Admin / Treasurer:** Tap **Admin / Treasurer**, select the society, enter provisioned email & password, and verify the 6-digit email OTP. Temporary passwords require immediate change on first login.

### 5.3 Feedback Template
- **Tester Name / Role:** (Resident / Treasurer / Admin)
- **Device & Android Version:** (e.g., Pixel 7, Android 15)
- **APK Version:** `1.0.0 (1)`
- **Screen / Action:**
- **Expected vs Actual:**
- **Screenshot / Timestamp (no passwords or OTPs):**

### 5.4 Uninstall / Rollback Steps
- Long-press the **Pearl Society** icon -> **App info** -> **Uninstall** (or `adb uninstall in.pearlsociety.app`), then install the prior signed APK if rolling back. Removing the app wipes Android Keystore `SecureStore` session entries cleanly.
