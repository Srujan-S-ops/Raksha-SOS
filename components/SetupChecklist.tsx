"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, ChevronRight } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { Card } from '@/components/ui';
import { checkPermission } from '@/lib/permissions';

/** "Get protected" checklist shown on Home until every step is done. */
export default function SetupChecklist() {
  const { contacts } = useAppStore();
  const [location, setLocation] = useState<boolean | null>(null);
  const [camera, setCamera] = useState<boolean | null>(null);
  const verified = !!auth.currentUser?.emailVerified;
  const hasContact = contacts.some(c => c.status === 'accepted');

  useEffect(() => {
    checkPermission('geolocation').then(st => setLocation(st === 'unknown' ? null : st === 'granted'));
    checkPermission('camera').then(st => setCamera(st === 'unknown' ? null : st === 'granted'));
  }, []);

  const steps = [
    { done: hasContact, label: 'Add a trusted contact who accepts', href: '/contacts' },
    { done: location !== false, label: 'Allow location access', href: '/settings/access' },
    { done: camera !== false, label: 'Allow camera & mic for evidence', href: '/settings/access' },
    { done: verified, label: 'Verify your email', href: '/profile/edit' },
  ];
  const doneCount = steps.filter(s => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold">Finish setting up</p>
        <p className="text-sm text-slate-400">{doneCount} of {steps.length}</p>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 mb-3 overflow-hidden">
        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ul className="space-y-1">
        {steps.map(s => (
          <li key={s.label}>
            {s.done ? (
              <span className="flex items-center gap-3 py-1.5 text-slate-500">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" /> <span className="line-through">{s.label}</span>
              </span>
            ) : (
              <Link href={s.href} className="flex items-center gap-3 py-1.5 text-slate-200 hover:text-white">
                <Circle className="w-5 h-5 text-slate-600" /> <span className="flex-1">{s.label}</span>
                <ChevronRight className="w-4 h-4 text-slate-600" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
