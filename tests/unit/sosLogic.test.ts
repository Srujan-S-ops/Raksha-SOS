// Unit tests for the pure SOS helpers. Run: npm run test:unit
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidSafetyId, summarizeDelivery, shouldSendLocation, distanceMeters, isValidCoordinate,
  locationAge, pinLockoutMs, isEvidenceUrl, PIN_FREE_ATTEMPTS, safeWalkPhase, SAFE_WALK_GRACE_MS, SAFE_WALK_STALE_MS,
  LOCATION_MIN_INTERVAL_MS, LOCATION_HEARTBEAT_MS,
} from '../../lib/sosLogic.ts';

describe('isValidSafetyId', () => {
  it('accepts Firebase-style UIDs', () => assert.ok(isValidSafetyId('aliceAAAAAAAAAAAAAAAAAAAAAAA')));
  it('rejects short, long, empty and exotic IDs', () => {
    for (const bad of ['', 'abc', 'a'.repeat(65), '../users/x', 'aliceAAAAAAAAAAAAAAAAAA/AAAA', 'ünïcödeAAAAAAAAAAAAAAAAAAAA', 'a b'.repeat(10), '$'.repeat(28), '.'.repeat(28)]) {
      assert.equal(isValidSafetyId(bad), false, bad);
    }
  });
});

describe('summarizeDelivery: never claims more than the server confirmed', () => {
  it('no accepted contacts after loading -> no-contacts', () => {
    assert.equal(summarizeDelivery([], {}, true).phase, 'no-contacts');
  });
  it('contacts still loading -> loading, not "no one"', () => {
    assert.equal(summarizeDelivery([], {}, false).phase, 'loading');
  });
  it('nothing confirmed yet -> sending', () => {
    const s = summarizeDelivery(['a', 'b'], { a: 'sending' }, true);
    assert.deepEqual([s.phase, s.sending, s.sent], ['sending', 2, 0]);
  });
  it('some confirmed -> partial with counts', () => {
    const s = summarizeDelivery(['a', 'b', 'c'], { a: 'sent', b: 'failed', c: 'sending' }, true);
    assert.deepEqual([s.phase, s.sent, s.failed, s.sending], ['partial', 1, 1, 1]);
  });
  it('all refused -> failed', () => {
    assert.equal(summarizeDelivery(['a', 'b'], { a: 'failed', b: 'failed' }, true).phase, 'failed');
  });
  it('all confirmed -> sent; seen counts as sent', () => {
    const s = summarizeDelivery(['a', 'b'], { a: 'sent', b: 'seen' }, true);
    assert.deepEqual([s.phase, s.sent, s.seen], ['sent', 2, 1]);
  });
  it('a state for someone no longer accepted is ignored', () => {
    const s = summarizeDelivery(['a'], { a: 'sent', removed: 'failed' }, true);
    assert.deepEqual([s.phase, s.total, s.failed], ['sent', 1, 0]);
  });
});

describe('coordinates', () => {
  it('validates ranges and finiteness', () => {
    assert.ok(isValidCoordinate(12.97, 77.59));
    assert.ok(isValidCoordinate(-90, 180));
    for (const [a, b] of [[91, 0], [0, 181], [NaN, 0], [0, Infinity], ['12', 77], [null, null]]) {
      assert.equal(isValidCoordinate(a, b), false, `${a},${b}`);
    }
  });
  it('distance is roughly right', () => {
    const d = distanceMeters({ lat: 12.9716, lng: 77.5946 }, { lat: 12.9726, lng: 77.5946 });
    assert.ok(d > 100 && d < 120, String(d));
  });
});

