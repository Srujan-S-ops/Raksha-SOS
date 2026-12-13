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
| Unit tests | `npm run test:unit` | `tests 37 · pass 37 · fail 0`; after the legal-pages fix (§7): `tests 41 · pass 41 · fail 0`; unchanged after §8, §9 and §10 (the routes test gained a case); after §11: `tests 43 · pass 43 · fail 0`; after §12: `tests 47 · pass 47 · fail 0` |
| End-to-end, emulators (`demo-raksha`) | `npm run test:e2e` | First commit: `57 passed, 3 skipped (6.1m)`. After the phone fixes (§6): `58 passed, 3 skipped (7.6m)`. After the legal-pages fix (§7): `60 passed, 3 skipped (7.6m)`. After §8: `62 passed, 3 skipped (8.6m)`. After §9: `65 passed, 1 failed, 3 skipped (8.7m)`. The failure was Playwright unable to copy its own trace file (`ENOENT` in `test-results`) after the test's checks had passed; that test passed when rerun alone. After §10: `67 passed, 3 skipped (8.6m)`; this run included the new theme test, and the logo component changed from an earlier draft to the Kolam while it ran (no test checks the logo's shape; types and lint pass on the final file). After §11: `78 passed, 3 skipped (8.6m)`. After §12: `81 passed, 3 skipped (11.2m)`. Every other run had 0 failed |
| Production build | `npm run build` | Succeeded; all routes static |
| Capacitor sync | `npx cap sync android` | 4 plugins, including `@capacitor/haptics@8.0.2` |
| Android release bundle | `./gradlew bundleRelease` | `app-release.aab`, 6,755,974 bytes, `jar verified` (rebuilt after §9). After §10: 6,553,417 bytes, `jar verified`, SHA-256 `f635b958dff56aa9ab9977b541e13e2b080bc0de81989d75a96746440234c102`. After §11: 6,555,251 bytes, `jar verified`, SHA-256 `a05d45254f90cf547321d7cf464fe07874ba0e6af6a9a978162d65554f5a3096`. After §12: 6,555,903 bytes, `jar verified`, SHA-256 `51bb37d5fc36a98fca595aaed6225c400fb4fe8a2ef0f088fc9a4871c55be94a`; native unit tests 34 run, 0 failed |
| Dependency audit (after adding packages) | `npm audit` | 0 vulnerabilities |

- **Skipped tests.** 2 of the 3 skips are the new screenshot tests (they run only with `SCREENSHOTS=1`). The third was already skipped before the redesign.
- **The e2e passes match the pre-redesign baseline.** 57 before; 58 now, because the new scroll regression test (§6) was added. No test was changed, weakened or removed. The other test-folder addition is the opt-in screenshot spec.
- **AAB.** SHA-256 `0b1a2f9ee1882ae256523ccf03ae75a9e046d25a0437fbb62cbb28cf91ffd20e`; `versionCode 1`, `versionName "1.0"`. It was built from the working tree that the fifth commit records (everything through §9). `jarsigner` also prints the usual warnings for a self-signed upload key with no timestamp.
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

### 6.4 Found, then fixed
- **The legal pages couldn't be opened while signed out.** Fixed afterwards; see §7.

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

## 7. Legal documents while signed out (13 December 2026)

### 7.1 The bug
- During sign-up, the "Terms of Service", "Privacy Policy" and "Security & Data Protection" links in the consent checklist, and "Legal documents" below the form, opened the sign-in screen instead of the document. People couldn't read what they were asked to agree to.
- On the website, the links from `/privacy` and `/terms` to the other legal documents did the same for signed-out visitors. `/privacy` itself, the Play privacy-policy URL, was not affected.
- By reading the code: a signed-in account that hasn't confirmed its email and phone was sent to `/verify` from the same pages. The unit test below covers this case; no end-to-end test does.

