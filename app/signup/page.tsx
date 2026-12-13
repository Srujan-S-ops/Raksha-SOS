"use client";

import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, updateProfile, sendEmailVerification } from 'firebase/auth';
import { ref, set } from 'firebase/database';
import { auth, db } from '@/lib/firebase';
import { friendlyAuthError, passwordProblem, indianMobile, PENDING_PHONE_KEY } from '@/lib/authErrors';
import RakshaLogo from '@/components/RakshaLogo';
import { motion } from 'motion/react';
import { Button, Notice, inputCls } from '@/components/ui';
import { list, listItem } from '@/lib/motion';
import Link from 'next/link';
import ConsentChecklist from '@/components/ConsentChecklist';
import { useLegalReader } from '@/components/legal/LegalReader';
import { CONSENT_ORDER, NO_CONSENT, allGiven, recordConsent, type ConsentChoices } from '@/lib/consent';

/**
 * What's typed here, kept for this session in case the app is closed or reloaded midway.
 * Never the password. (Reading a legal document doesn't leave the page, so nothing is lost then.)
 */
const DRAFT_KEY = 'signupDraft';
type Draft = { name: string; email: string; phone: string; consent: ConsentChoices };

function readDraft(): Draft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
    if (!d || typeof d.name !== 'string' || typeof d.email !== 'string' || typeof d.phone !== 'string') return null;
    const consent = { ...NO_CONSENT };
    for (const key of CONSENT_ORDER) consent[key] = d.consent?.[key] === true;
    return { name: d.name, email: d.email, phone: d.phone, consent };
  } catch {
    return null; // storage blocked or unreadable: start with an empty form
  }
}

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState<ConsentChoices>(NO_CONSENT);
  const agreed = allGiven(consent);
  const router = useRouter();
  const legal = useLegalReader();

  // Restore the draft once the page has mounted (the pre-rendered form starts empty), then keep it current.
  const [draftRead, setDraftRead] = useState(false);
  useEffect(() => {
    const draft = readDraft();
    /* eslint-disable react-hooks/set-state-in-effect -- one-time restore from this session's draft */
    if (draft) {
      setName(draft.name);
      setEmail(draft.email);
      setPhone(draft.phone);
      setConsent(draft.consent);
    }
    setDraftRead(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (!draftRead) return;
    const draft: Draft = { name, email, phone, consent };
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage blocked: the form just isn't kept */ }
  }, [draftRead, name, email, phone, consent]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!agreed) {
      setError(t('Please give every confirmation below to create your account.'));
      return;
    }
    setLoading(true);

    const cleanName = name.trim().slice(0, 60);
    if (!cleanName) {
      setError(t('Please enter your name.'));
      setLoading(false);
      return;
    }
    const mobile = indianMobile(phone);
    if (!mobile) {
      setError(t('Enter a valid 10-digit Indian mobile number.'));
      setLoading(false);
      return;
    }
    const pwIssue = passwordProblem(password);
    if (pwIssue) {
      setError(pwIssue);
      setLoading(false);
      return;
    }

    try {
      const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(user, { displayName: cleanName });
      // Only the name is stored in the database; email stays in Firebase Auth.
      await set(ref(db, `users/${user.uid}/profile`), { name: cleanName });
      // Record of consent (each confirmation, document versions, server time), required by the DPDP Act.
      // Kept on the phone first; normally in the database within a moment, otherwise sent when back online.
      const { synced } = await recordConsent(user.uid, consent);
      await Promise.race([synced, new Promise(r => setTimeout(r, 8000))]);
      sendEmailVerification(user).catch(() => { /* can be resent from /verify */ });
      // The number is confirmed by SMS on the next screen.
      try {
        sessionStorage.setItem(PENDING_PHONE_KEY, mobile);
        sessionStorage.removeItem(DRAFT_KEY); // the account exists now
      } catch { /* storage blocked: the number is typed again there */ }
      router.replace('/verify');
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen px-5 justify-center pt-safe pb-safe">
      <motion.div className="w-full max-w-sm mx-auto space-y-7 py-10" variants={list} initial="hidden" animate="show">
        <motion.div variants={listItem} className="text-center flex flex-col items-center">
          <span className="w-[72px] h-[72px] rounded-[22px] glass-elevated flex items-center justify-center mb-5">
            <RakshaLogo className="w-10 h-10 text-sos" />
          </span>
          <h1 className="t-title">{t('Create your account')}</h1>
          <p className="text-secondary font-medium mt-1.5">{t('Set up Raksha in under a minute.')}</p>
        </motion.div>

        {error && (
          <Notice tone="sos" role="alert">{error}</Notice>
        )}

        <motion.form variants={listItem} onSubmit={handleSignUp} className="glass rounded-[28px] p-5 space-y-5">
          <div className="space-y-2">
            <label htmlFor="name" className="block text-[14px] font-semibold text-secondary">{t('Full name')}</label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              maxLength={60}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
              placeholder={t('Jane Doe')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="block text-[14px] font-semibold text-secondary">{t('Email')}</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="phone" className="block text-[14px] font-semibold text-secondary">{t('Mobile number')}</label>
            <div className="flex items-center gap-2">
              <span className="field rounded-2xl px-3.5 py-3.5 text-[16px] text-secondary">+91</span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={16}
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputCls}
                placeholder="98765 43210"
              />
            </div>
            <p className="text-xs text-tertiary">{t('We\'ll send a code by SMS to confirm it. Your number is never shown to other users.')}</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-[14px] font-semibold text-secondary">{t('Password')}</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              placeholder="••••••••"
              minLength={8}
            />
            <p className="text-xs text-tertiary">{t('At least 8 characters, with letters and numbers.')}</p>
          </div>

          <ConsentChecklist value={consent} onChange={setConsent} onRead={legal.open} />

          <Button type="submit" variant="primary" loading={loading} disabled={!agreed}>
            {loading ? t('Creating account…') : t('Create account')}
          </Button>
        </motion.form>

        <motion.p variants={listItem} className="t-caption text-tertiary text-center">
          {t('Raksha is not an emergency service: in danger, call 112. Your location is shared only during an alert or safe walk, and only with contacts you approve.')}{' '}
          <button type="button" onClick={() => legal.open('terms')} className="underline underline-offset-2">{t('Legal documents')}</button>
        </motion.p>

        <motion.p variants={listItem} className="text-center text-secondary font-medium">
          {tRich('Already have an account? <a>Sign in</a>', { a: c => <Link href="/login" className="text-fg font-semibold underline underline-offset-2">{c}</Link> })}
        </motion.p>
      </motion.div>
      {legal.reader}
    </div>
  );
}
