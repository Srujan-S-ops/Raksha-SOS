import Link from 'next/link';
import { FileText, Lock, ShieldCheck, Trash2, ChevronRight } from 'lucide-react';
import { PageHeader, Card } from '@/components/ui';
import { NotEmergencyServiceNotice } from '@/components/legal/LegalLayout';
import { LEGAL, operator, contact } from '@/lib/legal';

export const metadata = { title: 'Legal – Raksha' };

const DOCS = [
  { href: '/legal/terms', icon: FileText, title: 'Terms of Service', body: 'The agreement for using Raksha: what it does, what it cannot do, and your responsibilities.', version: LEGAL.termsVersion },
  { href: '/legal/privacy', icon: Lock, title: 'Privacy Policy', body: 'What data we collect, why, who sees it, how long we keep it, and your rights under the DPDP Act.', version: LEGAL.privacyVersion },
  { href: '/legal/security', icon: ShieldCheck, title: 'Security & Data Protection', body: 'How your account, PIN, location and messages are protected.', version: LEGAL.privacyVersion },
  { href: '/delete-account', icon: Trash2, title: 'Delete your account', body: 'Remove your account and data, with or without the app.', version: '' },
];

export default function LegalIndexPage() {
  return (
    <div className="min-h-screen pb-page">
      <PageHeader title="Legal" back />
      <main className="stagger max-w-lg mx-auto px-4 pt-4 space-y-4">
        <p className="text-sm text-secondary">Raksha is operated by {operator}. Questions: {contact}. Last updated {LEGAL.lastUpdated}.</p>
        <NotEmergencyServiceNotice />
        {DOCS.map(({ href, icon: Icon, title, body, version }) => (
          <Link key={href} href={href} className="block">
            <Card className="p-4 flex gap-3 items-center">
              <span className="w-10 h-10 rounded-xl bg-fill flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-secondary leading-snug mt-0.5">{body}</span>
                {version && <span className="block text-[12px] text-tertiary mt-1">Version {version}</span>}
              </span>
              <ChevronRight className="w-4 h-4 text-tertiary shrink-0" />
            </Card>
          </Link>
        ))}
      </main>
    </div>
  );
}
