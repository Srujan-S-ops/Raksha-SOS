# Firebase security report

**Nothing was deployed.** The corrected rules are in the repo and were tested on the local emulators only (fake project `demo-raksha`).

## Services in use

| Service | Used | Notes |
|---|---|---|
| Authentication | Yes | Email+password, phone linked by SMS (web: reCAPTCHA; Android: native SDK with Play Integrity). Email verification link. |
| Realtime Database | Yes | All app data. Rules: `database.rules.json`. |
| Cloud Firestore | No | Comes with the `firebase` package but is never imported. |
| Storage | Yes (code); **not set up in the console yet** (per LAUNCH-CHECKLIST) | Evidence clips. Rules: `storage.rules`. |
| Cloud Functions | Yes | `notifyIncomingAlert` (RTDB onValueCreated, asia-southeast1). `ai-chat.js` exists but is **not exported** (not deployed). |
| Cloud Messaging | Yes | Android push via `@capacitor/push-notifications`. |
| App Check | **No** | Not initialised in the client; not enforced. |
| Hosting | Yes | Static site and legal pages, with security headers in `firebase.json`. |
| Analytics | No | Not in code. |

## Database rules: review of each rule

Default deny at the root (`.read/.write: false`). Changes are marked **NEW**.

| Path | Read | Write | Validation |
|---|---|---|---|
| `users/$uid` | owner | owner, **delete only** (account deletion) | `$other: false` (no unknown children such as `role`) |
| `…/profile` | owner | owner | `name` string 1–60, nothing else |
| `…/consent` | owner | owner | `terms` ≤20, `adult === true`, `acceptedAt === now` (server time) |
| `…/contacts/$c` | owner | owner | not self; name 1–60; phone `^[+0-9 ()-]{0,20}$`; `addedAt <= now` |
| `…/incomingAlerts/$id` | owner; **NEW: the sender, only for alerts they wrote and only while still linked** | owner: delete, or edit without changing `fromUser`. Sender: **NEW: verified account** + linked + `fromUser === auth.uid` + can't take over others' alerts | required fields; alertId = key; level/status enums; name 1–60; timestamp ≤ now+60 s; location lat/lng ranges; **NEW: `accuracy` 0–100000, `at` ≤ now+60 s**; evidence URL must be Firebase Storage; **NEW: `seen` writable only by the receiver** |
| `…/messages/$id` | owner | owner: delete. Sender: **NEW: verified** + linked + create only + `senderId === auth.uid` | text ≤500, type enum, etc. |
| `…/blocked/$b` | owner | owner | not self; name; time |
| `…/pushTokens/$t` | owner | owner | key ≤64; token 21–4096; platform enum; `updatedAt === now` |
| `contactRequests/$to/$from` | `$to` (list) or `$from` (own) | `$from`: create (**NEW: verified**, not blocked) or delete; `$to`: delete | fromName 1–60, timestamp |
| `links/$receiver/$sender` | receiver (list) or sender (own) | receiver: grant (**NEW: verified**) or revoke; sender: delete only | name, acceptedAt |
| `rateLimits` | never | never (Admin SDK only) | — |

"Verified" means the ID token has `email_verified == true` and a `phone_number`. That matches what the app's `/verify` screen already required, now enforced on the server. Owner-only writes (profile, consent, own deletion) stay open to unverified accounts, so sign-up and "delete an account that never verified" still work.

### Requirement checklist
- Access denied by default ✔ · Unauthenticated users get nothing ✔ · No cross-user private reads or writes ✔
- Contacts and live location only for accepted contacts, revocable at any time (enforced even in the middle of an alert) ✔
- Guardians get the minimum: they can't read the sender's contacts, phone numbers, inbox or tokens ✔ (test)
- No admin or role fields can be created ✔ · Ownership fields bound to `auth.uid` and the path ✔
- Type, structure, allowed fields, size and values validated ✔ · Collection listing and bulk extraction refused ✔
- Revoked access: writes, reads and location updates refused immediately ✔
- Storage: owner-only, verified, file name tied to an alert, `video|audio/webm|mp4`, 1 B–15 MB, no overwrite ✔
- Functions: re-check the link with the Admin SDK before pushing; ignore stopped, self, malformed or old alerts; rate limit ✔
- Admin SDK use: only the push function (reads link and tokens, removes dead tokens, writes the rate limiter). No user-controlled paths beyond `{uid}` and `fromUser`, which the rules already validated ✔
- App Check ✘ (not configured) · Service-account least privilege: **not verifiable** (no console access)
- Dev/prod separation: tests use `demo-raksha` emulators only. Release bundles now contain no emulator wiring ✔. A real staging Firebase project does not exist (recommended).
- No temporary development rules remain ✔

