"use client";
import { PageHeader } from '@/components/ui';
import React, { useState } from 'react';
import { useAppStore, isValidSafetyId } from '@/lib/Store';
import { UserPlus, Trash2, Copy, Check, Clock, ShieldCheck, UserCheck, X, HeartHandshake, Ban } from 'lucide-react';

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <PageHeader title="Trusted contacts" subtitle="Who gets your alerts, and who you watch over." />
      <div className="max-w-lg mx-auto px-4 pt-2 space-y-6">

      {/* Incoming requests */}
      {contactRequests.length > 0 && (
        <section className="mb-8">
          <h2 className="text-slate-400 uppercase text-xs font-bold tracking-wider mb-3">Requests for you</h2>
          <div className="flex flex-col gap-3">
            {contactRequests.map(r => (
              <div key={r.fromUid} className="bg-slate-900 border border-amber-500/40 p-4 rounded-2xl">
                <p className="text-white font-semibold">{r.fromName}</p>
                <p className="text-slate-400 text-sm mt-1">
                  wants you as a trusted contact. If you accept, you will receive their SOS alerts and live location during an emergency.
                </p>
                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => acceptContactRequest(r)}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 py-2.5 rounded-xl font-semibold flex items-center justify-center gap-2"
                  >
                    <UserCheck className="w-4 h-4" /> Accept
                  </button>
                  <button
                    onClick={() => declineContactRequest(r.fromUid)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 py-2.5 rounded-xl font-semibold flex items-center justify-center gap-2"
                  >
                    <X className="w-4 h-4" /> Decline
                  </button>
                </div>
                <button
                  onClick={() => confirmThen(`Block ${r.fromName}? They won't be able to send you requests again.`, () => blockUser(r.fromUid, r.fromName))}
                  className="mt-3 w-full text-sm text-red-300 hover:text-red-200 flex items-center justify-center gap-1.5"
                >
                  <Ban className="w-4 h-4" /> Don&apos;t know them? Block
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Share ID */}
      <section className="bg-slate-900 border border-slate-800 p-5 rounded-2xl mb-8 text-center">
        <p className="text-slate-400 text-sm font-medium mb-2">Your Safety ID</p>
        <code className="block bg-slate-950 px-4 py-3 rounded-xl border border-slate-800 text-rose-400 font-mono text-sm break-all select-all mb-3">
          {userId || 'Loading...'}
        </code>
        <button
          onClick={handleCopyId}
          className="bg-slate-800 hover:bg-slate-700 w-full py-3 rounded-xl text-sm font-semibold transition flex justify-center items-center gap-2"
        >
          {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied' : 'Copy ID'}
        </button>
        <p className="text-slate-500 text-xs mt-3">Only share this with people you trust. Nobody can alert you unless you accept their request.</p>
      </section>

      {/* Add contact */}
      <form onSubmit={handleAdd} className="bg-slate-900 border border-slate-800 p-5 rounded-2xl mb-8">
        <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-rose-500" />
          Add a trusted contact
        </h2>

        {error && <p role="alert" className="mb-3 text-sm text-red-300 bg-red-950/40 border border-red-800 rounded-xl p-3">{error}</p>}
        {notice && <p className="mb-3 text-sm text-emerald-300 bg-emerald-950/40 border border-emerald-800 rounded-xl p-3">{notice}</p>}

        <div className="flex flex-col gap-3">
          <label className="sr-only" htmlFor="friendId">Their Safety ID</label>
          <input
            id="friendId"
            type="text"
            inputMode="text"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Their Safety ID"
            value={friendId}
            onChange={(e) => setFriendId(e.target.value)}
            maxLength={64}
            className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500"
            required
          />
          <label className="sr-only" htmlFor="nickname">Name</label>
          <input
            id="nickname"
            type="text"
            placeholder="Name (e.g. Mom)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500"
            required
          />
          <label className="sr-only" htmlFor="phone">Phone number</label>
          <input
            id="phone"
            type="tel"
            placeholder="Phone (optional, for SMS backup)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={20}
            pattern="[+0-9 ()\-]*"
            className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            disabled={busy || !name.trim() || !friendId.trim()}
            className="bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 mt-1 rounded-xl transition"
          >
            {busy ? 'Sending...' : 'Send request'}
          </button>
        </div>
      </form>

      {/* My contacts */}
      <section className="mb-8">
        <h2 className="text-slate-400 uppercase text-xs font-bold tracking-wider mb-3">
          Who gets my alerts ({contacts.length})
        </h2>
        {contacts.length === 0 ? (
          <p className="text-center py-8 text-slate-500 bg-slate-900/50 rounded-2xl border border-slate-800 border-dashed">
            No contacts yet.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {contacts.map(c => (
              <div key={c.id} className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">{c.name}</p>
                  {c.status === 'accepted' ? (
                    <p className="text-emerald-400 text-xs mt-1 flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Accepted, will receive alerts</p>
                  ) : (
                    <p className="text-amber-400 text-xs mt-1 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Waiting for them to accept</p>
                  )}
                  {c.phone && <p className="text-slate-500 text-xs mt-1">{c.phone}</p>}
                </div>
                <button
                  onClick={() => confirmThen(`Remove ${c.name}? They will stop receiving your alerts.`, () => removeContact(c.id))}
                  className="bg-red-950/30 text-red-400 hover:bg-red-900/50 p-3 rounded-xl transition flex-shrink-0"
                  aria-label={`Remove ${c.name}`}
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* People I protect */}
      <section>
        <h2 className="text-slate-400 uppercase text-xs font-bold tracking-wider mb-3 flex items-center gap-2">
          <HeartHandshake className="w-4 h-4" /> People I watch over ({protectedPeople.length})
        </h2>
        {protectedPeople.length === 0 ? (
          <p className="text-slate-500 text-sm">When you accept someone&apos;s request, they appear here. You can stop receiving their alerts at any time.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {protectedPeople.map(p => (
              <div key={p.uid} className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex items-center justify-between gap-4">
                <p className="font-semibold text-white truncate">{p.name}</p>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => confirmThen(`Stop receiving alerts from ${p.name}?`, () => revokeProtection(p.uid))}
                    className="text-sm text-slate-300 bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-xl"
                  >
                    Remove
                  </button>
                  <button
                    onClick={() => confirmThen(`Block ${p.name}? They will stop reaching you and can't send new requests.`, () => blockUser(p.uid, p.name))}
                    aria-label={`Block ${p.name}`}
                    className="text-sm text-red-300 bg-red-950/30 hover:bg-red-900/40 px-3 py-2 rounded-xl"
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {blockedPeople.length > 0 && (
        <section>
          <h2 className="text-slate-400 uppercase text-xs font-bold tracking-wider mb-3 flex items-center gap-2">
            <Ban className="w-4 h-4" /> Blocked ({blockedPeople.length})
          </h2>
          <div className="flex flex-col gap-3">
            {blockedPeople.map(b => (
              <div key={b.uid} className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex items-center justify-between gap-4">
                <p className="text-slate-300 truncate">{b.name}</p>
                <button onClick={() => unblockUser(b.uid)} className="text-sm text-slate-300 bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-xl shrink-0">
                  Unblock
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      </div>
    </div>
  );
}
