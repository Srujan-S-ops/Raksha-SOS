'use strict';

/**
 * Server-side safe-walk backstop. The phone records each walk at safeWalks/{uid}
 * ({deadline, graceMs, startedAt, status: 'active', destination?, lastLocation?}) and deletes it on
 * check-in. If a walk is still active a little after its deadline plus grace, the phone did not check
 * in, or could not report it (offline, switched off, force-stopped, app killed): the server sends the
 * missed-check-in SOS to every contact who accepted the user.
 *
 * Uses the same alert and message IDs as the app and the native alarm (alert_{uid}_{deadline},
 * msg_walk_{deadline}) and only creates them if absent, so contacts get one alert and one push
 * whoever fires first. Kept free of firebase-functions so it can be unit-tested with fakes.
 */

/** Give the phone's own alarm the first chance; the server is the backstop. */
const SERVER_DELAY_MS = 2 * 60 * 1000;
const DEFAULT_GRACE_MS = 30 * 1000;
const MAX_GRACE_MS = 5 * 60 * 1000;
/** Same as SAFE_WALK_STALE_MS in lib/sosLogic.ts: older than this is reported as missed, not as a live SOS. */
const STALE_MS = 12 * 60 * 60 * 1000;
/** Fired walks are kept this long so the user's phone can pick the alert up, then removed. */
const FIRED_KEEP_MS = 24 * 60 * 60 * 1000;
/** Walks read per page, and pages per run (bounded work and cost; the next run picks up the rest). */
const BATCH = 100;
/**
 * Fired walks stay listed for a day (FIRED_KEEP_MS) and sort first, because their deadlines are older.
 * Reading further pages keeps a day's worth of them from crowding a new missed check-in out of the run.
 */
const MAX_PAGES = 10;
const MAX_CONTACTS = 50;

const isUid = (s) => typeof s === 'string' && /^[A-Za-z0-9]{20,64}$/.test(s);

function cleanLocation(loc) {
  if (!loc || typeof loc !== 'object') return null;
  const { lat, lng, accuracy } = loc;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  const out = { lat, lng };
  if (typeof accuracy === 'number' && Number.isFinite(accuracy)) out.accuracy = Math.min(100000, Math.max(0, Math.round(accuracy)));
  if (typeof loc.at === 'number' && Number.isFinite(loc.at)) out.at = loc.at;
  return out;
}

/** Creates a value only if nothing is there yet. Returns true if this call created it. */
async function createIfAbsent(db, path, value) {
  const r = await db.ref(path).transaction((cur) => (cur === null ? value : undefined));
  return r.committed;
}

/**
 * One scheduled run. `auth` is an Admin Auth (getUser), used to confirm the account is still
 * verified (email and phone), the same condition the database rules apply to users.
 * Returns counts for logs and tests.
 */
