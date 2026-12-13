/**
 * Shake detection that ignores everyday movement.
 *
 * A shake is several hard movements that change direction, close together: at least
 * `peaks` readings above `threshold` (m/s² of movement, gravity removed), each going the
 * opposite way to the one before, within `windowMs`. Putting the phone down, dropping it on a
 * bed, walking or a single jolt gives one or two peaks, not four alternating ones.
 */
export type ShakeOptions = {
  threshold: number; peaks: number; windowMs: number; minGapMs: number; cooldownMs: number;
  /** Called with the number of counted swings so far (for the "Test shake" screen). */
  onPeak?: (count: number) => void;
};
export const SHAKE_DEFAULTS: ShakeOptions = { threshold: 20, peaks: 4, windowMs: 1500, minGapMs: 90, cooldownMs: 10_000 };

export function createShakeDetector(opts: Partial<ShakeOptions> = {}) {
  const o = { ...SHAKE_DEFAULTS, ...opts };
  let peaks: number[] = [];
  let lastSign = 0;
  let lastAxis = -1;
  let quietUntil = 0;
  /** Feed one reading of movement (gravity removed). Returns true when a shake is complete. */
  return (t: number, x: number, y: number, z: number): boolean => {
    if (t < quietUntil) return false;
    const comps = [x, y, z];
    let axis = 0;
    for (let i = 1; i < 3; i++) if (Math.abs(comps[i]) > Math.abs(comps[axis])) axis = i;
    const v = comps[axis];
    if (Math.abs(v) < o.threshold) return false;
    const sign = Math.sign(v);
    const last = peaks[peaks.length - 1];
    // Still the same push (same direction, or too soon after the last peak): not a new peak.
    if (last !== undefined && (t - last < o.minGapMs || (sign === lastSign && axis === lastAxis))) return false;
    peaks = [...peaks.filter(p => t - p <= o.windowMs), t];
    lastSign = sign;
    lastAxis = axis;
    o.onPeak?.(peaks.length);
    if (peaks.length >= o.peaks) {
      peaks = [];
      lastSign = 0;
      lastAxis = -1;
      quietUntil = t + o.cooldownMs; // one countdown per shake, not several
      return true;
    }
    return false;
  };
}

/** Removes gravity from raw accelerometer readings (for phones that don't report it separately). */
export function createGravityFilter(alpha = 0.8) {
  let g: [number, number, number] | null = null;
  return (x: number, y: number, z: number): [number, number, number] => {
    g = g ? [alpha * g[0] + (1 - alpha) * x, alpha * g[1] + (1 - alpha) * y, alpha * g[2] + (1 - alpha) * z] : [x, y, z];
    return [x - g[0], y - g[1], z - g[2]];
  };
}

/**
 * Movement with gravity taken out, from one devicemotion event, or null if the phone gives none.
 * Pass the same gravity filter each time (it needs the earlier readings).
 */
export function motionOf(e: DeviceMotionEvent, removeGravity: ReturnType<typeof createGravityFilter>): [number, number, number] | null {
  const a = e.acceleration;
  if (a && a.x !== null && a.y !== null && a.z !== null) return [a.x, a.y, a.z];
  // Some phones only report readings that include gravity: take it out first.
  const g = e.accelerationIncludingGravity;
  if (!g || g.x === null || g.y === null || g.z === null) return null;
  return removeGravity(g.x, g.y, g.z);
}

/** While the "Test shake" screen is open, a shake must not start the real countdown. */
let testing = false;
export const setShakeTesting = (on: boolean) => { testing = on; };
export const shakeTesting = () => testing;
