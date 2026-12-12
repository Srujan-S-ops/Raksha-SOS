# Final release readiness: Raksha

Date: 12 Dec 2026 · Branch `audit/production-readiness` (from `main` @ 762d6cb) · **Nothing committed, deployed, published or declared.**

## Verdict: **NO GO** for a public production release
**CONDITIONAL GO for a closed or internal testing track** once the conditions below are met.

Your rule was that any unresolved critical or high issue, critical SOS failure, or unverified essential emergency workflow blocks release. Two things block it now:
1. **F-12 (High, unresolved):** there is no native foreground or background service. When the phone is locked, Raksha is in the background for long, or the app is killed, the sender's live location and delivery retries pause or stop, and so do safe-walk timers. The app tells users this, but the gap remains. Fixing it is an architectural change that needs your approval (a native Android foreground service of type `location`, plus the Play declaration and video).
2. **The essential emergency workflows are unverified on a real device:** push on a locked phone (M1), location with the screen locked or in the background (M2/M3), force-stop or reboot mid-alert (M4/M5), airplane mode with the SMS fallback (M6), and SMS verification on a Play-signed build (M24). These were tested only in a browser against emulators. Passing automated tests does not make Raksha secure or reliable on phones.

All Critical findings, and three of the four High ones, are fixed and covered by tests that pass.

## Summary counts
| | Count |
|---|---|
| Files reviewed | 159 (148 tracked + 11 new); see FILE_REVIEW_CHECKLIST.md |
| Findings | 28 (F-01…F-29; F-28 was not used) |
| Critical | 1 (1 fixed) |
| High | 4 (3 fixed, **1 open: F-12**) |
| Medium | 9 (7 fixed; 2 need your console action: F-20 App Check, F-26 budget / Blaze trial end) |
| Low | 9 (5 fixed; F-18 revoke the Gemini key; F-23 and F-27 product decisions; F-29 residual) |
| Informational | 5 (F-19, F-21, F-22, F-24, F-25) |
| Automated tests executed | 137 cases: **136 passed, 0 failed, 1 skipped** (opt-in screen tour) |
| Manual device tests | 28 written, **0 executed** (no device) |
| Code coverage | Not measured |
| npm audit (root / functions) | 0 / 0 vulnerabilities (was 6 high in the root) |

## Conditions before a closed or internal testing track
1. Approve and deploy the hardened `database.rules.json` and `storage.rules`, and the updated function, using the steps in FIREBASE_SECURITY_REPORT.md → "Deployment instructions". First check that every existing user has a verified email **and** a phone number.
2. Revoke the Gemini API key in `.env.local` and delete the line (F-18).
3. Sign the AAB with your upload key and turn on Play App Signing. Add the Play signing SHA-1/SHA-256 to Firebase so SMS verification works (M24).
4. Set up Firebase Storage in the console if evidence clips are wanted (M22).

## Conditions before a public production release
1. Resolve F-12: either build the foreground location service (needs your approval; Play declaration and video), or show with M2/M3 on 3 or more phones exactly how long sharing lasts with the screen locked. Then make sure the store listing, Terms and in-app text promise no more than that.
2. Run MANUAL_TESTING_CHECKLIST.md M1–M28 on at least 3 phones (one low-end, one with aggressive battery saving), using the 12-tester, 14-day closed test. Fix anything that fails.
3. Turn on App Check (Play Integrity) and enforce it for Database, Storage and Functions after monitoring (F-20). Restrict the web API key to the Firebase APIs and the Android app (F-19). Turn on Email Enumeration Protection (F-24).
4. Budgets and alerts in Google Cloud (they don't cap spending). Plan for the Blaze trial ending 13 Mar 2027, when push stops without billing (F-26).
5. Submit the Data safety form with location (including accuracy and time), audio/video, contacts' names and numbers, messages and the FCM token. You submit it; nothing was submitted for you.
6. Decide on F-23 (show the requester's Safety ID on contact requests) and F-27 (volume-up ×5 with no countdown).

## What was fixed (details in FIXES_AND_CHANGES.md)
- The SOS screen reports only what the server confirmed: sending, sent ("delivered to Raksha"), partial, failed with retry, and seen from the contact's own receipt. It no longer claims "sent" up front (F-01).
- The database and storage rules require a verified email and phone for every action that reaches another person (F-02). Evidence uploads are locked down (F-11).
- Safe walk fires from any screen (F-03). An SOS raised before contacts load, or across a restart, reaches everyone (F-04). Double triggers are blocked (F-05).
- PIN fixes: PINs are saved under the right account (F-06), and wrong guesses lock out while the duress PIN still works (F-07).
- Push is rate-limited and robust (F-08). Location writes are throttled (F-09) and carry their accuracy and age (F-10).
- Signing out during an alert notifies contacts (F-13). The siren no longer stutters (F-14). Emulator code is gone from the release bundle (F-15). Device-transfer backup is excluded (F-16). The vulnerable grpc-js version is overridden (F-17).

## Evidence
Logs are in `audit/logs/`. The final ones are `*-final.log`, `e2e-full-final.log`, `gradle-bundleRelease.log`, `build-final.log` and `cap-sync-final.log`. The register is TEST_CASE_REGISTER.md. Other reports: SECURITY_AUDIT_REPORT, FIREBASE_SECURITY_REPORT, SOS_RELIABILITY_REPORT, FUNCTIONAL_TEST_REPORT, PERFORMANCE_REPORT, PLAY_STORE_READINESS_REPORT, MANUAL_TESTING_CHECKLIST, FILE_REVIEW_CHECKLIST and AUDIT_PROGRESS.
