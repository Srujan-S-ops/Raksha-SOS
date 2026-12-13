import { t } from '@/lib/i18n';
import { Capacitor } from '@capacitor/core';
import { get, push, ref, serverTimestamp, update } from 'firebase/database';
import { db } from '@/lib/firebase';
import { LEGAL } from '@/lib/legal';
import { persistGet, persistSet } from '@/lib/persist';

/** The separate confirmations a person gives before using Raksha. All are required. */
export type ConsentChoices = { adult: boolean; terms: boolean; privacy: boolean; notEmergency: boolean };
export const NO_CONSENT: ConsentChoices = { adult: false, terms: false, privacy: false, notEmergency: false };
export const allGiven = (c: ConsentChoices) => c.adult && c.terms && c.privacy && c.notEmergency;

/**
 * The exact words shown next to each checkbox. They are saved with every acceptance, so the
 * record shows what the person agreed to, not only that they ticked something.
 * Changing any wording means a new terms/privacy version (lib/legal.ts), which asks everyone again.
 */
export const CONSENT_STATEMENTS: Record<keyof ConsentChoices, string> = {
  adult: `I am ${LEGAL.minAge} years of age or older.`,
  terms: `I have read and agree to the Terms of Service (version ${LEGAL.termsVersion}).`,
  privacy: `I have read the Privacy Policy and the Security & Data Protection statement (version ${LEGAL.privacyVersion}), and I consent to Raksha processing my data as described, including sharing my location, alerts and evidence clips with the contacts I accept, during an alert or safe walk.`,
  notEmergency: 'I understand Raksha is not an emergency service and cannot guarantee that alerts are delivered. In danger I will call 112.',
};
export const CONSENT_ORDER: (keyof ConsentChoices)[] = ['adult', 'terms', 'privacy', 'notEmergency'];
export const consentText = () => CONSENT_ORDER.map(k => CONSENT_STATEMENTS[k]).join('\n');

/** What a stored consent record looks like (users/{uid}/consent). Older records have only terms/adult/acceptedAt. */
export type ConsentRecord = { terms?: string; privacy?: string; acceptedAt?: number } | null;
export const consentIsCurrent = (r: ConsentRecord) =>
  !!r && r.terms === LEGAL.termsVersion && r.privacy === LEGAL.privacyVersion;

/** An acceptance saved on the phone first, then sent to the database when there is a connection. */
type Pending = {
  logId: string;
  record: { terms: string; privacy: string; adult: true; sharing: true; notEmergency: true; platform: 'android' | 'web'; text: string; clientAt: number };
};
const pendingKey = (uid: string) => `consentPending:${uid}`;

function loadPending(uid: string): Pending | null {
  try {
    const p = JSON.parse(persistGet(pendingKey(uid)) || 'null') as Pending | null;
    return p && typeof p.logId === 'string' && p.record ? p : null;
  } catch {
    return null;
  }
}

/** True if this phone holds an acceptance of the current documents that hasn't reached the database yet. */
export const hasPendingCurrentConsent = (uid: string) => {
  const p = uid ? loadPending(uid) : null;
  return !!p && p.record.terms === LEGAL.termsVersion && p.record.privacy === LEGAL.privacyVersion;
};

/**
 * Saves the person's consent: the current record (users/{uid}/consent) and an entry in their
 * append-only history (users/{uid}/consentLog), each with the document versions, the confirmations,
 * the exact wording, the time on the phone, the server time and the platform. Both are written in
 * one update, so neither exists without the other.
 *
 * The acceptance is kept on the phone first, so it isn't lost if there is no connection or the app
 * is closed: it is sent when the connection returns (flushPendingConsent). Resolves once it is safe
 * on the phone; `synced` resolves once the database has it.
 */
export async function recordConsent(uid: string, choices: ConsentChoices): Promise<{ synced: Promise<boolean> }> {
  if (!uid) throw new Error(t('Not signed in.'));
  if (!allGiven(choices)) throw new Error(t('Every confirmation is required.'));
  const pending: Pending = {
    logId: push(ref(db, `users/${uid}/consentLog`)).key!,
    record: {
      terms: LEGAL.termsVersion,
      privacy: LEGAL.privacyVersion,
      adult: true,
      sharing: true,
      notEmergency: true,
      platform: Capacitor.isNativePlatform() ? 'android' : 'web',
      text: consentText(),
      clientAt: Date.now(),
    },
  };
  await persistSet(pendingKey(uid), JSON.stringify(pending));
  return { synced: flushPendingConsent(uid) };
}

let flushing: Promise<boolean> | null = null;

/** Sends a saved acceptance to the database. Safe to call repeatedly; true when nothing is left to send. */
export function flushPendingConsent(uid: string): Promise<boolean> {
  if (flushing) return flushing;
  flushing = (async () => {
    const p = loadPending(uid);
    if (!p) return true;
    const record = { ...p.record, acceptedAt: serverTimestamp() };
    try {
      await update(ref(db, `users/${uid}`), { consent: record, [`consentLog/${p.logId}`]: record });
    } catch (err) {
      // A history entry can't be written twice. If it is already there, an earlier attempt got
      // through (e.g. the app closed before it heard back), so nothing is missing.
      const already = await get(ref(db, `users/${uid}/consentLog/${p.logId}`)).then(s => s.exists()).catch(() => false);
      if (!already) {
        console.warn('Consent not saved yet; will retry', (err as { code?: string })?.code);
        return false;
      }
    }
    await persistSet(pendingKey(uid), null);
    return true;
  })().finally(() => { flushing = null; });
  return flushing;
}
