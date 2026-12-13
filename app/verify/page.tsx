"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendEmailVerification } from 'firebase/auth';
import { Mail } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { friendlyAuthError } from '@/lib/authErrors';
import { Button, Card, Notice } from '@/components/ui';
import RakshaLogo from '@/components/RakshaLogo';
import DeleteAccountForm from '@/components/DeleteAccountForm';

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

/**
 * New accounts confirm their email (link) here before using Raksha. The route guard in the store keeps
 * unverified accounts on this page. Phone numbers are not verified: an SMS costs money on every sign-up,
 * and nobody receives your alerts unless they accept your request in their own account.
 */
export default function VerifyPage() {
  const router = useRouter();
  const { userId, authReady, emailVerified, refreshAuthUser, logout } = useAppStore();
  const email = auth.currentUser?.email ?? '';

  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{ tone: 'sos' | 'safe' | 'info'; text: string } | null>(null);
  const [mailCooldown, setMailCooldown] = useCooldown();

  useEffect(() => {
    if (!authReady) return;
    if (!userId) router.replace('/login');
    else if (emailVerified) router.replace('/');
  }, [authReady, userId, emailVerified, router]);

  // Coming back from the email app: check whether the link was opened.
  useEffect(() => {
    if (emailVerified) return;
    const onVisible = () => { if (document.visibilityState === 'visible') refreshAuthUser().catch(() => {}); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [emailVerified, refreshAuthUser]);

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

  return (
    <div className="min-h-screen pt-safe pb-page">
      <div className="max-w-sm mx-auto px-5 pt-10 space-y-6">
        <div className="text-center">
          <RakshaLogo className="w-12 h-12 text-sos mx-auto mb-4" />
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.025em]">{t('Verify your account')}</h1>
          <p className="text-secondary text-[15px] mt-1.5">{t('So your contacts know alerts really come from you.')}</p>
        </div>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-ink text-on-ink"><Mail className="w-4 h-4" /></span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[16px]">{t('Email')}</p>
              <p className={`text-[13px] truncate ${emailVerified ? 'text-safe' : 'text-secondary'}`}>{emailVerified ? t('{email} verified', { email }) : email}</p>
            </div>
          </div>

          {!emailVerified && (
            <div className="mt-4 space-y-3">
              <p className="text-[14px] text-secondary leading-snug">{t('We emailed you a verification link. Open it, then come back here.')}</p>
              {emailMsg && <Notice tone={emailMsg.tone} role={emailMsg.tone === 'sos' ? 'alert' : undefined}>{emailMsg.text}</Notice>}
              <Button onClick={checkEmail} disabled={emailBusy}>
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
