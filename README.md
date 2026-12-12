# Raksha

A personal safety app for Android. Hold the SOS button and the people you trust get an alert with your live location, even when their app is closed.

## What it does

- **SOS:** hold for 2 seconds. Accepted contacts get a push notification, your live location and a short evidence clip.
- **Hidden SOS:** a working calculator screen that sends an alert when you tap 0 five times.
- **Shake or voice:** shake the phone, or say "help" or "bachao", to start a 10-second countdown to SOS.
- **Safe walk:** contacts are alerted if you don't check in on time.
- **Fake call and exit scripts:** a reason to leave an uncomfortable situation.
- **SMS backup:** a ready-made text for when there is no internet.
- **Safe places:** nearby police stations and hospitals.

Contacts must accept each other before anyone can send them alerts.

## Stack

- Next.js (static export), React, Tailwind CSS
- Capacitor (Android)
- Firebase: Authentication, Realtime Database, Storage, Cloud Functions, Cloud Messaging
- Leaflet with OpenStreetMap

## Development

```bash
npm install
npm run dev              # http://localhost:3000
npm run test:rules       # database security rules
npm run test:e2e         # app tests against local Firebase emulators
```

Building and testing the Android app is covered in [docs/TESTING.md](docs/TESTING.md). Launch steps are in [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md).

The Firebase config in `lib/firebase.ts` and `android/app/google-services.json` is public by design. User data is protected by `database.rules.json` and `storage.rules`. Never put secrets in the app.

## Team

Srujan S, Ashi Pathak, Diya Shivakumar
