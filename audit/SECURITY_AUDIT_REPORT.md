# Security audit report: Raksha

Date: 12 December 2026 · Branch `audit/production-readiness` (base `main` @ 762d6cb)
Scope: the whole repository (Next.js static web app, Capacitor Android shell, Firebase Realtime Database / Storage rules, Cloud Functions, build and release configuration).
Method: manual code review of every source file (see FILE_REVIEW_CHECKLIST.md), attacker-style tests that talk straight to the Firebase emulators, bypassing the UI, plus a dependency and git-history scan. Guides used: OWASP MASVS v2 (STORAGE, CRYPTO, AUTH, NETWORK, PLATFORM, CODE, RESILIENCE, PRIVACY), OWASP Mobile Top 10 (2024), OWASP API Security Top 10 (2023).

**Limits.** No penetration test of the live project was done, by design. Live Firebase console settings (App Check, IAM, API-key restrictions, budgets, Auth settings) were **not** visible and are listed as unverified. Passing tests does not mean Raksha is secure; see "Residual risks".

## Architecture and data flows

```
Android app (Capacitor WebView, https://localhost) / website (Firebase Hosting)
  └─ Firebase JS SDK ──► Firebase Auth (email+password, phone linked by SMS)
                    ├──► Realtime Database (asia-southeast1)  ◄─ database.rules.json
                    │      users/{uid}/{profile,consent,contacts,blocked,pushTokens}   owner only
                    │      users/{uid}/incomingAlerts/{id}   written by accepted senders
                    │      users/{uid}/messages/{id}         written by accepted senders
                    │      contactRequests/{to}/{from}       written by {from}
                    │      links/{receiver}/{sender}         consent, written by {receiver}
                    ├──► Storage evidence/{uid}/…  ◄─ storage.rules
                    └──► (onValueCreated) Cloud Function notifyIncomingAlert ──► FCM ──► contact's phone
  Third parties from the client: OpenStreetMap tiles/embeds, Overpass API (safe places), YouTube (nocookie), maps.google.com links.
  Local storage on the phone: Safety PIN hashes, active alert state, settings, dismissed alerts.
```

There is no custom backend API. The "API" is the Firebase database and storage surface, so the security rules are the only authorisation layer for users' data. The audit assumed the attacker has a valid account, a modified client and direct REST/SDK access.

## Findings by severity

