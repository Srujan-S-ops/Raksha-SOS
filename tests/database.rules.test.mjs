// Security tests for database.rules.json. Runs against the local Firebase emulator only.
//   npm run test:rules
// Every client here talks to the database directly, bypassing the app's UI, as an attacker would.
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';

const A = 'aliceAAAAAAAAAAAAAAAAAAAAAAA'; // protected person (sends alerts)
const B = 'bobBBBBBBBBBBBBBBBBBBBBBBBBB'; // trusted contact who accepted A
const C = 'carolCCCCCCCCCCCCCCCCCCCCCCC'; // stranger
// (Revocation is tested by B removing links/B/A.)
const TS = { '.sv': 'timestamp' };

/** A verified account (email link opened), like every real user. No phone number: Raksha no longer verifies one by SMS. */
const VERIFIED = (uid) => ({ email: `${uid}@example.test`, email_verified: true });

let env;
const as = (uid) => env.authenticatedContext(uid, VERIFIED(uid)).database();
/** Signed in, but never verified email or phone (e.g. made with the REST API, skipping the app). */
const unverified = (uid, claims = { email: `${uid}@example.test`, email_verified: false }) => env.authenticatedContext(uid, claims).database();
const anon = () => env.unauthenticatedContext().database();
const alert = (from, id, extra = {}) => ({ alertId: id, fromUser: from, senderName: 'Alice', timestamp: TS, status: 'active', level: 'red', ...extra });
/** Alert IDs as the app makes them: alert_{sender uid}_{time}. The rules require this format. */
const aid = (from, n = 1) => `alert_${from}_${1797000000000 + n}`;
const A1 = aid(A, 1), A2 = aid(A, 2), A3 = aid(A, 3), C1 = aid(C, 1);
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
    await assertFails(anon().ref('users').get());
    await assertFails(anon().ref(`links/${B}`).get());
  });
  it('signed-out users cannot write anything', async () => {
    await assertFails(anon().ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1)));
    await assertFails(anon().ref(`contactRequests/${B}/${A}`).set({ fromName: 'Alice', timestamp: TS }));
    await assertFails(anon().ref(`users/${A}/profile`).set({ name: 'x' }));
  });
  it('users cannot read each other', async () => {
    await assertFails(as(C).ref(`users/${A}`).get());
    await assertSucceeds(as(A).ref(`users/${A}`).get());
  });
  it('nobody can list all users, links, requests or the root (bulk extraction)', async () => {
    await assertFails(as(A).ref('users').get());
    await assertFails(as(A).ref('links').get());
    await assertFails(as(A).ref('contactRequests').get());
    await assertFails(as(A).ref('/').get());
    await assertFails(as(A).ref('users').orderByKey().limitToFirst(10).get());
  });
  it('the server\'s clean-up state (maintenance/) is closed to every account', async () => {
    await assertFails(as(A).ref('maintenance/retention').get());
    await assertFails(as(A).ref('maintenance/retention').set({ lastPassDoneAt: 9e15 }));
    await assertFails(as(A).ref('maintenance').remove());
  });
  it('strangers cannot read someone\'s links or requests', async () => {
    await assertFails(as(C).ref(`links/${B}`).get());
    await assertFails(as(C).ref(`contactRequests/${B}`).get());
    await assertSucceeds(as(A).ref(`links/${B}/${A}`).get()); // A can check if B accepted
  });
  it('a trusted contact cannot read the sender\'s contacts, phone numbers or inbox', async () => {
    await env.withSecurityRulesDisabled(ctx => ctx.database().ref(`users/${A}/contacts/${C}`).set({ name: 'Carol', phone: '+91 98765 43210', addedAt: Date.now() }));
    await assertFails(as(B).ref(`users/${A}/contacts`).get());
    await assertFails(as(B).ref(`users/${A}/messages`).get());
    await assertFails(as(B).ref(`users/${A}/incomingAlerts`).get());
    await assertFails(as(B).ref(`users/${A}/pushTokens`).get());
  });
});

