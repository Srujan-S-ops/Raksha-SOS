import { t } from './i18n.ts';
/**
 * Safety PIN / duress PIN, stored only on this device as salted SHA-256 hashes.
 * The PIN never leaves the phone and is never stored in plain text.
 * Stored durably (lib/persist.ts) so a PIN can't silently disappear when Android kills the app.
 */
import { persistGet, persistSet } from './persist.ts';
import { pinLockoutMs } from './sosLogic.ts';

export type PinHashes = { safe: string; duress?: string };
export type PinResult = 'safe' | 'duress' | 'wrong';

const key = (uid: string) => `pins:${uid}`;
const failsKey = (uid: string) => `pinFails:${uid}`;
const lockKey = (uid: string) => `appLock:${uid}`;
const deviceUnlockKey = (uid: string) => `deviceUnlock:${uid}`;

export const isValidPin = (pin: string) => /^\d{4,6}$/.test(pin);

export async function hashPin(uid: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`raksha-pin:${uid}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function loadPins(uid: string): PinHashes | null {
  if (!uid) return null;
  try {
    const v = JSON.parse(persistGet(key(uid)) || 'null');
    return v && typeof v.safe === 'string' ? v : null;
  } catch {
    return null;
  }
}

export async function storePins(uid: string, pins: PinHashes | null) {
  // Never save under an empty account: the PIN would silently never be asked for.
  if (!uid) throw new Error(t('Not signed in yet.'));
  await persistSet(key(uid), pins ? JSON.stringify(pins) : null);
  if (!pins) await persistSet(failsKey(uid), null);
}

export async function checkPin(uid: string, pin: string): Promise<PinResult> {
  const pins = loadPins(uid);
  if (!pins) return 'safe';
  const h = await hashPin(uid, pin);
  if (h === pins.safe) return 'safe';
  if (pins.duress && h === pins.duress) return 'duress';
  return 'wrong';
}

/** Ask for the PIN when Raksha is opened. On by default once a PIN is set. */
export const appLockEnabled = (uid: string) => !!loadPins(uid) && persistGet(lockKey(uid)) !== 'off';
export const setAppLockEnabled = (uid: string, on: boolean) => persistSet(lockKey(uid), on ? null : 'off');

/**
 * Let the app lock open with a fingerprint or face registered on the phone (never the phone's own
 * PIN or pattern). Off until the person switches it on: someone who knows the phone's PIN could have
 * added their own fingerprint, so this is the owner's choice. The old default ('on' meant no value)
 * is not carried over.
 */
export const deviceUnlockEnabled = (uid: string) => persistGet(deviceUnlockKey(uid)) === 'on';
export const setDeviceUnlockEnabled = (uid: string, on: boolean) => persistSet(deviceUnlockKey(uid), on ? 'on' : null);

/* Wrong-PIN counter: shared by the app lock and the "I'm safe" dialog, and kept across restarts,
   so guessing can't be reset by closing the app. */
type Fails = { count: number; until: number };
function loadFails(uid: string): Fails {
  try {
    const v = JSON.parse(persistGet(failsKey(uid)) || 'null');
    if (v && typeof v.count === 'number' && typeof v.until === 'number') return v;
  } catch { /* corrupt */ }
  return { count: 0, until: 0 };
}

export type PinAttempt =
  | { result: 'safe' }
  | { result: 'duress' }
  | { result: 'wrong'; waitMs: number }
  | { result: 'locked'; waitMs: number };

/**
 * Checks a PIN with lockout after repeated wrong guesses. The duress PIN always works, even while
 * locked out: it must never fail someone who is being forced.
 */
export async function attemptPin(uid: string, pin: string, now = Date.now()): Promise<PinAttempt> {
  const result = await checkPin(uid, pin);
  const fails = loadFails(uid);
  if (result === 'duress') { await persistSet(failsKey(uid), null); return { result }; }
  if (fails.until > now) return { result: 'locked', waitMs: fails.until - now };
  if (result === 'safe') { await persistSet(failsKey(uid), null); return { result }; }
  const count = fails.count + 1;
  const lock = pinLockoutMs(count);
  await persistSet(failsKey(uid), JSON.stringify({ count, until: now + lock }));
  return { result: 'wrong', waitMs: lock };
}
