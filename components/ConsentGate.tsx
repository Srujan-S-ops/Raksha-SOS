"use client";
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Phone } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { LEGAL } from '@/lib/legal';
import RakshaLogo from '@/components/RakshaLogo';

/**
 * Asks signed-in users who haven't accepted the current Terms/Privacy version
 * (e.g. accounts created before age confirmation existed) to accept once.
 * Sits below the SOS and incoming-alert screens, so emergencies always win.
 */
export default function ConsentGate() {
  const { needsConsent, acceptConsent, logout } = useAppStore();
  const pathname = usePathname();
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Signup writes consent itself; the legal pages must stay readable.
  if (!needsConsent || ['/signup', '/terms', '/privacy', '/delete-account'].includes(pathname)) return null;

  const accept = async () => {
    setSaving(true);
    setError('');
    try { await acceptConsent(); }
    catch { setError('Could not save. Check your connection and try again.'); }
    finally { setSaving(false); }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="consent-title"
         className="fixed inset-0 z-[45] bg-bg overflow-y-auto anim-scrim-in">
      <div className="min-h-full max-w-sm mx-auto px-6 py-10 flex flex-col justify-center gap-6">
        <RakshaLogo className="w-14 h-14 text-sos mx-auto" />
        <div className="text-center">
          <h1 id="consent-title" className="text-[26px] font-bold tracking-[-0.02em]">Before you continue</h1>
          <p className="text-secondary mt-2 text-[15px]">We&apos;ve added Terms of Use and a fuller Privacy Policy. Please confirm once.</p>
        </div>
        <ul className="text-[15px] text-secondary space-y-2 list-disc pl-5 card rounded-[20px] py-4 pr-4 pl-9">
          <li>Raksha is not an emergency service. In danger, call 112 first.</li>
          <li>Alerts can&apos;t be guaranteed to arrive, for example if a contact&apos;s app is closed.</li>
          <li>Raksha is for people aged {LEGAL.minAge} and over.</li>
        </ul>
        <label htmlFor="consent-agree" className="flex items-start gap-3 text-[15px] text-secondary cursor-pointer">
          <input id="consent-agree" type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
                 className="mt-0.5 w-5 h-5 shrink-0" />
          <span>
            I am {LEGAL.minAge} or older and agree to the{' '}
            <Link href="/terms" className="underline underline-offset-2 text-fg font-medium">Terms of Use</Link> and{' '}
            <Link href="/privacy#policy" className="underline underline-offset-2 text-fg font-medium">Privacy Policy</Link>.
          </span>
        </label>
        {error && <p role="alert" className="text-[14px] text-sos">{error}</p>}
        <button type="button" onClick={accept} disabled={!agreed || saving}
                className="w-full py-4 rounded-2xl bg-ink text-on-ink font-semibold disabled:opacity-40">
          {saving ? 'Saving…' : 'Continue'}
        </button>
        <a href="tel:112" className="w-full py-3.5 rounded-2xl bg-sos/10 text-sos font-semibold flex items-center justify-center gap-2">
          <Phone className="w-4 h-4" /> Emergency? Call 112
        </a>
        <button type="button" onClick={logout} className="text-[14px] text-tertiary underline underline-offset-2">Log out instead</button>
      </div>
    </div>
  );
}
