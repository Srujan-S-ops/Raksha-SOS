"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import Link from 'next/link';
import { PageHeader } from '@/components/ui';
import { LEGAL, operator, contact } from '@/lib/legal';


/**
 * Public page for Google Play's "account deletion URL". It must name the app and the
 * developer, say how to delete from inside and outside the app, and what is kept.
 */
export default function DeleteAccountScreen() {
  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('Delete your account')} back />
      <main className="stagger max-w-lg mx-auto px-4 pt-4 space-y-7 text-[15px] leading-relaxed">
        <p className="text-secondary">
          {tRich('How to permanently delete your <b>{app}</b> account and data. {app} is published by {operator}.', { b: c => <strong>{c}</strong> }, { app: LEGAL.appName, operator })}
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t('In the app (immediate)')}</h2>
          <ol className="list-decimal pl-5 space-y-1 text-secondary">
            <li>{t('Open {app} and sign in.', { app: LEGAL.appName })}</li>
            <li>{tRich('Tap <b>Profile</b>, then <b>Edit</b>.', { b: c => <strong>{c}</strong> })}</li>
            <li>{tRich('Tap <b>Delete my account</b>, enter your password, type DELETE and confirm.', { b: c => <strong>{c}</strong> })}</li>
          </ol>
          <p className="text-secondary text-sm">{t('Your account and data are deleted straight away. This cannot be undone.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t('Without the app')}</h2>
          <p className="text-secondary">
            {t('If you no longer have the app or can\'t sign in, email {contact} from the email address you signed up with, with the subject “Delete my {app} account”. We will confirm the request and delete your account and data within 30 days.', { contact, app: LEGAL.appName })}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t('What is deleted')}</h2>
          <ul className="list-disc pl-5 space-y-1 text-secondary">
            <li>{t('Your login (email address, verified mobile number and password)')}</li>
            <li>{t('Your profile name')}</li>
            <li>{t('Your trusted contacts, contact requests and the permissions between you and other users')}</li>
            <li>{t('Alerts, live locations and messages in your inbox')}</li>
            <li>{t('Evidence clips you recorded')}</li>
            <li>{t('Your record of accepting the Terms')}</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t('What is kept')}</h2>
          <ul className="list-disc pl-5 space-y-1 text-secondary">
            <li>{t('Alerts and messages you already sent stay in your contacts\' own inboxes until they delete them, like a text message you have sent.')}</li>
            <li>{t('We keep nothing else, unless the law requires us to.')}</li>
          </ul>
        </section>

        <p className="text-sm text-secondary">
          {tRich('More detail: <a>Privacy Policy</a>.', { a: c => <Link href="/privacy#policy" className="underline underline-offset-2 text-fg">{c}</Link> })}
        </p>
      </main>
    </div>
  );
}
