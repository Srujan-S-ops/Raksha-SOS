import { tk } from '@/lib/i18n';
/** Helpers for the device permissions Raksha relies on during an emergency. */
import { getCapabilities } from '@/lib/nativeEmergency';

export type PermState = 'granted' | 'denied' | 'prompt' | 'unknown';

/** Current state without showing a popup. 'unknown' when the browser can't tell us. */
export async function checkPermission(name: 'geolocation' | 'camera' | 'microphone'): Promise<PermState> {
  try {
    const status = await navigator.permissions.query({ name: name as PermissionName });
    return status.state as PermState;
  } catch {
    return 'unknown';
  }
}

/** Shows the location popup if needed. */
export function requestLocation(): Promise<boolean> {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(false);
    navigator.geolocation.getCurrentPosition(() => resolve(true), () => resolve(false), { timeout: 10000 });
  });
}

/** Shows the camera + microphone popup if needed, then releases the devices immediately. */
export async function requestCameraAndMic(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    stream.getTracks().forEach(t => t.stop());
    return true;
  } catch {
    return false;
  }
}

export type AccessKey = 'geolocation' | 'camera' | 'microphone';

/** Why Raksha needs each one: shown on the first-run request and on Profile → App access. */
export const ACCESS_REASONS: { key: AccessKey; label: string; why: string }[] = [
  { key: 'geolocation', label: tk('Location'), why: tk('Shared with your accepted contacts during an alert or safe walk. During an SOS it keeps updating with the screen locked (a notification shows while it does), and stops when you end the alert.') },
  { key: 'camera', label: tk('Camera'), why: tk('Records a short evidence clip during a red SOS.') },
  { key: 'microphone', label: tk('Microphone'), why: tk('Records sound with the clip, and for voice alerts if you turn them on.') },
];

/** The first-run access request is shown once per account on each phone. */
const askedKey = (uid: string) => `accessAsked:${uid}`;
export const accessAsked = (uid: string) => { try { return localStorage.getItem(askedKey(uid)) === '1'; } catch { return true; } };
export const markAccessAsked = (uid: string) => { try { localStorage.setItem(askedKey(uid), '1'); } catch { /* private mode */ } };

/**
 * Which of location, camera and microphone Raksha doesn't have yet. In the Android app this asks
 * Android itself: the in-app browser reports "prompt" even when Android has already granted them.
 */
export async function missingAccess(): Promise<AccessKey[]> {
  const caps = await getCapabilities();
  if (caps && caps.camera !== undefined && caps.microphone !== undefined) {
    const have: Record<AccessKey, boolean> = {
      geolocation: caps.fineLocation || caps.coarseLocation, camera: caps.camera, microphone: caps.microphone,
    };
    return ACCESS_REASONS.map(r => r.key).filter(k => !have[k]);
  }
  const states = await Promise.all(ACCESS_REASONS.map(async r => [r.key, await checkPermission(r.key)] as const));
  return states.filter(([, st]) => st !== 'granted').map(([k]) => k);
}

/** Signing out forgets the answer, so the next sign-in asks again if anything is still missing. */
export const forgetAccessAsked = (uid: string) => { try { localStorage.removeItem(askedKey(uid)); } catch { /* blocked */ } };
