"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import Link from 'next/link';
import { PageHeader, Card, SectionTitle, ListGroup, ListRow } from '@/components/ui';
import RakshaLogo from '@/components/RakshaLogo';
import { LEGAL, operator, contact } from '@/lib/legal';
import { FileText, Trash2, Phone } from 'lucide-react';


export default function AboutScreen() {
  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('About')} back />
      <main className="stagger max-w-lg mx-auto px-4 pt-6 space-y-7">
        <section className="text-center">
          <RakshaLogo className="w-16 h-16 mx-auto text-sos" />
          <h2 className="text-2xl font-bold tracking-[-0.02em] mt-3">{LEGAL.appName}</h2>
          <p className="text-secondary text-sm mt-1">{t('Version {version}', { version: LEGAL.version })}</p>
          <p className="text-secondary mt-4 leading-relaxed text-pretty">
            {t('Raksha lets the people you trust know when you need them, and shows them where you are only while you choose to share.')}</p>
        </section>

        {LEGAL.team.length > 0 && (
          <section aria-label={t('Made by')}>
            <SectionTitle>{t('Made by')}</SectionTitle>
            <Card className="divide-y divide-line">
              {[...LEGAL.team].sort((a, b) => a.name.localeCompare(b.name)).map(m => (
                <div key={m.name} className="px-4 py-3.5 flex items-baseline justify-between gap-3">
                  <span className="font-medium truncate">{m.name}</span>
                  {m.role && <span className="text-sm text-secondary shrink-0">{m.role}</span>}
                </div>
              ))}
            </Card>
          </section>
        )}

        <section>
          <SectionTitle>{t('Legal')}</SectionTitle>
          <ListGroup>
            <ListRow href="/legal" icon={<FileText className="w-5 h-5 text-secondary" />} label={t('Legal: terms, privacy and security')} />
            <ListRow href="/delete-account" tone="sos" icon={<Trash2 className="w-5 h-5" />} label={t('Delete your account')} destructive />
          </ListGroup>
        </section>

        <Card className="p-4 flex gap-3 items-start">
          <Phone className="w-5 h-5 text-sos shrink-0 mt-0.5" />
          <p className="text-sm text-secondary leading-relaxed">
            {tRich('Raksha is not an emergency service. In danger, call <a>112</a>.', { a: c => <a href="tel:112" className="font-semibold underline underline-offset-2">{c}</a> })}
          </p>
        </Card>

        <p className="text-xs text-tertiary text-center leading-relaxed">
          {t('Published by {operator}. Questions, privacy requests and grievances: {contact}.', { operator, contact })}{' '}
          <Link href="/privacy#policy" className="underline underline-offset-2">{t('How we protect you')}</Link>
        </p>
      </main>
    </div>
  );
}
