# RAKSHA: Final Independent Security, Privacy, Reliability and Zero-Additional-Cost Production Readiness Audit

| | |
|---|---|
| Date | 13–14 December 2026 (IST) |
| Branch | `audit/final-independent`, fast-forwarded into `main` and pushed on 14 Dec with the owner's approval |
| Starting commit | `175fcae` (fix(auth): open straight on sign-in when signed out) |
| Final code commit audited | `af9311e` (this report is committed on top; documentation only) |
| Scope | Repository, local builds, Firebase emulators, one physical Android phone over USB (debug and a release-like build), the live project's Cloud Functions logs |
| Live changes (owner approved on 14 Dec: "u do which all u can") | 1) Cloud Functions deployed with the C-1/H-1/M-1 fixes. 2) Deny-all rules deployed to the unused Firestore database. 3) Hosting redeployed (legal pages v3). 4) Artifact Registry cleanup policy checked: already set (1 day), no change. Nothing else in the live project was changed; the ₹100 budget was not touched |
| Not done | Google Play submission, billing changes, Authentication settings, external pentest, load tests against production, bulk SMS, any legal review by a lawyer |

**Summary.** The most serious finding was live, not theoretical. From the 12 December deploy until 14 December (~18:56 UTC on 13 Dec), **neither Cloud Function worked in production**. SOS push notifications to contacts were not sent, and the server-side safe-walk backstop failed every minute with `admin.database is not a function`. The cause was that firebase-admin 14 removed the API the functions used. It is fixed, tested against a real database emulator, and **deployed**. The live log has shown no error since the deploy; before, there was one every minute. A real end-to-end push on phones is still NOT RUN (M1, M37).

The second most important finding is financial. **Phone verification SMS is the only cost that grows quickly with users** (about ₹6 per SMS). It is also the main abuse risk: Google's default ceiling of 3,000 SMS per day is about ₹18,500 per day, and a budget does not stop spending.

---

## A. Verdicts

| Area | Verdict | Why |
|---|---|---|
| **Emergency reliability** | CONDITIONAL GO | C-1 deployed; no errors in the live log since. CONDITIONAL on the physical-device cases M1–M39, all NOT RUN (section E), above all M1 (push to a closed app) and M37 (server missed-check-in). |
| **Security** | CONDITIONAL GO | Rules are tight and tested (DB 61 tests, Storage 7 tests). Fixed today: PIN hash (H-2), FileProvider scope, R8. Open: the phone number is a real sign-in method (S-13), App Check not enforced, no external pentest. |
| **Privacy** | CONDITIONAL GO | Clips can now be deleted in the app, and the Privacy Policy and Terms (v3) describe what the app really does. Open: retention is enforced only when the app opens (now stated honestly); clip links stay valid until the clip is deleted; reviewed by this audit only, not by a lawyer. |
| **Stability** | GO (code) / CONDITIONAL (devices) | All automated suites pass on the final commit (section D). Release build with R8 verified on one phone. OEM battery behaviour not tested. |
| **Financial sustainability** | CONDITIONAL GO | Idle cost is about ₹0 a month. Up to ~500 users at normal use stays within the ₹100 budget. Beyond ~1,000 sign-ups a month, SMS alone exceeds ₹100. Free-trial billing account must be upgraded before 13 Mar 2027 or the project stops (F-4). |
| **Google Play submission** | NO GO today | Needs: the 12-tester × 14-day closed test, the foreground-service (location) declaration with video, the Data safety form, target API 36 from 31 Aug 2026, and the M-cases. |

---

## B. Findings

Severity: CRITICAL / HIGH / MEDIUM / LOW / INFO. Cost label per fix: FREE, FREE WITH QUOTAS, EXISTING USAGE-BASED, PAID, UNKNOWN COST.

### Fixed on this branch (each with a regression test)

