"use client";

import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useState } from 'react';
import Link from 'next/link';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Mail } from 'lucide-react';
import { motion } from 'motion/react';
import { auth } from '@/lib/firebase';
import { Button, Notice, inputCls } from '@/components/ui';
import { list, listItem } from '@/lib/motion';

/**
 * Forgotten password: a link emailed to the account's address. Only that link can set a new password.
 * There is deliberately no SMS route: a code to the phone alone would let anyone who takes over the
 * number (a SIM swap) take the account too (S-05 in audit/SECURITY_REVIEW_2026-12-13.md).
 */
export default function ForgotPassword() {
  const [mail, setMail] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="flex flex-col min-h-screen px-5 justify-center pt-safe pb-safe">
      <motion.div className="w-full max-w-sm mx-auto space-y-7 py-10" variants={list} initial="hidden" animate="show">
        <motion.div variants={listItem} className="text-center flex flex-col items-center">
          <span className="w-[72px] h-[72px] rounded-[22px] glass-elevated flex items-center justify-center mb-5">
            <Mail className="w-9 h-9 text-sos" aria-hidden />
          </span>
          <h1 className="t-title">{t('Reset your password')}</h1>
          <p className="text-secondary font-medium mt-1.5">{t('We’ll email you a link to choose a new password.')}</p>
        </motion.div>

        {error && <Notice tone="sos" role="alert">{error}</Notice>}
        {info && <Notice tone="safe" role="status">{info}</Notice>}

        <motion.div variants={listItem} className="glass rounded-[28px] p-5 space-y-4">
          <form onSubmit={emailLink} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="reset-email" className="block text-[14px] font-semibold text-secondary">{t('Email')}</label>
              <input id="reset-email" type="email" autoComplete="email" required
                     value={mail} onChange={e => setMail(e.target.value)} className={inputCls} placeholder="you@example.com" />
            </div>
            <Button type="submit" variant="primary" loading={busy}>{busy ? t('Sending…') : t('Send reset link')}</Button>
          </form>
        </motion.div>

        <motion.div variants={listItem} className="text-center space-y-2 text-[15px] font-medium text-secondary">
          <p>
            {tRich('Remembered it? <a>Sign in</a>', { a: c => <Link href="/login" className="text-fg font-semibold underline underline-offset-2">{c}</Link> })}
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
}
