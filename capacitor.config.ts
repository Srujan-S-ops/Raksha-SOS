import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.raksha.sos',
  appName: 'Raksha',
  webDir: 'out',
  android: {
    // Never load http:// content inside the https app shell.
    allowMixedContent: false,
    // webContentsDebuggingEnabled is left at Capacitor's default: on for debug
    // builds, off for release builds, so a released APK cannot be inspected.
  },
  plugins: {
    // Edge-to-edge: Capacitor passes the status/navigation bar sizes to CSS as --safe-area-inset-*.
    // DEFAULT follows the phone until the app sets the style for the chosen theme (lib/theme.ts).
    SystemBars: { insetsHandling: 'css', style: 'DEFAULT' },
    // Native phone check (lib/phoneVerify.ts): Android sends the SMS code, but the web SDK
    // keeps the session, so the native side never signs in.
    FirebaseAuthentication: { skipNativeAuth: true, providers: ['phone'] },
  },
};

export default config;
