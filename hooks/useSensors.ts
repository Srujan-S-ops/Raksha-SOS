"use client";
import { useEffect } from 'react';
import { createGravityFilter, createShakeDetector } from '@/lib/shake';
import { useAppStore } from '@/lib/Store';

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const VOICE_LANGS: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN', te: 'te-IN', mr: 'mr-IN', ta: 'ta-IN', kn: 'kn-IN' };

/**
 * Hands-free triggers. Shake and voice never send an SOS directly: they open the
 * 10-second "Are you okay?" countdown so accidental triggers can be cancelled.
 * Everything pauses while signed out, during an alert, or in disguise mode.
 */
export const useSensors = () => {
  const { userId, triggerSOS, activeAlert, setShakeAlertActive, settings, disguiseActive, language } = useAppStore();
  const enabled = !!userId && !activeAlert && !disguiseActive;

  // 1. Shake detection: several hard back-and-forth movements, not a single jolt (lib/shake.ts).
  useEffect(() => {
    if (!enabled || !settings.shakeToAlert) return;
    const detect = createShakeDetector();
    const removeGravity = createGravityFilter();
    // Ignore the first moments after turning on (picking the phone up, opening the app).
    const readyAt = performance.now() + 1500;
    const handleMotion = (e: DeviceMotionEvent) => {
      let x: number, y: number, z: number;
      const a = e.acceleration;
      if (a && a.x !== null && a.y !== null && a.z !== null) {
        [x, y, z] = [a.x, a.y, a.z];
      } else {
        // Some phones only report readings that include gravity: take it out first.
        const g = e.accelerationIncludingGravity;
        if (!g || g.x === null || g.y === null || g.z === null) return;
        [x, y, z] = removeGravity(g.x, g.y, g.z);
      }
      if (e.timeStamp < readyAt) return;
      if (detect(e.timeStamp, x, y, z)) setShakeAlertActive(true);
    };
    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [enabled, settings.shakeToAlert, setShakeAlertActive]);

  // 2. Voice detection (opt-in)
  useEffect(() => {
    if (!enabled || !settings.voiceDetection) return;
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    let stopped = false;
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = VOICE_LANGS[language] || 'en-IN';
    recognition.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; ++i) {
        const transcript = e.results[i][0].transcript.toLowerCase();
        if (/\b(help|save me|bachao)\b/.test(transcript) || transcript.includes('बचाओ')) {
          setShakeAlertActive(true);
          break;
        }
      }
    };
    recognition.onend = () => { if (!stopped) { try { recognition.start(); } catch { /* already started */ } } };
    try { recognition.start(); } catch { /* permission denied */ }
    return () => {
      stopped = true;
      recognition.stop();
    };
  }, [enabled, settings.voiceDetection, language, setShakeAlertActive]);

  // 3. Volume-up pressed 5 times within 3 seconds -> immediate SOS (where the device reports the key)
  useEffect(() => {
    if (!enabled) return;
    let presses: number[] = [];
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'AudioVolumeUp' && e.key !== 'VolumeUp') return;
      const now = e.timeStamp;
      presses = [...presses.filter(t => now - t <= 3000), now];
      if (presses.length >= 5) {
        presses = [];
        triggerSOS('red');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, triggerSOS]);
};
