import { LegalPage } from '@/components/legal/LegalLayout';
import SecurityDocument from '@/components/legal/SecurityDocument';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Security & Data Protection – Raksha' };

export default function LegalSecurityPage() {
  return <LegalPage title="Security & Data Protection" version={LEGAL.privacyVersion}><SecurityDocument /></LegalPage>;
}