async function processExpiredWalks({ db, auth, now = Date.now(), log = console }) {
  const counts = { checked: 0, fired: 0, missed: 0, skipped: 0, cleaned: 0 };
  let after = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    let q = db.ref('safeWalks').orderByChild('deadline');
    if (after) q = q.startAfter(after[0], after[1]);
    const snap = await q.endAt(now - SERVER_DELAY_MS).limitToFirst(BATCH).get();
    if (!snap.exists()) break;
    const entries = [];
    snap.forEach((child) => { entries.push([child.key, child.val()]); });
    for (const [uid, walk] of entries) await processWalk(uid, walk);
    if (entries.length < BATCH) break;
    const [lastKey, lastWalk] = entries[entries.length - 1];
    after = [lastWalk && typeof lastWalk.deadline === 'number' ? lastWalk.deadline : null, lastKey];
  }
  return counts;

  async function processWalk(uid, walk) {
    counts.checked++;
    if (!isUid(uid) || !walk || typeof walk.deadline !== 'number') {
      await db.ref(`safeWalks/${uid}`).remove();
      counts.cleaned++;
      return;
    }
    if (walk.status === 'fired') {
      if (now - (walk.firedAt || walk.deadline) > FIRED_KEEP_MS) {
        await db.ref(`safeWalks/${uid}`).remove();
        counts.cleaned++;
      }
      return;
    }
    const grace = typeof walk.graceMs === 'number' ? Math.min(MAX_GRACE_MS, Math.max(0, walk.graceMs)) : DEFAULT_GRACE_MS;
    if (now < walk.deadline + grace + SERVER_DELAY_MS) return;

    const alertId = `alert_${uid}_${walk.deadline}`;
    // Claim it first so two overlapping runs can't both send. Firebase first runs this on its local
    // copy, which may be empty: answer null then (never undefined, which would abort for good), and
    // Firebase runs it again with the server's value. A walk that is really gone commits as null.
    const claim = await db.ref(`safeWalks/${uid}`).transaction((cur) => {
      if (cur === null) return null;
      if (cur.status !== 'active' || cur.deadline !== walk.deadline) return undefined;
      return { ...cur, status: 'fired', firedAt: now, alertId };
    });
    const claimed = claim.committed && claim.snapshot && claim.snapshot.exists() ? claim.snapshot.val() : null;
    if (!claimed || claimed.status !== 'fired' || claimed.firedAt !== now) return;

    let user;
    try {
      user = await auth.getUser(uid);
    } catch (err) {
      user = null;
    }
    if (!user || user.disabled || !user.emailVerified || !user.phoneNumber) {
      counts.skipped++;
      log.info('safe walk not sent: account not verified or gone', { outcome: 'unverified' });
      return;
    }

    const [profileSnap, contactsSnap] = await Promise.all([
      db.ref(`users/${uid}/profile/name`).get(),
      db.ref(`users/${uid}/contacts`).get(),
    ]);
    const name = String(profileSnap.val() || user.displayName || 'Your contact').trim().slice(0, 60) || 'Your contact';
    const contactIds = Object.keys(contactsSnap.val() || {}).filter(isUid).slice(0, MAX_CONTACTS);
    const linked = [];
    for (const c of contactIds) {
      if (c !== uid && (await db.ref(`links/${c}/${uid}`).get()).exists()) linked.push(c);
    }
    const destination = typeof walk.destination === 'string' ? walk.destination.trim().slice(0, 60) : '';
    const to = destination ? ` to ${destination}` : '';
    const stale = now - walk.deadline > STALE_MS;
    const location = cleanLocation(walk.lastLocation);
    const msgId = `msg_walk_${walk.deadline}`;

    for (const c of linked) {
      if (stale) {
        await createIfAbsent(db, `users/${c}/messages/${msgId}`, {
          id: msgId, senderId: uid, senderName: name, timestamp: now, type: 'alert', priority: 'orange',
          text: `${name}'s safe walk${to} was due at ${new Date(walk.deadline).toISOString()} and they never checked in. Check on them.`,
        });
        continue;
      }
      const alert = { alertId, fromUser: uid, senderName: name, timestamp: now, status: 'active', level: 'red' };
      if (location) alert.location = location;
      await createIfAbsent(db, `users/${c}/incomingAlerts/${alertId}`, alert);
      await createIfAbsent(db, `users/${c}/messages/${msgId}`, {
        id: msgId, senderId: uid, senderName: name, timestamp: now, type: 'alert', priority: 'red',
        text: `${name} did not check in after their safe walk${to}. Raksha sent this SOS automatically because their phone did not respond.`,
      });
    }
    if (stale) {
      counts.missed++;
    } else {
      counts.fired++;
      // Lets the user's phone (any of them) pick up the alert so they can share location or stop it.
      if (linked.length) {
        await createIfAbsent(db, `users/${uid}/activeSos`, { alertId, level: 'red', startedAt: now, hidden: false, source: 'server' });
      }
    }
    log.info('safe walk expired', { outcome: stale ? 'missed' : 'fired', contacts: linked.length });
  }
}

module.exports = { processExpiredWalks, SERVER_DELAY_MS, STALE_MS, FIRED_KEEP_MS, BATCH, MAX_PAGES };
