import { LegalPage } from '@/components/legal/LegalLayout';
import TermsDocument from '@/components/legal/TermsDocument';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Terms of Service – Raksha' };

export default function LegalTermsPage() {
  return <LegalPage title="Terms of Service" version={LEGAL.termsVersion}><TermsDocument /></LegalPage>;
}