## Test results (emulators)

| Suite | Command | Result | Log |
|---|---|---|---|
| Database rules, before the audit | `npm run test:rules` | 23/23 pass | `audit/logs/baseline-rules.log` |
| Database rules, after | `npm run test:rules` | **48/48 pass** | `audit/logs/rules-final.log` |
| New tests against the *original* rules | (same file, original rules) | **6 fail** (the 6 new controls), 42 pass | `audit/logs/rules-against-original.log` |
| Storage rules, after | `npm run test:storage` | **7/7 pass** | `audit/logs/storage-final.log` |
| Storage tests against the original rules | — | **3 fail** (overwrite; type/name/size; unverified) | `audit/logs/storage-against-original.log` |
| Push function (fakes) | `npm run test:functions` | **13/13 pass** | `audit/logs/functions-final.log` |

Scenarios covered: unauthenticated; the correct user; a different user; an accepted contact; a revoked contact; a blocked contact; another linked sender; field tampering (`fromUser`, `senderId`, `alertId`, `seen`, roles); unauthorised create, update and delete; collection queries; invalid and oversized data; unicode; direct SDK access that skips the UI.

## Deployment instructions (after your approval)

1. Read the rule diff: `git diff main -- database.rules.json storage.rules`.
2. **Check before deploying**: every existing user must have both a verified email *and* a phone number, or they can no longer send alerts, requests or messages (the app already blocks unverified users at `/verify`, so normally this is everyone). In the Firebase console → Authentication → Users, check for accounts without a phone number.
3. Deploy the rules: `firebase deploy --only database,storage --project safety-for-women-762c5`. Storage must be set up in the console first (LAUNCH-CHECKLIST).
4. Deploy the function: `firebase deploy --only functions --project safety-for-women-762c5`.
5. Ship the app update at the same time. Older app versions still work with the new rules (the new location fields are optional, and `seen` is only written by the receiver), but they won't show delivery status.
6. Roll back by redeploying the previous files: `git show main:database.rules.json > /tmp/r.json` and deploy that.

## Console actions only you can do
- **App Check**: register the Android app with Play Integrity and the web app with reCAPTCHA Enterprise; monitor first, then enforce on RTDB, Storage and Functions. Needs a small client change (`initializeAppCheck`, plus the Capacitor App Check plugin for native). Not done because it needs your console access and a decision.
- **API key restrictions** (Google Cloud → Credentials): restrict to the Firebase APIs, with Android app restrictions (package and SHA-1) and an HTTP-referrer key for the web.
- **Auth settings**: turn on Email Enumeration Protection; set the SMS region policy to India only (cuts SMS-pumping fraud); check SMS quotas.
- **IAM**: make sure only owners have Editor/Owner, and that the functions' runtime service account has no extra roles.
- **Budget**: budget alerts at, for example, ₹100/₹500/₹1000. Remember they don't cap spending. Keep `maxInstances`. Before 13 Mar 2027, move off the free trial or Functions stop.
- **RTDB backups**: consider daily backups (Blaze).

---

# Phase 2 update (12 Dec 2026)

**The native implementation needs no weaker rules.** The native service authenticates as the user with a normal Firebase ID token and writes only what the app could already write. Every Phase 2 rule change *narrows* access.

## Rule changes (database.rules.json; tests: `tests/database.rules.test.mjs`, 59/59)
| Path | Before | Now | Why |
|---|---|---|---|
| `users/$uid/incomingAlerts/$id` (receiver) | Could rewrite the whole alert if `fromUser` was kept | Delete only, plus the new `seen` child (boolean, own inbox, alert must exist) | Receipt integrity; receiver can't alter status, level or location (F-30) |
| `…/alertId` | Any string | `^alert_[A-Za-z0-9]{20,64}_[0-9]{10,16}$` and must start with `alert_{fromUser}_` | Binds IDs to the sender; shared deterministic walk IDs (F-33) |
| `…/location` | Any time | Only while the alert's `status` is `active` | A late or queued write can't re-add location after stop (F-32) |
| `users/$uid/activeSos` (new) | — | Owner only; `alertId` (own prefix), `level`, `startedAt`, optional `hidden`, `source` (`app`/`server`); nothing else | Multi-device and server-sent alert adoption |
| `safeWalks/$uid` (new, top level, `.indexOn: deadline`) | — | Owner read. Owner write only if verified; status `active`; deadline ≤ 6 h ahead; grace ≤ 5 min; destination ≤ 60; owner may delete | Server-side walk check (functions/safeWalk.js) |

