"use client";
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { auth } from '@/lib/firebase';

/**
 * Bridge to the native Android emergency layer (android/.../emergency). On Android it keeps live
 * location flowing during an SOS with the screen locked or the app in the background (a foreground
 * location service), and runs safe-walk timers as system alarms. On the web every call is a no-op
 * and the app keeps its browser-only behaviour.
 *
 * The native side gets the user's Firebase refresh token while a session is active, so it can write
 * with the user's own identity (the database rules still apply). It stores it encrypted with an
 * Android Keystore key, only sends it to Google's token service and Raksha's database, and deletes it
 * when the SOS / walk ends or the user signs out.
 */

export type NativeFix = { lat: number; lng: number; accuracy?: number; at: number };
export type NativeState = { state: string; detail: string };
export type NativeSession = {
  uid: string; alertId: string; level: 'yellow' | 'orange' | 'red'; senderName: string;
  hidden: boolean; startedAt: number; contacts: string[]; lastFix?: NativeFix;
};
export type NativeWalk = { uid: string; deadline: number; graceMs: number; destination: string; fired: boolean; contacts: string[] };
export type Capabilities = {
  sdk: number; fineLocation: boolean; coarseLocation: boolean; notifications: boolean; exactAlarms: boolean;
  /** Missing in app versions before camera and microphone were reported. */
  camera?: boolean; microphone?: boolean;
  backgroundRestricted: boolean; batterySaver: boolean; ignoringBatteryOptimizations: boolean;
};

interface RakshaEmergencyPlugin {
  startSession(o: {
    uid: string; alertId: string; level: string; senderName: string; contacts: string[]; hidden: boolean;
    mode: string; refreshToken: string; lat?: number; lng?: number; accuracy?: number;
  }): Promise<{ started: boolean; reason?: string; alertId?: string; alreadyRunning?: boolean }>;
  updateContacts(o: { alertId: string; contacts: string[] }): Promise<{ updated: boolean }>;
  stopSession(o: { alertId: string }): Promise<{ stopped: boolean }>;
  haltSession(): Promise<void>;
  getState(): Promise<{ running: boolean; session: NativeSession | null; walk: NativeWalk | null; pendingStop: boolean }>;
  scheduleWalk(o: {
    uid: string; deadline: number; graceMs: number; destination: string; senderName: string; contacts: string[];
    mode: string; refreshToken: string; lat?: number; lng?: number; accuracy?: number;
  }): Promise<{ scheduled: boolean; exact?: boolean; reason?: string }>;
  cancelWalk(): Promise<void>;
  getCapabilities(): Promise<Capabilities>;
  openExactAlarmSettings(): Promise<void>;
  openAppSettings(): Promise<void>;
  addListener(event: 'location', cb: (f: NativeFix) => void): Promise<PluginListenerHandle>;
  addListener(event: 'state', cb: (s: NativeState) => void): Promise<PluginListenerHandle>;
}

const plugin = registerPlugin<RakshaEmergencyPlugin>('RakshaEmergency');

/** True in the Android app (where the native layer exists). */
export const nativeAvailable = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

/** Which fixed endpoint set the native layer must use (it refuses the emulator in release builds). */
const mode = () => (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === '1' ? 'emulator' : 'production');

const refreshToken = () => auth.currentUser?.refreshToken || '';

const loc = (l?: { lat: number; lng: number; accuracy?: number } | null) =>
  l ? { lat: l.lat, lng: l.lng, ...(l.accuracy !== undefined ? { accuracy: l.accuracy } : {}) } : {};

/** Starts the native live-location service for an alert. Never throws: the web path keeps working. */
export async function startNativeSession(o: {
  uid: string; alertId: string; level: string; senderName: string; contacts: string[]; hidden: boolean;
  location?: { lat: number; lng: number; accuracy?: number } | null;
}): Promise<{ started: boolean; reason?: string; alertId?: string }> {
  if (!nativeAvailable()) return { started: false, reason: 'web' };
  const token = refreshToken();
  if (!token) return { started: false, reason: 'no_session' };
  try {
    const { location, ...rest } = o;
    return await plugin.startSession({ ...rest, ...loc(location), mode: mode(), refreshToken: token });
  } catch (e) {
    return { started: false, reason: (e as { code?: string })?.code || 'error' };
  }
}

export async function updateNativeContacts(alertId: string, contacts: string[]) {
  if (!nativeAvailable()) return;
  try { await plugin.updateContacts({ alertId, contacts }); } catch { /* service not running */ }
}

export async function stopNativeSession(alertId: string) {
  if (!nativeAvailable()) return;
  try { await plugin.stopSession({ alertId }); } catch { /* nothing running */ }
}

/** Sign-out: stop native sharing and forget the stored session (the alert itself stays active). */
export async function haltNative() {
  if (!nativeAvailable()) return;
  try { await plugin.haltSession(); } catch { /* ignore */ }
}

export async function getNativeState() {
  if (!nativeAvailable()) return null;
  try { return await plugin.getState(); } catch { return null; }
}

export async function scheduleNativeWalk(o: {
  uid: string; deadline: number; graceMs: number; destination: string; senderName: string; contacts: string[];
  location?: { lat: number; lng: number; accuracy?: number } | null;
}) {
  if (!nativeAvailable()) return { scheduled: false, reason: 'web' };
  const token = refreshToken();
  if (!token) return { scheduled: false, reason: 'no_session' };
  try {
    const { location, ...rest } = o;
    return await plugin.scheduleWalk({ ...rest, ...loc(location), mode: mode(), refreshToken: token });
  } catch (e) {
    return { scheduled: false, reason: (e as { code?: string })?.code || 'error' };
  }
}

export async function cancelNativeWalk() {
  if (!nativeAvailable()) return;
  try { await plugin.cancelWalk(); } catch { /* ignore */ }
}

export async function getCapabilities(): Promise<Capabilities | null> {
  if (!nativeAvailable()) return null;
  try { return await plugin.getCapabilities(); } catch { return null; }
}

export const openExactAlarmSettings = () => (nativeAvailable() ? plugin.openExactAlarmSettings().catch(() => {}) : Promise.resolve());
export const openAppSettings = () => (nativeAvailable() ? plugin.openAppSettings().catch(() => {}) : Promise.resolve());

export function onNativeLocation(cb: (f: NativeFix) => void): () => void {
  if (!nativeAvailable()) return () => {};
  const h = plugin.addListener('location', cb);
  return () => { h.then(x => x.remove()).catch(() => {}); };
}

export function onNativeState(cb: (s: NativeState) => void): () => void {
  if (!nativeAvailable()) return () => {};
  const h = plugin.addListener('state', cb);
  return () => { h.then(x => x.remove()).catch(() => {}); };
}

/** Same ID the native alarm and the server use for a missed check-in (one alert, one push). */
export const walkAlertId = (uid: string, deadline: number) => `alert_${uid}_${deadline}`;
export const walkMessageId = (deadline: number) => `msg_walk_${deadline}`;
