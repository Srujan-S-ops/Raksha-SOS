import { test, expect, type Page } from '@playwright/test';
import { signUp, setPins, unlock, adminGet, PASSWORD } from './helpers';

/**
 * Whoever you add as a trusted contact receives your alerts and live location once they accept.
 * Someone holding your unlocked phone (a classmate, say) could type their own Safety ID into
 * "Add a trusted contact", send the request, and accept it on their phone. So sending a request
 * first asks the phone's owner to prove it's them.
 *
 * On a phone this is the fingerprint, face or screen lock. These tests run in a browser, where
 * that isn't available, so they cover the fallbacks: the Safety PIN if one is set, otherwise the
 * account password.
 */

async function startRequest(page: Page, toUid: string, nickname: string) {
  if (!page.url().endsWith('/contacts')) await page.goto('/contacts');
  // wait until the account has loaded (the hidden Safety ID's View button turns on)
  await expect(page.getByRole('region', { name: 'Your Safety ID' }).getByRole('button', { name: /^(View|Copy)$/ })).toBeEnabled();
  await page.locator('#friendId').fill(toUid);
  await page.locator('#nickname').fill(nickname);
  await page.getByRole('button', { name: 'Send request' }).click();
  return page.getByRole('dialog', { name: 'Confirm it’s you' });
}

const requestSent = (to: string, from: string) => adminGet(`contactRequests/${to}/${from}`);

test('sending a trusted-contact request needs the account password; Cancel or a wrong one sends nothing', async ({ browser }) => {
  const asha = await signUp(browser, 'Asha');
  const bina = await signUp(browser, 'Bina');

  const dialog = await startRequest(asha.page, bina.uid, 'Bina');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(await requestSent(bina.uid, asha.uid)).toBeNull();

  await asha.page.getByRole('button', { name: 'Send request' }).click();
  await dialog.locator('#confirm-password').fill('not-my-password-1');
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog.getByRole('alert')).toContainText('password is not right');
  expect(await requestSent(bina.uid, asha.uid)).toBeNull();

  await dialog.locator('#confirm-password').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toBeHidden();
  await expect(asha.page.getByText(/Request sent/)).toBeVisible();
  await expect.poll(() => requestSent(bina.uid, asha.uid)).not.toBeNull();
  await asha.context.close();
  await bina.context.close();
});

test('with a Safety PIN set, the PIN is asked instead; a wrong PIN sends nothing', async ({ browser }) => {
  const asha = await signUp(browser, 'Asha');
  const bina = await signUp(browser, 'Bina');
  await setPins(asha.page, '2468');
  await asha.page.goto('/contacts');
  await unlock(asha.page, '2468');

  const dialog = await startRequest(asha.page, bina.uid, 'Bina');
  await dialog.locator('#confirm-pin').fill('1111');
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Wrong PIN');
  expect(await requestSent(bina.uid, asha.uid)).toBeNull();

  await dialog.locator('#confirm-pin').fill('2468');
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => requestSent(bina.uid, asha.uid)).not.toBeNull();
  await asha.context.close();
  await bina.context.close();
});