**Compatibility with installed app versions:** the `main` build already uses `alert_{uid}_{ms}` IDs, writes location only on active alerts, and never wrote `seen`. It keeps working under the new rules. Old builds won't write `safeWalks` (no server backstop for them) or `activeSos` (no multi-device sync).

## Verification requirement: who could be blocked, and the onboarding plan
The rules require a verified email **and** a phone number on the *sender* for anything that reaches another person (alerts, messages, contact requests and accepts, walks). That is right for abuse prevention, but it must never surprise a user during an emergency. Where it could block a legitimate user:
1. **Existing accounts** created before verification was enforced (no phone, or unverified email).
2. **A user who changes email** (back to unverified until they click the new link).
3. **New users when SMS is unavailable** (quota, region policy, carrier issues), who can't finish sign-up.
4. A user whose ID token is older than their verification: they keep the old claim until the token refreshes (≤1 h; the app forces a refresh after verifying).

The app already applies the requirement **during onboarding**:
- `/verify` blocks the rest of the app until both are done.
- The new setup checklist shows emergency readiness on Home before any emergency: contact accepted, location, camera and mic, email verified, notifications, on-time alarms, background allowed.
- **Call 112** and **SMS backup** use the phone's own dialer and SMS app, so they work without Firebase, with no rules involved. The SOS screen shows them whenever nothing was delivered (F-01).

**Migration before deploying the rules (in this order):**
1. **Measure.** Read-only, from your machine with an Admin SDK service account (not run by the audit):
   ```js
   // node count-unverified.js  — reads Auth only, changes nothing
   const admin = require('firebase-admin'); admin.initializeApp();
   let next, total = 0, noPhone = 0, noEmail = 0;
   do { const r = await admin.auth().listUsers(1000, next); next = r.pageToken;
        for (const u of r.users) { total++; if (!u.phoneNumber) noPhone++; if (!u.emailVerified) noEmail++; } } while (next);
   console.log({ total, noPhone, noEmail });
   ```
2. **Ship the app update first** (verification gate plus readiness checklist), via a closed testing track, then production.
3. **Notify** the users from step 1 in the app and by email: "Finish verification so your SOS reaches your contacts."
4. **Deploy the rules** once the count from step 1 is close to zero, or after a stated date. Re-run step 1 just before.
5. **Watch** RTDB "denied" metrics and Auth SMS failures for a week. Roll back the rules if legitimate denials appear (step 6 of the deployment instructions above).

## Updated deployment instructions (only after your approval; nothing was deployed)
1. Do the migration steps above.
2. `firebase deploy --only database,storage --project safety-for-women-762c5`
3. `firebase deploy --only functions --project safety-for-women-762c5`. This deploys `notifyIncomingAlert` (updated limiter) **and the new `checkSafeWalks`**, which creates one Cloud Scheduler job (every minute, asia-southeast1). Requires Blaze. Scheduler is free for up to 3 jobs per billing account.
4. Release the Android build (native service) only after the Play foreground-service declaration is accepted (PLAY_STORE_READINESS_REPORT.md).
5. Rollback: redeploy the previous rules and functions from `main` (`git show main:database.rules.json`), and `firebase functions:delete checkSafeWalks --region asia-southeast1`.

## Phase 2 console checks (owner)
- Authentication → Phone → **test phone numbers list must be empty** in production (they create real `phone_number` claims without an SMS).
- **SMS region policy:** allow India only. SMS pumping is the largest abuse cost (BILLING_AND_COST_ESTIMATE.md).
- **API key:** restrict by API (Identity Toolkit, Secure Token, RTDB, Storage, FCM registration). An Android-app restriction can't be the only control, because the WebView's JS SDK sends no Android certificate headers. The native REST calls send the same key.
- **Secure Token API** must stay enabled; native token refresh uses `securetoken.googleapis.com`.
- **IAM:** the functions' runtime service account needs RTDB admin (default) and **Firebase Auth read** (`checkSafeWalks` calls `getUser`). No other roles.
- **Storage lifecycle:** delete `evidence/` objects after N days. This also limits old download URLs (F-22).
