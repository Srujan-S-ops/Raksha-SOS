# File review checklist

Every git-tracked file (148) plus files new on this branch (11).
Key: **Full** = read line by line · **Skim** = read for data, network, storage and timer use (UI-only or legal-text files) · **Config** = reviewed as configuration · **Asset** = binary or generated resource (icons, splash, Gradle wrapper jar), not reviewed as code.

Totals: Config: 29 · Skim: 29 · Full: 50 · Asset: 40 · Full (new): 11.

**Excluded, not tracked:** `node_modules/` (covered by `npm audit`), `.next/`, `out/` (build output, scanned for secrets), `android/app/src/main/assets/public` (copy of `out/`), `.claude/worktrees/*` (stale agent worktree, not app code), `brag-output/`, `android/.idea/` (untracked IDE settings, left untouched), `.env.local` (only variable names were read: F-18).

| File | Review | Notes |
|---|---|---|
| `.claude/launch.json` | Config |  |
| `.firebaserc` | Config |  |
| `.gitignore` | Config | Covers .env*, keystores, keystore.properties, build output |
| `AGENTS.md` | Skim |  |
| `CLAUDE.md` | Skim |  |
| `README.md` | Skim |  |
| `android/.gitignore` | Config |  |
| `android/app/.gitignore` | Config |  |
| `android/app/build.gradle` | Config | targetSdk via variables 36; no signing config; minify off |
| `android/app/capacitor.build.gradle` | Config |  |
| `android/app/google-services.json` | Config | Public client config (no secrets) |
| `android/app/proguard-rules.pro` | Config |  |
| `android/app/src/debug/AndroidManifest.xml` | Full |  |
| `android/app/src/debug/res/xml/network_security_config.xml` | Full |  |
| `android/app/src/main/AndroidManifest.xml` | Full | Exported components, cleartext, backup (F-16) |
| `android/app/src/main/java/com/raksha/sos/MainActivity.java` | Full |  |
| `android/app/src/main/res/drawable-land-hdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-land-mdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-land-xhdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-land-xxhdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-land-xxxhdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-port-hdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-port-mdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-port-xhdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-port-xxhdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-port-xxxhdpi/splash.png` | Asset |  |
| `android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml` | Asset |  |
| `android/app/src/main/res/drawable/ic_launcher_background.xml` | Asset |  |
| `android/app/src/main/res/drawable/splash.png` | Asset |  |
| `android/app/src/main/res/layout/activity_main.xml` | Asset |  |
| `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` | Asset |  |
| `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml` | Asset |  |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher.png` | Asset |  |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png` | Asset |  |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png` | Asset |  |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher.png` | Asset |  |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png` | Asset |  |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png` | Asset |  |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher.png` | Asset |  |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png` | Asset |  |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png` | Asset |  |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png` | Asset |  |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png` | Asset |  |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png` | Asset |  |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` | Asset |  |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png` | Asset |  |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png` | Asset |  |
| `android/app/src/main/res/values-night/colors.xml` | Asset |  |
| `android/app/src/main/res/values/colors.xml` | Asset |  |
| `android/app/src/main/res/values/ic_launcher_background.xml` | Asset |  |
| `android/app/src/main/res/values/strings.xml` | Asset |  |
| `android/app/src/main/res/values/styles.xml` | Asset |  |
| `android/app/src/main/res/xml/file_paths.xml` | Asset |  |
| `android/build.gradle` | Config |  |
| `android/capacitor.settings.gradle` | Config |  |
| `android/gradle.properties` | Config |  |
| `android/gradle/wrapper/gradle-wrapper.jar` | Asset |  |
| `android/gradle/wrapper/gradle-wrapper.properties` | Config |  |
| `android/gradlew` | Config |  |
| `android/gradlew.bat` | Config |  |
| `android/settings.gradle` | Config |  |
| `android/variables.gradle` | Config |  |
| `app/_ai-chat/page.tsx` | Skim | Skim: private folder, not routed (confirmed by the build route list) |
| `app/about/page.tsx` | Skim |  |
| `app/contacts/page.tsx` | Full |  |
| `app/delete-account/page.tsx` | Skim |  |
| `app/fake-call/page.tsx` | Skim |  |
| `app/favicon.ico` | Asset |  |
| `app/globals.css` | Skim |  |
| `app/layout.tsx` | Full |  |
| `app/login/page.tsx` | Full |  |
| `app/messages/page.tsx` | Full |  |
| `app/page.tsx` | Full |  |
| `app/privacy/page.tsx` | Skim |  |
| `app/profile/edit/page.tsx` | Full |  |
| `app/profile/page.tsx` | Full |  |
| `app/safe-spaces/page.tsx` | Full |  |
| `app/settings/access/page.tsx` | Full |  |
| `app/settings/alerts/page.tsx` | Full |  |
| `app/settings/language/page.tsx` | Skim |  |
| `app/settings/pin/page.tsx` | Full | F-06 |
| `app/signup/page.tsx` | Full |  |
| `app/smart-excuse/page.tsx` | Skim |  |
| `app/sms/page.tsx` | Full |  |
| `app/terms/page.tsx` | Skim |  |
| `app/tools/page.tsx` | Skim |  |
| `app/verify/page.tsx` | Full |  |
| `app/videos/page.tsx` | Skim |  |
| `app/walk/page.tsx` | Full | F-03 |
| `capacitor.config.ts` | Config | No mixed content; debugging default (off in release) |
| `components/BackButton.tsx` | Skim |  |
| `components/BottomNav.tsx` | Skim |  |
| `components/CalculatorMode.tsx` | Full |  |
| `components/ConfirmSafeDialog.tsx` | Full | F-07 |
| `components/ConsentGate.tsx` | Full |  |
| `components/DeleteAccountForm.tsx` | Full |  |
| `components/EmergencyOverlay.tsx` | Full | F-01, F-12 disclosure |
| `components/GlobalAlerts.tsx` | Full |  |
| `components/HoldSOSButton.tsx` | Full |  |
| `components/IncomingAlert.tsx` | Full | F-10 |
| `components/PrivacyPolicy.tsx` | Skim |  |
| `components/RakshaLogo.tsx` | Skim |  |
| `components/SafeMapViewer.tsx` | Full | Sends location to Overpass (disclosed) |
| `components/SetupChecklist.tsx` | Skim |  |
| `components/ShakeAlertOverlay.tsx` | Full |  |
| `components/ThemeSync.tsx` | Skim |  |
| `components/ui.tsx` | Skim |  |
| `database.rules.json` | Full | Every rule reviewed; hardened (F-02, receipts, location) |
| `docs/LAUNCH-CHECKLIST.md` | Skim |  |
| `docs/TESTING.md` | Skim |  |
| `eslint.config.mjs` | Config |  |
| `firebase.json` | Config | Hosting security headers; emulator ports |
| `functions/.gitignore` | Config |  |
| `functions/ai-chat.js` | Skim | Skim: not exported, not deployed; has its own rate limiter and secret via Secret Manager; calls initializeApp again (would clash if required from index.js) |
| `functions/index.js` | Full | F-08 |
| `functions/package-lock.json` | Config | npm audit 0 |
| `functions/package.json` | Config |  |
| `hooks/useAudioSiren.ts` | Full | F-14 |
| `hooks/useAudioVault.ts` | Full |  |
| `hooks/useLocation.ts` | Full | Safe places only; watch cleared on unmount |
| `hooks/usePresence.ts` | Full |  |
| `hooks/useRingtone.ts` | Skim | Skim: fake-call ringtone; same non-memoised pattern as the old siren (cosmetic, not safety) |
| `hooks/useSensors.ts` | Full |  |
| `lib/Store.tsx` | Full | Core data and SOS logic. F-01, F-04, F-05, F-09, F-10, F-13 fixed |
| `lib/account.ts` | Full |  |
| `lib/authErrors.ts` | Full |  |
| `lib/firebase.ts` | Full | Public config; emulator only when the flag is inlined as 1 |
| `lib/i18n.ts` | Skim |  |
| `lib/legal.ts` | Full |  |
| `lib/permissions.ts` | Full |  |
| `lib/phoneVerify.ts` | Full |  |
| `lib/pin.ts` | Full | F-06; F-21 (info) |
| `lib/push.ts` | Full |  |
| `lib/safeMath.ts` | Full |  |
| `lib/theme.ts` | Skim |  |
| `next.config.ts` | Config | F-15 |
| `package-lock.json` | Config | npm audit 0 |
| `package.json` | Config | Scripts, override (F-17) |
| `playwright.config.ts` | Config |  |
| `postcss.config.mjs` | Config |  |
| `storage.rules` | Full | Hardened (F-11, F-02) |
| `store/play-icon-512.png` | Asset |  |
| `tests/android/device-check.mjs` | Skim |  |
| `tests/database.rules.test.mjs` | Full |  |
| `tests/e2e/app.spec.ts` | Full |  |
| `tests/e2e/helpers.ts` | Full |  |
| `tests/e2e/tour.spec.ts` | Skim |  |
| `tsconfig.json` | Config |  |
| `android/app/src/main/res/xml/data_extraction_rules.xml` | Full (new) | New (F-16) |
| `functions/alertPush.js` | Full (new) | New (F-08) |
| `functions/test/alertPush.test.js` | Full (new) |  |
| `hooks/useSafeWalkWatchdog.ts` | Full (new) |  |
| `lib/safeWalk.ts` | Full (new) |  |
| `lib/sosLogic.ts` | Full (new) |  |
| `tests/e2e/sos.spec.ts` | Full (new) |  |
| `tests/storage.rules.test.mjs` | Full (new) |  |
| `tests/unit/authErrors.test.ts` | Full (new) |  |
| `tests/unit/safeMath.test.ts` | Full (new) |  |
| `tests/unit/sosLogic.test.ts` | Full (new) |  |

## Phase 2 files (12 Dec 2026), reviewed and tested
- [x] `android/app/src/main/java/com/raksha/sos/emergency/*.java` (18 files): reviewed; JVM and emulator tests
- [x] `android/app/src/main/java/com/raksha/sos/MainActivity.java`, `AndroidManifest.xml`, `build.gradle`, `res/drawable/ic_stat_raksha.xml`, `res/values/styles.xml`
- [x] `android/app/src/test/java/com/raksha/sos/emergency/*` (4 test classes)
- [x] `lib/nativeEmergency.ts`, `lib/Store.tsx`, `lib/safeWalk.ts`, `lib/account.ts`, `hooks/useSafeWalkWatchdog.ts`, `app/walk/page.tsx`, `components/EmergencyOverlay.tsx`, `components/SetupChecklist.tsx`, `components/PrivacyPolicy.tsx`, `app/settings/access/page.tsx`
- [x] `functions/safeWalk.js`, `functions/alertPush.js`, `functions/index.js`, `functions/test/*`
- [x] `database.rules.json`, `tests/database.rules.test.mjs`, `tests/e2e/*`, `tests/android/*`
