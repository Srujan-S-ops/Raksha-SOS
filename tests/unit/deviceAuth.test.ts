import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
  },
});

let auth: typeof import('../../lib/deviceAuth.ts');
let pin: typeof import('../../lib/pin.ts');
before(async () => {
  auth = await import('../../lib/deviceAuth.ts');
  pin = await import('../../lib/pin.ts');
});

const text = { title: 'Unlock Raksha', fallback: 'Use Safety PIN' };

describe('proving it is the owner with a fingerprint or face', () => {
  it('never asks the phone while the person has not switched it on', async () => {
    let asked = false;
    const result = await auth.proveWithDevice('u1', text, async () => { asked = true; return 'ok'; });
    assert.equal(result, 'fallback');
    assert.equal(asked, false);
  });
  it('passes when the phone confirms an enrolled fingerprint or face', async () => {
    await pin.setDeviceUnlockEnabled('u2', true);
    assert.equal(await auth.proveWithDevice('u2', text, async () => 'ok'), 'ok');
  });
  it('switches itself off when a fingerprint or face was added since it was turned on', async () => {
    await pin.setDeviceUnlockEnabled('u3', true);
    assert.equal(await auth.proveWithDevice('u3', text, async () => 'changed'), 'changed');
    assert.equal(pin.deviceUnlockEnabled('u3'), false);
  });
  it('falls back to the Safety PIN or password when the phone cannot check, or the person asks for it', async () => {
    await pin.setDeviceUnlockEnabled('u4', true);
    assert.equal(await auth.proveWithDevice('u4', text, async () => 'unavailable'), 'fallback');
    assert.equal(pin.deviceUnlockEnabled('u4'), true);
  });
  it('stops when the person closes the prompt', async () => {
    await pin.setDeviceUnlockEnabled('u5', true);
    assert.equal(await auth.proveWithDevice('u5', text, async () => 'cancelled'), 'cancelled');
  });
});
