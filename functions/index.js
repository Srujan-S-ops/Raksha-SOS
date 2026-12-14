'use strict';

/**
 * Raksha Cloud Functions.
 *
 * notifyIncomingAlert: when someone's alert lands in a contact's inbox
 * (users/{uid}/incomingAlerts/{alertId}), wake that contact's phones with a push notification,
 * so alerts arrive even when Raksha is closed. The logic lives in alertPush.js (unit-tested).
 *
 * Cost guards: it runs only when an alert is *created* (live-location updates don't trigger it),
 * at most 3 copies at once, 256 MiB, 30 s, and at most 12 red / 6 other pushes per sender per
 * receiver per 10 minutes. Push delivery (FCM) itself is free.
 *
 * checkSafeWalks: every minute, sends the missed-check-in SOS for safe walks whose phone never
 * checked in (offline, switched off, force-stopped). Logic in safeWalk.js (unit-tested). One instance,
 * one indexed query per run, at most 100 walks per run. About 43,000 runs a month, inside the free tier
 * of 2 million invocations; Cloud Scheduler gives 3 jobs free per billing account.
 *
 * The same job then deletes alerts older than 30 days and messages older than 90 days, as the Privacy
 * Policy says (retention.js): one pass over all accounts a day, 200 accounts per run. It runs after
 * the safe-walk check and in its own try, so it can never delay or break a missed-check-in SOS.
 */
const { onValueCreated } = require('firebase-functions/v2/database');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { logger } = require('firebase-functions');
// firebase-admin 14 has only the per-service API (getDatabase, getMessaging, getAuth). The old
// namespaced form was removed; using it made every run fail (found 13 Dec 2026, test/wiring.test.js).
const { initializeApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { getMessaging } = require('firebase-admin/messaging');
const { getAuth } = require('firebase-admin/auth');
const { sendAlertPush } = require('./alertPush');
const { processExpiredWalks } = require('./safeWalk');
const { processRetention } = require('./retention');

initializeApp();

/** The real clients both functions use (exported so the wiring test checks exactly these). */
const services = () => ({ db: getDatabase(), messaging: getMessaging(), auth: getAuth() });
exports.services = services;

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
      const { db, messaging } = services();
      const outcome = await sendAlertPush({
        db,
        messaging,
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

exports.checkSafeWalks = onSchedule(
  {
    schedule: 'every 1 minutes',
    region: DB_REGION,
    maxInstances: 1,
    memory: '256MiB',
    timeoutSeconds: 60,
    retryCount: 0,
  },
  async () => {
    try {
      const { db, auth } = services();
      const counts = await processExpiredWalks({ db, auth, log: logger });
      if (counts.checked) logger.info('safe walks checked', counts);
    } catch (err) {
      // Code and message in the text too, so they show in `firebase functions:log` (no user data in either).
      logger.error(`safe walk check failed: ${(err && err.code) || ''} ${(err && err.message) || err}`, { code: err && err.code, message: err && err.message });
    }
    try {
      const { db, auth } = services();
      const counts = await processRetention({ db, auth, log: logger });
      if (!counts.skipped) logger.info(`retention: ${counts.users} accounts checked, ${counts.removed} old entries deleted, ${counts.failed} failed`);
    } catch (err) {
      logger.error(`retention run failed: ${(err && err.code) || ''} ${(err && err.message) || err}`);
    }
  },
);
