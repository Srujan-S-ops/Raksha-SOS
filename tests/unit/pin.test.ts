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

describe('Safety PIN storage (salted, slow, bound to this phone)', () => {
  const uid = 'pinUserAAAAAAAAAAAAAAAAAAAA';
  // Stands in for the Android Keystore key: a secret that never leaves one phone.
  const phoneKey = (secret: string) => async (data: Uint8Array) => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', k, data as BufferSource));
  };
  const legacy = async (u: string, p: string) => {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`raksha-pin:${u}:${p}`));
    return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, '0')).join('');
  };

  it('stores a random salt and a slow hash, never the PIN or the old fast hash', async () => {
    pin.setPinDeviceKey(null);
    const a = await pin.hashPin(uid, '1234');
    const b = await pin.hashPin(uid, '1234');
    assert.match(a, /^v2:p:\d+:[A-Za-z0-9+/=]+:[0-9a-f]{64}$/);
    assert.notEqual(a, b, 'a new salt each time');
    assert.ok(!a.includes('1234'));
    assert.ok(!a.includes(await legacy(uid, '1234')));
    assert.ok(Number(a.split(':')[2]) >= 100_000, 'PBKDF2 with at least 100,000 rounds');
  });
  it('checks the Safety PIN and the duress PIN', async () => {
    pin.setPinDeviceKey(null);
    await pin.storePins(uid, { safe: await pin.hashPin(uid, '1234'), duress: await pin.hashPin(uid, '9999') });
    assert.equal(await pin.checkPin(uid, '1234'), 'safe');
    assert.equal(await pin.checkPin(uid, '9999'), 'duress');
    assert.equal(await pin.checkPin(uid, '1235'), 'wrong');
  });
  it('on a phone with a hardware key, the hash is useless on any other phone', async () => {
    pin.setPinDeviceKey(phoneKey('this phone'));
    const h = await pin.hashPin(uid, '1234');
    assert.match(h, /^v2:k:/);
    await pin.storePins(uid, { safe: h });
    assert.equal(await pin.checkPin(uid, '1234'), 'safe');
    pin.setPinDeviceKey(phoneKey('a copy of the file on another phone'));
    assert.equal(await pin.checkPin(uid, '1234'), 'wrong');
    pin.setPinDeviceKey(null);
    assert.equal(await pin.checkPin(uid, '1234'), 'wrong', 'and not without the key either');
  });
  it('old PINs keep working and are upgraded the first time they are typed', async () => {
    pin.setPinDeviceKey(phoneKey('this phone'));
    await pin.storePins(uid, { safe: await legacy(uid, '1234'), duress: await legacy(uid, '9999') });
    assert.equal(await pin.checkPin(uid, '1234'), 'safe');
    const after = pin.loadPins(uid)!;
    assert.match(after.safe, /^v2:k:/, 'the Safety PIN is upgraded');
    assert.equal(after.duress, await legacy(uid, '9999'), 'the duress PIN waits until it is typed');
    assert.equal(await pin.checkPin(uid, '1234'), 'safe');
    assert.equal(await pin.checkPin(uid, '9999'), 'duress');
    assert.match(pin.loadPins(uid)!.duress!, /^v2:k:/);
    assert.equal(await pin.checkPin(uid, '0000'), 'wrong');
  });
  it('a damaged stored value never counts as a match', async () => {
    pin.setPinDeviceKey(null);
    for (const bad of ['', 'v2:p:1:AAAA:', 'v2:x:210000:AAAA:' + '0'.repeat(64), 'v2:p:999999999:AAAA:' + '0'.repeat(64)]) {
      await pin.storePins(uid, { safe: bad });
      assert.equal(await pin.checkPin(uid, '1234'), 'wrong', JSON.stringify(bad));
    }
  });
});
