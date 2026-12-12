# Performance and reliability report

Date: 12 Dec 2026. These were measured from the production build and from tests. Device-side numbers (cold start, battery, memory, frame rate) were **not measured**, because no Android device was available. They are listed under "Not measured".

## Build output (measured)
| Item | Value | Source |
|---|---|---|
| Web export (`out/`) | 2.5 MB on disk, 26 static routes | `build-final.log`, `du` |
| All JavaScript chunks | 1,398,421 bytes raw, 439,333 bytes gzip -9 (all routes together, not one page) | measured on `out/_next/static` |
| Largest chunks | 230 KB (72 KB gz), 177 KB (48 KB gz), 157 KB (46 KB gz), 153 KB (46 KB gz) | same |
| CSS | 66,952 bytes (13,112 gz) | same |
| Source maps in release | 0 | `find out -name "*.map"` |
| Android AAB (unsigned) | 5,977,374 bytes | `app/build/outputs/bundle/release/app-release.aab` |
| Next.js compile | about 1.8 s (incremental), TypeScript 3.2 s | `build-final.log` |
| Gradle bundleRelease | 1 min (99 of 231 tasks executed) | `gradle-bundleRelease.log` |

The app is a static export loaded from the APK's assets, so pages need no network round trip to render. Firebase calls do need the network.

## Changes that reduce load (tested)
| Change | Before | After | Evidence |
|---|---|---|---|
| Live location writes (F-09) | One write per GPS fix (about 1/s) per contact | At most one per 5 s, only after 25 m of movement or a big accuracy gain, plus a 60 s heartbeat | UT "one fix per second for 10 minutes standing still → about 10 writes, not 600" |
| Push per alert (F-08) | Unlimited | 6 per sender per receiver per 10 min; fails open | FN rate-limit tests |
| Push function | No error handling; stale tokens kept | try/catch, logs error codes only, removes tokens of uninstalled apps, at most 10 tokens per user, ignores alerts older than 1 h | FN tests |
| Siren (F-14) | Restarted on every location update | Stable callbacks; plays continuously | Code review; audio is checked manually (M28) |
| Read receipts | – | One listener per contact, only for `seen` and only while an alert is active | Code review, E2E-032 |

## Reliability behaviours (tested in the browser with emulators)
- Offline at trigger: shows "Sending SOS…" and catches up when the connection returns (E2E-033). The SMS fallback becomes the main button after 8 s.
- Restart mid-alert: the alert and the confirmed-delivery list are restored from device storage, and anyone not confirmed gets it again (code and E2E-039 reload path).
- Double trigger: one alert only (E2E-034).
- Delivery wording never goes past what the server confirmed (UT summarizeDelivery, E2E-031/032).

## Not measured (needs a device; see MANUAL_TESTING_CHECKLIST)
- Cold start time and time until SOS is ready (M27).
- Battery use during a 30-minute alert, and push delay under battery saver (M13).
- How long location keeps flowing with the screen locked or the app in the background (M2/M3). **This is the main reliability risk (F-12)**: the app has no native foreground service.
- Real-network SOS latency (server accepted → push shown on the contact's phone).
- Memory and jank on a low-end phone.

## Firebase cost notes
- Database writes per alert are now bounded by the throttle. The receiver's `seen` is one write.
- No load test was run against the live project, as instructed. Budget alerts in Google Cloud **do not cap spending**. See FIREBASE_SECURITY_REPORT for budget, App Check and quota recommendations.

## Phase 2 update (12 Dec 2026)
- Native location: high accuracy, 10 s (red) / 15 s interval, active **only during an SOS**. Writes throttled to at most one per 5 s, after 25 m of movement, or a 60 s heartbeat. Retries back off to 60 s. 12 h TTL. Walks use alarms only (no polling).
- Battery drain was **not measured** (the emulator can't measure it); see M29.
- Release AAB 6.39 MB (was 5.98 MB): play-services-location and WorkManager added.
- Server walk check: 43,200 runs/month, each an indexed query of at most 100 entries. Cost in BILLING_AND_COST_ESTIMATE.md.
