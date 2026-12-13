"use client";
import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { translations, AppLanguage } from '@/lib/i18n';
import { ShieldAlert } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';
import { Button, ProgressRing } from '@/components/ui';
import { haptic } from '@/lib/haptics';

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
    haptic.alarm();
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
    <div role="alertdialog" aria-labelledby="okay-title" className={`fixed inset-0 z-[900] flex flex-col items-center justify-center p-6 ${closing ? 'anim-scrim-out pointer-events-none' : 'anim-scrim-in'}`}
      style={{ background: 'color-mix(in srgb, var(--bg) 82%, transparent)', WebkitBackdropFilter: 'blur(28px) saturate(160%)', backdropFilter: 'blur(28px) saturate(160%)' }}>
      <div className={`w-full flex flex-col items-center ${closing ? 'anim-pop-out' : 'anim-pop-in'}`}>
        {/* The ring empties with the real countdown: what you see is exactly the time left. */}
        <ProgressRing value={timeLeft / COUNTDOWN_S} size={168} stroke={9} color="var(--warn)">
          <ShieldAlert className="w-9 h-9 text-warn" />
          <span className="t-hero text-[44px] mt-1 text-warn">{timeLeft}</span>
        </ProgressRing>
        <h2 id="okay-title" className="t-title text-center mt-7">{t.areYouOkay}</h2>
        <p className="text-secondary text-center mt-2 mb-10 max-w-xs font-medium">
          {t.autoSosIn} <span className="text-warn font-extrabold tabular-nums">{timeLeft}</span> {t.seconds}
        </p>
        <div className="w-full max-w-sm space-y-3">
          <Button variant="safe" onClick={() => setShakeAlertActive(false)} className="min-h-[58px] text-[17px]">
            {t.iAmOkay}
          </Button>
          <Button variant="danger" onClick={() => { setShakeAlertActive(false); triggerSOS('red'); }}>
            Send SOS now
          </Button>
        </div>
      </div>
    </div>
  );
}
