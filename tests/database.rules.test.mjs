// Security tests for database.rules.json. Runs against the local Firebase emulator only.
//   npm run test:rules
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';

const A = 'aliceAAAAAAAAAAAAAAAAAAAAAAA'; // protected person (sends alerts)
const B = 'bobBBBBBBBBBBBBBBBBBBBBBBBBB'; // trusted contact who accepted A
const C = 'carolCCCCCCCCCCCCCCCCCCCCCCC'; // stranger
const TS = { '.sv': 'timestamp' };

let env;
const as = (uid) => env.authenticatedContext(uid).database();
const anon = () => env.unauthenticatedContext().database();
const alert = (from, id, extra = {}) => ({ alertId: id, fromUser: from, senderName: 'Alice', timestamp: TS, status: 'active', level: 'red', ...extra });
const msg = (from, id, extra = {}) => ({ id, senderId: from, senderName: 'Alice', text: 'help', timestamp: TS, type: 'alert', ...extra });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-raksha',
    database: { rules: readFileSync('database.rules.json', 'utf8') },
  });
});
after(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  // B has accepted A: A may alert B.
  await env.withSecurityRulesDisabled(ctx => ctx.database().ref(`links/${B}/${A}`).set({ name: 'Alice', acceptedAt: Date.now() }));
});

describe('privacy', () => {
  it('signed-out users cannot read anything', async () => {
    await assertFails(anon().ref(`users/${A}`).get());
    await assertFails(anon().ref('/').get());
  });
  it('users cannot read each other', async () => {
    await assertFails(as(C).ref(`users/${A}`).get());
    await assertSucceeds(as(A).ref(`users/${A}`).get());
  });
  it('strangers cannot read someone\'s links or requests', async () => {
    await assertFails(as(C).ref(`links/${B}`).get());
    await assertFails(as(C).ref(`contactRequests/${B}`).get());
    await assertSucceeds(as(A).ref(`links/${B}/${A}`).get()); // A can check if B accepted
  });
});

