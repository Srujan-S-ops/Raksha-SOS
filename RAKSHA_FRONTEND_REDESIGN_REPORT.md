# Raksha — Frontend Redesign Report ("Midnight Glass")

- Branch: `feat/liquid-glass-redesign` (from `9cd0f1b` on `audit/production-readiness`). Committed locally, **not pushed or merged**.
- Date: 13 December 2026
- Scope: visual and interaction redesign in the style of iOS 26 Liquid Glass. Behaviour, texts that tests and people rely on, ids and roles are unchanged.

Everything below was run on this machine. Results are copied from the actual runs. Nothing was tested on a physical phone.

---

## 1. Results

| Check | Command | Result |
|---|---|---|
| Type check | `npx tsc --noEmit -p .` | No errors |
| Lint | `npm run lint` | No errors, no warnings |
| Unit tests | `npm run test:unit` | `tests 37 · pass 37 · fail 0` |
| End-to-end, emulators (`demo-raksha`) | `npm run test:e2e` | First commit: `57 passed, 3 skipped (6.1m)`. After the phone fixes (§6): `58 passed, 3 skipped (7.6m)`. 0 failed in both runs |
| Production build | `npm run build` | Succeeded; all routes static |
| Capacitor sync | `npx cap sync android` | 4 plugins, including `@capacitor/haptics@8.0.2` |
| Android release bundle | `./gradlew bundleRelease` | `app-release.aab`, 6,654,936 bytes, `jar verified` (rebuilt after the phone fixes) |
| Dependency audit (after adding packages) | `npm audit` | 0 vulnerabilities |

- **Skipped tests.** 2 of the 3 skips are the new screenshot tests (they run only with `SCREENSHOTS=1`). The third was already skipped before the redesign.
- **The e2e passes match the pre-redesign baseline.** 57 before; 58 now, because the new scroll regression test (§6) was added. No test was changed, weakened or removed. The other test-folder addition is the opt-in screenshot spec.
- **AAB.** SHA-256 `76993a99d6f209d6e242c4fa5fd7d7a5258d85af6d3529105cfacce2d2cab54f`; `versionCode 1`, `versionName "1.0"`. It was built from the working tree that the second commit records, including the phone fixes. `jarsigner` also prints the usual warnings for a self-signed upload key with no timestamp.
- **Not run this round:** the rules, storage and functions suites. No rules, functions or database code changed.

## 2. Screenshots

These are real captures from the app running against the emulators, in light and dark themes at three sizes:

| Size | Viewport |
|---|---|
| Small | 360×740 |
| Standard | 412×915 |
| Large | 480×1040 |

- **Command:** `SCREENSHOTS=1 SCREEN_SIZES=small,standard,large firebase emulators:exec --only auth,database,storage --project demo-raksha "npx playwright test tests/e2e/visual.screens.spec.ts"`
- **Output:** `screenshots/<size>/<theme>/NN-name.png`. The folder is git-ignored and was not committed.
- **Captured: 166 of 168.** The 28 screens include sign-in, sign-up, verify, home (new and set up), contacts, safe places, tools, safe walk, profile, settings, messages, SMS, exit scripts, videos, about, legal, delete account, fake call, active SOS, incoming alert, "Are you safe?" and app lock.
- **Missing: `28-app-lock` for standard/dark and large/dark.** My capture script tried to tap "Save PIN" while the incoming-alert screen was still open on top. I fixed the script (it now closes the alert first) but have not rerun it.
- **Known noise in the captures:**
  - the round "N" is the Next.js dev badge;
  - the bottom bar appears mid-page in full-page captures because it is fixed;
  - one self-defence video shows "Video unavailable" (YouTube content);
  - Safe places shows no list because the external OpenStreetMap service returned HTTP 502 during the run.

## 3. What changed

### Design system (`app/globals.css`, `lib/motion.ts`)
- **Tokens for both themes.** Light uses background `#f2f3f8` and text `#0e1230`; dark uses background `#070915` and text `#eff1fb`. Each has `--sos`, `--safe`, `--warn` and `--info`.
- **New `--sos-fill` and `--safe-fill`.** Use these behind white text: `#d4283a` and `#187a40`, the same in both themes. The first screenshots showed white text on the bright dark-theme green and red failing contrast.
- **Glass materials as Tailwind utilities:**
  - `glass`: 22 px blur, lit gradient edge;
  - `glass-clear`;
  - `glass-elevated`: 34 px blur;
  - `glass-tinted`: uses `--tint`;
  - `glass-sos`;
  - `glass-dark`;
  - `glass-interactive`: a highlight that follows the finger, set by `lib/feel.ts` through `--mx/--my`.
