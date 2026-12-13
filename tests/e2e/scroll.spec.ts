import { test, expect } from '@playwright/test';
import { signUp } from './helpers';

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

/**
 * Scrolled to the very bottom, the last thing on a page sits fully above the floating tab bar,
 * also on a phone with a tall gesture or 3-button bar (the app gets its height from Android as
 * --safe-area-inset-bottom; 48px here, the size of a 3-button bar).
 */
test.describe('the end of a page clears the tab bar', () => {
  for (const path of ['/profile/edit', '/about', '/profile', '/settings/alerts']) {
    test(path, async ({ browser }) => {
      const me = await signUp(browser, 'Bottom');
      await me.page.goto(path);
      await expect(me.page.getByRole('navigation', { name: 'Main' })).toBeVisible();
      await me.page.evaluate(() => document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px'));
      await me.page.evaluate(() => window.scrollTo(0, document.scrollingElement!.scrollHeight));
      await me.page.waitForTimeout(400);
      const gap = await me.page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="Main"] > div')!.getBoundingClientRect();
        const inFixed = (el: Element | null): boolean => {
          for (; el && el !== document.body; el = el.parentElement) if (getComputedStyle(el).position === 'fixed') return true;
          return false;
        };
        // The lowest visible piece of page content (text, buttons, cards), ignoring fixed layers.
        let lowest = 0;
        for (const el of document.body.querySelectorAll('main *, body > * *')) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || inFixed(el) || getComputedStyle(el).visibility === 'hidden') continue;
          if (el.children.length && !(el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement)) continue;
          lowest = Math.max(lowest, r.bottom);
        }
        return nav.top - lowest;
      });
      expect(gap).toBeGreaterThanOrEqual(12);
      await me.context.close();
    });
  }
});
