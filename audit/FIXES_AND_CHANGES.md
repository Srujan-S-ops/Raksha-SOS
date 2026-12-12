# Fixes and changes

All on branch `audit/production-readiness`. Line numbers refer to the files as they are on this branch. "Tests" lists the automated tests that cover the fix; all were executed (see FUNCTIONAL_TEST_REPORT.md).

## F-01 Critical: false "SOS sent" claim
- **Problem:** `EmergencyOverlay` showed "SOS sent" and "N trusted contacts are receiving your live location" as soon as SOS was pressed. `triggerSOS` sent the writes without waiting and only `console.warn`ed failures.
- **Impact:** someone in danger could believe help was coming when nothing had reached anyone (offline, access revoked, contacts not loaded).
- **Fix:** per-contact delivery tracking (`sending → sent → seen`, or `failed`) in `lib/Store.tsx` (`setDeliveryState`, `deliverAlertTo`, ~L493–537). Pure summary in `lib/sosLogic.ts` (`summarizeDelivery`). Honest wording in `components/EmergencyOverlay.tsx` (`deliveryText`) and the home card (`app/page.tsx`). SMS becomes the main action after 8 s without confirmation; bounded "Try again". Read receipts: the receiver's app writes `seen` (`Store.tsx`, receipt effect before the provider); the rules let only the receiver write it, and let the sender read back their own alert.
- **Tests:** unit `summarizeDelivery` (7); rules "read receipts" (4); e2e `sos.spec` #1, #2, #3.

## F-02 High: verification enforced only in the UI
- **Problem:** `/verify` blocked unverified users in the app, but the rules didn't check verification.
- **Impact:** throwaway accounts made through the REST API, with no SMS or email check, could send requests, accept, alert, message and upload.
- **Fix:** `database.rules.json`: `auth.token.email_verified === true && auth.token.phone_number != null` on contactRequests create, links grant, incomingAlerts sender writes and messages sender writes. `storage.rules`: the same on uploads.
- **Tests:** rules "verified accounts only" (4); storage "unverified accounts cannot upload". All 6 relevant tests fail on the original rules.

## F-03 High: safe walk only worked with its screen open
- **Problem:** the missed-check-in effect lived in `app/walk/page.tsx`.
- **Fix:** `hooks/useSafeWalkWatchdog.ts` (mounted in `components/GlobalAlerts.tsx`) checks every second and when the app becomes visible: it opens `/walk` when time is up, sends the SOS after the 30 s grace, and reports check-ins missed more than 12 h ago as "missed" instead of a live SOS. Walk data is now per account (`lib/safeWalk.ts`).
- **Tests:** unit `safeWalkPhase`; e2e `sos.spec` #6, #7.

## F-04 High: SOS before contacts loaded / after a restart
- **Problem:** `triggerSOS` sent only to the accepted contacts already loaded at that moment.
- **Fix:** delivery effect in `Store.tsx` (`acceptedIdsKey` effect) sends to every accepted contact without a delivery state, including ones that load or accept later. Confirmed contacts are saved on the device (`activeAlertDelivered:{uid}`), so a restart re-sends only to the others. Uses `update()` so a re-send keeps the evidence link and receipt. `contactsLoaded` stops "No one was alerted" from showing while loading.
- **Tests:** covered by every e2e SOS test (the effect does the sending); rules "sender's later updates keep the receipt".

## F-05 Medium: double SOS race
- **Fix:** `triggerSOS` sets `activeAlertRef.current` synchronously, before React re-renders.
- **Tests:** e2e `sos.spec` #4 (10 triggers in one go: 1 alert, 1 message).

## F-06 Medium: PIN saved under an empty account
- **Problem:** found by the new e2e test. Saving on `/settings/pin` before sign-in loaded wrote `pins:` (empty uid), but showed "saved".
- **Fix:** `lib/pin.ts` refuses empty uids; `app/settings/pin/page.tsx` disables saving until signed in.
- **Tests:** e2e `sos.spec` #8 asserts `pins:{uid}` is set and `pins:` is not.

