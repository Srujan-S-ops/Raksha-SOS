# Security review: Raksha (13 December 2026)

Scope: the code on `feat/liquid-glass-redesign` (HEAD `caa91ba` plus the fix below), the release bundle, and the live Firebase and Google Cloud settings of `safety-for-women-762c5`.

- **Live project:** checked **read-only**. Nothing was deployed or changed. No accounts or data were created there.
- **Data tests:** all ran on the local emulators (project `demo-raksha`).
- **Previous audit:** this review follows the 12 December audit (`FINAL_RELEASE_READINESS.md`, `FIREBASE_SECURITY_REPORT.md`). It re-checks everything that changed since then.

## Verdict

**The app is not ready for a public release yet. It is ready for an internal or closed testing track** once the Play Console account is approved.

- **Security:** no Critical or High security problem is open. Nobody outside can read or change user data: the database, storage and functions refuse it, and that was tested both on the emulators and against the live project.
- **What blocks a public release:** not the security. It is:
  1. **Physical-device testing.** The emergency features (SOS on a locked phone, real GPS, push on a sleeping phone, real SMS) haven't been tested on real phones. The checklist is `MANUAL_TESTING_CHECKLIST.md`, M1–M38.
  2. **Play declarations:** the foreground-service (location) declaration with its video, the Data safety form and the content rating.
  3. **Billing (S-01, S-02):** the ₹100 spend cap on Cloud Run, and the free trial ending on 13 March 2027. Either can switch off SOS push notifications and the safe-walk backstop.
  4. **Translation review:** a native speaker should check the six languages.

## Are the keys visible to hackers?

| What | Where | Visible? | Risk |
|---|---|---|---|
| Firebase web API key (`AIzaSyC1gg…`) | app bundle, native code | Yes, by design | **None on its own.** Every Firebase app ships this key. It only names the project. Access is decided by the database and storage rules, which deny everything not allowed. The key is limited to 25 Firebase APIs. The paid AI APIs (Gemini API, Firebase AI Logic, Vertex AI) are **disabled**, so the key can't run up AI charges. |
| Firebase Android key (`AIzaSyByZL…`) | `google-services.json`, APK | Yes, by design | Same as above. |
| Gemini key | None in use | No | Not in the code, git history, app or bundle. The unused AI chat (screen and function) was deleted from the code on 13 Dec 2026; it was never deployed. |
| Service-account keys | none exist in the repository | No | Searched all 85 commits: no private keys. |
| Upload keystore and password | `android/raksha-upload.jks`, `android/keystore.properties` | No | Git-ignored, never committed (checked history). Not inside the APK or AAB. |
| Safety PIN | the phone only, salted SHA-256 | No | Never sent to the server. Excluded from backups and device transfer. |
| Sign-in session | the app's private storage | No | Backups are off (`allowBackup=false`, data extraction rules exclude everything). |

**Can the keys be "encrypted" in the app?** No app can hide a key the app itself must send. Hiding or encrypting the Firebase key would only slow an attacker down. The real protection is server-side:
- the rules (verified below);
- App Check, which lets only the genuine app talk to Firebase (S-03).

**Git history:** searched for keys, private keys, tokens and passwords. Three matches turned out not to be secrets: a `defineSecret` call, a placeholder in the launch checklist, and an emulator test code in a log.

## Can anyone break in or tamper with the data?

| Layer | Check | Result |
|---|---|---|
| Realtime Database rules | 61 rule tests on the emulator: other users, unverified accounts, forged senders, blocked users, bad values | **61 of 61 pass** |
| Same rules, live | Deployed rules fetched (read-only) and compared with the tested file | **Identical** |
| Live database, anonymous | Read `/`, `/users`, `/links`, `/contactRequests`, `/safeWalks`, `/rateLimits` with no sign-in | **All refused** |
| Storage rules | 7 tests; live rules compared in the console | **7 of 7 pass; identical** |
| Live storage, anonymous | List the evidence folder | **Refused (403)** |
| Firestore (unused) | Anonymous read | **Refused (403)** |
| Cloud Functions | 27 unit tests; deployed list read | **27 of 27 pass.** Only `notifyIncomingAlert` and `checkSafeWalks` are deployed. |
| Hosted web app | Security headers on both domains | HSTS, CSP (frame-ancestors, object-src, base-uri, form-action), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy all present |
| Dependencies | `npm audit` (app, dev tools, functions) | **0 known vulnerabilities** |