| ID | Severity | Finding | Fix | Commit | Test | Cost of fix |
|---|---|---|---|---|---|---|
| C-1 | **CRITICAL (live)** | Both Cloud Functions crash in production. Live logs (read-only): `checkSafeWalks` failing every minute with `admin.database is not a function`; `notifyIncomingAlert` uses the same calls. Cause: firebase-admin ^13 → ^14.6.0 (commit cf36150, deployed 12 Dec) removed the namespaced API. Effect: **no SOS push to a contact whose app is closed; no server-side missed-check-in alert.** | Use the modular API (`getDatabase`, `getMessaging`, `getAuth`). | a34cfd7 | `functions/test/wiring.test.js` loads the real firebase-admin; `functions/test-emulator/realdb.test.js` runs both functions against the database emulator | FREE (no new resources) |
| H-1 | HIGH (latent) | Even with C-1 fixed, the safe-walk claim transaction never fired. Firebase first runs a transaction with the local cache (null); the code aborted on null. Emulator run: 121 walks checked, 0 fired. | Return `null` on an empty local value so Firebase retries with the server value. Emulator after fix: 121 checked, 1 fired, alert sent. | a34cfd7 | Fake transaction now behaves like Firebase; emulator test | FREE |
| M-1 | MEDIUM | A day of already-fired walks (kept 24 h, sorted first) could fill the 100-walk query and push a new missed check-in out of the run. | Paged query (`startAfter` cursor), up to 10 pages per run. | a34cfd7 | "a day of already-fired walks cannot crowd a new missed check-in out" | EXISTING USAGE-BASED (a few more DB reads per minute only when >100 walks are due; ≈0 at current scale) |
| H-2 | HIGH | Safety PIN stored as one SHA-256 of a public string + 4–6 digits: a copied value is brute-forced offline in under a second. | PBKDF2-SHA-256, 210,000 rounds, random 16-byte salt; on Android sealed with an HMAC key generated inside the Android Keystore (new `RakshaPinKey` plugin), so a copied value is useless off the phone. Old values still work and are upgraded when typed. Measured: **88 ms per check** on the test phone. SOS and Call 112 never need the PIN. | 05252f5 | 5 new unit tests (`tests/unit/pin.test.ts`), `PinKeyPluginTest` (2), on-phone plugin call | FREE |
| L-1 | LOW | A new safe walk could not be recorded for the server while an old fired walk was still kept (rules allow re-arming only an active walk), e.g. a walk started from another phone. The new walk silently had no server backstop. | On that refusal, remove the old record and write again. | b632504 | e2e "a new walk is still recorded for the server when an old fired one is waiting for clean-up" | FREE |
| P-1 | MEDIUM (privacy promise) | The Privacy Policy keeps clips "until you delete it or your account", but there was no way to delete a clip. | Profile → Edit profile → **Evidence clips**: shows how many are stored; "Delete all my clips" with confirmation. Deleting also revokes every shared link, including links held by former contacts. Translated into all 6 languages (machine-assisted, needs native review like the others). | b632504, c1f127a | e2e `evidence-clips.spec.ts`: red SOS records a clip, it is listed, deleted, its link stops serving it | FREE WITH QUOTAS (1 list request when the screen opens, 1 delete per clip; Storage Class A/B operations) |
| S-10 | MEDIUM | Release build not shrunk or obfuscated. | R8 `minifyEnabled` + `shrinkResources`, `proguard-android-optimize.txt`; `-dontwarn` for the auth plugin's unused Facebook classes. APK 8.9 MB → 4.9 MB. New `releaseCheck` build type (release + debug key) used to call every plugin on a real phone after shrinking: RakshaPinKey, RakshaSettings, RakshaEmergency, RakshaDeviceAuth, FirebaseAuthentication, PushNotifications, App, Haptics, SystemBars all worked; no crash in logcat; cold start 997 ms. | 8d6053d | Android build + on-phone check | FREE |
| P-2 | MEDIUM | Found by the final regression: the slower PIN check (H-2) cleared the PIN box when it finished, so digits typed during the check were lost and the button stayed disabled. | PIN box read-only while a PIN is checked (lock screen and "I'm safe" dialog). | 64460d6 | e2e PIN lockout test (failed before, passes now) | FREE |
| L-2 | MEDIUM (legal accuracy) | Privacy Policy implied a server deleted messages/alerts on schedule (it happens when the app opens); did not say how to delete clips; PIN wording out of date. Terms did not say "call 112" or warn that a hidden SOS can show a camera indicator. | Privacy Policy and Terms v3 (14 Dec 2026); versions bumped so every account accepts the new wording. Deployed to Hosting. | 43e978a | e2e consent tests (44 passed) | FREE |
| L-3 | MEDIUM (live) | An unused Firestore database exists in the project; its rules were unknown. | Deny-all `firestore.rules` deployed. Not deleted (deletion is permanent; an empty database costs nothing). | af9311e | Rules compiled and released | FREE |
| S-11 | LOW | FileProvider shared all external storage and the cache (`path="."`). | Only `getExternalFilesDir(Pictures)`, the one folder Capacitor uses. | 8d6053d | Build; the app has no file inputs | FREE |

