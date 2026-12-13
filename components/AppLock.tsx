"use client";
import { t } from '@/lib/i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Fingerprint, Phone, ShieldAlert } from 'lucide-react';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { attemptPin, deviceUnlockEnabled, storePins } from '@/lib/pin';
import { deviceAuthStatus, proveWithDevice } from '@/lib/deviceAuth';
import { friendlyAuthError } from '@/lib/authErrors';
import RakshaLogo from '@/components/RakshaLogo';
import HoldSOSButton from '@/components/HoldSOSButton';

/**
 * App lock: asks for the Safety PIN when Raksha is opened, so someone holding the phone can't read
 * alerts, messages or locations. SOS and calling 112 always work from here without the PIN.
 * The duress PIN unlocks normally but quietly starts (or continues) a hidden SOS.
 * On the Android app it can also open with a fingerprint or face, if the person switched that on (Profile ->
 * Safety PIN); never with the phone's own PIN. That prompt opens by itself, except during an alert: then SOS and 112 stay in view.
 * Sits above everything except the shake countdown and the disguise calculator.
 */
export default function AppLock() {
  const { appLocked, userId } = useAppStore();
  const pathname = usePathname();
  if (!userId || pathname.startsWith('/legal')) return null;
  // Until the saved PIN has been read, cover the screen so nothing private flashes up.
  if (appLocked === null) return <div aria-hidden className="fixed inset-0 z-[890] bg-bg" />;
  if (!appLocked) return null;
  return <LockScreen />;
}

