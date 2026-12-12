"use client";
import React from 'react';
import Link from 'next/link';
import { CONSENT_ORDER, CONSENT_STATEMENTS, type ConsentChoices } from '@/lib/consent';

/** The four separate, required confirmations (sign-up and re-consent after a document changes). */
export default function ConsentChecklist({ value, onChange, idPrefix = 'agree' }: {
  value: ConsentChoices;
  onChange: (next: ConsentChoices) => void;
  idPrefix?: string;
}) {
  const link = 'underline underline-offset-2 text-fg font-medium';
  // The same words are saved with the acceptance (lib/consent.ts), so the record matches the screen.
  const items = CONSENT_ORDER.map(key => ({ key, label: CONSENT_STATEMENTS[key] }));
  const all = items.every(i => value[i.key]);
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-secondary mb-1">Your consent</legend>
      <p className="text-sm text-secondary">
        Please read the <Link href="/legal/terms" className={link}>Terms of Service</Link>,{' '}
        <Link href="/legal/privacy" className={link}>Privacy Policy</Link> and{' '}
        <Link href="/legal/security" className={link}>Security &amp; Data Protection</Link> statement.
      </p>
      <label htmlFor={`${idPrefix}-all`} className="flex items-start gap-3 text-[15px] cursor-pointer font-medium">
        <input id={`${idPrefix}-all`} type="checkbox" checked={all}
               onChange={e => onChange({ adult: e.target.checked, terms: e.target.checked, privacy: e.target.checked, notEmergency: e.target.checked })}
               className="mt-0.5 w-5 h-5 shrink-0" />
        <span>Agree to all of the following</span>
      </label>
      <div className="pl-3 border-l-2 border-line space-y-3">
        {items.map(i => (
          <label key={i.key} htmlFor={`${idPrefix}-${i.key}`} className="flex items-start gap-3 text-sm text-secondary cursor-pointer">
            <input id={`${idPrefix}-${i.key}`} type="checkbox" checked={value[i.key]}
                   onChange={e => onChange({ ...value, [i.key]: e.target.checked })}
                   className="mt-0.5 w-5 h-5 shrink-0" />
            <span>{i.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
