/**
 * Reporting another user (Google Play's user-generated content policy asks for an in-app way to do this).
 * A report is saved under the reporter's own account at users/{me}/reports/{id}: only they can write it,
 * nobody else can read it, it can't be edited afterwards, and it goes when they delete their account.
 * The operator reviews reports in the Firebase console; the server deletes them after REPORT_RETENTION_DAYS.
 * Must match the "reports" rules in database.rules.json.
 */
export const REPORT_REASONS = ['spam', 'harassment', 'inappropriate', 'impersonation', 'other'] as const;
export type ReportReason = typeof REPORT_REASONS[number];
/** Where the reported person reached me: a contact request, or someone whose alerts I receive. */
export type ReportContext = 'request' | 'watched';
export const REPORT_DETAILS_MAX = 500;
export const REPORT_RETENTION_DAYS = 365;

export type ReportInput = { uid: string; name: string; reason: ReportReason; details?: string; context: ReportContext };
export type ReportRecord = {
  reportedUid: string; reportedName: string; reason: ReportReason; details?: string; context: ReportContext; timestamp: object;
};

const SAFETY_ID = /^[A-Za-z0-9]{20,128}$/;

/** The record to save, or null if it would be refused (bad ID, yourself, unknown reason). */
export function buildReport(me: string, input: ReportInput, timestamp: object): ReportRecord | null {
  if (!me || !SAFETY_ID.test(input.uid) || input.uid === me) return null;
  if (!(REPORT_REASONS as readonly string[]).includes(input.reason)) return null;
  if (input.context !== 'request' && input.context !== 'watched') return null;
  const details = (input.details || '').trim().slice(0, REPORT_DETAILS_MAX);
  return {
    reportedUid: input.uid,
    reportedName: (input.name || '').trim().slice(0, 60) || 'Unknown',
    reason: input.reason,
    ...(details ? { details } : {}),
    context: input.context,
    timestamp,
  };
}
