import { t } from '@/lib/i18n';
import { EmailAuthProvider, deleteUser, reauthenticateWithCredential } from 'firebase/auth';
import { get, ref, remove, update } from 'firebase/database';
import { deleteObject, listAll, ref as storageRef } from 'firebase/storage';
import { auth, db, storage } from '@/lib/firebase';
import { haltNative } from '@/lib/nativeEmergency';
import { persistClearUser } from '@/lib/persist';

/**
 * Permanently deletes the signed-in account and everything it owns:
 * profile, contacts, inbox, alerts, requests, links in both directions, a safe walk in progress,
 * evidence clips, the native emergency session, and device-local data. Requires the current password.
 * Copies of my past alerts in contacts' inboxes have no location once stopped, and contacts' apps
 * delete them after 30 days.
 */
export async function deleteAccount(password: string): Promise<void> {
  // Right after the app opens, Firebase may still be restoring the sign-in.
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user?.email) throw new Error(t('Not signed in.'));

  // Firebase requires a fresh login before deleting an account.
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  const me = user.uid;

  const keys = async (path: string) => {
    const snap = await get(ref(db, path));
    return snap.exists() ? Object.keys(snap.val() as object) : [];
  };
  const [myContacts, canAlertMe, requestsToMe] = await Promise.all([
    keys(`users/${me}/contacts`),
    keys(`links/${me}`),
    keys(`contactRequests/${me}`),
  ]);

  // A running alert of mine: end it and remove my location from contacts' copies while I still have access.
  try {
    const saved = JSON.parse(localStorage.getItem(`activeAlert:${me}`) || 'null') as { alertId?: string } | null;
    if (saved?.alertId) {
      await Promise.allSettled(myContacts.map(c =>
        update(ref(db, `users/${c}/incomingAlerts/${saved.alertId}`), { status: 'stopped', location: null })));
    }
  } catch { /* nothing saved */ }
  await haltNative();

  await Promise.allSettled([
    // A safe walk the server is watching.
    remove(ref(db, `safeWalks/${me}`)),
    // Links and requests I created on other people.
    ...myContacts.flatMap(c => [remove(ref(db, `links/${c}/${me}`)), remove(ref(db, `contactRequests/${c}/${me}`))]),
    // Permissions and requests other people have on me.
    ...canAlertMe.map(u => remove(ref(db, `links/${me}/${u}`))),
    ...requestsToMe.map(u => remove(ref(db, `contactRequests/${me}/${u}`))),
  ]);

  // Evidence clips (Storage may be unavailable on the free plan; ignore if so).
  try {
    const files = await listAll(storageRef(storage, `evidence/${me}`));
    await Promise.allSettled(files.items.map(f => deleteObject(f)));
  } catch { /* nothing stored */ }

  await remove(ref(db, `users/${me}`));

  for (const k of Object.keys(localStorage)) {
    if (k.includes(me)) localStorage.removeItem(k);
  }
  // Also the copies kept on disk by the Android app (PIN, app lock, contacts for SMS, pending consent).
  await persistClearUser(me);

  await deleteUser(user);
}
