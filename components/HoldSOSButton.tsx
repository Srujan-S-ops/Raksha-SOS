"use client";
import { t } from '@/lib/i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptic } from '@/lib/haptics';
import { spring } from '@/lib/motion';

const HOLD_MS = 2000;
const DRAIN_MS = 250; // time for a full ring to drain back on early release
const SIZE = 236;
const STROKE = 7;
const R = (SIZE - STROKE) / 2 - 3;
const CIRC = 2 * Math.PI * R;

/**
 * The SOS button: Raksha's signature control.
 *
 * Behaviour (unchanged): it fires only after being held for HOLD_MS. A ring fills while held;
 * releasing early drains it back from wherever it is, so it's obvious nothing was sent, and
 * grabbing it again mid-drain continues from the ring's current value. Nothing is delayed for
 * the sake of animation: onTrigger runs on the frame the hold completes.
 *
 * Look: a red glass orb sitting in a clear glass well. At rest it breathes very slowly (one cycle
 * every 4 s, low amplitude, paused in the background and off with reduced motion). While held,
 * the orb compresses and flattens slightly under the finger (glass deformation), its glow
 * strengthens with progress, and the ring fills with a bright leading edge.
 */
export default function HoldSOSButton({ onTrigger, label, hint }: { onTrigger: () => void; label: string; hint: string }) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const start = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const shown = useRef(0); // ring value currently on screen, so motion always continues from it
  const buzzedHalf = useRef(false);

  const show = useCallback((p: number) => { shown.current = p; setProgress(p); }, []);
  const stopFrame = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  /** Released early: drain the ring back from where it is, so it's clear nothing was sent. */
  const cancel = useCallback(() => {
    if (start.current === null) return;
    start.current = null;
    setHolding(false);
    stopFrame();
    const from = shown.current;
    if (from <= 0) return;
    const duration = DRAIN_MS * from;
    const t0 = performance.now();
    const drain = (t: number) => {
      const k = Math.min(1, (t - t0) / duration);
      show(from * (1 - (1 - Math.pow(1 - k, 3)))); // ease-out
      frame.current = k < 1 ? requestAnimationFrame(drain) : null;
    };
    frame.current = requestAnimationFrame(drain);
  }, [show, stopFrame]);

  const onTriggerRef = useRef(onTrigger);
  useEffect(() => { onTriggerRef.current = onTrigger; }, [onTrigger]);

  const begin = useCallback((now: number) => {
    if (start.current !== null) return;
    stopFrame(); // grabbed again mid-drain: continue from the ring's current value
    start.current = now - shown.current * HOLD_MS;
    buzzedHalf.current = shown.current >= 0.5;
    setHolding(true);
    haptic.medium();
    const loop = (t: number) => {
      if (start.current === null) return;
      const p = Math.min(1, Math.max(0, (t - start.current) / HOLD_MS));
      show(p);
      if (p >= 0.5 && !buzzedHalf.current) {
        buzzedHalf.current = true;
        haptic.sosHalfway(); // halfway: "it's working, keep holding"
      }
      if (p >= 1) {
        start.current = null;
        frame.current = null;
        setHolding(false);
        haptic.sosSent();
        onTriggerRef.current();
        setTimeout(() => show(0), 400);
        return;
      }
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  }, [show, stopFrame]);

  useEffect(() => stopFrame, [stopFrame]);

  // Leading edge of the ring, so the fill has a bright "head" moving round.
  const angle = progress * 2 * Math.PI - Math.PI / 2;
  const headX = SIZE / 2 + R * Math.cos(angle);
  const headY = SIZE / 2 + R * Math.sin(angle);

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: SIZE + 56, height: SIZE + 56 }}>
        {/* Ambient glow: breathes at rest, brightens with the hold. */}
        <span
          aria-hidden
          className={`absolute inset-0 rounded-full pointer-events-none ${holding || progress > 0 ? '' : 'sos-breathe ambient-loop'}`}
          style={{
            background: 'radial-gradient(closest-side, var(--sos-glow), transparent 72%)',
            opacity: 0.6 + progress * 0.4,
            transform: `scale(${1 + progress * 0.12})`,
            transition: 'opacity 200ms linear, transform 200ms linear',
          }}
        />
        <button
          type="button"
          data-haptic="none"
          data-press="none"
          aria-label={`${label}. ${hint}`}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); begin(e.timeStamp); }}
          onPointerUp={cancel}
          onPointerCancel={cancel}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); begin(e.timeStamp); } }}
          onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') cancel(); }}
          className="absolute rounded-full select-none touch-none active:scale-100"
          style={{ width: SIZE, height: SIZE, left: 28, top: 28 }}
        >
          {/* Clear glass well the orb sits in; the progress ring runs around its edge. */}
          <span className="absolute inset-0 rounded-full glass" />
          <svg className="absolute inset-0 -rotate-90 overflow-visible" width={SIZE} height={SIZE} aria-hidden>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--fill)" strokeWidth={STROKE} />
            <circle
              cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--sos)" strokeWidth={STROKE} strokeLinecap="round"
              strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)}
              style={{ opacity: progress > 0 ? 1 : 0, filter: 'drop-shadow(0 0 6px var(--sos-glow))' }}
            />
          </svg>
          {progress > 0.02 && (
            <span
              aria-hidden
              className="absolute w-3 h-3 rounded-full bg-white"
              style={{ left: headX - 6, top: headY - 6, boxShadow: '0 0 10px 3px var(--sos-glow)' }}
            />
          )}

          {/* The orb: red glass. Compresses and flattens a touch under the finger. */}
          <motion.span
            aria-hidden
            className="absolute inset-[22px] rounded-full"
            animate={holding ? { scale: 0.94 - progress * 0.03, scaleY: 0.925 - progress * 0.03 } : { scale: 1, scaleY: 1 }}
            transition={holding ? { type: 'spring', bounce: 0, duration: 0.18 } : spring.press}
            style={{
              background: 'radial-gradient(130% 100% at 50% 0%, color-mix(in srgb, var(--sos-fill) 72%, white) 0%, var(--sos-fill) 48%, var(--sos-deep) 100%)',
              boxShadow: `inset 0 2px 1px rgb(255 255 255 / 0.40), inset 0 -14px 30px rgb(0 0 0 / 0.22), inset 0 0 0 1px rgb(255 255 255 / 0.16), 0 ${22 - progress * 8}px ${48 + progress * 20}px -18px var(--sos-glow)`,
            }}
          >
            {/* Specular highlight: a soft window reflection across the top of the orb. */}
            <span className="absolute left-[20%] right-[20%] top-[5%] h-[26%] rounded-[50%] bg-[linear-gradient(180deg,rgb(255_255_255/0.30),rgb(255_255_255/0.04)_70%,transparent)]" />
            {/* Light caught at the lower rim, like light passing through glass. */}
            <span className="absolute inset-x-[26%] bottom-[4%] h-[9%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(255_255_255/0.12),transparent)]" />
          </motion.span>

          <span className="relative flex flex-col items-center justify-center h-full text-white drop-shadow-[0_1px_2px_rgb(0_0_0/0.25)]">
            <span className="text-[50px] leading-none font-extrabold tracking-[0.02em]">{label}</span>
            <span className="text-[13px] font-semibold text-white/90 mt-2.5 tracking-[0.01em]">
              {holding ? t('Keep holding…') : t('Hold for 2 seconds')}
            </span>
          </span>
        </button>
      </div>
      <p className="text-secondary text-[14px] text-center -mt-2 max-w-[19rem] leading-snug">{hint}</p>
    </div>
  );
}
