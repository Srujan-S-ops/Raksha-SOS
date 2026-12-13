import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

// A small in-memory localStorage, the cache lib/persist.ts reads and writes.
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
  },
});

let pin: typeof import('../../lib/pin.ts');
before(async () => { pin = await import('../../lib/pin.ts'); });

describe('unlock with fingerprint or face', () => {
  // Someone who knows the phone's own PIN must not get past the Safety PIN, so the phone's
  // fingerprint or face opens Raksha only after the person switches it on themselves.
  it('is off until the person switches it on', () => {
    assert.equal(pin.deviceUnlockEnabled('newUser123'), false);
  });
  it('turns on and off with the switch', async () => {
    await pin.setDeviceUnlockEnabled('user123', true);
    assert.equal(pin.deviceUnlockEnabled('user123'), true);
    await pin.setDeviceUnlockEnabled('user123', false);
    assert.equal(pin.deviceUnlockEnabled('user123'), false);
  });
  it('stays off for people who had it from the old default and never chose it', () => {
    store.delete('deviceUnlock:oldUser1');
    assert.equal(pin.deviceUnlockEnabled('oldUser1'), false);
    store.set('deviceUnlock:oldUser2', 'off');
    assert.equal(pin.deviceUnlockEnabled('oldUser2'), false);
  });
});
