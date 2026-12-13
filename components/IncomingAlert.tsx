"use client";
import { t } from '@/lib/i18n';
import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { useAudioSiren } from '@/hooks/useAudioSiren';
import { AlertTriangle, Navigation, Phone, Volume2, VolumeX, X, MapPin, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui';
import { spring } from '@/lib/motion';
import { locationAge } from '@/lib/sosLogic';
import type { AlertLocation } from '@/lib/Store';

const isStorageUrl = (u?: string) => !!u && u.startsWith('https://firebasestorage.googleapis.com/');
const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
const atTime = (ts: number) => t('at {time}', { time: new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) });

/** "Updated 3 min ago · within 20 m", with a warning when the location may be out of date. */
function Freshness({ location, now }: { location: AlertLocation; now: number }) {
  const age = locationAge(location.at, now);
  const acc = location.accuracy;
  const parts = [
    age ? (age.minutes === 0 ? t('Updated just now') : t('Updated {count} min ago', { count: age.minutes })) : null,
    acc !== undefined ? (acc >= 1000 ? t('within {km} km', { km: Math.round(acc / 100) / 10 }) : t('within {m} m', { m: acc })) : null,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <p className={`text-[13px] px-4 py-2 ${age?.stale ? 'text-warn font-medium' : 'text-secondary'}`}>
      {parts.join(' · ')}{age?.stale ? `. ${t('May be out of date: their phone may be offline or locked.')}` : ''}
    </p>
  );
}

