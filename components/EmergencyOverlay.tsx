"use client";
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';
import { useAppStore } from '@/lib/Store';
import { MapPin, ShieldAlert, Phone, MessageSquare, Loader2, CheckCircle2, AlertTriangle, RotateCw, Eye } from 'lucide-react';
import type { DeliverySummary } from '@/lib/sosLogic';

const DEFAULT_SMS = 'HELP! I am in danger. Track my location here:';
/** After this long without the server confirming any copy, offer SMS prominently. */
const SLOW_MS = 8000;

/** Headline and detail for the sender. Says only what the server has confirmed. */
export function deliveryText(d: DeliverySummary): { title: string; detail: string; tone: 'ok' | 'wait' | 'bad' } {
  const plural = (n: number) => `${n} contact${n === 1 ? '' : 's'}`;
  switch (d.phase) {
    case 'loading': return { title: 'Sending SOS…', detail: 'Loading your contacts…', tone: 'wait' };
    case 'no-contacts': return { title: 'No one was alerted', detail: 'No trusted contact has accepted yet. Call 112 now.', tone: 'bad' };
    case 'sending': return { title: 'Sending SOS…', detail: `Waiting for the server to confirm (${plural(d.total)}). Check your internet connection.`, tone: 'wait' };
    case 'failed': return { title: 'SOS could not be sent', detail: 'Your contacts did not get this alert. Call 112 or send an SMS.', tone: 'bad' };
    case 'partial': return {
      title: 'SOS partly sent',
      detail: `Reached ${d.sent} of ${plural(d.total)}${d.failed ? `; ${d.failed} failed` : ''}${d.sending ? `; ${d.sending} still sending` : ''}.`,
      tone: 'wait',
    };
    case 'sent': return {
      title: 'SOS sent',
      // "Opened" is reported by the contact's own app when the alert was on its screen (the rules let only
      // them set it). It shows the alert was displayed, not that the person read it.
      detail: d.seen === d.total
        ? `Opened on ${d.total === 1 ? 'your contact\u2019s phone' : `all ${d.total} contacts\u2019 phones`}.`
        : `Delivered to Raksha for ${plural(d.total)}${d.seen ? `, opened on ${d.seen}` : ''}. Their phones are notified, but we can't confirm anyone has opened it yet.`,
      tone: 'ok',
    };
  }
}

/** What the person who raised the alert sees. Location tracking itself lives in the store. */
export default function EmergencyOverlay() {
  const { activeAlert, stopSOS, contacts, sendAppMessage, locationError: error, enterDuress, alertDelivery, retryAlertDelivery, backgroundSharing } = useAppStore();
  const pathname = usePathname();
  const [confirmingSafe, setConfirmingSafe] = useState(false);
  const [slow, setSlow] = useState(false);
  const alertId = activeAlert?.alertId;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset per alert
    setSlow(false);
    if (!alertId) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [alertId]);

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

  const status = deliveryText(alertDelivery);
  const smsUrgent = status.tone === 'bad' || (slow && alertDelivery.sent < alertDelivery.total);
  const approximate = location?.accuracy !== undefined && location.accuracy > 500;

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
          <h1 className="text-[32px] font-bold tracking-[-0.025em]" data-testid="sos-status">{status.title}</h1>
          <p role="status" className={`text-[16px] mt-2 leading-snug ${status.tone === 'bad' ? 'text-sos font-medium' : 'text-secondary'}`}>
            {status.detail}
          </p>
          {alertDelivery.failed > 0 && (
            <button onClick={retryAlertDelivery} className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold chip px-3.5 py-2 rounded-full">
              <RotateCw className="w-4 h-4" /> Try again
            </button>
          )}
          {alertDelivery.seen > 0 && alertDelivery.seen < alertDelivery.total && (
            <p className="mt-2 text-[13px] text-safe flex items-center justify-center gap-1"><Eye className="w-3.5 h-3.5" /> Opened on {alertDelivery.seen} phone{alertDelivery.seen === 1 ? '' : 's'}</p>
          )}
        </div>

        <div className="mt-8 rounded-[20px] card overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2 text-[14px] font-medium">
            {location ? (
              approximate
                ? <><AlertTriangle className="w-4 h-4 text-warn" /><span>Approximate location only (±{Math.round(location.accuracy! / 100) / 10} km). Allow precise location for Raksha.</span></>
                : <><CheckCircle2 className="w-4 h-4 text-safe" /><span>{alertDelivery.sent > 0 ? 'Live location is being shared' : 'Location found'}</span></>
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
          <button onClick={sendSms} className={`w-full py-4 rounded-2xl font-semibold flex items-center justify-center gap-2 ${smsUrgent ? 'bg-ink text-on-ink' : 'chip'}`}>
            <MessageSquare className="w-5 h-5" /> {smsUrgent ? 'Send SMS to contacts now' : 'Also send SMS to contacts'}
          </button>
          <p className="text-[13px] text-tertiary text-center leading-snug px-2">
            {backgroundSharing
              ? 'Live location keeps updating with the screen locked or Raksha in the background. It stops if the phone is switched off, Raksha is force-stopped, or location permission is turned off.'
              : 'Keep Raksha open on screen. If you lock the phone or switch apps, live location may pause.'}
          </p>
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
