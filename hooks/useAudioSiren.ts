"use client";
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loud two-tone siren for an incoming SOS (Web Audio, no files).
 * playSiren / stopSiren are stable (same function every render) and read state from refs, so a
 * re-render (e.g. each live-location update) never stops and restarts the siren, and unmounting
 * always silences it.
 */
export const useAudioSiren = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const playingRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const playSiren = useCallback(() => {
    if (playingRef.current) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      // Browsers may start audio suspended until the user interacts; resume if allowed.
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.value = 0.5;
      osc.start();
      oscRef.current = osc;
      gainRef.current = gain;

      // High 900 Hz / low 700 Hz, switching every 500 ms.
      let isHigh = true;
      intervalRef.current = setInterval(() => {
        oscRef.current?.frequency.setTargetAtTime(isHigh ? 900 : 700, ctx.currentTime, 0.05);
        isHigh = !isHigh;
      }, 500);
      playingRef.current = true;
      setIsPlaying(true);
    } catch (err) {
      console.warn('Siren unavailable', err);
    }
  }, []);

  const stopSiren = useCallback(() => {
    if (!playingRef.current) return;
    playingRef.current = false;
    setIsPlaying(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    try { oscRef.current?.stop(); } catch { /* already stopped */ }
    oscRef.current = null;
    gainRef.current?.disconnect();
    gainRef.current = null;
  }, []);

  // Always silence on unmount (e.g. sign-out while an alert is ringing).
  useEffect(() => stopSiren, [stopSiren]);

  return { playSiren, stopSiren, isPlaying };
};
