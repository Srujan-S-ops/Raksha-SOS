import Link from 'next/link';
import { PageHeader } from '@/components/ui';
import { LEGAL, operator, contact } from '@/lib/legal';

export const metadata = { title: 'Terms of Use – Raksha' };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="text-slate-300 text-[15px] leading-relaxed space-y-2">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <PageHeader title="Terms of Use" back />
      <main className="max-w-lg mx-auto px-4 pt-4 space-y-7">
        <p className="text-sm text-slate-400">Last updated {LEGAL.lastUpdated}. These terms are an agreement between you and {operator}.</p>

        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-100">
          <p className="font-semibold">Raksha is not an emergency service.</p>
          <p className="text-sm mt-1 text-rose-100/90">
            If you are in danger, call <a href="tel:112" className="underline font-semibold">112</a> (or your local emergency number) first.
            Raksha only helps you reach people you have chosen. It cannot guarantee that an alert, location or message is delivered,
            delivered on time, or seen.
          </p>
        </div>

        <Section title="1. Who can use Raksha">
          <p>You must be at least {LEGAL.minAge} years old. By creating an account you confirm this. One account per person; keep your password and Safety PIN private.</p>
        </Section>

        <Section title="2. What Raksha does and does not do">
          <p>Raksha lets you send alerts, your live location, messages and short evidence clips to trusted contacts who have accepted your request.</p>
          <p>Delivery depends on things outside our control: your phone&apos;s battery, signal, internet connection, location accuracy, permissions, operating-system settings, and whether your contacts&apos; phones are on, online and have Raksha open. Alerts are not delivered while a contact&apos;s app is closed. Do not rely on Raksha as your only way to get help.</p>
        </Section>

        <Section title="3. Acceptable use">
          <p>You agree not to use Raksha to:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>track, monitor or harass anyone, or add someone as a contact without their knowledge;</li>
            <li>send false alerts or misuse emergency numbers;</li>
            <li>upload content that is unlawful or that you have no right to share;</li>
            <li>break, probe or overload the service, or access another person&apos;s data.</li>
          </ul>
          <p>We may suspend or delete accounts that break these rules.</p>
        </Section>

        <Section title="4. Your content">
          <p>You own what you send. You let us store and transmit it only to run Raksha for you and your contacts. You are responsible for the contact details you add; only add people who agree to be your trusted contacts.</p>
        </Section>

        <Section title="5. Privacy">
          <p>How we handle your data is explained in the <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
        </Section>

        <Section title="6. No warranty">
          <p>Raksha is provided &quot;as is&quot; and &quot;as available&quot;, free of charge. To the extent the law allows, we make no promise that it will be uninterrupted, error-free, or fit for any particular purpose.</p>
        </Section>

        <Section title="7. Limitation of liability">
          <p>To the extent the law allows, {operator} is not liable for any harm, loss or damage arising from an alert, location or message that was not sent, delivered or acted on, or from any other use of or inability to use Raksha. Nothing in these terms limits liability that cannot be limited by law.</p>
        </Section>

        <Section title="8. Ending your account">
          <p>You can delete your account at any time from Profile → Edit → Delete my account. We may stop offering Raksha; if we do, we will try to give notice in the app.</p>
        </Section>

        <Section title="9. Changes and law">
          <p>We may update these terms; if the changes are significant we will ask you to accept them again. These terms are governed by the laws of {LEGAL.governingLaw}.</p>
          <p>Questions or complaints: {contact}.</p>
        </Section>
      </main>
    </div>
  );
}