### Open (not fixed here: each needs a decision, an approval, or a phone)

| ID | Severity | Finding | Recommendation | Cost label | Needs |
|---|---|---|---|---|---|
| F-1 | **RESOLVED** (was HIGH) | Raksha no longer sends any SMS (commit 77a5311, deployed 14 Dec): sign-up verifies email only. Region policy was also already India only. | Turn off the Phone sign-in provider in Firebase Console so the API itself cannot send SMS (see Addendum). |
| F-2 | **RESOLVED** (was MEDIUM) | S-13: phone numbers are no longer linked; a number linked by an earlier build is unlinked when the app opens (e2e test). | With the Phone provider off, a still-linked number cannot be used to sign in. |
| F-3 | MEDIUM | App Check not enforced. Enforcing on RTDB today would break the native REST writes during SOS (FirebaseRest, WalkFire, StopDelivery send no App Check token). | Register Play Integrity; send App Check tokens from the native REST paths; monitor "unverified requests" for 2+ weeks; enforce Storage first, then RTDB, then Auth. **Do not enforce before the native paths are verified on a phone.** | FREE (App Check); Play Integrity FREE WITH QUOTAS (10,000/day standard) | Your approval; device tests |
| F-4 | HIGH (continuity) | Billing account is a Free Trial ending **13 Mar 2027**. If not upgraded to a paid account, Google stops the project's resources (30-day grace, then deletion): Auth SMS, Functions and Storage would stop. | Upgrade the billing account to a paid account before 13 Mar 2027 (Console → Billing). Keep the ₹100 budget emails. Do not add automatic disabling (it would cut off emergencies). | EXISTING USAGE-BASED | You |
| F-5 | MEDIUM | Retention (alerts 30 days, messages 90 days) is enforced only by the client when someone opens the app (S-12). Clips have no retention period. | Proposal only (per your instruction not to choose a period): a daily scheduled function deleting expired alerts/messages; clip retention to be decided with legal advice. | EXISTING USAGE-BASED (1 more scheduler job: 2 of 3 free per billing account; reads/deletes within free tiers at current scale) | Your decision + approval |
| F-6 | MEDIUM | Clip links are tokenised URLs: valid until the clip is deleted, also for someone removed as a contact. Deleting is now possible in-app (P-1). | Option A (FREE): also delete the clip when the alert is stopped + N days. Option B: issue short-lived signed URLs through a callable (EXISTING USAGE-BASED). Option C: Firestore mirror with cross-service rules (adds a new product: needs approval). | as stated | Your decision |
| F-7 | RESOLVED | Artifact Registry image storage. | A cleanup policy (delete images older than 1 day) was already set in asia-southeast1; confirmed 14 Dec. | FREE | — |
| F-8 | LOW | Duress / hidden SOS records 10 s with the camera; Android shows a camera privacy indicator an abuser could notice. | Now disclosed in the Terms (v3). Consider audio-only for hidden SOS. | FREE | Decision |
| F-9 | INFO | Deleting an account removes the consent log with it. The Privacy Policy already says consent records are kept "until you delete your account", so it matches. Keeping proof of consent longer would need a separate path. | Decide only if you want to keep proof after deletion. | FREE | — |
| F-10 | LOW | `evidenceUrl` must start with `https://firebasestorage.googleapis.com/`, so it can point to an object in another Firebase project. Only the alert's own sender can write it. | Also require the project's bucket name in the URL. | FREE | — |
| F-11 | LOW | `SCHEDULE_EXACT_ALARM` is denied by default on Android 14+; walks then use inexact alarms (tested before: B9 PASS) plus the server backstop (C-1). | Keep the in-app prompt; check M32. | FREE | Device test |
| F-13 | INFO | `localhost` must stay an authorised domain: the Android app runs at `https://localhost` inside its WebView. Removing it (an earlier recommendation) would break sign-in. | Keep it. | — | — |
| F-12 | INFO | One run of the new clip test found the delete button "not stable" while an SOS was running; a measured re-run showed the button fixed in place. Not reproduced. | Keep the e2e test; watch for flakes. | — | — |

