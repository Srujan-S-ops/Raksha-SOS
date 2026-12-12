'use strict';

/**
 * Logic behind notifyIncomingAlert, kept free of firebase-functions so it can be unit-tested
 * with fakes (functions/test/alertPush.test.js). `db` is an Admin SDK Database (or a fake with
 * ref(path).get() / .remove() / .transaction()), `messaging` an Admin SDK Messaging.
 */

const TITLES = {
  red: (name) => `${name} needs help`,
  orange: (name) => `${name} is sharing their live location`,
  yellow: (name) => `${name} feels unsafe`,
};

/**
 * At most this many pushes from one sender to one receiver per window. Red (SOS) alerts have their own,
 * larger budget, so a burst of orange/yellow alerts (accidental shakes, repeated location shares) can
 * never use up the budget a real SOS needs. Only the sender's own alerts count against a pair: the
 * rules stop anyone else writing alerts "from" them.
 */
const PUSH_LIMIT = 6;
const RED_PUSH_LIMIT = 12;
const PUSH_WINDOW_MS = 10 * 60 * 1000;
/** Ignore alerts whose timestamp is older than this (a replayed or very late write). */
const MAX_ALERT_AGE_MS = 60 * 60 * 1000;
const MAX_TOKENS = 10;

const STALE_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * Per sender -> receiver limit, stored where clients can't read or write (rateLimits is closed in the
 * rules). Returns false when over the limit. Fails open if the limiter itself errors: missing a
 * genuine SOS push is worse than an extra notification.
 */
async function withinPushLimit(db, uid, fromUser, level, now, log) {
  const bucket = level === 'red' ? 'red' : 'other';
  const limit = level === 'red' ? RED_PUSH_LIMIT : PUSH_LIMIT;
  try {
    const result = await db.ref(`rateLimits/push/${uid}/${fromUser}/${bucket}`).transaction((current) => {
      const list = Array.isArray(current) ? current : (current && typeof current === 'object' ? Object.values(current) : []);
      const recent = list.filter((t) => typeof t === 'number' && now - t < PUSH_WINDOW_MS);
      if (recent.length >= limit) return; // abort: over the limit
      recent.push(now);
      return recent;
    });
    return result.committed;
  } catch (err) {
    log.warn('push limiter failed; sending anyway', { code: err && err.code });
    return true;
  }
}

/**
 * Sends the push for a newly created alert at users/{uid}/incomingAlerts/{alertId}.
 * Returns a short outcome string (for logs and tests). Never throws for expected conditions.
 */
async function sendAlertPush({ db, messaging, uid, alertId, alert, now = Date.now(), log = console }) {
  if (!alert || alert.status !== 'active' || typeof alert.fromUser !== 'string' || alert.fromUser === uid) return 'ignored';
  if (typeof alert.timestamp === 'number' && now - alert.timestamp > MAX_ALERT_AGE_MS) return 'too-old';

  // The database rules only let accepted contacts write here, but check again: a push is loud.
  const [linkSnap, tokensSnap] = await Promise.all([
    db.ref(`links/${uid}/${alert.fromUser}`).get(),
    db.ref(`users/${uid}/pushTokens`).get(),
  ]);
  if (!linkSnap.exists()) return 'not-linked';
  if (!tokensSnap.exists()) return 'no-tokens';

  const allTokens = tokensSnap.val() || {};
  const tokens = Object.values(allTokens).map((t) => t && t.token).filter((t) => typeof t === 'string').slice(0, MAX_TOKENS);
  if (tokens.length === 0) return 'no-tokens';

  // Show the name the receiver accepted, never the name inside the alert (it could be faked).
  const name = String(linkSnap.child('name').val() || 'A trusted contact').slice(0, 60);
  const level = TITLES[alert.level] ? alert.level : 'red';

  if (!(await withinPushLimit(db, uid, alert.fromUser, level, now, log))) return 'rate-limited';

  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: {
      title: TITLES[level](name),
      body: level === 'red' ? 'Open Raksha to see where they are.' : 'Open Raksha to follow them.',
    },
    // No location or names in the data payload: only an ID the app looks up after sign-in.
    data: { type: 'alert', alertId: String(alertId), level },
    android: {
      priority: 'high',
      ttl: 60 * 60 * 1000,
      notification: {
        channelId: level === 'red' ? 'sos' : 'alerts',
        tag: String(alertId),
        defaultSound: true,
        visibility: 'public',
      },
    },
  });

  // Forget tokens of uninstalled apps so they aren't tried again.
  const stale = [];
  response.responses.forEach((r, i) => {
    if (r.error && STALE_TOKEN_CODES.has(r.error.code)) stale.push(tokens[i]);
  });
  if (stale.length) {
    await Promise.all(Object.entries(allTokens)
      .filter(([, v]) => v && stale.includes(v.token))
      .map(([key]) => db.ref(`users/${uid}/pushTokens/${key}`).remove()));
  }
  log.info('alert push', { sent: response.successCount, failed: response.failureCount, removed: stale.length });
  return response.successCount > 0 ? 'sent' : 'failed';
}

module.exports = { sendAlertPush, PUSH_LIMIT, RED_PUSH_LIMIT, PUSH_WINDOW_MS, MAX_ALERT_AGE_MS };
