"use client";
import { t } from '@/lib/i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { attemptPin } from '@/lib/pin';
import { proveWithDevice } from '@/lib/deviceAuth';
import { friendlyAuthError } from '@/lib/authErrors';
import { Sheet, Button, inputCls } from '@/components/ui';

/**
 * Asks the phone's owner to prove it's them before an action that hands out their location
 * (adding a trusted contact). Someone else holding the unlocked phone can't pass it.
 *
 * Order: a fingerprint or face, if the person switched that on (never the phone's own PIN); otherwise
 * the Safety PIN; without a Safety PIN, the account password. Cancelling stops
 * the action. The duress PIN passes, as everywhere else, but quietly starts a hidden SOS.
 *
 * `confirm(reason)` resolves true when the action may go ahead. Render `sheet` once in the page.
 */
export function useConfirmIdentity() {
  const { userId, pinConfigured } = useAppStore();
  const [ask, setAsk] = useState<{ reason: string; resolve: (ok: boolean) => void } | null>(null);

  const confirm = useCallback(async (reason: string) => {
    const device = await proveWithDevice(userId, {
      title: t('Confirm it’s you'), subtitle: reason, fallback: pinConfigured ? t('Use Safety PIN') : t('Use password'),
    });
    if (device === 'ok') return true;
    if (device === 'cancelled') return false;
    return new Promise<boolean>(resolve => setAsk({ reason, resolve }));
  }, [userId, pinConfigured]);

  const finish = useCallback((ok: boolean) => {
    setAsk(current => { current?.resolve(ok); return null; });
  }, []);

  const sheet = <ConfirmSheet open={!!ask} reason={ask?.reason ?? ''} onDone={finish} />;
  return { confirm, sheet };
}

function ConfirmSheet({ open, reason, onDone }: { open: boolean; reason: string; onDone: (ok: boolean) => void }) {
  const { userId, pinConfigured, enterDuress } = useAppStore();
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- start each request with an empty field */
    setSecret('');
    setError('');
    /* eslint-enable react-hooks/set-state-in-effect */
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(t);
  }, [open]);

  const checkPin = async () => {
    const attempt = await attemptPin(userId, secret);
    if (attempt.result === 'safe') return true;
    if (attempt.result === 'duress') { enterDuress('contact'); return true; } // looks like a normal confirmation
    setError(attempt.result === 'locked'
      ? t('Too many wrong PINs. Try again in {seconds} seconds.', { seconds: Math.ceil(attempt.waitMs / 1000) })
      : attempt.waitMs ? t('Wrong PIN. Wait {seconds} seconds before trying again.', { seconds: Math.ceil(attempt.waitMs / 1000) }) : t('Wrong PIN. Try again.'));
    return false;
  };

  const checkPassword = async () => {
    const user = auth.currentUser;
    if (!user?.email) { setError(t('You are signed out. Sign in again.')); return false; }
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setError(t('Checking your password needs an internet connection.')); return false; }
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, secret));
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      setError(code === 'auth/invalid-credential' || code === 'auth/wrong-password'
        ? t('That password is not right. Try again.')
        : friendlyAuthError(err));
      return false;
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking || !secret) return;
    setChecking(true);
    setError('');
    const ok = pinConfigured ? await checkPin() : await checkPassword();
    setChecking(false);
    setSecret('');
    if (ok) onDone(true);
  };

  return (
    <Sheet open={open} onClose={() => onDone(false)} labelledBy="confirm-title">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <h2 id="confirm-title" className="t-headline">{t('Confirm it’s you')}</h2>
          <p className="text-secondary text-[15px] mt-1 leading-snug">{reason}</p>
        </div>
        {pinConfigured ? (
          <div className="space-y-2">
            <label htmlFor="confirm-pin" className="block text-[14px] font-semibold text-secondary">{t('Your Safety PIN')}</label>
            <input id="confirm-pin" ref={inputRef} type="password" inputMode="numeric" autoComplete="off" maxLength={6}
                   value={secret} onChange={e => setSecret(e.target.value.replace(/\D/g, '').slice(0, 6))}
                   className={`${inputCls} text-center tracking-[0.4em]`} />
          </div>
        ) : (
          <div className="space-y-2">
            <label htmlFor="confirm-password" className="block text-[14px] font-semibold text-secondary">{t('Your account password')}</label>
            <input id="confirm-password" ref={inputRef} type="password" autoComplete="current-password"
                   value={secret} onChange={e => setSecret(e.target.value)} className={inputCls} />
          </div>
        )}
        {error && <p role="alert" className="text-[14px] text-sos">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="md" onClick={() => onDone(false)}>{t('Cancel')}</Button>
          <Button type="submit" size="md" loading={checking} disabled={!secret || (pinConfigured && secret.length < 4)}>{t('Confirm')}</Button>
        </div>
      </form>
    </Sheet>
  );
}