/** What a trusted contact sees when someone they protect raises an alert. Shown on every screen. */
export default function IncomingAlert() {
  const { incomingAlert, stopIncomingAlarm, contacts } = useAppStore();
  const { playSiren, stopSiren } = useAudioSiren();
  const [mutedId, setMutedId] = useState<string | null>(null);
  const isMuted = !!incomingAlert && mutedId === incomingAlert.alertId;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!incomingAlert) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [incomingAlert]);

  useEffect(() => {
    if (incomingAlert?.level === 'red' && !isMuted) playSiren();
    else stopSiren();
  }, [incomingAlert, isMuted, playSiren, stopSiren]);

  useEffect(() => stopSiren, [stopSiren]);

  if (!incomingAlert) return null;
  const { senderName, location, level, timestamp, fromUser, evidenceUrl } = incomingAlert;
  const phone = contacts.find(c => c.id === fromUser)?.phone;

  // Yellow / orange: a card at the top, no siren.
  if (level !== 'red') {
    const orange = level === 'orange';
    return (
      <div className="fixed top-0 inset-x-0 z-[100] pt-safe">
        <motion.div
          initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.sheet}
          className="mx-3 mt-3 max-w-lg sm:mx-auto rounded-[26px] glass-elevated p-4"
        >
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 text-warn" style={{ background: 'color-mix(in srgb, var(--warn) 15%, transparent)' }}>
              {orange ? <MapPin className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </span>
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="font-bold leading-snug">{orange ? t('{name} is sharing their live location', { name: senderName }) : t('{name} feels unsafe', { name: senderName })}</p>
              <p className="t-caption text-secondary mt-0.5">{atTime(timestamp)} · {t('Check in with them')}</p>
            </div>
            <button onClick={stopIncomingAlarm} aria-label={t('Dismiss')} className="w-11 h-11 -mr-1.5 -mt-1.5 rounded-full hover:bg-fill text-tertiary flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
          </div>
          {location && <Freshness location={location} now={now} />}
          {location && (
            <a href={mapsLink(location.lat, location.lng)} target="_blank" rel="noopener noreferrer"
               className="mt-2 w-full min-h-[46px] rounded-[16px] chip glass-interactive text-[14px] font-bold flex items-center justify-center gap-2">
              <Navigation className="w-4 h-4" /> {t('View on map')}
            </a>
          )}
        </motion.div>
      </div>
    );
  }

  // Red: full screen with siren.
  return (
    <div className="fixed inset-0 z-[100] bg-bg overflow-y-auto">
      <div aria-hidden className="fixed inset-x-0 top-0 h-[55vh] pointer-events-none" style={{ background: 'radial-gradient(90% 70% at 50% 0%, color-mix(in srgb, var(--sos) 22%, transparent), transparent 75%)' }} />
      <div className="relative min-h-full max-w-lg mx-auto px-5 pt-safe pb-8 flex flex-col">
        <div className="flex justify-end pt-4">
          <button onClick={() => setMutedId(incomingAlert.alertId)} disabled={isMuted}
                  className="flex items-center gap-2 text-[14px] font-bold px-4 min-h-[44px] rounded-full glass glass-interactive disabled:opacity-60">
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {isMuted ? t('Siren muted') : t('Mute siren')}
          </button>
        </div>

        <motion.div className="text-center pt-6" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring.gentle}>
          <div className="relative w-24 h-24 mx-auto mb-5">
            <span aria-hidden className="absolute inset-0 rounded-full bg-sos/30 sos-ring ambient-loop" />
            <span aria-hidden className="absolute inset-0 rounded-full bg-sos/30 sos-ring ambient-loop [animation-delay:1.2s]" />
            <span className="relative w-24 h-24 rounded-full glass-sos flex items-center justify-center">
              <AlertTriangle className="w-11 h-11" />
            </span>
          </div>
          <p className="t-label text-sos">{t('SOS')} · {atTime(timestamp)}</p>
          <h1 className="t-title mt-1.5">{t('{name} needs help', { name: senderName })}</h1>
          <p className="text-secondary font-medium mt-2 leading-snug">{t('Go to them or call emergency services. Their location updates live.')}</p>
        </motion.div>

        {location ? (
          <div className="mt-7 rounded-[24px] overflow-hidden card">
            <iframe
              title={t('{name}\'s live location', { name: senderName })}
              className="w-full h-52 border-0 map-embed"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.005},${location.lat - 0.005},${location.lng + 0.005},${location.lat + 0.005}&layer=mapnik&marker=${location.lat},${location.lng}`}
            />
            <Freshness location={location} now={now} />
          </div>
        ) : (
          <p className="mt-7 text-center text-[14px] font-semibold text-secondary card rounded-[24px] p-5 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> {t('Waiting for their location…')}
          </p>
        )}

        {isStorageUrl(evidenceUrl) && (
          <div className="mt-4 rounded-[24px] overflow-hidden card">
            <p className="t-label text-secondary px-4 pt-3 pb-2">{t('Evidence clip')}</p>
            <video src={evidenceUrl} controls playsInline className="w-full max-h-72 bg-black" />
          </div>
        )}

        <div className="mt-6 space-y-3">
          {location && (
            <a href={mapsLink(location.lat, location.lng)} target="_blank" rel="noopener noreferrer"
               className="glass-interactive overflow-hidden w-full min-h-[58px] rounded-[20px] bg-ink text-on-ink font-extrabold text-[17px] flex items-center justify-center gap-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_12px_26px_-14px_rgb(14_18_48/0.7)]">
              <Navigation className="w-5 h-5" /> {t('Navigate to {name}', { name: senderName })}
            </a>
          )}
          <div className="grid grid-cols-2 gap-3">
            {phone ? (
              <a href={`tel:${phone}`} className="min-h-[54px] rounded-[18px] chip glass-interactive font-bold flex items-center justify-center gap-2">
                <Phone className="w-4 h-4" /> {t('Call them')}
              </a>
            ) : <span className="min-h-[54px] rounded-[18px] chip text-tertiary text-[14px] font-semibold flex items-center justify-center text-center px-2">{t('No number saved')}</span>}
            <a href="tel:112" className="min-h-[54px] rounded-[18px] glass-sos glass-interactive font-bold flex items-center justify-center gap-2">
              <Phone className="w-4 h-4" /> {t('Call 112')}
            </a>
          </div>
        </div>

        <div className="flex-1" />
        <Button variant="secondary" onClick={stopIncomingAlarm} className="mt-10 text-secondary">
          {t('Close (alert stays in your inbox)')}</Button>
      </div>
    </div>
  );
}
