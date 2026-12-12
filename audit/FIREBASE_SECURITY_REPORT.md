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
