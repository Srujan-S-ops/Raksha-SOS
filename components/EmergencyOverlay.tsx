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
        <div className={`mx-3 mt-3 max-w-lg sm:mx-auto rounded-2xl px-4 py-3 flex items-center gap-3 glass text-warn`}>
          <MapPin className="w-5 h-5 shrink-0" />
          <p className="flex-1 text-[15px] font-medium text-fg">{orange ? 'Sharing your live location' : 'Contacts know you feel unsafe'}</p>
          <button onClick={confirmStop} className="text-[15px] font-semibold text-sos px-2 py-1 -my-1 rounded-lg hover:bg-sos/10">Stop</button>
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
    <div className="fixed inset-0 z-50 bg-bg overflow-y-auto">
      <div className="min-h-full max-w-lg mx-auto px-5 pt-safe pb-8 flex flex-col">
        <div className="pt-10 text-center">
          <div className="relative w-24 h-24 mx-auto mb-5">
            <span className="absolute inset-0 rounded-full bg-sos/25 animate-ping" />
            <span className="relative w-24 h-24 rounded-full bg-sos text-white flex items-center justify-center shadow-[inset_0_2px_1px_rgb(255_255_255/0.25),0_16px_36px_-14px_var(--sos)]">
              <ShieldAlert className="w-11 h-11" />
            </span>
          </div>
          <h1 className="text-[32px] font-bold tracking-[-0.025em]">SOS sent</h1>
          <p className="text-secondary text-[16px] mt-2 leading-snug">
            {accepted.length > 0
              ? `${accepted.length} trusted contact${accepted.length > 1 ? 's are' : ' is'} receiving your live location.`
              : 'No trusted contact has accepted yet. Call 112 now.'}
          </p>
        </div>

        <div className="mt-8 rounded-[20px] card overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2 text-[14px] font-medium">
            {location ? (
              <><CheckCircle2 className="w-4 h-4 text-safe" /><span>Live location is being shared</span></>
            ) : (
              <><Loader2 className="w-4 h-4 animate-spin text-tertiary" /><span className="text-secondary">{error || 'Finding your location…'}</span></>
            )}
          </div>
          {location && (
            <iframe
              title="Your live location"
              className="w-full h-44 border-0 map-embed"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.005},${location.lat - 0.005},${location.lng + 0.005},${location.lat + 0.005}&layer=mapnik&marker=${location.lat},${location.lng}`}
            />
          )}
        </div>

        <div className="mt-6 space-y-3">
          <a href="tel:112" className="w-full py-4 rounded-2xl bg-sos text-white font-semibold text-[17px] flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_10px_24px_-12px_var(--sos)]">
            <Phone className="w-5 h-5" /> Call 112
          </a>
          <button onClick={sendSms} className="w-full py-4 rounded-2xl chip font-semibold flex items-center justify-center gap-2">
            <MessageSquare className="w-5 h-5" /> Also send SMS to contacts
          </button>
        </div>

        <div className="flex-1" />
        <button onClick={confirmStop} className="mt-10 w-full py-4 rounded-2xl bg-safe text-white font-semibold text-[17px]">
          I&apos;m safe now
        </button>
      </div>
      {dialog}
    </div>
  );
}