## F-07 Medium: unlimited PIN guessing
- **Fix:** `components/ConfirmSafeDialog.tsx`: after 5 wrong PINs, a 30 s lockout that doubles each time (max 15 min), stored on the device. The duress PIN always works, even during a lockout. `lib/sosLogic.ts pinLockoutMs`.
- **Tests:** unit `pinLockoutMs`; e2e `sos.spec` #8.

## F-08 Medium: push spam and function robustness
- **Fix:** logic moved to `functions/alertPush.js`: rate limit (6 per sender→receiver per 10 min, stored in `rateLimits/push`, fails open), ignores alerts older than 1 h, self-alerts and malformed alerts, at most 10 tokens, no personal data in the payload. `functions/index.js` wraps it in try/catch and logs only error codes.
- **Tests:** `functions/test/alertPush.test.js` (13).

## F-09 / F-10 Medium: location write volume and freshness
- **Fix:** `updateLocation` validates coordinates, throttles with `shouldSendLocation` (5 s / 25 m / 60 s heartbeat), and writes `accuracy` plus server-time `at`. Rules accept those two fields only. `IncomingAlert` shows "Updated N min ago · within X m", with a warning after 2 min. The sender sees an "Approximate location only" warning above 500 m. Clearer GPS-off error.
- **Tests:** unit throttle (8) and `locationAge`; rules location tests; e2e `sos.spec` #5.

## F-11 Medium: evidence storage rules
- **Fix:** `storage.rules`: `resource == null` (no overwrite), file name `alert_{uid}_{digits}.(webm|mp4)`, `(video|audio)/(webm|mp4)`, more than 0 bytes, verified account.
- **Tests:** `tests/storage.rules.test.mjs` (7); 3 fail on the original rules.

## F-13 Low: sign-out during an alert
- **Fix:** `logout` (Store) sends contacts "…signed out during an active alert. Live location has stopped…" (waits up to 4 s), to everyone who got the alert and every accepted contact. The alert stays active.
- **Tests:** e2e `sos.spec` #9. It failed twice before passing:
  1. The notice went only to contacts loaded so far. Fixed by also using the delivery list.
  2. In the full regression it failed again. Cause: "Log out" tapped right after a page load ran before Firebase had restored the session, so `userIdRef` was empty and no alert was known yet. Logout skipped the notice. Fix: `logout` now awaits `auth.authStateReady()`, uses `auth.currentUser.uid` as a fallback, and reads the saved active alert and delivered list from this device's storage when they aren't in state yet. `sendAppMessage` takes an optional sender uid for this. After the fix, `sos.spec` passed 9/9 (`audit/logs/e2e-sos-final.log`) and the full e2e run passed 39, with 1 skipped (`audit/logs/e2e-full-final.log`). The test was not changed to make it pass.

## F-14 Low: siren
- **Fix:** `hooks/useAudioSiren.ts` rewritten with stable callbacks and refs.
- **Tests:** e2e alert tests exercise it; audio itself is not asserted (manual check).

## F-15 Low: emulator code in release bundle
- **Fix:** `next.config.ts` always inlines `NEXT_PUBLIC_FIREBASE_EMULATORS` ("0"/"1"). A release scan finds no `127.0.0.1:9099`, `demo-raksha` or `__rakshaEmu`.

## F-16 Low: Android backup / device transfer
- **Fix:** `android/app/src/main/res/xml/data_extraction_rules.xml` and the manifest attribute `android:dataExtractionRules`.

## F-17 Low: vulnerable transitive dependency
- **Fix:** `package.json` `overrides: { "@grpc/grpc-js": "^1.14.7" }`. `npm audit`: 0. No major upgrades.

## Tooling
- `package.json`: `test:unit`, `test:storage`, `test:functions`, `test` scripts.
- `tsconfig.json`: `allowImportingTsExtensions` (Node runs the TS unit tests directly); excludes `functions`, `android`, `out`, `.claude`.
- `eslint.config.mjs`: ignores `.claude/**` (a stale agent worktree made lint report 19,299 problems from build output) and `audit/**`.
- `tests/e2e/helpers.ts`: `holdSOS(page, { reload })`.

