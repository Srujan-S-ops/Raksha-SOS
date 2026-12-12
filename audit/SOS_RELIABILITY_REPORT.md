# SOS and emergency reliability report

## Emergency features found
1. **Hold-to-SOS** (red, 2 s hold): alert to every accepted contact, live location, 5 s evidence clip, in-app message; SMS app opened automatically if the phone is offline.
2. **Share location** (orange) and **I feel unsafe** (yellow).
3. **Hidden SOS** in the disguise calculator (tap 0 five times): silent red alert, 10 s clip.
4. **Shake / voice ("help", "bachao")**: 10 s "Are you okay?" countdown, then SOS.
5. **Volume-up ×5**: immediate red SOS (only where the WebView reports the key).
6. **Safe walk**: SOS if there is no check-in within 30 s after the timer ends.
7. **Safety PIN / duress PIN**: needed to end an alert; the duress PIN fakes success and keeps (or starts) a hidden alert, and warns contacts.
8. **Receiving side**: full-screen alert with siren, map, navigate, call; push notification through the Cloud Function.
9. **SMS backup** (manual button, custom text) and **Call 112** buttons.

## How delivery is reported now
The sender's screen only says what the server confirmed (`lib/sosLogic.ts summarizeDelivery`, `components/EmergencyOverlay.tsx`):

| Screen says | Means |
|---|---|
| "Sending SOS…" | Written on the phone, server hasn't confirmed (offline, slow, or still loading contacts). After 8 s the **"Send SMS to contacts now"** button becomes the main action. |
| "SOS partly sent: reached X of N; F failed; S still sending" | Mixed results, with a **Try again** button (at most 3 presses per alert). |
| "SOS sent: delivered to Raksha for N contacts… we can't confirm they've seen it yet" | The server stored the alert in every contact's inbox. Push is attempted; phone delivery is **not** claimed. |
| "Seen by your contact" / "Seen by K" | The contact's own app wrote a `seen` receipt (only their account can write it), while the alert was on their screen and the app was visible. |
| "SOS could not be sent" / "No one was alerted" | Every write was refused, or there's no accepted contact. Shows "Call 112". |

## Scenario results

Key: **A** = automated test, run and passing · **S** = simulated in an automated test (emulator, browser network emulation) · **R** = code review only · **M** = needs a real device (MANUAL_TESTING_CHECKLIST.md) · **N/S** = not supported, documented.

