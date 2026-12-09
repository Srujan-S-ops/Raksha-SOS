"use client";
import React from 'react';
import { Calculator, Hand } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { PageHeader, Card, SectionTitle, Toggle } from '@/components/ui';

export default function AlertTriggersPage() {
  const { settings, updateSettings } = useAppStore();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <PageHeader title="Alert triggers" back />
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-6">
        <section>
          <SectionTitle>Always available</SectionTitle>
          <Card className="divide-y divide-slate-800">
            <div className="flex gap-3 px-4 py-4">
              <Hand className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Hold the SOS button</p>
                <p className="text-sm text-slate-400 mt-0.5">Hold for 2 seconds on Home to alert your contacts.</p>
              </div>
            </div>
            <div className="flex gap-3 px-4 py-4">
              <Calculator className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Silent SOS from the calculator</p>
                <p className="text-sm text-slate-400 mt-0.5 leading-relaxed">
                  Tap the calculator icon on Home to hide Raksha. Then tap <b className="text-slate-200">0 five times quickly</b>.
                  Your location and a 10-second clip go to your contacts while the screen still shows a calculator.
                  A short buzz confirms it was sent.
                </p>
              </div>
            </div>
          </Card>
        </section>

        <section>
          <SectionTitle>Hands-free</SectionTitle>
          <Card className="divide-y divide-slate-800">
            <Toggle
              label="Shake to alert"
              description="Shake your phone hard to start a 10-second countdown to SOS. You can cancel it."
              checked={settings.shakeToAlert}
              onChange={(v) => updateSettings({ shakeToAlert: v })}
            />
            <Toggle
              label='Say "help" to alert'
              description="Listens for help / bachao while Raksha is open, then starts the same countdown. Uses the microphone and more battery."
              checked={settings.voiceDetection}
              onChange={(v) => updateSettings({ voiceDetection: v })}
            />
          </Card>
        </section>
      </div>
    </div>
  );
}
