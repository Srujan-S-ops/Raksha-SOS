/**
 * Who runs Raksha, for the Terms and Privacy Policy.
 * Fill these in before publishing: Google Play and India's DPDP Act require a
 * real contact for privacy requests and grievances.
 */
export const LEGAL = {
  appName: 'Raksha',
  /** Your full name or registered company name, as shown on Google Play. */
  operatorName: '',
  /** Email for privacy requests, deletion requests and grievances. */
  contactEmail: '',
  /** Bump when the Terms or Privacy Policy change; users accept this version at signup. */
  termsVersion: '2026-12-12',
  lastUpdated: '12 December 2026',
  minAge: 18,
  governingLaw: 'India',
} as const;

export const operator = LEGAL.operatorName || 'the developer of Raksha (see the Google Play listing)';
export const contact = LEGAL.contactEmail || 'the contact email on the Google Play listing';
