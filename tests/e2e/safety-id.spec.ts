import { test, expect } from '@playwright/test';
import { signUp, confirmIdentity, PASSWORD } from './helpers';

/**
 * The Safety ID lets someone send you a contact request, so it stays hidden until the phone's
 * owner proves it's them (fingerprint, face or screen lock on Android; in a browser, as here, the
 * Safety PIN or account password). Only then can it be seen and copied.
 */
test.describe('Safety ID', () => {
  test('is hidden until you confirm it is you, then can be copied', async ({ browser }) => {
    const me = await signUp(browser, 'Hidden');
    await me.page.goto('/contacts');
    const card = me.page.getByRole('region', { name: 'Your Safety ID' });
    await expect(card.getByText('••••••••')).toBeVisible();
    await expect(card.getByText(me.uid)).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Copy' })).toHaveCount(0);

    // Cancelling keeps it hidden.
    await card.getByRole('button', { name: 'View' }).click();
    const dialog = me.page.getByRole('dialog', { name: 'Confirm it’s you' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(card.getByText(me.uid)).toHaveCount(0);

    // A wrong password keeps it hidden.
    await card.getByRole('button', { name: 'View' }).click();
    await dialog.locator('#confirm-password').fill(PASSWORD + 'x');
    await dialog.getByRole('button', { name: 'Confirm' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(card.getByText(me.uid)).toHaveCount(0);

    await card.getByRole('button', { name: 'View' }).click();
    await confirmIdentity(me.page);
    await expect(card.getByText(me.uid)).toBeVisible();
    await me.context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await card.getByRole('button', { name: 'Copy' }).click();
    await expect(card.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await me.page.evaluate(() => navigator.clipboard.readText())).toBe(me.uid);

    // Hidden again when you come back to the screen.
    await me.page.goto('/');
    await me.page.goto('/contacts');
    await expect(card.getByText('••••••••')).toBeVisible();
    await expect(card.getByText(me.uid)).toHaveCount(0);
    await me.context.close();
  });
});

test('About lists the team in alphabetical order', async ({ page }) => {
  await page.goto('/about');
  const names = await page.getByRole('region', { name: 'Made by' }).locator('span.font-medium').allTextContents();
  expect(names).toEqual(['Ashi Pathak', 'Diya Shivakumar', 'Srujan S']);
});
