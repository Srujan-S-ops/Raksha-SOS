"use client";
import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { translations, AppLanguage } from '@/lib/i18n';
import { ShieldAlert } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';

const COUNTDOWN_S = 10;

/** "Are you okay?" prompt after a shake or voice trigger. Sends SOS if not cancelled in time. */
export default function ShakeAlertOverlay() {
  const { shakeAlertActive } = useAppStore();
  const { mounted, closing } = usePresence(shakeAlertActive);
  // Remount per activation so the countdown always starts fresh.
  return mounted ? <Countdown closing={closing} /> : null;
}

function Countdown({ closing }: { closing: boolean }) {
  const { setShakeAlertActive, triggerSOS, language } = useAppStore();
  const [timeLeft, setTimeLeft] = useState(COUNTDOWN_S);
  const t = translations[(translations[language as AppLanguage] ? language : 'en') as AppLanguage];

  useEffect(() => {
    // Once dismissed, the countdown must stop at once, even while the exit animation plays.
    if (closing) return;
    navigator.vibrate?.([300, 200, 300]);
    const deadline = performance.now() + COUNTDOWN_S * 1000;
    const id = setInterval(() => {
      const left = Math.ceil((deadline - performance.now()) / 1000);
      if (left <= 0) {
        clearInterval(id);
        setShakeAlertActive(false);
        triggerSOS('red');
      } else {
        setTimeLeft(left);
      }
    }, 250);
    return () => clearInterval(id);
  }, [closing, setShakeAlertActive, triggerSOS]);

  return (
    <div role="alertdialog" aria-labelledby="okay-title" className={`fixed inset-0 z-[900] bg-[#04060d]/85 backdrop-blur-2xl flex flex-col items-center justify-center p-6 ${closing ? 'anim-scrim-out pointer-events-none' : 'anim-scrim-in'}`}>
      <div className={`w-full flex flex-col items-center ${closing ? 'anim-pop-out' : 'anim-pop-in'}`}>
      <div className="w-24 h-24 rounded-full bg-orange-500/15 flex items-center justify-center mb-6">
        <ShieldAlert className="w-12 h-12 text-orange-400" />
      </div>
      <h2 id="okay-title" className="text-3xl font-bold text-center">{t.areYouOkay}</h2>
      <p className="text-slate-400 text-center mt-2 mb-10 max-w-xs">
        {t.autoSosIn} <span className="text-orange-400 font-bold text-xl tabular-nums">{timeLeft}</span> {t.seconds}
      </p>
      <div className="w-full max-w-sm space-y-3">
        <button
          onClick={() => setShakeAlertActive(false)}
          className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-lg"
        >
          {t.iAmOkay}
        </button>
        <button
          onClick={() => { setShakeAlertActive(false); triggerSOS('red'); }}
          className="w-full py-4 rounded-xl bg-rose-600/15 border border-rose-500/40 text-rose-300 font-semibold"
        >
          Send SOS now
        </button>
      </div>
      </div>
    </div>
  );
}
