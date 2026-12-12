"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { Card } from '@/components/ui';
import { checkPermission } from '@/lib/permissions';

/** "Finish setting up" checklist shown on Home until every step is done. */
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
    { done: camera !== false, label: 'Allow camera and microphone', href: '/settings/access' },
    { done: verified, label: 'Verify your email', href: '/profile/edit' },
  ];
  const doneCount = steps.filter(s => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <Card className="overflow-hidden">
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-baseline justify-between">
          <p className="font-semibold text-[16px]">Finish setting up</p>
          <p className="text-[13px] text-tertiary tabular-nums">{doneCount} of {steps.length}</p>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden>
          {steps.map((s, i) => <span key={i} className={`h-1 rounded-full ${s.done ? 'bg-safe' : 'bg-fill-strong'}`} />)}
        </div>
      </div>
      <ul className="[&>li+li]:border-t [&>li+li]:border-line">
        {steps.map(s => (
          <li key={s.label}>
            {s.done ? (
              <span className="flex items-center gap-3 px-4 py-3 text-tertiary">
                <span className="w-5 h-5 rounded-full bg-safe flex items-center justify-center"><Check className="w-3.5 h-3.5 text-white" strokeWidth={3} /></span>
                <span className="line-through text-[15px]">{s.label}</span>
              </span>
            ) : (
              <Link href={s.href} className="flex items-center gap-3 px-4 py-3 hover:bg-fill active:scale-100">
                <span className="w-5 h-5 rounded-full border-[1.5px] border-tertiary" />
                <span className="flex-1 text-[15px]">{s.label}</span>
                <ChevronRight className="w-4 h-4 text-tertiary" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