### 7.2 Cause
- The sign-in guard in `lib/Store.tsx` allowed signed-out visitors only an exact list of pages: `/login`, `/signup`, `/privacy`, `/terms`, `/delete-account` and `/about`.
- The `/legal` section was added later, with the consent records, and never added to that list. The app lock and the consent screen already skip `/legal`; only the guard didn't.
- **Why the tests missed it.** The existing test "the legal pages open without signing in" loads each page and checks its heading at once. The guard acts only after Firebase reports that no one is signed in, a moment later, so the test had already moved on. It passed the whole time.

### 7.3 Fix
- **Page rules in one place.** The new `lib/routes.ts` holds them, and the guard calls `isPublicPath()` and `isOpenBeforeVerification()`.
  - `/legal` and every page under it now open for anyone.
  - Matching is by whole path segment, so a look-alike such as `/legalese` stays private.
  - Every other page is still behind sign-in.
- **Sign-up keeps what was typed.** Reading a document means leaving the sign-up page, which used to empty the form.
  - The page now keeps a draft of the name, email, mobile number and ticked confirmations in `sessionStorage` for the session.
  - The draft is restored on return and deleted once the account is created.
  - The password is never stored; it has to be typed again.

### 7.4 Tests (each one failed before the fix)
- **`tests/unit/routes.test.ts`** (4 tests): which pages are public and which are open before verification, including `/legal/`, `/legalese` and `/login/x`.
  - Before the fix it failed on `/legal` (`actual: false, expected: true`).
- **`account.spec.ts` › "the documents sign-up asks you to agree to stay open while signed out":**
  - It first proves the guard is active (`/` goes to `/login`).
  - Then it opens each consent link and the legal index by tapping, recording every page the tab shows, and fails if `/login` ever appears.
  - Before the fix, the page after tapping "Terms of Service" was the sign-in screen.
- **`account.spec.ts` › "reading a document from sign-up keeps what you typed, but never stores the password":**
  - It fills the form, opens the Terms, and checks that neither `sessionStorage` nor `localStorage` contains the password.
  - Then it goes back and checks the fields and ticks; the password field must be empty.
  - Before the fix, `#name` was `""`.
- The old test is unchanged. A comment above the new test explains its blind spot.
- **Not checked on the phone:** it is signed in to your real account, and testing this would mean signing out.

### 7.5 Files
- **Added:** `lib/routes.ts`, `tests/unit/routes.test.ts`.
- **Modified:**
  - `lib/Store.tsx`: the guard uses the new rules;
  - `app/signup/page.tsx`: the draft;
  - `tests/e2e/account.spec.ts`: two tests.

## 8. Smoother theme switching; confirming it's you before adding a trusted contact (13 December 2026)

### 8.1 Theme switch lag
- **How it was measured:** the release build (emulator flavour), in Chrome at a 412 × 915 phone size with the CPU slowed 4×. A `requestAnimationFrame` recorder ran in the page while the real Appearance control was tapped. Counts are frames missed in the 1.3 s after the tap.
- **Bisect** (before the fix, dropped frames per switch):

  | Change applied | Dropped frames |
  |---|---|
  | None (as built) | 15–17 |
  | CSS transitions off | 2–3 |
  | Backdrop blur off | 14–15 |
  | Both off | 2 |
  | Theme flipped directly, without React | 11–13 |

- **Cause:** every button, link and row, and the page itself, had a colour transition (220–320 ms). Changing theme started all of them at once, and each was repainted every frame.
- **Fix:** `lib/theme.ts` switches theme with transitions paused (`html[data-theme-switching]`, removed two frames later), so the new colours land in one frame.
- **After:** 2–4 dropped frames per switch (worst frame 33–67 ms at 4× slowdown), one style pass.
- **Tab switches:** 1–7 dropped frames before and after; no CSS feature stood out in the bisect. The cost is one script frame (≈ 55–60 ms at 4× slowdown) while React builds the new screen. Not changed.
- **Not measured on the phone:** its screen was off or locked during each attempt, and a sleeping WebView draws no frames.

