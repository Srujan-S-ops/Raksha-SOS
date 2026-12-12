'use strict';
// Unit tests for the server-side safe-walk backstop with an in-memory fake database and Auth.
//   npm run test:functions
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { processExpiredWalks, SERVER_DELAY_MS, STALE_MS, FIRED_KEEP_MS } = require('../safeWalk');

const A = 'aliceAAAAAAAAAAAAAAAAAAAAAAA';
const B = 'bobBBBBBBBBBBBBBBBBBBBBBBBBB';
const C = 'carolCCCCCCCCCCCCCCCCCCCCCCC';
const quiet = { info() {}, warn() {}, error() {} };
const T0 = 1_800_000_000_000;

function fakeDb(initial) {
  const data = JSON.parse(JSON.stringify(initial));
  const at = (path) => path.split('/').reduce((o, k) => (o == null ? undefined : o[k]), data);
  const setAt = (path, val) => {
    const keys = path.split('/');
    let o = data;
    for (const k of keys.slice(0, -1)) o = o[k] ??= {};
    if (val === undefined) delete o[keys.at(-1)]; else o[keys.at(-1)] = val;
  };
  const snap = (v, key) => ({
    key,
    exists: () => v !== undefined && v !== null,
    val: () => (v === undefined ? null : v),
    forEach: (fn) => Object.entries(v || {}).forEach(([k, x]) => fn(snap(x, k))),
  });
  const ref = (path) => ({
    get: async () => snap(at(path)),
    remove: async () => setAt(path, undefined),
    transaction: async (fn) => {
      const next = fn(at(path) ?? null);
      if (next === undefined) return { committed: false };
      setAt(path, next);
      return { committed: true };
    },
    orderByChild: (child) => ({
      endAt: (max) => ({
        limitToFirst: (n) => ({
          get: async () => {
            const all = Object.entries(at(path) || {})
              .filter(([, v]) => v && typeof v[child] === 'number' && v[child] <= max)
              .sort((a, b) => a[1][child] - b[1][child])
              .slice(0, n);
            return snap(all.length ? Object.fromEntries(all) : null);
          },
        }),
      }),
    }),
  });
  return { data, ref };
}

const verified = { emailVerified: true, phoneNumber: '+919876543210', disabled: false, displayName: 'Alice' };
const fakeAuth = (users) => ({ getUser: async (uid) => { if (!users[uid]) throw new Error('user-not-found'); return users[uid]; } });

let db, auth;
const deadline = T0;
beforeEach(() => {
  db = fakeDb({
    safeWalks: { [A]: { deadline, graceMs: 30_000, startedAt: T0 - 600_000, status: 'active', destination: 'Home', lastLocation: { lat: 12.97, lng: 77.59, accuracy: 20, at: T0 - 600_000 } } },
    users: { [A]: { profile: { name: 'Alice' }, contacts: { [B]: { name: 'Bob', addedAt: 1 }, [C]: { name: 'Carol', addedAt: 1 } } } },
    // Bob accepted Alice; Carol never did.
    links: { [B]: { [A]: { name: 'Alice', acceptedAt: 1 } } },
  });
  auth = fakeAuth({ [A]: verified });
});
const afterGrace = deadline + 30_000 + SERVER_DELAY_MS + 1;
const run = (now) => processExpiredWalks({ db, auth, now, log: quiet });

