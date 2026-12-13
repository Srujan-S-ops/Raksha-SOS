"use client";
import { Screen, PageHeader, Content, Card, SectionTitle, Button, Notice, inputCls } from '@/components/ui';
import React, { useEffect, useState } from 'react';
import { useAppStore, isValidSafetyId } from '@/lib/Store';
import { useConfirmIdentity } from '@/components/ConfirmIdentity';
import { UserPlus, Trash2, Copy, Check, Clock, Fingerprint, ShieldCheck, UserCheck, X, HeartHandshake, Ban } from 'lucide-react';

export default function ContactsPage() {
  const {
    userId, contacts, addContact, removeContact,
    contactRequests, acceptContactRequest, declineContactRequest,
    protectedPeople, revokeProtection, blockedPeople, blockUser, unblockUser,
  } = useAppStore();
  const [name, setName] = useState('');
  const [friendId, setFriendId] = useState('');
  const [phone, setPhone] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const { confirm, sheet } = useConfirmIdentity();

  // Shown only after the owner confirms it's them; hidden again on leaving the screen or after a minute.
  const [idShown, setIdShown] = useState(false);
  const [revealing, setRevealing] = useState(false);
  useEffect(() => {
    if (!idShown) return;
    const t = setTimeout(() => setIdShown(false), 60_000);
    return () => clearTimeout(t);
  }, [idShown]);
  const handleShowId = async () => {
    setRevealing(true);
    const ok = await confirm('Show your Safety ID, so you can copy it.');
    setRevealing(false);
    if (ok) setIdShown(true);
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy. Long-press the ID to copy it manually.');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const id = friendId.trim();
    if (!isValidSafetyId(id)) {
      setError('That Safety ID does not look right. Ask your contact to copy it from their Contacts screen.');
      return;
    }
    if (contacts.some(c => c.id === id)) {
      setError('This person is already in your contacts.');
      return;
    }
    setBusy(true);
    // A trusted contact gets your live location, so the phone's owner must confirm: someone else
    // holding the unlocked phone could otherwise add themselves.
    const who = name.trim() || 'This person';
    if (!(await confirm(`${who} will get your alerts and live location once they accept.`))) {
      setBusy(false);
      return;
    }
    try {
      await addContact({ id, name, phone });
      setNotice(`Request sent. ${name.trim()} must open Raksha and accept before they receive your alerts.`);
      setName('');
      setFriendId('');
      setPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add contact. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const confirmThen = (message: string, action: () => void) => {
    if (window.confirm(message)) action();
  };

  const initial = (n: string) => (n || '?').trim().charAt(0).toUpperCase();

  return (
    <Screen>
      <PageHeader title="Trusted contacts" subtitle="Who gets your alerts, and who you watch over." />
      <Content>

      {/* Incoming requests */}
      {contactRequests.length > 0 && (
        <section>
          <SectionTitle>Requests for you</SectionTitle>
          <div className="space-y-3">
            {contactRequests.map(r => (
              <Card key={r.fromUid} className="p-4">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-info/12 text-info flex items-center justify-center font-semibold">{initial(r.fromName)}</span>
                  <p className="font-semibold text-[16px] flex-1 min-w-0 truncate">{r.fromName}</p>
                </div>
                <p className="text-secondary text-[14px] mt-2 leading-snug">
                  Wants you as a trusted contact. If you accept, you&apos;ll receive their SOS alerts and live location during an emergency.
                </p>
                <div className="flex gap-2 mt-4">
                  <Button size="md" variant="primary" onClick={() => acceptContactRequest(r)}><UserCheck className="w-4 h-4" /> Accept</Button>
                  <Button size="md" variant="secondary" onClick={() => declineContactRequest(r.fromUid)}><X className="w-4 h-4" /> Decline</Button>
                </div>
                <button
                  onClick={() => confirmThen(`Block ${r.fromName}? They won't be able to send you requests again.`, () => blockUser(r.fromUid, r.fromName))}
                  className="mt-3 w-full text-[14px] text-sos font-medium flex items-center justify-center gap-1.5 py-1"
                >
                  <Ban className="w-4 h-4" /> Don&apos;t know them? Block
                </button>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Share ID: hidden until the phone's owner confirms it's them */}
      <section aria-label="Your Safety ID">
        <SectionTitle>Your Safety ID</SectionTitle>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            {idShown ? (
              <code className="flex-1 min-w-0 font-mono text-[14px] break-all select-all">{userId}</code>
            ) : (
              <span className="flex-1 min-w-0 font-mono text-[18px] tracking-[0.15em] text-tertiary select-none" aria-label="Hidden">••••••••••••</span>
            )}
            {idShown ? (
              <button
                onClick={handleCopyId}
                className="shrink-0 chip px-3.5 py-2 rounded-full text-[14px] font-semibold flex items-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4 text-safe" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            ) : (
              <button
                onClick={handleShowId}
                disabled={!userId || revealing}
                className="shrink-0 chip px-3.5 py-2 rounded-full text-[14px] font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Fingerprint className="w-4 h-4" /> View
              </button>
            )}
          </div>
          <p className="text-tertiary text-[13px] mt-3 leading-snug">
            {idShown
              ? 'Only share this with people you trust. Nobody can alert you unless you accept their request.'
              : 'Hidden so nobody else holding your phone can copy it. View asks for your fingerprint, face or screen lock.'}
          </p>
        </Card>
      </section>

      {/* Add contact */}
      <section>
        <SectionTitle>Add a trusted contact</SectionTitle>
        <form onSubmit={handleAdd}>
          <Card className="p-4 space-y-3">
            {error && <Notice tone="sos" role="alert">{error}</Notice>}
            {notice && <Notice tone="safe">{notice}</Notice>}

            <label className="sr-only" htmlFor="friendId">Their Safety ID</label>
            <input id="friendId" type="text" inputMode="text" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              placeholder="Their Safety ID" value={friendId} onChange={(e) => setFriendId(e.target.value)} maxLength={64}
              className={inputCls} required />
            <label className="sr-only" htmlFor="nickname">Name</label>
            <input id="nickname" type="text" placeholder="Name (e.g. Mom)" value={name} onChange={(e) => setName(e.target.value)}
              maxLength={60} className={inputCls} required />
            <label className="sr-only" htmlFor="phone">Phone number</label>
            <input id="phone" type="tel" placeholder="Phone (optional, for SMS backup)" value={phone} onChange={(e) => setPhone(e.target.value)}
              maxLength={20} pattern="[+0-9 ()\-]*" className={inputCls} />
            <Button type="submit" disabled={busy || !userId || !name.trim() || !friendId.trim()}>
              <UserPlus className="w-[18px] h-[18px]" /> {busy ? 'Sending…' : 'Send request'}
            </Button>
          </Card>
        </form>
      </section>

      {/* My contacts */}
      <section>
        <SectionTitle>Who gets my alerts ({contacts.length})</SectionTitle>
        {contacts.length === 0 ? (
          <Card className="px-6 py-10 text-center">
            <p className="font-medium">No contacts yet</p>
            <p className="text-secondary text-[14px] mt-1">Add someone above. They&apos;ll get your alerts once they accept.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden [&>*+*]:border-t [&>*+*]:border-line">
            {contacts.map(c => (
              <div key={c.id} className="px-4 py-3 flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-fill flex items-center justify-center font-semibold shrink-0">{initial(c.name)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[15px] truncate">{c.name}</p>
                  {c.status === 'accepted' ? (
                    <p className="text-safe text-[13px] flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Accepted, will receive alerts</p>
                  ) : (
                    <p className="text-warn text-[13px] flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Waiting for them to accept</p>
                  )}
                  {c.phone && <p className="text-tertiary text-[13px]">{c.phone}</p>}
                </div>
                <button
                  onClick={() => confirmThen(`Remove ${c.name}? They will stop receiving your alerts.`, () => removeContact(c.id))}
                  className="w-10 h-10 rounded-full text-tertiary hover:text-sos hover:bg-sos/10 flex items-center justify-center shrink-0"
                  aria-label={`Remove ${c.name}`}
                >
                  <Trash2 className="w-[18px] h-[18px]" />
                </button>
              </div>
            ))}
          </Card>
        )}
      </section>

      {/* People I protect */}
      <section>
        <SectionTitle>People I watch over ({protectedPeople.length})</SectionTitle>
        {protectedPeople.length === 0 ? (
          <p className="text-tertiary text-[14px] px-1 leading-snug">When you accept someone&apos;s request, they appear here. You can stop receiving their alerts at any time.</p>
        ) : (
          <Card className="overflow-hidden [&>*+*]:border-t [&>*+*]:border-line">
            {protectedPeople.map(p => (
              <div key={p.uid} className="px-4 py-3 flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-safe/12 text-safe flex items-center justify-center shrink-0"><HeartHandshake className="w-[18px] h-[18px]" /></span>
                <p className="font-medium text-[15px] truncate flex-1">{p.name}</p>
                <button
                  onClick={() => confirmThen(`Stop receiving alerts from ${p.name}?`, () => revokeProtection(p.uid))}
                  className="text-[14px] font-medium chip px-3 py-1.5 rounded-full"
                >
                  Remove
                </button>
                <button
                  onClick={() => confirmThen(`Block ${p.name}? They will stop reaching you and can't send new requests.`, () => blockUser(p.uid, p.name))}
                  aria-label={`Block ${p.name}`}
                  className="w-9 h-9 rounded-full text-sos hover:bg-sos/10 flex items-center justify-center"
                >
                  <Ban className="w-4 h-4" />
                </button>
              </div>
            ))}
          </Card>
        )}
      </section>

      {blockedPeople.length > 0 && (
        <section>
          <SectionTitle>Blocked ({blockedPeople.length})</SectionTitle>
          <Card className="overflow-hidden [&>*+*]:border-t [&>*+*]:border-line">
            {blockedPeople.map(b => (
              <div key={b.uid} className="px-4 py-3 flex items-center justify-between gap-4">
                <p className="text-secondary truncate">{b.name}</p>
                <button onClick={() => unblockUser(b.uid)} className="text-[14px] font-medium chip px-3 py-1.5 rounded-full shrink-0">
                  Unblock
                </button>
              </div>
            ))}
          </Card>
        </section>
      )}
      </Content>
      {sheet}
    </Screen>
  );
}
