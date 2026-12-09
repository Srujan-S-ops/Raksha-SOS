"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { sendEmailVerification } from 'firebase/auth';
import {
  ChevronRight, Copy, Check, Users, Inbox, MessageSquareText, Languages,
  LogOut, MailCheck, MailWarning, ShieldCheck, Calculator,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { languages } from '@/lib/i18n';
import BackButton from '@/components/BackButton';

type PermState = 'idle' | 'checking' | 'ready' | 'partial';

export default function ProfilePage() {
  const { userId, userName, contacts, contactRequests, language, setLanguage, logout } = useAppStore();
  const user = auth.currentUser;
  const [copied, setCopied] = useState(false);
  const [verifySent, setVerifySent] = useState(false);
  const [perm, setPerm] = useState<PermState>('idle');

  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const initials = (userName || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* user can long-press the ID instead */ }
  };

  const resendVerification = async () => {
    if (!user) return;
    try { await sendEmailVerification(user); } catch { /* rate limited */ }
    setVerifySent(true);
  };

  // Ask for permissions now, so a silent SOS later never shows a permission popup.
  const preparePermissions = async () => {
    setPerm('checking');
    let media = false;
    let location = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stream.getTracks().forEach(t => t.stop());
      media = true;
    } catch { /* denied or no camera */ }
    location = await new Promise<boolean>(resolve => {
      if (!navigator.geolocation) return resolve(false);
      navigator.geolocation.getCurrentPosition(() => resolve(true), () => resolve(false), { timeout: 10000 });
    });
    setPerm(media && location ? 'ready' : 'partial');
  };

  const handleLogout = () => {
    if (window.confirm('Log out? You will not receive alerts from your contacts while logged out.')) logout();
  };

  return (
    <div className="min-h-screen bg-black text-white pb-28">
      <header className="sticky top-0 z-20 bg-black/90 backdrop-blur border-b border-neutral-900 px-4 py-3 flex items-center gap-3">
        <BackButton />
        <h1 className="text-lg font-semibold">Profile</h1>
      </header>

      <div className="px-4 pt-6 max-w-lg mx-auto space-y-6">
        {/* Identity */}
        <section className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-xl font-bold text-rose-300">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-xl font-semibold truncate">{userName || 'User'}</p>
            <p className="text-neutral-400 text-sm truncate">{user?.email}</p>
            {user && (user.emailVerified ? (
              <p className="text-emerald-400 text-xs flex items-center gap-1 mt-1"><MailCheck className="w-3.5 h-3.5" /> Email verified</p>
            ) : (
              <button onClick={resendVerification} disabled={verifySent} className="text-amber-400 text-xs flex items-center gap-1 mt-1 disabled:opacity-70">
                <MailWarning className="w-3.5 h-3.5" />
                {verifySent ? 'Verification email sent. Check your inbox.' : 'Email not verified. Send link'}
              </button>
            ))}
          </div>
        </section>

        {/* Safety ID */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4">
          <p className="text-neutral-400 text-xs uppercase tracking-wider mb-2">Your Safety ID</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-sm text-neutral-200 font-mono break-all select-all">{userId}</code>
            <button onClick={copyId} aria-label="Copy Safety ID" className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 shrink-0">
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-neutral-500 text-xs mt-2">Share only with people you trust.</p>
        </section>

        {/* Safety settings */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-2xl divide-y divide-neutral-800 overflow-hidden">
          <Row href="/contacts" icon={<Users className="w-5 h-5 text-sky-400" />} label="Trusted contacts"
               detail={contactRequests.length ? `${contactRequests.length} new request${contactRequests.length > 1 ? 's' : ''}` : `${accepted} accepted`}
               highlight={contactRequests.length > 0} />
          <Row href="/messages" icon={<Inbox className="w-5 h-5 text-violet-400" />} label="Alert inbox" />
          <Row href="/sms" icon={<MessageSquareText className="w-5 h-5 text-orange-400" />} label="SMS backup message" />
        </section>

        {/* Silent SOS */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4">
          <div className="flex items-center gap-3 mb-2">
            <Calculator className="w-5 h-5 text-neutral-300" />
            <p className="font-medium">Silent SOS (calculator)</p>
          </div>
          <p className="text-neutral-400 text-sm leading-relaxed">
            Open the calculator from Home and tap <span className="text-white font-semibold">0 five times quickly</span>.
            Raksha silently sends an SOS with your live location and records a 10-second video clip for your accepted contacts.
            The screen keeps showing the calculator. You&apos;ll feel a short buzz when it&apos;s sent.
          </p>
          <button
            onClick={preparePermissions}
            disabled={perm === 'checking'}
            className="mt-4 w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            {perm === 'checking' ? 'Checking...' : perm === 'ready' ? 'Ready: camera, mic and location allowed' : 'Prepare silent SOS (allow camera, mic, location)'}
          </button>
          {perm === 'partial' && (
            <p className="text-amber-400 text-xs mt-2">Some permissions are blocked. Allow camera, microphone and location for Raksha in your phone settings.</p>
          )}
        </section>

        {/* Preferences */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex items-center gap-3">
          <Languages className="w-5 h-5 text-emerald-400" />
          <label htmlFor="lang" className="flex-1">Language</label>
          <select
            id="lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-black border border-neutral-700 text-sm rounded-lg px-3 py-2 outline-none"
          >
            {languages.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </section>

        <button
          onClick={handleLogout}
          className="w-full py-3 rounded-2xl border border-red-900/60 text-red-400 hover:bg-red-950/40 font-medium flex items-center justify-center gap-2"
        >
          <LogOut className="w-5 h-5" /> Log out
        </button>
      </div>
    </div>
  );
}

function Row({ href, icon, label, detail, highlight }: { href: string; icon: React.ReactNode; label: string; detail?: string; highlight?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-neutral-800/60 active:bg-neutral-800">
      {icon}
      <span className="flex-1">{label}</span>
      {detail && <span className={`text-sm ${highlight ? 'text-amber-400' : 'text-neutral-500'}`}>{detail}</span>}
      <ChevronRight className="w-4 h-4 text-neutral-600" />
    </Link>
  );
}
