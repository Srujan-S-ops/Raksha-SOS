# Raksha launch checklist

From the pre-launch audit of 12 December 2026. Tick items off as you go.

## Before you push this version
- [x] Fill in `operatorName` and `contactEmail` in `lib/legal.ts`. These are your legal name (or company) and a support email. They appear in the Terms and Privacy Policy and are required by Google Play and India's DPDP Act.

## Must do before a public (commercial) launch
- [x] **Push notifications.** `notifyIncomingAlert` (functions/index.js) sends an FCM notification when an alert lands in a contact's inbox, so it arrives even with Raksha closed. Capped at 3 instances, 256 MiB, 30 s.
- [ ] **Billing after the free trial.** Blaze is running on the Google Cloud free trial (ends 13 March 2027). Before then, upgrade to a paid billing account in the Firebase console or Cloud Functions stop, and set a ₹100 budget alert.
- [x] **Hosting.** The website now runs on Firebase Hosting at https://safety-for-women-762c5.web.app (free, commercial use allowed). Deploy with `firebase deploy --only hosting`. Remove the Vercel project when you're ready; Vercel's free plan is non-commercial.
- [ ] **Firebase console:**
  - Restrict the web API key to the Firebase APIs (Google Cloud → APIs & Services → Credentials).
  - Turn on App Check with Play Integrity.
  - On Blaze, set a budget alert *and* keep `maxInstances` caps. Alerts do not stop spending.
- [ ] **Evidence clips:** Blaze is on, but Storage is not set up yet. In the Firebase console open Storage → Get started (location asia-southeast1, production mode), then deploy `storage.rules`.
- [ ] Test on at least 3 real Android phones with the screen locked, in battery saver, and offline. Check what is and isn't delivered.
- [ ] Have a lawyer review the Terms and Privacy Policy before you charge money or advertise.

## Google Play
- [x] App ID set to `com.raksha.sos`. It can never change after the first upload.
- [ ] Check that the name "Raksha" doesn't clash with existing Play apps or trademarks.
- [ ] Create a Play Console developer account (US$25 one time) and complete identity verification.
- [ ] Build: `npm run build` (never with `NEXT_PUBLIC_FIREBASE_EMULATORS`), then `npx cap sync android`. Android Studio and the Android SDK are installed. Create the upload key once, in `android/`: `keytool -genkeypair -v -keystore raksha-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload` (keytool comes with Android Studio's JDK; choose your own password). Then create `android/keystore.properties` with four lines: `storeFile=raksha-upload.jks`, `storePassword=…`, `keyAlias=upload`, `keyPassword=…`. Both files are git-ignored: **back them up** somewhere safe (a password manager plus an offline copy). Build with `cd android && ./gradlew bundleRelease`; the signed bundle is `android/app/build/outputs/bundle/release/app-release.aab`. Use Play App Signing, so losing the upload key is recoverable through Play support.
- [ ] **SMS verification on release builds.** After the first upload, copy the **App signing key** SHA-1 and SHA-256 from Play Console → Test and release → App integrity, and add both in Firebase → Project settings → Raksha Android → Add fingerprint. Add your upload key's fingerprints too. Without them, the phone-number step fails on phones that installed from Play. (The debug fingerprints are already added.)
- [ ] New personal accounts must run a **closed test with at least 12 testers for 14 days** before production.
- [ ] Store listing:
  - Short and full description: don't claim it replaces emergency services.
  - 512×512 icon: `store/play-icon-512.png`.
  - 1024×500 feature graphic.
  - At least 2 phone screenshots.
- [ ] App content:
  - Privacy policy URL: `https://safety-for-women-762c5.web.app/privacy`.
  - Account deletion URL: `https://safety-for-women-762c5.web.app/delete-account`, which covers in-app deletion and deletion by email.
  - Data safety form. Data collected: name, email, **your own mobile number** (Personal info → Phone number; purposes: account management, fraud prevention and security; required), contacts' names and phone numbers, precise location, audio and video, messages, and device or other IDs (the push notification token). Data is encrypted in transit and users can request deletion. Data is not sold or used for ads.
  - Content rating questionnaire.
  - Target audience: 18+.
  - Ads: none.
- [ ] **Keep the legal pages online after launch.** Play requires the privacy-policy and account-deletion URLs to stay live, so keep Firebase Hosting serving at least `/privacy`, `/terms` and `/delete-account` (free) even when the website is no longer used as an app.
- [ ] Permissions are foreground only (location, camera, microphone). No background-location declaration is needed. If you add background location later, Play requires a review and a video.

## Done in code (12 Dec 2026)
- Age confirmation (18+) and Terms/Privacy consent at signup, recorded in the database. Existing users are asked once.
- Terms of Use page with an emergency disclaimer and liability limits.
- Full privacy policy covering processors, retention, rights, grievances, deletion without the app, and children.
- No third-party CDN for map icons. YouTube uses privacy-enhanced mode.
- Security headers via `vercel.json`.
- Form labels linked to their inputs.
- Real app icon, adaptive icon and splash screen.
- Signing keys git-ignored.
- AI function capped at 2 instances.
- 21 database-rules tests (`npm run test:rules`).
- Cost guards: the inbox downloads only the latest 50 messages, and incoming alerts only the last 12 hours (indexed queries).

## Done in code (second pass, 12 Dec 2026)
- Android app tested on an Android 16 emulator: dark system bars, edge-to-edge spacing, Back goes back a screen and sends the app to the background from Home, so an active SOS keeps running.
- A sender is always shown by the name you saw when you accepted them; a contact can't relabel an alert as "Mom".
- Public `/delete-account` page meets Google Play's deletion-URL rules.
- The unfinished AI chat was left out of the app, and its code was deleted on 13 Dec 2026.
- Fixed: new users were labelled "User" to contacts; the edit-profile name stayed blank after a reload; tapping Send or Delete before sign-in had loaded failed; a WebView reload showed the home screen under another address.
- Tests: 21 rules + 12 end-to-end + 11 on-device checks (see `docs/TESTING.md`).
