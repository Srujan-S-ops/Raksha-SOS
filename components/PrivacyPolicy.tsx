import Link from 'next/link';
import { LEGAL, operator, contact } from '@/lib/legal';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-base font-semibold">{title}</h3>
      <div className="text-secondary text-[15px] leading-relaxed space-y-2">{children}</div>
    </section>
  );
}

/** The full privacy policy (Google Play / India DPDP Act 2023). The cards above it are the plain-language summary. */
export default function PrivacyPolicy() {
  return (
    <article id="policy" className="pt-8 space-y-6">
      <div>
        <h2 className="text-xl font-bold">Privacy Policy</h2>
        <p className="text-sm text-secondary mt-1">Last updated {LEGAL.lastUpdated}</p>
      </div>

      <Section title="Who we are">
        <p>Raksha is run by {operator} (&quot;we&quot;). We decide how your personal data is used (we are the &quot;data fiduciary&quot; under India&apos;s Digital Personal Data Protection Act, 2023). Contact us at {contact}.</p>
      </Section>

      <Section title="What we collect and why">
        <ul className="list-disc pl-5 space-y-1.5">
          <li><b>Account:</b> your name, email address, mobile number and password (the password is handled by Google Firebase Authentication; we never see it). Used to sign you in and show your name to your contacts. Your email and mobile number are verified when you sign up (a link by email, a code by SMS) so alerts can be trusted to come from a real person; your mobile number is stored in Firebase Authentication and is not shown to other users.</li>
          <li><b>Trusted contacts:</b> the names and phone numbers you enter for your contacts, and which accounts have accepted you. Used to deliver your alerts and let you call them.</li>
          <li><b>Location:</b> your precise location, only while an alert or safe walk is active, or when you open the safe-places map. Sent only to your accepted contacts. Only the latest point is kept, never a history, and it is removed when you stop the alert. <b>During an SOS on Android, Raksha keeps sharing your location while your screen is locked or the app is in the background</b>, and shows a notification the whole time; it stops when you end the alert. Raksha never collects your location in the background at any other time.</li>
          <li><b>Safe walk:</b> while a safe walk is running we store its end time, the destination you typed and your location when it started, so our server can alert your contacts if your phone is off or offline when time runs out. It is deleted when you check in, or 24 hours after an alert was sent.</li>
          <li><b>Evidence clips:</b> during a red SOS, a short camera and microphone recording, stored in your private folder and shared only with your accepted contacts.</li>
          <li><b>Alerts and messages</b> you send or receive, so your contacts can see them.</li>
          <li><b>Notification token</b> (Android app): an ID Google gives your phone so we can send you a notification when one of your contacts raises an alert. Removed when you sign out or delete your account.</li>
          <li><b>Your consent</b> to these terms, with the date, as a record.</li>
          <li><b>On your phone only:</b> settings, your Safety PIN (stored scrambled, never sent to us), and an active alert so it survives a restart.</li>
        </ul>
        <p>We do not sell your data, show ads, or use it for profiling.</p>
      </Section>

      <Section title="Legal basis">
        <p>We process your data because you consent to it when you create an account, and to provide the service you asked for. You can withdraw consent at any time by deleting your account.</p>
      </Section>

      <Section title="Who else handles your data">
        <ul className="list-disc pl-5 space-y-1.5">
          <li><b>Google Firebase</b> (Authentication, including sending the sign-up SMS code, Realtime Database, Storage, Cloud Functions and Cloud Messaging) stores and transmits your data for us, and delivers alert notifications to your contacts&apos; phones. A notification shows the contact&apos;s name as you saved it, never your location. Data is stored on Google servers, including in Singapore. Before sending the SMS code, Google checks that the request comes from the genuine Raksha app (Google Play Integrity) or a real browser (reCAPTCHA); this check may use information about your device or browser.</li>
          <li><b>OpenStreetMap</b> and <b>Overpass API</b> receive the map area you view (and so your approximate location and IP address) to draw maps and find nearby police stations and hospitals.</li>
          <li><b>Google Maps</b> opens only when you tap a navigation or place link.</li>
          <li><b>Google speech recognition</b> may process microphone audio, only if you turn on voice detection and your browser supports it.</li>
          <li><b>YouTube</b> (privacy-enhanced mode) loads only when you open the self-defence videos.</li>
        </ul>
        <p>We may disclose data if the law requires it, for example to the police with a valid legal order.</p>
      </Section>

      <Section title="How long we keep it">
        <p>We keep your profile and contacts until you delete them or delete your account. Alerts are deleted from inboxes after 30 days and messages after 90 days (when the app is next opened), and an alert&apos;s location is removed as soon as it is stopped. Safe-walk records are deleted as described above. Google may keep backup copies for a limited time after deletion.</p>
      </Section>

      <Section title="Your rights">
        <p>You can see and correct your profile in the app, remove contacts, and delete your account and its data at any time (Profile → Edit → Delete my account). You can also ask us to access, correct or erase your data, or nominate someone to act for you, by emailing {contact}.</p>
        <p><b>Delete without the app:</b> email {contact} from your account&apos;s email address with the subject &quot;Delete my Raksha account&quot;. We will delete it within 30 days.</p>
        <p><b>Grievances:</b> email {contact}; we will respond within 30 days. If you are not satisfied you may complain to the Data Protection Board of India.</p>
      </Section>

      <Section title="Children">
        <p>Raksha is only for people aged {LEGAL.minAge} and over. We do not knowingly collect data from anyone younger; if we learn we have, we delete it.</p>
      </Section>

      <Section title="Security">
        <p>Data is encrypted in transit. Server-side rules make sure only you, and contacts you have accepted, can read or send your data. No system is perfectly secure; if a breach affects you, we will tell you and the authorities as the law requires.</p>
      </Section>

      <Section title="Changes">
        <p>We will post updates here and change the date above. Significant changes will be shown in the app. See also our <Link href="/terms" className="underline">Terms of Use</Link>.</p>
      </Section>
    </article>
  );
}