- **Fallbacks:**
  - `prefers-reduced-transparency`: solid surfaces;
  - `prefers-contrast: more`: solid surfaces with defined borders;
  - no `backdrop-filter` support;
  - low-end phones (`html[data-fx="lite"]`, set when `deviceMemory ≤ 3` or `hardwareConcurrency ≤ 4`): no blur.
- **Ambient animation** (`.ambient-loop`) pauses while the app is hidden and is off under reduced motion.
- **Typography:** Manrope Variable is bundled locally (OFL), so it works offline. Type scale: `t-hero`, `t-title`, `t-headline`, `t-caption`, `t-label`.
- **Motion:** Motion for React 12.43.0 springs (`snappy`, `gentle`, `lively`, `sheet`, `press`). `MotionConfig reducedMotion="user"` applies app-wide.
- **Screen transitions** (`app/template.tsx`) are opacity only. A transform would break `position: fixed` overlays. Android back behaviour is unchanged.

### Haptics (`lib/haptics.ts`)
- Native through `@capacitor/haptics`; in the browser it falls back to `navigator.vibrate`.
- **Touch feedback:** a light tick when a control is actually tapped. It fires on the tap, not on touch-down, so a scroll that starts on a button is silent. It can be turned off with the new "Vibration on touch" switch in Alert triggers.
- **Always on, even with that switch off:** SOS start, the SOS halfway point, SOS sent, the shake alarm, and alert stopped.
- Duress PIN and real PIN get **identical** feedback, so duress still looks like success.

### Shared components (`components/ui.tsx`, `BottomNav.tsx`)
- **All old exports and props are kept.**
- **New:** `GlassCard`, `IconButton`, `Switch`, `StatusBadge`, `Skeleton`, `ProgressRing`, `Sheet`, `SectionTitle`.
- **`Button` gained `loading`:** it shows a spinner, sets `aria-busy` and disables itself. Minimum heights are 54 px (lg) and 46 px (md).
- **`Toggle` / `Switch`:** the real `<input type="checkbox" role="switch">` stays in place, covers the track and is invisible. Labels, keyboard and tests work as before.
- **`Segmented`:** a spring lens slides between options; it keeps `role="radio"` and `aria-checked`.
- **Bottom navigation:** a floating glass capsule with a sliding lens. It hides while the keyboard is up and respects safe areas. Tabs and hidden routes are unchanged.

### SOS button (`components/HoldSOSButton.tsx`)
Behaviour is unchanged:
- hold for 2 s to send;
- release early and the ring drains back;
- grab again mid-drain and it continues from where the ring is;
- keyboard Enter/Space works the same;
- `onTrigger` runs on the frame the hold completes, with no added delay.

What changed is the look: a red glass orb in a clear glass well, a slow 4 s breathing glow at rest, compression under the finger, and a bright head on the progress ring. The texts "Hold for 2 seconds" and "Keep holding…" and the aria-label are unchanged.

```tsx
// HoldSOSButton.tsx: the hold loop (timing unchanged; haptics added)
if (p >= 0.5 && !buzzedHalf.current) { buzzedHalf.current = true; haptic.sosHalfway(); }
if (p >= 1) {
  start.current = null; frame.current = null; setHolding(false);
  haptic.sosSent();
  onTriggerRef.current();        // no delay for animation
  setTimeout(() => show(0), 400);
  return;
}
```

### Emergency screens
- **Active SOS (`EmergencyOverlay.tsx`):**
  - a static red atmosphere; signal rings show only while sending or sent, never on failure;
  - the headline animates only when the status changes;
  - a badge shows "N of M sent", where "sent" means the server stored the alert;
  - wording still comes from `deliveryText`, which never claims more than the server confirmed;
  - Call 112, SMS and "I'm safe now" all keep their labels.
- **Incoming alert (`IncomingAlert.tsx`):** the same visual language, with 44–58 px controls. All texts are kept.
- **"Are you safe?" (`ConfirmSafeDialog.tsx`):** a glass bottom sheet that cannot be dismissed by tapping outside or swiping. Ending an alert must be a deliberate choice.
- **Shake countdown (`ShakeAlertOverlay.tsx`):** a ring that empties with the real countdown.

### Screens
- **Home:** greeting header, a protection status pill, the SOS orb, two alert-level cards, the setup checklist and emergency numbers. It enters with staggered springs.
- **Safe walk:**
  - a circular timer that empties as the real deadline approaches, and a ring for the grace countdown;
  - the minute presets are now a radio group;
  - `Walk` gained an optional `total` (ms), stored only on the phone for the ring; the server walk record is built from explicit fields and is unchanged.
