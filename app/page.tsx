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
import { Card, SectionTitle, Button, IconTile } from '@/components/ui';
import { translations, AppLanguage } from '@/lib/i18n';

const HELPLINES = [
  { number: '100', key: 'police' as const },
  { number: '1091', key: 'womenHelpline' as const },
  { number: '108', key: 'ambulance' as const },
];

export default function Home() {
  const {
    triggerSOS, stopSOS, activeAlert, userName, language, contacts, contactRequests, authReady,
    setDisguiseActive, enterDuress, alertDelivery,
  } = useAppStore();
  const [showCalculator, setShowCalculator] = useState(false);
  const [confirmingSafe, setConfirmingSafe] = useState(false);
  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const firstName = (userName || '').split(' ')[0];

  const langKey = (translations[language as AppLanguage] ? language : 'en') as AppLanguage;
  const t = translations[langKey];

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
    <div className="min-h-screen pb-32">
      {/* Header */}
      <header className="pt-safe">
        <div className="max-w-lg mx-auto px-5 pt-6 pb-1 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-secondary text-[15px]">{t.staySafe}{firstName ? ',' : ''}</p>
            <h1 className="text-[30px] leading-tight font-bold tracking-[-0.025em] truncate">{firstName || 'Raksha'}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openCalculator}
              aria-label="Open calculator disguise"
              className="w-11 h-11 rounded-full glass flex items-center justify-center text-secondary"
            >
              <Calculator className="w-[19px] h-[19px]" />
            </button>
            <Link
              href="/profile"
              aria-label="Profile"
              className="relative w-11 h-11 rounded-full bg-ink text-on-ink flex items-center justify-center font-semibold text-[16px]"
            >
              {(userName || 'U').trim().charAt(0).toUpperCase()}
              {contactRequests.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-sos ring-2 ring-[var(--bg)]" />}
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 space-y-7">
        {/* Protection status */}
        {authReady && (
          accepted > 0 ? (
            <div className="mx-1 flex items-center gap-2 text-[14px] font-medium text-safe">
              <span className="relative flex w-2 h-2">
                <span className="absolute inset-0 rounded-full bg-safe opacity-60 animate-ping" />
                <span className="relative w-2 h-2 rounded-full bg-safe" />
              </span>
              Protected · {accepted} contact{accepted > 1 ? 's' : ''} will be alerted
            </div>
          ) : (
            <Link href="/contacts" className="flex items-center gap-3 rounded-2xl bg-warn/12 px-4 py-3 text-warn">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span className="flex-1 text-[14px] font-medium leading-snug">No contact has accepted yet, so SOS won&apos;t reach anyone.</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </Link>
          )
        )}

        {contactRequests.length > 0 && (
          <Link href="/contacts" className="flex items-center gap-3 rounded-2xl bg-info/10 px-4 py-3 text-info">
            <UserPlus className="w-5 h-5 shrink-0" />
            <span className="flex-1 text-[14px] font-medium">{contactRequests.length === 1 ? '1 person wants' : `${contactRequests.length} people want`} you as a trusted contact</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </Link>
        )}

        {/* SOS */}
        {activeAlert ? (
          <Card className="p-6 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-sos/12 flex items-center justify-center mb-4">
              <ShieldAlert className="w-8 h-8 text-sos" />
            </div>
            <p className="text-[19px] font-semibold tracking-[-0.01em]">
              {activeAlert.level === 'red' ? 'SOS is active' : activeAlert.level === 'orange' ? 'Sharing your live location' : 'Contacts know you feel unsafe'}
            </p>
            <p role="status" className="text-[15px] text-secondary mt-1 mb-5">{deliveryText(alertDelivery).detail}</p>
            <Button variant="safe" onClick={confirmStop}>I&apos;m safe now</Button>
          </Card>
        ) : (
          <section className="pt-2">
            <HoldSOSButton
              label={t.sos}
              onTrigger={() => triggerSOS('red')}
              hint={accepted > 0
                ? `Alerts ${accepted} trusted contact${accepted > 1 ? 's' : ''} with your live location and records a short clip.`
                : 'Add a trusted contact so your SOS reaches someone.'}
            />
          </section>
        )}

        {/* Lower-level alerts */}
        {!activeAlert && (
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => triggerSOS('orange')} className="card text-left p-4 rounded-[20px] hover:bg-surface-2">
              <IconTile tone="info"><MapPin className="w-[18px] h-[18px]" /></IconTile>
              <p className="font-semibold text-[15px] mt-3">Share location</p>
              <p className="text-[13px] text-secondary mt-0.5">Contacts follow you live</p>
            </button>
            <button onClick={() => triggerSOS('yellow')} className="card text-left p-4 rounded-[20px] hover:bg-surface-2">
              <IconTile tone="warn"><Eye className="w-[18px] h-[18px]" /></IconTile>
              <p className="font-semibold text-[15px] mt-3">I feel unsafe</p>
              <p className="text-[13px] text-secondary mt-0.5">Quietly let them know</p>
            </button>
          </div>
        )}

        <SetupChecklist />

        {/* Emergency numbers */}
        <section>
          <SectionTitle>Emergency numbers</SectionTitle>
          <Card className="overflow-hidden">
            <a href="tel:112" className="flex items-center gap-4 px-4 py-4 hover:bg-fill active:scale-100">
              <span className="w-11 h-11 rounded-full bg-sos text-white flex items-center justify-center shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]"><Phone className="w-5 h-5" /></span>
              <span className="flex-1">
                <span className="block text-[22px] font-bold tracking-[-0.01em] tabular-nums">112</span>
                <span className="block text-[13px] text-secondary">All emergencies · Police, fire, ambulance</span>
              </span>
              <ChevronRight className="w-4 h-4 text-tertiary" />
            </a>
            <div className="grid grid-cols-3 border-t border-line divide-x divide-line">
              {HELPLINES.map(h => (
                <a key={h.number} href={`tel:${h.number}`} className="py-3 hover:bg-fill text-center active:scale-100">
                  <span className="block text-[17px] font-semibold tabular-nums">{h.number}</span>
                  <span className="block text-[12px] text-secondary mt-0.5 leading-tight px-1">{t[h.key]}</span>
                </a>
              ))}
            </div>
          </Card>
        </section>
      </main>

      <ConfirmSafeDialog
        open={confirmingSafe}
        title="Are you safe?"
        description="Your contacts will be told the alert has ended."
        onSafe={() => { setConfirmingSafe(false); stopSOS(); }}
        onDuress={() => { setConfirmingSafe(false); enterDuress('alert'); }}
        onCancel={() => setConfirmingSafe(false)}
      />
    </div>
  );
}
