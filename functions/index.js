'use strict';

/**
 * Raksha Cloud Functions.
 *
 * notifyIncomingAlert: when someone's alert lands in a contact's inbox
 * (users/{uid}/incomingAlerts/{alertId}), wake that contact's phones with a push notification,
 * so alerts arrive even when Raksha is closed. The logic lives in alertPush.js (unit-tested).
 *
 * Cost guards: it runs only when an alert is *created* (live-location updates don't trigger it),
 * at most 3 copies at once, 256 MiB, 30 s, and at most 6 pushes per sender per receiver per
 * 10 minutes. Push delivery (FCM) itself is free.
 */
const { onValueCreated } = require('firebase-functions/v2/database');
const { logger } = require('firebase-functions');
const admin = require('firebase-admin');
const { sendAlertPush } = require('./alertPush');

admin.initializeApp();

// Must match the Realtime Database's own region.
const DB_REGION = 'asia-southeast1';
const DB_INSTANCE = 'safety-for-women-762c5-default-rtdb';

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
    const { uid, alertId } = event.params;
    try {
      const outcome = await sendAlertPush({
        db: admin.database(),
        messaging: admin.messaging(),
        uid,
        alertId,
        alert: event.data.val(),
        log: logger,
      });
      if (outcome !== 'sent') logger.info('alert push skipped', { outcome });
    } catch (err) {
      // No user data in logs: only the error code.
      logger.error('alert push failed', { code: err && err.code, message: err && err.message });
    }
  },
);
