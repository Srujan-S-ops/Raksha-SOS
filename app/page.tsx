"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { Calculator, ShieldCheck, ShieldAlert, UserPlus, MapPin, Eye, Phone } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import CalculatorMode from '@/components/CalculatorMode';
import HoldSOSButton from '@/components/HoldSOSButton';
import SetupChecklist from '@/components/SetupChecklist';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';
import { Card, SectionTitle } from '@/components/ui';
import { translations, AppLanguage } from '@/lib/i18n';

const HELPLINES = [
  { number: '100', key: 'police' as const },
  { number: '1091', key: 'womenHelpline' as const },
  { number: '108', key: 'ambulance' as const },
];

export default function Home() {
  const {
    triggerSOS, stopSOS, activeAlert, userName, language, contacts, contactRequests, authReady,
    setDisguiseActive, enterDuress,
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
    <div className="min-h-screen bg-slate-950 pb-28">
      {/* Header */}
      <header className="pt-safe">
        <div className="max-w-lg mx-auto px-4 pt-5 pb-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-slate-400 text-sm">{t.staySafe}{firstName ? ',' : ''}</p>
            <h1 className="text-2xl font-bold truncate">{firstName || 'Raksha'}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openCalculator}
              aria-label="Open calculator disguise"
              className="w-11 h-11 rounded-full bg-slate-900 border border-slate-800 hover:bg-slate-800 flex items-center justify-center text-slate-400"
            >
              <Calculator className="w-5 h-5" />
            </button>
            <Link
              href="/profile"
              aria-label="Profile"
              className="relative w-11 h-11 rounded-full bg-slate-800 border border-slate-700 hover:bg-slate-700 flex items-center justify-center font-semibold"
            >
              {(userName || 'U').trim().charAt(0).toUpperCase()}
              {contactRequests.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-slate-950" />}
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 space-y-6">
        {/* Protection status */}
        {authReady && (
          accepted > 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-4 py-2 w-fit">
              <ShieldCheck className="w-4 h-4" />
              Protected · {accepted} contact{accepted > 1 ? 's' : ''} will be alerted
            </div>
          ) : (
            <Link href="/contacts" className="flex items-center gap-2 text-sm text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-2xl px-4 py-3">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              No contact has accepted yet, so SOS won&apos;t reach anyone. Add one →
            </Link>
          )
        )}

        {contactRequests.length > 0 && (
          <Link href="/contacts" className="flex items-center gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-sky-200">
            <UserPlus className="w-5 h-5 shrink-0" />
            <span className="text-sm">{contactRequests.length === 1 ? '1 person wants' : `${contactRequests.length} people want`} you as a trusted contact. Review</span>
          </Link>
        )}

        {/* SOS */}
        {activeAlert ? (
          <Card className="p-6 text-center border-rose-500/40">
            <div className="w-16 h-16 mx-auto rounded-full bg-rose-500/15 flex items-center justify-center mb-4">
              <ShieldAlert className="w-8 h-8 text-rose-400" />
            </div>
            <p className="text-lg font-semibold">
              {activeAlert.level === 'red' ? 'SOS is active' : activeAlert.level === 'orange' ? 'Sharing your live location' : 'Contacts know you feel unsafe'}
            </p>
            <p className="text-sm text-slate-400 mt-1 mb-5">Your trusted contacts are receiving your live location.</p>
            <button onClick={confirmStop} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold">
              I&apos;m safe now
            </button>
          </Card>
        ) : (
          <section className="pt-4 pb-2">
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
            <button
              onClick={() => triggerSOS('orange')}
              className="text-left p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:bg-slate-800/70 active:scale-[0.98] transition"
            >
              <MapPin className="w-6 h-6 text-orange-400 mb-3" />
              <p className="font-semibold">Share location</p>
              <p className="text-xs text-slate-400 mt-0.5">Contacts follow you live</p>
            </button>
            <button
              onClick={() => triggerSOS('yellow')}
              className="text-left p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:bg-slate-800/70 active:scale-[0.98] transition"
            >
              <Eye className="w-6 h-6 text-amber-300 mb-3" />
              <p className="font-semibold">I feel unsafe</p>
              <p className="text-xs text-slate-400 mt-0.5">Quietly let them know</p>
            </button>
          </div>
        )}

        <SetupChecklist />

        {/* Emergency numbers */}
        <section>
          <SectionTitle>Emergency numbers</SectionTitle>
          <a
            href="tel:112"
            className="flex items-center gap-4 p-4 rounded-2xl bg-rose-600/15 border border-rose-500/30 hover:bg-rose-600/25 transition mb-3"
          >
            <span className="w-11 h-11 rounded-xl bg-rose-600 flex items-center justify-center"><Phone className="w-5 h-5" /></span>
            <span className="flex-1">
              <span className="block text-xl font-bold">112</span>
              <span className="block text-sm text-rose-200/80">All emergencies · Police, fire, ambulance</span>
            </span>
          </a>
          <div className="grid grid-cols-3 gap-3">
            {HELPLINES.map(h => (
              <a key={h.number} href={`tel:${h.number}`} className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 hover:bg-slate-800/70 text-center transition">
                <span className="block text-lg font-bold">{h.number}</span>
                <span className="block text-xs text-slate-400 mt-0.5 leading-tight">{t[h.key]}</span>
              </a>
            ))}
          </div>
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
