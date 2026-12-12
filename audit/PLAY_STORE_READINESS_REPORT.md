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

---

# Phase 2 update (12 Dec 2026)

Sources read on 12 Dec 2026:
- Play Console Help 13392821 (foreground service declaration).
- Android developers "Foreground service types".
- Play Console Help 11926878 (target API).
- Play Console Help 14151465 (testing for new personal accounts).
- Android 14 behaviour change "Schedule exact alarms are denied by default" (via search results).

**The Play exact-alarm policy page could not be read**; that item needs your check in Play Console. Play Console's deadlines page lists a change dated **27 Jan 2027 removing geofencing as an approved FGS use case** (announced 15 Apr 2026). Raksha doesn't use geofencing.

## What changed in the manifest
New: `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`. From WorkManager and Firebase: `WAKE_LOCK`, `ACCESS_NETWORK_STATE`. Still **no** `ACCESS_BACKGROUND_LOCATION`, SMS, call log, or `USE_EXACT_ALARM`. Raksha's own service and receivers are `exported=false`.

## Submission checklist
| # | Item | Status / what to do |
|---|---|---|
| 1 | Target API 36 | ✅ compile/target 36 meets the 31 Aug 2026 rule |
| 2 | **Foreground service declaration** (App content → Foreground service permissions) | ⚠️ Declare type **location**, use case **"user-initiated location sharing"**. Describe it: "During an SOS the user starts, Raksha shares live location with the trusted contacts they chose, until they stop it." Impact if deferred: "Contacts lose the location of a person in danger." |
| 3 | **Demo video for the FGS** | ⚠️ Record: sign in → hold SOS → notification appears → lock the screen → contact's phone shows the location moving → "I'm safe now" → notification gone. Unlisted YouTube link. |
| 4 | Background location | ✅ Not requested. No declaration needed. Don't add it; that would need a separate declaration and much stricter review. |
| 5 | Exact alarms | ⚠️ `SCHEDULE_EXACT_ALARM` is asked for in-app with an explanation (walk screen, setup checklist) and is optional. On Android 14+ it is denied by default for new installs, and the app falls back to inexact alarms plus the server check. **Check whether Play Console asks for an exact-alarm declaration; the policy page wasn't read.** Don't use `USE_EXACT_ALARM`: it is meant for alarm-clock and calendar apps, and a safety check-in timer likely doesn't qualify. |
| 6 | Boot receiver | ✅ Used only to re-arm walks and notify; no auto-start of location |
| 7 | SMS / call permissions | ✅ None (intents only) |
| 8 | Prominent disclosure | ⚠️ The existing in-app location disclosure should add one sentence: "During an SOS, Raksha keeps sharing your location while your screen is locked or the app is closed, and shows a notification while it does." Show it before the location permission prompt. |
| 9 | Privacy policy | ⚠️ Add: native background sharing during SOS only; the safe-walk record stored on the server (deadline, destination, last location) until the walk ends or 24 h after firing; retention periods (30 / 90 days). |
| 10 | Data safety form | ⚠️ As before, plus: location collected **in the background during an active SOS** (precise; shared with contacts chosen by the user); approximate safe-walk destination text. Not sold; encrypted in transit; deletable. |
| 11 | Account deletion | ✅ In app and at `/delete-account`. Now also stops native sharing and removes walk records. |
| 12 | Emergency claims in listing | ⚠️ Allowed: "keeps sharing your location during an SOS, even with the screen locked." **Not allowed:** "works when the app is closed or force-stopped", "after reboot", "guaranteed delivery", "replaces 112/police". |
| 13 | Health / medical | ✅ Not a medical app |
| 14 | Target audience 18+ | ✅ |
| 15 | Signing | ⚠️ AAB built but **unsigned**. Sign with an upload key; enable Play App Signing; add the Play SHA-1/SHA-256 to Firebase (SMS verification). |
| 16 | Closed testing | ⚠️ New personal account: **≥12 testers opted in for 14 consecutive days** before production access. Use it for MANUAL_TESTING_CHECKLIST M1–M38. |
| 17 | versionCode | ⚠️ Increase it for every upload |

## Rejection risks (highest first)
1. **FGS declaration or video doesn't show the user starting the sharing**, or the notification isn't visible. The video must show the SOS hold and the notification.
2. **Listing or metadata over-promises** beyond Android's limits (force-stop, reboot, guaranteed delivery).
3. **Exact alarm**, if Play considers the use non-core. Fallback: remove `SCHEDULE_EXACT_ALARM` and rely on inexact alarms plus the server check, with slower walk alerts.
4. Data safety form missing background location during SOS, or audio/video.
5. Privacy policy or deletion URL unreachable.
6. A disclosure that doesn't mention locked-screen sharing.

Nothing was submitted or declared for you.
