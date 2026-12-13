"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useEffect, useState } from 'react';
import { Vibrate } from 'lucide-react';
import { Button } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { SHAKE_DEFAULTS, createGravityFilter, createShakeDetector, motionOf, setShakeTesting } from '@/lib/shake';

/**
 * Lets someone try Shake to alert safely: shows how hard they're shaking against the force needed,
 * counts the swings, and says when a shake is recognised. Nothing is sent, and the real countdown
 * is paused while it's open.
 */
export default function ShakeTest({ onDone }: { onDone: () => void }) {
  const [swings, setSwings] = useState(0);
  const [strongest, setStrongest] = useState(0);
  const [now, setNow] = useState(0);
  const [recognised, setRecognised] = useState(false);
  const [noSensor, setNoSensor] = useState(false);

  useEffect(() => {
    setShakeTesting(true);
    const removeGravity = createGravityFilter();
    const detect = createShakeDetector({ cooldownMs: 1500, onPeak: n => setSwings(n) });
    let seen = false;
    const quiet = setTimeout(() => { if (!seen) setNoSensor(true); }, 3000);
    let decay = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const m = motionOf(e, removeGravity);
      if (!m) return;
      seen = true;
      const force = Math.max(...m.map(Math.abs));
      setNow(prev => Math.max(force, prev * 0.9));
      setStrongest(prev => Math.max(prev, force));
      if (detect(e.timeStamp, ...m)) { setRecognised(true); setSwings(SHAKE_DEFAULTS.peaks); haptic.success(); }
    };
    // The bar falls back when the phone is still.
    decay = window.setInterval(() => setNow(prev => (prev < 0.5 ? 0 : prev * 0.8)), 100);
    window.addEventListener('devicemotion', onMotion);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      clearTimeout(quiet);
      clearInterval(decay);
      setShakeTesting(false);
    };
  }, []);

  const need = SHAKE_DEFAULTS.threshold;
  // The bar's full width is 1.25x the force needed, so the line a swing must pass sits at 80%.
  const pct = Math.min(100, (now / (need * 1.25)) * 100);

  return (
    <section aria-label={t('Shake test')} className="px-4 py-4 space-y-3">
      <p className="text-[15px] font-medium">
        {recognised ? t('Shake recognised') : t('Shake your phone hard, back and forth')}
      </p>
      <p className="text-sm text-secondary leading-relaxed">
        {recognised
          ? t('In real use this starts the 10-second countdown to SOS. Nothing was sent.')
          : t('Each swing must pass the line. {count} swings within {seconds} seconds count as a shake. Nothing is sent while testing.', { count: SHAKE_DEFAULTS.peaks, seconds: SHAKE_DEFAULTS.windowMs / 1000 })}
      </p>
      <div className="relative h-3 rounded-full bg-fill-strong overflow-hidden" aria-hidden>
        <div className={`absolute inset-y-0 left-0 rounded-full ${now >= need ? 'bg-safe' : 'bg-warn'}`} style={{ width: `${pct}%` }} />
        {/* the line a swing has to pass, at 80% of the bar */}
        <div className="absolute inset-y-0 w-0.5 bg-fg/60" style={{ left: '80%' }} />
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-1.5 text-secondary"><Vibrate className="w-4 h-4" /> {tRich('Swings: <b>{done} of {total}</b>', { b: c => <b className="text-fg tabular-nums">{c}</b> }, { done: Math.min(swings, SHAKE_DEFAULTS.peaks), total: SHAKE_DEFAULTS.peaks })}</span>
        <span className="text-tertiary tabular-nums">{t('Strongest: {value} m/s² (needs {need})', { value: Math.round(strongest), need })}</span>
      </div>
      {noSensor && !strongest && (
        <p className="text-sm text-warn">{t('No movement readings from this phone yet. If this stays, shake to alert can\'t work on this device.')}</p>
      )}
      <Button variant="secondary" onClick={onDone}>{t('Done')}</Button>
    </section>
  );
}
