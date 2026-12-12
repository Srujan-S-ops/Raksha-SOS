import { EmailAuthProvider, deleteUser, reauthenticateWithCredential } from 'firebase/auth';
import { get, ref, remove } from 'firebase/database';
import { deleteObject, listAll, ref as storageRef } from 'firebase/storage';
import { auth, db, storage } from '@/lib/firebase';

/**
 * Permanently deletes the signed-in account and everything it owns:
 * profile, contacts, inbox, alerts, requests, links in both directions,
 * evidence clips, and device-local data. Requires the current password.
 */
export async function deleteAccount(password: string): Promise<void> {
  // Right after the app opens, Firebase may still be restoring the sign-in.
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Not signed in.');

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

  await Promise.allSettled([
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

  await deleteUser(user);
}
