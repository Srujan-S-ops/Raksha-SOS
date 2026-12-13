import React from 'react';
import Link from 'next/link';
import { contact } from '@/lib/legal';
import { Section, List } from './LegalLayout';

/** Security & Data Protection statement: the reasonable security practices Raksha follows (IT Act s.43A, DPDP Act s.8(5)). */
export default function SecurityDocument() {
  return (
    <>
      <p className="text-[15px] text-secondary leading-relaxed">
        This statement describes how Raksha protects your account and data. It forms part of our{' '}
        <Link href="/legal/terms" className="underline">Terms of Service</Link> and{' '}
        <Link href="/legal/privacy" className="underline">Privacy Policy</Link>.
      </p>

      <Section id="account" title="1. Account protection">
        <List>
          <li>Every account must verify its email address (by link) before it can send alerts, messages or contact requests. A changed email must be verified again. Nobody receives your alerts unless they accept your request in their own account.</li>
          <li>Passwords are handled by Google Firebase Authentication and are never stored or seen by us. Changing your password or email signs other devices out.</li>
          <li>Raksha does not send SMS codes and cannot be used to send SMS. New accounts from one network are limited by Google to block automated sign-ups.</li>
        </List>
      </Section>

      <Section id="device" title="2. On your phone">
        <List>
          <li><b>App lock:</b> if you set a Safety PIN, Raksha asks for it when you open the app. SOS and calling 112 always work from the lock screen without the PIN.</li>
          <li>The Safety PIN and duress PIN are stored only on your phone as salted SHA-256 hashes, never in plain text and never sent to us. Repeated wrong PINs cause increasing waiting times.</li>
          <li>During an SOS or safe walk, the token that lets Raksha keep sharing your location is encrypted with a key held in Android&apos;s secure hardware (Android Keystore) and deleted when it is no longer needed.</li>
          <li>Raksha&apos;s data is excluded from Android cloud backup and device-to-device transfer.</li>
          <li>The ongoing SOS notification shows no names or location on the lock screen.</li>
        </List>
      </Section>

      <Section id="server" title="3. In transit and on our servers">
        <List>
          <li>All traffic uses HTTPS/TLS. The Android app does not allow unencrypted connections.</li>
          <li>Server-side security rules decide every read and write: only you can read your data; only contacts you have accepted, and who have not been blocked, can send you alerts; a contact&apos;s copy of your alert can hold your location only while the alert is active; nobody can rewrite your alerts.</li>
          <li>Push notifications are rate-limited per sender, with a separate budget for red SOS alerts so they are not crowded out.</li>
          <li>Data is stored by Google Cloud, which maintains certifications such as ISO/IEC 27001 and SOC 2.</li>
        </List>
      </Section>

      <Section id="minimisation" title="4. Collecting as little as possible">
        <List>
          <li>Location is collected only during an alert or safe walk, and only the latest point is kept, never a history.</li>
          <li>Alerts are deleted after 30 days and messages after 90 days. Location is removed as soon as an alert is stopped.</li>
          <li>No advertising or analytics SDKs, and no selling of data.</li>
        </List>
      </Section>

      <Section id="incidents" title="5. Breaches">
        <p>If a personal data breach happens, we will contain it, investigate, and inform affected users and the Data Protection Board of India (and CERT-In where required) within the time the law sets.</p>
      </Section>

      <Section id="limits" title="6. Limits">
        <p>No system is perfectly secure. Keep your phone&apos;s screen lock on, keep Android and Raksha updated, and do not share your password or PIN.</p>
      </Section>

      <Section id="report" title="7. Reporting a vulnerability">
        <p>If you find a security problem, email {contact} with details. Please do not access other people&apos;s data or disrupt the service while testing. We will reply and fix confirmed issues as quickly as we can.</p>
      </Section>
    </>
  );
}
