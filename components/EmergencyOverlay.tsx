"use client";
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';
import { useAppStore } from '@/lib/Store';
import { MapPin, ShieldAlert, Phone, MessageSquare, Loader2, CheckCircle2 } from 'lucide-react';

const DEFAULT_SMS = 'HELP! I am in danger. Track my location here:';

/** What the person who raised the alert sees. Location tracking itself lives in the store. */
export default function EmergencyOverlay() {
  const { activeAlert, stopSOS, contacts, sendAppMessage, locationError: error, enterDuress } = useAppStore();
  const pathname = usePathname();
  const [confirmingSafe, setConfirmingSafe] = useState(false);

  if (!activeAlert) return null;
  const location = activeAlert.location;
  const accepted = contacts.filter(c => c.status === 'accepted');

  const confirmStop = () => setConfirmingSafe(true);
  const dialog = (
    <ConfirmSafeDialog
      open={confirmingSafe}
      title="Are you safe?"
      description="Your contacts will be told the alert has ended."
      onSafe={() => { setConfirmingSafe(false); stopSOS(); }}
      onDuress={() => { setConfirmingSafe(false); enterDuress('alert'); }}
      onCancel={() => setConfirmingSafe(false)}
    />
  );

  // Yellow / orange: a slim banner on every screen except Home (Home shows its own card).
  if (activeAlert.level !== 'red') {
    if (pathname === '/') return null;
    const orange = activeAlert.level === 'orange';
    return (
      <div className="fixed top-0 inset-x-0 z-50 pt-safe">
        <div className={`mx-3 mt-3 max-w-lg sm:mx-auto rounded-2xl px-4 py-3 flex items-center gap-3 shadow-lg ${orange ? 'bg-orange-600' : 'bg-amber-500 text-slate-950'}`}>
          <MapPin className="w-5 h-5 shrink-0" />
          <p className="flex-1 text-sm font-medium">{orange ? 'Sharing your live location' : 'Contacts know you feel unsafe'}</p>
          <button onClick={confirmStop} className="text-sm font-semibold underline underline-offset-2">Stop</button>
        </div>
        {dialog}
      </div>
    );
  }

  const sendSms = () => {
    const msg = localStorage.getItem('customSmsMessage') || DEFAULT_SMS;
    const link = location ? ` https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}` : '';
    const phones = accepted.map(c => c.phone).filter(Boolean).join(',');
    sendAppMessage(msg + link, 'fallback');
    window.location.href = `sms:${phones}?body=${encodeURIComponent(msg + link)}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 overflow-y-auto">
      <div className="min-h-full max-w-lg mx-auto px-5 pt-safe pb-8 flex flex-col">
        <div className="pt-10 text-center">
          <div className="relative w-24 h-24 mx-auto mb-5">
            <span className="absolute inset-0 rounded-full bg-rose-600/30 animate-ping" />
            <span className="relative w-24 h-24 rounded-full bg-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-12 h-12" />
            </span>
          </div>
          <h1 className="text-3xl font-bold">SOS sent</h1>
          <p className="text-slate-300 mt-2">
            {accepted.length > 0
              ? `${accepted.length} trusted contact${accepted.length > 1 ? 's are' : ' is'} receiving your live location.`
              : 'No trusted contact has accepted yet. Call 112 now.'}
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2 text-sm">
            {location ? (
              <><CheckCircle2 className="w-4 h-4 text-emerald-400" /><span>Live location is being shared</span></>
            ) : (
              <><Loader2 className="w-4 h-4 animate-spin text-slate-400" /><span className="text-slate-300">{error || 'Finding your location…'}</span></>
            )}
          </div>
          {location && (
            <iframe
              title="Your live location"
              className="w-full h-40 border-0"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.005},${location.lat - 0.005},${location.lng + 0.005},${location.lat + 0.005}&layer=mapnik&marker=${location.lat},${location.lng}`}
              style={{ filter: 'invert(90%) hue-rotate(180deg) contrast(95%)' }}
            />
          )}
        </div>

        <div className="mt-6 space-y-3">
          <a href="tel:112" className="w-full py-4 rounded-xl bg-rose-600 hover:bg-rose-500 font-semibold flex items-center justify-center gap-2">
            <Phone className="w-5 h-5" /> Call 112
          </a>
          <button onClick={sendSms} className="w-full py-4 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold flex items-center justify-center gap-2">
            <MessageSquare className="w-5 h-5" /> Also send SMS to contacts
          </button>
        </div>

        <div className="flex-1" />
        <button onClick={confirmStop} className="mt-10 w-full py-4 rounded-xl border border-emerald-700/60 text-emerald-300 hover:bg-emerald-950/40 font-semibold">
          I&apos;m safe now
        </button>
      </div>
      {dialog}
    </div>
  );
}
