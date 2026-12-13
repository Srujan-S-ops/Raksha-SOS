import { t } from './i18n.ts';
/**
 * Safety PIN / duress PIN, stored only on this device and never sent anywhere.
 *
 * Stored form "v2:<k|p>:<rounds>:<salt>:<hash>": PBKDF2-SHA-256 with a random 16-byte salt per PIN.
 * On Android ("k") the result is then sealed with an HMAC key held in the Android Keystore, which
 * cannot be read out of the phone, so a copy of the stored value is useless anywhere else: a 4-6 digit
 * PIN can't be guessed offline from it. Without that key (the website) it is PBKDF2 only ("p").
 * Old values (one SHA-256 of "raksha-pin:<uid>:<PIN>") still work and are upgraded when typed.
 * Stored durably (lib/persist.ts) so a PIN can't silently disappear when Android kills the app.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { persistGet, persistSet } from './persist.ts';
import { pinLockoutMs } from './sosLogic.ts';

export type PinHashes = { safe: string; duress?: string };
export type PinResult = 'safe' | 'duress' | 'wrong';

const key = (uid: string) => `pins:${uid}`;
const failsKey = (uid: string) => `pinFails:${uid}`;
const lockKey = (uid: string) => `appLock:${uid}`;
const deviceUnlockKey = (uid: string) => `deviceUnlock:${uid}`;

export const isValidPin = (pin: string) => /^\d{4,6}$/.test(pin);

/** PBKDF2 rounds for new PINs. Checking a PIN costs about this many HMACs (well under a second on a low-cost phone). */
const PIN_ROUNDS = 210_000;
const MIN_ROUNDS = 100_000;
const MAX_ROUNDS = 2_000_000;

/** Seals bytes with a key that never leaves this phone; null when there is none (website, or the Keystore failed). */
export type DeviceKey = (data: Uint8Array) => Promise<Uint8Array | null>;
const nativePinKey = registerPlugin<{ mac(o: { data: string }): Promise<{ mac: string }> }>('RakshaPinKey');
const toHex = (b: Uint8Array) => Array.from(b).map(x => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array((h.match(/../g) ?? []).map(x => parseInt(x, 16)));
const androidKey: DeviceKey = async (data) => {
  try {
    const { mac } = await nativePinKey.mac({ data: toHex(data) });
    return /^[0-9a-f]{64}$/.test(mac) ? fromHex(mac) : null;
  } catch {
    return null;
  }
};
let deviceKey: DeviceKey | null | undefined;
const currentDeviceKey = (): DeviceKey | null =>
  deviceKey !== undefined ? deviceKey : (Capacitor.isNativePlatform() ? androidKey : null);
/** Tests only: stand in for the phone's hardware key (null = none). */
export const setPinDeviceKey = (k: DeviceKey | null) => { deviceKey = k; };

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function derive(uid: string, pin: string, salt: Uint8Array, rounds: number): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(`raksha-pin:${uid}:${pin}`), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: rounds }, material, 256));
}

async function legacyHash(uid: string, pin: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`raksha-pin:${uid}:${pin}`));
  return toHex(new Uint8Array(digest));
}

/** Equal-length comparison that doesn't stop at the first difference. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** The stored form of a new PIN. */
export async function hashPin(uid: string, pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derive(uid, pin, salt, PIN_ROUNDS);
  const dk = currentDeviceKey();
  const sealed = dk ? await dk(derived) : null;
  return `v2:${sealed ? 'k' : 'p'}:${PIN_ROUNDS}:${b64(salt)}:${toHex(sealed ?? derived)}`;
}

/** True if `pin` matches the stored value; `legacy` when it matched an old SHA-256 value. */
async function matches(uid: string, pin: string, stored: string): Promise<false | 'v2' | 'legacy'> {
  if (!stored) return false;
  if (!stored.startsWith('v2:')) return same(await legacyHash(uid, pin), stored) ? 'legacy' : false;
  const [, kind, roundsText, saltText, hash] = stored.split(':');
  const rounds = Number(roundsText);
  if ((kind !== 'k' && kind !== 'p') || !Number.isInteger(rounds) || rounds < MIN_ROUNDS || rounds > MAX_ROUNDS || !/^[0-9a-f]{64}$/.test(hash ?? '')) return false;
  let salt: Uint8Array;
  try { salt = unb64(saltText); } catch { return false; }
  if (salt.length < 16) return false;
  const derived = await derive(uid, pin, salt, rounds);
  let out: Uint8Array | null = derived;
  if (kind === 'k') {
    const dk = currentDeviceKey();
    out = dk ? await dk(derived) : null;
    if (!out) return false;
  }
  return same(toHex(out), hash) ? 'v2' : false;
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
  for (const which of ['safe', 'duress'] as const) {
    const stored = pins[which];
    if (!stored) continue;
    const m = await matches(uid, pin, stored);
    if (!m) continue;
    // An old fast hash: replace it with the new form now that the PIN is known. Never blocks the answer.
    if (m === 'legacy') {
      try {
        const latest = loadPins(uid);
        if (latest && latest[which] === stored) await storePins(uid, { ...latest, [which]: await hashPin(uid, pin) });
      } catch { /* upgrade next time */ }
    }
    return which;
  }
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
