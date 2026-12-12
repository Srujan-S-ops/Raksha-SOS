"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, sendEmailVerification } from 'firebase/auth';
import { MailCheck, MailWarning, Trash2 } from 'lucide-react';
import { deleteAccount } from '@/lib/account';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { friendlyAuthError, passwordProblem } from '@/lib/authErrors';
import { PageHeader, Card, SectionTitle, Button } from '@/components/ui';

const inputCls = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-rose-500';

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

  // Delete account
  const [showDelete, setShowDelete] = useState(false);
  const [deletePw, setDeletePw] = useState('');
  const [deleteWord, setDeleteWord] = useState('');
  const [deleteMsg, setDeleteMsg] = useState('');
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteMsg('');
    setDeleting(true);
    try {
      await deleteAccount(deletePw);
      router.replace('/login');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      console.warn('Account deletion failed:', code || err);
      setDeleteMsg(code === 'auth/invalid-credential' || code === 'auth/wrong-password'
        ? 'Your password is incorrect.'
        : 'Could not delete your account. Check your connection and try again.');
      setDeleting(false);
    }
  };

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
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <PageHeader title="Edit profile" back />
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-8">

        <form onSubmit={saveName}>
          <SectionTitle>Your name</SectionTitle>
          <Card className="p-4 space-y-3">
            <label htmlFor="name" className="sr-only">Name</label>
            <input id="name" value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" className={inputCls} required />
            <p className="text-xs text-slate-500">This is what your contacts see when you send an alert.</p>
            {nameMsg && <p className={`text-sm ${nameMsg.ok ? 'text-emerald-400' : 'text-red-300'}`}>{nameMsg.text}</p>}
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
              <p className="text-emerald-400 text-sm flex items-center gap-1.5 mt-1"><MailCheck className="w-4 h-4" /> Verified</p>
            ) : (
              <button onClick={resend} disabled={verifySent} className="text-amber-400 text-sm flex items-center gap-1.5 mt-1 disabled:opacity-70">
                <MailWarning className="w-4 h-4" />
                {verifySent ? 'Link sent. Check your inbox, then reopen the app.' : 'Not verified. Send verification link'}
              </button>
            )}
          </Card>
        </section>

        <form onSubmit={savePassword}>
          <SectionTitle>Change password</SectionTitle>
          <Card className="p-4 space-y-3">
            <label htmlFor="cur" className="text-sm text-slate-400">Current password</label>
            <input id="cur" type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} autoComplete="current-password" className={inputCls} required />
            <label htmlFor="new" className="text-sm text-slate-400">New password</label>
            <input id="new" type="password" value={newPw} onChange={e => setNewPw(e.target.value)} autoComplete="new-password" minLength={8} className={inputCls} required />
            <p className="text-xs text-slate-500">At least 8 characters, with letters and numbers.</p>
            {pwMsg && <p className={`text-sm ${pwMsg.ok ? 'text-emerald-400' : 'text-red-300'}`}>{pwMsg.text}</p>}
            <Button type="submit" variant="secondary" disabled={savingPw || !currentPw || !newPw}>
              {savingPw ? 'Changing…' : 'Change password'}
            </Button>
          </Card>
        </form>

        <section>
          <SectionTitle>Danger zone</SectionTitle>
          {!showDelete ? (
            <Button variant="danger" onClick={() => setShowDelete(true)}><Trash2 className="w-4 h-4" /> Delete my account</Button>
          ) : (
            <form onSubmit={confirmDelete}>
              <Card className="p-4 space-y-3 border-red-900/60">
                <p className="text-sm text-slate-300 leading-relaxed">
                  This permanently deletes your account, contacts, inbox, alerts and evidence clips. Your contacts will stop receiving your alerts.
                  <b className="text-white"> This cannot be undone.</b>
                </p>
                <label htmlFor="del-pw" className="text-sm text-slate-400">Your password</label>
                <input id="del-pw" type="password" value={deletePw} onChange={e => setDeletePw(e.target.value)} autoComplete="current-password" className={inputCls} required />
                <label htmlFor="del-word" className="text-sm text-slate-400">Type DELETE to confirm</label>
                <input id="del-word" value={deleteWord} onChange={e => setDeleteWord(e.target.value)} autoCapitalize="characters" className={inputCls} required />
                {deleteMsg && <p role="alert" className="text-sm text-red-300">{deleteMsg}</p>}
                <Button type="submit" variant="danger" disabled={deleting || !deletePw || deleteWord.trim().toUpperCase() !== 'DELETE'}>
                  {deleting ? 'Deleting…' : 'Permanently delete account'}
                </Button>
                <Button type="button" variant="secondary" onClick={() => { setShowDelete(false); setDeletePw(''); setDeleteWord(''); setDeleteMsg(''); }}>
                  Cancel
                </Button>
              </Card>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
