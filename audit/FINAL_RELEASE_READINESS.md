# Final release readiness: Raksha (after Phase 2)

Date: 12 Dec 2026 · Branch `audit/production-readiness`.
- Phase 1 is committed as 018397a.
- **Phase 2 is not committed.**
- **Nothing was deployed, published, signed or declared.**

## Verdict
**NO GO for a public production release yet.**
**GO for an internal or closed testing track**, once the conditions below are met.

What changed since Phase 1:
- **F-12 is fixed** in code: a native foreground location service, safe-walk alarms, and a server-side walk check.
- It was verified on the **Android emulator**: 30 of 30 checks passed on the final runs, covering screen off, Doze plus battery saver, offline, kill -9, revoked permission, revoked session, reboot and force-stop.
- Emulator testing found 2 real bugs, both fixed (F-36, F-37).

What still blocks public release:
1. **No physical-device test has been run.** M1–M38 are all not executed. OEM battery managers, real GPS, FCM on a locked phone and real SMS can't be shown on an emulator. Your rule: unverified essential emergency workflows block release.
2. **The server rules, the new function and the push limiter are not deployed.** Until they are, the live backend doesn't have the Phase 2 protections (F-30 to F-35) or the server walk check.
3. **Play foreground-service declaration and video** aren't done. Without them the native build can't be released.

No Critical or High finding is open. The High push-suppression issue found in Phase 2 (F-31) is fixed.

## Summary
| | Count |
|---|---|
| Findings total | 42 (F-01…F-43; F-28 unused) |
| Critical | 1 (fixed) |
| High | 5 (all fixed: F-02, F-03, F-04, **F-12** (emulator-verified), **F-31**) |
| Medium | 15 (13 fixed; F-20 App Check and F-26 Blaze/budget need your console action; F-35 is partly fixed) |
| Low | 14 (fixed: F-13 to F-17, F-33, F-38; open: F-18 key revocation, F-23, F-27, F-41, F-43 (decisions); residual: F-29, F-39) |
| Info | 7 |
| Web/JS automated tests | **168 passed, 0 failed, 1 skipped** (unit 29, DB rules 59, storage 7, functions 27, e2e 46 + 1 opt-in skip) |
| Native JVM tests | 32 passed |
| Android emulator checks | 30 passed on final runs (A1–A8, B1–B10, C1–C5, D1–D7) |
| Physical-device tests | **0 executed** (M1–M38) |
| Lint / types / Android lint | 0 errors / 0 / lintRelease passes (2 errors fixed: one pre-existing NewApi, one local.properties) |
| npm audit (root / functions) | 0 / 0 |
| Production web build / cap sync / release AAB | OK / OK / OK, **unsigned**. Inspected: not debuggable, cleartext off, no emulator endpoints, no secrets except the public web API key |
| Code coverage | Not measured |

## Before a closed testing track
1. Approve and deploy rules and functions: follow the migration plan in FIREBASE_SECURITY_REPORT.md → "Phase 2 update" (measure unverified users first; app update before rules).
2. Revoke the Gemini key (F-18).
3. Sign the AAB; enable Play App Signing; add the Play SHA-1/SHA-256 to Firebase.
4. Submit the foreground-service declaration (location, "user-initiated location sharing") with the video (PLAY_STORE_READINESS_REPORT.md).
5. Console: SMS region policy to India only; remove phone test numbers; Blaze before 13 Mar 2027; budget alerts.

## Before public production
1. Run M1–M38 on at least 3 phones (one low-end, one aggressive OEM, one Pixel/Samsung) during the 12-tester, 14-day closed test. Fix failures.
2. App Check: monitor, then enforce (F-20). Restrict the API key by API (F-19).
3. Data safety form (background location during an SOS), privacy policy hosted (text updated in-app), listing claims within NATIVE_ANDROID_ARCHITECTURE.md → "What Android cannot guarantee".
4. Decide: F-41 (receiver lock-screen text), F-43 (confirm contacts' SMS numbers), F-23, F-27. Add evidence-clip retention (Storage lifecycle).
5. Raise `notifyIncomingAlert` maxInstances before about 10k users (BILLING_AND_COST_ESTIMATE.md).

## Reports
- New: NATIVE_ANDROID_ARCHITECTURE, BACKGROUND_SERVICE_TEST_REPORT, PRIVACY_ABUSE_AND_REAUDIT, BILLING_AND_COST_ESTIMATE.
- Updated with a "Phase 2" section: SECURITY_AUDIT_REPORT, FIREBASE_SECURITY_REPORT, SOS_RELIABILITY_REPORT, PLAY_STORE_READINESS_REPORT, FIXES_AND_CHANGES, TEST_CASE_REGISTER, MANUAL_TESTING_CHECKLIST, FUNCTIONAL_TEST_REPORT, PERFORMANCE_REPORT, FILE_REVIEW_CHECKLIST, AUDIT_PROGRESS.
- Logs: `audit/logs/final-*.log`, `android-0*.log`, `gradle-native-2.log`.
