"use client";
import { t } from '@/lib/i18n';
import React from 'react';
import { CONSENT_ORDER, CONSENT_STATEMENTS, type ConsentChoices } from '@/lib/consent';
import { useLegalReader, type LegalDoc } from '@/components/legal/LegalReader';

/** Document names inside the statements, and the document each opens. */
const DOC_NAMES: [string, LegalDoc][] = [
  ['Terms of Service', 'terms'],
  ['Privacy Policy', 'privacy'],
  ['Security & Data Protection', 'security'],
];
const DOC_PATTERN = new RegExp(`(${DOC_NAMES.map(([name]) => name.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')).join('|')})`);

/**
 * A statement with each document name turned into a link that opens it. The words stay exactly
 * as saved with the consent record (lib/consent.ts): only their presentation changes.
 */
function Statement({ text, onRead }: { text: string; onRead: (doc: LegalDoc) => void }) {
  return (
    <>
      {text.split(DOC_PATTERN).map((part, i) => {
        const doc = DOC_NAMES.find(([name]) => name === part)?.[1];
        if (!doc) return <React.Fragment key={i}>{part}</React.Fragment>;
        return (
          <button key={i} type="button"
                  // Reading a document must not tick or untick the box it sits in.
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRead(doc); }}
                  className="inline underline underline-offset-2 text-fg font-semibold">
            {part}
          </button>
        );
      })}
    </>
  );
}

/** The four separate, required confirmations (sign-up and re-consent after a document changes). */
export default function ConsentChecklist({ value, onChange, idPrefix = 'agree', onRead }: {
  value: ConsentChoices;
  onChange: (next: ConsentChoices) => void;
  idPrefix?: string;
  /** Opens a document. Without it the checklist opens documents itself. */
  onRead?: (doc: LegalDoc) => void;
}) {
  const own = useLegalReader();
  const read = onRead ?? own.open;
  // The same words are saved with the acceptance (lib/consent.ts), so the record matches the screen.
  const items = CONSENT_ORDER.map(key => ({ key, label: CONSENT_STATEMENTS[key] }));
  const all = items.every(i => value[i.key]);
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-secondary mb-1">{t('Your consent')}</legend>
      <p className="text-sm text-secondary">{t('Tap a document’s name to read it. What you’ve typed stays as it is.')}</p>
      <label htmlFor={`${idPrefix}-all`} className="flex items-start gap-3 text-[15px] cursor-pointer font-medium">
        <input id={`${idPrefix}-all`} type="checkbox" checked={all}
               onChange={e => onChange({ adult: e.target.checked, terms: e.target.checked, privacy: e.target.checked, notEmergency: e.target.checked })}
               className="mt-0.5 w-5 h-5 shrink-0" />
        <span>{t('Agree to all of the following')}</span>
      </label>
      <div className="pl-3 border-l-2 border-line space-y-3">
        {items.map(i => (
          <label key={i.key} htmlFor={`${idPrefix}-${i.key}`} className="flex items-start gap-3 text-sm text-secondary cursor-pointer">
            <input id={`${idPrefix}-${i.key}`} type="checkbox" checked={value[i.key]}
                   onChange={e => onChange({ ...value, [i.key]: e.target.checked })}
                   className="mt-0.5 w-5 h-5 shrink-0" />
            <span><Statement text={i.label} onRead={read} /></span>
          </label>
        ))}
      </div>
      {!onRead && own.reader}
    </fieldset>
  );
}