describe('alerts', () => {
  it('accepted sender can alert the contact', async () => {
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1)));
  });
  it('stranger cannot alert anyone', async () => {
    await assertFails(as(C).ref(`users/${B}/incomingAlerts/${C1}`).set(alert(C, C1)));
  });
  it('sender cannot impersonate someone else', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(C, A1)));
    await assertFails(as(C).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1))); // stranger claiming to be A
  });
  it('alertId in the body must match its key', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A2)));
  });
  it('rejects bad levels, statuses, unknown fields, scripts and oversized names', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { level: 'purple' })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { status: 'resolved' })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { hack: true })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { evidenceUrl: 'javascript:alert(1)' })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { evidenceUrl: 'https://evil.example/x' })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { senderName: 'x'.repeat(61) })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { senderName: '' })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { timestamp: Date.now() + 3_600_000 })));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { timestamp: 'now' })));
  });
  it('accepts unicode names within the length limit', async () => {
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { senderName: 'प्रिया 👩🏽' })));
  });
  it('sender can update location (with accuracy and server time) and stop their own alert', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}/location`).set({ lat: 12.9, lng: 77.6 }));
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}/location`).set({ lat: 12.9, lng: 77.6, accuracy: 18, at: TS }));
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}/status`).set('stopped'));
  });
  it('rejects invalid locations', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    const loc = (l) => as(A).ref(`users/${B}/incomingAlerts/${A1}/location`).set(l);
    await assertFails(loc({ lat: 500, lng: 77.6 }));
    await assertFails(loc({ lat: 12.9, lng: -181 }));
    await assertFails(loc({ lat: '12.9', lng: 77.6 }));
    await assertFails(loc({ lat: 12.9 }));
    await assertFails(loc({ lat: 12.9, lng: 77.6, accuracy: -1 }));
    await assertFails(loc({ lat: 12.9, lng: 77.6, accuracy: 1e9 }));
    await assertFails(loc({ lat: 12.9, lng: 77.6, at: Date.now() + 3_600_000 }));
    await assertFails(loc({ lat: 12.9, lng: 77.6, speed: 3 }));
  });
  it('a location write cannot create an alert from nothing', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${aid(A, 77)}/location`).set({ lat: 1, lng: 1 }));
  });
  it('after B removes access, A can no longer alert B or update a running alert', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    await assertSucceeds(as(B).ref(`links/${B}/${A}`).remove());
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A2}`).set(alert(A, A2)));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}/location`).set({ lat: 1, lng: 1 }));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).get());
  });
  it('after B blocks A (link removed), A is cut off', async () => {
    await assertSucceeds(as(B).ref(`users/${B}/blocked/${A}`).set({ name: 'Alice', blockedAt: TS }));
    await assertSucceeds(as(B).ref(`links/${B}/${A}`).remove());
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A3}`).set(alert(A, A3)));
    await assertFails(as(A).ref(`contactRequests/${B}/${A}`).set({ fromName: 'Alice', timestamp: TS }));
  });
  it('receiver can delete an alert but not rewrite who sent it', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${A1}/fromUser`).set(C));
    await assertSucceeds(as(B).ref(`users/${B}/incomingAlerts/${A1}`).remove());
  });
  it('receiver cannot fabricate an alert from someone else into their own inbox', async () => {
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${aid(A, 99)}`).set(alert(A, aid(A, 99))));
  });
  it('another linked sender cannot touch A\'s alert', async () => {
    await env.withSecurityRulesDisabled(ctx => ctx.database().ref(`links/${B}/${C}`).set({ name: 'Carol', acceptedAt: Date.now() }));
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    await assertFails(as(C).ref(`users/${B}/incomingAlerts/${A1}/status`).set('stopped'));
    await assertFails(as(C).ref(`users/${B}/incomingAlerts/${A1}`).remove());
    await assertFails(as(C).ref(`users/${B}/incomingAlerts/${A1}`).get());
    await assertFails(as(C).ref(`users/${B}/incomingAlerts/${A1}/location`).set({ lat: 1, lng: 1 }));
  });
});

describe('read receipts ("seen")', () => {
  it('only the receiver can mark an alert seen; the sender can read it back', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}/seen`).set(true)); // sender can't fake a receipt
    await assertSucceeds(as(B).ref(`users/${B}/incomingAlerts/${A1}`).update({ seen: true }));
    const snap = await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}/seen`).get());
    if (snap.val() !== true) throw new Error('sender should see the receipt');
  });
  it('sender cannot set seen when creating the alert', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { seen: true })));
  });
  it('sender\'s later updates keep the receipt', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    await as(B).ref(`users/${B}/incomingAlerts/${A1}`).update({ seen: true });
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}`).update({ status: 'active', level: 'red', timestamp: TS }));
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}/location`).set({ lat: 1, lng: 1, at: TS }));
  });
  it('the sender can read only their own alerts, never the whole inbox', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1));
    await assertFails(as(A).ref(`users/${B}/incomingAlerts`).get());
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${aid(A, 88)}`).get());
  });
});

