"use client";
import React from 'react';
import { Check } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { languages } from '@/lib/i18n';
import { PageHeader, Card } from '@/components/ui';

export default function LanguagePage() {
  const { language, setLanguage } = useAppStore();
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <PageHeader title="Language" back />
      <div className="max-w-lg mx-auto px-4 pt-4">
        <Card className="divide-y divide-slate-800 overflow-hidden" >
          <div role="radiogroup" aria-label="Language">
            {languages.map(l => (
              <button
                key={l.code}
                role="radio"
                aria-checked={language === l.code}
                onClick={() => setLanguage(l.code)}
                className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-slate-800/50 border-b border-slate-800 last:border-b-0"
              >
                <span>{l.name}</span>
                {language === l.code && <Check className="w-5 h-5 text-rose-400" />}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
