import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.herguard.app',
  appName: 'Raksha',
  webDir: 'out',
  android: {
    // Never load http:// content inside the https app shell.
    allowMixedContent: false,
    // webContentsDebuggingEnabled is left at Capacitor's default: on for debug
    // builds, off for release builds, so a released APK cannot be inspected.
  },
};

export default config;