---

## C. Cost

### Verified prices (official pages, read 13 Dec 2026)

| Service | Free allowance | Price after | Source |
|---|---|---|---|
| Realtime Database | 1 GB stored; 10 GB/month downloaded | US$5/GB stored; US$1/GB downloaded | firebase.google.com/pricing |
| Cloud Storage (Mumbai, asia-south1) | **None** (Always Free applies only to us-central1/us-west1/us-east1) | Standard ~US$0.02/GB-month (US$0.000027397/GiB-hour); Class A US$0.005/1,000; Class B US$0.0004/1,000; egress to Asia US$0.12/GB | cloud.google.com/storage/pricing |
| Cloud Functions (2nd gen) | 2M invocations; compute and 5 GB egress free tiers | per use | firebase.google.com/pricing |
| Cloud Scheduler | 3 jobs per **billing account** | US$0.10/job/month | cloud.google.com/scheduler/pricing |
| Phone auth SMS, India | first 10 SMS/day not billed (Identity Platform page) | **US$0.07 per SMS** | cloud.google.com/identity-platform/pricing |
| FCM, App Check | free | — | firebase.google.com/pricing |
| Play Integrity | 10,000 standard requests/day | quota increase on request | developer.android.com |
| Hosting | 10 GB stored, 360 MB/day transfer | per GB | firebase.google.com/pricing |
| Artifact Registry | 0.5 GB per billing account | ~US$0.10/GB-month | cloud.google.com/artifact-registry/pricing |

**Exchange rate assumption: ₹88 = US$1.** Not verified; Google bills in INR at its own SKU prices.

### Monthly cost estimate (INR)

Assumptions per user per month. **Low:** 0.5 MB database download, no clips, 5% of users are new sign-ups at 1.2 SMS each. **Normal:** 2 MB, 0.05 red-SOS clips (1.5 MB, viewed by 3 contacts), 10% new at 1.3 SMS. **High:** 8 MB, 0.3 clips, 30% new at 1.5 SMS (re-sends, number changes). Artifact Registry is ≈₹0 (cleanup policy confirmed, F-7). Functions, Scheduler (1 job), FCM, Hosting and database storage stay inside free allowances in every row.

| Users | Low | Normal | High |
|---|---|---|---|
| 0 | ₹0 | ₹0 | ₹0 |
| 10 | ₹0 | ₹0 | ₹0 |
| 50 | ₹0 | ₹0 | ₹1 |
| 100 | ₹0 | ₹0 | ₹1 |
| 500 | ₹0 | ₹1 | ₹7 |
| 1,000 | ₹0 | ₹2 | ₹939 (SMS ₹924) |
| 5,000 | ₹0 | ₹2,168 (SMS ₹2,156) | ₹14,643 (SMS ₹12,012, DB ₹2,558) |
| 10,000 | ₹1,848 (SMS ₹1,848) | ₹7,023 (SMS ₹6,160, DB ₹839) | ₹32,014 (SMS ₹25,872, DB ₹5,995) |