describe('server-side safe walk check', () => {
  it('does nothing before deadline + grace + the delay that lets the phone go first', async () => {
    assert.equal((await run(deadline + 30_000 + 1000)).fired, 0);
    assert.equal(db.data.safeWalks[A].status, 'active');
    assert.equal(db.data.users[B], undefined);
  });
  it('sends one red SOS and one message to every contact who accepted, with the last location', async () => {
    const counts = await run(afterGrace);
    assert.equal(counts.fired, 1);
    const id = `alert_${A}_${deadline}`;
    const alert = db.data.users[B].incomingAlerts[id];
    assert.equal(alert.level, 'red');
    assert.equal(alert.status, 'active');
    assert.equal(alert.fromUser, A);
    assert.deepEqual(alert.location, { lat: 12.97, lng: 77.59, accuracy: 20, at: T0 - 600_000 });
    assert.match(db.data.users[B].messages[`msg_walk_${deadline}`].text, /did not check in after their safe walk to Home/);
    assert.equal(db.data.users[C], undefined, 'never to someone who did not accept');
    assert.equal(db.data.safeWalks[A].status, 'fired');
    assert.equal(db.data.users[A].activeSos.alertId, id, 'the user’s phone can pick it up');
  });
  it('a second run (or an overlapping one) does not send again', async () => {
    await run(afterGrace);
    db.data.users[B].incomingAlerts[`alert_${A}_${deadline}`].status = 'stopped';
    const counts = await run(afterGrace + 60_000);
    assert.equal(counts.fired, 0);
    assert.equal(db.data.users[B].incomingAlerts[`alert_${A}_${deadline}`].status, 'stopped');
  });
  it('if the phone already sent it, the server keeps the phone’s alert (no duplicate, no overwrite)', async () => {
    const id = `alert_${A}_${deadline}`;
    db.data.users[B] = { incomingAlerts: { [id]: { alertId: id, fromUser: A, senderName: 'Alice', status: 'active', level: 'red', timestamp: deadline + 30_000, location: { lat: 1, lng: 2 } } } };
    await run(afterGrace);
    assert.deepEqual(db.data.users[B].incomingAlerts[id].location, { lat: 1, lng: 2 });
    assert.equal(Object.keys(db.data.users[B].incomingAlerts).length, 1);
  });
  it('a checked-in walk (deleted by the phone) is never fired', async () => {
    delete db.data.safeWalks[A];
    assert.equal((await run(afterGrace)).checked, 0);
    assert.equal(db.data.users[B], undefined);
  });
  it('an extended walk is not fired at the old deadline', async () => {
    db.data.safeWalks[A].deadline = deadline + 10 * 60_000;
    assert.equal((await run(afterGrace)).fired, 0);
  });
  it('does not send for an account that is no longer verified, disabled or deleted', async () => {
    auth = fakeAuth({ [A]: { ...verified, phoneNumber: undefined } });
    assert.equal((await run(afterGrace)).skipped, 1);
    assert.equal(db.data.users[B], undefined);
    db.data.safeWalks[A].status = 'active';
    auth = fakeAuth({});
    assert.equal((await run(afterGrace)).skipped, 1);
  });
  it('a walk missed long ago is reported as missed (orange message), not as a live SOS', async () => {
    const counts = await run(deadline + STALE_MS + SERVER_DELAY_MS + 60_000);
    assert.equal(counts.missed, 1);
    assert.equal(db.data.users[B].incomingAlerts, undefined);
    assert.equal(db.data.users[B].messages[`msg_walk_${deadline}`].priority, 'orange');
    assert.equal(db.data.users[A].activeSos, undefined);
  });
  it('ignores a bad stored location and clamps an absurd grace period', async () => {
    db.data.safeWalks[A].lastLocation = { lat: 999, lng: 'x' };
    db.data.safeWalks[A].graceMs = 1e12;
    assert.equal((await run(afterGrace)).fired, 0, 'grace clamped to 5 min, so not yet');
    await run(deadline + 5 * 60_000 + SERVER_DELAY_MS + 1);
    assert.equal(db.data.users[B].incomingAlerts[`alert_${A}_${deadline}`].location, undefined);
  });
  it('cleans up fired walks after a day and removes malformed entries', async () => {
    await run(afterGrace);
    db.data.safeWalks.junk = { deadline: 5 };
    const counts = await run(afterGrace + FIRED_KEEP_MS + 1);
    assert.equal(db.data.safeWalks[A], undefined);
    assert.equal(db.data.safeWalks.junk, undefined);
    assert.equal(counts.cleaned, 2);
  });
});
