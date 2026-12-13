import { test, expect } from '@playwright/test';

/**
 * The inline <head> script must set the saved theme (and the low-end-phone flag) before the app's
 * own JavaScript loads, so the screen never flashes the wrong theme on start-up. To test that
 * script alone, every Next.js bundle is blocked: the page is never hydrated, so only the inline
 * script can have set data-theme.
 */
test('the saved theme is applied before the app loads, with no script errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/login');
  for (const saved of ['dark', 'light'] as const) {
    await page.evaluate(t => localStorage.setItem('raksha-theme', t), saved);
    await page.route('**/_next/**', route => route.abort());
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', saved);
    await page.unroute('**/_next/**');
  }
  expect(errors).toEqual([]);
});
