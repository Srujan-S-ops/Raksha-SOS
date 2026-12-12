'use strict';
// Unit tests for the alert push logic with an in-memory fake database and FCM. No Firebase needed.
//   npm run test:functions
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { sendAlertPush, PUSH_LIMIT, RED_PUSH_LIMIT, PUSH_WINDOW_MS } = require('../alertPush');

const A = 'aliceAAAAAAAAAAAAAAAAAAAAAAA';
const B = 'bobBBBBBBBBBBBBBBBBBBBBBBBBB';
const TOKEN = 't'.repeat(150);
const quiet = { info() {}, warn() {}, error() {} };

function fakeDb(initial) {
  const data = JSON.parse(JSON.stringify(initial));
  const at = (path) => path.split('/').reduce((o, k) => (o == null ? undefined : o[k]), data);
  const setAt = (path, val) => {
    const keys = path.split('/');
    let o = data;
    for (const k of keys.slice(0, -1)) o = o[k] ??= {};
    if (val === undefined) delete o[keys.at(-1)]; else o[keys.at(-1)] = val;
  };
  const snap = (v) => ({ exists: () => v !== undefined && v !== null, val: () => v ?? null, child: (k) => snap(v?.[k]) });
  return {
    data,
    failTransactions: false,
    ref(path) {
      const self = this;
      return {
        get: async () => snap(at(path)),
        remove: async () => setAt(path, undefined),
        transaction: async (fn) => {
          if (self.failTransactions) throw Object.assign(new Error('boom'), { code: 'unavailable' });
          const next = fn(at(path) ?? null);
          if (next === undefined) return { committed: false };
          setAt(path, next);
          return { committed: true };
        },
      };
    },
  };
}

function fakeMessaging(errorsByToken = {}) {
  const sent = [];
  return {
    sent,
    async sendEachForMulticast(msg) {
      sent.push(msg);
      const responses = msg.tokens.map((t) => (errorsByToken[t] ? { success: false, error: { code: errorsByToken[t] } } : { success: true }));
      return { responses, successCount: responses.filter((r) => r.success).length, failureCount: responses.filter((r) => !r.success).length };
    },
  };
}

const alert = (extra = {}) => ({ alertId: 'a1', fromUser: A, senderName: 'Mom', status: 'active', level: 'red', timestamp: 1_000_000, ...extra });
let db, messaging;
beforeEach(() => {
  db = fakeDb({
    links: { [B]: { [A]: { name: 'Alice (saved by Bob)', acceptedAt: 1 } } },
    users: { [B]: { pushTokens: { k1: { token: TOKEN, platform: 'android', updatedAt: 1 } } } },
  });
  messaging = fakeMessaging();
});
const run = (a = alert(), now = 1_000_000) => sendAlertPush({ db, messaging, uid: B, alertId: 'a1', alert: a, now, log: quiet });

describe('sendAlertPush', () => {
  it('sends one high-priority push using the name the receiver saved, not the claimed one', async () => {
    assert.equal(await run(), 'sent');
    assert.equal(messaging.sent.length, 1);
    const m = messaging.sent[0];
    assert.equal(m.notification.title, 'Alice (saved by Bob) needs help');
    assert.ok(!JSON.stringify(m).includes('Mom'));
    assert.equal(m.android.priority, 'high');
    assert.equal(m.android.notification.channelId, 'sos');
  });
  it('puts no location or personal data in the push', async () => {
    await run(alert({ location: { lat: 12.9, lng: 77.6 } }));
    const json = JSON.stringify(messaging.sent[0]);
    assert.ok(!json.includes('12.9') && !json.includes('77.6'));
    assert.deepEqual(Object.keys(messaging.sent[0].data).sort(), ['alertId', 'level', 'type']);
  });
  it('does nothing if the sender is not (or no longer) accepted', async () => {
    delete db.data.links[B][A];
    assert.equal(await run(), 'not-linked');
    assert.equal(messaging.sent.length, 0);
  });
  it('ignores stopped alerts, malformed alerts and self-alerts', async () => {
    assert.equal(await run(alert({ status: 'stopped' })), 'ignored');
    assert.equal(await run(alert({ fromUser: 42 })), 'ignored');
    assert.equal(await run(null), 'ignored');
    assert.equal(await sendAlertPush({ db, messaging, uid: A, alertId: 'x', alert: alert(), log: quiet }), 'ignored');
    assert.equal(messaging.sent.length, 0);
  });
  it('ignores very old (replayed) alerts', async () => {
    assert.equal(await run(alert({ timestamp: 0 }), 2 * 60 * 60 * 1000), 'too-old');
  });
  it('no tokens -> no push', async () => {
    delete db.data.users[B].pushTokens;
    assert.equal(await run(), 'no-tokens');
  });
  it('unknown level falls back to red wording', async () => {
    await run(alert({ level: 'purple' }));
    assert.match(messaging.sent[0].notification.title, /needs help/);
  });
  it('removes tokens of uninstalled apps, keeps others', async () => {
    db.data.users[B].pushTokens.k2 = { token: 'u'.repeat(150), platform: 'android', updatedAt: 1 };
    messaging = fakeMessaging({ [TOKEN]: 'messaging/registration-token-not-registered' });
    assert.equal(await run(), 'sent');
    assert.deepEqual(Object.keys(db.data.users[B].pushTokens), ['k2']);
  });
  it('reports failed when every token fails (expired token), without throwing', async () => {
    messaging = fakeMessaging({ [TOKEN]: 'messaging/registration-token-not-registered' });
    assert.equal(await run(), 'failed');
    assert.deepEqual(db.data.users[B].pushTokens, {});
  });
  it('caps tokens per user', async () => {
    for (let i = 0; i < 20; i++) db.data.users[B].pushTokens[`k${i + 10}`] = { token: `${i}`.padEnd(150, 'x'), platform: 'android', updatedAt: 1 };
    await run();
    assert.equal(messaging.sent[0].tokens.length, 10);
  });
});

