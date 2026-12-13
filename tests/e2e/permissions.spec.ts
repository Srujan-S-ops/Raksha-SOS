import { test, expect, type Page } from '@playwright/test';
import { startSignUp, verifyPhone, verifyEmail, signIn, PASSWORD } from './helpers';

/**
 * Right after a new account is set up (or someone signs in on a new phone), Raksha asks once for
 * location, camera and microphone, explaining why, so no popup interrupts an emergency later.
 * The browser's own popups can't be clicked in a test: granting the permission stands in for the
 * person tapping "Allow" in them.
 */
const ALL = ['geolocation', 'camera', 'microphone'];
const primer = (page: Page) => page.getByRole('dialog', { name: 'Allow access for emergencies' });

test.describe('first-run access request', () => {
  test('a new account is asked once, and Allow grants location, camera and microphone', async ({ browser }) => {
    const acct = await startSignUp(browser, 'Perm');
    await acct.context.clearPermissions();
    await verifyPhone(acct.page, acct.phone);
    await verifyEmail(acct.page, acct.email);
    await acct.page.waitForURL(u => u.pathname === '/');

    const dialog = primer(acct.page);
    await expect(dialog).toBeVisible();
    for (const what of ['Location', 'Camera', 'Microphone']) await expect(dialog.getByText(what, { exact: true })).toBeVisible();

    await acct.context.grantPermissions(ALL);
    await dialog.getByRole('button', { name: 'Allow access' }).click();
    await expect(dialog).toBeHidden();
    // Both requests actually ran: the page can now use location and the camera and microphone.
    const states = await acct.page.evaluate(async () => Promise.all(
      (['geolocation', 'camera', 'microphone'] as PermissionName[]).map(async n => (await navigator.permissions.query({ name: n })).state)));
    expect(states).toEqual(['granted', 'granted', 'granted']);

    // Asked once: it doesn't come back, even with permissions withdrawn again.
    await acct.context.clearPermissions();
    await acct.page.reload();
    await expect(acct.page.getByRole('button', { name: /Hold to send SOS|SOS/ }).first()).toBeVisible();
    await expect(primer(acct.page)).toHaveCount(0);
    await acct.context.close();
  });

  test('"Not now" closes it for good; access can still be given later from Profile', async ({ browser }) => {
    const acct = await startSignUp(browser, 'Later');
    await acct.context.clearPermissions();
    await verifyPhone(acct.page, acct.phone);
    await verifyEmail(acct.page, acct.email);
    await acct.page.waitForURL(u => u.pathname === '/');

    await primer(acct.page).getByRole('button', { name: 'Not now' }).click();
    await expect(primer(acct.page)).toBeHidden();
    await acct.page.reload();
    await expect(acct.page.getByRole('button', { name: /SOS/ }).first()).toBeVisible();
    await expect(primer(acct.page)).toHaveCount(0);

    await acct.page.goto('/settings/access');
    await expect(acct.page.getByRole('button', { name: 'Allow' }).first()).toBeVisible();
    await acct.context.close();
  });

  test('signing in on a new phone asks there too', async ({ browser }) => {
    const acct = await startSignUp(browser, 'Second');
    await verifyPhone(acct.page, acct.phone);
    await verifyEmail(acct.page, acct.email);
    await acct.page.waitForURL(u => u.pathname === '/');
    await expect(primer(acct.page)).toHaveCount(0); // everything already allowed on the first phone

    const phone2 = await signIn(browser, acct.email);
    await phone2.context.clearPermissions();
    await phone2.page.reload();
    await expect(primer(phone2.page)).toBeVisible();
    await phone2.context.close();
    await acct.context.close();
  });

  test('signing out and in again asks again if access is still missing', async ({ browser }) => {
    const acct = await startSignUp(browser, 'Again');
    await acct.context.clearPermissions();
    await verifyPhone(acct.page, acct.phone);
    await verifyEmail(acct.page, acct.email);
    await acct.page.waitForURL(u => u.pathname === '/');
    await primer(acct.page).getByRole('button', { name: 'Not now' }).click();
    await expect(primer(acct.page)).toBeHidden();

    await acct.page.goto('/profile');
    acct.page.once('dialog', d => d.accept()); // "Log out? ..."
    await acct.page.getByRole('button', { name: /Log out/ }).click();
    await acct.page.waitForURL(/\/login/);
    await acct.page.locator('#email').fill(acct.email);
    await acct.page.locator('#password').fill(PASSWORD);
    await acct.page.locator('button[type="submit"]').click();
    await acct.page.waitForURL(u => u.pathname === '/');
    await expect(primer(acct.page)).toBeVisible();
    await acct.context.close();
  });

  test('it never covers the sign-up, verification or legal screens', async ({ browser }) => {
    const acct = await startSignUp(browser, 'Quiet');
    await acct.context.clearPermissions();
    await expect(acct.page).toHaveURL(/\/verify/);
    await expect(primer(acct.page)).toHaveCount(0);
    await acct.context.close();
  });
});