### 8.2 Someone else adding themselves as your trusted contact
- **Risk:** whoever you add receives your alerts and live location once they accept. Someone holding your unlocked phone could type their own Safety ID into "Add a trusted contact", send the request, and accept it on their own phone. Copying your Safety ID is not the risk: someone using it can only send you a request, which you would have to accept.
- **Fix:** "Send request" now asks you to confirm it's you (`components/ConfirmIdentity.tsx`), in this order:
  1. The phone's own fingerprint, face or screen-lock PIN/pattern, through a new native plugin `RakshaDeviceAuth` (`android/.../security/DeviceAuthPlugin.java`, Android's `androidx.biometric` 1.1.0). Raksha never sees the fingerprint or the code, only whether the check passed. Cancelling stops the request.
  2. If the phone has no screen lock, or this isn't the Android app: your Safety PIN, with the usual wrong-PIN lockout. The duress PIN passes but quietly starts a hidden SOS and tells your contacts.
  3. Without a Safety PIN: your account password, checked with Firebase.
- **App lock with fingerprint:** when the Safety PIN app lock is on, Raksha can also open with the phone's fingerprint, face or screen lock. A new switch in Profile → Safety PIN controls this; it is on by default and shown only when the phone supports it. The prompt opens by itself, except while an SOS is active or a contact's alert is arriving, so the lock screen's SOS and 112 buttons stay in view. The Safety PIN still works.
- **Limits:**
  - This protects the app's own screens. It can't stop someone who knows your phone's screen-lock PIN.
  - The app lock still needs a Safety PIN to be set first. The PIN is the fallback if the sensor fails, and it carries the duress option.

### 8.3 Tests
- **`tests/e2e/contact-security.spec.ts` (new, 2 tests, both failed before the change):**
  - The account password is asked for; Cancel or a wrong password writes nothing to `contactRequests`.
  - With a Safety PIN set, the PIN is asked for instead; a wrong PIN writes nothing.
- **`tests/e2e/helpers.ts`:** `link()` now answers the confirmation (password, or `pin` if given). Every older test that links contacts passes with it.
- **Not covered by automated tests:** the fingerprint prompt itself, the fingerprint unlock, and the duress PIN in the confirmation sheet. On your phone (installed debug build) the plugin answered `{"available":true,"biometric":true}`. Nobody has tried the prompt with a real finger yet.

## 9. Legal links in the checkboxes, forgot password, shake to alert (13 December 2026)

### 9.1 Legal documents from the sign-up checkboxes
- Each document's name in the consent statements is now a link. It opens the document over the form: "Terms of Service" in the terms box, and "Privacy Policy" and "Security & Data Protection" in the privacy box. Tapping a link does not tick or untick its box.
- **Why the password had to be typed again:** reading a document used to open its page, which left the sign-up form. The form's text was kept for the session, deliberately never the password, so the password was lost.
- **Fix:** the documents open in a reader over the form (`components/legal/LegalReader.tsx`), so the form never leaves the screen and keeps everything, password included. The password is still never written to storage.
- Opening the reader adds a history entry (`?read=terms`), so Android's back key and the browser's Back close the document rather than leaving sign-up. "Done" closes it too. The "Legal documents" link under the form opens the same reader. The consent screen shown after a document changes uses it as well.
- The wording saved with each consent record (`lib/consent.ts`) is unchanged; only how it is displayed changed.
- The sign-in screen has a "Terms & privacy" link to `/legal`.

### 9.2 Forgot password
> **Changed later on 13 December 2026 (S-05 in `audit/SECURITY_REVIEW_2026-12-13.md`):** the SMS route below was removed, because a code to the number alone let whoever took over the number (a SIM swap) take the account. `/forgot-password` now only emails Firebase's reset link, and `lib/passwordReset.ts` is gone. The rest of this section describes the earlier version.

