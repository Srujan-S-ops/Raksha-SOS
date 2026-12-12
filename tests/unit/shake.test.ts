import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createShakeDetector, createGravityFilter } from '../../lib/shake.ts';

/** Feeds readings every 20 ms (50 Hz, a typical devicemotion rate); returns when it triggered. */
function run(samples: [number, number, number][], start = 1000) {
  const detect = createShakeDetector();
  const hits: number[] = [];
  samples.forEach(([x, y, z], i) => { if (detect(start + i * 20, x, y, z)) hits.push(i); });
  return hits;
}
const still = (n: number): [number, number, number][] => Array.from({ length: n }, () => [0.1, -0.2, 0.1]);
/** A back-and-forth shake on one axis: `count` swings of `force`, each lasting `len` readings. */
const shake = (count: number, force: number, len = 6): [number, number, number][] =>
  Array.from({ length: count * len }, (_, i) => [((Math.floor(i / len) % 2) ? -1 : 1) * (i % len === 2 ? force : force / 4), 0, 0]);

describe('shake detection', () => {
  it('a deliberate hard shake triggers once', () => {
    const hits = run([...still(20), ...shake(6, 28), ...still(20)]);
    assert.equal(hits.length, 1);
  });
  it('putting the phone down or dropping it on a bed does not trigger', () => {
    // one hard jolt, a bounce back, then nothing
    assert.deepEqual(run([...still(20), [0, 0, 35], [0, 0, -25], [0, 0, 5], ...still(50)]), []);
  });
  it('walking and small movements do not trigger', () => {
    const walk: [number, number, number][] = Array.from({ length: 300 }, (_, i) => [Math.sin(i / 5) * 4, Math.cos(i / 5) * 6, Math.sin(i / 3) * 5]);
    assert.deepEqual(run(walk), []);
  });
  it('a gentle shake below the force threshold does not trigger', () => {
    assert.deepEqual(run(shake(10, 14)), []);
  });
  it('two separate jolts far apart do not add up to a shake', () => {
    const jolt = shake(2, 30);
    assert.deepEqual(run([...jolt, ...still(100), ...jolt, ...still(100)]), []);
  });
  it('the same direction pushed repeatedly is not a shake (e.g. tapping the phone)', () => {
    const taps: [number, number, number][] = Array.from({ length: 60 }, (_, i) => [i % 6 === 0 ? 30 : 0, 0, 0]);
    assert.deepEqual(run(taps), []);
  });
  it('waits 10 seconds before another shake can trigger', () => {
    const hits = run([...shake(6, 28), ...still(50), ...shake(6, 28)]);
    assert.equal(hits.length, 1);
  });
});

describe('gravity filter', () => {
  it('removes a steady 9.8 m/s² pull', () => {
    const f = createGravityFilter();
    let out: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < 100; i++) out = f(0, 0, 9.8);
    assert.ok(Math.abs(out[2]) < 0.01);
  });
});
