"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MapPin, Camera, Mic } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { isOpenBeforeVerification } from '@/lib/routes';
import { Button } from '@/components/ui';
import {
  ACCESS_REASONS, accessAsked, markAccessAsked, missingAccess, requestLocation, requestCameraAndMic, type AccessKey,
} from '@/lib/permissions';

const ICONS: Record<AccessKey, React.ReactNode> = {
  geolocation: <MapPin className="w-5 h-5 text-info" />,
  camera: <Camera className="w-5 h-5" />,
  microphone: <Mic className="w-5 h-5 text-warn" />,
};

/**
 * Asked once per sign-in, right after a new account is set up or someone signs in: explains why
 * Raksha needs location, camera and microphone, then shows Android's own popups one after another.
 * Doing it now means no popup stands between the person and an alert later. "Not now" is respected;
 * access can still be given from Profile → App access or the Home checklist.
 */
export default function AccessPrimer() {
  const { userId, needsVerification, needsConsent } = useAppStore();
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = !!userId && !needsVerification && !needsConsent && !isOpenBeforeVerification(pathname);

  useEffect(() => {
    if (!ready || !userId || accessAsked(userId)) return;
    let live = true;
    missingAccess().then(missing => {
      if (!live) return;
      if (missing.length === 0) markAccessAsked(userId); // nothing to ask for
      else setShow(true);
    });
    return () => { live = false; };
  }, [ready, userId]);

  if (!show || !ready || !userId) return null;

  const finish = () => { markAccessAsked(userId); setShow(false); };
  const allow = async () => {
    setBusy(true);
    await requestLocation();
    await requestCameraAndMic();
    setBusy(false);
    finish();
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="access-title"
         className="fixed inset-0 z-[44] bg-bg overflow-y-auto anim-scrim-in">
      <div className="min-h-full max-w-sm mx-auto px-6 pt-safe pb-safe flex flex-col justify-center gap-6 py-10">
        <div className="text-center">
          <h1 id="access-title" className="text-[26px] font-bold tracking-[-0.02em] text-balance">{t('Allow access for emergencies')}</h1>
          <p className="text-secondary mt-2 text-[15px] text-pretty">
            {t('Allow these now, so nothing pops up and slows you down when you need help. Android will ask about each one next.')}</p>
        </div>
        <ul className="card rounded-[20px] divide-y divide-line">
          {ACCESS_REASONS.map(r => (
            <li key={r.key} className="flex items-start gap-3 px-4 py-3.5">
              <span className="w-10 h-10 rounded-xl bg-fill-strong flex items-center justify-center shrink-0">{ICONS[r.key]}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{t(r.label)}</span>
                <span className="block text-sm text-secondary leading-snug mt-0.5">{t(r.why)}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-tertiary text-center text-pretty">
          {tRich('For location, choose <b>While using the app</b>. Raksha shows a notification whenever it uses your location with the screen locked.', { b: c => <b className="text-secondary">{c}</b> })}
        </p>
        <div className="space-y-2">
          <Button onClick={allow} disabled={busy}>{busy ? t('Waiting for your answer…') : t('Allow access')}</Button>
          <Button variant="plain" onClick={finish} disabled={busy}>{t('Not now')}</Button>
        </div>
      </div>
    </div>
  );
}