function LockScreen() {
  const { userId, unlockApp, enterDuress, triggerSOS, activeAlert, incomingAlert, refreshPinState, logout } = useAppStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [password, setPassword] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, [forgot]);

  // Fingerprint or face, when the phone has one and the person switched it on.
  const [deviceReady, setDeviceReady] = useState(false);
  const askDevice = useCallback(async () => {
    const proof = await proveWithDevice(userId, { title: t('Unlock Raksha'), fallback: t('Use Safety PIN') });
    if (proof === 'ok') { unlockApp(); return; }
    if (proof === 'changed') {
      setDeviceReady(false);
      setError(t('A fingerprint or face was added to this phone, so unlocking with them is off. Enter your Safety PIN, then turn it on again in Profile → Safety PIN if that was you.'));
    }
  }, [unlockApp, userId]);
  const alertShowing = !!(activeAlert || incomingAlert);
  useEffect(() => {
    if (!deviceUnlockEnabled(userId)) return;
    let alive = true;
    deviceAuthStatus().then(s => {
      if (!alive || !s.available) return;
      setDeviceReady(true);
      if (!alertShowing) askDevice();
    });
    return () => { alive = false; };
    // Once per lock screen: not again when an alert starts or ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking || !pin) return;
    setChecking(true);
    const attempt = await attemptPin(userId, pin);
    setChecking(false);
    setPin('');
    if (attempt.result === 'safe') { setError(''); unlockApp(); return; }
    if (attempt.result === 'duress') { setError(''); unlockApp(); enterDuress('unlock'); return; } // looks like a normal unlock
    setError(attempt.result === 'locked'
      ? t('Too many wrong PINs. Try again in {seconds} seconds.', { seconds: Math.ceil(attempt.waitMs / 1000) })
      : attempt.waitMs ? t('Wrong PIN. Wait {seconds} seconds before trying again.', { seconds: Math.ceil(attempt.waitMs / 1000) }) : t('Wrong PIN. Try again.'));
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user?.email || !password || checking) return;
    // Checking the password needs the internet; the PIN itself works offline.
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(t('Resetting the PIN needs an internet connection. SOS and Call 112 work without it.'));
      return;
    }
    setChecking(true);
    setError('');
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      await storePins(userId, null);
      refreshPinState();
      unlockApp();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      setError(code === 'auth/invalid-credential' || code === 'auth/wrong-password'
        ? t('That password is not right. Try again, or log out and sign in again.')
        : friendlyAuthError(err));
    } finally {
      setPassword('');
      setChecking(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="lock-title" className="fixed inset-0 z-[890] bg-bg overflow-y-auto">
      <div className="min-h-full max-w-sm mx-auto px-6 pt-safe pb-safe py-10 flex flex-col gap-6 justify-center">
        <div className="text-center">
          <RakshaLogo className="w-12 h-12 text-sos mx-auto" />
          <h1 id="lock-title" className="text-[24px] font-bold tracking-[-0.02em] mt-3">{t('Raksha is locked')}</h1>
          {activeAlert && <p role="status" className="text-sos font-medium mt-2">{t('Your SOS is active.')}</p>}
          {incomingAlert && (
            <p role="alert" className="mt-2 rounded-2xl bg-sos/10 text-sos font-medium py-2 px-3 flex items-center justify-center gap-2">
              <ShieldAlert className="w-4 h-4" /> {t('A contact needs help. Unlock to see.')}
            </p>
          )}
        </div>

        {deviceReady && !forgot && (
          <button type="button" onClick={askDevice}
                  className="w-full py-4 rounded-2xl bg-ink text-on-ink font-semibold flex items-center justify-center gap-2">
            <Fingerprint className="w-5 h-5" /> {t('Unlock with fingerprint or face')}
          </button>
        )}

        {!forgot ? (
          <form onSubmit={submit} className="space-y-3">
            <label htmlFor="lock-pin" className="block text-[14px] text-secondary text-center">{t('Enter your Safety PIN')}</label>
            <input
              id="lock-pin" ref={inputRef} type="password" inputMode="numeric" autoComplete="off" maxLength={6}
              // Read-only while a PIN is checked (~0.1 s on a phone): the box is cleared when the check
              // ends, so anything typed meanwhile would be lost.
              readOnly={checking} aria-busy={checking || undefined}
              value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full field rounded-[16px] px-4 min-h-[60px] py-3.5 text-center text-[26px] font-bold tracking-[0.5em] placeholder:tracking-normal placeholder:text-[16px] placeholder:font-medium"
            />
            {error && <p role="alert" className="text-[14px] text-sos text-center">{error}</p>}
            <button type="submit" disabled={checking || pin.length < 4}
                    className="w-full py-4 rounded-2xl bg-ink text-on-ink font-semibold disabled:opacity-40">
              {checking ? t('Checking…') : t('Unlock')}
            </button>
            <button type="button" onClick={() => { setForgot(true); setError(''); }} className="w-full text-[14px] text-tertiary underline underline-offset-2">
              {t('Forgot PIN?')}</button>
          </form>
        ) : (
          <form onSubmit={reset} className="space-y-3">
            <p className="text-[14px] text-secondary text-center">{t('Enter your account password to remove your PINs. You can set new ones in Profile → Safety PIN.')}</p>
            <input
              id="lock-password" ref={inputRef} type="password" autoComplete="current-password" aria-label={t('Account password')}
              value={password} onChange={e => setPassword(e.target.value)}
              className="w-full field rounded-2xl px-4 py-3.5 text-[16px]"
            />
            {error && <p role="alert" className="text-[14px] text-sos text-center">{error}</p>}
            <button type="submit" disabled={checking || !password}
                    className="w-full py-4 rounded-2xl bg-ink text-on-ink font-semibold disabled:opacity-40">
              {checking ? t('Checking…') : t('Remove PINs and unlock')}
            </button>
            <div className="flex justify-between text-[14px] text-tertiary">
              <button type="button" onClick={() => { setForgot(false); setError(''); }} className="underline underline-offset-2">{t('Back')}</button>
              <button type="button" onClick={logout} className="underline underline-offset-2">{t('Log out')}</button>
            </div>
          </form>
        )}

        <div className="pt-2 border-t border-line space-y-4">
          {!activeAlert && (
            <HoldSOSButton label={t('SOS')} onTrigger={() => triggerSOS('red')}
                           hint={t('Works without the PIN. Alerts your trusted contacts with your live location.')} />
          )}
          <a href="tel:112" className="w-full py-3.5 rounded-2xl bg-sos/10 text-sos font-semibold flex items-center justify-center gap-2">
            <Phone className="w-4 h-4" /> {t('Call 112')}
          </a>
        </div>
      </div>
    </div>
  );
}
