"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React, { useEffect, useState } from 'react';
import { Calculator, Hand } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { PageHeader, Card, SectionTitle, Toggle, Button } from '@/components/ui';
import ShakeTest from '@/components/ShakeTest';
import { hapticsEnabled, setHapticsEnabled, haptic } from '@/lib/haptics';

export default function AlertTriggersPage() {
  const { settings, updateSettings } = useAppStore();
  const [haptics, setHaptics] = useState(true);
  const [testingShake, setTestingShake] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved preference after mount
  useEffect(() => setHaptics(hapticsEnabled()), []);

  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('Alert triggers')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-4 space-y-6">
        <section>
          <SectionTitle>{t('Always available')}</SectionTitle>
          <Card className="divide-y divide-line">
            <div className="flex gap-3 px-4 py-4">
              <Hand className="w-5 h-5 text-sos shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">{t('Hold the SOS button')}</p>
                <p className="text-sm text-secondary mt-0.5">{t('Hold for 2 seconds on Home to alert your contacts.')}</p>
              </div>
            </div>
            <div className="flex gap-3 px-4 py-4">
              <Calculator className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">{t('Silent SOS from the calculator')}</p>
                <p className="text-sm text-secondary mt-0.5 leading-relaxed">
                  {tRich('Tap the calculator icon on Home to hide Raksha. Then tap <b>0 five times quickly</b>. Your location and a 10-second clip go to your contacts while the screen still shows a calculator. A short buzz confirms it was sent.', { b: c => <b className="text-fg">{c}</b> })}
                </p>
              </div>
            </div>
          </Card>
        </section>

        <section>
          <SectionTitle>{t('Hands-free')}</SectionTitle>
          <Card className="divide-y divide-line">
            <Toggle
              label={t('Shake to alert')}
              description={t('Shake your phone hard back and forth 4 times, quickly, to start a 10-second countdown to SOS. You can cancel it. Putting the phone down or small movements don\'t count.')}
              checked={settings.shakeToAlert}
              onChange={(v) => updateSettings({ shakeToAlert: v })}
            />
            {testingShake ? (
              <ShakeTest onDone={() => setTestingShake(false)} />
            ) : (
              <div className="px-4 py-3">
                <Button variant="secondary" onClick={() => setTestingShake(true)}>{t('Test shake')}</Button>
                <p className="t-caption text-tertiary mt-2">{t('Works while Raksha is open on screen. Nothing is sent while testing.')}</p>
              </div>
            )}
            <Toggle
              label={t('Say "help" to alert')}
              description={t('Listens for help / bachao while Raksha is open, then starts the same countdown. Uses the microphone and more battery.')}
              checked={settings.voiceDetection}
              onChange={(v) => updateSettings({ voiceDetection: v })}
            />
          </Card>
        </section>

        <section>
          <SectionTitle>{t('Feedback')}</SectionTitle>
          <Card>
            <Toggle
              label={t('Vibration on touch')}
              description={t('A light tap when you press buttons and switches. SOS, its halfway point and alarms always vibrate, even with this off.')}
              checked={haptics}
              onChange={(v) => { setHapticsEnabled(v); setHaptics(v); if (v) haptic.selection(); }}
            />
          </Card>
        </section>
      </div>
    </div>
  );
}
