# Background service test report (Phase 2)

Date: 12 Dec 2026. **All Android results here are from the Android Emulator, not a physical device.** No physical-device test was run.

A phone was connected over USB during the session, but it had not authorized USB debugging. It showed as `unauthorized`, so it was not used. **Every physical-device test is still NOT RUN** (MANUAL_TESTING_CHECKLIST.md M1–M38).

## Environment
| | |
|---|---|
| Device | Android Emulator, AVD `raksha_test`, Android 16 (API 36), `google_apis` x86_64 (no Play Store), 2 GB RAM, WHPX, headless, root adb |
| App | Debug APK built with `NEXT_PUBLIC_FIREBASE_EMULATORS=1` (emulator endpoints are allowed only because the build is debuggable) |
| Backend | Firebase Auth + Realtime Database emulators (project `demo-raksha`), reached from the device through `adb reverse` |
| Driver | `tests/android/*.mjs`: adb shell for the device, Playwright's Android driver for the WebView, REST for the emulators |
| Offline simulation | `svc wifi/data disable` **plus** iptables `REJECT --reject-with tcp-reset` on the emulator ports. `svc` alone doesn't block `adb reverse` traffic, which the first run showed. |
| Logs | `audit/logs/android-01-sos-lifecycle.log`, `android-02-failure-recovery.log`, `android-03-reboot-alarms.log`, `android-03b-walk-alarms.log`, `android-04-duplicates-lockscreen.log` |

What the emulator **can't** show: OEM battery killers (Xiaomi, Oppo, Vivo, Samsung "deep sleep"), real GPS behaviour indoors, real FCM delivery to a locked phone, cellular handover, Play Integrity, real SMS, thermal throttling, and battery drain.

## Results (30 checks, 30 passed on the final runs)
Build provenance: A1–A8 were re-run on the final debug build (`android-01-sos-lifecycle-rerun.log`). C1, C2 and D1–D7 ran after the F-37 fix. B1–B10 and C3–C5 ran on the build just before the F-37 fix, which changes only how the walk grace argument is read; B9 therefore used a 30 s grace.

| ID | Scenario | Result | Evidence |
|---|---|---|---|
| A1 | Holding SOS starts the native service as foreground | PASS | `isForeground=true` |
| A2 | Contact receives the alert with a location | PASS | Location PUT by the service |
| A3 | SOS screen says location keeps updating with the screen locked | PASS | Note shown only when native sharing is active |
| A4 | Ongoing notification has no location or contact names | PASS | Text: "1 contact can see your live location. Open Raksha to stop." |
| A5 | **Screen off + app in background:** 3 new positions reach the contact | PASS | 3 writes about 10 s apart |
| A6 | Standing still with the screen off: heartbeat within about 70 s | PASS (after fix) | First run **FAILED**: no write at all while stationary. Cause: `setMinUpdateDistanceMeters(10)` suppressed fixes, so the heartbeat never ran. Removed (F-36). Rerun: `at` advanced by 61 s. |
| A7 | Stop in the app: contact sees `stopped`, location removed, service, notification and `activeSos` gone | PASS | |
| A8 | After stop, a new position is not written | PASS | 15 s observation |
| B1 | **Locked + offline**, move 3 times, reconnect: only the newest position arrives | PASS | First run invalid (adb-reverse bypass); fixed the harness. Final: lat 12.983 after reconnect, offline points skipped. |
| B2 | **Doze forced idle + battery saver** | PASS | `deviceidle=IDLE`, `low_power=1`, write received, service foreground |
| B3 | Contact removes access mid-SOS | PASS | Rules refuse (401 "Permission denied"), contact dropped, service keeps running, notification updated |
| B4 | **Process killed (kill -9)** mid-SOS | PASS | New PID, service foreground again (sticky restart), new location written, status still active |
| B5 | Reopen after kill: same alert, no duplicate | PASS | 1 alert at the contact |
| B6 | **Stop while offline with a queued update**, then reconnect | PASS | Contact gets `stopped` after reconnect; no location 15 s later |
| B7 | **Location permission revoked** mid-SOS | PASS | Process killed by Android; restart finds no permission and stops sharing; no crash; "Your SOS is still active" notification; alert left active for contacts |
| B8 | **Session revoked (account disabled)** mid-SOS | PASS | Token exchange refused, service halted, signed-out notification |
| B9 | **Walk alarm with the app closed** (exact not allowed) | PASS | Walk SOS and "did not check in… Raksha sent this SOS automatically" message, exactly one alert |
| B10 | **Force-stop** mid-SOS | PASS (limitation confirmed) | Service gone and not restarted. Alert stays active for contacts with its last location time. This is Android's rule. |
| C1 | Walk alarm, app closed, screen off, **exact allowed** | PASS | Final run: alarm received **3 ms** after due, SOS sent in 58 ms |
| C2 | Same, **exact not allowed** (Android 14+ default) | PASS | Alarm **14 s** late (42 s in an earlier run); SOS sent in 97 ms |
| C3 | **Reboot during SOS** | PASS | Service not running after boot (expected: no background location). "Your SOS is still active" notification. Contact got "…phone restarted during an active alert. Live location is paused until they open Raksha…" |
| C4 | Walk set before the reboot still fires after it | PASS | Alarm re-armed by `BootReceiver` |
| C5 | Open the app after reboot: live location resumes | PASS | Service foreground, new position written |
| D1 | Android reports a foreground service of type location | PASS | `types=0x00000008`, channel `sos_active`, `vis=PRIVATE` with a public version |
| D2 | Second SOS with a different ID while one runs | PASS | `another_session`, 1 alert |
| D3 | Same SOS started again | PASS | `alreadyRunning`, 1 alert |
| D4 | 5 parallel starts | PASS | 1 `EmergencyService` record, 1 alert. The other service records are the WebView sandbox and FCM. |
| D5 | Lock screen: notification private with a public version; no names or location | PASS | |
| D6 | No refresh token in plain text in app storage | PASS | Only ciphertext in `raksha_emergency_secure.xml` |
| D7 | Token removed after stop | PASS | |

