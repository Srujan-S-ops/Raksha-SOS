"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, sendEmailVerification } from 'firebase/auth';
import { MailCheck, MailWarning } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { friendlyAuthError, passwordProblem } from '@/lib/authErrors';
import { PageHeader, Card, SectionTitle, Button } from '@/components/ui';
import DeleteAccountForm from '@/components/DeleteAccountForm';

const inputCls = 'w-full field rounded-xl px-4 py-3 text-[16px]';

export default function EditProfilePage() {
  const router = useRouter();
  const { userName, updateName } = useAppStore();
  const user = auth.currentUser;

  // Name
  const [name, setName] = useState(userName);
  // The saved name can arrive after this screen opens (sign-in still loading): fill it in
  // unless the person has already started typing.
  const [seenName, setSeenName] = useState(userName);
  if (userName !== seenName) {
    setSeenName(userName);
    if (name === seenName) setName(userName);
  }
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingName, setSavingName] = useState(false);

  // Password
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [verifySent, setVerifySent] = useState(false);

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameMsg(null);
    setSavingName(true);
    try {
      await updateName(name);
      setNameMsg({ ok: true, text: 'Name updated.' });
      setTimeout(() => router.back(), 600);
    } catch (err) {
      setNameMsg({ ok: false, text: err instanceof Error && err.message.startsWith('Please') ? err.message : 'Could not save. Check your connection.' });
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    const problem = passwordProblem(newPw);
    if (problem) return setPwMsg({ ok: false, text: problem });
    if (!user?.email) return;
    setSavingPw(true);
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPw));
      await updatePassword(user, newPw);
      setCurrentPw('');
      setNewPw('');
      setPwMsg({ ok: true, text: 'Password changed.' });
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      setPwMsg({
        ok: false,
        text: code === 'auth/invalid-credential' || code === 'auth/wrong-password'
          ? 'Your current password is incorrect.'
          : friendlyAuthError(err),
      });
    } finally {
      setSavingPw(false);
    }
  };

  const resend = async () => {
    if (!user) return;
    try { await sendEmailVerification(user); } catch { /* rate limited */ }
    setVerifySent(true);
  };

  return (
    <div className="min-h-screen pb-32">
      <PageHeader title="Edit profile" back />
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-8">

        <form onSubmit={saveName}>
          <SectionTitle>Your name</SectionTitle>
          <Card className="p-4 space-y-3">
            <label htmlFor="name" className="sr-only">Name</label>
            <input id="name" value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" className={inputCls} required />
            <p className="text-xs text-tertiary">This is what your contacts see when you send an alert.</p>
            {nameMsg && <p className={`text-sm ${nameMsg.ok ? 'text-safe' : 'text-sos'}`}>{nameMsg.text}</p>}
            <Button type="submit" disabled={savingName || !name.trim() || name.trim() === userName}>
              {savingName ? 'Saving…' : 'Save name'}
            </Button>
          </Card>
        </form>

        <section>
          <SectionTitle>Email</SectionTitle>
          <Card className="p-4">
            <p className="truncate">{user?.email}</p>
            {user?.emailVerified ? (
              <p className="text-safe text-sm flex items-center gap-1.5 mt-1"><MailCheck className="w-4 h-4" /> Verified</p>
            ) : (
              <button onClick={resend} disabled={verifySent} className="text-warn text-sm flex items-center gap-1.5 mt-1 disabled:opacity-70">
                <MailWarning className="w-4 h-4" />
                {verifySent ? 'Link sent. Check your inbox, then reopen the app.' : 'Not verified. Send verification link'}
              </button>
            )}
          </Card>
        </section>

        <form onSubmit={savePassword}>
          <SectionTitle>Change password</SectionTitle>
          <Card className="p-4 space-y-3">
            <label htmlFor="cur" className="text-sm text-secondary">Current password</label>
            <input id="cur" type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} autoComplete="current-password" className={inputCls} required />
            <label htmlFor="new" className="text-sm text-secondary">New password</label>
            <input id="new" type="password" value={newPw} onChange={e => setNewPw(e.target.value)} autoComplete="new-password" minLength={8} className={inputCls} required />
            <p className="text-xs text-tertiary">At least 8 characters, with letters and numbers.</p>
            {pwMsg && <p className={`text-sm ${pwMsg.ok ? 'text-safe' : 'text-sos'}`}>{pwMsg.text}</p>}
            <Button type="submit" variant="secondary" disabled={savingPw || !currentPw || !newPw}>
              {savingPw ? 'Changing…' : 'Change password'}
            </Button>
          </Card>
        </form>

        <section>
          <SectionTitle>Danger zone</SectionTitle>
          <DeleteAccountForm />
        </section>
      </div>
    </div>
  );
}
