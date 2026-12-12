import { LegalPage } from '@/components/legal/LegalLayout';
import TermsDocument from '@/components/legal/TermsDocument';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Terms of Service – Raksha' };

/** Kept so existing links (store listing, older app versions) still work; same document as /legal/terms. */
export default function TermsPage() {
  return <LegalPage title="Terms of Service" version={LEGAL.termsVersion}><TermsDocument /></LegalPage>;
}
