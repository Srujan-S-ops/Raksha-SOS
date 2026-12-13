"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendEmailVerification } from 'firebase/auth';
import { Check, Mail, Smartphone } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { friendlyAuthError, indianMobile, PENDING_PHONE_KEY } from '@/lib/authErrors';
import { startPhoneVerification, type PhoneVerification } from '@/lib/phoneVerify';
import { Button, Card, Notice, inputCls } from '@/components/ui';
import RakshaLogo from '@/components/RakshaLogo';
import DeleteAccountForm from '@/components/DeleteAccountForm';

const RESEND_SECONDS = 30;

/** Counts down from `seconds` once started; 0 means "ready". */
function useCooldown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft] as const;
}

function StepBadge({ n, done, active }: { n: number; done: boolean; active: boolean }) {
  if (done) return <span className="w-7 h-7 rounded-full bg-safe-fill text-white flex items-center justify-center shrink-0"><Check className="w-4 h-4" strokeWidth={3} /></span>;
  return <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[14px] font-semibold shrink-0 ${active ? 'bg-ink text-on-ink' : 'bg-fill text-tertiary'}`}>{n}</span>;
}

/**
 * New accounts confirm their phone (SMS code) and email (link) here before using Raksha.
 * The route guard in the store keeps unverified accounts on this page.
 */
export default function VerifyPage() {
  const router = useRouter();
  const { userId, authReady, emailVerified, phoneVerified, refreshAuthUser, logout } = useAppStore();
  const email = auth.currentUser?.email ?? '';

  // --- Phone ---
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState<PhoneVerification | null>(null);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [smsCooldown, setSmsCooldown] = useCooldown();
  const [captchaKey, setCaptchaKey] = useState(0);
  const verification = useRef<PhoneVerification | null>(null);

  // --- Email ---
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{ tone: 'sos' | 'safe' | 'info'; text: string } | null>(null);
  const [mailCooldown, setMailCooldown] = useCooldown();

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PENDING_PHONE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the number typed at sign-up
      if (saved) setPhone(saved);
    } catch { /* storage blocked */ }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!userId) router.replace('/login');
    else if (emailVerified && phoneVerified) {
      try { sessionStorage.removeItem(PENDING_PHONE_KEY); } catch { /* ignore */ }
      router.replace('/');
    }
  }, [authReady, userId, emailVerified, phoneVerified, router]);

  // Coming back from the email app: check whether the link was opened.
  useEffect(() => {
    if (emailVerified) return;
    const onVisible = () => { if (document.visibilityState === 'visible') refreshAuthUser().catch(() => {}); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [emailVerified, refreshAuthUser]);

  useEffect(() => () => { verification.current?.dispose(); }, []);

  const phoneFailed = useCallback((err: unknown) => {
    const code = (err as { code?: string })?.code;
    console.warn('Phone verification failed:', code, (err as { message?: string })?.message);
    setPhoneError(code === 'auth/instant-verification'
      ? t('Your phone confirmed the number without an SMS, which Raksha can’t use. Tap "Send code by SMS" again.')
      : friendlyAuthError(err));
  }, []);

  const confirmWith = useCallback(async (value: string) => {
    if (!verification.current) return;
    setPhoneError('');
    if (!/^\d{6}$/.test(value)) { setPhoneError(t('Enter the 6-digit code from the SMS.')); return; }
    setPhoneBusy(true);
    try {
      await verification.current.confirm(value);
      verification.current.dispose();
      await refreshAuthUser();
    } catch (err) {
      phoneFailed(err);
    } finally {
      setPhoneBusy(false);
    }
  }, [refreshAuthUser, phoneFailed]);

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setPhoneError('');
    const user = auth.currentUser;
    const digits = indianMobile(phone);
    if (!user) return;
    if (!digits) { setPhoneError(t('Enter a valid 10-digit Indian mobile number.')); return; }
    setPhoneBusy(true);
    try {
      verification.current?.dispose();
      verification.current = null;
      const started = await startPhoneVerification(user, `+91${digits}`, `recaptcha-${captchaKey}`, {
        // Android read the SMS: fill the code in and check it straight away.
        onAutoCode: (auto) => { setCode(auto); confirmWith(auto); },
        onError: phoneFailed,
      });
      verification.current = started;
      setConfirmation(started);
      setCode('');
      setSmsCooldown(RESEND_SECONDS);
    } catch (err) {
      if ((err as { code?: string })?.code === 'auth/provider-already-linked') { await refreshAuthUser(); return; }
      phoneFailed(err);
      setCaptchaKey(k => k + 1); // fresh reCAPTCHA container for the next attempt (website)
    } finally {
      setPhoneBusy(false);
    }
  };

  const resendCode = async () => {
    if (!verification.current) return;
    setPhoneError('');
    setPhoneBusy(true);
    try {
      await verification.current.resend();
      setSmsCooldown(RESEND_SECONDS);
    } catch (err) {
      phoneFailed(err);
    } finally {
      setPhoneBusy(false);
    }
  };

  const confirmCode = (e: React.FormEvent) => {
    e.preventDefault();
    confirmWith(code);
  };

  const checkEmail = async () => {
    setEmailBusy(true);
    setEmailMsg(null);
    try {
      await refreshAuthUser();
      if (!auth.currentUser?.emailVerified) setEmailMsg({ tone: 'info', text: t('Not verified yet. Open the link in the email, then come back.') });
    } catch (err) {
      setEmailMsg({ tone: 'sos', text: friendlyAuthError(err) });
    } finally {
      setEmailBusy(false);
    }
  };

  const resendEmail = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setEmailMsg(null);
    try {
      await sendEmailVerification(user);
      setEmailMsg({ tone: 'safe', text: t('Sent. Check {email}, including the spam folder.', { email }) });
      setMailCooldown(60);
    } catch (err) {
      setEmailMsg({ tone: 'sos', text: friendlyAuthError(err) });
    }
  };

  const phoneStepActive = !phoneVerified;
  const emailStepActive = phoneVerified && !emailVerified;

  return (
    <div className="min-h-screen pt-safe pb-page">
      <div className="max-w-sm mx-auto px-5 pt-10 space-y-6">
        <div className="text-center">
          <RakshaLogo className="w-12 h-12 text-sos mx-auto mb-4" />
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.025em]">{t('Verify your account')}</h1>
          <p className="text-secondary text-[15px] mt-1.5">{t('So your contacts know alerts really come from you.')}</p>
        </div>

        {/* Step 1: phone */}
        <Card className={`p-4 ${phoneStepActive ? '' : 'opacity-90'}`}>
          <div className="flex items-center gap-3">
            <StepBadge n={1} done={phoneVerified} active={phoneStepActive} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[16px] flex items-center gap-1.5"><Smartphone className="w-4 h-4 text-secondary" /> {t('Mobile number')}</p>
              {phoneVerified && <p className="text-[13px] text-safe">{t('{number} verified', { number: (auth.currentUser?.phoneNumber ?? '').replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2') })}</p>}
            </div>
          </div>

          {phoneStepActive && (
            <div className="mt-4 space-y-3">
              {phoneError && <Notice tone="sos" role="alert">{phoneError}</Notice>}
              {!confirmation ? (
                <form onSubmit={sendCode} className="space-y-3">
                  <label htmlFor="phone" className="sr-only">{t('Mobile number')}</label>
                  <div className="flex items-center gap-2">
                    <span className="field rounded-xl px-3 py-3 text-[16px] text-secondary">+91</span>
                    <input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={16}
                      placeholder={t('10-digit mobile number')} value={phone} onChange={e => setPhone(e.target.value)}
                      className={inputCls} required />
                  </div>
                  <Button type="submit" disabled={phoneBusy}>{phoneBusy ? t('Sending code…') : t('Send code by SMS')}</Button>
                </form>
              ) : (
                <form onSubmit={confirmCode} className="space-y-3">
                  <p className="text-[14px] text-secondary">
                    {tRich('We sent a 6-digit code to <b>{number}</b>.', { b: c => <span className="text-fg font-medium">{c}</span> }, { number: `+91 ${indianMobile(phone)}` })}{' '}
                    <button type="button" onClick={() => { verification.current?.dispose(); verification.current = null; setConfirmation(null); setPhoneError(''); }} className="underline underline-offset-2 text-fg">{t('Change')}</button>
                  </p>
                  <label htmlFor="code" className="sr-only">{t('Code from SMS')}</label>
                  <input id="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                    placeholder="••••••" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                    className={`${inputCls} text-center text-[22px] tracking-[0.5em] placeholder:tracking-normal placeholder:text-[16px]`} required />
                  <Button type="submit" disabled={phoneBusy || code.length !== 6}>{phoneBusy ? t('Checking…') : t('Verify number')}</Button>
                  <button type="button" onClick={resendCode} disabled={smsCooldown > 0 || phoneBusy}
                    className="w-full text-[14px] text-secondary disabled:opacity-50 py-1">
                    {smsCooldown > 0 ? t('Resend code in {seconds}s', { seconds: smsCooldown }) : t('Resend code')}
                  </button>
                </form>
              )}
              {/* Invisible reCAPTCHA that Firebase uses to stop SMS abuse. */}
              <div id={`recaptcha-${captchaKey}`} key={captchaKey} />
            </div>
          )}
        </Card>

        {/* Step 2: email */}
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <StepBadge n={2} done={emailVerified} active={emailStepActive} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[16px] flex items-center gap-1.5"><Mail className="w-4 h-4 text-secondary" /> {t('Email')}</p>
              <p className={`text-[13px] truncate ${emailVerified ? 'text-safe' : 'text-secondary'}`}>{emailVerified ? t('{email} verified', { email }) : email}</p>
            </div>
          </div>

          {!emailVerified && (
            <div className={`mt-4 space-y-3 ${emailStepActive ? '' : 'opacity-60'}`}>
              <p className="text-[14px] text-secondary leading-snug">{t('We emailed you a verification link. Open it, then come back here.')}</p>
              {emailMsg && <Notice tone={emailMsg.tone} role={emailMsg.tone === 'sos' ? 'alert' : undefined}>{emailMsg.text}</Notice>}
              <Button variant={emailStepActive ? 'primary' : 'secondary'} onClick={checkEmail} disabled={emailBusy}>
                {emailBusy ? t('Checking…') : t('I’ve opened the link')}
              </Button>
              <button type="button" onClick={resendEmail} disabled={mailCooldown > 0}
                className="w-full text-[14px] text-secondary disabled:opacity-50 py-1">
                {mailCooldown > 0 ? t('Resend email in {seconds}s', { seconds: mailCooldown }) : t('Resend email')}
              </button>
            </div>
          )}
        </Card>

        <div className="text-center text-[14px] text-tertiary space-y-3">
          <p>
            {tRich('Wrong account? <a>Sign out</a>', { a: c => <button type="button" onClick={() => logout()} className="underline underline-offset-2 text-secondary">{c}</button> })}
          </p>
          <DeleteAccountForm compact />
        </div>
      </div>
    </div>
  );
}
