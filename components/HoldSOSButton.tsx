"use client";
import React, { useCallback, useEffect, useRef, useState } from 'react';

const HOLD_MS = 2000;
const DRAIN_MS = 250; // time for a full ring to drain back on early release
const SIZE = 224;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

/** Big round SOS button that only fires after being held for HOLD_MS, with a filling ring. */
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
    navigator.vibrate?.(30);
    const loop = (t: number) => {
      if (start.current === null) return;
      const p = Math.min(1, Math.max(0, (t - start.current) / HOLD_MS));
      show(p);
      if (p >= 0.5 && !buzzedHalf.current) {
        buzzedHalf.current = true;
        navigator.vibrate?.(15); // halfway: "it's working, keep holding"
      }
      if (p >= 1) {
        start.current = null;
        frame.current = null;
        setHolding(false);
        navigator.vibrate?.([120, 60, 120]);
        onTriggerRef.current();
        setTimeout(() => show(0), 400);
        return;
      }
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  }, [show, stopFrame]);

  useEffect(() => stopFrame, [stopFrame]);

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        aria-label={`${label}. ${hint}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); begin(e.timeStamp); }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); begin(e.timeStamp); } }}
        onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') cancel(); }}
        className="relative rounded-full select-none touch-none active:scale-[0.98] transition-transform"
        style={{ width: SIZE, height: SIZE }}
      >
        <span className="absolute inset-3 rounded-full bg-gradient-to-b from-rose-500 to-rose-700 shadow-[0_10px_40px_-10px_rgba(225,29,72,0.7)]" />
        <span className="absolute inset-3 rounded-full ring-1 ring-inset ring-white/15" />
        <svg className="absolute inset-0 -rotate-90" width={SIZE} height={SIZE} aria-hidden>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="rgb(225 29 72 / 0.18)" strokeWidth={STROKE} />
          <circle
            cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="white" strokeWidth={STROKE} strokeLinecap="round"
            strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)}
          />
        </svg>
        <span className="relative flex flex-col items-center justify-center h-full text-white">
          <span className="text-5xl font-extrabold tracking-wider">{label}</span>
          <span className="text-sm font-medium text-white/85 mt-1">
            {holding ? 'Keep holding…' : 'Hold 2 seconds'}
          </span>
        </span>
      </button>
      <p className="text-slate-400 text-sm text-center mt-4 max-w-xs">{hint}</p>
    </div>
  );
}