### Bug found by the emulator: walk grace ignored (F-37)
In the first C1 run the SOS went out 26 s after the requested 5 s grace, even though the alarm itself arrived 22 ms after it was due. The stored walk showed `graceMs: 30000`. Cause: Capacitor's `PluginCall.getLong` returns the **default** when JS sends a number that fits in an int, so every grace became 30 s. Fixed by reading the raw value (`Validation.wholeNumber`), with a JVM regression test. After the fix, C1 is on time (3 ms). Production passes 30 s, so live behaviour was correct only by coincidence.

## Web-side combined failure tests (Playwright, browser against the emulators)
`tests/e2e/phase2.spec.ts`, 7 tests, all passing (`audit/logs/final-e2e.log`):
- Stop removes the location from the contact's copy.
- Cancel while offline with a queued location write; after reconnect, "stopped" and no location.
- Same account on two phones: the SOS shows on the second phone, a stop there ends it everywhere, and there is only one alert.
- Starting a walk records it for the server; checking in removes it.
- A server-sent missed-walk SOS shows on the user's phone and can be stopped.
- Missed walk sent by both app and server is still one alert.
- A contact's app deletes alerts older than 30 days.

## Scenario coverage (prompt section 3)
| Combination | Covered by | Status |
|---|---|---|
| Locked + offline | B1 | Emulator PASS |
| Background + battery saver (+ Doze) | B2 | Emulator PASS |
| Expired / revoked token | B8; JVM `FirebaseRestTest` (token refresh, user mismatch, signed out) | Emulator PASS. Natural 1 h expiry is covered by unit tests only. |
| Permission revoked | B7 | Emulator PASS |
| Contact removed | B3; rules tests | Emulator PASS |
| Process killed | B4, B5 | Emulator PASS |
| Reboot | C3–C5 | Emulator PASS |
| Force-stop | B10 | Emulator PASS (limitation) |
| Firebase down | B1/B6 (server unreachable via iptables) | Emulator PASS. Not tested: an RTDB outage returning 5xx. RETRY classification is unit-tested. |
| Push failure | Function tests (expired token, send errors, fail-open limiter) | Unit PASS. Real FCM: physical device only. |
| Walk expires offline | Server path: `safeWalk.test.js` (10 tests) | Unit PASS. **The deployed scheduler was not run.** |
| Walk expires with the app closed | B9, C1, C2 | Emulator PASS |
| Cancel with queued updates | B6; e2e | Emulator + browser PASS |
| Reconnect after cancel | B6; e2e | PASS |
| Multiple devices, one account | e2e two-phone test | Browser PASS |
| Concurrent sessions | D2–D4; e2e race test (Phase 1) | PASS |
| Duplicate alerts | B5, B9, D2–D4, e2e | None found |
| Stale alerts | B10 (force-stop leaves "active") | Limitation, documented. 30-day retention sweep. |
| Wrong emergency state | A7, B6, e2e two-phone | None found |
| Unauthorized location exposure | A8, B3, B6; rules (location only while active, only to linked contacts) | None found |

## Still to do on physical devices
At least 3 phones: one low-end, one Xiaomi/Oppo/Vivo-class with aggressive battery management, and one Pixel or Samsung. Run M29–M38 in MANUAL_TESTING_CHECKLIST.md, and include a 30-minute locked-screen SOS with battery drain measured.
