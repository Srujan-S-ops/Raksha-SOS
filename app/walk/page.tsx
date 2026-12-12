"use client";
import React, { useEffect, useState } from 'react';
import { Footprints, Plus, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { Screen, PageHeader, Content, Card, Button } from '@/components/ui';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';
import { loadWalk, saveWalk, armWalk, disarmWalk, quickFix, type Walk } from '@/lib/safeWalk';
import { nativeAvailable, openExactAlarmSettings } from '@/lib/nativeEmergency';
import { SAFE_WALK_GRACE_MS } from '@/lib/sosLogic';

const PRESETS = [10, 15, 20, 30, 45, 60];

const fmt = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export default function SafeWalkPage() {
  const { triggerSOS, sendAppMessage, userName, userId, contacts, enterDuress } = useAppStore();
  const [confirmingSafe, setConfirmingSafe] = useState(false);
  const [minutes, setMinutes] = useState(15);
  const [destination, setDestination] = useState('');
  const [walk, setWalk] = useState<Walk | null>(null);
  const [now, setNow] = useState(0);
  /** Android: false when "Alarms & reminders" is off, so the timer may ring a few minutes late with the app closed. */
  const [exactAlarms, setExactAlarms] = useState(true);
  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const name = userName || 'Your contact';

  // Restore a walk that was running before the app was closed.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from device storage
    if (userId) setWalk(loadWalk(userId));
  }, [userId]);

  // Tick while a walk is running. The SOS itself is sent by useSafeWalkWatchdog (on every screen);
  // when it fires it clears the stored walk, and this screen follows.
  useEffect(() => {
    if (!walk) return;
    const tick = () => {
      setNow(Date.now());
      if (!loadWalk(userId)) setWalk(null);
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [walk, userId]);

  const remaining = walk ? walk.deadline - now : 0;
  const inGrace = !!walk && now > 0 && remaining <= 0;
  const graceLeft = inGrace ? Math.max(0, SAFE_WALK_GRACE_MS + remaining) : 0;

  const acceptedIds = contacts.filter(c => c.status === 'accepted').map(c => c.id);

  /** Arms the native alarm and the server-side check; adds the current location once there is a fix. */
  const arm = (w: Walk) => {
    armWalk(userId, w, name, acceptedIds).then(r => setExactAlarms(!nativeAvailable() || r.exact));
    quickFix().then(fix => {
      if (fix && loadWalk(userId)?.deadline === w.deadline) armWalk(userId, w, name, acceptedIds, fix);
    });
  };

  const start = () => {
    const w: Walk = { deadline: Date.now() + minutes * 60_000, destination: destination.trim().slice(0, 60) };
    saveWalk(userId, w);
    setWalk(w);
    arm(w);
    sendAppMessage(`${name} started a safe walk${w.destination ? ` to ${w.destination}` : ''}. Expected to arrive in ${minutes} min.`, 'system');
  };

  const extend = () => {
    if (!walk) return;
    const w = { ...walk, deadline: Math.max(walk.deadline, Date.now()) + 5 * 60_000 };
    saveWalk(userId, w);
    setWalk(w);
    arm(w);
  };

  const arrived = () => {
    saveWalk(userId, null);
    disarmWalk(userId);
    setWalk(null);
    sendAppMessage(`${name} arrived safely${walk?.destination ? ` at ${walk.destination}` : ''}.`, 'system');
  };

  // Duress PIN: looks like a normal finish, but a hidden SOS starts.
  const arrivedUnderDuress = () => {
    saveWalk(userId, null);
    disarmWalk(userId);
    setWalk(null);
    enterDuress('walk');
  };

  return (
    <Screen>
      <PageHeader title="Safe walk" back />
      <Content className="pt-4">
        {!walk ? (
          <>
            <div className="text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-safe/15 flex items-center justify-center mb-4">
                <Footprints className="w-8 h-8 text-safe" />
              </div>
              <p className="text-secondary max-w-sm mx-auto">
                Set how long your trip should take. If you don&apos;t check in, your trusted contacts get an SOS with your location.
              </p>
            </div>

            <Card className="p-4 space-y-4">
              <div>
                <label htmlFor="dest" className="text-sm text-secondary">Where are you going? (optional)</label>
                <input id="dest" value={destination} onChange={e => setDestination(e.target.value)} maxLength={60}
                       placeholder="e.g. Home, Office"
                       className="mt-1 w-full field rounded-xl px-4 py-3 text-[16px]" />
              </div>
              <div>
                <p className="text-sm text-secondary mb-2">Expected time</p>
                <div className="grid grid-cols-3 gap-2">
                  {PRESETS.map(m => (
                    <button key={m} onClick={() => setMinutes(m)}
                            className={`py-2.5 rounded-xl text-sm font-semibold transition ${minutes === m ? 'bg-ink text-on-ink' : 'chip'}`}>
                      {m} min
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            {accepted === 0 && (
              <p className="text-sm text-warn bg-warn/12 rounded-xl p-3">
                No trusted contact has accepted yet, so nobody would be alerted.
              </p>
            )}
            <Button variant="safe" onClick={start} disabled={!userId}>Start {minutes}-minute walk</Button>
            <p className="text-[13px] text-tertiary text-center leading-snug">
              {nativeAvailable()
                ? 'The timer keeps running with Raksha closed. If your phone is off or offline when time is up, Raksha\u2019s server alerts your contacts a few minutes later.'
                : 'Keep this page open. If your phone is offline or the page is closed when time is up, Raksha\u2019s server alerts your contacts a few minutes later.'}
            </p>
          </>
        ) : inGrace ? (
          <div className="text-center pt-6">
            <ShieldAlert className="w-14 h-14 text-warn mx-auto mb-4" />
            <h2 className="text-[30px] font-bold tracking-[-0.025em]">Are you safe?</h2>
            <p className="text-secondary mt-2">Your time is up. SOS will be sent in</p>
            <p className="text-5xl font-bold tabular-nums text-warn my-6">{Math.ceil(graceLeft / 1000)}s</p>
            <div className="space-y-3">
              <Button variant="safe" onClick={() => setConfirmingSafe(true)}><CheckCircle2 className="w-5 h-5" /> I&apos;m safe</Button>
              <Button variant="secondary" onClick={extend}><Plus className="w-5 h-5" /> I need 5 more minutes</Button>
            </div>
          </div>
        ) : (
          <div className="text-center pt-6">
            <p className="text-secondary">{walk.destination ? `Walking to ${walk.destination}` : 'Safe walk in progress'}</p>
            <p className={`text-6xl font-bold tabular-nums my-6 ${remaining < 120_000 ? 'text-warn' : 'text-safe'}`}>{fmt(remaining)}</p>
            {!exactAlarms && (
              <button onClick={() => openExactAlarmSettings()} className="text-[13px] text-warn bg-warn/12 rounded-xl p-3 mb-4 w-full text-left">
                Android may ring this timer a few minutes late while Raksha is closed. Tap to allow &quot;Alarms &amp; reminders&quot; for Raksha.
              </button>
            )}
            <p className="text-sm text-tertiary mb-8">
              {accepted > 0 ? `${accepted} contact${accepted > 1 ? 's' : ''} will be alerted if you don't check in.` : 'No contacts will be alerted.'}
            </p>
            <div className="space-y-3">
              <Button variant="safe" onClick={() => setConfirmingSafe(true)}><CheckCircle2 className="w-5 h-5" /> I&apos;ve arrived safely</Button>
              <Button variant="secondary" onClick={extend}><Plus className="w-5 h-5" /> Add 5 minutes</Button>
              <Button variant="danger" onClick={() => triggerSOS('red')}><ShieldAlert className="w-5 h-5" /> Send SOS now</Button>
            </div>
          </div>
        )}
      </Content>
      <ConfirmSafeDialog
        open={confirmingSafe}
        title="End safe walk?"
        description="Your contacts will be told you arrived safely."
        onSafe={() => { setConfirmingSafe(false); arrived(); }}
        onDuress={() => { setConfirmingSafe(false); arrivedUnderDuress(); }}
        onCancel={() => setConfirmingSafe(false)}
      />
    </Screen>
  );
}