| Scenario | Result | How |
|---|---|---|
| Normal SOS activation | Reaches the accepted contact with their saved name; "SOS sent" only after server confirmation | A (`app.spec` SOS test, `sos.spec` #2) |
| Repeated presses / multiple simultaneous SOS | One alert only: a second trigger while one is active is ignored, now also within the same instant | A (`sos.spec` #4 race test: 10 triggers, 1 alert, 1 message) |
| Accidental activation | Hold needs 2 s, with a draining ring if released. Shake and voice have a 10 s cancellable countdown. Volume ×5 has **no** countdown (F-27) | R |
| SOS cancellation | "I'm safe now" → (PIN) → status `stopped` written to every contact who got it | A (rules), R |
| Duplicate notifications | One push per alert creation; location updates don't trigger pushes; at most 6 pushes per sender per receiver per 10 min | A (functions tests) |
| No emergency contacts | "No one was alerted. No trusted contact has accepted yet. Call 112 now." | A (`sos.spec` #1) |
| Invalid contact details | Safety ID and phone validated in the UI and in the rules; an unaccepted contact never receives alerts | A (rules), R |
| Contact offline / expired token | The alert is stored in their inbox (shows "SOS sent", not "seen"). Dead tokens are removed. The receipt arrives when they open the app | A (functions: expired token), A (`sos.spec` #2, contact app closed) |
| Internet unavailable at trigger | Shows "Sending SOS…" (never "sent"); SMS app opens automatically (red, non-silent); SMS button becomes primary after 8 s | S (`sos.spec` #3, `setOffline`) |
| Internet drops, then reconnects | The SDK queues the writes and sends them on reconnect; the screen switches to "SOS sent" | S (`sos.spec` #3) |
| Weak / unstable internet | Same mechanism; no timeout claims success | R, M |
| Mobile data off / Wi-Fi off | Same as offline (the OS reports offline) | M |
| App restarted / force-stopped mid-alert | Alert state restored from the device; contacts not confirmed before are sent it again (`update`, which keeps receipts and the evidence link). Writes queued while killed are lost and re-sent on next launch | R, M |
| Contacts not loaded yet when SOS pressed | The delivery effect sends to contacts as they load or accept (fixed F-04) | R (the effect runs on every e2e SOS test) |
| GPS off / location denied | Overlay shows "Location is unavailable. Turn on Location (GPS)…" or "Location permission is off…". The alert still goes out without a location | R, M |
| Approximate location only | Sender sees "Approximate location only (±X km)"; contacts see "within X km" | A (`sos.spec` #5 shows accuracy), M (Android approximate permission) |
| Stale or inaccurate location | Contacts see "Updated N min ago", with a warning after 2 min | A (`sos.spec` #5), unit tests |
| Background / minimised / screen locked | **Not reliable.** No foreground service: WebView timers and geolocation are throttled or stop. The overlay now says "Keep Raksha open on screen…" | **N/S (F-12)**, M |
| Device restarted | The alert resumes when the app is opened (12 h limit); nothing runs before that | R, M |
| Low battery / battery saver / background limits | Same limitation as background; likely worse | M |
| Notification permission denied (contact) | No push; the alert is still in their inbox when they open the app. The sender sees "sent", not "seen" | R, M |
| Firebase unavailable / backend timeout | Writes stay "Sending…" (no false success); SMS and 112 offered | S (offline test), R |
| Push delivery failure / partial delivery | Logged by the function; per-contact status on the sender's screen; "seen" only from receipts | A (functions), A (summarize unit tests) |
| Signed out / token expired during emergency | Sign-out keeps the alert active and tells contacts that live location stopped. Expired ID tokens are refreshed by the SDK; a revoked session needs sign-in again | A (`sos.spec` #9), R |
| Contact revokes access mid-alert | Further location and status writes refused by the rules; shows "failed" for that contact | A (rules) |
| Safe walk not checked in | SOS from any screen (fixed F-03); prompt opens automatically when time is up | A (`sos.spec` #6, #7) |
| Duress PIN | Alert keeps running hidden; contacts warned; works even during a PIN lockout | A (`sos.spec` #8) |

## Retry and spam controls
- Writes: the Firebase SDK retries queued writes while the app runs. A manual "Try again" is limited to 3 per alert and only re-sends failed copies. Re-sends after a restart skip contacts already confirmed.
- Pushes: one per alert creation, 6 per 10 min per sender→receiver, `retry: false` on the function.
- Location: at most every 5 s (25 m move or better accuracy), heartbeat every 60 s. Ten minutes standing still is about 10 writes, not 600 (unit test).

## What Raksha cannot do (keep in the store listing and Terms)
- It is not an emergency service and does not call 112 by itself (buttons only).
- It cannot send SMS by itself; it opens the SMS app with the message filled in, and the user must press send.
- Live location while the phone is locked or Raksha is closed isn't guaranteed (F-12).
- It cannot confirm a push reached a phone; only "seen" is confirmed.
- With no internet, contacts get nothing from Raksha's servers until the connection returns.

## Recommendation
Before a public launch, either (a) add a native Android foreground service (type `location`) that keeps sharing location during an active alert with the screen locked, and declare it in Play Console with the required video, or (b) keep the current foreground-only design and run the device tests in MANUAL_TESTING_CHECKLIST.md to document exactly how long sharing survives a locked screen on 3+ phones. The listing and Terms must match whichever is true.

---

# Phase 2 update (12 Dec 2026): native background reliability

F-12 is addressed by a native foreground location service, AlarmManager walk alarms and a server-side walk check (NATIVE_ANDROID_ARCHITECTURE.md). Updated scenario results (E = Android **emulator**, not a physical device; full table in BACKGROUND_SERVICE_TEST_REPORT.md):

| Scenario | Before (Phase 1) | Now |
|---|---|---|
| Screen locked / app minimised during SOS | Location stopped within minutes | Continues (E: A5, A6) |
| Doze + battery saver | Stopped | Continues (E: B2) |
| Offline then reconnect while locked | Paused; JS queue on resume | Newest position sent on reconnect (E: B1) |
| Process killed | Stopped until reopened | Restarts and resumes (E: B4, B5) |
| Permission revoked | — | Stops cleanly and tells the user (E: B7) |
| Signed out / account disabled | Contacts notified (F-13) | Native also halts and tells the user (E: B8) |
| Reboot | Stopped silently | User notified; contacts get a "phone restarted" notice; sharing resumes when opened (E: C3–C5) |
| Force-stop | Stopped | **Still stops: Android rule.** Alert stays active with the last location time (E: B10) |
| Safe walk with the app closed | Missed until reopened | Native alarm fires: exact on time (E: C1, 3 ms); inexact 14–42 s late (E: C2, B9) |
| Safe walk with the phone off, offline or force-stopped | Missed | Server fires about 2–3 min after grace (unit tests; **not deployed**) |
| SOS from several phones / server | — | One alert, adopted everywhere; stop anywhere (browser e2e) |
| Cancel offline with queued updates | Location could reappear | Stop delivered on reconnect; no location (E: B6, e2e) |

Still **not** possible on any phone: sharing after force-stop or power-off, restarting location after a reboot without the user opening the app, and guaranteed exact alarms when the user hasn't allowed them. Guaranteed push delivery is also out of reach.
