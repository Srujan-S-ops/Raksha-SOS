'use strict';

/**
 * Server-side retention, as the Privacy Policy states: each person's copies of alerts are deleted
 * after 30 days and messages after 90 days (same periods as the app's own sweep in lib/Store.tsx),
 * and reports they filed about other users after 365 days (REPORT_RETENTION_DAYS in lib/report.ts).
 * The app only sweeps when it is opened, so this also covers people who stopped using Raksha.
 *
 * Runs inside the existing every-minute job. One pass over all accounts a day, USERS_PER_RUN accounts
 * per run, resuming from the saved Auth page token at maintenance/retention (server-only: clients
 * cannot read or write outside the paths the rules list). Between passes a run reads that one small value.
 * Evidence clips are not touched: no retention period has been chosen for them.
 * Kept free of firebase-functions so it can be tested against the database emulator.
 */

const DAY = 24 * 60 * 60 * 1000;
const ALERT_RETENTION_MS = 30 * DAY;
const MESSAGE_RETENTION_MS = 90 * DAY;
const REPORT_RETENTION_MS = 365 * DAY;
const PASS_EVERY_MS = DAY;
const USERS_PER_RUN = 200;
const ITEMS_PER_QUERY = 100;
/** Query pages per list per user per run: bounded work; anything left goes in the next pass. */
const MAX_PAGES = 10;
const STATE = 'maintenance/retention';
const LISTS = [['incomingAlerts', ALERT_RETENTION_MS], ['messages', MESSAGE_RETENTION_MS], ['reports', REPORT_RETENTION_MS]];

/** Deletes one user's entries in `list` whose numeric timestamp is at or before `cutoff`. */
async function sweepList(db, uid, list, cutoff) {
  let removed = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    // startAt(0) leaves out entries with no numeric timestamp (they sort before numbers).
    const snap = await db.ref(`users/${uid}/${list}`).orderByChild('timestamp').startAt(0).endAt(cutoff).limitToFirst(ITEMS_PER_QUERY).get();
    if (!snap.exists()) break;
    const update = {};
    snap.forEach((child) => {
      const ts = child.child('timestamp').val();
      if (typeof ts === 'number' && ts <= cutoff) update[child.key] = null;
    });
    const n = Object.keys(update).length;
    if (n === 0) break;
    await db.ref(`users/${uid}/${list}`).update(update);
    removed += n;
    if (n < ITEMS_PER_QUERY) break;
  }
  return removed;
}

/** One scheduled run. Returns counts for logs and tests (no user data). */
async function processRetention({ db, auth, now = Date.now(), log = console }) {
  const state = (await db.ref(STATE).get()).val() || {};
  if (!state.pageToken && typeof state.lastPassDoneAt === 'number' && now - state.lastPassDoneAt < PASS_EVERY_MS) {
    return { skipped: true, users: 0, removed: 0 };
  }
  const page = await auth.listUsers(USERS_PER_RUN, state.pageToken || undefined);
  let removed = 0;
  let failed = 0;
  for (const { uid } of page.users) {
    for (const [list, maxAge] of LISTS) {
      try {
        removed += await sweepList(db, uid, list, now - maxAge);
      } catch (err) {
        failed++;
        log.warn(`retention sweep failed: ${(err && err.code) || ''}`);
      }
    }
  }
  await db.ref(STATE).set(page.pageToken
    ? { pageToken: page.pageToken, lastPassDoneAt: state.lastPassDoneAt ?? null }
    : { lastPassDoneAt: now });
  return { skipped: false, users: page.users.length, removed, failed };
}

module.exports = { processRetention, ALERT_RETENTION_MS, MESSAGE_RETENTION_MS, REPORT_RETENTION_MS, PASS_EVERY_MS, USERS_PER_RUN, ITEMS_PER_QUERY };
