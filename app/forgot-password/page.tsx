"use client";

import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { sendPasswordResetEmail, type User } from 'firebase/auth';
import { KeyRound, Mail, Smartphone } from 'lucide-react';
import { motion } from 'motion/react';
import { auth } from '@/lib/firebase';
import { friendlyAuthError, indianMobile, passwordProblem } from '@/lib/authErrors';
import { NoAccountForNumber, abandonReset, saveNewPassword, sendResetCode, type SmsCode } from '@/lib/passwordReset';
import { Button, Notice, inputCls } from '@/components/ui';
import { list, listItem } from '@/lib/motion';

const RESEND_SECONDS = 30;
type Step = 'phone' | 'code' | 'password' | 'email';

/** Forgotten password: an SMS code to the account's number, then a new password (lib/passwordReset.ts). */
export default function ForgotPassword() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [mail, setMail] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [captchaKey, setCaptchaKey] = useState(0);
  const sms = useRef<SmsCode | null>(null);
  const account = useRef<User | null>(null);

  useEffect(() => () => { sms.current?.dispose(); abandonReset(); }, []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const failed = useCallback((err: unknown) => {
    const c = (err as { code?: string })?.code;
    if (err instanceof NoAccountForNumber) setError(t('No Raksha account uses this number. Check it, or email yourself a reset link instead.'));
    else if (c === 'auth/instant-verification') setError(t('Your phone confirmed the number without an SMS, which Raksha can’t use. Tap "Resend code".'));
    else setError(friendlyAuthError(err));
  }, []);

  const checkCode = useCallback(async (value: string) => {
    if (!sms.current) return;
    setError('');
    if (!/^\d{6}$/.test(value)) { setError(t('Enter the 6-digit code from the SMS.')); return; }
    setBusy(true);
    try {
      account.current = await sms.current.check(value);
      sms.current.dispose();
      sms.current = null;
      setStep('password');
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  }, [failed]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const digits = indianMobile(phone);
    if (!digits) { setError(t('Enter a valid 10-digit Indian mobile number.')); return; }
    setBusy(true);
    try {
      sms.current?.dispose();
      sms.current = await sendResetCode(digits, `recaptcha-${captchaKey}`, {
        onAutoCode: (auto) => { setCode(auto); checkCode(auto); },
        onError: failed,
      });
      setCode('');
      setStep('code');
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      failed(err);
      setCaptchaKey(k => k + 1); // a fresh reCAPTCHA for the next try (website)
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!sms.current) return;
    setError('');
    setBusy(true);
    try {
      await sms.current.resend();
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const problem = passwordProblem(password);
    if (problem) { setError(problem); return; }
    if (password !== repeat) { setError(t('The two passwords don’t match.')); return; }
    if (!account.current) { setStep('phone'); return; }
    setBusy(true);
    try {
      await saveNewPassword(account.current, password);
      account.current = null;
      router.replace('/');
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const emailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!mail.trim()) { setError(t('Enter your email.')); return; }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, mail.trim());
    } catch {
      // The same answer either way, so nobody can use this to find out which emails have accounts.
    } finally {
      setBusy(false);
    }
    setInfo(t('If an account exists for that email, a reset link is on its way. Open it, choose a new password, then sign in.'));
  };

  const Icon = step === 'password' ? KeyRound : step === 'email' ? Mail : Smartphone;
  const intro = {
    phone: t('We’ll text a code to the mobile number on your account.'),
    code: t('Enter the 6-digit code we sent to {number}.', { number: `+91 ${indianMobile(phone) ?? ''}` }),
    password: t('Choose a new password for your account.'),
    email: t('We’ll email you a link to choose a new password.'),
  }[step];

  return (
    <div className="flex flex-col min-h-screen px-5 justify-center pt-safe pb-safe">
      <motion.div className="w-full max-w-sm mx-auto space-y-7 py-10" variants={list} initial="hidden" animate="show">
        <motion.div variants={listItem} className="text-center flex flex-col items-center">
          <span className="w-[72px] h-[72px] rounded-[22px] glass-elevated flex items-center justify-center mb-5">
            <Icon className="w-9 h-9 text-sos" aria-hidden />
          </span>
          <h1 className="t-title">{t('Reset your password')}</h1>
          <p className="text-secondary font-medium mt-1.5">{intro}</p>
        </motion.div>

        {error && <Notice tone="sos" role="alert">{error}</Notice>}
        {info && <Notice tone="safe" role="status">{info}</Notice>}

        <motion.div variants={listItem} className="glass rounded-[28px] p-5 space-y-4">
          {step === 'phone' && (
            <form onSubmit={send} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="reset-phone" className="block text-[14px] font-semibold text-secondary">{t('Mobile number')}</label>
                <div className="flex items-center gap-2">
                  <span className="field rounded-2xl px-3.5 py-3.5 text-[16px] text-secondary">+91</span>
                  <input id="reset-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={16} required
                         placeholder="98765 43210" value={phone} onChange={e => setPhone(e.target.value)} className={inputCls} />
                </div>
              </div>
              <Button type="submit" variant="primary" loading={busy}>{busy ? t('Sending code…') : t('Send code by SMS')}</Button>
            </form>
          )}

          {step === 'code' && (
            <form onSubmit={(e) => { e.preventDefault(); checkCode(code); }} className="space-y-4">
              <label htmlFor="reset-code" className="sr-only">{t('Code from SMS')}</label>
              <input id="reset-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
                     placeholder="••••••" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                     className={`${inputCls} text-center text-[22px] tracking-[0.5em] placeholder:tracking-normal placeholder:text-[16px]`} />
              <Button type="submit" variant="primary" loading={busy} disabled={code.length !== 6}>{busy ? t('Checking…') : t('Check code')}</Button>
              <div className="flex justify-between text-[14px] text-secondary">
                <button type="button" onClick={() => { sms.current?.dispose(); sms.current = null; setStep('phone'); setError(''); }}
                        className="underline underline-offset-2 min-h-[44px]">{t('Change number')}</button>
                <button type="button" onClick={resend} disabled={cooldown > 0 || busy} className="disabled:opacity-50 min-h-[44px]">
                  {cooldown > 0 ? t('Resend code in {seconds}s', { seconds: cooldown }) : t('Resend code')}
                </button>
              </div>
            </form>
          )}

          {step === 'password' && (
            <form onSubmit={save} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="new-password" className="block text-[14px] font-semibold text-secondary">{t('New password')}</label>
                <input id="new-password" type="password" autoComplete="new-password" required
                       value={password} onChange={e => setPassword(e.target.value)} className={inputCls} placeholder="••••••••" />
                <p className="text-xs text-tertiary">{t('At least 8 characters, with letters and numbers.')}</p>
              </div>
              <div className="space-y-2">
                <label htmlFor="repeat-password" className="block text-[14px] font-semibold text-secondary">{t('Type it again')}</label>
                <input id="repeat-password" type="password" autoComplete="new-password" required
                       value={repeat} onChange={e => setRepeat(e.target.value)} className={inputCls} placeholder="••••••••" />
              </div>
              <Button type="submit" variant="primary" loading={busy}>{busy ? t('Saving…') : t('Save new password')}</Button>
            </form>
          )}

          {step === 'email' && (
            <form onSubmit={emailLink} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="reset-email" className="block text-[14px] font-semibold text-secondary">{t('Email')}</label>
                <input id="reset-email" type="email" autoComplete="email" required
                       value={mail} onChange={e => setMail(e.target.value)} className={inputCls} placeholder="you@example.com" />
              </div>
              <Button type="submit" variant="primary" loading={busy}>{busy ? t('Sending…') : t('Send reset link')}</Button>
            </form>
          )}
          {/* Invisible reCAPTCHA that Firebase uses to stop SMS abuse (website only). */}
          <div id={`recaptcha-${captchaKey}`} key={captchaKey} />
        </motion.div>

        <motion.div variants={listItem} className="text-center space-y-2 text-[15px] font-medium text-secondary">
          {(step === 'phone' || step === 'code') && (
            <button type="button" onClick={() => { sms.current?.dispose(); sms.current = null; setError(''); setStep('email'); }}
                    className="underline underline-offset-2 min-h-[44px]">{t('Email me a reset link instead')}</button>
          )}
          {step === 'email' && (
            <button type="button" onClick={() => { setError(''); setInfo(''); setStep('phone'); }}
                    className="underline underline-offset-2 min-h-[44px]">{t('Use an SMS code instead')}</button>
          )}
          <p>
            {tRich('Remembered it? <a>Sign in</a>', { a: c => <Link href="/login" className="text-fg font-semibold underline underline-offset-2">{c}</Link> })}
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
}
