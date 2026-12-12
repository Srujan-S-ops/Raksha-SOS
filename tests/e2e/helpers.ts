import { expect, type Browser, type Page } from '@playwright/test';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';

export const PASSWORD = 'Test-pass-2026!';
let n = 0;
/** Unique test email per run; only ever used against the local Auth emulator. */
export const email = (who: string) => `${who}.${Date.now()}.${n++}@example.test`;

export async function signUp(browser: Browser, name: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const mail = email(name.toLowerCase());
  await page.goto('/signup');
  await page.locator('#name').fill(name);
  await page.locator('#email').fill(mail);
  await page.locator('#password').fill(PASSWORD);
  const submit = page.locator('button[type="submit"]');
  await expect(submit).toBeDisabled();
  await page.locator('#agree').check();
  await expect(submit).toBeEnabled();
  await submit.click();
  await page.waitForURL(u => !u.pathname.startsWith('/signup'));
  const uid = await safetyId(page);
  return { context, page, email: mail, uid, name };
}

export async function safetyId(page: Page) {
  await page.goto('/contacts');
  const code = page.locator('code').first();
  await expect(code).not.toHaveText(/Loading/);
  return (await code.textContent())!.trim();
}

/** `from` asks `to` to be a trusted contact; `to` accepts. */
export async function link(from: { page: Page }, to: { page: Page; uid: string }, nickname: string) {
  await safetyId(from.page); // opens /contacts and waits until the sign-in has loaded
  await from.page.locator('#friendId').fill(to.uid);
  await from.page.locator('#nickname').fill(nickname);
  await from.page.getByRole('button', { name: 'Send request' }).click();
  await safetyId(to.page);
  await to.page.getByRole('button', { name: 'Accept' }).click();
  await expect(from.page.getByText('Accepted, will receive alerts')).toBeVisible();
}

export async function holdSOS(page: Page) {
  await page.goto('/');
  const sos = page.getByRole('button', { name: /trusted contact/ });
  await sos.scrollIntoViewIfNeeded();
  const box = (await sos.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2600);
  await page.mouse.up();
}

/** A raw Firebase client signed in as a user, to try writes the app's UI would never make. */
export async function rawClient(mail: string): Promise<{ db: Database; app: FirebaseApp }> {
  const app = initializeApp(
    { apiKey: 'demo-key', projectId: 'demo-raksha', databaseURL: 'https://demo-raksha-default-rtdb.firebaseio.com' },
    `raw-${mail}`,
  );
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getDatabase(app);
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
  await signInWithEmailAndPassword(auth, mail, PASSWORD);
  return { db, app };
}
export const closeRaw = (c: { app: FirebaseApp }) => deleteApp(c.app);