- **Sign in and sign up:** glass form card, glass logo tile, `Notice` for errors, and `Button` with a loading state.
- **SMS backup:** rewritten.
  - The copy now says the user presses Send and the carrier delivers; Raksha makes no delivery claim.
  - There is a 300-character limit with a counter.
- **Safety PIN:** the app-lock checkbox is now a `Switch` that keeps `id="app-lock"`.
- **PIN and code fields:** the placeholder no longer inherits the wide digit spacing (it used to read "4 - 6 digits").
- **All other screens** pick up the new tokens, materials, list rows, buttons and type through the shared kit, but were not individually reworked. That covers contacts, profile, tools, safe places, messages, videos, about, legal, delete account, fake call, verify, the calculator disguise and the consent gate.

## 4. Not done or not verified
- **One physical phone only, and only partly** (see §6): an iQOO I2127 on Android 14. Checked there: the page renders, finger scrolling, the press motion, and the system bars and top spacing in Light theme. Not checked on a device: the Dark-theme system bars, haptics, blur cost, frame rate, the low-end fallback, Android 7–8.0 navigation-bar colours, and any SOS, alert or safe-walk flow (none was triggered, because the phone uses the live Firebase project).
- **No performance measurements were taken,** so none are reported.
- **`Sheet` (drag-to-dismiss sheet) is built but no screen uses it yet.** "Are you safe?" keeps its own CSS sheet on purpose, because it must not be dismissible.
- **The screens listed as "inherit the kit" have no bespoke layout work.**
- **2 screenshots are missing** (see §2).
- **For tomorrow's audit:** the e2e and screenshot runs log `permission_denied` when the sender's app adds the evidence link to a contact's alert, or writes a message, after the alert has ended. This happened before the redesign too. It needs checking against the rules (is a late evidence link meant to be refused?).

## 5. Files

34 files changed: 1,655 insertions and 588 deletions.

- **New:** `app/template.tsx`, `lib/feel.ts`, `lib/fxScript.ts`, `lib/haptics.ts`, `lib/motion.ts`, `tests/e2e/visual.screens.spec.ts`.
- **Main edits:** `app/globals.css`, `components/ui.tsx`, `components/HoldSOSButton.tsx`, `app/page.tsx`, `components/EmergencyOverlay.tsx`, `components/IncomingAlert.tsx`, `components/BottomNav.tsx`, `app/walk/page.tsx`, `app/login/page.tsx`, `app/signup/page.tsx`, `app/sms/page.tsx`.
- **Dependencies added:** `motion@12.43.0`, `@capacitor/haptics@8.0.2`, `@fontsource-variable/manrope`.
- **Android:** generated by `cap sync`, registering the haptics plugin.
- **Not committed:** `.env*`, `android/keystore.properties`, `android/raksha-upload.jks`, `screenshots/`.

## 6. Fixes after testing on a real phone (13 December 2026)

The redesign was installed on a connected phone: an iQOO I2127 on Android 14, WebView Chrome 158. It was a debug build signed with the debug key, installed over the existing debug copy so your sign-in and data were kept. Three problems showed up that browser tests cannot see.

### 6.1 The app could not be scrolled (bug since the first commit)
- **Symptom:** a finger drag never moved any page.
- **Cause:** `app/globals.css` set `overflow-x: hidden; overscroll-behavior-y: none` on both `html` and `body`.
  - `overflow-x: hidden` makes `overflow-y` compute to `auto`, so the body became a scroll box of its own with nothing to scroll.
  - Its `overscroll-behavior-y: none` then stopped every drag from reaching the real page scroller.
  - The rule dates from the first commit (`6a10f7e`, 26 March 2026), so scrolling never worked in the Android app. It is not a redesign regression.
- **Found by bisecting live on the phone through the WebView devtools.** Each run was a 350 px synthetic finger drag from the left margin:

  | Change applied | Scrolled |
  |---|---|
  | None (as shipped) | 0 px |
  | `overscroll-behavior-y: auto` on body | 350 px |
  | `overflow-x: visible` on html and body | 350 px |
  | `overflow-x: clip` on body (the fix) | 350 px, with 0 px horizontal overflow |

- **Fix** (`app/globals.css`):
  ```css
  html { overflow-x: hidden; overscroll-behavior-y: none; }
  body { max-width: 100vw; overflow-x: clip; }   /* hides sideways overflow without becoming a scroller */
  ```
- **Regression test** `tests/e2e/scroll.spec.ts`:
  - It requires the body not to be a scroll container (`overflow-y: visible`) and a long public page (`/privacy`) to scroll by mouse wheel.
  - It uses the wheel because headless Chrome cannot synthesise a touch drag; the same experiment showed touch drags move nothing there.
  - On a plain long page, the wheel scrolled 0 px with the old rule and 350 px with the new one.
  - **Negative control:** with the old rule temporarily restored, the test failed (`Expected "visible", Received "auto"`); with the fix restored, it passed.
