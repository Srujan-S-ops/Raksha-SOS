"use client";
import React, { useEffect, useState } from 'react';
import { Footprints, Plus, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { Screen, PageHeader, Content, Card, Button } from '@/components/ui';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';

const PRESETS = [10, 15, 20, 30, 45, 60];
const GRACE_S = 30;
const STORAGE_KEY = 'safeWalk';

type Walk = { deadline: number; destination: string };

const fmt = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export default function SafeWalkPage() {
  const { triggerSOS, activeAlert, sendAppMessage, userName, contacts, enterDuress } = useAppStore();
  const [confirmingSafe, setConfirmingSafe] = useState(false);
  const [minutes, setMinutes] = useState(15);
  const [destination, setDestination] = useState('');
  const [walk, setWalk] = useState<Walk | null>(null);
  const [now, setNow] = useState(0);
  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const name = userName || 'Your contact';

  // Restore a walk that was running before the app was closed.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Walk | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from device storage
      if (saved?.deadline) setWalk(saved);
    } catch { /* ignore */ }
  }, []);

  // Tick while a walk is running.
  useEffect(() => {
    if (!walk) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [walk]);

  const remaining = walk ? walk.deadline - now : 0;
  const inGrace = !!walk && now > 0 && remaining <= 0;
  const graceLeft = inGrace ? GRACE_S * 1000 + remaining : 0;

  // Buzz once when the check-in prompt appears, then SOS if nobody answers.
  useEffect(() => {
    if (inGrace) navigator.vibrate?.([400, 200, 400, 200, 400]);
  }, [inGrace]);

  useEffect(() => {
    if (!walk || !inGrace || graceLeft > 0) return;
    localStorage.removeItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- walk ends when the SOS fires
    setWalk(null);
    if (!activeAlert) {
      sendAppMessage(`${name} did not check in after their safe walk${walk.destination ? ` to ${walk.destination}` : ''}.`, 'alert', 'red');
      triggerSOS('red');
    }
  }, [walk, inGrace, graceLeft, activeAlert, sendAppMessage, triggerSOS, name]);

  const start = () => {
    const w: Walk = { deadline: Date.now() + minutes * 60_000, destination: destination.trim().slice(0, 60) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(w));
    setWalk(w);
    sendAppMessage(`${name} started a safe walk${w.destination ? ` to ${w.destination}` : ''}. Expected to arrive in ${minutes} min.`, 'system');
  };

  const extend = () => {
    if (!walk) return;
    const w = { ...walk, deadline: Math.max(walk.deadline, Date.now()) + 5 * 60_000 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(w));
    setWalk(w);
  };

  const arrived = () => {
    localStorage.removeItem(STORAGE_KEY);
    setWalk(null);
    sendAppMessage(`${name} arrived safely${walk?.destination ? ` at ${walk.destination}` : ''}.`, 'system');
  };

  // Duress PIN: looks like a normal finish, but a hidden SOS starts.
  const arrivedUnderDuress = () => {
    localStorage.removeItem(STORAGE_KEY);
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
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 flex items-center justify-center mb-4">
                <Footprints className="w-8 h-8 text-emerald-400" />
              </div>
              <p className="text-slate-300 max-w-sm mx-auto">
                Set how long your trip should take. If you don&apos;t check in, your trusted contacts get an SOS with your location.
              </p>
            </div>

            <Card className="p-4 space-y-4">
              <div>
                <label htmlFor="dest" className="text-sm text-slate-400">Where are you going? (optional)</label>
                <input id="dest" value={destination} onChange={e => setDestination(e.target.value)} maxLength={60}
                       placeholder="e.g. Home, Office"
                       className="mt-1 w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-emerald-500" />
              </div>
              <div>
                <p className="text-sm text-slate-400 mb-2">Expected time</p>
                <div className="grid grid-cols-3 gap-2">
                  {PRESETS.map(m => (
                    <button key={m} onClick={() => setMinutes(m)}
                            className={`py-2.5 rounded-xl text-sm font-semibold border transition ${minutes === m ? 'bg-emerald-600 border-emerald-500' : 'bg-slate-950 border-slate-800 hover:bg-slate-800'}`}>
                      {m} min
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            {accepted === 0 && (
              <p className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                No trusted contact has accepted yet, so nobody would be alerted.
              </p>
            )}
            <Button variant="safe" onClick={start}>Start {minutes}-minute walk</Button>
          </>
        ) : inGrace ? (
          <div className="text-center pt-6">
            <ShieldAlert className="w-14 h-14 text-orange-400 mx-auto mb-4" />
            <h2 className="text-3xl font-bold">Are you safe?</h2>
            <p className="text-slate-400 mt-2">Your time is up. SOS will be sent in</p>
            <p className="text-5xl font-bold tabular-nums text-orange-400 my-6">{Math.ceil(graceLeft / 1000)}s</p>
            <div className="space-y-3">
              <Button variant="safe" onClick={() => setConfirmingSafe(true)}><CheckCircle2 className="w-5 h-5" /> I&apos;m safe</Button>
              <Button variant="secondary" onClick={extend}><Plus className="w-5 h-5" /> I need 5 more minutes</Button>
            </div>
          </div>
        ) : (
          <div className="text-center pt-6">
            <p className="text-slate-400">{walk.destination ? `Walking to ${walk.destination}` : 'Safe walk in progress'}</p>
            <p className={`text-6xl font-bold tabular-nums my-6 ${remaining < 120_000 ? 'text-amber-300' : 'text-emerald-400'}`}>{fmt(remaining)}</p>
            <p className="text-sm text-slate-500 mb-8">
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
