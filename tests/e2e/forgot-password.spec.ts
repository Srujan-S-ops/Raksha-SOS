import { test, expect, type Page } from '@playwright/test';
import { signUp, mobile, PASSWORD } from './helpers';

const EMU = 'http://127.0.0.1:9099/emulator/v1/projects/demo-raksha';
const IDT = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const NEW_PASSWORD = 'New-pass-2027!';

/** SMS codes the Auth emulator has "sent" to this number, oldest first. */
async function codesFor(phone: string): Promise<string[]> {
  const { verificationCodes = [] } = await (await fetch(`${EMU}/verificationCodes`)).json();
  return verificationCodes.filter((c: { phoneNumber: string }) => c.phoneNumber === `+91${phone}`).map((c: { code: string }) => c.code);
}

/** The page's error message (Next.js also keeps a hidden role=alert element for route announcements). */
const problem = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)');

/** Taps "Send code" and returns the new code the emulator recorded for it. */
async function sendCode(page: Page, phone: string) {
  const before = (await codesFor(phone)).length;
  await page.locator('#reset-phone').fill(phone);
  await page.getByRole('button', { name: 'Send code by SMS' }).click();
  let code = '';
  await expect.poll(async () => {
    const codes = await codesFor(phone);
    code = codes.length > before ? codes[codes.length - 1] : '';
    return code;
  }).not.toBe('');
  return code;
}

/** Whether the Auth emulator accepts this email and password. */
async function canSignIn(mail: string, password: string) {
  const r = await fetch(`${IDT}/accounts:signInWithPassword?key=demo-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: mail, password, returnSecureToken: true }),
  });
  return r.ok;
}

/** Every account the Auth emulator holds for this number. */
async function accountsWithPhone(phone: string) {
  const r = await fetch(`${IDT}/projects/demo-raksha/accounts:query`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ returnUserInfo: true }),
  });
  const { userInfo = [] } = await r.json();
  return userInfo.filter((u: { phoneNumber?: string }) => u.phoneNumber === `+91${phone}`);
}

test.describe('forgot password', () => {
  test('an SMS code to the account’s number lets you set a new password; the old one stops working', async ({ browser }) => {
    const a = await signUp(browser, 'Kavya');
    await a.context.close();

    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Reset your password' })).toBeVisible();

    const code = await sendCode(page, a.phone);
    // A wrong code is refused and changes nothing.
    await page.locator('#reset-code').fill(code === '000000' ? '111111' : '000000');
    await page.getByRole('button', { name: 'Check code' }).click();
    await expect(problem(page)).toContainText(/code/i);
    await page.locator('#reset-code').fill(code);
    await page.getByRole('button', { name: 'Check code' }).click();

    // Too weak, or not matching: refused.
    await page.locator('#new-password').fill('short');
    await page.locator('#repeat-password').fill('short');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(problem(page)).toBeVisible();
    await page.locator('#new-password').fill(NEW_PASSWORD);
    await page.locator('#repeat-password').fill(NEW_PASSWORD + 'x');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(problem(page)).toContainText(/match/i);

    await page.locator('#repeat-password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Save new password' }).click();
    // Signed in with the new password and taken home.
    await page.waitForURL(u => u.pathname === '/');
    expect(await canSignIn(a.email, NEW_PASSWORD)).toBe(true);
    expect(await canSignIn(a.email, PASSWORD)).toBe(false);
    // The SMS check never created a second account for this number.
    expect(await accountsWithPhone(a.phone)).toHaveLength(1);
    await context.close();
  });

  test('a number with no Raksha account is refused, and no account is left behind for it', async ({ page }) => {
    const phone = mobile();
    await page.goto('/forgot-password');
    const code = await sendCode(page, phone);
    await page.locator('#reset-code').fill(code);
    await page.getByRole('button', { name: 'Check code' }).click();
    await expect(problem(page)).toContainText('No Raksha account uses this number');
    await expect(page.locator('#new-password')).toHaveCount(0);
    await expect.poll(() => accountsWithPhone(phone).then(x => x.length)).toBe(0);
    await expect(page).toHaveURL(/\/forgot-password$/);
  });

  test('no access to the number: a reset link can still be emailed', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.getByRole('button', { name: 'Email me a reset link instead' }).click();
    await page.locator('#reset-email').fill('nobody@example.test');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    // The same answer whether or not the email has an account, so nobody can probe for accounts.
    await expect(page.getByRole('status')).toContainText('If an account exists for that email');
  });
});