| ID | Severity | Finding | Status |
|---|---|---|---|
| F-01 | **Critical** | SOS screen said "SOS sent" and "N contacts are receiving your live location" straight away, whatever the server answered. Failed writes were only logged to the console. | Fixed |
| F-02 | **High** | Email and phone verification were enforced only in the UI. An account made through the Auth REST API (no SMS, no email link) could send contact requests, accept, alert, message and upload. | Fixed (rules) |
| F-03 | **High** | Safe walk: the missed-check-in SOS fired only while the Safe walk screen was open. | Fixed |
| F-04 | **High** | An SOS raised before contacts finished loading (e.g. right after opening the app) went to nobody, silently. After a restart mid-alert, contacts whose write was lost were never retried. | Fixed |
| F-12 | **High (residual)** | No native background or foreground service: sender location and delivery pause or stop when the phone is locked, Raksha is in the background for long, or it is killed. Safe-walk timers pause the same way. | Disclosed in the app; **not fixed** (architectural, needs approval) |
| F-05 | Medium | Race: two triggers in the same moment (e.g. shake countdown plus volume keys) could start two SOS alerts. | Fixed |
| F-06 | Medium | A Safety PIN saved before sign-in finished loading was stored under an empty key. The app said "saved", but the PIN was never asked for. | Fixed |
| F-07 | Medium | No limit on wrong Safety PIN attempts (4 digits can be guessed on a grabbed phone). | Fixed (lockout; duress PIN always works) |
| F-08 | Medium | Push spam and cost: an accepted contact could create unlimited alerts, giving unlimited pushes. The function had no error handling. | Fixed (6 pushes per sender per receiver per 10 min, fails open) |
| F-09 | Medium | Live location was written on every GPS fix (about 1 per second) to every contact, wasting Firebase writes and battery. | Fixed (every 5 s at most if moved 25 m, heartbeat every 60 s) |
| F-10 | Medium | Contacts could not tell how old or how approximate a location was. | Fixed (accuracy and server time) |
| F-11 | Medium | Evidence clips could be overwritten (the emulator showed `allow update: if false` does not stop an overwrite), with any file name, any audio/video subtype, from unverified accounts. | Fixed (rules) |
| F-20 | Medium (unverified) | App Check is not enforced (by the checklist, and none is referenced in code). Modified clients and scripts with a valid account can reach Database, Storage and Functions. | Owner action |
| F-26 | Medium (operational) | Budget alerts are not spending caps. The Blaze free trial ends 13 Mar 2027 and Cloud Functions (push) stop with it. | Owner action |
| F-13 | Low | Signing out during an alert (including a duress-hidden one) silently froze the contacts' map. | Fixed (contacts get a notice; the alert stays active) |
| F-14 | Low | Contact's siren stopped and restarted on every re-render (each location update); unmount cleanup used stale state. | Fixed |
| F-15 | Low | Test-only emulator wiring (`127.0.0.1`, `appVerificationDisabledForTesting`) shipped as dead code in the release bundle. | Fixed (flag inlined at build) |
| F-16 | Low | Android 12+ device-to-device transfer was not excluded (`allowBackup=false` doesn't cover it). | Fixed (`dataExtractionRules`) |
| F-17 | Low | `npm audit`: 6 high, all from `@grpc/grpc-js` 1.9.16 inside Firestore (unused, and only runs on servers). | Fixed (override to 1.14.7; `npm audit` = 0) |
| F-18 | Low | `.env.local` (git-ignored, never committed, not in the bundle) holds a live Gemini API key in a `NEXT_PUBLIC_` variable. Any future reference would ship it to every user. | **Owner action: revoke and remove** |
| F-23 | Low | Contact requests show a requester-chosen name (could say "Police"); the requester's Safety ID isn't shown. | Open (recommendation) |
| F-27 | Low | Volume-up ×5 sends a red SOS with no countdown (accidental path). WebViews rarely deliver volume keys, so it is mostly inert. | Open (documented) |
| F-29 | Low | An accepted contact can still write unlimited messages and alerts to the database (pushes are now limited). The receiver can remove or block them. | Residual |
| F-19 | Info | Firebase web API key in source and `google-services.json`: public by design. | Restrict the key in Google Cloud |
| F-21 | Info | PIN stored as SHA-256(uid + PIN), 4–6 digits: offline brute force is trivial with root access to app data. Device-local by design. | Accepted |
| F-22 | Info | Evidence download URLs keep working for contacts after access is revoked, until the clip is deleted. | Documented |
| F-24 | Info | Sign-up reveals whether an email is registered (`email-already-in-use`). | Turn on Email Enumeration Protection |
| F-25 | Info | `minifyEnabled false`: the app logic is JavaScript in assets, so R8 adds little. Not a rejection risk. | Accepted |

Details for every fixed item (problem, impact, files and lines, fix, tests) are in FIXES_AND_CHANGES.md.

## Checklist against the requested attack classes

| Attack class | Result | Evidence |
|---|---|---|
| Authentication bypass | Verification bypass found and fixed (F-02). Everything except legal pages needs auth. | rules tests "verified accounts only" (4) |
| Authorization bypass / broken access control / IDOR | No path lets a user read or write another user's private data. Senders can read back only alerts they wrote, while still linked. | 48 rules tests, e2e "strangers cannot…" |
| Privilege escalation, role or ownership tampering | No roles exist. Unknown fields rejected everywhere (`$other: false`). `fromUser`, `senderId`, `alertId` are bound to auth and key. | rules tests "roles", "impersonate", "fabricate" |
| Injection / XSS | React escapes output. Only one `dangerouslySetInnerHTML` (a static theme script, no user data). No `eval`; the calculator uses its own parser. URLs in alerts are limited to `https://firebasestorage.googleapis.com/`. `sms:` and `tel:` numbers are character-limited. | code review; rules tests reject `javascript:` URLs |
| Insecure endpoints | Only Firebase over HTTPS. Release builds block cleartext (`usesCleartextTraffic=false`; HTTP only for 127.0.0.1 in debug). | manifest review |
| Session hijacking / token theft / replay | Firebase ID tokens (1 h, auto-refreshed). The WebView isn't debuggable in release (Capacitor default). Push data carries only an alert ID. Old alerts (>1 h) don't cause pushes. | functions tests |
| User impersonation | Alert and message names come from the receiver's saved name (`links/…/name`), never the payload. | e2e "Mom", functions test |
| Hardcoded secrets | None in tracked files or git history (73 commits scanned). Firebase config is public by design. Gemini key only in the ignored `.env.local` (F-18). | `git log -p` scan |
| Sensitive data exposure / insecure logging | Logs carry error codes only. No location, phone numbers or names in `console`, in push payloads or in function logs. | grep, functions test |
| Insecure local storage | PIN hashes, alert state and settings in WebView localStorage (app-private). Backup and device transfer now excluded. | F-16 |
| Unencrypted transmission | All HTTPS/WSS. | — |
| Rate limiting / brute force / OTP abuse | Firebase Auth throttles logins and SMS (plus reCAPTCHA or Play Integrity). Resend cooldowns 30 s / 60 s in the UI. PIN lockout added. Push limit added. | F-07, F-08 |
| Dependency / supply chain | `npm audit`: 0 (app), 0 (functions). Lockfiles committed. | audit/logs/npm-audit-* |
| Modified app builds / reverse engineering | The JS bundle is readable (normal for WebView apps). No secrets in it. Without App Check, a modified client is limited only by the rules (F-20). | — |
| Account enumeration | Login and password reset don't reveal accounts. Sign-up does (F-24). Safety IDs are random 28-char UIDs and can't be listed. | unit test, rules "bulk extraction" |
| Emergency contacts, phone numbers, location | Contacts' phones live under the owner's node (owner-only). Location only goes inside alerts to accepted contacts. Revocation is enforced server-side, mid-alert too. | rules tests "after B removes access…" |

## Credentials needing attention
- **Gemini API key in `.env.local`**: revoke it in Google AI Studio or Cloud, then delete the line. It isn't in git or the bundle today. (Not done by the audit: rotation needs your approval.)
- **Firebase web API key**: no rotation needed (public). Restrict it to the Firebase APIs, the Android package `com.raksha.sos` with its SHA certificates, and the hosting domain.
- No service-account keys, keystores or `.p12`/`.pem` files are tracked or in history. Keystores are git-ignored.

## Residual risks
1. **Background reliability (F-12)** is the largest remaining risk. It needs real-device testing, and probably a native foreground location service (with the Play declarations and a video) if live tracking with the screen locked is a product promise.
2. Without App Check, scripted abuse by verified accounts is possible within the rules (cost, spam towards people who accepted them).
3. Push delivery depends on FCM, Android battery optimisation and the contact's notification permission. The app shows "delivered to Raksha", never "delivered to the phone", and "seen" only from the contact's own receipt.
4. A determined attacker with physical access and root can read local data (PIN hashes, alert state).

---

# Phase 2 update (12 Dec 2026)

**F-12 is now Fixed (native foreground service, alarms, server walk check), verified on the Android emulator only.** Physical-device verification is outstanding. Android limits that no app can overcome are listed in NATIVE_ANDROID_ARCHITECTURE.md (F-42).

## New findings
| ID | Severity | Finding | Status | Test |
|---|---|---|---|---|
| F-31 | **High** | Push rate limit shared one bucket across levels. A few orange or yellow alerts from the sender used it up, and the red SOS that followed got no push. | Fixed: red has its own budget (12 / 10 min / pair) | functions tests |
| F-30 | Medium | The receiver could rewrite their whole copy of an alert (status, level, location) while keeping `fromUser`. That meant receipts and states shown to the sender could be falsified. | Fixed: receiver may only delete or set `seen` | rules "phase 2" |
| F-32 | Medium | A late or queued location write could re-add location to a stopped alert. | Fixed: rules accept location only while `status=='active'` | rules, e2e, emulator B6 |
| F-34 | Medium | Stopping an SOS left the last location in every contact's copy indefinitely. | Fixed: stop writes `location:null` | e2e, emulator A7 |
| F-35 | Medium | No retention: alerts and messages were kept forever. | Partly fixed: client sweep (alerts 30 d, messages 90 d). Server-side job and clip lifecycle recommended. | e2e |
| F-36 | Medium | Native: the distance filter suppressed fixes while stationary, so the 60 s heartbeat never ran. Contacts couldn't tell "standing still" from "phone gone". | Fixed | emulator A6 |
| F-37 | Medium | Native: Capacitor `getLong` silently replaced int-sized values with the default, so the walk grace was always 30 s. | Fixed (`Validation.wholeNumber`) | JVM test, emulator C1 |
| F-33 | Low | Alert IDs were free-form (not bound to the sender). | Fixed: `alert_{uid}_{digits}` enforced | rules |
| F-38 | Low | Account deletion didn't end a running alert, remove the safe-walk record, or stop the native session. | Fixed | tsc / review |
| F-41 | Low | The receiver's push notification is `public` on the lock screen and names the sender. | **Open** (product decision) | — |
| F-43 | Low | The SMS backup goes to the number the user typed for a contact; it isn't verified. A typo sends location to a stranger. | **Open** (recommend confirming numbers in setup) | — |
| F-39 | Low | Two phones on one account pressing SOS in the same instant can create two alerts (the pointer is last-writer-wins). | Residual | e2e (sequential case passes) |
| F-40 | Info | `phone_number` proves SMS receipt at verification time, not current ownership (SIM recycling). Console test numbers bypass SMS. | Documented; owner check | — |
| F-42 | Info | Force-stop, reboot (no background location), permission revocation, power-off: Android stops on-device sharing. | Documented; mitigations in place | emulator B7, B10, C3 |

Re-audit details, receipts, phone ownership and push-suppression analysis: PRIVACY_ABUSE_AND_REAUDIT.md.

## Native layer security review
- Raksha's components are not exported. The plugin validates every input. Endpoints are fixed; emulator endpoints are refused in release builds.
- Refresh token: KeyStore AES-GCM, stored only while needed, `user_id` checked against the session (emulator D6, D7; JVM tests).
- No rule weakening: the native code writes through the same rules with the user's ID token.
- No new permissions beyond FGS location, exact alarm (user-granted), and boot completed. No background location, SMS or call permissions.
- Release bundle inspected: not debuggable, cleartext off, no emulator endpoints, only the public web API key.
