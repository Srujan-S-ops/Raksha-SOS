'use strict';
// The Cloud Functions logic against a real Realtime Database (the local emulator), not fakes.
// Fakes hid two bugs found on 13 Dec 2026: the removed firebase-admin API, and a transaction that
// aborted on its first (local, empty) run, so no missed check-in was ever sent by the server.
//   npm run test:functions-db
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { processExpiredWalks, BATCH, SERVER_DELAY_MS } = require('../safeWalk');
const { sendAlertPush, RED_PUSH_LIMIT } = require('../alertPush');

const A = 'aliceAAAAAAAAAAAAAAAAAAAAAAA';
const B = 'bobBBBBBBBBBBBBBBBBBBBBBBBBB';
const quiet = { info() {}, warn() {}, error() {} };
const verified = { getUser: async () => ({ emailVerified: true, phoneNumber: '+919876543210', disabled: false }) };
let app, db;

before(() => {
  if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST) throw new Error('Run through the database emulator: npm run test:functions-db');
  app = initializeApp({ projectId: 'demo-raksha', databaseURL: `http://${process.env.FIREBASE_DATABASE_EMULATOR_HOST}?ns=demo-raksha-default-rtdb` }, 'realdb-test');
  db = getDatabase(app);
});
after(() => deleteApp(app));
beforeEach(() => db.ref().set({
  users: { [A]: { profile: { name: 'Alice' }, contacts: { [B]: { name: 'Bob', addedAt: 1 } } } },
  links: { [B]: { [A]: { name: 'Alice', acceptedAt: 1 } } },
}));

describe('safe walk backstop on a real database', () => {
  it('fires a missed check-in once, even behind more than a page of already-fired walks', async () => {
    const now = Date.now();
    const deadline = now - 30_000 - SERVER_DELAY_MS - 60_000;
    const walks = { [A]: { deadline, graceMs: 30_000, startedAt: 1, status: 'active' } };
    for (let i = 0; i < BATCH + 20; i++) {
      walks[`fired${String(i).padStart(3, '0')}XXXXXXXXXXXXXXXXXX`] = { deadline: deadline - 3_600_000 - i, graceMs: 30_000, startedAt: 1, status: 'fired', firedAt: now - 60_000 };
    }
    await db.ref('safeWalks').set(walks);
    const first = await processExpiredWalks({ db, auth: verified, now, log: quiet });
    assert.equal(first.fired, 1);
    const alert = (await db.ref(`users/${B}/incomingAlerts/alert_${A}_${deadline}`).get()).val();
    assert.equal(alert && alert.level, 'red');
    assert.equal((await db.ref(`safeWalks/${A}/status`).get()).val(), 'fired');
    const second = await processExpiredWalks({ db, auth: verified, now: now + 60_000, log: quiet });
    assert.equal(second.fired, 0, 'never sent twice');
  });
  it('a walk checked in (deleted) before the run is not fired', async () => {
    await db.ref('safeWalks').set(null);
    const counts = await processExpiredWalks({ db, auth: verified, now: Date.now(), log: quiet });
    assert.equal(counts.fired, 0);
  });
});

describe('alert push on a real database', () => {
  const alertId = `alert_${A}_1800000000000`;
  const fakeMessaging = (sent) => ({ sendEachForMulticast: async (m) => { sent.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({})) }; } });
  it('reads the link and tokens, applies the rate limit, and sends', async () => {
    await db.ref(`users/${B}/pushTokens/t1`).set({ token: 'x'.repeat(40), platform: 'android', updatedAt: 1 });
    const sent = [];
    const now = Date.now();
    const alert = { alertId, fromUser: A, senderName: 'Faked', timestamp: now, status: 'active', level: 'red' };
    for (let i = 0; i < RED_PUSH_LIMIT; i++) {
      assert.equal(await sendAlertPush({ db, messaging: fakeMessaging(sent), uid: B, alertId, alert, now: now + i, log: quiet }), 'sent');
    }
    assert.equal(await sendAlertPush({ db, messaging: fakeMessaging(sent), uid: B, alertId, alert, now: now + 100, log: quiet }), 'rate-limited');
    assert.equal(sent[0].notification.title, 'Alice needs help', 'the name Bob saved, not the claimed one');
  });
});