How the rules stop tampering:
- Every path is closed by default.
- A user can read only their own data.
- An alert or message can be written into someone's inbox only by a contact they accepted, from a verified account (email and phone), and only under that contact's own ID.
- Every field is type- and length-checked. Timestamps can't be set in the future.
- Rate-limit records can't be read or written by apps at all.
- Push notifications show the name the receiver accepted, never the name inside the alert.

### Live sign-in settings (read in the console)
- Providers: email/password and phone only.
- Email enumeration protection: on.
- Password policy enforced on the server: at least 8 characters, with a number.
- SMS sent only to India (+91), with a daily SMS cap of 1,000. No test phone numbers are configured.
- Sign-up quota: 100 per hour per IP address.
- Authorized domains: the two Firebase domains and `localhost` (S-07).

## Code review

Read in full, or diffed against the reviewed version, for everything that changed since 12 December. Search across all code for:
- HTML injection (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`);
- unsafe links and redirects;
- logging of personal data.

| Area | Result |
|---|---|
| HTML injection | Only one inline script, a fixed constant (theme start-up). No `eval`, no HTML built from user data. React escapes all text. |
| Links | `tel:` and `sms:` links use the user's own validated contact numbers. Maps embed only numbers. YouTube uses the no-cookie domain with fixed video IDs. |
| Logging | No `console.log` of personal data in the app. Function logs carry outcome codes only. |
| Password reset | A link emailed to the account's address; only that link sets a new password. The page gives the same answer for any email, so it can't be used to find accounts. The SMS route was removed (S-05). |
| Identity confirmation and fingerprint (new) | The native plugin only reports pass/fail. Android's BiometricPrompt does the check, bound to a hardware key. Falls back to the Safety PIN or the password. See S-04 (fixed). |
| App lock and PIN | Salted hashes. Lockout after 5 wrong tries, increasing. The duress PIN works during lockout. Reset requires the account password online. |
| Account deletion | Asks for the password again. Removes the user's data, evidence clips, links and requests in other people's records, and ends any live alert first. |
| Native layer | The emergency service, receivers and file provider are not exported. Native code sends the session only to Google's token service and Raksha's own database. Emulator addresses work only in debuggable builds. |
| Release bundle | Signed with the upload key (`jarsigner`: verified). Not debuggable. Plain-HTTP traffic blocked. No source maps, no `.env`, no keystore inside. The emulator branch is compiled to `false`. Target SDK 36. |

## Findings

| ID | Severity | Finding | Status |
|---|---|---|---|
| S-01 | **Medium** (availability) | A ₹100 monthly **spend cap on Cloud Run** ("Raksha spend cap 100 INR"). Cloud Functions run on Cloud Run. If the cap is reached (growth, or someone spamming alerts), Google pauses the functions until the next month. SOS push notifications and the server safe-walk backstop would stop. The SOS itself and in-app delivery keep working. | **Fixed (13 Dec 2026, owner's decision):** the spend-cap budget was deleted. The ₹100 monthly project budget stays and still emails at 50/90/100%. |
| S-02 | **Medium** (availability) | Billing is a **free trial ending 13 March 2027**. When it ends, Google stops the project's paid resources (functions, SMS beyond the free tier). | **Your decision:** upgrade to a paid billing account before launch. Billing identity verification is due 11 April 2027. |
| S-03 | **Medium** | **App Check is not set up** (no app registered; nothing enforced). The rules still protect all data. But scripts using the public key can create accounts, request SMS codes (limited by India-only, 1,000/day and reCAPTCHA or Play Integrity), and use storage within the rules. | Open since the last audit (F-20). Needs your console access: register Play Integrity, add the client code, monitor, then enforce. |
| S-04 | **Medium** (abuse) | **"Unlock with fingerprint or screen lock" was on by default.** It also accepted the phone's screen-lock PIN. Anyone who knows the phone's PIN (a partner or family member, a common risk for this app's users) could open Raksha and read alerts and contacts without the Safety PIN. | **Fixed (decided 13 Dec 2026).** Fingerprint or face only (Android strong biometrics; the phone's PIN, pattern or password is never accepted). Off until the owner switches it on, which asks for the Safety PIN. Switching it on ties a key in the phone's secure hardware to the fingerprints and faces enrolled at that moment; Android destroys the key when one is added, and Raksha then turns the option off and asks for the Safety PIN. Existing installs start with it off. Unit tests in `tests/unit/pin.test.ts` and `tests/unit/deviceAuth.test.ts`; the native prompt still needs a check on a physical phone. |
| S-05 | **Low–Medium** | **Password reset by SMS alone.** Whoever controls the number (for example after a SIM swap) can take over the account, and the user isn't told. | **Fixed (13 Dec 2026, owner's decision):** the SMS reset was removed; a password can be reset only with the link emailed to the account. `tests/e2e/forgot-password.spec.ts` rewritten first and seen failing. See S-13 for what remains. |
| S-06 | **Low** | An **evidence clip link** was shown if it started with `https://firebasestorage.googleapis.com/`. That host is shared by every Firebase project, so an accepted contact could point a clip at a bucket they own and learn the receiver's IP address when it played. | **Fixed in the app:** `isEvidenceUrl` (lib/sosLogic.ts) now accepts only Raksha's bucket, the sender's own folder and an alert file name. 4 new unit tests, written first and seen failing. Optional: the same check in the database rules (needs a deploy). |
| S-07 | Low | `localhost` is an authorized sign-in domain. It's only needed for local development. | Your decision: remove it before the public release. |
| S-08 | Low | An **empty, unused Firestore database** exists (asia-south1). It's locked (anonymous read refused). | Optional: delete it (destructive, needs your approval). |
| S-09 | Info | The hosted web app is older than the code (an older HSTS header value). Its security headers are all present. | Redeploy hosting with the next release, if you keep the web version. |
| S-10 | Info | Release code isn't shrunk or obfuscated (`minifyEnabled false`). No secrets are in the code, so this is not a security gap. Enabling R8 would make the app smaller but needs testing. | Optional. |
| S-11 | Info | The file provider (Capacitor's default) covers the whole external storage path. It isn't exported and no plugin uses it. | Optional: narrow it. |
| S-12 | Info | Still open from the last audit and unchanged: lock-screen text of an alert notification (F-41), confirming contacts' SMS numbers (F-43), evidence clip retention. | As before. |
| S-13 | **Low–Medium** | **The phone number is a sign-in method.** Each account's number is confirmed by SMS and linked to it, and Firebase lets that number sign in through its own API (not through Raksha's screens). Whoever controls the number (a SIM swap) could sign in that way, read what the account can read and change the password. Found while fixing S-05. | **Your decision, after launch:** closing it needs Identity Platform (an upgrade that can't be undone) with a sign-in blocking function, and a mail service for a "new sign-in" email. |

## Tests run for this review

| Suite | Where | Result |
|---|---|---|
| Unit tests | Node | 71 of 71 pass (includes 4 new evidence-link tests) |
| Database rules | Emulator | 61 of 61 pass |
| Storage rules | Emulator | 7 of 7 pass |
| Cloud Functions | Node with fakes | 27 of 27 pass |
| End-to-end | Emulators (Chromium) | 80 passed, 3 skipped (screenshot jobs), 2 failed: the computer went to sleep mid-run (`ERR_NETWORK_IO_SUSPENDED`; 90-second tests ran 13–18 minutes). Both failures rerun on their own: **2 of 2 pass**. |
| Live project | Read-only anonymous probes and console reading | as described above |
| Build | Local | Web build, Android sync, Android unit tests, signed release bundle, debug APK: all succeed. Debug APK installed on the test phone. |
| Physical device | — | **Not run.** The security review does not cover phone-specific behaviour. |

## Re-check after the fingerprint fix and AI-chat removal (13 Dec 2026, evening, commit e61b431)

All run from the same commit; emulator project `demo-raksha` for every test, nothing on live data.

| Check | Result |
|---|---|
| TypeScript, ESLint | clean |
| Unit tests | 79/79 |
| Cloud Functions tests | 27/27 |
| Database rules tests (emulator) | 61/61 |
| Storage rules tests (emulator) | 7/7 |
| End-to-end tests (emulator, browser) | 82 passed, 3 skipped (opt-in screenshot jobs) |
| Web build, `cap sync`, Gradle unit tests, debug APK, release AAB | ok |
| Secrets in tracked files and all git history | only the two public Firebase API keys; other matches are empty template lines and placeholders |
| Secrets in the shipped web bundle, APK and AAB | none; only the public Firebase keys; no source maps, `.env` or keystore; emulator flag compiled to `false` |
| Release AAB | `jarsigner`: jar verified (CN=Srujan S); not debuggable |
| Anonymous reads of live RTDB (`/`, users, links, contactRequests, safeWalks, rateLimits, rules) | all "Permission denied" |
| Anonymous Storage list, Firestore read | 403 |
| Hosting security headers | HSTS, CSP frame-ancestors, nosniff, X-Frame-Options DENY present |
| Gemini API, Secret Manager API | both off (Secret Manager was switched on by `firebase functions:secrets:get` at 19:59 and switched off again with the owner's approval) |
| Phone (iQOO I2127) | clean install of this build at 20:26; no manual tests run on it in this check |

Not covered here: the physical-device checklist M1–M38 (including the new fingerprint prompt), authenticated attacks against the live project, and open findings S-01, S-02, S-03, S-05, S-07 to S-12 above.

## S-01 and S-05 fixed (13 Dec 2026, late evening)

- **S-01:** the "Raksha spend cap 100 INR" budget (a spend cap on Cloud Run) was deleted in the Billing console with the owner's approval. The ₹100 monthly project budget is unchanged and still emails at 50, 90 and 100%. Nothing else in billing was changed.
- **S-05:** `/forgot-password` now only emails Firebase's reset link. The SMS code, the separate reset connection and `lib/passwordReset.ts` are removed, along with their 13 translated strings in each of the six languages. `tests/e2e/forgot-password.spec.ts` was rewritten first and all three tests failed against the old page (it opened on the SMS step).
- **S-13 (new):** found while fixing S-05; see the findings table.

| Check (emulator project `demo-raksha`) | Result |
|---|---|
| TypeScript, ESLint | clean |
| Unit tests | 79/79 (the translation test caught one leftover string, which was then removed) |
| Cloud Functions tests | 27/27 |
| `forgot-password.spec.ts` | 3/3 |
| Full end-to-end run | 81 passed, 3 skipped (opt-in tour and screenshot jobs), 1 failed: "the theme choice is kept after reopening" timed out at sign-up with the password box empty. Translation files were being edited during the run, and the dev server reloads changed code; on its own re-run `account.spec.ts` passed 14/14, that test included. |
| Database and Storage rules tests | not re-run (no rules changed) |

Not covered: the phone (no new build installed), and anything on the live project beyond the billing change above.

### Full re-run from 3cd708f (13 Dec 2026, late evening, emulators only, nothing edited during the run)

| Check | Result |
|---|---|
| TypeScript, ESLint | clean |
| Unit / Cloud Functions / Database rules / Storage rules | 79/79, 27/27, 61/61, 7/7 |
| End-to-end | 82 passed, 3 skipped (screen tour and two screenshot jobs, opt-in) |
| Web build, `cap sync`, debug APK, signed release bundle | ok; bundle `jarsigner`: verified; only the two public Firebase keys inside |
| Secrets in tracked files, git history, web build, APK, bundle | only the two public Firebase keys |
| Anonymous live reads (RTDB paths and rules, Storage list, Firestore) | all refused |
| Website pages for Play (home, privacy policy, account deletion) | HTTP 200; security headers present |
