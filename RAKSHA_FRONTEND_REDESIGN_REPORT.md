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
| End-to-end, emulators (`demo-raksha`) | `npm run test:e2e` | `57 passed, 3 skipped (6.1m)`, 0 failed |
| Production build | `npm run build` | Succeeded; all routes static |
| Capacitor sync | `npx cap sync android` | 4 plugins, including `@capacitor/haptics@8.0.2` |
| Android release bundle | `./gradlew bundleRelease` | `app-release.aab`, 6,649,046 bytes, `jar verified` |
| Dependency audit (after adding packages) | `npm audit` | 0 vulnerabilities |

- **Skipped tests.** 2 of the 3 skips are the new screenshot tests (they run only with `SCREENSHOTS=1`). The third was already skipped before the redesign.
- **The 57 e2e passes match the pre-redesign baseline.** No test was changed, weakened or removed. The only test-folder change is the new opt-in screenshot spec.
- **AAB.** SHA-256 `c26ac11b24672b985621c53a7ee1ef99e5c15961fd78cf56cd303b719e8fdf43`; `versionCode 1`, `versionName "1.0"`. It was built from this branch's working tree before the commit.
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
- **Touch feedback:** a light tap on press. It can be turned off with the new "Vibration on touch" switch in Alert triggers.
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
- **No physical-device testing.** Haptics, blur cost, 60 fps and the low-end fallback have not been checked on a real Android phone. Physical testing was postponed at your request.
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
