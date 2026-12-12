# Testing Raksha

All tests run against local Firebase emulators with a fake `demo-raksha` project. They never touch real users or the live database.

| Command | What it checks |
|---|---|
| `npm run test:rules` | 21 database security-rule tests: privacy, consent, blocking, forged alerts |
| `npm run test:e2e` | 12 end-to-end tests in Chrome (phone-sized): signup consent, public legal pages, two-person SOS, name spoofing, strangers blocked, blocking, account deletion |
| `node tests/android/device-check.mjs <dir>` | 11 checks inside the real Android app on an emulator or phone; saves screenshots to `<dir>` |

## Running the Android device checks

1. Build a debug app wired to the emulators, then install it:
   ```
   NEXT_PUBLIC_FIREBASE_EMULATORS=1 npm run build
   npx cap copy android
   cd android && gradlew assembleDebug
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```
2. Start the emulators: `firebase emulators:start --only auth,database,storage --project demo-raksha`
3. Let the phone reach them: `adb reverse tcp:9099 tcp:9099`, then do the same for 9000 and 9199.
4. Run `node tests/android/device-check.mjs <screenshot folder>`.

**Never ship this debug build.** For a release, run `npm run build` with no flag, then `npx cap sync android`. Only debug builds allow plain-HTTP traffic to `127.0.0.1`, through `android/app/src/debug/`.
