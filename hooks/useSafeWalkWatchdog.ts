"use client";
import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/Store';
import { loadWalk, saveWalk, disarmWalk } from '@/lib/safeWalk';
import { walkAlertId, walkMessageId } from '@/lib/nativeEmergency';
import { safeWalkPhase } from '@/lib/sosLogic';

/**
 * Runs on every screen (mounted in GlobalAlerts), not just the Safe walk screen: when time is up it
 * brings up the "Are you safe?" prompt, and when the grace period passes it sends the SOS.
 * With the app closed, the native alarm (Android) and the server-side check (functions/safeWalk.js)
 * cover the same walk with the same alert ID, so contacts get one alert whichever fires first.
 * A check-in missed more than 12 hours ago is reported as missed, not as a live SOS.
 */
export function useSafeWalkWatchdog() {
  const { userId, userName, activeAlert, triggerSOS, sendAppMessage } = useAppStore();
  const router = useRouter();
  const pathname = usePathname();
  const prompted = useRef<number | null>(null);
  const live = useRef({ userName, activeAlert, triggerSOS, sendAppMessage, pathname, router });
  useEffect(() => { live.current = { userName, activeAlert, triggerSOS, sendAppMessage, pathname, router }; });

  useEffect(() => {
    if (!userId) return;
    const check = () => {
      const walk = loadWalk(userId);
      if (!walk) return;
      const { userName: name0, activeAlert: alert, triggerSOS: sos, sendAppMessage: send, pathname: path, router: r } = live.current;
      const name = name0 || 'Your contact';
      const to = walk.destination ? ` to ${walk.destination}` : '';
      switch (safeWalkPhase(walk.deadline, Date.now())) {
        case 'walking':
          return;
        case 'grace':
          if (prompted.current !== walk.deadline) {
            prompted.current = walk.deadline;
            navigator.vibrate?.([400, 200, 400, 200, 400]);
            if (path !== '/walk') r.push('/walk');
          }
          return;
        case 'fire':
          saveWalk(userId, null);
          disarmWalk(userId);
          if (!alert) {
            send(`${name} did not check in after their safe walk${to}.`, 'alert', 'red', undefined, undefined, undefined, walkMessageId(walk.deadline));
            sos('red', { alertId: walkAlertId(userId, walk.deadline) });
          }
          return;
        case 'stale':
          saveWalk(userId, null);
          disarmWalk(userId);
          send(`${name}'s safe walk${to} was due at ${new Date(walk.deadline).toLocaleString()} and they never checked in (Raksha was closed). Check on them.`, 'alert', 'orange', undefined, undefined, undefined, walkMessageId(walk.deadline));
          return;
      }
    };
    check();
    const id = setInterval(check, 1000);
    // Timers stop while the app is in the background; check as soon as it is visible again.
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check); };
  }, [userId]);
}