describe('alerts', () => {
  it('accepted sender can alert the contact', async () => {
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(A, 'a1')));
  });
  it('stranger cannot alert anyone', async () => {
    await assertFails(as(C).ref(`users/${B}/incomingAlerts/c1`).set(alert(C, 'c1')));
  });
  it('sender cannot impersonate someone else', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(C, 'a1')));
  });
  it('rejects bad levels and unknown fields', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(A, 'a1', { level: 'purple' })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(A, 'a1', { hack: true })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(A, 'a1', { evidenceUrl: 'javascript:alert(1)' })));
  });
  it('sender can update location and stop their own alert', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(A, 'a1'));
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/a1/location`).set({ lat: 12.9, lng: 77.6 }));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/a1/location`).set({ lat: 500, lng: 77.6 }));
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/a1/status`).set('stopped'));
  });
  it('after B removes access, A can no longer alert B', async () => {
    await assertSucceeds(as(B).ref(`links/${B}/${A}`).remove());
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/a2`).set(alert(A, 'a2')));
  });
  it('receiver can delete an alert but not rewrite who sent it', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(A, 'a1'));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/a1/fromUser`).set(C));
    await assertSucceeds(as(B).ref(`users/${B}/incomingAlerts/a1`).remove());
  });
});

describe('messages', () => {
  it('accepted sender can create but not overwrite', async () => {
    await assertSucceeds(as(A).ref(`users/${B}/messages/m1`).set(msg(A, 'm1')));
    await assertFails(as(A).ref(`users/${B}/messages/m1`).set(msg(A, 'm1', { text: 'changed' })));
  });
  it('stranger cannot message, receiver can delete', async () => {
    await assertFails(as(C).ref(`users/${B}/messages/m2`).set(msg(C, 'm2')));
    await as(A).ref(`users/${B}/messages/m1`).set(msg(A, 'm1'));
    await assertSucceeds(as(B).ref(`users/${B}/messages/m1`).remove());
  });
  it('rejects oversized text', async () => {
    await assertFails(as(A).ref(`users/${B}/messages/m3`).set(msg(A, 'm3', { text: 'x'.repeat(501) })));
  });
});

describe('consent and blocking', () => {
  it('only the receiver can grant access', async () => {
    await assertFails(as(C).ref(`links/${B}/${C}`).set({ name: 'Carol', acceptedAt: TS }));
    await assertSucceeds(as(B).ref(`links/${B}/${C}`).set({ name: 'Carol', acceptedAt: TS }));
  });
  it('anyone can request, but not as someone else', async () => {
    await assertSucceeds(as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: TS }));
    await assertFails(as(C).ref(`contactRequests/${B}/${A}`).set({ fromName: 'Alice', timestamp: TS }));
  });
  it('blocked users cannot send requests', async () => {
    await assertSucceeds(as(B).ref(`users/${B}/blocked/${C}`).set({ name: 'Carol', blockedAt: TS }));
    await assertFails(as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: TS }));
  });
  it('users cannot block on behalf of someone else', async () => {
    await assertFails(as(C).ref(`users/${B}/blocked/${A}`).set({ name: 'Alice', blockedAt: TS }));
  });
});

describe('profile, contacts and account deletion', () => {
  it('validates contacts', async () => {
    await assertSucceeds(as(A).ref(`users/${A}/contacts/${B}`).set({ name: 'Bob', phone: '+91 98765 43210', addedAt: TS }));
    await assertFails(as(A).ref(`users/${A}/contacts/${C}`).set({ name: 'Carol', phone: '<script>', addedAt: TS }));
    await assertFails(as(C).ref(`users/${A}/contacts/${C}`).set({ name: 'Carol', addedAt: TS }));
  });
  it('a user can delete their whole account data, nobody else can', async () => {
    await as(A).ref(`users/${A}/profile`).set({ name: 'Alice' });
    await assertFails(as(C).ref(`users/${A}`).remove());
    await assertFails(as(A).ref(`users/${A}`).set({ profile: { name: 'x' } }));
    await assertSucceeds(as(A).ref(`users/${A}`).remove());
  });
  it('consent record: owner only, adult must be true, server time only', async () => {
    await assertSucceeds(as(A).ref(`users/${A}/consent`).set({ terms: '2026-12-12', adult: true, acceptedAt: TS }));
    await assertFails(as(A).ref(`users/${A}/consent`).set({ terms: '2026-12-12', adult: false, acceptedAt: TS }));
    await assertFails(as(A).ref(`users/${A}/consent`).set({ terms: '2026-12-12', adult: true, acceptedAt: 123 }));
    await assertFails(as(A).ref(`users/${A}/consent`).set({ terms: '2026-12-12', adult: true, acceptedAt: TS, extra: 1 }));
    await assertFails(as(C).ref(`users/${A}/consent`).set({ terms: '2026-12-12', adult: true, acceptedAt: TS }));
  });
  it('rate limit data is never readable or writable by clients', async () => {
    await assertFails(as(A).ref(`rateLimits/aiChat/${A}`).get());
    await assertFails(as(A).ref(`rateLimits/aiChat/${A}`).set([1]));
  });
});

describe('push tokens', () => {
  const tok = { token: 'f'.repeat(140), platform: 'android', updatedAt: TS };
  it('only the owner can save or remove their phone\'s token', async () => {
    await assertSucceeds(as(A).ref(`users/${A}/pushTokens/t1`).set(tok));
    await assertSucceeds(as(A).ref(`users/${A}/pushTokens/t1`).remove());
    await assertFails(as(B).ref(`users/${A}/pushTokens/t1`).set(tok));
    await assertFails(as(C).ref(`users/${A}/pushTokens`).get());
  });
  it('rejects malformed tokens', async () => {
    await assertFails(as(A).ref(`users/${A}/pushTokens/t1`).set({ ...tok, platform: 'web' }));
    await assertFails(as(A).ref(`users/${A}/pushTokens/t1`).set({ ...tok, token: 'short' }));
    await assertFails(as(A).ref(`users/${A}/pushTokens/t1`).set({ ...tok, extra: 1 }));
  });
});
