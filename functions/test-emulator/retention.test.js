'use strict';
// Server-side retention (Privacy Policy: alerts deleted after 30 days, messages after 90) against a
// real Realtime Database (the local emulator, with the real rules and indexes). Shares it with
// realdb.test.js, so test:functions-db runs the files one at a time.   npm run test:functions-db
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { processRetention, ALERT_RETENTION_MS, MESSAGE_RETENTION_MS, REPORT_RETENTION_MS, PASS_EVERY_MS, USERS_PER_RUN, ITEMS_PER_QUERY } = require('../retention');

const DAY = 24 * 60 * 60 * 1000;
const quiet = { info() {}, warn() {}, error() {} };
const uid = (i) => `user${String(i).padStart(4, '0')}XXXXXXXXXXXXXXXXXXXX`;
/** Fake Admin Auth: listUsers(max, pageToken) over a fixed list of uids, like the real paging. */
const fakeAuth = (uids) => ({
  calls: 0,
  async listUsers(max, token) {
    this.calls++;
    const start = token ? Number(token) : 0;
    const users = uids.slice(start, start + max).map((u) => ({ uid: u }));
    return { users, pageToken: start + max < uids.length ? String(start + max) : undefined };
  },
});
const alert = (ts) => ({ alertId: 'x', fromUser: 'y', senderName: 'S', timestamp: ts, status: 'ended', level: 'red' });
const msg = (ts) => ({ id: 'x', senderId: 'y', senderName: 'S', text: 'hi', timestamp: ts, type: 'text' });
let app, db;

before(() => {
  if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST) throw new Error('Run through the database emulator: npm run test:functions-db');
  app = initializeApp({ projectId: 'demo-raksha', databaseURL: `http://${process.env.FIREBASE_DATABASE_EMULATOR_HOST}?ns=demo-raksha-default-rtdb` }, 'retention-test');
  db = getDatabase(app);
});
after(() => deleteApp(app));
beforeEach(() => db.ref().set(null));

describe('server retention: alerts 30 days, messages 90 days', () => {
  it('deletes only copies older than the policy says, for users who never open the app', async () => {
    const now = Date.now();
    const A = uid(1);
    await db.ref(`users/${A}`).set({
      profile: { name: 'A' },
      incomingAlerts: { old: alert(now - ALERT_RETENTION_MS - DAY), recent: alert(now - ALERT_RETENTION_MS + DAY) },
      messages: { old: msg(now - MESSAGE_RETENTION_MS - DAY), recent: msg(now - MESSAGE_RETENTION_MS + DAY), monthOld: msg(now - 40 * DAY) },
    });
    const counts = await processRetention({ db, auth: fakeAuth([A]), now, log: quiet });
    assert.equal(counts.removed, 2);
    const u = (await db.ref(`users/${A}`).get()).val();
    assert.deepEqual(Object.keys(u.incomingAlerts), ['recent']);
    assert.deepEqual(Object.keys(u.messages).sort(), ['monthOld', 'recent']);
    assert.equal(u.profile.name, 'A', 'nothing else is touched');
  });

  it('deletes reports a person filed once they are a year old', async () => {
    const now = Date.now();
    const A = uid(1);
    const report = (ts) => ({ reportedUid: uid(2), reportedName: 'B', reason: 'spam', context: 'request', timestamp: ts });
    assert.equal(REPORT_RETENTION_MS, 365 * DAY);
    await db.ref(`users/${A}`).set({ profile: { name: 'A' }, reports: { old: report(now - REPORT_RETENTION_MS - DAY), recent: report(now - 200 * DAY) } });
    const counts = await processRetention({ db, auth: fakeAuth([A]), now, log: quiet });
    assert.equal(counts.removed, 1);
    assert.deepEqual(Object.keys((await db.ref(`users/${A}/reports`).get()).val()), ['recent']);
  });

  it('never deletes an entry without a numeric timestamp', async () => {
    const now = Date.now();
    const A = uid(1);
    await db.ref(`users/${A}/incomingAlerts`).set({ odd: { alertId: 'x', status: 'ended', timestamp: 'soon' }, none: { alertId: 'y', status: 'ended' } });
    await processRetention({ db, auth: fakeAuth([A]), now, log: quiet });
    assert.deepEqual(Object.keys((await db.ref(`users/${A}/incomingAlerts`).get()).val()).sort(), ['none', 'odd']);
  });

  it('clears more than one query page of old entries for one user', async () => {
    const now = Date.now();
    const A = uid(1);
    const many = {};
    for (let i = 0; i < ITEMS_PER_QUERY * 2 + 5; i++) many[`m${String(i).padStart(4, '0')}`] = msg(now - MESSAGE_RETENTION_MS - DAY - i);
    await db.ref(`users/${A}/messages`).set(many);
    await processRetention({ db, auth: fakeAuth([A]), now, log: quiet });
    assert.equal((await db.ref(`users/${A}/messages`).get()).exists(), false);
  });

  it('works through all users across runs, then waits a day before the next pass', async () => {
    const now = Date.now();
    const uids = Array.from({ length: USERS_PER_RUN + 3 }, (_, i) => uid(i));
    await Promise.all(uids.map((u) => db.ref(`users/${u}/incomingAlerts/old`).set(alert(now - ALERT_RETENTION_MS - DAY))));
    const auth = fakeAuth(uids);
    const first = await processRetention({ db, auth, now, log: quiet });
    assert.equal(first.users, USERS_PER_RUN);
    assert.equal((await db.ref(`users/${uids.at(-1)}/incomingAlerts/old`).get()).exists(), true, 'last users wait for the next run');
    const second = await processRetention({ db, auth, now: now + 60_000, log: quiet });
    assert.equal(second.users, 3);
    for (const u of uids) assert.equal((await db.ref(`users/${u}/incomingAlerts/old`).get()).exists(), false, u);
    // Pass finished: the next runs that day only read one small state value.
    const calls = auth.calls;
    const idle = await processRetention({ db, auth, now: now + 120_000, log: quiet });
    assert.equal(idle.skipped, true);
    assert.equal(auth.calls, calls);
    // A day later a new pass starts.
    const nextDay = await processRetention({ db, auth, now: now + 60_000 + PASS_EVERY_MS, log: quiet });
    assert.equal(nextDay.skipped, false);
    assert.equal(nextDay.users, USERS_PER_RUN);
  });
});
