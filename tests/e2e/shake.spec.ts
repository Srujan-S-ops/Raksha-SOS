import { test, expect, type Page } from '@playwright/test';
import { signUp } from './helpers';

/**
 * Shake to alert, driven by the same motion events a phone's sensor delivers to the app.
 * A hard back-and-forth shake: 6 swings of 28 m/s² on one axis, one reading every 20 ms.
 * Nothing here sends an alert: every countdown is cancelled with "I'm okay".
 */
async function shakePhone(page: Page, force = 28) {
  await page.evaluate(async (f) => {
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
    for (let swing = 0; swing < 6; swing++) {
      for (let i = 0; i < 6; i++) {
        const x = (swing % 2 ? -1 : 1) * (i === 2 ? f : f / 4);
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          acceleration: { x, y: 0, z: 0 }, accelerationIncludingGravity: { x, y: 0, z: 9.8 }, interval: 20,
        }));
        await sleep(20);
      }
    }
  }, force);
}
const countdown = (page: Page) => page.getByRole('alertdialog', { name: /okay/i });

test.describe('shake to alert', () => {
  test('a hard shake with Raksha open starts the "Are you okay?" countdown', async ({ browser }) => {
    const me = await signUp(browser, 'Shaker');
    await me.page.goto('/');
    await me.page.waitForTimeout(2000); // the first 1.5 s after opening are ignored
    await shakePhone(me.page);
    await expect(countdown(me.page)).toBeVisible();
    await countdown(me.page).getByRole('button', { name: /okay/i }).click();
    await expect(countdown(me.page)).toBeHidden();
    await me.context.close();
  });

  test('with the setting off, a shake does nothing', async ({ browser }) => {
    const me = await signUp(browser, 'NoShake');
    await me.page.goto('/settings/alerts');
    const toggle = me.page.getByRole('switch', { name: 'Shake to alert' });
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await me.page.goto('/');
    await me.page.waitForTimeout(2000);
    await shakePhone(me.page);
    await me.page.waitForTimeout(1000);
    await expect(countdown(me.page)).toHaveCount(0);
    await me.context.close();
  });

  test('"Test shake" shows a shake was recognised, and never starts a countdown', async ({ browser }) => {
    const me = await signUp(browser, 'Tester');
    await me.page.goto('/settings/alerts');
    await me.page.getByRole('button', { name: 'Test shake' }).click();
    const panel = me.page.getByRole('region', { name: 'Shake test' });
    await expect(panel.getByText('Shake your phone hard, back and forth')).toBeVisible();
    // A gentle shake registers movement but isn't counted as a shake.
    await shakePhone(me.page, 10);
    await expect(panel.getByText(/Strongest: 10 m\/s²/)).toBeVisible();
    await expect(panel.getByText('Shake recognised')).toHaveCount(0);
    await shakePhone(me.page);
    await expect(panel.getByText('Shake recognised')).toBeVisible();
    await me.page.waitForTimeout(1000);
    await expect(countdown(me.page)).toHaveCount(0);
    // Closing the test turns the real listener back on.
    await panel.getByRole('button', { name: 'Done' }).click();
    await me.page.goto('/');
    await me.page.waitForTimeout(2000);
    await shakePhone(me.page);
    await expect(countdown(me.page)).toBeVisible();
    await countdown(me.page).getByRole('button', { name: /okay/i }).click();
    await me.context.close();
  });
});
