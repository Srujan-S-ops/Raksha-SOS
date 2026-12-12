# Native Android emergency architecture (Phase 2)

Date: 12 Dec 2026 · Branch `audit/production-readiness` · Resolves F-12, within the limits Android sets (listed at the end).
Nothing has been deployed, published or declared.

## Why a native layer
A Capacitor app's JavaScript runs inside a WebView. When the screen locks or the app goes into the background, Android throttles the WebView and soon stops it. It also kills the process when memory is low, after a force-stop, and on reboot. Phase 1 confirmed that live location, delivery retries and safe-walk timers all stopped in those cases (F-12).

Phase 2 moves the time-critical parts out of JavaScript:

| Need | Where it runs now | Why |
|---|---|---|
| Live location during an SOS, with the screen locked or the app minimised | **Foreground service** `EmergencyService`, type `location` | This is the only Android mechanism allowed to keep collecting location for a user-visible, user-started task. It shows a notification while it runs. |
| Writing location to contacts while JS is frozen | Native HTTPS (RTDB REST) from the service | It doesn't depend on the WebView. It uses the same security rules as the app. |
| Safe-walk deadline with the app closed | **AlarmManager** (`setExactAndAllowWhileIdle` when allowed) plus `SafeWalkReceiver` | Alarms fire in Doze and with the process dead. WorkManager is *not* used for this, because it is deferrable by design. |
| Safe-walk deadline with the phone off, offline or force-stopped | **Server**: the scheduled Cloud Function `checkSafeWalks`, every minute | Nothing on the phone can run in those cases. |
| Delivering a stop, or a "phone restarted" notice, once the network returns | **WorkManager** (network-constrained, with backoff) | Deferrable is fine here: the message is not time-critical, and it must survive process death. |
| Recovery after a process kill | `START_STICKY` plus the state stored in `EmergencyStore` | Android restarts a sticky service, which then re-reads its session. |
| Recovery after a reboot | `BootReceiver` (BOOT_COMPLETED, MY_PACKAGE_REPLACED) | It re-arms walk alarms. It can't restart location (see limits), so it notifies the user and the contacts. |
| Same alert on several phones / server-sent alert | `users/{uid}/activeSos` pointer in RTDB | Each phone adopts or ends the alert shown there. |

Evaluation of the options the prompt listed:
- **WorkManager:** only for deferrable delivery (stop, notice, walk-fire retry). Never for the deadline itself, and never expedited: expedited work on API < 31 needs a foreground notification of its own.
- **Native services:** one foreground location service, which runs only while an SOS is active.
- **Persistent storage:** SharedPreferences for session and walk state. The refresh token is stored encrypted with an AndroidKeyStore AES-256-GCM key, and only while something needs it.
- **Server-side scheduling:** one Cloud Scheduler job (`checkSafeWalks`). It is the only thing that still works after force-stop, power-off or a dead network.

## Components (`android/app/src/main/java/com/raksha/sos/emergency/`)
| File | Role |
|---|---|
| `EmergencyPlugin` | Capacitor bridge `RakshaEmergency`. It validates every argument. Methods: start, update or stop a session; halt; get state; schedule or cancel a walk; capabilities; open settings. It emits `location` and `state` events. |
| `EmergencyService` | Foreground service, type `location`. Fused location: high accuracy, 10 s interval for red, 15 s otherwise, no distance filter. A single writer thread keeps writes in order and keeps only the newest pending fix. Retry backoff runs 5 → 60 s. Rule refusals drop that contact. A sign-out halts the service and tells the user. A 12 h TTL stops a forgotten session. |
| `FirebaseRest` | HTTPS writes. It exchanges the refresh token for an ID token (cached until 60 s before expiry) and checks that `user_id` matches the session's uid. Results are classified as OK / DENIED (rules) / RETRY / SIGNED_OUT. |
| `Endpoints` | Production URLs are fixed in code. The emulator endpoints work **only in debuggable builds**: `forMode` returns null in release. |
| `TokenVault` | KeyStore-encrypted refresh token, cleared when no session or walk needs it (emulator check D7). |
| `EmergencyStore` | Session, walk and pending-stop state (SharedPreferences, private app storage, backup excluded). |
| `LocationThrottle` | Same policy as the web app: at most one write every 5 s, only after moving 25 m or a big accuracy gain, plus a 60 s heartbeat. |
| `AlertPayloads`, `Validation`, `Session`, `Walk` | Exact payload shapes the rules accept. Input validation covers IDs, levels, names (≤60), contacts (≤50, no self, no duplicates), coordinates, deadlines (≤6 h) and grace (≤5 min). |
| `SafeWalkScheduler`, `SafeWalkReceiver`, `WalkFire` | Walk prompt alarm at the deadline and fire alarm at deadline + grace. `WalkFire` writes a red alert `alert_{uid}_{deadline}` and message `msg_walk_{deadline}` to each contact. |
| `StopDelivery`, `EmergencyWorker` | Stop delivery, with a WorkManager fallback. |
| `BootReceiver` | Reboot / app update: walk re-arm, resume notification, contact notice, pending stop. |
| `Notifications` | Channels `sos_active` (low, lock-screen private), `raksha_quiet` (minimum, secret; used for duress) and `safe_walk` (high). |

