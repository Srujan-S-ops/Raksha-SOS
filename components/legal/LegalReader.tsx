"use client";
import { t, tk } from '@/lib/i18n';
import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import TermsDocument from '@/components/legal/TermsDocument';
import PrivacyDocument from '@/components/legal/PrivacyDocument';
import SecurityDocument from '@/components/legal/SecurityDocument';
import { LEGAL } from '@/lib/legal';

export type LegalDoc = 'terms' | 'privacy' | 'security';

const DOCS: Record<LegalDoc, { title: string; version: string; Body: () => React.ReactElement }> = {
  terms: { title: tk('Terms of Service'), version: LEGAL.termsVersion, Body: TermsDocument },
  privacy: { title: tk('Privacy Policy'), version: LEGAL.privacyVersion, Body: PrivacyDocument },
  security: { title: tk('Security & Data Protection'), version: LEGAL.privacyVersion, Body: SecurityDocument },
};
const ORDER: LegalDoc[] = ['terms', 'privacy', 'security'];
const PARAM = 'read';
const docInUrl = (): LegalDoc | null => {
  const d = new URLSearchParams(window.location.search).get(PARAM);
  return d && d in DOCS ? (d as LegalDoc) : null;
};

/**
 * Opens a legal document over the current screen instead of going to its page, so a form
 * behind it (sign-up, consent) keeps everything typed, password included.
 *
 * Opening adds a history entry (?read=terms), so Android's back key and the browser's Back
 * close the document rather than leaving the form.
 */
export function useLegalReader() {
  const [doc, setDoc] = useState<LegalDoc | null>(null);

  useEffect(() => {
    const sync = () => setDoc(docInUrl());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const open = useCallback((next: LegalDoc) => {
    if (docInUrl()) window.history.replaceState(null, '', `?${PARAM}=${next}`);
    else window.history.pushState(null, '', `?${PARAM}=${next}`);
    setDoc(next);
  }, []);
  const close = useCallback(() => {
    if (docInUrl()) window.history.back(); // popstate closes it
    else setDoc(null);
  }, []);

  // Into <body>: a parent with a transform (the screens animate in) would trap a fixed overlay.
  const reader = doc ? createPortal(<LegalReader doc={doc} onSwitch={open} onClose={close} />, document.body) : null;
  return { open, reader };
}

function LegalReader({ doc, onSwitch, onClose }: { doc: LegalDoc; onSwitch: (d: LegalDoc) => void; onClose: () => void }) {
  const { title, version, Body } = DOCS[doc];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Each document starts at its top.
  const scroller = React.useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [doc]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="reader-title"
         className="fixed inset-0 z-[950] bg-bg flex flex-col anim-scrim-in">
      <header className="glass border-x-0 border-t-0 rounded-none pt-safe shrink-0">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <h1 id="reader-title" className="flex-1 min-w-0 truncate text-[17px] font-bold tracking-[-0.015em]">{t(title)}</h1>
          <button type="button" onClick={onClose}
                  className="press min-h-[44px] px-4 rounded-full bg-fill text-[15px] font-semibold flex items-center gap-1.5">
            <X className="w-4 h-4" aria-hidden /> {t('Done')}
          </button>
        </div>
      </header>
      <div ref={scroller} className="flex-1 overflow-y-auto overscroll-contain">
        <main className="max-w-lg mx-auto px-4 pt-4 pb-safe space-y-7">
          <p className="text-sm text-secondary">{t('Version {version} · Last updated {date}', { version, date: LEGAL.lastUpdated })}</p>
          <Body />
          <nav aria-label={t('Other legal documents')} className="pt-4 pb-8 border-t border-line text-[14px] text-secondary flex flex-wrap gap-x-4 gap-y-2">
            {ORDER.filter(d => d !== doc).map(d => (
              <button key={d} type="button" onClick={() => onSwitch(d)} className="underline underline-offset-2 min-h-[44px]">
                {DOCS[d].title}
              </button>
            ))}
          </nav>
        </main>
      </div>
    </div>
  );
}
