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
