'use strict';

/**
 * Raksha Cloud Functions.
 *
 * notifyIncomingAlert: when someone's alert lands in a contact's inbox
 * (users/{uid}/incomingAlerts/{alertId}), wake that contact's phones with a push notification,
 * so alerts arrive even when Raksha is closed.
 *
 * Cost guards: it runs only when an alert is *created* (live-location updates don't trigger it),
 * at most 3 copies at once, 256 MiB, 30 s. Push delivery (FCM) itself is free.
 */
const { onValueCreated } = require('firebase-functions/v2/database');
const { logger } = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();

// Must match the Realtime Database's own region.
const DB_REGION = 'asia-southeast1';
const DB_INSTANCE = 'safety-for-women-762c5-default-rtdb';

const TITLES = {
  red: (name) => `${name} needs help`,
  orange: (name) => `${name} is sharing their live location`,
  yellow: (name) => `${name} feels unsafe`,
};

exports.notifyIncomingAlert = onValueCreated(
  {
    ref: '/users/{uid}/incomingAlerts/{alertId}',
    instance: DB_INSTANCE,
    region: DB_REGION,
    maxInstances: 3,
    memory: '256MiB',
    timeoutSeconds: 30,
    retry: false,
  },
  async (event) => {
    const alert = event.data.val();
    const { uid, alertId } = event.params;
    if (!alert || alert.status !== 'active' || typeof alert.fromUser !== 'string') return;

    const db = admin.database();
    // The database rules only let accepted contacts write here, but check again: a push is loud.
    const [linkSnap, tokensSnap] = await Promise.all([
      db.ref(`links/${uid}/${alert.fromUser}`).get(),
      db.ref(`users/${uid}/pushTokens`).get(),
    ]);
    if (!linkSnap.exists() || !tokensSnap.exists()) return;

    // Show the name the receiver accepted, never the name inside the alert (it could be faked).
    const name = String(linkSnap.child('name').val() || 'A trusted contact').slice(0, 60);
    const level = TITLES[alert.level] ? alert.level : 'red';
    const tokens = Object.values(tokensSnap.val()).map((t) => t && t.token).filter((t) => typeof t === 'string');
    if (tokens.length === 0) return;

    const response = await admin.messaging().sendEachForMulticast({
      tokens: tokens.slice(0, 10),
      notification: {
        title: TITLES[level](name),
        body: level === 'red' ? 'Open Raksha to see where they are.' : 'Open Raksha to follow them.',
      },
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
      const code = r.error && r.error.code;
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
        stale.push(tokens[i]);
      }
    });
    if (stale.length) {
      const all = tokensSnap.val();
      await Promise.all(Object.entries(all)
        .filter(([, v]) => v && stale.includes(v.token))
        .map(([key]) => db.ref(`users/${uid}/pushTokens/${key}`).remove()));
    }
    logger.info('alert push', { sent: response.successCount, failed: response.failureCount, removed: stale.length });
  },
);
