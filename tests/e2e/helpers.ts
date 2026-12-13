import { expect, type Browser, type Page } from '@playwright/test';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';

export const PASSWORD = 'Test-pass-2026!';
let n = 0;
/** Unique test email per run; only ever used against the local Auth emulator. */
export const email = (who: string) => `${who}.${Date.now()}.${n++}@example.test`;

const EMU = 'http://127.0.0.1:9099/emulator/v1/projects/demo-raksha';
/** Unique Indian mobile number per test account (the emulator never sends real SMS). */
export const mobile = () => `9${String(Date.now()).slice(-7)}${String(n++ % 100).padStart(2, '0')}`;

/** Fills in the sign-up form and lands on /verify, with nothing verified yet. */
export async function startSignUp(browser: Browser, name: string, phone = mobile()) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const mail = email(name.toLowerCase());
  await page.goto('/signup');
  await page.locator('#name').fill(name);
  await page.locator('#email').fill(mail);
  await page.locator('#phone').fill(phone);
  await page.locator('#password').fill(PASSWORD);
  const submit = page.locator('button[type="submit"]');
  await expect(submit).toBeDisabled();
  // Each confirmation is separate and required: the button stays disabled until the last one.
  for (const id of ['adult', 'terms', 'privacy']) {
    await page.locator(`#agree-${id}`).check();
    await expect(submit).toBeDisabled();
  }
  await page.locator('#agree-notEmergency').check();
  await expect(page.locator('#agree-all')).toBeChecked();
  await expect(submit).toBeEnabled();
  await submit.click();
  await page.waitForURL(/\/verify/);
  return { context, page, email: mail, phone, name };
}

/** Sends the SMS code and types the one the Auth emulator recorded. */
export async function verifyPhone(page: Page, phone: string) {
  const send = page.getByRole('button', { name: 'Send code by SMS' });
  await expect(send.or(page.locator('#code'))).toBeVisible();
  if (await send.isVisible()) await send.click(); // skip if the code was already sent
  let code = '';
  await expect.poll(async () => {
    const { verificationCodes = [] } = await (await fetch(`${EMU}/verificationCodes`)).json();
    code = verificationCodes.filter((c: { phoneNumber: string }) => c.phoneNumber === `+91${phone}`).pop()?.code ?? '';
    return code;
  }).not.toBe('');
  await page.locator('#code').fill(code);
  await page.getByRole('button', { name: 'Verify number' }).click();
  await expect(page.getByText(`+91 ${phone.slice(0, 5)} ${phone.slice(5)} verified`)).toBeVisible();
}

/** Opens the verification link the Auth emulator recorded, then tells the app. */
export async function verifyEmail(page: Page, mail: string) {
  let link = '';
  await expect.poll(async () => {
    const { oobCodes = [] } = await (await fetch(`${EMU}/oobCodes`)).json();
    link = oobCodes.filter((c: { email: string; requestType: string }) => c.email === mail && c.requestType === 'VERIFY_EMAIL').pop()?.oobLink ?? '';
    return link;
  }).not.toBe('');
  await fetch(link);
  await page.getByRole('button', { name: /opened the link/ }).click();
}

/** A fully verified new account, signed in on its own browser context. */
export async function signUp(browser: Browser, name: string) {
  const acct = await startSignUp(browser, name);
  await verifyPhone(acct.page, acct.phone);
  await verifyEmail(acct.page, acct.email);
  await acct.page.waitForURL(u => u.pathname === '/');
  const uid = await safetyId(acct.page);
  return { ...acct, uid };
}

/** Opens Contacts and waits until the signed-in account has loaded. */
export async function openContacts(page: Page) {
  await page.goto('/contacts');
  await expect(page.getByRole('region', { name: 'Your Safety ID' }).getByRole('button', { name: /^(View|Copy)$/ })).toBeEnabled();
}

