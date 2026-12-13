import { test, expect } from '@playwright/test';
import hi from '../../lib/translations/hi';
import kn from '../../lib/translations/kn';
import { signUp } from './helpers';

/**
 * Choosing a language must change every screen, not only the SOS button: the tab bar, Home and
 * Profile all switch, the choice survives a reload, and going back to English restores English.
 * Runs against the emulators only (the account is created there).
 */
test('choosing a language translates the whole app and is remembered', async ({ browser }) => {
  const { context, page } = await signUp(browser, 'Lang');
  const nav = page.getByRole('navigation');

  await page.goto('/settings/language');
  await page.getByRole('radio', { name: 'हिन्दी' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.getByRole('heading', { name: hi['Language'] })).toBeVisible();

  await page.goto('/');
  await expect(page.getByText(hi['Stay safe'])).toBeVisible();
  await expect(page.getByText(hi['Emergency numbers'])).toBeVisible();
  for (const tab of ['Home', 'Safe places', 'Contacts', 'Tools']) await expect(nav.getByText(hi[tab], { exact: true })).toBeVisible();
  await expect(page.getByText(/^Stay safe/)).toHaveCount(0);

  // Durable: still Hindi after the app restarts.
  await page.reload();
  await expect(page.getByText(hi['Stay safe'])).toBeVisible();

  await page.getByRole('link', { name: hi['Profile'] }).click();
  await expect(page.getByText(hi['Alert triggers'])).toBeVisible();

  await page.goto('/settings/language');
  await page.getByRole('radio', { name: 'ಕನ್ನಡ' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn');
  await page.goto('/');
  await expect(page.getByText(kn['Stay safe'])).toBeVisible();

  await page.goto('/settings/language');
  await page.getByRole('radio', { name: 'English' }).click();
  await page.goto('/');
  await expect(page.getByText(/^Stay safe/)).toBeVisible();
  for (const tab of ['Home', 'Safe places', 'Contacts', 'Tools']) await expect(nav.getByText(tab, { exact: true })).toBeVisible();
  await context.close();
});
