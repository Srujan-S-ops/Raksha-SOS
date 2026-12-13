/**
 * App-wide "feel": the small things that make every control respond like a physical one,
 * installed once instead of wired into each of the app's buttons.
 *
 *  - Press motion: every button, link, tab, radio, switch and pressable label squeezes the moment
 *    a finger lands on it and springs back (with a slight overshoot) when it lifts. It runs on the
 *    Web Animations API, so it works on every control whatever its own transition classes are,
 *    and it always starts from where the control currently is, so a quick re-tap never jumps.
 *    The squeeze is size-aware (small icons move more, wide rows less) so every control looks
 *    like it is pressed by the same finger. Controls with their own physics opt out with
 *    data-press="none" (the SOS hold).
 *  - Visible on quick taps: a press stays down for at least MIN_PRESS_MS, so even a fast tap shows
 *    the full squeeze. The click itself is never delayed or blocked.
 *  - Scrolling wins: moving more than SLOP_PX, or the browser taking over the touch for a scroll
 *    (pointercancel), releases the press at once.
 *  - Specular light: while pressed, --mx/--my follow the finger so glass surfaces
 *    (glass-interactive) show a highlight under it; data-pressed mirrors the press for CSS.
 *  - Haptics: a light tick when a button, tab, switch or radio is actually activated (on click,
 *    so starting a scroll on a button doesn't buzz). Controls with their own feedback opt out with
 *    data-haptic="none".
 *  - Background: html[data-hidden] while the app isn't visible, which pauses decorative loops.
 *
 * Everything here is passive and never cancels or delays the event it observes.
 */
import { haptic } from '@/lib/haptics';

const PRESSABLE = 'button, [role="button"], [role="tab"], [role="radio"], [role="switch"], a[href], label[data-pressable], summary';
const HAPTIC = 'button, [role="button"], [role="tab"], [role="radio"], [role="switch"], label[data-pressable]';

const MIN_PRESS_MS = 110;
const PRESS_IN_MS = 110;
const SLOP_PX = 10;

let installed = false;

/**
 * Step response of an under-damped spring, sampled into a CSS linear() easing, so the release
 * overshoots slightly and settles like a real spring (damping ratio and response in Apple's terms).
 */
function springEasing(damping = 0.58, response = 0.38, samples = 40) {
  const w0 = (2 * Math.PI) / response;
  const wd = w0 * Math.sqrt(1 - damping * damping);
  const settle = Math.log(1000) / (damping * w0); // envelope down to 0.1 %
  const pts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * settle;
    const x = 1 - Math.exp(-damping * w0 * t) * (Math.cos(wd * t) + ((damping * w0) / wd) * Math.sin(wd * t));
    pts.push((i === samples ? 1 : x).toFixed(4));
  }
  return { easing: `linear(${pts.join(', ')})`, duration: Math.round(settle * 1000) };
}

export function installFeel() {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  const supportsLinear = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
  const release = supportsLinear ? springEasing() : { easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', duration: 460 };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const anims = new WeakMap<HTMLElement, Animation>();
  const base = new WeakMap<HTMLElement, number>();

  let pressed: HTMLElement | null = null;
  let pressedAt = 0;
  let startX = 0;
  let startY = 0;

  const canPress = (el: HTMLElement) =>
    !el.matches(':disabled, [aria-disabled="true"]') && !el.closest('[data-press="none"]');

  /** The control's scale right now, including a running press animation. */
  const currentScale = (el: HTMLElement) => {
    const v = parseFloat(getComputedStyle(el).scale);
    return Number.isFinite(v) ? v : 1;
  };

  const animate = (el: HTMLElement, from: number, to: number, opts: KeyframeAnimationOptions) => {
    anims.get(el)?.cancel();
    try {
      anims.set(el, el.animate([{ scale: String(from) }, { scale: String(to) }], opts));
    } catch { /* very old WebView: no press motion, nothing else changes */ }
  };

  const pressIn = (el: HTMLElement) => {
    if (reducedMotion.matches) {
      anims.get(el)?.cancel();
      anims.set(el, el.animate([{ opacity: 1 }, { opacity: 0.72 }], { duration: 90, fill: 'forwards' }));
      return;
    }
    const running = anims.get(el);
    const from = currentScale(el);
    // The control's own resting scale (e.g. an active tab icon at 1.06), read when nothing is animating.
    if (!running || running.playState === 'finished') base.set(el, from);
    const rest = base.get(el) ?? 1;
    const r = el.getBoundingClientRect();
    const size = Math.sqrt(Math.max(1, r.width * r.height));
    const squeeze = Math.min(0.07, Math.max(0.012, 5.5 / size));
    animate(el, from, rest * (1 - squeeze), { duration: PRESS_IN_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' });
  };

  const springBack = (el: HTMLElement) => {
    if (reducedMotion.matches) {
      anims.get(el)?.cancel();
      anims.set(el, el.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 160 }));
      return;
    }
    const rest = base.get(el) ?? 1;
    animate(el, currentScale(el), rest, { duration: release.duration, easing: release.easing });
  };

  const track = (el: HTMLElement, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${x - r.left}px`);
    el.style.setProperty('--my', `${y - r.top}px`);
  };

  /** Lift the current press. `immediate` skips the minimum press time (scroll or cancel). */
  const lift = (immediate: boolean) => {
    const el = pressed;
    if (!el) return;
    pressed = null;
    const wait = immediate ? 0 : Math.max(0, MIN_PRESS_MS - (performance.now() - pressedAt));
    const done = () => {
      if (pressed === el) return; // pressed again meanwhile
      el.removeAttribute('data-pressed');
      springBack(el);
    };
    if (wait) setTimeout(done, wait); else done();
  };

  const down = (el: HTMLElement) => {
    if (pressed && pressed !== el) lift(true);
    pressed = el;
    pressedAt = performance.now();
    el.setAttribute('data-pressed', '');
    pressIn(el);
  };

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = (e.target as Element | null)?.closest<HTMLElement>(PRESSABLE);
    if (!el || !canPress(el)) return;
    startX = e.clientX;
    startY = e.clientY;
    track(el, e.clientX, e.clientY);
    down(el);
  }, { passive: true, capture: true });

  document.addEventListener('pointermove', (e) => {
    if (!pressed) return;
    track(pressed, e.clientX, e.clientY);
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > SLOP_PX) lift(true); // it's a scroll or drag
  }, { passive: true, capture: true });

  document.addEventListener('pointerup', () => lift(false), { passive: true, capture: true });
  document.addEventListener('pointercancel', () => lift(true), { passive: true, capture: true });

  // Keyboard and switch-access users get the same press: Enter/Space down and up.
  document.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
    const el = (e.target as Element | null)?.closest<HTMLElement>(PRESSABLE);
    if (el && canPress(el) && el === document.activeElement) down(el);
  }, { passive: true, capture: true });
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Enter' || e.key === ' ') lift(false);
  }, { passive: true, capture: true });

  // Haptic tick on activation (click), not on touch-down, so a scroll that starts on a button is silent.
  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>(HAPTIC);
    if (!el || el.matches(':disabled, [aria-disabled="true"]') || el.closest('[data-haptic="none"]')) return;
    haptic.light();
  }, { passive: true, capture: true });

  const onVisibility = () => {
    if (document.hidden) document.documentElement.setAttribute('data-hidden', '');
    else document.documentElement.removeAttribute('data-hidden');
  };
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();
}
