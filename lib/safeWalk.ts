import { ref, remove, serverTimestamp, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { cancelNativeWalk, scheduleNativeWalk } from '@/lib/nativeEmergency';
import { SAFE_WALK_GRACE_MS } from '@/lib/sosLogic';

/** A safe walk in progress, kept on this device (per account) so it survives closing the app. */
/** `total` is the planned length in ms, kept on this phone only so the timer ring can show how much is left. */
export type Walk = { deadline: number; destination: string; total?: number };

const key = (uid: string) => `safeWalk:${uid}`;

export function loadWalk(uid: string): Walk | null {
  if (!uid) return null;
  try {
    const w = JSON.parse(localStorage.getItem(key(uid)) || 'null');
    return w && typeof w.deadline === 'number' && Number.isFinite(w.deadline)
      ? {
          deadline: w.deadline,
          destination: typeof w.destination === 'string' ? w.destination.slice(0, 60) : '',
          ...(typeof w.total === 'number' && Number.isFinite(w.total) && w.total > 0 ? { total: w.total } : {}),
        }
      : null;
  } catch {
    return null;
  }
}

export function saveWalk(uid: string, walk: Walk | null) {
  if (!uid) return;
  if (walk) localStorage.setItem(key(uid), JSON.stringify(walk));
  else localStorage.removeItem(key(uid));
}

// ---------------------------------------------------------------------------------------------
// Walks are watched in three places, so a missed check-in is reported even if one of them fails:
// 1. this screen / useSafeWalkWatchdog (while the app runs),
// 2. native Android alarms (with the app closed or the phone dozing),
// 3. the server (functions/safeWalk.js), if the phone is offline, switched off or force-stopped.
// All three use the same alert ID, so contacts get one alert and one push.
// ---------------------------------------------------------------------------------------------

type Fix = { lat: number; lng: number; accuracy?: number };

/** One quick location fix (cached up to a minute), or null after a few seconds. */
export function quickFix(timeoutMs = 5000): Promise<Fix | null> {
  return new Promise(resolve => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null);
    const t = setTimeout(() => resolve(null), timeoutMs + 500);
    navigator.geolocation.getCurrentPosition(
      p => { clearTimeout(t); resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }); },
      () => { clearTimeout(t); resolve(null); },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

const serverWalk = (walk: Walk, fix: Fix | null) => ({
  deadline: walk.deadline,
  graceMs: SAFE_WALK_GRACE_MS,
  startedAt: serverTimestamp(),
  status: 'active',
  ...(walk.destination ? { destination: walk.destination } : {}),
  ...(fix ? { lastLocation: { lat: fix.lat, lng: fix.lng, ...(fix.accuracy !== undefined ? { accuracy: Math.min(100000, Math.max(0, fix.accuracy)) } : {}), at: serverTimestamp() } } : {}),
});

/** Records the walk for the server-side check and arms the native alarms. Never throws. */
export async function armWalk(uid: string, walk: Walk, senderName: string, contacts: string[], fix: Fix | null = null) {
  if (!uid) return { exact: false };
  // Offline: queued by the database SDK and sent when the phone reconnects.
  const path = ref(db, `safeWalks/${uid}`);
  set(path, serverWalk(walk, fix)).catch(async err => {
    // The server keeps a walk it already fired for a day, and the rules won't let it be re-armed
    // (e.g. a walk started on another phone). Clear it and record this one, or the new walk would
    // have no server backstop.
    if (err?.code !== 'PERMISSION_DENIED' && !/permission/i.test(String(err?.message))) {
      console.warn('Safe walk not recorded on the server', err?.code);
      return;
    }
    try {
      await remove(path);
      await set(path, serverWalk(walk, fix));
    } catch (e) {
      console.warn('Safe walk not recorded on the server', (e as { code?: string })?.code);
    }
  });
  const r = await scheduleNativeWalk({
    uid, deadline: walk.deadline, graceMs: SAFE_WALK_GRACE_MS, destination: walk.destination,
    senderName, contacts, location: fix,
  });
  return { exact: !!(r as { exact?: boolean }).exact, scheduled: r.scheduled };
}

/** Checked in, cancelled, or the SOS was sent: disarm everywhere. */
export function disarmWalk(uid: string) {
  if (!uid) return;
  remove(ref(db, `safeWalks/${uid}`)).catch(err => console.warn('Safe walk not cleared on the server', err?.code));
  cancelNativeWalk();
}
