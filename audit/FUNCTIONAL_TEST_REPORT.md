# Functional test report

Date: 12 Dec 2026. Branch `audit/production-readiness`, not yet committed. Every number below comes from a log in `audit/logs/`. The per-test register is in **TEST_CASE_REGISTER.md**.

## Test environment
- Windows 11, Node 25, firebase-tools 15.38.1, Java 21, Playwright with Chromium in a Pixel 7 viewport.
- Firebase Emulator Suite, project `demo-raksha` (auth 9099, database 9000, storage 9199). Nothing was run against the live project.
- `next dev -p 3100` with `NEXT_PUBLIC_FIREBASE_EMULATORS=1` for e2e. Phone SMS uses the Auth emulator's code endpoint.
- **Not available:** an Android device or emulator, real FCM delivery, real SMS, real calls, the live Firebase console.

## Baseline (before any change)
| Check | Result | Log |
|---|---|---|
| Database rules tests | 23 / 23 passed | `baseline-rules.log` |
| E2E (Playwright) | 30 passed, 1 skipped (screen tour, opt-in) | `baseline-e2e.log` |
| Unit tests | None existed | – |
| ESLint | 0 problems (after ignoring the stale `.claude/worktrees` build output) | `baseline-lint.log` |
| TypeScript | 0 errors | `baseline-tsc.log` |

## Final run (after all fixes)
| Suite | Command | Result | Log |
|---|---|---|---|
| Unit (SOS logic, throttling, PIN lockout, safe walk, validation, auth errors, calculator) | `npm run test:unit` | **29 / 29 passed** | `unit-final.log` |
| Database rules | `npm run test:rules` | **48 / 48 passed** | `rules-final.log` |
| Storage rules | `npm run test:storage` | **7 / 7 passed** | `storage-final.log` |
| Cloud Function push logic | `npm run test:functions` | **13 / 13 passed** | `functions-final.log` |
| E2E (app.spec + sos.spec) | `npm run test:e2e` | **39 passed, 1 skipped** (tour), 0 failed | `e2e-full-final.log` |
| ESLint | `npm run lint` | exit 0 | `lint-final.log` |
| TypeScript | `npx tsc --noEmit` | exit 0 | `tsc-final.log` |
| Production web build | `npm run build` (no emulator flag) | exit 0, 26 static routes | `build-final.log` |
| Android release bundle | `gradlew bundleRelease` | BUILD SUCCESSFUL, unsigned AAB | `gradle-bundleRelease.log` |

To show the new tests check something real, the new rules tests were also run against the **original** rules. 6 rules tests and 3 storage tests failed there, as expected (`rules-against-original.log`, `storage-against-original.log`).

Code coverage was **not measured**: no coverage tool is set up, and no percentage is claimed.

## Defects found by testing
| Found by | Defect | Finding |
|---|---|---|
| New e2e (Safety PIN) | A PIN saved before sign-in finished loading was stored under the key `pins:` and never asked for | F-06, fixed |
| Storage emulator | `allow update: if false` did not stop an overwrite through create | F-11, fixed |
| New e2e (delivery status) | SOS screen said "sent" before the server confirmed; raised before contacts loaded, it went to nobody | F-01 / F-04, fixed |
| New e2e (sign-out) | The notice went only to contacts loaded so far, then (in the full run) was skipped when "Log out" was tapped before auth restored | F-13, fixed twice, passes |

No test expectation was loosened to get a pass. Where an e2e test needed changes, they were locator or timing fixes: `.last()` for the duplicate card under the overlay, and waiting for hydration before clicking. The assertions stayed the same.

## Feature coverage
| Feature | Automated | Manual on device (not executed) |
|---|---|---|
| Sign-up, 18+ gate, password and phone validation | E2E-006…015, UT | M24 |
| Phone SMS + email verification, re-verify, sign-out from /verify | E2E-009…022 | M24 |
| Contact request / accept / block / remove | E2E-026…029, DB consent and blocking | – |
| SOS red/orange, delivery status (sending/sent/partial/failed/seen) | E2E-026, 031…035, UT summarizeDelivery, DB alerts and receipts | M1, M6–M8, M12, M14 |
| Offline SOS and catch-up | E2E-033 | M6, M8 |
| Double trigger race | E2E-034 | M16, M17 |
| Live location, accuracy, freshness, throttling | E2E-035, UT shouldSendLocation, DB location | M2, M3, M9–M11, M13 |
| Push notification | FN (logic with fakes only) | M1, M12–M14 |
| Safe walk from any screen | E2E-036, 037, UT safeWalkPhase | M20, M21 |
| Safety PIN, lockout, duress | E2E-038, UT pinLockoutMs | M18, M19 |
| Sign-out during an alert | E2E-039 | M23 |
| Evidence clip upload | ST (rules only) | M22 |
| Hidden calculator, shake | UT calculator only | M15, M16 |
| Account deletion (in app and web page) | E2E-021, 022, 030, DB deletion | M25 |
| Legal pages, public routes, auth redirects | E2E-001…005, 023…025 | – |
| Siren, fake call, safe spaces, videos, accessibility, dark mode | Not automated | M26–M28 |

## Not executed
- **All 28 device cases (M1–M28):** no device. They include the release-critical ones: real push on a locked phone (M1), location with the screen locked (M2/M3), and force-stop or reboot during an alert (M4/M5).
- Screen tour e2e: opt-in screenshot job, skipped by design.
- Load or stress tests: not run against live Firebase, as instructed. Volume was checked with unit tests (location throttling) and function tests (push rate limit).

## How to rerun
```
npm test            # unit + rules + storage + functions (starts emulators)
npm run test:e2e    # Playwright against emulators
```

## Phase 2 update (12 Dec 2026)
New functional coverage (all passing): stopping clears the location; cancel offline then reconnect; two phones, one account; walk recorded for the server and removed on check-in; server-sent SOS adopted and stoppable; app + server missed walk = one alert; 30-day alert retention (`tests/e2e/phase2.spec.ts`). Native behaviour on the Android emulator: BACKGROUND_SERVICE_TEST_REPORT.md. Full e2e run: 46 passed, 1 skipped (`audit/logs/final-e2e.log`).
