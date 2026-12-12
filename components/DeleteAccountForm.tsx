"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { deleteAccount } from '@/lib/account';
import { Button, Card, inputCls } from '@/components/ui';

/**
 * In-app account deletion (Google Play and the DPDP Act require it to be reachable in the app).
 * Used on Profile → Edit, and on /verify so an account that never finished verifying can still delete itself.
 * `compact` shows a quiet text link instead of the red button until opened.
 */
export default function DeleteAccountForm({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [msg, setMsg] = useState('');
  const [deleting, setDeleting] = useState(false);

  const close = () => { setOpen(false); setPassword(''); setWord(''); setMsg(''); };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setDeleting(true);
    try {
      await deleteAccount(password);
      router.replace('/login');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      console.warn('Account deletion failed:', code || err);
      setMsg(code === 'auth/invalid-credential' || code === 'auth/wrong-password'
        ? 'Your password is incorrect.'
        : 'Could not delete your account. Check your connection and try again.');
      setDeleting(false);
    }
  };

  if (!open) {
    return compact
      ? <button type="button" onClick={() => setOpen(true)} className="underline underline-offset-2 text-secondary">Delete this account</button>
      : <Button variant="danger" onClick={() => setOpen(true)}><Trash2 className="w-4 h-4" /> Delete my account</Button>;
  }

  return (
    <form onSubmit={confirm} className="text-left">
      <Card className="p-4 space-y-3 border-sos/30">
        <p className="text-sm text-secondary leading-relaxed">
          This permanently deletes your account, your verified mobile number, contacts, inbox, alerts and evidence clips. Your contacts will stop receiving your alerts.
          <b className="text-fg"> This cannot be undone.</b>
        </p>
        <label htmlFor="del-pw" className="text-sm text-secondary">Your password</label>
        <input id="del-pw" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" className={inputCls} required />
        <label htmlFor="del-word" className="text-sm text-secondary">Type DELETE to confirm</label>
        <input id="del-word" value={word} onChange={e => setWord(e.target.value)} autoCapitalize="characters" className={inputCls} required />
        {msg && <p role="alert" className="text-sm text-sos">{msg}</p>}
        <Button type="submit" variant="danger" disabled={deleting || !password || word.trim().toUpperCase() !== 'DELETE'}>
          {deleting ? 'Deleting…' : 'Permanently delete account'}
        </Button>
        <Button type="button" variant="secondary" onClick={close}>Cancel</Button>
      </Card>
    </form>
  );
}
