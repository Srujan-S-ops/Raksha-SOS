import { test, expect } from '@playwright/test';
import { signUp } from './helpers';

/**
 * Opening the app while signed out must go straight to sign-in: the home screen (the SOS button)
 * must never be drawn, not even for a moment while the saved sign-in loads.
 */
test('signed out: the home screen is never drawn before sign-in', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { sawHome?: boolean };
    w.sawHome = false;
    const look = () => { if (document.body?.innerText.includes('Hold for 2 seconds')) w.sawHome = true; };
    new MutationObserver(look).observe(document, { childList: true, subtree: true, characterData: true });
    document.addEventListener('DOMContentLoaded', look);
  });
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { sawHome?: boolean }).sawHome)).toBe(false);
});

test('signed in: the home screen still opens on start', async ({ browser }) => {
  const { page } = await signUp(browser, 'Gate');
  await page.goto('/');
  await expect(page.getByText('Hold for 2 seconds')).toBeVisible();
  await expect(page).not.toHaveURL(/\/login/);
});
