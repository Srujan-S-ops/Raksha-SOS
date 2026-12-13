import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * The phone's own identity check (fingerprint, face or screen lock), through the native
 * RakshaDeviceAuth plugin. Raksha only learns whether it passed. Outside the Android app (a
 * browser, an older app version without the plugin) it reports "unavailable" and callers fall
 * back to the Safety PIN or the account password.
 */
export type DeviceAuthOutcome = 'ok' | 'cancelled' | 'unavailable';

interface DeviceAuthPlugin {
  status(): Promise<{ available: boolean; biometric: boolean }>;
  authenticate(options: { title: string; subtitle?: string }): Promise<{ outcome: DeviceAuthOutcome }>;
}

const plugin = registerPlugin<DeviceAuthPlugin>('RakshaDeviceAuth');

export async function deviceAuthStatus(): Promise<{ available: boolean; biometric: boolean }> {
  if (!Capacitor.isNativePlatform()) return { available: false, biometric: false };
  try { return await plugin.status(); } catch { return { available: false, biometric: false }; }
}

export async function confirmWithDevice(title: string, subtitle?: string): Promise<DeviceAuthOutcome> {
  if (!Capacitor.isNativePlatform()) return 'unavailable';
  try {
    const { outcome } = await plugin.authenticate({ title, ...(subtitle ? { subtitle } : {}) });
    return outcome === 'ok' || outcome === 'cancelled' ? outcome : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
