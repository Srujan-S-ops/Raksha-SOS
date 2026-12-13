"use client";
import { t } from '@/lib/i18n';
import React from 'react';
import { Check } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { languages } from '@/lib/i18n';
import { PageHeader, Card } from '@/components/ui';

export default function LanguagePage() {
  const { language, setLanguage } = useAppStore();
  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('Language')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-4">
        <Card className="divide-y divide-line overflow-hidden" >
          <div role="radiogroup" aria-label={t('Language')}>
            {languages.map(l => (
              <button
                key={l.code}
                role="radio"
                aria-checked={language === l.code}
                onClick={() => setLanguage(l.code)}
                className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-fill border-b border-line last:border-b-0"
              >
                <span>{l.name}</span>
                {language === l.code && <Check className="w-5 h-5 text-sos" />}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
