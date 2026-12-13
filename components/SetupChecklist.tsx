"use client";
import { t } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { Card } from '@/components/ui';
import { checkPermission } from '@/lib/permissions';
import { getCapabilities, openAppSettings, openExactAlarmSettings, type Capabilities } from '@/lib/nativeEmergency';

/**
 * "Finish setting up" checklist shown on Home until every step is done. On Android it also checks what
 * the phone allows (notifications, on-time alarms, background activity), so problems are fixed during
 * setup instead of being discovered during an emergency.
 */
export default function SetupChecklist() {
  const { contacts } = useAppStore();
  const [location, setLocation] = useState<boolean | null>(null);
  const [camera, setCamera] = useState<boolean | null>(null);
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const verified = !!auth.currentUser?.emailVerified;
  const hasContact = contacts.some(c => c.status === 'accepted');

  useEffect(() => {
    checkPermission('geolocation').then(st => setLocation(st === 'unknown' ? null : st === 'granted'));
    checkPermission('camera').then(st => setCamera(st === 'unknown' ? null : st === 'granted'));
    const refresh = () => getCapabilities().then(setCaps);
    refresh();
    // Re-check when the user comes back from Android settings.
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  type Step = { done: boolean; label: string; href?: string; onClick?: () => void };
  const steps: Step[] = [
    { done: hasContact, label: t('Add a trusted contact who accepts'), href: '/contacts' },
    { done: location !== false && (!caps || caps.fineLocation || caps.coarseLocation), label: t('Allow location access'), href: '/settings/access' },
    { done: camera !== false, label: t('Allow camera and microphone'), href: '/settings/access' },
    { done: verified, label: t('Verify your email'), href: '/profile/edit' },
  ];
  if (caps) {
    steps.push(
      { done: caps.notifications, label: t('Allow notifications (to hear your contacts’ SOS)'), href: '/settings/alerts' },
      { done: caps.exactAlarms, label: t('Allow "Alarms & reminders" (on-time safe walk)'), onClick: () => openExactAlarmSettings() },
      { done: !caps.backgroundRestricted, label: t('Allow Raksha to run in the background'), onClick: () => openAppSettings() },
    );
  }
  const doneCount = steps.filter(s => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <Card className="overflow-hidden">
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-baseline justify-between">
          <p className="font-semibold text-[16px]">{t('Finish setting up')}</p>
          <p className="text-[13px] text-tertiary tabular-nums">{t('{done} of {total}', { done: doneCount, total: steps.length })}</p>
        </div>
        <div className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-hidden>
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
            ) : s.href ? (
              <Link href={s.href} className="flex items-center gap-3 px-4 py-3 hover:bg-fill">
                <span className="w-5 h-5 rounded-full border-[1.5px] border-tertiary" />
                <span className="flex-1 text-[15px]">{s.label}</span>
                <ChevronRight className="w-4 h-4 text-tertiary" />
              </Link>
            ) : (
              <button onClick={s.onClick} className="flex items-center gap-3 px-4 py-3 w-full text-left hover:bg-fill">
                <span className="w-5 h-5 rounded-full border-[1.5px] border-tertiary" />
                <span className="flex-1 text-[15px]">{s.label}</span>
                <ChevronRight className="w-4 h-4 text-tertiary" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
