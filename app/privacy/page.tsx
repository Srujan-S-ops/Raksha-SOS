"use client";
import React from 'react';
import { UserCheck, MapPin, Video, Database, Trash2, Lock } from 'lucide-react';
import { PageHeader, Card } from '@/components/ui';
import Link from 'next/link';
import PrivacyDocument from '@/components/legal/PrivacyDocument';
import { LEGAL } from '@/lib/legal';

const POINTS = [
  {
    icon: UserCheck,
    title: 'Only people you approve',
    body: 'Someone can receive your alerts only after you add them and they accept. You can remove anyone at any time, and you can stop receiving anyone else\'s alerts at any time.',
  },
  {
    icon: MapPin,
    title: 'Location only during an alert',
    body: 'Raksha shares your location only while an alert or a safe walk is active, and only with your accepted contacts. During an SOS it keeps updating with the screen locked, with a notification showing. It is never tracked at other times, kept as a history, or sold.',
  },
  {
    icon: Video,
    title: 'Evidence clips',
    body: 'During a red SOS, Raksha may record a short clip with your camera and microphone. It is stored in your private folder and the link is sent only to your accepted contacts.',
  },
  {
    icon: Database,
    title: 'What we store',
    body: 'Your name, email and mobile number (for sign-in, verified when you sign up), the names and phone numbers of the trusted contacts you add, and the alerts, locations, messages and evidence clips sent between you and them. Nothing else, and never for ads.',
  },
  {
    icon: Lock,
    title: 'How it is protected',
    body: 'Data is encrypted in transit and protected by server-side rules: even a modified app cannot read your data or send alerts to people who have not accepted.',
  },
  {
    icon: Trash2,
    title: 'Your control',
    body: 'Remove or block contacts whenever you like. Delete your account and all its data any time from Profile → Edit → Delete my account. Alerts you already sent stay in the inboxes of the people who received them.',
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen pb-page">
      <PageHeader title="Privacy & security" back />
      <div className="stagger max-w-lg mx-auto px-4 pt-4 space-y-3">
        <p className="text-secondary text-sm px-1 pb-2">Raksha is built to keep you safe without giving away your privacy. In plain words:</p>
        {POINTS.map(({ icon: Icon, title, body }) => (
          <Card key={title} className="p-4 flex gap-3">
            <span className="w-10 h-10 rounded-xl bg-safe/15 flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5 text-safe" />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-secondary leading-relaxed mt-1">{body}</span>
            </span>
          </Card>
        ))}
        <p className="text-xs text-tertiary px-1 pt-2">
          Raksha helps you reach people you trust. It does not replace emergency services. In danger, call 112.
        </p>
        <div className="pt-6">
          <h2 className="text-xl font-bold">Privacy Policy</h2>
          <p className="text-sm text-secondary mt-1 mb-5">Version {LEGAL.privacyVersion} · Last updated {LEGAL.lastUpdated} · <Link href="/legal" className="underline">All legal documents</Link></p>
          <PrivacyDocument />
        </div>
      </div>
    </div>
  );
}
