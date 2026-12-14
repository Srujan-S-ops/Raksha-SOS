/**
 * Who runs Raksha, for the Terms and Privacy Policy.
 * Google Play and India's DPDP Act require a
 * real contact for privacy requests and grievances.
 */
export const LEGAL = {
  appName: 'Raksha',
  /** Your full name or registered company name, as shown on Google Play. */
  operatorName: 'Srujan S',
  /** Email for privacy requests, deletion requests and grievances. */
  contactEmail: 'salmara.new@gmail.com',
  /**
   * Bump when a document changes materially. Signed-in users who accepted an older version are asked to
   * accept again (ConsentGate), and each acceptance is recorded per user (users/{uid}/consent + consentLog).
   */
  termsVersion: '2026-12-14-v5',
  privacyVersion: '2026-12-14-v5',
  lastUpdated: '14 December 2026',
  /** Postal address for legal notices. Fill in before publishing; hidden while empty. */
  postalAddress: '',
  /** Grievance Officer (IT Rules 2011 / DPDP Act 2023). Defaults to the operator. */
  grievanceOfficer: '',
  minAge: 18,
  governingLaw: 'India',
  /** Shown on the About screen. Leave empty to hide the team section. */
  team: [
    { name: 'Ashi Pathak' },
    { name: 'Diya Shivakumar' },
    { name: 'Srujan S' },
  ] as ReadonlyArray<{ name: string; role?: string }>,
  version: '1.0',
};

export const operator = LEGAL.operatorName || 'the developer of Raksha (see the Google Play listing)';
export const contact = LEGAL.contactEmail || 'the contact email on the Google Play listing';
export const grievanceOfficer = LEGAL.grievanceOfficer || LEGAL.operatorName || 'the operator named above';
