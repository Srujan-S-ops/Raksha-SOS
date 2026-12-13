"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldAlert, Lock, Fingerprint } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { appLockEnabled, attemptPin, deviceUnlockEnabled, hashPin, isValidPin, setAppLockEnabled, storePins } from '@/lib/pin';
import { deviceAuthStatus, disableDeviceUnlock, enableDeviceUnlock } from '@/lib/deviceAuth';
import { PageHeader, Card, SectionTitle, Button, IconTile, Switch } from '@/components/ui';
import { useConfirmIdentity } from '@/components/ConfirmIdentity';

const pinInput = 'w-full field rounded-[14px] px-4 min-h-[56px] py-3 text-center text-[22px] font-bold tracking-[0.4em] placeholder:tracking-normal placeholder:text-[16px] placeholder:font-medium';

export default function PinSettingsPage() {
  const { userId, pinConfigured, refreshPinState } = useAppStore();
  const [lockOn, setLockOn] = useState(() => (userId ? appLockEnabled(userId) : true));
  const [deviceOn, setDeviceOn] = useState(() => (userId ? deviceUnlockEnabled(userId) : false));
  const [deviceAvailable, setDeviceAvailable] = useState(false);
  // Switching fingerprint/face on asks for the Safety PIN first, so only the owner can choose it.
  const { confirm, sheet } = useConfirmIdentity();
  useEffect(() => {
    let alive = true;
    deviceAuthStatus().then(s => { if (alive) setDeviceAvailable(s.available); });
    return () => { alive = false; };
  }, []);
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
        ? t('Too many wrong PINs. Try again in {seconds} seconds.', { seconds: Math.ceil(attempt.waitMs / 1000) })
        : t('Your current Safety PIN is incorrect.') });
      return false;
    }
    return true;
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!userId) return setMsg({ ok: false, text: t('Still signing you in. Try again in a moment.') });
    if (!isValidPin(safe)) return setMsg({ ok: false, text: t('Safety PIN must be 4 to 6 digits.') });
    if (safe !== safe2) return setMsg({ ok: false, text: t('The two Safety PINs do not match.') });
    if (duress && !isValidPin(duress)) return setMsg({ ok: false, text: t('Duress PIN must be 4 to 6 digits.') });
    if (duress && duress === safe) return setMsg({ ok: false, text: t('Duress PIN must be different from your Safety PIN.') });
    setBusy(true);
    if (!(await requireCurrent())) return setBusy(false);
    await storePins(userId, { safe: await hashPin(userId, safe), ...(duress ? { duress: await hashPin(userId, duress) } : {}) });
    setLockOn(appLockEnabled(userId));
    refreshPinState();
    setBusy(false);
    setCurrent(''); setSafe(''); setSafe2(''); setDuress('');
    setMsg({ ok: true, text: duress ? t('Safety PIN and duress PIN saved.') : t('Safety PIN saved.') });
  };

  const removePins = async () => {
    setMsg(null);
    if (!userId) return setMsg({ ok: false, text: t('Still signing you in. Try again in a moment.') });
    setBusy(true);
    if (!(await requireCurrent())) return setBusy(false);
    await storePins(userId, null);
    refreshPinState();
    setBusy(false);
    setCurrent('');
    setMsg({ ok: true, text: t('PINs removed. Anyone with your phone can now end an alert.') });
  };

  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('Safety PIN')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-4 space-y-6">
        <Card className="p-4 space-y-3 text-sm text-secondary leading-relaxed">
          <p className="flex gap-3"><KeyRound className="w-5 h-5 text-safe shrink-0" />
            <span>{tRich('<b>Safety PIN</b> is needed to open Raksha and to end an alert or a safe walk, so nobody can stop it or read your alerts by grabbing your phone. SOS and calling 112 always work from the lock screen.', { b: c => <b className="text-fg">{c}</b> })}</span></p>
          <p className="flex gap-3"><ShieldAlert className="w-5 h-5 text-sos shrink-0" />
            <span>{tRich('<b>Duress PIN</b> (optional): if someone forces you to stop, enter this instead. The screen shows the alert ended, but it secretly keeps running and your contacts are told you may be under pressure.', { b: c => <b className="text-fg">{c}</b> })}</span></p>
          <p className="text-tertiary text-xs">{t('PINs are stored only on this phone, scrambled. If you reinstall the app, set them again.')}</p>
        </Card>

        <form onSubmit={save} className="space-y-6">
          {pinConfigured && (
            <section>
              <SectionTitle>{t('Current Safety PIN')}</SectionTitle>
              <input type="password" inputMode="numeric" autoComplete="off" value={current} onChange={e => setCurrent(digits(e.target.value))} className={pinInput} aria-label={t('Current Safety PIN')} />
            </section>
          )}
          <section>
            <SectionTitle>{pinConfigured ? t('New Safety PIN') : t('Safety PIN')}</SectionTitle>
            <div className="space-y-3">
              <input type="password" inputMode="numeric" autoComplete="off" placeholder={t('4–6 digits')} value={safe} onChange={e => setSafe(digits(e.target.value))} className={pinInput} aria-label={t('Safety PIN')} />
              <input type="password" inputMode="numeric" autoComplete="off" placeholder={t('Repeat')} value={safe2} onChange={e => setSafe2(digits(e.target.value))} className={pinInput} aria-label={t('Repeat Safety PIN')} />
            </div>
          </section>
          <section>
            <SectionTitle>{t('Duress PIN (optional)')}</SectionTitle>
            <input type="password" inputMode="numeric" autoComplete="off" placeholder={t('Different 4–6 digits')} value={duress} onChange={e => setDuress(digits(e.target.value))} className={pinInput} aria-label={t('Duress PIN')} />
          </section>

          {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-safe' : 'text-sos'}`}>{msg.text}</p>}
          <Button type="submit" variant="safe" disabled={busy || !userId}>{pinConfigured ? t('Update PINs') : t('Save PIN')}</Button>
        </form>

        {pinConfigured && (
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <IconTile tone="safe"><Lock className="w-[18px] h-[18px]" /></IconTile>
              <label htmlFor="app-lock" className="flex-1 cursor-pointer">
                <span className="block font-semibold text-[15px]">{t('Ask for PIN when opening Raksha')}</span>
                <span className="block t-caption text-secondary mt-0.5">{t('Also after Raksha has been in the background for 30 seconds.')}</span>
              </label>
              <Switch id="app-lock" label={t('Ask for PIN when opening Raksha')} checked={lockOn}
                      onChange={async on => { setLockOn(on); await setAppLockEnabled(userId, on); }} />
            </div>
          </Card>
        )}

        {pinConfigured && lockOn && deviceAvailable && (
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <IconTile tone="safe"><Fingerprint className="w-[18px] h-[18px]" /></IconTile>
              <label htmlFor="device-unlock" className="flex-1 cursor-pointer">
                <span className="block font-semibold text-[15px]">{t('Unlock with fingerprint or face')}</span>
                <span className="block t-caption text-secondary mt-0.5">{t('Only a fingerprint or face on this phone, never the phone\'s own PIN. If one is added later, this turns off until you turn it on again. Your Safety PIN always works.')}</span>
              </label>
              <Switch id="device-unlock" label={t('Unlock with fingerprint or face')} checked={deviceOn}
                      onChange={async on => {
                        if (!on) { setDeviceOn(false); await disableDeviceUnlock(userId); return; }
                        if (!(await confirm(t('Turn on unlocking with your fingerprint or face.')))) return;
                        const ok = await enableDeviceUnlock(userId);
                        setDeviceOn(ok);
                        if (!ok) setMsg({ ok: false, text: t('Couldn\'t turn this on. Add a fingerprint or face in your phone\'s settings first.') });
                      }} />
            </div>
          </Card>
        )}

        {pinConfigured && (
          <Button variant="danger" onClick={removePins} disabled={busy}>{t('Remove PINs')}</Button>
        )}
      </div>
      {sheet}
    </div>
  );
}