## Not changed (needs your decision or access)
- Native foreground service for background location (F-12): architectural change, plus a Play declaration.
- App Check, API-key restrictions, IAM, budgets, Auth settings: console access.
- Revoking the Gemini key in `.env.local` (F-18): credential rotation.
- Showing the requester's Safety ID on contact requests (F-23), and a countdown for volume ×5 (F-27): product decisions.

---

# Phase 2 changes (12 Dec 2026; not committed, nothing deployed)

## F-12: native emergency layer (authorized architectural change)
- New `android/app/src/main/java/com/raksha/sos/emergency/` (18 classes). See NATIVE_ANDROID_ARCHITECTURE.md.
- `MainActivity` registers the plugin. Manifest: FGS location service, two non-exported receivers, 4 permissions. New notification icon `ic_stat_raksha`.
- `build.gradle`: `play-services-location 21.3.0`, `work-runtime 2.10.5`, `org.json` for tests only. These are new libraries, not major upgrades.
- JS bridge `lib/nativeEmergency.ts` (no-op on web). `lib/Store.tsx`: starts, adopts and stops native sessions; stops JS location writes while native is active; `activeSos` pointer adoption (multi-device and server); stop clears location; retention sweep (alerts 30 d, messages 90 d); `seen` receipt via `set`.
- Safe walk: `lib/safeWalk.ts` `armWalk`/`disarmWalk`/`quickFix`; `app/walk/page.tsx` arms the native alarm and the server record, plus an "Alarms & reminders" prompt; `hooks/useSafeWalkWatchdog.ts` uses the shared deterministic IDs.
- Server: `functions/safeWalk.js` plus `checkSafeWalks` in `functions/index.js` (every minute, maxInstances 1, retryCount 0).
- Setup checklist: notifications, exact alarms, background restriction (Android).

## Security and privacy fixes
- **F-31** push limit: separate red budget (`functions/alertPush.js`, `RED_PUSH_LIMIT = 12`). **Test change:** the Phase 1 rate-limit tests used the default (red) level and now use orange. This is intentional: red no longer shares the orange budget. New tests cover the red budget and suppression.
- **F-30, F-32, F-33** rules: receiver only `seen` or delete; location only while active; sender-bound alert IDs; plus `activeSos` and `safeWalks` nodes (`database.rules.json`). Tests whose alert IDs were free text (`a1`, `x`, `alert_fake`…) were moved to valid IDs, so every denial still tests the condition its title names (rules and e2e).
- **F-34** stop writes `location:null`. **F-35** retention sweep. **F-38** account deletion ends the alert, removes `safeWalks`, halts native.
- Receipt wording: "Seen by…" became "Opened on…" (`components/EmergencyOverlay.tsx`). e2e expectations were updated to the new wording, which makes a narrower claim.
- Privacy policy and location disclosure: locked-screen sharing during an SOS, safe-walk record, retention (`components/PrivacyPolicy.tsx`, `app/settings/access/page.tsx`).

## Bugs found by emulator testing
- **F-36** `EmergencyService`: removed `setMinUpdateDistanceMeters(10)`, so the stationary heartbeat works.
- **F-37** `EmergencyPlugin`: `Validation.wholeNumber` replaces Capacitor `getLong` (int-sized values were dropped). Diagnostic logs `RakshaWalk` contain timing and outcome only.

## Build
- `styles.xml`: `windowLightNavigationBar` marked `tools:targetApi="27"` (lint NewApi error, pre-existing). `local.properties` path escaped (machine-local, gitignored).

## Tests added
- `tests/database.rules.test.mjs` (+11), `functions/test/safeWalk.test.js` (10), `functions/test/alertPush.test.js` (+4), `tests/e2e/phase2.spec.ts` (7), `tests/e2e/helpers.ts` (`signIn`, `adminSet`, `adminGet`).
- JVM tests: `android/app/src/test/...` (32).
- Android emulator harness: `tests/android/harness.mjs` plus scenarios 01–04 (30 checks).
