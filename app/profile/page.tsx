"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users, Inbox, MessageSquareWarning, Languages, LogOut, ShieldCheck, Lock, Zap, Copy, Pencil, MailWarning, KeyRound, FileText, Info,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { languages } from '@/lib/i18n';
import { checkPermission } from '@/lib/permissions';
import { PageHeader, Card, SectionTitle, ListGroup, ListRow } from '@/components/ui';

export default function ProfilePage() {
  const { userId, userName, contacts, contactRequests, language, logout, settings, pinConfigured } = useAppStore();
  const user = auth.currentUser;
  const [copied, setCopied] = useState(false);
  const [accessOk, setAccessOk] = useState<boolean | null>(null);

  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const initials = (userName || 'U').split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const languageName = languages.find(l => l.code === language)?.name ?? 'English';
  const triggersOn = [settings.shakeToAlert && 'Shake', settings.voiceDetection && 'Voice'].filter(Boolean).join(', ');

  useEffect(() => {
    Promise.all([checkPermission('geolocation'), checkPermission('camera')])
      .then(states => setAccessOk(!states.includes('denied') && !states.includes('prompt')));
  }, []);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };

  const handleLogout = () => {
    if (window.confirm('Log out? You will not receive alerts from your contacts while logged out.')) logout();
  };

  return (
    <div className="min-h-screen text-slate-100 pb-28">
      <PageHeader title="Profile" back />
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-6">

        {/* Profile card */}
        <Card className="p-5 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-xl font-bold text-rose-300 shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-lg font-semibold truncate">{userName || 'User'}</p>
            <p className="text-slate-400 text-sm truncate">{user?.email}</p>
            {user && !user.emailVerified && (
              <p className="text-amber-400 text-xs flex items-center gap-1 mt-1"><MailWarning className="w-3.5 h-3.5" /> Email not verified</p>
            )}
          </div>
          <Link href="/profile/edit" className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl glass-chip shrink-0">
            <Pencil className="w-4 h-4" /> Edit
          </Link>
        </Card>

        <section>
          <SectionTitle>Safety</SectionTitle>
          <ListGroup>
            <ListRow href="/contacts" icon={<Users className="w-5 h-5 text-sky-400" />} iconBg="bg-sky-500/15"
              label="Trusted contacts"
              detail={contactRequests.length ? `${contactRequests.length} new` : `${accepted} accepted`}
              detailTone={contactRequests.length ? 'warn' : 'muted'} />
            <ListRow href="/settings/alerts" icon={<Zap className="w-5 h-5 text-rose-400" />} iconBg="bg-rose-500/15"
              label="Alert triggers" detail={triggersOn || 'Button only'} />
            <ListRow href="/settings/pin" icon={<KeyRound className="w-5 h-5 text-emerald-400" />} iconBg="bg-emerald-500/15"
              label="Safety PIN" detail={pinConfigured ? 'On' : 'Off'} detailTone={pinConfigured ? 'muted' : 'warn'} />
            <ListRow href="/sms" icon={<MessageSquareWarning className="w-5 h-5 text-orange-400" />} iconBg="bg-orange-500/15"
              label="SMS backup message" />
            <ListRow href="/messages" icon={<Inbox className="w-5 h-5 text-violet-400" />} iconBg="bg-violet-500/15"
              label="Alert inbox" />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>App</SectionTitle>
          <ListGroup>
            <ListRow href="/settings/access" icon={<ShieldCheck className="w-5 h-5 text-emerald-400" />} iconBg="bg-emerald-500/15"
              label="App access"
              detail={accessOk === null ? undefined : accessOk ? 'All set' : 'Needs attention'}
              detailTone={accessOk === false ? 'warn' : 'muted'} />
            <ListRow href="/settings/language" icon={<Languages className="w-5 h-5 text-teal-400" />} iconBg="bg-teal-500/15"
              label="Language" detail={languageName} />
            <ListRow href="/privacy" icon={<Lock className="w-5 h-5 text-slate-300" />}
              label="Privacy & security" />
            <ListRow href="/terms" icon={<FileText className="w-5 h-5 text-slate-300" />}
              label="Terms of use" />
            <ListRow href="/about" icon={<Info className="w-5 h-5 text-slate-300" />}
              label="About Raksha" />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>Account</SectionTitle>
          <ListGroup>
            <ListRow onClick={copyId} icon={<Copy className="w-5 h-5 text-slate-300" />}
              label="Copy my Safety ID" description="Share it only with people you trust."
              detail={copied ? 'Copied' : undefined} />
            <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-3.5 w-full text-left text-red-400 hover:bg-red-950/30">
              <span className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center"><LogOut className="w-5 h-5" /></span>
              <span className="font-medium">Log out</span>
            </button>
          </ListGroup>
        </section>

        <p className="text-center text-xs text-slate-600">Raksha · In danger, always call 112.</p>
      </div>
    </div>
  );
}