- **On the phone after the fix:** a real finger drag on Tools scrolled 208 of 208 px, all the way to the bottom.

### 6.2 White system bars and a doubled top gap
- **Cause.**
  - Capacitor's `SystemBars` plugin passes the status-bar height to the page as `--safe-area-inset-top` (32 px here). It assumes the app draws behind the bars, which Android 15+ enforces.
  - On Android 14 the window still stopped below the bars, so the space was counted twice.
  - The bars also kept the phone's own light/dark colour (`#F4F4F6` in light) while the app was in Dark theme. The result was white bars with light icons, so the clock was unreadable.
- **Fix.**
  - `MainActivity.java` now draws edge-to-edge on every Android version: `WindowCompat.setDecorFitsSystemWindows(false)`, transparent bars, and no navigation contrast scrim.
  - Android 7–8.0, which can't show dark navigation icons, keep a translucent dark navigation bar.
  - Native background colours now match the new tokens (`#F2F3F8` and `#070915`).
  - A `status-scrim` strip (frosted, exactly the bar height, zero height in a browser) keeps the clock readable over scrolled content.
- **On the phone:**
  - the page height went from 819 to 875 px (the full screen);
  - in Light theme the status bar shows the app background with dark icons;
  - pages start directly below the bar.
  - Dark theme on the device was not re-checked.

### 6.3 Press motion on every control
- **Why the old version barely showed.** The old press effect used CSS `:active`. On touch, the WebView applies `:active` late, so quick taps showed almost nothing. Controls whose own transition classes replaced the shared one jumped instead of animating, and ten controls (list rows and others) had opted out.
- **New version (`lib/feel.ts`).** One passive, document-level handler drives a press animation on every button, link, tab, radio, switch and pressable label, through the Web Animations API (which overrides any transition classes):
  - **Size-aware squeeze:** `1 − clamp(5.5 / √(width × height), 1.2 %, 7 %)`, so small icons squeeze about 7 % and wide rows about 3–4 %.
  - **Minimum visible press of 110 ms**, so fast taps still show it. The click is never delayed or blocked.
  - **Spring release:** a damping ratio of 0.58 and response of 0.38 s, sampled into a CSS `linear()` easing, which gives a slight overshoot. Older WebViews fall back to a cubic-bezier curve.
  - **Interruptible:** each press starts from the control's current on-screen scale.
  - **Scroll-safe:** the press releases at once on more than 10 px of movement or on `pointercancel`.
  - **Keyboard:** Enter and Space get the same press.
  - **Reduced motion:** an opacity dip instead of the squeeze.
  - **Opt-outs:** only the SOS button (`data-press="none"`), which has its own hold physics. The old `active:scale-100` opt-outs were removed.
- **Screen entrance:** a `.stagger` class makes a screen's sections rise in one after another (560 ms, no bounce, `backwards` fill so nothing stays transformed). It is applied to the shared `Content` wrapper and 15 screen wrappers; Home keeps its own springs. It is off under reduced motion; dialogs and elements with their own animation are excluded.
- **On the phone:**
  - A `pointerdown` then `pointercancel` was dispatched on the Safe walk row (359 × 85 px), so no click fired. It measured 0.969 scale while pressed, 0.989 halfway through the spring-back, then back to normal, with the pressed state cleared.
  - Haptics on the device were not checked.

### 6.4 Found, not fixed
- **The legal pages can't be opened while signed out.** `lib/Store.tsx` lets signed-out users reach only `PUBLIC_PATHS`, an exact-match list without `/legal/*`. The test browser, signed out, was sent from `/legal/privacy` to the sign-in screen.
- **Effect:** during sign-up, the "Terms of Service", "Privacy Policy", "Security & Data Protection" and "Legal documents" links lead to the sign-in screen, so people can't read what they are asked to agree to.

### 6.5 Files in this change
- **Modified:**
  - `app/globals.css`: scroll fix, press CSS, stagger, status scrim;
  - `lib/feel.ts`: rewritten;
  - `android/.../MainActivity.java`;
  - `android/app/src/main/res/values{,-night}/colors.xml`;
  - `app/layout.tsx`: status scrim;
  - `components/ui.tsx`, `components/HoldSOSButton.tsx`, `components/BottomNav.tsx`, `components/SetupChecklist.tsx`, `app/page.tsx`, `app/profile/page.tsx`: opt-outs removed, press tint added;
  - 15 screen wrappers: `stagger` added.
- **Added:** `tests/e2e/scroll.spec.ts`.
