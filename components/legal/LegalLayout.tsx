import React from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui';
import { LEGAL } from '@/lib/legal';

export function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="space-y-2 scroll-mt-20">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      <div className="text-secondary text-[15px] leading-relaxed space-y-2">{children}</div>
    </section>
  );
}

export function List({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc pl-5 space-y-1.5">{children}</ul>;
}

/** Page frame shared by every legal document. */
export function LegalPage({ title, version, children }: { title: string; version: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={title} back />
      <main className="stagger max-w-lg mx-auto px-4 pt-4 space-y-7">
        <p className="text-sm text-secondary">
          Version {version} · Last updated {LEGAL.lastUpdated}
        </p>
        {children}
        <nav aria-label="Other legal documents" className="pt-4 border-t border-line text-[14px] text-secondary flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/legal" className="underline underline-offset-2">All legal documents</Link>
          <Link href="/legal/terms" className="underline underline-offset-2">Terms of Service</Link>
          <Link href="/legal/privacy" className="underline underline-offset-2">Privacy Policy</Link>
          <Link href="/legal/security" className="underline underline-offset-2">Security &amp; Data Protection</Link>
        </nav>
      </main>
    </div>
  );
}

export function NotEmergencyServiceNotice() {
  return (
    <div className="rounded-2xl bg-sos/10 p-4 text-sos">
      <p className="font-semibold">Raksha is not an emergency service.</p>
      <p className="text-sm mt-1 text-fg/80">
        If you are in danger, call <a href="tel:112" className="underline font-semibold">112</a> (or your local emergency number) first.
        Raksha only helps you reach people you have chosen. It cannot guarantee that an alert, location or message is delivered,
        delivered on time, or seen.
      </p>
    </div>
  );
}