describe('verified accounts only (email)', () => {
  it('an unverified account cannot send requests, accept, alert or message', async () => {
    await assertFails(unverified(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: TS }));
    await assertFails(unverified(B).ref(`links/${B}/${C}`).set({ name: 'Carol', acceptedAt: TS }));
    await assertFails(unverified(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1)));
    await assertFails(unverified(A).ref(`users/${B}/messages/m1`).set(msg(A, 'm1')));
  });
  it('a verified email is enough; a phone number alone (e.g. an old SMS-only sign-in) is not', async () => {
    await assertSucceeds(unverified(A, { email: 'a@x.test', email_verified: true }).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1)));
    await assertFails(unverified(A, { email: 'a@x.test', email_verified: false, phone_number: '+919876543210' }).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1)));
    await assertFails(unverified(A, { phone_number: '+919876543210' }).ref(`users/${B}/messages/m9`).set(msg(A, 'm9')));
  });
  it('an unverified account can still set up and delete its own data', async () => {
    await assertSucceeds(unverified(C).ref(`users/${C}/profile`).set({ name: 'Carol' }));
    await assertSucceeds(unverified(C).ref(`users/${C}/consent`).set({ terms: '2026-12-12', adult: true, acceptedAt: TS }));
    await assertSucceeds(unverified(C).ref(`users/${C}`).remove());
  });
  it('an unverified account can still remove links and requests it is part of', async () => {
    await assertSucceeds(unverified(B).ref(`links/${B}/${A}`).remove());
    await env.withSecurityRulesDisabled(ctx => ctx.database().ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: Date.now() }));
    await assertSucceeds(unverified(C).ref(`contactRequests/${B}/${C}`).remove());
  });
});

