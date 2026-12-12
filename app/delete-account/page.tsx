import Link from 'next/link';
import { PageHeader } from '@/components/ui';
import { LEGAL, operator, contact } from '@/lib/legal';

export const metadata = { title: 'Delete your Raksha account' };

/**
 * Public page for Google Play's "account deletion URL". It must name the app and the
 * developer, say how to delete from inside and outside the app, and what is kept.
 */
export default function DeleteAccountPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <PageHeader title="Delete your account" back />
      <main className="max-w-lg mx-auto px-4 pt-4 space-y-7 text-[15px] leading-relaxed">
        <p className="text-slate-300">
          How to permanently delete your <strong>{LEGAL.appName}</strong> account and data. {LEGAL.appName} is published by {operator}.
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">In the app (immediate)</h2>
          <ol className="list-decimal pl-5 space-y-1 text-slate-300">
            <li>Open {LEGAL.appName} and sign in.</li>
            <li>Tap <strong>Profile</strong>, then <strong>Edit</strong>.</li>
            <li>Tap <strong>Delete my account</strong>, enter your password, type DELETE and confirm.</li>
          </ol>
          <p className="text-slate-400 text-sm">Your account and data are deleted straight away. This cannot be undone.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Without the app</h2>
          <p className="text-slate-300">
            If you no longer have the app or can&apos;t sign in, email {contact} from the email address you signed up with,
            with the subject &ldquo;Delete my {LEGAL.appName} account&rdquo;. We will confirm the request and delete your
            account and data within 30 days.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">What is deleted</h2>
          <ul className="list-disc pl-5 space-y-1 text-slate-300">
            <li>Your login (email address and password)</li>
            <li>Your profile: name and phone number</li>
            <li>Your trusted contacts, contact requests and the permissions between you and other users</li>
            <li>Alerts, live locations and messages in your inbox</li>
            <li>Evidence clips you recorded</li>
            <li>Your record of accepting the Terms</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">What is kept</h2>
          <ul className="list-disc pl-5 space-y-1 text-slate-300">
            <li>Alerts and messages you already sent stay in your contacts&apos; own inboxes until they delete them, like a text message you have sent.</li>
            <li>We keep nothing else, unless the law requires us to.</li>
          </ul>
        </section>

        <p className="text-sm text-slate-400">
          More detail: <Link href="/privacy#policy" className="underline underline-offset-2 text-slate-200">Privacy Policy</Link>.
        </p>
      </main>
    </div>
  );
}
