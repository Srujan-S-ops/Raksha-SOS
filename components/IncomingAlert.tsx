"use client";
import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { useAudioSiren } from '@/hooks/useAudioSiren';
import { AlertTriangle, Navigation, Phone, Volume2, VolumeX, X, MapPin } from 'lucide-react';
import { locationAge } from '@/lib/sosLogic';
import type { AlertLocation } from '@/lib/Store';

const isStorageUrl = (u?: string) => !!u && u.startsWith('https://firebasestorage.googleapis.com/');
const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
const atTime = (ts: number) => `at ${new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

/** "Updated 3 min ago · within 20 m", with a warning when the location may be out of date. */
function Freshness({ location, now }: { location: AlertLocation; now: number }) {
  const age = locationAge(location.at, now);
  const acc = location.accuracy;
  const parts = [
    age ? (age.minutes === 0 ? 'Updated just now' : `Updated ${age.minutes} min ago`) : null,
    acc !== undefined ? (acc >= 1000 ? `within ${Math.round(acc / 100) / 10} km` : `within ${acc} m`) : null,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <p className={`text-[13px] px-4 py-2 ${age?.stale ? 'text-warn font-medium' : 'text-secondary'}`}>
      {parts.join(' · ')}{age?.stale ? '. May be out of date: their phone may be offline or locked.' : ''}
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
        <div className="mx-3 mt-3 max-w-lg sm:mx-auto rounded-[24px] glass p-4 anim-rise-in">
          <div className="flex items-start gap-3">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-warn/14 text-warn`}>
              {orange ? <MapPin className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{senderName} {orange ? 'is sharing their live location' : 'feels unsafe'}</p>
              <p className="text-[13px] text-secondary">{atTime(timestamp)} · Check in with them</p>
            </div>
            <button onClick={stopIncomingAlarm} aria-label="Dismiss" className="p-1.5 rounded-full hover:bg-fill text-tertiary">
              <X className="w-5 h-5" />
            </button>
          </div>
          {location && <Freshness location={location} now={now} />}
          {location && (
            <a href={mapsLink(location.lat, location.lng)} target="_blank" rel="noopener noreferrer"
               className="mt-3 w-full py-2.5 rounded-xl chip text-[14px] font-semibold flex items-center justify-center gap-2">
              <Navigation className="w-4 h-4" /> View on map
            </a>
          )}
        </div>
      </div>
    );
  }

  // Red: full screen with siren.
  return (
    <div className="fixed inset-0 z-[100] bg-bg overflow-y-auto">
      <div className="min-h-full max-w-lg mx-auto px-5 pt-safe pb-8 flex flex-col">
        <div className="flex justify-end pt-4">
          <button onClick={() => setMutedId(incomingAlert.alertId)} disabled={isMuted}
                  className="flex items-center gap-2 text-[14px] font-medium px-3.5 py-2 rounded-full chip disabled:opacity-60">
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {isMuted ? 'Siren muted' : 'Mute siren'}
          </button>
        </div>

        <div className="text-center pt-6">
          <div className="relative w-20 h-20 mx-auto mb-4">
            <span className="absolute inset-0 rounded-full bg-sos/25 animate-ping" />
            <span className="relative w-20 h-20 rounded-full bg-sos text-white flex items-center justify-center shadow-[inset_0_2px_1px_rgb(255_255_255/0.25)]">
              <AlertTriangle className="w-10 h-10" />
            </span>
          </div>
          <p className="text-sos text-[13px] font-semibold uppercase tracking-[0.06em]">SOS · {atTime(timestamp)}</p>
          <h1 className="text-[30px] font-bold tracking-[-0.025em] mt-1">{senderName} needs help</h1>
          <p className="text-secondary mt-2 leading-snug">Go to them or call emergency services. Their location updates live.</p>
        </div>

        {location ? (
          <div className="mt-6 rounded-[20px] overflow-hidden card">
            <iframe
              title={`${senderName}'s live location`}
              className="w-full h-52 border-0 map-embed"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.005},${location.lat - 0.005},${location.lng + 0.005},${location.lat + 0.005}&layer=mapnik&marker=${location.lat},${location.lng}`}
            />
            <Freshness location={location} now={now} />
          </div>
        ) : (
          <p className="mt-6 text-center text-[14px] text-secondary card rounded-[20px] p-4">Waiting for their location…</p>
        )}

        {isStorageUrl(evidenceUrl) && (
          <div className="mt-4 rounded-[20px] overflow-hidden card">
            <p className="text-[12px] font-medium text-secondary px-4 py-2">Evidence clip</p>
            <video src={evidenceUrl} controls playsInline className="w-full max-h-72 bg-black" />
          </div>
        )}

        <div className="mt-6 space-y-3">
          {location && (
            <a href={mapsLink(location.lat, location.lng)} target="_blank" rel="noopener noreferrer"
               className="w-full py-4 rounded-2xl bg-ink text-on-ink font-semibold text-[17px] flex items-center justify-center gap-2">
              <Navigation className="w-5 h-5" /> Navigate to {senderName}
            </a>
          )}
          <div className="grid grid-cols-2 gap-3">
            {phone ? (
              <a href={`tel:${phone}`} className="py-3.5 rounded-2xl chip font-semibold flex items-center justify-center gap-2">
                <Phone className="w-4 h-4" /> Call them
              </a>
            ) : <span className="py-3.5 rounded-2xl chip text-tertiary text-[14px] flex items-center justify-center text-center px-2">No number saved</span>}
            <a href="tel:112" className="py-3.5 rounded-2xl bg-sos text-white font-semibold flex items-center justify-center gap-2">
              <Phone className="w-4 h-4" /> Call 112
            </a>
          </div>
        </div>

        <div className="flex-1" />
        <button onClick={stopIncomingAlarm} className="mt-10 w-full py-3.5 rounded-2xl chip text-secondary font-medium">
          Close (alert stays in your inbox)
        </button>
      </div>
    </div>
  );
}
