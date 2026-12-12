# Manual device testing checklist

These need real phones and can't be automated here (no device or emulator was attached; `adb` is not on PATH). Use a **release-signed build** from Play internal testing, with two accounts (Sender, Contact) on two phones. Test at least 3 phones (one low-end, one Android 12–13, one Android 15–16, ideally including Xiaomi/Samsung/Oppo battery managers). Write down the device, Android version, result, and a screenshot or video for each row.

| # | Scenario | Steps | Expected | Result |
|---|---|---|---|---|
| M1 | Normal SOS | Contact's app closed. Sender holds SOS | Sender: "SOS sent" within a few seconds. Contact: push with sound on the lock screen; tapping it opens the full-screen alert; sender then shows "Seen by your contact" | |
| M2 | Screen locked during SOS | Start SOS, lock the sender's phone for 1, 5 and 15 min while walking | Note how long the contact's map keeps updating ("Updated N min ago"). **Known limit F-12** | |
| M3 | App in background | Start SOS, switch to another app for 5 min | As M2; note the result | |
| M4 | Force-stop mid-alert | Start SOS, force-stop Raksha, reopen | Alert resumes; contact still sees it active; location resumes after reopening | |
| M5 | Reboot mid-alert | Start SOS, reboot, open Raksha | As M4 | |
| M6 | Airplane mode at trigger | Airplane mode on, hold SOS | "Sending SOS…"; SMS app opens with the message and contact numbers; turning airplane mode off gives "SOS sent" | |
| M7 | Mobile data only / Wi-Fi only | Repeat M1 on each | Works on both | |
| M8 | Weak network | Throttle (2G, or a lift or basement) | Never shows "sent" before the server confirms; SMS offered after 8 s | |
| M9 | GPS off | Location services off, hold SOS | Alert sent without location; "Location is unavailable…" message | |
| M10 | Location permission denied | Deny in settings | "Location permission is off…"; alert still sent | |
| M11 | Approximate location only | Android 12+: grant "Approximate" | Sender sees "Approximate location only (±X km)"; contact sees "within X km" | |
| M12 | Notification permission denied (contact) | Contact denies notifications | No push; alert shown when the contact opens the app; sender shows "sent", not "seen" | |
| M13 | Battery saver / low battery | Turn on battery saver; repeat M1 and M2 | Note push delay and how long location keeps updating | |
| M14 | Contact uninstalled the app | Uninstall on the contact's phone, then SOS | Sender: "sent" (stored), never "seen"; stale token removed (function logs) | |
| M15 | Hidden calculator SOS | Calculator, tap 0 five times | Nothing visible except a small buzz; contact gets the silent SOS message | |
| M16 | Shake countdown | Shake hard | 10 s countdown; "I'm OK" cancels; letting it run sends the SOS | |
| M17 | Volume up ×5 | Press volume up 5 times fast | Check whether the WebView reports it at all (F-27). If it fires, it is immediate | |
| M18 | Duress PIN | Set PIN 1234 and duress 9999; SOS; enter 9999 | Screen looks safe; contact keeps getting location and a duress message | |
| M19 | PIN lockout | 5 wrong PINs | 30 s lockout; duress still works | |
| M20 | Safe walk while on another screen | 10 min walk, go to Contacts, wait | Prompt opens at 0; SOS after 30 s | |
| M21 | Safe walk with app closed | Start a walk, close the app past the deadline, reopen | SOS sent on reopen (within 12 h) or a "missed" notice (after 12 h). Note: nothing happens while closed | |
| M22 | Evidence clip | After Storage is set up: red SOS | Contact can play a 5 s clip; camera/mic prompt behaviour noted | |
| M23 | Sign out during alert | Orange alert, sign out | Contact gets the "signed out… location stopped" message; alert stays active | |
| M24 | SMS verification on a Play-installed build | Sign up on a Play-installed build | SMS arrives (needs the Play signing SHA in Firebase, see LAUNCH-CHECKLIST) | |
| M25 | Account deletion | Delete from Profile → Edit | Account gone; contacts' links removed; evidence deleted | |
| M26 | Dark mode, large text, TalkBack | System settings | SOS button usable; status read aloud (`role=status`) | |
| M27 | Low-end device performance | Cold start, time to SOS ready | Note cold-start seconds and any jank on the hold ring | |
| M28 | Siren | Contact receives a red alert with the app open | Siren plays steadily (no stutter as location updates arrive); Mute works | |

---

## Phase 2 (native service): updated expectations and new device tests
The Android **emulator** now covers the automated versions of these (BACKGROUND_SERVICE_TEST_REPORT.md). Real phones are still required: emulator results don't count as device results.

Updated expectations:
- **M2/M3:** the contact's map keeps updating for the whole SOS with the screen locked or the app in the background. A "SOS active" notification is visible.
- **M4 (force-stop):** sharing **stops** until the user reopens Raksha (Android rule). The contact keeps the last location and its time.
- **M5 (reboot):** a "Your SOS is still active" notification appears after boot; the contact gets "…phone restarted…"; sharing resumes when Raksha is opened.
- **M21 (walk, app closed):** the SOS fires at deadline + 30 s with "Alarms & reminders" allowed. Without it, it may be late. With the phone off, the server sends it about 2–3 min after grace, once the function is deployed.

| # | Scenario | Steps | Expected | Result |
|---|---|---|---|---|
| M29 | 30-min locked SOS outdoors | Start SOS, lock, walk 30 min | Updates throughout, heartbeat ≤ about 70 s when still; note battery % used | |
| M30 | Aggressive OEM | M29 on a Xiaomi/Oppo/Vivo with default battery settings | Note if and when updates stop; record the setting that fixes it | |
| M31 | Background restricted | Settings → Battery → Restricted, open Home | Setup checklist shows "Allow Raksha to run in the background" | |
| M32 | Walk alarm, app swiped away | 2-min walk; swipe the app away; exact alarms off, then on | Fires; note delay in each case | |
| M33 | Reboot mid-SOS | As M5 | As above | |
| M34 | Airplane mode 5 min during SOS | Toggle off and on | Newest position only after reconnect; one alert | |
| M35 | Revoke location mid-SOS | Settings → Permissions → Location → Deny | Sharing stops, notification explains, no crash loop | |
| M36 | Two phones, one account | SOS on A; stop on B | A's SOS screen closes; contact sees "stopped" once | |
| M37 | Walk with phone off | Start a 2-min walk, power off | Contact gets the server's SOS (function deployed) | |
| M38 | Play-signed build | Install from internal testing | FGS notification, lock-screen content private, "Alarms & reminders" prompt works | |
