import Link from 'next/link';
import { PageHeader, Card, SectionTitle, ListGroup, ListRow } from '@/components/ui';
import RakshaLogo from '@/components/RakshaLogo';
import { LEGAL, operator, contact } from '@/lib/legal';
import { FileText, Lock, Trash2, Phone } from 'lucide-react';

export const metadata = { title: 'About Raksha' };

export default function AboutPage() {
  return (
    <div className="min-h-screen text-slate-100 pb-16">
      <PageHeader title="About" back />
      <main className="max-w-lg mx-auto px-4 pt-6 space-y-7">
        <section className="text-center">
          <RakshaLogo className="w-16 h-16 mx-auto text-rose-500" />
          <h2 className="text-2xl font-bold tracking-[-0.02em] mt-3">{LEGAL.appName}</h2>
          <p className="text-slate-400 text-sm mt-1">Version {LEGAL.version}</p>
          <p className="text-slate-300 mt-4 leading-relaxed text-pretty">
            Raksha lets the people you trust know when you need them, and shows them where you are only while you choose to share.
          </p>
        </section>

        {LEGAL.team.length > 0 && (
          <section>
            <SectionTitle>Made by</SectionTitle>
            <Card className="divide-y divide-white/[0.07]">
              {LEGAL.team.map(m => (
                <div key={m.name} className="px-4 py-3.5 flex items-baseline justify-between gap-3">
                  <span className="font-medium truncate">{m.name}</span>
                  {m.role && <span className="text-sm text-slate-400 shrink-0">{m.role}</span>}
                </div>
              ))}
            </Card>
          </section>
        )}

        <section>
          <SectionTitle>Legal</SectionTitle>
          <ListGroup>
            <ListRow href="/terms" icon={<FileText className="w-5 h-5 text-slate-300" />} label="Terms of use" />
            <ListRow href="/privacy" icon={<Lock className="w-5 h-5 text-slate-300" />} label="Privacy policy" />
            <ListRow href="/delete-account" icon={<Trash2 className="w-5 h-5 text-slate-300" />} label="Delete your account" />
          </ListGroup>
        </section>

        <Card className="p-4 flex gap-3 items-start">
          <Phone className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
          <p className="text-sm text-slate-300 leading-relaxed">
            Raksha is not an emergency service. In danger, call <a href="tel:112" className="font-semibold underline underline-offset-2">112</a>.
          </p>
        </Card>

        <p className="text-xs text-slate-500 text-center leading-relaxed">
          Published by {operator}. Questions, privacy requests and grievances: {contact}.{' '}
          <Link href="/privacy#policy" className="underline underline-offset-2">How we protect you</Link>
        </p>
      </main>
    </div>
  );
}
