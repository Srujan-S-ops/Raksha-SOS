import { test, expect } from '@playwright/test';
import { signUp, PASSWORD } from './helpers';

const EMU = 'http://127.0.0.1:9099/emulator/v1/projects/demo-raksha';
const IDT = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const NEW_PASSWORD = 'New-pass-2027!';

/** Password-reset codes the Auth emulator has "emailed" to this address, oldest first. */
async function resetCodesFor(mail: string): Promise<string[]> {
  const { oobCodes = [] } = await (await fetch(`${EMU}/oobCodes`)).json();
  return oobCodes
    .filter((c: { email: string; requestType: string }) => c.email === mail && c.requestType === 'PASSWORD_RESET')
    .map((c: { oobCode: string }) => c.oobCode);
}

/** Whether the Auth emulator accepts this email and password. */
async function canSignIn(mail: string, password: string) {
  const r = await fetch(`${IDT}/accounts:signInWithPassword?key=demo-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: mail, password, returnSecureToken: true }),
  });
  return r.ok;
}

test.describe('forgot password', () => {
  // S-05 (audit/SECURITY_REVIEW_2026-12-13.md): an SMS code alone used to set a new password, so whoever
  // held the number (a SIM swap) could take the account. The only way now is a link sent to the account's email.
  test('the reset page offers only an emailed link: no SMS code can set a password', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Reset your password' })).toBeVisible();
    await expect(page.locator('#reset-email')).toBeVisible();
    await expect(page.locator('#reset-phone')).toHaveCount(0);
    await expect(page.locator('#reset-code')).toHaveCount(0);
    await expect(page.locator('#new-password')).toHaveCount(0);
    await expect(page.getByText(/SMS/)).toHaveCount(0);
  });

  test('the link goes to the account’s email, and opening it is what changes the password', async ({ browser }) => {
    const a = await signUp(browser, 'Kavya');
    await a.context.close();

    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/forgot-password');
    await page.locator('#reset-email').fill(a.email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('status')).toContainText('If an account exists for that email');
    // Asking for a link changes nothing by itself.
    expect(await canSignIn(a.email, PASSWORD)).toBe(true);

    let code = '';
    await expect.poll(async () => (code = (await resetCodesFor(a.email)).at(-1) ?? '')).not.toBe('');
    // What the link's page does: set the new password with the emailed code.
    const r = await fetch(`${IDT}/accounts:resetPassword?key=demo-key`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oobCode: code, newPassword: NEW_PASSWORD }),
    });
    expect(r.ok).toBe(true);
    expect(await canSignIn(a.email, NEW_PASSWORD)).toBe(true);
    expect(await canSignIn(a.email, PASSWORD)).toBe(false);
    await context.close();
  });

  test('the same answer for an email with no account, so nobody can probe for accounts', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.locator('#reset-email').fill('nobody@example.test');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('status')).toContainText('If an account exists for that email');
    expect(await resetCodesFor('nobody@example.test')).toHaveLength(0);
  });
});
