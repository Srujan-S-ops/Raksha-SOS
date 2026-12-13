"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { Calculator, ShieldAlert, UserPlus, MapPin, Eye, Phone, ChevronRight } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import CalculatorMode from '@/components/CalculatorMode';
import HoldSOSButton from '@/components/HoldSOSButton';
import SetupChecklist from '@/components/SetupChecklist';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';
import { deliveryText } from '@/components/EmergencyOverlay';
import { motion, AnimatePresence } from 'motion/react';
import { Card, GlassCard, SectionTitle, Button, IconTile, IconButton } from '@/components/ui';
import { spring, appear, list, listItem } from '@/lib/motion';
import { t, tk } from '@/lib/i18n';

const HELPLINES = [
  { number: '100', label: tk('Police') },
  { number: '1091', label: tk('Women Helpline') },
  { number: '108', label: tk('Ambulance') },
];

export default function Home() {
  const {
    triggerSOS, stopSOS, activeAlert, userName, contacts, contactRequests, authReady,
    setDisguiseActive, enterDuress, alertDelivery,
  } = useAppStore();
  const [showCalculator, setShowCalculator] = useState(false);
  const [confirmingSafe, setConfirmingSafe] = useState(false);
  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const firstName = (userName || '').split(' ')[0];


  const openCalculator = () => { setDisguiseActive(true); setShowCalculator(true); };
  const closeCalculator = () => { setDisguiseActive(false); setShowCalculator(false); };

  if (showCalculator) {
    return (
      <CalculatorMode
        onExit={closeCalculator}
        onSilentSOS={() => triggerSOS('red', { silent: true, evidenceMs: 10000 })}
        alertActive={!!activeAlert}
      />
    );
  }

  const confirmStop = () => setConfirmingSafe(true);

  return (
    <div className="min-h-screen pb-page">
      {/* Header */}
      <header className="pt-safe">
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring.gentle}
          className="max-w-lg mx-auto px-5 pt-7 pb-2 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-secondary text-[15px] font-semibold">{t('Stay safe')}{firstName ? ',' : ''}</p>
            <h1 className="t-title truncate">{firstName || t('Raksha')}</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <IconButton label={t('Open calculator disguise')} onClick={openCalculator} className="text-secondary">
              <Calculator className="w-[19px] h-[19px]" />
            </IconButton>
            <Link
              href="/profile"
              aria-label={t('Profile')}
              className="relative w-11 h-11 rounded-full bg-ink text-on-ink flex items-center justify-center font-bold text-[16px] shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_6px_16px_-8px_rgb(14_18_48/0.6)]"
            >
              {(userName || 'U').trim().charAt(0).toUpperCase()}
              {contactRequests.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-sos ring-2 ring-[var(--bg)]" />}
            </Link>
          </div>
        </motion.div>
      </header>

      <main className="max-w-lg mx-auto px-4 space-y-7">
        {/* Protection status */}
        <div className="min-h-[44px]">
          <AnimatePresence mode="wait" initial={false}>
            {authReady && (accepted > 0 ? (
              <motion.div key="protected" variants={appear} initial="hidden" animate="show" exit="exit"
                className="glass-tinted rounded-full pl-3 pr-4 py-2.5 inline-flex items-center gap-2.5 text-[14px] font-bold text-safe"
                style={{ ['--tint' as string]: 'var(--safe)' }}
              >
                <span className="relative flex w-2 h-2">
                  <span className="absolute inset-0 rounded-full bg-safe opacity-60 animate-ping ambient-loop" />
                  <span className="relative w-2 h-2 rounded-full bg-safe" />
                </span>
                {accepted === 1 ? t('Protected · 1 contact will be alerted') : t('Protected · {count} contacts will be alerted', { count: accepted })}
              </motion.div>
            ) : (
              <motion.div key="unprotected" variants={appear} initial="hidden" animate="show" exit="exit">
                <Link href="/contacts" className="glass-tinted glass-interactive flex items-center gap-3 rounded-[20px] px-4 py-3.5 text-warn" style={{ ['--tint' as string]: 'var(--warn)' }}>
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                  <span className="flex-1 text-[14px] font-bold leading-snug">{t('No contact has accepted yet, so SOS won\'t reach anyone.')}</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Link>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <AnimatePresence initial={false}>
          {contactRequests.length > 0 && (
            <motion.div key="requests" variants={appear} initial="hidden" animate="show" exit="exit">
              <Link href="/contacts" className="glass-tinted glass-interactive flex items-center gap-3 rounded-[20px] px-4 py-3.5 text-info" style={{ ['--tint' as string]: 'var(--info)' }}>
                <UserPlus className="w-5 h-5 shrink-0" />
                <span className="flex-1 text-[14px] font-bold">{contactRequests.length === 1 ? t('1 person wants you as a trusted contact') : t('{count} people want you as a trusted contact', { count: contactRequests.length })}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </Link>
            </motion.div>
          )}
        </AnimatePresence>

        {/* SOS */}
        <AnimatePresence mode="wait" initial={false}>
          {activeAlert ? (
            <motion.div key="active" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring.gentle}>
              <GlassCard material="glass-elevated" className="p-6 text-center overflow-hidden">
                <div className="relative w-20 h-20 mx-auto mb-5">
                  {activeAlert.level === 'red' && <>
                    <span aria-hidden className="absolute inset-0 rounded-full bg-sos/30 sos-ring ambient-loop" />
                    <span aria-hidden className="absolute inset-0 rounded-full bg-sos/30 sos-ring ambient-loop [animation-delay:1.2s]" />
                  </>}
                  <span className={`relative w-20 h-20 rounded-full flex items-center justify-center ${activeAlert.level === 'red' ? 'glass-sos' : ''}`}
                    style={activeAlert.level === 'red' ? undefined : { color: 'var(--warn)', background: 'color-mix(in srgb, var(--warn) 14%, transparent)' }}>
                    {activeAlert.level === 'yellow' ? <Eye className="w-9 h-9" /> : activeAlert.level === 'orange' ? <MapPin className="w-9 h-9" /> : <ShieldAlert className="w-9 h-9" />}
                  </span>
                </div>
                <p className="t-headline">
                  {activeAlert.level === 'red' ? t('SOS is active') : activeAlert.level === 'orange' ? t('Sharing your live location') : t('Contacts know you feel unsafe')}
                </p>
                <p role="status" className="text-[15px] text-secondary mt-1.5 mb-6 leading-snug">{deliveryText(alertDelivery).detail}</p>
                <Button variant="safe" onClick={confirmStop}>{t('I\'m safe now')}</Button>
              </GlassCard>
            </motion.div>
          ) : (
            <motion.section key="idle" className="pt-1" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring.gentle}>
              <HoldSOSButton
                label={t('SOS')}
                onTrigger={() => triggerSOS('red')}
                hint={accepted > 0
                  ? (accepted === 1 ? t('Alerts 1 trusted contact with your live location and records a short clip.') : t('Alerts {count} trusted contacts with your live location and records a short clip.', { count: accepted }))
                  : t('Add a trusted contact so your SOS reaches someone.')}
              />
            </motion.section>
          )}
        </AnimatePresence>

        {/* Lower-level alerts */}
        {!activeAlert && (
          <motion.div className="grid grid-cols-2 gap-3" variants={list} initial="hidden" animate="show">
            <motion.button variants={listItem} onClick={() => triggerSOS('orange')} className="card glass-interactive overflow-hidden text-left p-4 min-h-[124px] rounded-[24px] hover:bg-surface-2">
              <IconTile tone="info"><MapPin className="w-[18px] h-[18px]" /></IconTile>
              <p className="font-bold text-[15px] mt-3.5 tracking-[-0.01em]">{t('Share location')}</p>
              <p className="t-caption text-secondary mt-0.5">{t('Contacts follow you live')}</p>
            </motion.button>
            <motion.button variants={listItem} onClick={() => triggerSOS('yellow')} className="card glass-interactive overflow-hidden text-left p-4 min-h-[124px] rounded-[24px] hover:bg-surface-2">
              <IconTile tone="warn"><Eye className="w-[18px] h-[18px]" /></IconTile>
              <p className="font-bold text-[15px] mt-3.5 tracking-[-0.01em]">{t('I feel unsafe')}</p>
              <p className="t-caption text-secondary mt-0.5">{t('Quietly let them know')}</p>
            </motion.button>
          </motion.div>
        )}

        <SetupChecklist />

        {/* Emergency numbers */}
        <section>
          <SectionTitle>{t('Emergency numbers')}</SectionTitle>
          <Card className="overflow-hidden">
            <a href="tel:112" className="flex items-center gap-4 px-4 py-4 hover:bg-fill active:bg-fill-strong data-[pressed]:bg-fill-strong">
              <span className="w-12 h-12 rounded-full glass-sos flex items-center justify-center"><Phone className="w-5 h-5" /></span>
              <span className="flex-1">
                <span className="block text-[24px] font-extrabold tracking-[-0.02em] tabular-nums leading-tight">112</span>
                <span className="block t-caption text-secondary">{t('All emergencies · Police, fire, ambulance')}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-tertiary" strokeWidth={2.4} />
            </a>
            <div className="grid grid-cols-3 border-t border-line divide-x divide-line">
              {HELPLINES.map(h => (
                <a key={h.number} href={`tel:${h.number}`} className="py-3.5 min-h-[64px] hover:bg-fill active:bg-fill-strong data-[pressed]:bg-fill-strong text-center">
                  <span className="block text-[18px] font-bold tabular-nums tracking-[-0.01em]">{h.number}</span>
                  <span className="block text-[12px] text-secondary mt-0.5 leading-tight px-1 font-medium">{t(h.label)}</span>
                </a>
              ))}
            </div>
          </Card>
        </section>
      </main>

      <ConfirmSafeDialog
        open={confirmingSafe}
        title={t('Are you safe?')}
        description={t('Your contacts will be told the alert has ended.')}
        onSafe={() => { setConfirmingSafe(false); stopSOS(); }}
        onDuress={() => { setConfirmingSafe(false); enterDuress('alert'); }}
        onCancel={() => setConfirmingSafe(false)}
      />
    </div>
  );
}
