"use client";
import { t, tk } from '@/lib/i18n';
import React, { useEffect, useReducer, useState } from 'react';
import { EmailAuthProvider, onIdTokenChanged, reauthenticateWithCredential, verifyBeforeUpdateEmail } from 'firebase/auth';
import { MailCheck, MailWarning } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { friendlyAuthError } from '@/lib/authErrors';
import { Card, SectionTitle, Button } from '@/components/ui';

const inputCls = 'w-full field rounded-xl px-4 py-3 text-[16px]';
type Msg = { ok: boolean; text: string } | null;

const offline = () => typeof navigator !== 'undefined' && !navigator.onLine;
const OFFLINE = tk('You are offline. Changing your email needs an internet connection.');

const wrongPassword = (err: unknown) => {
  const code = (err as { code?: string })?.code || '';
  return code === 'auth/invalid-credential' || code === 'auth/wrong-password';
};

/** Confirms it is really the account owner before a sign-in detail is changed. */
async function reauth(password: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error(t('Not signed in.'));
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  return user;
}

/**
 * Change the account's email. It needs the current password, and the new address only takes effect
 * once the link sent to it is opened. (Raksha does not keep or verify your own mobile number.)
 */
export default function ChangeContactDetails({ onResendVerification, verifySent }: {
  onResendVerification: () => void;
  verifySent: boolean;
}) {
  const { activeAlert } = useAppStore();
  // Re-render when sign-in finishes loading or the account changes (verified email).
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => onIdTokenChanged(auth, () => rerender()), []);
  const user = auth.currentUser;
  const busyWithAlert = !!activeAlert;

  return (
    <>
      <EmailSection email={user?.email ?? ''} verified={!!user?.emailVerified} locked={busyWithAlert}
                    onResendVerification={onResendVerification} verifySent={verifySent} />
    </>
  );
}

function EmailSection({ email, verified, locked, onResendVerification, verifySent }: {
  email: string; verified: boolean; locked: boolean; onResendVerification: () => void; verifySent: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const target = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return setMsg({ ok: false, text: t('Enter a valid email address.') });
    if (target === email.toLowerCase()) return setMsg({ ok: false, text: t('That is already your email.') });
    if (offline()) return setMsg({ ok: false, text: t(OFFLINE) });
    setBusy(true);
    try {
      const user = await reauth(password);
      // The address changes only when the link in this email is opened.
      await verifyBeforeUpdateEmail(user, target);
      setMsg({ ok: true, text: t('We sent a link to {target}. Open it to confirm the change. Until then your email stays {email}. After the change, sign in again with the new email.', { target, email }) });
      setNewEmail('');
      setOpen(false);
    } catch (err) {
      setMsg({ ok: false, text: wrongPassword(err) ? t('Your password is incorrect.') : friendlyAuthError(err) });
    } finally {
      setPassword('');
      setBusy(false);
    }
  };

  return (
    <section>
      <SectionTitle>{t('Email')}</SectionTitle>
      <Card className="p-4 space-y-3">
        <div>
          <p className="truncate">{email}</p>
          {verified ? (
            <p className="text-safe text-sm flex items-center gap-1.5 mt-1"><MailCheck className="w-4 h-4" /> {t('Verified')}</p>
          ) : (
            <button onClick={onResendVerification} disabled={verifySent} className="text-warn text-sm flex items-center gap-1.5 mt-1 disabled:opacity-70">
              <MailWarning className="w-4 h-4" />
              {verifySent ? t('Link sent. Check your inbox, then reopen the app.') : t('Not verified. Send verification link')}
            </button>
          )}
        </div>
        {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-safe' : 'text-sos'}`}>{msg.text}</p>}
        {!open ? (
          <Button variant="secondary" onClick={() => { setOpen(true); setMsg(null); }} disabled={locked}>{t('Change email')}</Button>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <label htmlFor="new-email" className="text-sm text-secondary">{t('New email')}</label>
            <input id="new-email" type="email" autoComplete="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} className={inputCls} required />
            <label htmlFor="email-pw" className="text-sm text-secondary">{t('Current password')}</label>
            <input id="email-pw" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className={inputCls} required />
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t('Cancel')}</Button>
              <Button type="submit" disabled={busy || !newEmail || !password}>{busy ? t('Sending…') : t('Send verification link')}</Button>
            </div>
          </form>
        )}
        {locked && <p className="text-xs text-tertiary">{t('You can change your email after your alert has ended.')}</p>}
      </Card>
    </section>
  );
}