describe('phase 2: alert IDs, receipts and stopped alerts', () => {
  it('an alert ID must be alert_{sender}_{time}, never another user\'s or free text', async () => {
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/a1`).set(alert(A, 'a1')));
    const cId = aid(C, 5); // C's ID format, written by A as A
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${cId}`).set(alert(A, cId)));
    const longTail = `alert_${A}_12345678901234567890`;
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${longTail}`).set(alert(A, longTail)));
  });
  it('the receiver can only mark seen or delete: no rewriting level, status, location or evidence', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { location: { lat: 1, lng: 2 } }));
    await assertSucceeds(as(B).ref(`users/${B}/incomingAlerts/${A1}/seen`).set(true));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${A1}/level`).set('yellow'));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${A1}/status`).set('stopped'));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${A1}/location`).set({ lat: 5, lng: 5 }));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { level: 'yellow' })));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${A1}`).update({ evidenceUrl: 'https://firebasestorage.googleapis.com/x' }));
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${A1}/seen`).set('yes'));
  });
  it('a receipt cannot be planted on an alert that does not exist', async () => {
    await assertFails(as(B).ref(`users/${B}/incomingAlerts/${aid(A, 50)}/seen`).set(true));
  });
  it('stopping removes the location in the same write, and no location can be written after a stop', async () => {
    await as(A).ref(`users/${B}/incomingAlerts/${A1}`).set(alert(A, A1, { location: { lat: 1, lng: 2 } }));
    await assertSucceeds(as(A).ref(`users/${B}/incomingAlerts/${A1}`).update({ status: 'stopped', location: null }));
    let still = true;
    await env.withSecurityRulesDisabled(async ctx => { still = (await ctx.database().ref(`users/${B}/incomingAlerts/${A1}/location`).get()).exists(); });
    if (still) throw new Error('location should be gone');
    // A late or queued location write (another device, a retry) is refused.
    await assertFails(as(A).ref(`users/${B}/incomingAlerts/${A1}/location`).set({ lat: 3, lng: 4 }));
  });
});

describe('phase 2: active SOS pointer (all of a user\'s phones)', () => {
  const sos = (id = A1, extra = {}) => ({ alertId: id, level: 'red', startedAt: TS, ...extra });
  it('the owner can set and clear it; nobody else can read or write it', async () => {
    await assertSucceeds(as(A).ref(`users/${A}/activeSos`).set(sos(A1, { hidden: true, source: 'app' })));
    await assertFails(as(B).ref(`users/${A}/activeSos`).get());
    await assertFails(as(B).ref(`users/${A}/activeSos`).set(sos()));
    await assertSucceeds(as(A).ref(`users/${A}/activeSos`).remove());
  });
  it('must point at one of the owner\'s own alerts, with valid fields only', async () => {
    await assertFails(as(A).ref(`users/${A}/activeSos`).set(sos(aid(C, 1))));
    await assertFails(as(A).ref(`users/${A}/activeSos`).set(sos(A1, { level: 'black' })));
    await assertFails(as(A).ref(`users/${A}/activeSos`).set(sos(A1, { source: 'admin' })));
    await assertFails(as(A).ref(`users/${A}/activeSos`).set(sos(A1, { contacts: [B] })));
  });
});

describe('phase 2: safe walks recorded for the server-side check', () => {
  const walk = (extra = {}) => ({ deadline: Date.now() + 15 * 60_000, graceMs: 30_000, startedAt: TS, status: 'active', destination: 'Home', ...extra });
  it('a verified owner can start, extend and end a walk; strangers cannot read or touch it', async () => {
    await assertSucceeds(as(A).ref(`safeWalks/${A}`).set(walk({ lastLocation: { lat: 12.9, lng: 77.6, accuracy: 20, at: TS } })));
    await assertSucceeds(as(A).ref(`safeWalks/${A}/deadline`).set(Date.now() + 20 * 60_000));
    await assertFails(as(B).ref(`safeWalks/${A}`).get());
    await assertFails(as(B).ref(`safeWalks/${A}`).remove());
    await assertFails(as(B).ref(`safeWalks/${A}`).set(walk()));
    await assertSucceeds(as(A).ref(`safeWalks/${A}`).remove());
  });
  it('nobody can list everyone\'s walks (only the server queries by deadline)', async () => {
    await assertFails(as(A).ref('safeWalks').get());
    await assertFails(as(A).ref('safeWalks').orderByChild('deadline').limitToFirst(5).get());
  });
  it('an unverified account cannot start a walk the server would act on', async () => {
    await assertFails(unverified(A).ref(`safeWalks/${A}`).set(walk()));
  });
  it('rejects bad deadlines, grace periods, statuses and extra fields', async () => {
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk({ deadline: Date.now() - 10 * 60_000 })));
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk({ deadline: Date.now() + 7 * 3600_000 })));
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk({ graceMs: 3600_000 })));
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk({ status: 'fired' })));
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk({ contacts: { [B]: true } })));
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk({ startedAt: 5 })));
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk({ lastLocation: { lat: 99, lng: 0 } })));
  });
  it('a walk the server already fired can only be deleted, not re-armed by the client', async () => {
    await env.withSecurityRulesDisabled(ctx => ctx.database().ref(`safeWalks/${A}`).set({ deadline: Date.now(), graceMs: 30000, startedAt: Date.now(), status: 'fired', alertId: A1 }));
    await assertFails(as(A).ref(`safeWalks/${A}`).set(walk()));
    await assertSucceeds(as(A).ref(`safeWalks/${A}`).remove());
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
  it('rejects oversized text, impersonation and unknown fields', async () => {
    await assertFails(as(A).ref(`users/${B}/messages/m3`).set(msg(A, 'm3', { text: 'x'.repeat(501) })));
    await assertFails(as(A).ref(`users/${B}/messages/m4`).set(msg(C, 'm4')));
    await assertFails(as(A).ref(`users/${B}/messages/m5`).set(msg(A, 'm5', { admin: true })));
    await assertFails(as(A).ref(`users/${B}/messages/m6`).set(msg(A, 'm6', { type: 'admin' })));
  });
  it('receiver cannot plant messages "from" a contact', async () => {
    await assertFails(as(B).ref(`users/${B}/messages/m7`).set(msg(A, 'm7')));
  });
});

