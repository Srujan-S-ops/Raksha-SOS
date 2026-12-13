/**
 * Haptic feedback, native on Android (Capacitor Haptics), Vibration API in a browser.
 *
 * Three rules: fire on the same frame as the visual change, use the lightest feedback that
 * works, and keep it for moments that matter. Haptics never block: every call is
 * fire-and-forget, so a missing motor or plugin can't delay the action it accompanies.
 *
 * People can turn interface haptics off (Settings → Alerts). Emergency feedback (SOS sent,
 * alert cancelled) still plays, because it confirms an action that may be done without looking.
 * Silent SOS never calls these.
 */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const PREF_KEY = 'raksha-haptics';
const native = () => Capacitor.isNativePlatform();

export function hapticsEnabled(): boolean {
  try { return localStorage.getItem(PREF_KEY) !== 'off'; } catch { return true; }
}
export function setHapticsEnabled(on: boolean) {
  try { localStorage.setItem(PREF_KEY, on ? 'on' : 'off'); } catch { /* storage blocked: keep default */ }
}

const vibrate = (pattern: number | number[]) => {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
};
const run = (fn: () => Promise<void>, fallback: number | number[]) => {
  if (native()) fn().catch(() => {});
  else vibrate(fallback);
};

export const haptic = {
  /** The lightest tick: tab changes, segmented controls, toggles, selection. */
  selection() {
    if (!hapticsEnabled()) return;
    run(() => Haptics.selectionChanged(), 6);
  },
  /** A button press. */
  light() {
    if (!hapticsEnabled()) return;
    run(() => Haptics.impact({ style: ImpactStyle.Light }), 8);
  },
  /** A firmer, deliberate action: starting a hold, confirming. */
  medium() {
    if (!hapticsEnabled()) return;
    run(() => Haptics.impact({ style: ImpactStyle.Medium }), 15);
  },
  /** Something completed. */
  success() {
    if (!hapticsEnabled()) return;
    run(() => Haptics.notification({ type: NotificationType.Success }), [10, 40, 18]);
  },
  /** Needs attention. */
  warning() {
    if (!hapticsEnabled()) return;
    run(() => Haptics.notification({ type: NotificationType.Warning }), [20, 60, 20]);
  },
  /** Failed. */
  error() {
    if (!hapticsEnabled()) return;
    run(() => Haptics.notification({ type: NotificationType.Error }), [30, 50, 30, 50, 30]);
  },
  /** SOS hold reached halfway: "it's working, keep holding". Always on. */
  sosHalfway() {
    run(() => Haptics.impact({ style: ImpactStyle.Medium }), 15);
  },
  /** SOS fired. Unmistakable even in a pocket. Always on. */
  sosSent() {
    run(async () => {
      await Haptics.impact({ style: ImpactStyle.Heavy });
      await new Promise(r => setTimeout(r, 90));
      await Haptics.impact({ style: ImpactStyle.Heavy });
    }, [120, 60, 120]);
  },
  /** "Are you okay?" after a shake: two long pulses that get attention. Always on. */
  alarm() {
    run(async () => {
      await Haptics.vibrate({ duration: 300 });
      await new Promise(r => setTimeout(r, 500));
      await Haptics.vibrate({ duration: 300 });
    }, [300, 200, 300]);
  },
  /** An alert was stopped. Always on. */
  sosStopped() {
    run(() => Haptics.notification({ type: NotificationType.Success }), [10, 40, 18]);
  },
};