- "Forgot password?" on the sign-in screen opens `/forgot-password`.
- **Chosen: an SMS code to the account's mobile number.** Every account's number is confirmed by SMS at sign-up, which links it to the account, so a code to that number proves the person holds it. Firebase can only email a reset *link*; a typed email code would need a new server and an email-sending service (a paid change, not made).
- **Flow:** number → 6-digit code (Android can fill it in from the SMS) → new password twice → signed in and taken home.
- **How it's kept safe (`lib/passwordReset.ts`):**
  - The code is checked on a separate, in-memory Firebase connection, so the app never sees a half-finished reset.
  - Firebase creates an empty account when a code is entered for an unknown number. That account is deleted at once, and the page says no Raksha account uses the number.
  - The app signs in only after the new password is saved, with the account's email and that password.
- **Fallback:** "Email me a reset link instead" sends Firebase's reset email. The page gives the same answer whether or not an account exists, so it can't be used to probe for accounts.
- **Not checked:** the SMS on a real phone (tests use the Auth emulator's codes), and whether other signed-in devices are signed out after the change.

### 9.3 Shake to alert
- **Cause: the setting is off on the test phone.** Raksha's saved settings there have `shakeToAlert: false`, so the app never listened. Only the switch in Settings → Alerts changes it, and nothing in the code turns it off by itself.
- **How it was found:**
  - Android's sensor log showed no motion-sensor registration from Raksha during three sessions on screen.
  - I first took this as the in-app browser not delivering motion events, and built a native sensor plugin. It is **not** included.
  - Checking on the phone disproved that guess: a test listener in Raksha's page received 176 motion events in 3 s, and Android registered the sensor at once.
- **No code change was made.** Turning the switch on should make shake work while Raksha is on screen.
- **Not verified:** a real shake on the phone with the setting on. Whether the threshold (20 m/s², 4 alternating peaks in 1.5 s) suits a real hand shake is untested on a device.
- **Limit:** shake works only while Raksha is open and on screen. Detecting it with the screen off would need a native background service, which affects battery and Play's foreground-service review.

### 9.4 Tests
- **`tests/e2e/account.spec.ts`**, three consent tests rewritten for the reader. All three failed before the change, because the links and the reader didn't exist.
  - Each document opens from its own checkbox, over the form, without ticking it.
  - Done and Back both keep everything typed, the password included, and the password is never in storage.
  - The legal pages stay open for a signed-out visitor after the sign-in check has run (now reached from the sign-in screen's link).
- **`tests/e2e/forgot-password.spec.ts`** (new), three tests, all failing before the change:
  - The code resets the password; a wrong code, a weak password and a mismatch are refused; the old password stops working and no second account is made.
  - An unknown number is refused and leaves no account behind.
  - The email link is offered with the same answer for any email.
- **`tests/unit/routes.test.ts`:** `/forgot-password` is open while signed out.
- **Test fix, not a weakening:** `role="alert"` also matched Next.js's hidden route announcer, so the selector excludes it.

## 10. New logo (Kolam); theme script fixed (13 December 2026)

### 10.1 The logo
- **Chosen: concept 8, Kolam.** It is one unbroken line drawn round four dots, like the kolam drawn at a doorstep to guard a home. It was picked from ten concepts drawn from scratch.
- **Artwork:** `design/logo/final/`.
  - `raksha-mark.svg` is one path with real holes (even-odd fill), no strokes, no white fills. The skill's SVG audit scores it 100/100.
  - Black, red (`#D4283A`) and white versions; square, rounded and circle app icons; a favicon tile.
  - `build_mark.py` draws the mark and writes the files below. `render_assets.mjs` renders the PNGs with `sharp`.
- **Where it replaced the shield:**
  - In the app: `components/RakshaLogo.tsx`, one path in the current colour. Every screen that showed the shield (sign-in, sign-up, verify, app lock, consent, About) now shows the kolam without other changes.
  - Android launcher:
    - The adaptive icon is a white kolam on red, with a themed (monochrome) layer for Android 13+.
    - `drawable/ic_launcher_mark.xml` is a vector, so it is sharp at every density.
    - The legacy and round PNGs are redrawn for every density.
    - The old Capacitor foreground files are removed; nothing referenced them.
  - Status-bar notification icon: `ic_stat_raksha.xml`, a white kolam.
  - Splash screens (Android 11 and older), all 11 sizes: the round icon on the dark background. Android 12+ draws its splash from the launcher icon.
  - Browser tab: `app/favicon.ico` at 16, 32 and 48 px.
  - Play listing icon: `store/play-icon-512.png`. It is not uploaded; that is yours to do in Play Console.
- **Not checked:** trademark clearance (a professional search is advised before launch), and how each phone maker's launcher crops the adaptive icon. The new icon on the phone's home screen was not looked at: the debug build was installed while the phone was in use, and the app was not opened.

### 10.2 Theme script on start-up
- **Bug:** the script that applies the saved theme before the first frame never ran. Every page logged `SyntaxError: Function statements require a function name`. The app corrected the theme a moment later, once its JavaScript loaded, so a dark-theme user could see a light flash on start-up.
- **Cause:** `THEME_SCRIPT` lived in `lib/theme.ts`, a `"use client"` module. A plain string exported from a client module reaches a server component (`app/layout.tsx`) as a stub function, not the text. The page therefore held the stub's source in place of the script.
- **Fix:** the script and its storage key moved to `lib/themeScript.ts`, which is not client-only. `lib/theme.ts` imports the key from there. A semicolon now ends the script, so joining it to the low-end-phone script can't run them together.
- **Test:** `tests/e2e/theme-boot.spec.ts` blocks all of the app's JavaScript and checks that the saved theme (dark, then light) is still applied with no page errors. It failed before the fix (`Expected: "dark"`, `Received: "light"`) and passed after.

## 11. Red delete button, page ends clear the tab bar, first-run access request, shake fixes (13 December 2026)

### 11.1 Delete your account in red
- **Edit profile:** "Delete my account" is now a solid red button with white text. Before, it was pale pink with red text. All `danger` buttons share the style: Remove PINs, the safe walk's Send SOS now, and the shake countdown's Send SOS now.
- **About:** the "Delete your account" row has a red icon and label (`ListRow` gained `destructive`).

### 11.2 The last item could sit under the tab bar
- **Cause:** each page had a fixed bottom gap (`pb-16`, `pb-32` or `pb-36`) that ignored the phone's gesture or 3-button bar. The floating tab bar sits above that bar, so on a phone with a tall bar the end of a page ran underneath it.
- **Fix:** one utility, `pb-page`, used by every page, clears the tab bar plus the phone's bar plus a margin. `/verify` uses it too.
- **Test:** `tests/e2e/scroll.spec.ts` simulates a 48px phone bar and checks that the lowest item on four pages ends at least 12px above the tab bar once scrolled to the bottom.
  - **Before the fix:** Edit profile 4px above the bar, Profile 4px, About 58px *under* it.
  - **After:** all four pass.

### 11.3 Asking for location, camera and microphone at the start
- **New `components/AccessPrimer.tsx`:** once the account is verified (after sign-up, or after signing in on a new phone), a screen explains why Raksha needs location, camera and microphone. "Allow access" then shows Android's own prompts one after another.
  - **"Not now":** respected. Access can still be given from Profile → App access and the Home checklist.
  - **Shown once** per account on each phone, and never when everything is already allowed.
  - **Never covers** sign-up, verification, legal or consent screens.
  - **Notifications:** already requested at sign-in, as before.
- **Shared text:** the reasons are shared with Profile → App access (`ACCESS_REASONS` in `lib/permissions.ts`).
- **Test setup:** the end-to-end tests now start as someone who has already allowed camera and microphone, as well as location as before. The new `tests/e2e/permissions.spec.ts` withdraws them to test the screen. Four tests; the three that check the screen appears failed before the change.
- **Not checked on the phone:** Android's prompts themselves. Your phone already has these allowed, so it won't show the screen. A new account on a fresh install would.

### 11.4 Shake to alert
- **What the phone showed:** the setting was off again (`shakeToAlert: false`), and Raksha was signed out. Shake listens only while signed in, with the setting on and Raksha open on screen.
- **Bug fixed:** the alert settings (shake, voice) were saved only in the in-app browser's storage. Android can drop recent writes there when it closes the app, so a switch turned on shortly before could come back off. They are now saved to durable storage like the theme and PINs (`lib/persist.ts`, `lib/Store.tsx`).
- **New "Test shake"** in Settings → Alerts:
  - It shows the force of each swing against the force needed, counts swings, and says when a shake is recognised.
  - Nothing is sent, and the real countdown is paused while it's open.
  - It also says if the phone gives no motion readings at all.
- **Sensitivity unchanged:** 20 m/s², 4 alternating swings in 1.5 s. The test screen shows the real numbers from your hand, so it can be tuned from real readings instead of guesses.
- **Tests:**
  - New `tests/e2e/shake.spec.ts`, driven by the same motion events a phone sends:
    - a hard shake opens the countdown;
    - with the setting off nothing happens;
    - the test screen recognises a shake without starting a countdown, and the real listener works again once the test closes.
    - The test-screen test failed before the change. The first two passed before it too: they confirm detection already worked whenever the setting was on.
  - New unit test: the alert settings are kept in durable storage. It failed before the change.
- **Not verified:** a real shake on the phone.
- **Lint fix:** the logo render script from §10 used `require()`, which the project's lint forbids. It is now `render_assets.mjs` with imports, and its output is unchanged.

## 12. Hidden Safety ID, Android's real permission state, team order, settings kept across updates (13 December 2026)

### 12.1 Safety ID hidden behind the phone's lock
- **Contacts:** the Safety ID shows as dots. **View** asks for the fingerprint, face or screen lock (Android's own prompt, the same check used before sending a contact request). Only then are the ID and **Copy** shown.
- **Hidden again** after a minute, or on leaving the screen.
- **Fallback:** on a phone with no screen lock, or in a browser, the Safety PIN or the account password is asked instead, as for contact requests.
- **On the test phone,** the fingerprint check reports `available: true, biometric: true`. Adding a contact already asks for it, after **Send request**.
- **Tests:** `tests/e2e/safety-id.spec.ts` (new; failed before the change):
  - the ID is hidden;
  - Cancel and a wrong password keep it hidden;
  - the right one shows it, and Copy puts it on the clipboard;
  - it is hidden again on return.
- **Test helpers:** they now reveal the ID through the same check. `openContacts` waits for the screen to load, as the old wait on the visible ID did.

### 12.2 Permission prompts
- **Why no Android dialog appeared on the test phone:** Android had already granted location, camera, microphone and notifications (`dumpsys package`). Android shows its Allow / Don't allow dialog only for permissions not yet granted. No app can show it for one that is.
- **Bug fixed:**
  - **Cause:** inside the app, the browser's permission check reports "prompt" for all three even when Android has granted them. So the access screen appeared, and its button then did nothing visible.
  - **Fix:** the screen now asks Android directly, through `getCapabilities` (which now also reports camera and microphone).
- **Asked at each sign-in:** signing out now forgets that the screen was shown. The next sign-in asks again if anything is still missing.
- **New test:** "signing out and in again asks again if access is still missing" failed before the change.
- **To see Android's dialogs on the test phone:** remove the permissions in Settings → Apps → Raksha → Permissions, then sign out and in. A fresh install also works.

### 12.3 About: team in alphabetical order
- **Order:** Ashi Pathak, Diya Shivakumar, Srujan S. The list is also sorted on screen.
- **Test:** new; failed before the change.

### 12.4 Settings kept across updates
- **Bug, introduced in §11:** making the alert settings durable treated the existing saved value as stale and removed it on the first start after the update. On the test phone, `settings` was gone, so shake fell back to its default (on).
- **Fix:** start-up sync is now a tested function, `planSync` in `lib/persist.ts`. It has a version number: a key that becomes durable in an update is copied once from the cache instead of removed. After that, durable storage still wins, so a cleared PIN can't come back.
- **Tests:** four unit tests. They were written after the fix, so they don't show a before/after failure on the old logic.

### 12.5 Language: not done
- **Found:**
  - Only about 25 phrases have translations (`lib/i18n.ts`), used on Home and the shake countdown.
  - Every other screen is written directly in English, so changing the language can't change it.
  - The Indian-script text uses the phone's own fonts, because the app's font has only Latin letters.
- **What fixing it means:**
  - Moving roughly 700–900 phrases into the translation file and translating them into Hindi, Bengali, Telugu, Marathi, Tamil and Kannada.
  - Safety instructions and legal documents should be checked by native speakers.
  - Legal documents should probably stay in English as the binding version.
- **Status:** done in §13.

## 13. The whole app in six Indian languages (13 December 2026)

### 13.1 What changed
- **Before:** choosing a language changed only the SOS button and a few lines on Home (about 25 phrases).
- **Now:** every screen follows the chosen language: Hindi, Bengali, Telugu, Marathi, Tamil or Kannada. That covers the tab bar, every page, dialogs, error messages, the lock screen, incoming alerts and the SOS status.
- **Phrases:** 557 phrases in the code now go through translation, each translated into all six languages (3,342 translations).
- **How it works:**
  - The English phrase is the key (`t('…')` in `lib/i18n.ts`). A missing translation falls back to English, never to a blank.
  - Sentences with links or bold words use `tRich` (`lib/i18nRich.tsx`), so each language can put them in its own word order.
  - Counts have separate phrases for one and for many.
- **Language redraws everything:** the screens sit inside `LangRoot`, which redraws them when the language changes. The lock screen and incoming alerts sit outside it, so an alert on screen is never interrupted.
- **Remembered:** the chosen language is now kept in durable storage, like the alert settings, so an update or restart keeps it (persist version 3).
- **Three screens moved to the device:** About, Delete account and the Legal list now render on the phone, so they can follow the language. Their page titles are unchanged.

### 13.2 Kept in English on purpose
- **Legal documents and the consent statements at sign-up.** English is the binding version.
- **Messages sent to contacts,** including the default SMS text and walk updates. The recipient may not read the sender's language. The SMS text can still be edited.
- **Video titles and channel names.**

### 13.3 Review needed before release
- **Machine-assisted translations:** a native speaker should check each language, starting with the safety instructions and the SOS screens. Each translation file says this at the top.
- **Hindi and Marathi wording:** Raksha is for everyone, so both use gender-neutral forms throughout, including the user's own buttons ("I feel unsafe", "I've arrived safely") and the exit scripts. Where a past-tense verb would need a gender, the sentence is rephrased (for example "I'm safe at my destination"). A native speaker should confirm these read naturally.

### 13.4 Tests
- **Translation check (new, `tests/unit/i18n.test.ts`):**
  - Reads the code and finds every phrase passed to `t`, `tk` or `tRich`.
  - Checks that each language has a non-empty translation for every phrase, with the same `{placeholders}` and tags, and no leftover phrases the code no longer uses.
  - It failed before the translations were written ("557 phrases have no … translation") and passes now: 19 of 19.
- **Language kept across updates:** a new unit test in `persist.test.ts`.
- **End-to-end (new, `tests/e2e/language.spec.ts`, emulators):**
  - Switches to Hindi and checks Home, all four tabs and Profile.
  - Reloads to check the choice is remembered.
  - Switches to Kannada, then back to English.
  - Passes.
- **Unit tests:** 67 of 67 pass.
- **Full end-to-end suite (emulators):** 82 passed, 3 skipped. The skipped tests are the screenshot jobs, which run only when asked for.
- **Build:** `npm run build`, `npx cap sync android`, Android unit tests, release bundle and debug APK all succeeded.
- **Phone:** the debug APK is installed on the test phone. The new languages haven't been tried on the phone yet: choose one under Profile → Language.