describe('consent and blocking', () => {
  it('only the receiver can grant access', async () => {
    await assertFails(as(C).ref(`links/${B}/${C}`).set({ name: 'Carol', acceptedAt: TS }));
    await assertSucceeds(as(B).ref(`links/${B}/${C}`).set({ name: 'Carol', acceptedAt: TS }));
  });
  it('the sender can remove their own link but not rename or re-grant it', async () => {
    await assertFails(as(A).ref(`links/${B}/${A}/name`).set('Mom'));
    await assertSucceeds(as(A).ref(`links/${B}/${A}`).remove());
    await assertFails(as(A).ref(`links/${B}/${A}`).set({ name: 'Alice', acceptedAt: TS }));
  });
  it('nobody can link themselves to themselves', async () => {
    await assertFails(as(B).ref(`links/${B}/${B}`).set({ name: 'Me', acceptedAt: TS }));
    await assertFails(as(B).ref(`contactRequests/${B}/${B}`).set({ fromName: 'Me', timestamp: TS }));
  });
  it('anyone verified can request, but not as someone else', async () => {
    await assertSucceeds(as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: TS }));
    await assertFails(as(C).ref(`contactRequests/${B}/${A}`).set({ fromName: 'Alice', timestamp: TS }));
  });
  it('requests are validated', async () => {
    await assertFails(as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: '', timestamp: TS }));
    await assertFails(as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'x'.repeat(61), timestamp: TS }));
    await assertFails(as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: TS, role: 'admin' }));
  });
  it('blocked users cannot send requests', async () => {
    await assertSucceeds(as(B).ref(`users/${B}/blocked/${C}`).set({ name: 'Carol', blockedAt: TS }));
    await assertFails(as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: TS }));
  });
  it('users cannot block on behalf of someone else, or unblock themselves', async () => {
    await assertFails(as(C).ref(`users/${B}/blocked/${A}`).set({ name: 'Alice', blockedAt: TS }));
    await as(B).ref(`users/${B}/blocked/${C}`).set({ name: 'Carol', blockedAt: TS });
    await assertFails(as(C).ref(`users/${B}/blocked/${C}`).remove());
  });
  it('the receiver can decline (delete) a request; strangers cannot', async () => {
    await as(C).ref(`contactRequests/${B}/${C}`).set({ fromName: 'Carol', timestamp: TS });
    await assertFails(as(A).ref(`contactRequests/${B}/${C}`).remove());
    await assertSucceeds(as(B).ref(`contactRequests/${B}/${C}`).remove());
  });
});

