/**
 * App-wide "feel": the small things that make every control respond like a physical one,
 * installed once instead of wired into each of the app's buttons.
 *
 *  - Specular light: while a control is pressed, its --mx/--my follow the finger so glass
 *    surfaces (glass-interactive) show a highlight under it.
 *  - data-pressed: mirrors :active for touch devices that don't keep :active during a press.
 *  - Haptics: a light tick when a button, tab, switch or radio is pressed. Controls with their
 *    own feedback (the SOS hold, the tab bar) opt out with data-haptic="none".
 *  - Background: html[data-hidden] while the app isn't visible, which pauses decorative loops.
 *
 * Everything here is passive and never cancels or delays the event it observes.
 */
import { haptic } from '@/lib/haptics';

const PRESSABLE = 'button, [role="button"], [role="tab"], [role="radio"], [role="switch"], a[href], label[data-pressable]';
const HAPTIC = 'button, [role="button"], [role="tab"], [role="radio"], [role="switch"], label[data-pressable]';

let installed = false;

export function installFeel() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  let pressed: HTMLElement | null = null;

  const track = (el: HTMLElement, e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  const release = () => {
    if (pressed) pressed.removeAttribute('data-pressed');
    pressed = null;
  };

  document.addEventListener('pointerdown', (e) => {
    const target = e.target as Element | null;
    const el = target?.closest<HTMLElement>(PRESSABLE);
    if (!el || el.matches(':disabled, [aria-disabled="true"]')) return;
    release();
    pressed = el;
    el.setAttribute('data-pressed', '');
    track(el, e);
    if (el.matches(HAPTIC) && !el.closest('[data-haptic="none"]')) haptic.light();
  }, { passive: true, capture: true });

  document.addEventListener('pointermove', (e) => { if (pressed) track(pressed, e); }, { passive: true });
  document.addEventListener('pointerup', release, { passive: true, capture: true });
  document.addEventListener('pointercancel', release, { passive: true, capture: true });

  const onVisibility = () => {
    if (document.hidden) document.documentElement.setAttribute('data-hidden', '');
    else document.documentElement.removeAttribute('data-hidden');
  };
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();
}
