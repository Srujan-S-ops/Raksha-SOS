"use client";
import { t } from '@/lib/i18n';
import React, { useState, useEffect } from 'react';
import { Check, MessageSquareText, Save } from 'lucide-react';
import { PageHeader, Card, SectionTitle, Button, IconTile } from '@/components/ui';
import { haptic } from '@/lib/haptics';

const DEFAULT_MESSAGE = 'HELP! I am in danger. Track my location here:';
const MAX = 300;

export default function SMSConfigPage() {
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const savedMsg = localStorage.getItem('customSmsMessage');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a saved preference
    if (savedMsg) setMessage(savedMsg);
  }, []);

  const handleSave = () => {
    localStorage.setItem('customSmsMessage', message);
    haptic.success();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('SMS backup message')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-2 space-y-7">
        <div className="flex gap-3.5 items-start px-1">
          <IconTile tone="warn"><MessageSquareText className="w-[18px] h-[18px]" /></IconTile>
          <p className="text-secondary text-[15px] font-medium leading-snug">
            {t('If you have no internet during an alert, Raksha can open your phone\'s SMS app with this message ready for your trusted contacts. You still press Send yourself, and your carrier, not Raksha, delivers it.')}</p>
        </div>

        <section>
          <SectionTitle>{t('Your message')}</SectionTitle>
          <Card className="p-4 space-y-4">
            <label htmlFor="sms-message" className="sr-only">{t('Emergency SMS message')}</label>
            <textarea
              id="sms-message"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX))}
              rows={4}
              maxLength={MAX}
              className="w-full field rounded-[14px] px-4 py-3 text-[16px] font-medium resize-none"
              placeholder={t('Enter your emergency message...')}
            />
            <div className="flex items-start justify-between gap-3 t-caption text-tertiary">
              <span>{t('A Google Maps link to your location is added to the end.')}</span>
              <span className="tabular-nums shrink-0">{message.length}/{MAX}</span>
            </div>
            <Button variant="primary" onClick={handleSave} aria-live="polite">
              {saved ? <><Check className="w-5 h-5" /> {t('Saved')}</> : <><Save className="w-5 h-5" /> {t('Save message')}</>}
            </Button>
          </Card>
        </section>
      </div>
    </div>
  );
}