describe('profile, contacts, roles and account deletion', () => {
  it('validates contacts', async () => {
    await assertSucceeds(as(A).ref(`users/${A}/contacts/${B}`).set({ name: 'Bob', phone: '+91 98765 43210', addedAt: TS }));
    await assertFails(as(A).ref(`users/${A}/contacts/${C}`).set({ name: 'Carol', phone: '<script>', addedAt: TS }));
    await assertFails(as(A).ref(`users/${A}/contacts/${C}`).set({ name: 'Carol', phone: '1'.repeat(21), addedAt: TS }));
    await assertFails(as(A).ref(`users/${A}/contacts/${A}`).set({ name: 'Me', addedAt: TS }));
    await assertFails(as(C).ref(`users/${A}/contacts/${C}`).set({ name: 'Carol', addedAt: TS }));
  });
  it('users cannot give themselves roles or any field the app does not define', async () => {
    await assertFails(as(A).ref(`users/${A}/role`).set('admin'));
    await assertFails(as(A).ref(`users/${A}/isAdmin`).set(true));
    await assertFails(as(A).ref(`users/${A}/profile`).set({ name: 'Alice', role: 'admin' }));
    await assertFails(as(A).ref(`admins/${A}`).set(true));
    await assertFails(as(A).ref(`rateLimits/push/${A}`).set(null));
  });
  it('profile name is required and bounded', async () => {
    await assertFails(as(A).ref(`users/${A}/profile`).set({ name: '' }));
    await assertFails(as(A).ref(`users/${A}/profile`).set({ name: 'x'.repeat(61) }));
    await assertFails(as(A).ref(`users/${A}/profile`).set({ name: 42 }));
    await assertSucceeds(as(A).ref(`users/${A}/profile`).set({ name: 'Ánñâ ✨' }));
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

  const fullConsent = () => ({ terms: '2026-12-12-v2', privacy: '2026-12-12-v2', adult: true, sharing: true, notEmergency: true, platform: 'web', text: 'I am 18 years of age or older.\nI agree.', clientAt: Date.now(), acceptedAt: TS });

  it('consent record: every confirmation, when given, must be true; platform is android or web', async () => {
    await assertSucceeds(as(A).ref(`users/${A}/consent`).set(fullConsent()));
    for (const key of ['sharing', 'notEmergency']) {
      await assertFails(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), [key]: false }));
    }
    await assertFails(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), platform: 'ios-hack' }));
    await assertFails(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), privacy: 'x'.repeat(21) }));
    // The agreed wording is stored, within a size limit; the phone's time must be a real timestamp.
    await assertFails(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), text: '' }));
    await assertFails(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), text: 'x'.repeat(2001) }));
    await assertFails(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), clientAt: 'yesterday' }));
    await assertFails(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), clientAt: -1 }));
    // A phone with a wrong clock can still save (the server time is the authoritative one).
    await assertSucceeds(as(A).ref(`users/${A}/consent`).set({ ...fullConsent(), clientAt: Date.now() - 400 * 86400000 }));
  });

  it('consent log: owner can add entries, never change or delete one; others cannot touch it', async () => {
    const entry = `users/${A}/consentLog/e1`;
    // A real account always has a profile (an owner may delete their whole node, which would include the log).
    await assertSucceeds(as(A).ref(`users/${A}/profile`).set({ name: 'Asha' }));
    await assertSucceeds(as(A).ref(entry).set(fullConsent()));
    await assertFails(as(A).ref(entry).set(fullConsent()));                    // no rewriting
    await assertFails(as(A).ref(entry).remove());                              // no deleting one entry
    await assertFails(as(A).ref(`users/${A}/consentLog`).remove());            // nor the whole log
    await assertFails(as(A).ref(`${entry}/adult`).set(false));
    await assertFails(as(C).ref(`users/${A}/consentLog/e2`).set(fullConsent())); // nobody else
    await assertFails(as(C).ref(entry).once('value'));                          // nor read it
    await assertSucceeds(as(A).ref(entry).once('value'));
    // Every field is required in a log entry, and no extras.
    for (const field of ['sharing', 'text', 'clientAt', 'platform']) {
      const missing = fullConsent();
      delete missing[field];
      await assertFails(as(A).ref(`users/${A}/consentLog/e3-${field}`).set(missing));
    }
    await assertFails(as(A).ref(`users/${A}/consentLog/e4`).set({ ...fullConsent(), extra: 1 }));
    await assertFails(as(A).ref(`users/${A}/consentLog/e5`).set({ ...fullConsent(), acceptedAt: 123 }));
    // Record and log written together in one update, as the app does.
    await assertSucceeds(as(A).ref(`users/${A}`).update({ consent: fullConsent(), 'consentLog/e6': fullConsent() }));
    // Deleting the whole account (users/{uid}) still removes the log with it.
    await assertSucceeds(as(A).ref(`users/${A}`).remove());
  });
  it('rate limit data is never readable or writable by clients', async () => {
    await assertFails(as(A).ref(`rateLimits/aiChat/${A}`).get());
    await assertFails(as(A).ref(`rateLimits/aiChat/${A}`).set([1]));
    await assertFails(as(A).ref(`rateLimits/push/${B}/${A}`).get());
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
    await assertFails(as(A).ref(`users/${A}/pushTokens/t1`).set({ ...tok, token: 'f'.repeat(4097) }));
    await assertFails(as(A).ref(`users/${A}/pushTokens/t1`).set({ ...tok, extra: 1 }));
    await assertFails(as(A).ref(`users/${A}/pushTokens/${'k'.repeat(65)}`).set(tok));
  });
});

