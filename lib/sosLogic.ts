/**
 * Pure SOS helpers (no React, no Firebase), so they can be unit-tested with `node --test`.
 * Keep this file free of imports.
 */

/** Firebase Auth UIDs are 28 alphanumeric chars; allow a little slack but nothing exotic. */
export const isValidSafetyId = (id: string) => /^[A-Za-z0-9]{20,64}$/.test(id);

/**
 * Where one contact's copy of an alert stands, as far as this phone can know:
 * - sending: written locally, not yet confirmed by the server (e.g. offline; the SDK retries on reconnect)
 * - sent: the server stored it in the contact's inbox. A push is then attempted, but not confirmed.
 * - seen: the contact's app opened the alert (a receipt only their account can write)
 * - failed: the server refused it (e.g. the contact removed access); retrying won't help
 */
export type DeliveryState = 'sending' | 'sent' | 'seen' | 'failed';

export type DeliverySummary = {
  total: number;
  sending: number;
  /** Stored on the server (includes seen). */
  sent: number;
  seen: number;
  failed: number;
  /** Headline the sender sees. Never claims more than the evidence shows. */
  phase: 'no-contacts' | 'loading' | 'sending' | 'partial' | 'sent' | 'failed';
};

export function summarizeDelivery(
  contactIds: string[],
  delivery: Record<string, DeliveryState | undefined>,
  contactsLoaded: boolean,
): DeliverySummary {
  const total = contactIds.length;
  let sending = 0, sent = 0, seen = 0, failed = 0;
  for (const id of contactIds) {
    const s = delivery[id] ?? 'sending';
    if (s === 'failed') failed++;
    else if (s === 'seen') { seen++; sent++; }
    else if (s === 'sent') sent++;
    else sending++;
  }
  let phase: DeliverySummary['phase'];
  if (total === 0) phase = contactsLoaded ? 'no-contacts' : 'loading';
  else if (sent === total) phase = 'sent';
  else if (sent > 0) phase = 'partial';
  else if (failed === total) phase = 'failed';
  else phase = 'sending';
  return { total, sending, sent, seen, failed, phase };
}

/** Distance in metres between two points (haversine). */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const isValidCoordinate = (lat: unknown, lng: unknown): lat is number =>
  typeof lat === 'number' && typeof lng === 'number' &&
  Number.isFinite(lat) && Number.isFinite(lng) &&
  lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

/** Live-location write limits: enough to follow someone on foot or in a car, without a write every second. */
export const LOCATION_MIN_INTERVAL_MS = 5_000;
export const LOCATION_MIN_MOVE_M = 25;
export const LOCATION_HEARTBEAT_MS = 60_000;

/**
 * Should a new GPS fix be sent to contacts? Sends the first fix, then at most every
 * LOCATION_MIN_INTERVAL_MS when the phone moved LOCATION_MIN_MOVE_M or accuracy improved a lot,
 * and at least every LOCATION_HEARTBEAT_MS so contacts can see the location is still fresh.
 */
export function shouldSendLocation(
  last: { lat: number; lng: number; accuracy?: number; sentAt: number } | null,
  next: { lat: number; lng: number; accuracy?: number },
  now: number,
): boolean {
  if (!isValidCoordinate(next.lat, next.lng)) return false;
  if (!last) return true;
  const elapsed = now - last.sentAt;
  if (elapsed >= LOCATION_HEARTBEAT_MS) return true;
  if (elapsed < LOCATION_MIN_INTERVAL_MS) return false;
  if (distanceMeters(last, next) >= LOCATION_MIN_MOVE_M) return true;
  const better = last.accuracy !== undefined && next.accuracy !== undefined && next.accuracy < last.accuracy / 2;
  return better;
}

/** How old a location is, for the person watching. */
export function locationAge(at: number | undefined, now: number): { minutes: number; stale: boolean } | null {
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  return { minutes, stale: now - at > 2 * 60_000 };
}

/**
 * Wrong Safety PIN attempts: after FREE_ATTEMPTS, wait 30 s, doubling each time (max 15 min).
 * Slows down someone guessing the PIN on a grabbed phone; the duress PIN still works as normal.
 */
export const PIN_FREE_ATTEMPTS = 5;
export function pinLockoutMs(failedAttempts: number): number {
  if (failedAttempts < PIN_FREE_ATTEMPTS) return 0;
  return Math.min(15 * 60_000, 30_000 * 2 ** (failedAttempts - PIN_FREE_ATTEMPTS));
}

/** Safe walk: what should happen now. */
export const SAFE_WALK_GRACE_MS = 30_000;
/** A missed check-in older than this (phone off, app closed) is reported as missed, not turned into a live SOS. */
export const SAFE_WALK_STALE_MS = 12 * 60 * 60 * 1000;
export function safeWalkPhase(deadline: number, now: number): 'walking' | 'grace' | 'fire' | 'stale' {
  if (now < deadline) return 'walking';
  if (now < deadline + SAFE_WALK_GRACE_MS) return 'grace';
  if (now - deadline > SAFE_WALK_STALE_MS) return 'stale';
  return 'fire';
}

/**
 * An evidence clip may only be shown if it is in Raksha's own Storage bucket, in the sender's own
 * folder, named like one of their alerts. The database rules only check the host, which every Firebase
 * project shares, so without this a contact could point the clip at a bucket they own and learn the
 * receiver's IP address when the video loads.
 */
export function isEvidenceUrl(url: unknown, bucket: string, ownerUid: string): url is string {
  if (typeof url !== 'string' || !bucket || !isValidSafetyId(ownerUid)) return false;
  const base = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/evidence%2F${ownerUid}%2F`;
  return url.startsWith(base) && /^alert_[A-Za-z0-9]{20,64}_[0-9]{10,16}\.(webm|mp4)(\?|$)/.test(url.slice(base.length));
}
