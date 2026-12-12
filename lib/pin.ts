/**
 * Safety PIN / duress PIN, stored only on this device as salted SHA-256 hashes.
 * The PIN never leaves the phone and is never stored in plain text.
 */
export type PinHashes = { safe: string; duress?: string };
export type PinResult = 'safe' | 'duress' | 'wrong';

const key = (uid: string) => `pins:${uid}`;

export const isValidPin = (pin: string) => /^\d{4,6}$/.test(pin);

export async function hashPin(uid: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`raksha-pin:${uid}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function loadPins(uid: string): PinHashes | null {
  if (!uid) return null;
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) || 'null');
    return v && typeof v.safe === 'string' ? v : null;
  } catch {
    return null;
  }
}

export function storePins(uid: string, pins: PinHashes | null) {
  // Never save under an empty account: the PIN would silently never be asked for.
  if (!uid) throw new Error('Not signed in yet.');
  if (pins) localStorage.setItem(key(uid), JSON.stringify(pins));
  else localStorage.removeItem(key(uid));
}

export async function checkPin(uid: string, pin: string): Promise<PinResult> {
  const pins = loadPins(uid);
  if (!pins) return 'safe';
  const h = await hashPin(uid, pin);
  if (h === pins.safe) return 'safe';
  if (pins.duress && h === pins.duress) return 'duress';
  return 'wrong';
}
