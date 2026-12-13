"use client";
import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, Camera, Mic, CheckCircle2, AlertCircle } from 'lucide-react';
import { PageHeader, Card } from '@/components/ui';
import { checkPermission, requestLocation, requestCameraAndMic, PermState } from '@/lib/permissions';

type Item = { key: 'geolocation' | 'camera' | 'microphone'; label: string; why: string; icon: React.ReactNode };

const ITEMS: Item[] = [
  { key: 'geolocation', label: 'Location', why: 'Shared with your accepted contacts during an alert or safe walk. During an SOS it keeps updating with the screen locked (a notification shows while it does), and stops when you end the alert.', icon: <MapPin className="w-5 h-5 text-info" /> },
  { key: 'camera', label: 'Camera', why: 'Records a short evidence clip during a red SOS.', icon: <Camera className="w-5 h-5" /> },
  { key: 'microphone', label: 'Microphone', why: 'Records sound with the clip, and for voice alerts if you turn them on.', icon: <Mic className="w-5 h-5 text-warn" /> },
];

export default function AccessPage() {
  const [states, setStates] = useState<Record<string, PermState>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const entries = await Promise.all(ITEMS.map(async i => [i.key, await checkPermission(i.key)] as const));
    setStates(Object.fromEntries(entries));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async read of browser permission state
    refresh();
  }, [refresh]);

  const allow = async (key: Item['key']) => {
    setBusy(key);
    if (key === 'geolocation') await requestLocation();
    else await requestCameraAndMic();
    setBusy(null);
    refresh();
  };

  const anyDenied = Object.values(states).includes('denied');

  return (
    <div className="min-h-screen pb-32">
      <PageHeader title="App access" back />
      <div className="stagger max-w-lg mx-auto px-4 pt-4 space-y-4">
        <p className="text-sm text-secondary px-1">
          Allow these now so nothing pops up and slows you down during an emergency.
        </p>

        <Card className="divide-y divide-line">
          {ITEMS.map(item => {
            const state = states[item.key];
            return (
              <div key={item.key} className="flex items-start gap-3 px-4 py-4">
                <span className="w-10 h-10 rounded-xl bg-fill-strong flex items-center justify-center shrink-0">{item.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{item.label}</p>
                  <p className="text-sm text-secondary leading-snug mt-0.5">{item.why}</p>
                </div>
                {state === 'granted' ? (
                  <span className="flex items-center gap-1 text-sm text-safe shrink-0"><CheckCircle2 className="w-4 h-4" /> Allowed</span>
                ) : state === 'denied' ? (
                  <span className="flex items-center gap-1 text-sm text-sos shrink-0"><AlertCircle className="w-4 h-4" /> Blocked</span>
                ) : (
                  <button onClick={() => allow(item.key)} disabled={busy !== null}
                          className="text-sm font-semibold px-3 py-1.5 rounded-lg bg-sos hover:brightness-110 disabled:opacity-60 shrink-0">
                    {busy === item.key ? '…' : 'Allow'}
                  </button>
                )}
              </div>
            );
          })}
        </Card>

        {anyDenied && (
          <p className="text-sm text-warn bg-warn/10 border border-warn/30 rounded-xl p-4 leading-relaxed">
            Something is blocked. Open your phone&apos;s <b>Settings → Apps → Raksha → Permissions</b> (or your browser&apos;s site settings) and allow it, then come back.
          </p>
        )}
      </div>
    </div>
  );
}
