"use client";
import React, { useState } from 'react';
import { KeyRound, ShieldAlert, Lock } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { appLockEnabled, attemptPin, hashPin, isValidPin, setAppLockEnabled, storePins } from '@/lib/pin';
import { PageHeader, Card, SectionTitle, Button } from '@/components/ui';

const pinInput = 'w-full field rounded-xl px-4 py-3 text-center text-xl tracking-[0.4em]';

export default function PinSettingsPage() {
  const { userId, pinConfigured, refreshPinState } = useAppStore();
  const [lockOn, setLockOn] = useState(() => (userId ? appLockEnabled(userId) : true));
  const [current, setCurrent] = useState('');
  const [safe, setSafe] = useState('');
  const [safe2, setSafe2] = useState('');
  const [duress, setDuress] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

  const requireCurrent = async () => {
    if (!pinConfigured) return true;
    // Same lockout as everywhere else, so the PIN can't be guessed here. The duress PIN is not accepted for changes.
    const attempt = await attemptPin(userId, current);
    if (attempt.result !== 'safe') {
      setCurrent('');
      setMsg({ ok: false, text: attempt.result === 'locked'
        ? `Too many wrong PINs. Try again in ${Math.ceil(attempt.waitMs / 1000)} seconds.`
        : 'Your current Safety PIN is incorrect.' });
      return false;
    }
    return true;
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!userId) return setMsg({ ok: false, text: 'Still signing you in. Try again in a moment.' });
    if (!isValidPin(safe)) return setMsg({ ok: false, text: 'Safety PIN must be 4 to 6 digits.' });
    if (safe !== safe2) return setMsg({ ok: false, text: 'The two Safety PINs do not match.' });
    if (duress && !isValidPin(duress)) return setMsg({ ok: false, text: 'Duress PIN must be 4 to 6 digits.' });
    if (duress && duress === safe) return setMsg({ ok: false, text: 'Duress PIN must be different from your Safety PIN.' });
    setBusy(true);
    if (!(await requireCurrent())) return setBusy(false);
    await storePins(userId, { safe: await hashPin(userId, safe), ...(duress ? { duress: await hashPin(userId, duress) } : {}) });
    setLockOn(appLockEnabled(userId));
    refreshPinState();
    setBusy(false);
    setCurrent(''); setSafe(''); setSafe2(''); setDuress('');
    setMsg({ ok: true, text: duress ? 'Safety PIN and duress PIN saved.' : 'Safety PIN saved.' });
  };

  const removePins = async () => {
    setMsg(null);
    if (!userId) return setMsg({ ok: false, text: 'Still signing you in. Try again in a moment.' });
    setBusy(true);
    if (!(await requireCurrent())) return setBusy(false);
    await storePins(userId, null);
    refreshPinState();
    setBusy(false);
    setCurrent('');
    setMsg({ ok: true, text: 'PINs removed. Anyone with your phone can now end an alert.' });
  };

  return (
    <div className="min-h-screen pb-32">
      <PageHeader title="Safety PIN" back />
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-6">
        <Card className="p-4 space-y-3 text-sm text-secondary leading-relaxed">
          <p className="flex gap-3"><KeyRound className="w-5 h-5 text-safe shrink-0" />
            <span><b className="text-fg">Safety PIN</b> is needed to open Raksha and to end an alert or a safe walk, so nobody can stop it or read your alerts by grabbing your phone. SOS and calling 112 always work from the lock screen.</span></p>
          <p className="flex gap-3"><ShieldAlert className="w-5 h-5 text-sos shrink-0" />
            <span><b className="text-fg">Duress PIN</b> (optional): if someone forces you to stop, enter this instead. The screen shows the alert ended, but it secretly keeps running and your contacts are told you may be under pressure.</span></p>
          <p className="text-tertiary text-xs">PINs are stored only on this phone, scrambled. If you reinstall the app, set them again.</p>
        </Card>

        <form onSubmit={save} className="space-y-6">
          {pinConfigured && (
            <section>
              <SectionTitle>Current Safety PIN</SectionTitle>
              <input type="password" inputMode="numeric" autoComplete="off" value={current} onChange={e => setCurrent(digits(e.target.value))} className={pinInput} aria-label="Current Safety PIN" />
            </section>
          )}
          <section>
            <SectionTitle>{pinConfigured ? 'New Safety PIN' : 'Safety PIN'}</SectionTitle>
            <div className="space-y-3">
              <input type="password" inputMode="numeric" autoComplete="off" placeholder="4–6 digits" value={safe} onChange={e => setSafe(digits(e.target.value))} className={pinInput} aria-label="Safety PIN" />
              <input type="password" inputMode="numeric" autoComplete="off" placeholder="Repeat" value={safe2} onChange={e => setSafe2(digits(e.target.value))} className={pinInput} aria-label="Repeat Safety PIN" />
            </div>
          </section>
          <section>
            <SectionTitle>Duress PIN (optional)</SectionTitle>
            <input type="password" inputMode="numeric" autoComplete="off" placeholder="Different 4–6 digits" value={duress} onChange={e => setDuress(digits(e.target.value))} className={pinInput} aria-label="Duress PIN" />
          </section>

          {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-safe' : 'text-sos'}`}>{msg.text}</p>}
          <Button type="submit" variant="safe" disabled={busy || !userId}>{pinConfigured ? 'Update PINs' : 'Save PIN'}</Button>
        </form>

        {pinConfigured && (
          <Card className="p-4">
            <label htmlFor="app-lock" className="flex items-center gap-3 cursor-pointer">
              <Lock className="w-5 h-5 text-safe shrink-0" />
              <span className="flex-1">
                <span className="block font-medium">Ask for PIN when opening Raksha</span>
                <span className="block text-[13px] text-secondary">Also after Raksha has been in the background for 30 seconds.</span>
              </span>
              <input id="app-lock" type="checkbox" className="w-5 h-5" checked={lockOn}
                     onChange={async e => { const on = e.target.checked; setLockOn(on); await setAppLockEnabled(userId, on); }} />
            </label>
          </Card>
        )}

        {pinConfigured && (
          <Button variant="danger" onClick={removePins} disabled={busy}>Remove PINs</Button>
        )}
      </div>
    </div>
  );
}