These are estimates, not guarantees. The number of users never guarantees zero cost. What drives the bill is **sign-ups needing SMS**, then **database downloads** above 10 GB/month. **Abuse scenario:** SMS pumping at the default 3,000/day cap ≈ ₹18,500/day (F-1).

Idle load measured from code: `checkSafeWalks` runs every minute (≈43,200 invocations/month, 256 MiB, max 1 instance): about 2% of the free invocation allowance, and an empty query downloads almost nothing. `notifyIncomingAlert` runs once per alert per contact (max 3 instances).

### Final cost declaration

1. **Does any change in this audit add a paid service?** No.
2. **Does any change enable a new billable product?** No.
3. **Was Identity Platform enabled?** No.
4. **Were live Firebase settings, rules or budgets changed?** With your approval on 14 Dec: Cloud Functions code deployed, deny-all Firestore rules deployed, Hosting redeployed. No settings, Auth configuration, billing or budget changed.
5. **Was anything deployed, pushed or published?** Yes, with approval: the three deploys above, and `main` pushed to GitHub. Nothing submitted to Google Play.
6. **Was the ₹100 budget modified?** No.
7. **Was any automatic service-disabling added?** No.
8. **New recurring cost from the code changes?** ≈₹0. Paged walk query: more reads only when >100 walks are due in one minute. Clip screen: 1 list request per open, 1 delete per clip.
9. **One-time cost of the deploys?** ≈₹0: Cloud Build within its free minutes; old images removed by the existing 1-day cleanup policy; Hosting upload within the free 10 GB.
10. **Cost of the open recommendations?** F-1, F-3, F-4, F-8, F-10: FREE. F-2: within free Functions quota. F-5: a second scheduler job (free up to 3 per billing account). F-6 option C: new product, needs approval.
11. **Largest cost driver?** Phone-verification SMS at US$0.07 each.
12. **Largest financial risk?** SMS abuse up to the 3,000/day cap. Budgets do not cap it (F-1).
13. **Is zero cost guaranteed at any user count?** No. Storage in Mumbai has no free allowance, so even a few clips cost a few paise.
14. **Billing continuity?** The free-trial billing account must be upgraded before 13 Mar 2027 (F-4).
15. **Were prices verified, not assumed?** Yes: Mumbai Storage, Scheduler, SMS (India), Artifact Registry and Firebase allowances were read on official pages on 13 Dec 2026. **Live billing (checked 14 Dec):** December cost so far ₹0.42 before credits, ₹0.00 after; welcome credit ₹27,732 unused; trial ends 13 Mar 2027. **Not verified:** INR rate, and whether SMS region policy needs Identity Platform.

---

## D. Final regression (commit `af9311e`)

