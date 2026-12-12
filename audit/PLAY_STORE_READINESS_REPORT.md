# Google Play readiness report

Sources: Android developers "Target API level requirements" and Play Console Help 11926878, both read on 12 Dec 2026. Both say new apps and updates must target **API 36** from 31 Aug 2026 (extension to 1 Nov 2026, now passed). Other items are from the repo and current Play policy as summarised in docs/LAUNCH-CHECKLIST.md. Policy pages change; re-check in Play Console when submitting.

| Item | Status | Notes |
|---|---|---|
| Target API | ✅ `targetSdkVersion 36`, `compileSdk 36` | Meets the API 36 requirement |
| Min SDK | ✅ 24 (Android 7.0) | |
| App ID / versioning | ✅ `com.raksha.sos`, versionCode 1, versionName 1.0 | Increase versionCode on every upload |
| Runtime permissions | ✅ Foreground only: location (coarse+fine), camera, mic, notifications, vibrate, internet, modify audio | Each is used and asked at runtime |
| Background location | ✅ Not requested | Consistent with the app, but see F-12 |
| Foreground service | ✅ None declared | Needed if you build background tracking (needs a declaration and a video) |
| SMS / call permissions | ✅ None | Uses `sms:` and `tel:` intents (no restricted permissions) |
| Notification permission (13+) | ✅ Asked after sign-in | |
| Exported components | ✅ App: only the launcher `MainActivity`. The merged release manifest also exports standard library components: Firebase Auth `GenericIdpActivity` and `RecaptchaActivity`, `FirebaseInstanceIdReceiver` (guarded by `c2dm.permission.SEND`), Play services `RevocationBoundService` (permission-guarded), `ProfileInstallReceiver` (guarded by `DUMP`). FileProvider is not exported | No deep links or custom intent filters of the app's own |
| Cleartext traffic | ✅ Off in release; debug allows only 127.0.0.1 and localhost | |
| Backup / data extraction | ✅ `allowBackup=false` plus `dataExtractionRules` (new) | |
| WebView debugging | ✅ Off in release (Capacitor default) | |
| Debug / test code in release | ✅ Emulator wiring removed from the release bundle (new); unfinished AI chat excluded from routes and functions | |
| Code shrinking | ⚠️ `minifyEnabled false` | Fine for Capacitor; optional |
| Release signing / AAB | ⚠️ No signing config in Gradle | `gradlew bundleRelease` **succeeded** on 12 Dec 2026 (`audit/logs/gradle-bundleRelease.log`). It produced `app-release.aab` (5.98 MB); `jarsigner -verify` says it is **unsigned**. Sign it with your upload key (Android Studio → Generate Signed Bundle), use Play App Signing, and back up the upload key |
| Privacy policy | ✅ In app and at `/privacy`; covers processors, retention, rights, children, deletion without the app | Keep hosting live |
| Account deletion | ✅ In app (Profile → Edit; also on /verify) and on the web at `/delete-account` | |
| Data safety form | ⚠️ To submit | Declare: name, email, phone (own), contacts' names and phone numbers, precise location, audio/video (evidence), messages, device ID (FCM token). Encrypted in transit, deletable, not sold. **New:** location accuracy and time are stored with alerts (same category) |
| Third-party SDKs | ✅ Firebase (Google), OpenStreetMap / Overpass, YouTube nocookie | Disclosed in the policy |
| Ads / advertising ID | ✅ None | Answer "No ads". The merged release manifest was checked: **no** `com.google.android.gms.permission.AD_ID` |
| Emergency claims | ⚠️ | Listing must say it does not replace 112 and doesn't guarantee delivery. **Avoid** "live location even when your phone is locked" unless M2 proves it |
| Target audience | ✅ 18+, with an age gate at sign-up | |
| Closed testing (new personal accounts) | ⚠️ 12 testers for 14 days | Use it to run MANUAL_TESTING_CHECKLIST |
| Play signing SHA in Firebase | ⚠️ | Needed for SMS verification on Play-installed builds |

## Rejection risks
1. A listing that over-promises (e.g. "always delivered", "works when locked") → deceptive-behaviour or metadata policy. Keep claims within SOS_RELIABILITY_REPORT's "cannot do" list.
2. A Data safety form missing location, audio/video or contacts' phone numbers.
3. A broken account-deletion URL or privacy URL (hosting must stay up).
4. If background location or a foreground service is added later without the declarations.

Nothing was submitted or declared on your behalf.
