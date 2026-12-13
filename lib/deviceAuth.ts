import { Capacitor, registerPlugin } from '@capacitor/core';
import { deviceUnlockEnabled, setDeviceUnlockEnabled } from './pin.ts';

/**
 * Proving it's the owner with a fingerprint or face registered on the phone, through the native
 * RakshaDeviceAuth plugin. Raksha only learns whether it passed.
 *
 * - Fingerprint or face only (Android "strong" biometrics), never the phone's own PIN or pattern:
 *   someone who knows that PIN must still need the Safety PIN.
 * - Off until the person switches it on (Profile → Safety PIN). Switching it on ties a key in the
 *   phone's secure hardware to the fingerprints and faces enrolled at that moment. If one is added
 *   later (perhaps by someone who knows the phone's PIN), Android destroys the key: the check reports
 *   "changed", and Raksha switches the option off until the owner turns it on again.
 * - Outside the Android app (a browser, an older app version) it is never used; callers fall back to
 *   the Safety PIN or the account password.
 */
export type NativeOutcome = 'ok' | 'cancelled' | 'unavailable' | 'changed';
/** fallback: ask for the Safety PIN or password instead. */
export type DeviceProof = 'ok' | 'cancelled' | 'fallback' | 'changed';

export type PromptText = { title: string; subtitle?: string; fallback: string };
export type Prompt = (text: PromptText) => Promise<NativeOutcome>;

interface DeviceAuthPlugin {
  status(): Promise<{ available: boolean }>;
  enroll(): Promise<{ ok: boolean }>;
  forget(): Promise<void>;
  authenticate(options: PromptText): Promise<{ outcome: NativeOutcome }>;
}

const plugin = registerPlugin<DeviceAuthPlugin>('RakshaDeviceAuth');
const native = () => Capacitor.isNativePlatform();

/** Whether this phone has a fingerprint or face that Raksha can use. */
export async function deviceAuthStatus(): Promise<{ available: boolean }> {
  if (!native()) return { available: false };
  try { return { available: (await plugin.status()).available }; } catch { return { available: false }; }
}

const nativePrompt: Prompt = async (text) => {
  if (!native()) return 'unavailable';
  try {
    const { outcome } = await plugin.authenticate(text);
    return outcome === 'ok' || outcome === 'cancelled' || outcome === 'changed' ? outcome : 'unavailable';
  } catch {
    return 'unavailable';
  }
};

/** Asks for the fingerprint or face, if the person switched it on. `prompt` is replaceable for tests. */
export async function proveWithDevice(uid: string, text: PromptText, prompt: Prompt = nativePrompt): Promise<DeviceProof> {
  if (!uid || !deviceUnlockEnabled(uid)) return 'fallback';
  const outcome = await prompt(text);
  if (outcome === 'changed') {
    await setDeviceUnlockEnabled(uid, false);
    return 'changed';
  }
  return outcome === 'unavailable' ? 'fallback' : outcome;
}

/** Switches it on: ties a new hardware key to the fingerprints and faces enrolled now. */
export async function enableDeviceUnlock(uid: string): Promise<boolean> {
  if (!native()) return false;
  let ok = false;
  try { ok = (await plugin.enroll()).ok; } catch { ok = false; }
  if (ok) await setDeviceUnlockEnabled(uid, true);
  return ok;
}

export async function disableDeviceUnlock(uid: string): Promise<void> {
  await setDeviceUnlockEnabled(uid, false);
  if (native()) { try { await plugin.forget(); } catch { /* nothing stored */ } }
}