describe('shouldSendLocation (throttling live location writes)', () => {
  const p = { lat: 12.9716, lng: 77.5946, accuracy: 20 };
  it('sends the first fix', () => assert.ok(shouldSendLocation(null, p, 0)));
  it('drops invalid fixes', () => assert.equal(shouldSendLocation(null, { lat: 999, lng: 0 }, 0), false));
  it('does not send twice within the minimum interval, even after moving', () => {
    const last = { ...p, sentAt: 0 };
    assert.equal(shouldSendLocation(last, { lat: 12.98, lng: 77.6 }, LOCATION_MIN_INTERVAL_MS - 1), false);
  });
  it('sends after the interval when the phone moved', () => {
    const last = { ...p, sentAt: 0 };
    assert.ok(shouldSendLocation(last, { lat: 12.9726, lng: 77.5946 }, LOCATION_MIN_INTERVAL_MS));
  });
  it('does not send for GPS jitter of a few metres', () => {
    const last = { ...p, sentAt: 0 };
    assert.equal(shouldSendLocation(last, { lat: 12.97161, lng: 77.59461, accuracy: 20 }, LOCATION_MIN_INTERVAL_MS + 1), false);
  });
  it('sends when accuracy improves a lot (approximate -> precise)', () => {
    const last = { ...p, accuracy: 2000, sentAt: 0 };
    assert.ok(shouldSendLocation(last, { ...p, accuracy: 15 }, LOCATION_MIN_INTERVAL_MS));
  });
  it('sends a heartbeat even when standing still', () => {
    const last = { ...p, sentAt: 0 };
    assert.ok(shouldSendLocation(last, p, LOCATION_HEARTBEAT_MS));
  });
  it('one fix per second for 10 minutes standing still -> about 10 writes, not 600', () => {
    let last: { lat: number; lng: number; accuracy?: number; sentAt: number } | null = null;
    let writes = 0;
    for (let t = 0; t < 600_000; t += 1000) {
      if (shouldSendLocation(last, p, t)) { writes++; last = { ...p, sentAt: t }; }
    }
    assert.ok(writes <= 11, String(writes));
  });
});

describe('locationAge', () => {
  it('reports minutes and staleness', () => {
    assert.deepEqual(locationAge(0, 60_000), { minutes: 1, stale: false });
    assert.deepEqual(locationAge(0, 180_000), { minutes: 3, stale: true });
    assert.equal(locationAge(undefined, 0), null);
    assert.deepEqual(locationAge(10_000, 0), { minutes: 0, stale: false }); // clock skew: never negative
  });
});

describe('pinLockoutMs', () => {
  it('free attempts, then doubling, capped', () => {
    for (let i = 0; i < PIN_FREE_ATTEMPTS; i++) assert.equal(pinLockoutMs(i), 0);
    assert.equal(pinLockoutMs(PIN_FREE_ATTEMPTS), 30_000);
    assert.equal(pinLockoutMs(PIN_FREE_ATTEMPTS + 1), 60_000);
    assert.equal(pinLockoutMs(100), 15 * 60_000);
  });
});

describe('safeWalkPhase', () => {
  it('walking -> grace -> fire -> stale', () => {
    assert.equal(safeWalkPhase(1000, 999), 'walking');
    assert.equal(safeWalkPhase(1000, 1000), 'grace');
    assert.equal(safeWalkPhase(1000, 1000 + SAFE_WALK_GRACE_MS), 'fire');
    assert.equal(safeWalkPhase(1000, 1000 + SAFE_WALK_STALE_MS + 1), 'stale');
  });
});

describe('isEvidenceUrl', () => {
  const bucket = 'safety-for-women-762c5.firebasestorage.app';
  const owner = 'gaBrsSvGn4OC96Ooyzz3ekR2pStT';
  const base = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/evidence%2F${owner}%2F`;
  it('accepts a clip in the sender\'s own folder of Raksha\'s bucket', () => {
    assert.equal(isEvidenceUrl(`${base}alert_${owner}_1797165678929.webm?alt=media&token=abc`, bucket, owner), true);
  });
  it('rejects a clip in another Firebase project\'s bucket', () => {
    assert.equal(isEvidenceUrl(`https://firebasestorage.googleapis.com/v0/b/attacker.appspot.com/o/evidence%2F${owner}%2Fx.webm`, bucket, owner), false);
  });
  it('rejects a clip in someone else\'s folder', () => {
    assert.equal(isEvidenceUrl(base.replace(owner, 'ofJji5yseXzUwAH0kLzDqCvIoOIQ') + 'x.webm', bucket, owner), false);
  });
  it('rejects look-alike hosts, other schemes and non-strings', () => {
    for (const bad of [`https://firebasestorage.googleapis.com.evil.test/v0/b/${bucket}/o/evidence%2F${owner}%2Fx.webm`,
      base.replace('https:', 'http:') + 'x.webm', `${base}..%2F..%2Fx.webm`, '', undefined, 42]) {
      assert.equal(isEvidenceUrl(bad as string, bucket, owner), false, String(bad));
    }
  });
});
