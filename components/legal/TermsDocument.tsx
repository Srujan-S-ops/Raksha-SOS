import React from 'react';
import Link from 'next/link';
import { LEGAL, operator, contact, grievanceOfficer } from '@/lib/legal';
import { Section, List, NotEmergencyServiceNotice } from './LegalLayout';

/**
 * Terms of Service. Written for India (Information Technology Act, 2000 and the IT Rules, 2021;
 * Digital Personal Data Protection Act, 2023; Indian Contract Act, 1872; Consumer Protection Act, 2019).
 * Have a qualified lawyer review before publishing.
 */
export default function TermsDocument() {
  return (
    <>
      <p className="text-[15px] text-secondary leading-relaxed">
        These Terms of Service (&quot;Terms&quot;) are a binding agreement between you and {operator} (&quot;we&quot;, &quot;us&quot;),
        who operates the Raksha mobile app and website (together, &quot;Raksha&quot; or the &quot;Service&quot;). By creating an account or
        using Raksha you confirm that you have read, understood and agree to these Terms, our{' '}
        <Link href="/legal/privacy" className="underline">Privacy Policy</Link> and our{' '}
        <Link href="/legal/security" className="underline">Security &amp; Data Protection</Link> statement. If you do not agree, do not use Raksha.
      </p>

      <NotEmergencyServiceNotice />

      <Section id="eligibility" title="1. Eligibility">
        <List>
          <li>You must be at least {LEGAL.minAge} years old and able to enter into a contract under Indian law.</li>
          <li>You may hold only one account, in your own name, with an email address that belongs to you.</li>
          <li>You must give accurate information and keep it up to date. If you change your email, you must verify the new one in the app.</li>
        </List>
      </Section>

      <Section id="service" title="2. What Raksha does">
        <p>Raksha lets you:</p>
        <List>
          <li>send SOS and other alerts, your location, messages and short evidence clips to trusted contacts who have accepted your request;</li>
          <li>run a safe-walk timer that alerts your contacts if you do not check in;</li>
          <li>receive alerts from people who have added you as their trusted contact, if you accept them;</li>
          <li>use safety tools such as a disguise calculator, fake call, maps of nearby help, and helpline numbers.</li>
        </List>
        <p>Raksha is provided free of charge. We may add, change or remove features at any time.</p>
      </Section>

      <Section id="limits" title="3. What Raksha cannot do">
        <p>Raksha works over the internet and depends on things outside our control, including:</p>
        <List>
          <li>your phone&apos;s battery, signal, internet connection, GPS accuracy, permissions and battery-saving settings;</li>
          <li>Android rules: if the app is force-stopped, the phone is switched off or restarted, or location permission is withdrawn, live location stops until you open Raksha again;</li>
          <li>your contacts&apos; phones being on, online and able to show notifications;</li>
          <li>third-party services such as Google Firebase, Google Play services and mobile networks.</li>
        </List>
        <p>Raksha does not contact the police, ambulance or any authority for you. <b>Do not rely on Raksha as your only way to get help. In an emergency in India, call 112.</b></p>
        <p>A red SOS records a short clip with your camera and microphone. Android may show a camera or microphone indicator while it records, including during a hidden SOS.</p>
      </Section>

      <Section id="contacts" title="4. Trusted contacts">
        <List>
          <li>Add only people who know you and agree to receive your alerts. A person receives your alerts only after they accept your request in their own account.</li>
          <li>When you type a contact&apos;s phone number (for the SMS backup or calling), you confirm that you have their permission to use it for this purpose and that the number is correct. Raksha does not verify these numbers.</li>
          <li>Contacts can remove or block you at any time, and you can remove them. After removal, they stop receiving your alerts and location.</li>
        </List>
      </Section>

      <Section id="security" title="5. Your account and Safety PIN">
        <List>
          <li>Keep your password and Safety PIN secret. You are responsible for activity on your account unless it results from our failure.</li>
          <li>The Safety PIN is stored only on your phone. If you forget it you can reset it by entering your account password.</li>
          <li>The duress PIN is a safety feature: it appears to succeed but alerts your contacts. Use it only when you are being forced.</li>
          <li>Tell us at {contact} straight away if you suspect someone else has access to your account.</li>
        </List>
      </Section>

      <Section id="acceptable-use" title="6. Acceptable use">
        <p>You agree not to use Raksha to:</p>
        <List>
          <li>track, monitor, stalk or harass anyone, or add someone as a contact without their knowledge or consent;</li>
          <li>send false alerts, impersonate another person, or misuse emergency numbers;</li>
          <li>upload or send content that is unlawful, obscene, defamatory, invades privacy, infringes intellectual property, or harms children (see Rule 3(1)(b) of the IT Rules, 2021);</li>
          <li>create accounts automatically, abuse email verification, or get around rate limits;</li>
          <li>probe, scan, reverse-engineer, overload or interfere with the Service, or access another person&apos;s data;</li>
          <li>use evidence clips for anything other than your safety and lawful purposes. A clip may capture other people; you are responsible for how you share it beyond your trusted contacts.</li>
        </List>
        <p>You can report anyone who breaks these rules from the Contacts screen (Report, next to Block). We review reports. We may remove content, suspend or delete accounts, and report to authorities where required by law, if these rules are broken.</p>
      </Section>

      <Section id="content" title="7. Your content">
        <p>You keep ownership of what you send through Raksha. You give us a limited, non-exclusive, royalty-free licence to store, copy and transmit it only to provide the Service to you and the contacts you choose, and as described in the Privacy Policy. This licence ends when the content is deleted, except for copies we must keep by law.</p>
      </Section>

      <Section id="privacy" title="8. Privacy and consent">
        <p>We process personal data as set out in the <Link href="/legal/privacy" className="underline">Privacy Policy</Link>, based on the consent you give when you create your account, and for the legitimate uses permitted by the Digital Personal Data Protection Act, 2023 (including responding to a threat to life or health). Each acceptance of these Terms and the Privacy Policy is recorded against your account with the version and time.</p>
      </Section>

      <Section id="ip" title="9. Our intellectual property">
        <p>The Raksha name, logo, design and software belong to {operator} or its licensors. You may use the app for personal, non-commercial purposes. You may not copy, modify or distribute it except as allowed by law or by open-source licences that apply to parts of it.</p>
      </Section>

      <Section id="third-parties" title="10. Third-party services">
        <p>Raksha uses services from other companies (for example Google Firebase, Google Play services, OpenStreetMap and YouTube). Their terms and privacy policies apply to them. We are not responsible for services we do not control.</p>
      </Section>

      <Section id="warranty" title="11. Disclaimer">
        <p>To the fullest extent permitted by law, Raksha is provided &quot;as is&quot; and &quot;as available&quot;, without warranties of any kind, express or implied, including that it will be uninterrupted, timely, secure, error-free, or that alerts will be delivered or acted on.</p>
      </Section>

      <Section id="liability" title="12. Limitation of liability">
        <p>To the fullest extent permitted by law, {operator} will not be liable for any indirect, incidental, special or consequential loss, or for any harm, loss or damage arising from an alert, location, message or clip that was not sent, delivered, received or acted on, or from any other use of or inability to use Raksha. Because the Service is free, our total liability for any claim relating to it is limited to ₹1,000. Nothing in these Terms excludes or limits liability that cannot be excluded or limited under applicable law, including liability for fraud or for death or personal injury caused by our negligence.</p>
      </Section>

      <Section id="indemnity" title="13. Indemnity">
        <p>You agree to compensate us for reasonable losses and costs arising from your breach of these Terms or your misuse of Raksha, including claims by people you add as contacts.</p>
      </Section>

      <Section id="termination" title="14. Ending the agreement">
        <List>
          <li>You can stop using Raksha and delete your account at any time (Profile → Edit → Delete my account, or at <Link href="/delete-account" className="underline">/delete-account</Link>).</li>
          <li>We may suspend or close your account if you break these Terms, if required by law, or if we stop offering Raksha. Where reasonable we will tell you in advance in the app or by email.</li>
          <li>Sections 7 (to the extent needed), 11, 12, 13 and 16 continue after the agreement ends.</li>
        </List>
      </Section>

      <Section id="changes" title="15. Changes to these Terms">
        <p>We may update these Terms. We will change the version and date above. If a change is material, the app will ask you to accept the new version before you continue; you may delete your account instead. Your acceptance is recorded.</p>
      </Section>

      <Section id="law" title="16. Governing law and disputes">
        <p>These Terms are governed by the laws of {LEGAL.governingLaw}. Before going to court, please contact us so we can try to resolve the issue. Subject to any rights you have under the Consumer Protection Act, 2019, the courts of India having jurisdiction will decide disputes.</p>
      </Section>

      <Section id="grievance" title="17. Grievance Officer and contact">
        <p>In accordance with the Information Technology Act, 2000 and the rules made under it, the Grievance Officer is <b>{grievanceOfficer}</b>, reachable at <b>{contact}</b>{LEGAL.postalAddress ? <>, {LEGAL.postalAddress}</> : null}. We acknowledge complaints within 24 hours and aim to resolve them within 15 days.</p>
      </Section>
    </>
  );
}
