import { LegalPage } from '@/components/legal/LegalLayout';
import PrivacyDocument from '@/components/legal/PrivacyDocument';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Privacy Policy – Raksha' };

export default function LegalPrivacyPage() {
  return <LegalPage title="Privacy Policy" version={LEGAL.privacyVersion}><PrivacyDocument /></LegalPage>;
}