describe('push rate limit (notification spam)', () => {
  it(`allows ${PUSH_LIMIT} orange/yellow pushes per window from one sender, then stops`, async () => {
    const results = [];
    for (let i = 0; i < PUSH_LIMIT + 3; i++) results.push(await run(alert({ alertId: `a${i}`, level: 'orange' }), 1_000_000 + i));
    assert.equal(results.filter((r) => r === 'sent').length, PUSH_LIMIT);
    assert.equal(results.filter((r) => r === 'rate-limited').length, 3);
    assert.equal(messaging.sent.length, PUSH_LIMIT);
  });
  it(`red SOS has its own budget of ${RED_PUSH_LIMIT} per window`, async () => {
    const results = [];
    for (let i = 0; i < RED_PUSH_LIMIT + 2; i++) results.push(await run(alert({ alertId: `r${i}` }), 1_000_000 + i));
    assert.equal(results.filter((r) => r === 'sent').length, RED_PUSH_LIMIT);
    assert.equal(results.filter((r) => r === 'rate-limited').length, 2);
  });
  it('a burst of orange alerts cannot suppress the push for a real red SOS', async () => {
    for (let i = 0; i < PUSH_LIMIT + 5; i++) await run(alert({ alertId: `o${i}`, level: 'orange' }), 1_000_000 + i);
    assert.equal(await run(alert({ alertId: 'sos', level: 'yellow' }), 1_000_100), 'rate-limited');
    assert.equal(await run(alert({ alertId: 'sos-red' }), 1_000_100), 'sent');
  });
  it("another sender's spam does not touch this sender's budget", async () => {
    const C = 'carolCCCCCCCCCCCCCCCCCCCCCCC';
    db.data.links[B][C] = { name: 'Carol', acceptedAt: 1 };
    for (let i = 0; i < RED_PUSH_LIMIT + 3; i++) await run(alert({ alertId: `c${i}`, fromUser: C }), 1_000_000 + i);
    assert.equal(await run(alert({ alertId: 'alice' }), 1_000_100), 'sent');
  });
  it('allows pushes again after the window', async () => {
    for (let i = 0; i < PUSH_LIMIT; i++) await run(alert({ level: 'orange' }), 1_000_000 + i);
    assert.equal(await run(alert({ level: 'orange' }), 1_000_000 + 1), 'rate-limited');
    assert.equal(await run(alert({ level: 'orange', timestamp: 1_000_000 + PUSH_WINDOW_MS + 10 }), 1_000_000 + PUSH_WINDOW_MS + 10), 'sent');
  });
  it('reads limiter data left in the old format without failing', async () => {
    db.data.rateLimits = { push: { [B]: { [A]: { other: { 0: 1_000_000 } } } } };
    assert.equal(await run(alert({ level: 'orange' }), 1_000_001), 'sent');
  });
  it('fails open if the limiter is down (a missed SOS is worse than an extra push)', async () => {
    db.failTransactions = true;
    assert.equal(await run(), 'sent');
  });
});
