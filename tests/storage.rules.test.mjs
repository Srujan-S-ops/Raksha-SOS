// Security tests for storage.rules (evidence clips). Local Storage emulator only.
//   npm run test:storage
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';

const A = 'aliceAAAAAAAAAAAAAAAAAAAAAAA';
const C = 'carolCCCCCCCCCCCCCCCCCCCCCCC';
const VERIFIED = { email: 'a@example.test', email_verified: true }; // no phone: Raksha no longer verifies one
const clip = (uid) => `evidence/${uid}/alert_${uid}_${Date.now()}.webm`;
const bytes = (n = 1024) => new Uint8Array(n);

let env;
const as = (uid, claims = VERIFIED) => env.authenticatedContext(uid, claims).storage();
const anon = () => env.unauthenticatedContext().storage();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-raksha',
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});
after(async () => env?.cleanup());
beforeEach(async () => env.clearStorage());

describe('evidence uploads', () => {
  it('owner can upload a small video clip for their own alert', async () => {
    await assertSucceeds(as(A).ref(clip(A)).put(bytes(), { contentType: 'video/webm' }));
    await assertSucceeds(as(A).ref(`evidence/${A}/alert_${A}_${Date.now()}.mp4`).put(bytes(), { contentType: 'audio/mp4' }));
  });
  it('signed-out users and other users cannot upload into someone\'s folder', async () => {
    await assertFails(anon().ref(clip(A)).put(bytes(), { contentType: 'video/webm' }));
    await assertFails(as(C).ref(clip(A)).put(bytes(), { contentType: 'video/webm' }));
  });
  it('unverified accounts cannot upload', async () => {
    await assertFails(as(A, { email: 'a@x.test', email_verified: false }).ref(clip(A)).put(bytes(), { contentType: 'video/webm' }));
  });
  it('rejects other file types, names, empty and oversized files', async () => {
    await assertFails(as(A).ref(clip(A)).put(bytes(), { contentType: 'text/html' }));
    await assertFails(as(A).ref(clip(A)).put(bytes(), { contentType: 'image/svg+xml' }));
    await assertFails(as(A).ref(`evidence/${A}/payload.exe`).put(bytes(), { contentType: 'video/webm' }));
    await assertFails(as(A).ref(`evidence/${A}/alert_${C}_${Date.now()}.webm`).put(bytes(), { contentType: 'video/webm' }));
    await assertFails(as(A).ref(clip(A)).put(bytes(0), { contentType: 'video/webm' }));
    await assertFails(as(A).ref(clip(A)).put(bytes(15 * 1024 * 1024), { contentType: 'video/webm' }));
  });
  it('clips cannot be overwritten', async () => {
    const p = clip(A);
    await as(A).ref(p).put(bytes(), { contentType: 'video/webm' });
    await assertFails(as(A).ref(p).put(bytes(2048), { contentType: 'video/webm' }));
  });
  it('only the owner can read, list or delete', async () => {
    const p = clip(A);
    await as(A).ref(p).put(bytes(), { contentType: 'video/webm' });
    await assertFails(as(C).ref(p).getMetadata());
    await assertFails(anon().ref(p).getMetadata());
    await assertFails(as(C).ref(`evidence/${A}`).listAll());
    await assertFails(as(C).ref(p).delete());
    await assertSucceeds(as(A).ref(p).getMetadata());
    await assertSucceeds(as(A).ref(p).delete());
  });
  it('everything outside evidence/ is closed', async () => {
    await assertFails(as(A).ref(`avatars/${A}.png`).put(bytes(), { contentType: 'image/png' }));
    await assertFails(as(A).ref('evidence').listAll());
  });
});