Run 14 Dec 2026, 00:38–00:55 IST, Node v25.8.1, on commit `af9311ee3df349955879303429c136be219a0523`. Logs: `audit/final-logs/`. Every command exited 0.

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm run test:unit` | 89 / 89 passed |
| Database rules | `npm run test:rules` (emulator) | 61 / 61 passed |
| Storage rules | `npm run test:storage` (emulator) | 7 / 7 passed |
| Cloud Functions logic | `npm run test:functions` | 30 / 30 passed |
| Cloud Functions on a real database | `npm run test:functions-db` (emulator, new) | 3 / 3 passed |
| Browser end-to-end | `npm run test:e2e` (emulators + Chromium) | 86 passed, 3 skipped (opt-in visual tests), 0 failed, 14.1 min |
| Type check | `npx tsc --noEmit` | 0 errors |
| ESLint | `npx eslint .` | 0 problems |
| Dependencies | `npm audit` (app and functions) | 0 vulnerabilities in each |
| Web build, Capacitor sync | `npm run build`, `npx cap sync android` | OK |
| Android unit tests | `gradlew testDebugUnitTest --rerun-tasks` | 36 / 36 passed (incl. new PinKeyPluginTest) |
| Android lint | `gradlew lintDebug` | 0 errors, 22 warnings (same as baseline) |
| Builds | `assembleDebug`, `bundleRelease`, `assembleReleaseCheck` | debug APK 8.9 MB; release AAB 5.1 MB (R8); releaseCheck APK 4.9 MB |

Total automated tests: **315 passed, 3 skipped, 0 failed** (baseline at `175fcae`: 263 passed, 3 skipped).

An earlier full run on `64460d6` found the PIN-input bug P-2. It was fixed and the whole run repeated. The live functions log was also checked after the deploy: no errors since ~18:56 UTC on 13 Dec, versus one every minute before.

---

## E. Physical-device testing

Run on one Android phone over USB on 13 Dec 2026:

| Case | Result |
|---|---|
| Signed out → app opens straight on sign-in, no home-screen flash (debug build) | PASS (screenshots) |
| Release-like build (`releaseCheck`, R8 on) installs and starts | PASS (cold start 997 ms, no crash in logcat) |
| Every native plugin answers after R8 (RakshaPinKey, RakshaSettings, RakshaEmergency, RakshaDeviceAuth, FirebaseAuthentication, PushNotifications, App) | PASS |
| PIN key: stable output, different for different input, rejects bad input; one full PIN check | PASS, 88 ms |

**NOT RUN** (each needs one or two real phones and, for some, a Play-signed build):

| ID | Case | Status |
|---|---|---|
| M1 | Normal SOS (contact's app closed): first real check of the deployed push | NOT RUN |
| M2 | Screen locked during SOS | NOT RUN |
| M3 | App in background | NOT RUN |
| M4 | Force-stop mid-alert | NOT RUN |
| M5 | Reboot mid-alert | NOT RUN |
| M6 | Airplane mode at trigger | NOT RUN |
| M7 | Mobile data only / Wi-Fi only | NOT RUN |
| M8 | Weak network | NOT RUN |
| M9 | GPS off | NOT RUN |
| M10 | Location permission denied | NOT RUN |
| M11 | Approximate location only | NOT RUN |
| M12 | Notification permission denied (contact) | NOT RUN |
| M13 | Battery saver / low battery | NOT RUN |
| M14 | Contact uninstalled the app | NOT RUN |
| M15 | Hidden calculator SOS | NOT RUN |
| M16 | Shake countdown | NOT RUN |
| M17 | Volume up ×5 | NOT RUN |
| M18 | Duress PIN (now also with the new PIN format) | NOT RUN |
| M19 | PIN lockout | NOT RUN |
| M20 | Safe walk while on another screen | NOT RUN |
| M21 | Safe walk with app closed | NOT RUN |
| M22 | Evidence clip (record, contact plays it, delete from Profile) | NOT RUN |
| M23 | Sign out during alert | NOT RUN |
| M24 | SMS verification on a Play-installed build | NOT RUN |
| M25 | Account deletion | NOT RUN |
| M26 | Dark mode, large text, TalkBack | NOT RUN |
| M27 | Low-end device performance (incl. PIN check time) | NOT RUN |
| M28 | Siren | NOT RUN |
| M29 | 30-minute SOS, screen locked, walking outdoors; battery drain | NOT RUN |
| M30 | SOS on an aggressive-OEM phone (Xiaomi/Oppo/Vivo), default battery settings | NOT RUN |
| M31 | Same with "background restricted": setup checklist flags it | NOT RUN |
| M32 | Walk alarm with app swiped away, exact alarms off and on | NOT RUN |
| M33 | Reboot mid-SOS: resume notification, contact notice, reopen resumes | NOT RUN |
| M34 | Airplane mode during SOS 5 min: newest location only, no duplicate | NOT RUN |
| M35 | Revoke location in Settings mid-SOS | NOT RUN |
| M36 | Two phones, same account: SOS on one, stop on the other | NOT RUN |
| M37 | Walk missed with phone switched off: server alert arrives (function now deployed) | NOT RUN |
| M38 | Play-signed build: FGS notification, lock-screen content, exact-alarm prompt | NOT RUN |
| M39 (new) | Upgrade from the current Play/debug build: an old PIN still unlocks and is upgraded | NOT RUN |

---

## F. Done on 14 Dec with approval, and what is still yours

**Done:** functions deployed (C-1); Firestore locked (L-3); Hosting redeployed with legal v3 (L-2); Artifact Registry policy confirmed (F-7); `audit/final-independent` fast-forwarded into `main` and pushed.

**Still yours (I cannot or should not do these):**

1. **Upgrade the billing account to a paid account in early March 2027, before 13 Mar** (F-4). Not done now on purpose: while on the trial Google cannot charge anything even under abuse, and the unused credit carries over when upgrading. Without the upgrade Google stops the project, including SMS sign-up and the safe-walk backstop. Console → Billing → Overview → Upgrade.
2. ~~SMS region policy~~: checked in the console on 14 Dec, already Allow India only. The sign-up quota is at its default (100/hour per IP). Fraud Defense (reCAPTCHA SMS defense) was left off: it needs reCAPTCHA Enterprise, a separately billed product.
3. Run the phone tests M1–M39 (section E), starting with M1 and M37 now that the functions are live.
4. Decisions, when you are ready: S-13 phone claim (F-2), App Check rollout (F-3), clip-link option (F-6), retention (F-5).
5. Postal address in `lib/legal.ts`. It is optional while an email contact is given, and is hidden while empty. Add one only if you are comfortable publishing it.
6. Lawyer review: not possible within budget. This audit compared both documents with the app's real behaviour (L-2), but it is not legal advice.

Nothing in this report claims that Raksha cannot be breached. It records what was tested, on which commit, and what was not.

## Addendum, 14 Dec 2026: email-only verification (commit 77a5311)

Reason: SMS was the only cost that grows with users (about ₹6 per sign-up) and the main abuse risk, and Raksha is free.

- **What changed:** sign-up asks for name, email and password only. Database rules, Storage rules and the safe-walk function require a verified email (no phone claim). The native SMS plugin (`@capacitor-firebase/authentication`) is removed. "Change mobile number" is removed from Edit profile. A number linked by an earlier build is unlinked on the next app start.
- **Safety:** unchanged. Nobody receives alerts unless they accept a request. The SMS backup still uses the numbers contacts saved themselves (sent from the phone's own SMS app, at the person's normal rates).
- **Legal:** Privacy Policy, Terms and Security statement are now v4 (`2026-12-14-v4`) and say no own mobile number is collected; every account accepts the new versions again.
- **Regression on 77a5311 (14 Dec, 01:21–01:36 IST), all exit 0:**
  - unit 87/87 (the 2 tests for the deleted number checker removed with it);
  - rules 61/61, storage 7/7, functions 30/30, functions-db 3/3;
  - e2e 77 passed, 3 skipped (SMS tests replaced by "asks for no number and sends no SMS", "no mobile section", "old linked number is removed");
  - tsc 0, eslint 0, npm audit 0 vulnerabilities (both);
  - Android tests 36/36, lint 0 errors / 22 warnings;
  - AAB 3.7 MB (was 5.1 MB), releaseCheck APK 4.8 MB.
- **On the phone (releaseCheck build):** sign-up shows no mobile field, the SMS plugin is not present, cold start 1.2 s, no crash.
- **Deployed:** database rules, Storage rules, functions, hosting. Live /privacy and /delete-account show the new wording.
- **Cost table:** the SMS column is now ₹0 at every user count. What remains is database download above 10 GB/month and clip storage.
- **You must upload a new AAB.** The AAB already in Play review still asks for SMS verification.

