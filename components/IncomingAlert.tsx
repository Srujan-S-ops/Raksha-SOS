"use client";
import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { useAudioSiren } from '@/hooks/useAudioSiren';
import { AlertTriangle, Navigation, Phone, Volume2, VolumeX, X, MapPin } from 'lucide-react';

const isStorageUrl = (u?: string) => !!u && u.startsWith('https://firebasestorage.googleapis.com/');
const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
const atTime = (ts: number) => `at ${new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

/** What a trusted contact sees when someone they protect raises an alert. Shown on every screen. */
export default function IncomingAlert() {
  const { incomingAlert, stopIncomingAlarm, contacts } = useAppStore();
  const { playSiren, stopSiren } = useAudioSiren();
  const [mutedId, setMutedId] = useState<string | null>(null);
  const isMuted = !!incomingAlert && mutedId === incomingAlert.alertId;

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
        <div className="mx-3 mt-3 max-w-lg sm:mx-auto rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-4">
          <div className="flex items-start gap-3">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${orange ? 'bg-orange-500/20 text-orange-400' : 'bg-amber-400/20 text-amber-300'}`}>
              {orange ? <MapPin className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{senderName} {orange ? 'is sharing their live location' : 'feels unsafe'}</p>
              <p className="text-sm text-slate-400">{atTime(timestamp)} · Check in with them</p>
            </div>
            <button onClick={stopIncomingAlarm} aria-label="Dismiss" className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          {location && (
            <a href={mapsLink(location.lat, location.lng)} target="_blank" rel="noopener noreferrer"
               className="mt-3 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold flex items-center justify-center gap-2">
              <Navigation className="w-4 h-4" /> View on map
            </a>
          )}
        </div>
      </div>
    );
  }

  // Red: full screen with siren.
  return (
    <div className="fixed inset-0 z-[100] bg-slate-950 overflow-y-auto">
      <div className="min-h-full max-w-lg mx-auto px-5 pt-safe pb-8 flex flex-col">
        <div className="flex justify-end pt-4">
          <button onClick={() => setMutedId(incomingAlert.alertId)} disabled={isMuted}
                  className="flex items-center gap-2 text-sm px-3 py-2 rounded-full bg-slate-900 border border-slate-800 disabled:opacity-60">
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {isMuted ? 'Siren muted' : 'Mute siren'}
          </button>
        </div>

        <div className="text-center pt-6">
          <div className="relative w-20 h-20 mx-auto mb-4">
            <span className="absolute inset-0 rounded-full bg-rose-600/30 animate-ping" />
            <span className="relative w-20 h-20 rounded-full bg-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-10 h-10" />
            </span>
          </div>
          <p className="text-rose-300 text-sm font-semibold uppercase tracking-wider">SOS · {atTime(timestamp)}</p>
          <h1 className="text-3xl font-bold mt-1">{senderName} needs help</h1>
          <p className="text-slate-400 mt-2">Go to them or call emergency services. Their location updates live.</p>
        </div>

        {location ? (
          <div className="mt-6 rounded-2xl overflow-hidden border border-slate-800">
            <iframe
              title={`${senderName}'s live location`}
              className="w-full h-52 border-0"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.005},${location.lat - 0.005},${location.lng + 0.005},${location.lat + 0.005}&layer=mapnik&marker=${location.lat},${location.lng}`}
              style={{ filter: 'invert(90%) hue-rotate(180deg) contrast(95%)' }}
            />
          </div>
        ) : (
          <p className="mt-6 text-center text-sm text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl p-4">Waiting for their location…</p>
        )}

        {isStorageUrl(evidenceUrl) && (
          <div className="mt-4 rounded-2xl overflow-hidden border border-slate-800 bg-black">
            <p className="text-xs text-slate-400 px-4 py-2 bg-slate-900">Evidence clip</p>
            <video src={evidenceUrl} controls playsInline className="w-full max-h-72" />
          </div>
        )}

        <div className="mt-6 space-y-3">
          {location && (
            <a href={mapsLink(location.lat, location.lng)} target="_blank" rel="noopener noreferrer"
               className="w-full py-4 rounded-xl bg-white text-slate-950 font-semibold flex items-center justify-center gap-2">
              <Navigation className="w-5 h-5" /> Navigate to {senderName}
            </a>
          )}
          <div className="grid grid-cols-2 gap-3">
            {phone ? (
              <a href={`tel:${phone}`} className="py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold flex items-center justify-center gap-2">
                <Phone className="w-4 h-4" /> Call them
              </a>
            ) : <span className="py-3.5 rounded-xl bg-slate-900 text-slate-500 text-sm flex items-center justify-center text-center px-2">No number saved</span>}
            <a href="tel:112" className="py-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 font-semibold flex items-center justify-center gap-2">
              <Phone className="w-4 h-4" /> Call 112
            </a>
          </div>
        </div>

        <div className="flex-1" />
        <button onClick={stopIncomingAlarm} className="mt-10 w-full py-3.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-900">
          Close (alert stays in your inbox)
        </button>
      </div>
    </div>
  );
}