Manifest additions: `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `SCHEDULE_EXACT_ALARM` (granted by the user; not denied-by-default safe), `RECEIVE_BOOT_COMPLETED`. Every Raksha component is `exported=false`. There is **no** `ACCESS_BACKGROUND_LOCATION`.

## Data flow during an SOS
1. JS `triggerSOS` writes the alert to each accepted contact (as before) and writes `users/{uid}/activeSos`. It then calls `startNativeSession` with the alert ID, contacts, sender name, level and the current refresh token.
2. The plugin checks the uid, alert ID format (`alert_{uid}_{digits}`), location permission and KeyStore. It stores the encrypted token and session, then starts the service *while the app is in the foreground* (Android 14 rule).
3. The service calls `startForeground(location)`. Each fix that passes the throttle is PUT to `users/{contact}/incomingAlerts/{alertId}/location` for each contact. While native is active, JS stops writing location, so there are no duplicate writes.
4. Stop, from any phone: JS writes `{status:'stopped', location:null}` to each contact, removes `activeSos`, and calls `stopNativeSession`. The service stops location, drops pending writes, and delivers the stop natively; if offline, WorkManager delivers it later. The token is then released.

## Secure native ↔ web communication
- The plugin is app-local (registered in `MainActivity`). It can't be reached by other apps: no exported component, and no intent extras are trusted.
- Every input is validated natively. The JS layer is not trusted for formats or limits. A different uid halts the old session, so there is no cross-account data.
- The service writes only what the **same security rules** allow the web app. The native layer needs **no rule weakening**: it authenticates as the user with a normal ID token. Rule changes in Phase 2 *tightened* access (FIREBASE_SECURITY_REPORT.md).
- The refresh token never leaves the device. It is sent only to Google's token endpoint over HTTPS, and stored encrypted (emulator check D6).
- Endpoints can't be pointed elsewhere from JS in a release build.

## No duplicates
- One service instance (Android guarantees this per component). With an active session, a second start with **another** alert ID returns `another_session`; the **same** alert ID just updates (emulator checks D2–D4: 5 parallel starts gave 1 service, 1 alert).
- Missed walk: the native alarm, the app and the server all use the same IDs (`alert_{uid}_{deadline}`, `msg_walk_{deadline}`). Messages can't be overwritten (rules), and the push fires only on create, so whoever writes first wins and only one push goes out (e2e "app and server … still one alert").
- Several phones: the `activeSos` pointer makes the other phones adopt the alert rather than start one (e2e "same account on two phones"). Residual: two phones pressing SOS in the same instant can still create two alerts (F-39).

## Battery
- Location and network run only during an active SOS, never otherwise. A walk uses alarms only, with no location polling.
- High accuracy at 10–15 s is a deliberate choice for emergencies. Writes are throttled (5 s / 25 m / 60 s heartbeat). The 12 h TTL ends forgotten sessions.
- Retries back off to 60 s, and only the newest fix is kept (no queue growth).

## What Android cannot guarantee (and what Raksha does instead)
| Situation | What happens | Shown / told to whom |
|---|---|---|
| **Force-stop** (Settings → Force stop) | Android stops the service and cancels alarms; nothing restarts until the user opens the app. The SOS stays "active" for contacts with the last location and its time (emulator B10). A walk is covered only by the server check. | Contacts see the last update time. Product note: the receiver screen should stress location age. |
| **Reboot** during an SOS | A location FGS can't start from the background without background location, which Raksha deliberately doesn't request. Sharing pauses until the user opens Raksha (emulator C3, C5). | User: "Your SOS is still active" notification. Contacts: "{name}'s phone restarted… Live location is paused until they open Raksha" message (emulator C3). |
| **Location permission revoked** | Android kills the process. The restarted service finds no permission and stops sharing without crashing (emulator B7). | User: "Your SOS is still active" notification. Contacts keep the last location. |
| **Signed out / password changed / account disabled** | The refresh token stops working; the service halts (emulator B8). | User notification. The alert stays active for contacts (same as F-13). |
| **No network** | Fixes are dropped except the newest; it is sent on reconnect (B1). A stop is delivered on reconnect (B6). Walk: server fires 2 min after grace if the phone never reaches the network. | Nothing extra. |
| **Phone off / battery dead** | Nothing on the phone runs. Walk: the server fires. SOS: contacts keep the last location. | Contacts get the server's walk alert. |
| **Exact alarms not allowed** (default for new installs on Android 14+) | Walk alarm is inexact: measured 14 s and 42 s late on the emulator (C2, B9). Could be minutes on a real phone in deep Doze. The server check still fires within about 3 min. | Walk screen and setup checklist ask the user to allow "Alarms & reminders". |
| **OEM battery killers** (aggressive vendors) | May stop even foreground services. **Not testable on the emulator.** | Setup checklist flags "background restricted"; physical-device tests M2/M3 required. |
| **Walk SOS fired by alarm or server** | No live location until the app is opened; the alert carries the last known location from walk start (if any). | Message text says the SOS was automatic. |

The in-app text, Terms and the store listing must promise no more than this table (PLAY_STORE_READINESS_REPORT.md).

## Server-side safe-walk expiry (`functions/safeWalk.js`, `checkSafeWalks`)
- The app records `safeWalks/{uid}`: deadline (≤6 h ahead), grace (≤5 min), destination (≤60), status `active`, last location. The rules allow only the owner, and only when verified.
- Every minute, the function queries `safeWalks` by `deadline` (indexed, at most 100 per run). It handles walks past deadline + grace + 2 min. Each walk is claimed in a transaction (no double processing across runs), and the user is re-checked in Admin Auth (email verified, phone present).
- It writes to contacts that still have `links/{contact}/{uid}`, create-if-absent with the same deterministic IDs. It then writes the `activeSos` pointer with `source:'server'`, so the user's phone shows the alert and can stop it (e2e). A walk more than 12 h overdue gets an orange "missed" message instead of a live SOS. Fired records are cleaned after 24 h.
- `maxInstances: 1`, `retryCount: 0` (the next run retries), 256 MiB, 60 s timeout.
- **Not deployed.** It needs the Blaze plan and creates one Cloud Scheduler job.
