import React from 'react';
import Link from 'next/link';
import { LEGAL, operator, contact, grievanceOfficer } from '@/lib/legal';
import { Section, List } from './LegalLayout';

/**
 * Privacy Policy. Written for India's Digital Personal Data Protection Act, 2023 (DPDP Act), the
 * Information Technology Act, 2000 and the SPDI Rules, 2011, and Google Play's User Data policy.
 * Have a qualified lawyer review before publishing.
 */
export default function PrivacyDocument() {
  return (
    <article id="policy" className="space-y-7">
      <p className="text-[15px] text-secondary leading-relaxed">
        This Privacy Policy explains what personal data Raksha collects, why, who it is shared with, how long it is kept, and your rights.
        It applies to the Raksha Android app and website.
      </p>

      <Section id="fiduciary" title="1. Who is responsible">
        <p>{operator} (&quot;we&quot;) is the Data Fiduciary for your personal data under the DPDP Act. Contact: {contact}{LEGAL.postalAddress ? <>, {LEGAL.postalAddress}</> : null}.</p>
      </Section>

      <Section id="collect" title="2. What we collect, why, and on what basis">
        <div className="overflow-x-auto">
          <table className="w-full text-[14px] border-collapse">
            <thead>
              <tr className="text-left text-fg">
                <th className="py-2 pr-3 font-semibold align-top">Data</th>
                <th className="py-2 pr-3 font-semibold align-top">Purpose</th>
                <th className="py-2 font-semibold align-top">Kept for</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t [&>tr]:border-line [&_td]:py-2 [&_td]:pr-3 [&_td]:align-top">
              <tr><td>Name, email; password (handled by Google Firebase Authentication, we never see it)</td><td>Your account; verification by email link so alerts come from real, verified people. We do not ask for or verify your own mobile number. A number verified by an earlier version of the app is removed from your account the next time you open it. Contacts see only the name and number they saved for you themselves</td><td>Until you delete your account</td></tr>
              <tr><td>Trusted contacts: the names and numbers you enter, and which accounts accepted you</td><td>Delivering your alerts; SMS backup; calling</td><td>Until you remove them or delete your account</td></tr>
              <tr><td>Precise location (with accuracy and time)</td><td>Shared with your accepted contacts <b>only while an alert or safe walk is active</b>. During an SOS on Android it keeps updating with the screen locked or the app closed, with a notification shown the whole time</td><td>Only the latest point; removed when the alert stops; alert deleted after 30 days</td></tr>
              <tr><td>Safe-walk record: end time, destination you typed, location at the start</td><td>Lets our server alert your contacts if your phone is off or offline when time runs out</td><td>Until you check in, or 24 hours after an alert was sent</td></tr>
              <tr><td>Short evidence clip (camera and microphone) during a red SOS</td><td>Shared with your accepted contacts as evidence</td><td>Until you delete it (Profile → Edit profile → Evidence clips) or your account. Deleting a clip also stops every link to it from working</td></tr>
              <tr><td>Messages and alerts you send or receive</td><td>Showing them to you and your contacts</td><td>Messages 90 days, alerts 30 days. Older ones are deleted from your inbox the next time Raksha opens on your phone, and everything is deleted when you delete your account</td></tr>
              <tr><td>Reports you make about another user: their Safety ID and name, the reason you chose, any details you write, where they reached you (a request or as a contact), and the time</td><td>Reviewing misuse and enforcing our Terms. Only we can read a report; the person reported is not told who reported them</td><td>One year, then deleted by our server; or sooner, when you delete your account</td></tr>
              <tr><td>Notification token (Android)</td><td>Notifying you when a contact raises an alert</td><td>Until you sign out or delete your account</td></tr>
              <tr><td>Consent records: which version of the Terms and this Policy you accepted, the exact wording of each confirmation, the time on your phone and on our server, and the platform (a history of every acceptance is kept)</td><td>Proof of consent required by the DPDP Act</td><td>Until you delete your account</td></tr>
              <tr><td>On your phone only: settings (such as theme), your Safety PIN (stored only as a salted, slow hash that on Android is also sealed with a key held in the phone&apos;s secure hardware; never sent to us), app-lock setting, an active alert or walk so it survives a restart, an encrypted sign-in token used only during an SOS or walk, the names and numbers of your accepted contacts so SOS by text message works without a connection (removed when you sign out), and a consent you accepted offline until it reaches our servers</td><td>Running the app on your device</td><td>Until you change them, sign out, or uninstall</td></tr>
            </tbody>
          </table>
        </div>
        <p><b>Basis:</b> your consent, given when you create your account and recorded with the version and time; and, where the law allows without consent, responding to a medical emergency or a threat to your life or health (DPDP Act, section 7). We do not sell your data, show ads, build advertising profiles, or use your data for automated decisions about you.</p>
        <p><b>Sensitive data:</b> we do not ask for financial, health, biometric or government-ID data. Your password is handled by Google and never seen by us.</p>
      </Section>

      <Section id="cookies" title="2a. Cookies and device storage">
        <p>Raksha does not use advertising or analytics cookies, tracking pixels, or any third-party cookies for tracking. It stores only what is strictly necessary to work on your device: your sign-in session (kept by Firebase Authentication), and the settings listed above (theme, Safety PIN hashes, app lock, an active alert). Because nothing optional is stored, there is no cookie banner. You can clear this data at any time by signing out, clearing the app&apos;s storage, or uninstalling it. Embedded YouTube videos (privacy-enhanced mode) and maps load only when you open those screens and may set their own storage under their own policies.</p>
      </Section>

      <Section id="sharing" title="3. Who receives your data">
        <List>
          <li><b>Your accepted trusted contacts</b> receive your name (as they saved it), alerts, location during an alert, messages and evidence clips.</li>
          <li><b>Google (Firebase and Google Cloud)</b> is our Data Processor: Authentication (sign-in and the email verification link), Realtime Database, Storage, Cloud Functions and Cloud Messaging. Data is stored on Google servers in Singapore, and evidence clips in Mumbai, India.</li>
          <li><b>OpenStreetMap / Overpass API</b> receive the map area you view (and so your approximate location and IP address) to draw maps and find nearby help.</li>
          <li><b>Google Maps</b> opens only when you tap a navigation or place link. <b>YouTube</b> (privacy-enhanced mode) loads only when you open the self-defence videos. <b>Google speech recognition</b> may process audio only if you turn on voice detection.</li>
          <li><b>Authorities</b>, only when required by law, for example a valid order from a court or law-enforcement agency.</li>
        </List>
      </Section>

      <Section id="transfers" title="4. Transfers outside India">
        <p>Your account, alerts, messages and locations are stored on Google servers in Singapore, and processed by Google services that may run in other countries. Evidence clips are stored in India (Mumbai). Such transfers are permitted under section 16 of the DPDP Act unless the Government of India restricts transfers to a particular country; we will follow any such restriction.</p>
      </Section>

      <Section id="security" title="5. How we protect it">
        <p>Data is encrypted in transit, access is controlled by server-side rules, and on Android sensitive tokens are encrypted with the phone&apos;s secure hardware. Details are in our <Link href="/legal/security" className="underline">Security &amp; Data Protection</Link> statement. If a personal data breach affects you, we will inform you and the Data Protection Board as the law requires.</p>
      </Section>

      <Section id="rights" title="6. Your rights">
        <p>Under the DPDP Act you have the right to:</p>
        <List>
          <li><b>access</b> a summary of your personal data and who it was shared with;</li>
          <li><b>correct, complete or update</b> it (you can change your name and email in Profile → Edit; a new email must be verified);</li>
          <li><b>erase</b> it: delete your evidence clips in Profile → Edit profile → Evidence clips; delete your account in Profile → Edit → Delete my account, or at <Link href="/delete-account" className="underline">/delete-account</Link>, or email {contact} from your account&apos;s address with the subject &quot;Delete my Raksha account&quot; (done within 30 days);</li>
          <li><b>withdraw consent</b> at any time, as easily as you gave it, by deleting your account. Processing that already happened stays lawful. Without consent we cannot run Raksha for you;</li>
          <li><b>nominate</b> another person to exercise your rights if you die or become unable to;</li>
          <li><b>grievance redressal</b> (below), and then to complain to the Data Protection Board of India.</li>
        </List>
      </Section>

      <Section id="children" title="7. Children">
        <p>Raksha is only for people aged {LEGAL.minAge} and over. We do not knowingly process data of children. If we learn we have, we delete it.</p>
      </Section>

      <Section id="changes" title="8. Changes">
        <p>We will update the version and date above. If a change is material, the app will ask you to accept the new version, and your acceptance is recorded.</p>
      </Section>

      <Section id="grievance" title="9. Grievance Officer">
        <p><b>{grievanceOfficer}</b>, {contact}{LEGAL.postalAddress ? <>, {LEGAL.postalAddress}</> : null}. We acknowledge complaints within 24 hours and aim to resolve them within 15 days, and in any case within the time required by law.</p>
      </Section>
    </article>
  );
}