/** Reads this account's Safety ID: it is hidden until "View" and the identity check (password here). */
export async function safetyId(page: Page) {
  await openContacts(page);
  const card = page.getByRole('region', { name: 'Your Safety ID' });
  await card.getByRole('button', { name: 'View' }).click();
  await confirmIdentity(page);
  const code = card.locator('code');
  await expect(code).toBeVisible();
  return (await code.textContent())!.trim();
}

/** Answers "Confirm it's you" after Send request: the Safety PIN if `pin` is given, else the password. */
export async function confirmIdentity(page: Page, pin?: string) {
  const dialog = page.getByRole('dialog', { name: 'Confirm it’s you' });
  await dialog.locator(pin ? '#confirm-pin' : '#confirm-password').fill(pin ?? PASSWORD);
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toBeHidden();
}

/** `from` asks `to` to be a trusted contact (confirming it's them); `to` accepts. */
export async function link(from: { page: Page; pin?: string }, to: { page: Page; uid: string }, nickname: string) {
  await openContacts(from.page);
  await from.page.locator('#friendId').fill(to.uid);
  await from.page.locator('#nickname').fill(nickname);
  await from.page.getByRole('button', { name: 'Send request' }).click();
  await confirmIdentity(from.page, from.pin);
  await openContacts(to.page);
  await to.page.getByRole('button', { name: 'Accept' }).click();
  await expect(from.page.getByText('Accepted, will receive alerts')).toBeVisible();
}

export async function holdSOS(page: Page, { reload = true }: { reload?: boolean } = {}) {
  if (reload) await page.goto('/');
  const sos = page.getByRole('button', { name: /trusted contact/ });
  await sos.scrollIntoViewIfNeeded();
  const box = (await sos.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // A press made before React has hydrated the button is lost (the page is static HTML until then), and a
  // busy machine makes that window long. Wait until the button shows the press registered, then hold 2 s.
  for (let attempt = 1; ; attempt++) {
    await page.mouse.down();
    try {
      await expect(page.getByText('Keep holding…')).toBeVisible({ timeout: 2000 });
      break;
    } catch (e) {
      await page.mouse.up();
      if (attempt === 3) throw e;
    }
  }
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

/** The same account signed in on a second phone (its own browser context). */
export async function signIn(browser: Browser, mail: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/login');
  await page.locator('#email').fill(mail);
  await page.locator('#password').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(u => u.pathname === '/');
  return { context, page };
}

/** Admin access to the database emulator ("owner" bypasses the rules), to play the server's part. */
const DB_REST = 'http://127.0.0.1:9000';
const NS = 'ns=demo-raksha-default-rtdb';
export async function adminSet(path: string, value: unknown) {
  const r = await fetch(`${DB_REST}/${path}.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(value) });
  if (!r.ok) throw new Error(`adminSet ${path}: ${r.status}`);
}
export async function adminGet<T = unknown>(path: string): Promise<T | null> {
  const r = await fetch(`${DB_REST}/${path}.json?${NS}`, { headers: { Authorization: 'Bearer owner' } });
  return (await r.json()) as T | null;
}

/** Sets the Safety PIN (and optional duress PIN) on /settings/pin. */
export async function setPins(page: Page, safe: string, duress?: string) {
  await page.goto('/settings/pin');
  await page.getByLabel('Safety PIN', { exact: true }).fill(safe);
  await page.getByLabel('Repeat Safety PIN').fill(safe);
  if (duress) await page.getByLabel('Duress PIN').fill(duress);
  await page.getByRole('button', { name: 'Save PIN' }).click();
  await expect(page.getByText(duress ? 'Safety PIN and duress PIN saved.' : 'Safety PIN saved.')).toBeVisible();
}

/** The app lock appears when Raksha is opened with a Safety PIN set: enter the PIN. */
export async function unlock(page: Page, pin: string) {
  await expect(page.getByRole('heading', { name: 'Raksha is locked' })).toBeVisible();
  await page.locator('#lock-pin').fill(pin);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: 'Raksha is locked' })).toBeHidden();
}
