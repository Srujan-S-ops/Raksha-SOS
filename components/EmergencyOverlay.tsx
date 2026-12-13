"use client";
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';
import { useAppStore } from '@/lib/Store';
import { MapPin, ShieldAlert, Phone, MessageSquare, Loader2, CheckCircle2, AlertTriangle, RotateCw, Eye } from 'lucide-react';
import type { DeliverySummary } from '@/lib/sosLogic';
import { motion, AnimatePresence } from 'motion/react';
import { Button, StatusBadge } from '@/components/ui';
import { spring, appear } from '@/lib/motion';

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
        <motion.div
          initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.sheet}
          className="mx-3 mt-3 max-w-lg sm:mx-auto rounded-[22px] pl-4 pr-2 py-2 flex items-center gap-3 glass-elevated"
        >
          <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-warn" style={{ background: 'color-mix(in srgb, var(--warn) 15%, transparent)' }}>
            <MapPin className="w-[18px] h-[18px]" />
          </span>
          <p className="flex-1 text-[15px] font-bold text-fg leading-snug">{orange ? 'Sharing your live location' : 'Contacts know you feel unsafe'}</p>
          <button onClick={confirmStop} className="text-[15px] font-bold text-sos px-4 min-h-[44px] rounded-full hover:bg-sos/10">Stop</button>
        </motion.div>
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
      {/* Emergency atmosphere: a red light pooling from the top. Static, no flashing. */}
      <div aria-hidden className="fixed inset-x-0 top-0 h-[55vh] pointer-events-none" style={{ background: 'radial-gradient(90% 70% at 50% 0%, color-mix(in srgb, var(--sos) 22%, transparent), transparent 75%)' }} />
      <div className="relative min-h-full max-w-lg mx-auto px-5 pt-safe pb-8 flex flex-col">
        <motion.div className="pt-10 text-center" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring.gentle}>
          <div className="relative w-28 h-28 mx-auto mb-6">
            {/* Signal rings go out only while the alert is actually being delivered or delivered. */}
            {status.tone !== 'bad' && <>
              <span aria-hidden className="absolute inset-0 rounded-full bg-sos/30 sos-ring ambient-loop" />
              <span aria-hidden className="absolute inset-0 rounded-full bg-sos/30 sos-ring ambient-loop [animation-delay:0.8s]" />
              <span aria-hidden className="absolute inset-0 rounded-full bg-sos/30 sos-ring ambient-loop [animation-delay:1.6s]" />
            </>}
            <span className="relative w-28 h-28 rounded-full glass-sos flex items-center justify-center">
              <ShieldAlert className="w-12 h-12" />
            </span>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h1 key={status.title} variants={appear} initial="hidden" animate="show" exit="exit" className="t-title" data-testid="sos-status">{status.title}</motion.h1>
          </AnimatePresence>
          <p role="status" className={`text-[16px] mt-2.5 leading-snug ${status.tone === 'bad' ? 'text-sos font-bold' : 'text-secondary font-medium'}`}>
            {status.detail}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {alertDelivery.total > 0 && (
              // "Sent" = the server stored the alert for that contact; never more than it confirmed.
              <StatusBadge tone={status.tone === 'bad' ? 'sos' : status.tone === 'ok' ? 'safe' : 'warn'} live={status.tone === 'wait'}>
                {alertDelivery.sent} of {alertDelivery.total} sent
              </StatusBadge>
            )}
            {alertDelivery.failed > 0 && (
              <button onClick={retryAlertDelivery} className="inline-flex items-center gap-1.5 text-[14px] font-bold chip glass-interactive px-4 min-h-[40px] rounded-full">
                <RotateCw className="w-4 h-4" /> Try again
              </button>
            )}
          </div>
          {alertDelivery.seen > 0 && alertDelivery.seen < alertDelivery.total && (
            <p className="mt-2.5 text-[13px] font-semibold text-safe flex items-center justify-center gap-1"><Eye className="w-3.5 h-3.5" /> Opened on {alertDelivery.seen} phone{alertDelivery.seen === 1 ? '' : 's'}</p>
          )}
        </motion.div>

        <motion.div className="mt-8 rounded-[24px] card overflow-hidden" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.gentle, delay: 0.06 }}>
          <div className="px-4 py-3.5 flex items-center gap-2.5 text-[14px] font-semibold">
            {location ? (
              approximate
                ? <><AlertTriangle className="w-4 h-4 text-warn shrink-0" /><span>Approximate location only (±{Math.round(location.accuracy! / 100) / 10} km). Allow precise location for Raksha.</span></>
                : <><CheckCircle2 className="w-4 h-4 text-safe shrink-0" /><span>{alertDelivery.sent > 0 ? 'Live location is being shared' : 'Location found'}</span></>
            ) : (
              <><Loader2 className="w-4 h-4 animate-spin text-tertiary shrink-0" /><span className="text-secondary">{error || 'Finding your location…'}</span></>
            )}
          </div>
          {location && (
            <iframe
              title="Your live location"
              className="w-full h-48 border-0 map-embed"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - 0.005},${location.lat - 0.005},${location.lng + 0.005},${location.lat + 0.005}&layer=mapnik&marker=${location.lat},${location.lng}`}
            />
          )}
        </motion.div>

        <motion.div className="mt-6 space-y-3" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.gentle, delay: 0.1 }}>
          <a href="tel:112" className="glass-sos glass-interactive w-full min-h-[58px] rounded-[20px] font-extrabold text-[17px] tracking-[-0.01em] flex items-center justify-center gap-2.5">
            <Phone className="w-5 h-5" /> Call 112
          </a>
          <button onClick={sendSms} className={`glass-interactive overflow-hidden w-full min-h-[56px] rounded-[20px] font-bold flex items-center justify-center gap-2 ${smsUrgent ? 'bg-ink text-on-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_10px_24px_-14px_rgb(14_18_48/0.7)]' : 'chip'}`}>
            <MessageSquare className="w-5 h-5" /> {smsUrgent ? 'Send SMS to contacts now' : 'Also send SMS to contacts'}
          </button>
          <p className="t-caption text-tertiary text-center px-2">
            {backgroundSharing
              ? 'Live location keeps updating with the screen locked or Raksha in the background. It stops if the phone is switched off, Raksha is force-stopped, or location permission is turned off.'
              : 'Keep Raksha open on screen. If you lock the phone or switch apps, live location may pause.'}
          </p>
        </motion.div>

        <div className="flex-1" />
        <Button variant="safe" onClick={confirmStop} className="mt-10 min-h-[58px] text-[17px]">
          I&apos;m safe now
        </Button>
      </div>
      {dialog}
    </div>
  );
}
