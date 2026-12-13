import { test, expect } from '@playwright/test';

/**
 * Regression: the Android app could not be scrolled at all. With overflow-x: hidden on both html
 * and body, the body became a scroll box of its own that had nothing to scroll, and its
 * overscroll-behavior: none stopped every scroll from reaching the page's real scroller.
 *
 * Headless Chrome cannot synthesise a touch drag, so this scrolls with the mouse wheel, which
 * goes through the same scroll chain (confirmed: with the old rule a plain long page doesn't move
 * by wheel either). The finger drag itself was checked on a real phone.
 */
test('a long page scrolls', async ({ page }) => {
  await page.goto('/privacy'); // long, and public, so no sign-in redirect
  await expect(page.getByRole('heading').first()).toBeVisible();

  const size = await page.evaluate(() => ({
    scrollHeight: document.scrollingElement!.scrollHeight,
    clientHeight: document.scrollingElement!.clientHeight,
    bodyOverflowY: getComputedStyle(document.body).overflowY,
  }));
  expect(size.scrollHeight).toBeGreaterThan(size.clientHeight + 400);
  // The body must not be its own (un-scrollable) scroll container.
  expect(size.bodyOverflowY).toBe('visible');

  await page.mouse.move(200, 500);
  await page.mouse.wheel(0, 350);
  await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(200);
  await expect(page).toHaveURL(/\/privacy$/);
});