describe('reports', () => {
  const rep = (extra = {}) => ({ reportedUid: C, reportedName: 'Carol', reason: 'harassment', details: 'Keeps sending requests', context: 'request', timestamp: TS, ...extra });
  it('a verified user can file a report about someone, under their own account only', async () => {
    await assertSucceeds(as(A).ref(`users/${A}/reports/r1`).set(rep()));
    await assertSucceeds(as(A).ref(`users/${A}/reports/r2`).set(rep({ details: null, context: 'watched', reason: 'other' })));
    await assertFails(as(B).ref(`users/${A}/reports/r3`).set(rep()));
    await assertFails(unverified(A).ref(`users/${A}/reports/r4`).set(rep()));
  });
  it('the person reported and other users cannot read reports', async () => {
    await as(A).ref(`users/${A}/reports/r1`).set(rep());
    await assertFails(as(C).ref(`users/${A}/reports/r1`).get());
    await assertFails(as(C).ref(`users/${A}/reports`).get());
  });
  it('a filed report cannot be edited or deleted on its own (only with the whole account)', async () => {
    // A real account has a profile, so removing one report never empties (deletes) the whole account.
    await as(A).ref(`users/${A}/profile`).set({ name: 'Alice' });
    await as(A).ref(`users/${A}/reports/r1`).set(rep());
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ reason: 'spam' })));
    await assertFails(as(A).ref(`users/${A}/reports/r1/details`).set('changed'));
    await assertFails(as(A).ref(`users/${A}/reports/r1`).remove());
    await assertSucceeds(as(A).ref(`users/${A}`).remove());
  });
  it('rejects malformed reports', async () => {
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ reportedUid: A })));           // reporting yourself
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ reportedUid: 'bad id!' })));
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ reason: 'mean' })));
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ context: 'anywhere' })));
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ details: 'x'.repeat(501) })));
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ reportedName: '' })));
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ timestamp: Date.now() + 3_600_000 })));
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(rep({ extra: 1 })));
    const { reason, ...noReason } = rep(); void reason;
    await assertFails(as(A).ref(`users/${A}/reports/r1`).set(noReason));
  });
});
