# Audit progress (persistent checklist)

Branch: `audit/production-readiness` (from `main` at 762d6cb). Started 12 Dec 2026.
Pick up from the first unticked item if work is interrupted.

## Phases
- [x] 1. Architecture and file inventory (see FILE_REVIEW_CHECKLIST.md)
- [x] 2. Baseline: unit (none existed), rules 23/23, e2e 30 passed / 1 skipped, lint 0, tsc 0 (logs in `audit/logs/baseline-*`)
- [x] 3. Security, Firebase, SOS, location, functional audit
- [x] 4. New automated tests: unit (29), rules (48), storage rules (7), functions (13), e2e SOS (9)
- [x] 5. Executed tests, found failures (see FIXES_AND_CHANGES.md)
- [x] 6. Fixes implemented
- [x] 7. Firebase rules hardened (database + storage); NOT deployed
- [x] 8. Retest affected areas
- [x] 9. Full regression suite
- [x] 10. Production web build + Android release build check
- [x] 11. Reports and verdict

## Not possible in this environment (documented blockers)
- Real Android device / emulator SOS tests (no device attached; `adb` not on PATH). See MANUAL_TESTING_CHECKLIST.md.
- Live Firebase project checks (console settings, App Check, IAM, budgets, API-key restrictions): no console access, and the audit must not touch production.
- Real FCM delivery, real SMS, real phone calls.

## Final state (12 Dec 2026)
- Final run: unit 29/29, rules 48/48, storage 7/7, functions 13/13, e2e 39 passed / 1 skipped, lint 0, tsc 0. Logs: `audit/logs/*-final.log`.
- The sign-out e2e test failed in the first full regression. The real cause was a logout-before-auth-restored race; after fixing it the test passes. See FIXES_AND_CHANGES F-13.
- Production web build OK; `cap sync` OK; `gradlew bundleRelease` OK (unsigned AAB).
- Reports complete, including TEST_CASE_REGISTER.md. Verdict in FINAL_RELEASE_READINESS.md: **NO GO** for public release; conditional go for closed testing.
- Not done (needs the owner): commit/push, rules and function deploy, console settings, Gemini key revocation, signing, device tests, the F-12 decision.
