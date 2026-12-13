import { test, type Page, type BrowserContext } from '@playwright/test';
import { signUp, link, holdSOS, setPins, startSignUp } from './helpers';

/**
 * Visual capture of every major screen, light and dark, at three phone sizes. It runs only when
 * asked (SCREENSHOTS=1) against the emulators, never the live project:
 *
 *   SCREENSHOTS=1 firebase emulators:exec --only auth,database,storage --project demo-raksha \
 *     "npx playwright test tests/e2e/visual.screens.spec.ts"
 *
 * Images go to screenshots/<size>/<theme>/NN-name.png (git-ignored).
 */
const RUN = !!process.env.SCREENSHOTS;
const SIZES = (process.env.SCREEN_SIZES || 'standard').split(',');
const VIEWPORTS: Record<string, { width: number; height: number }> = {
  small: { width: 360, height: 740 },     // compact Android (e.g. 5.8")
  standard: { width: 412, height: 915 },  // most Android phones
  large: { width: 480, height: 1040 },    // large / foldable outer screens
};

async function settle(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(900);
}
async function shot(page: Page, dir: string, name: string) {
  await settle(page);
  await page.screenshot({ path: `screenshots/${dir}/${name}.png`, fullPage: true });
}
async function setTheme(ctx: BrowserContext, theme: 'light' | 'dark') {
  await ctx.addInitScript((t) => { try { localStorage.setItem('raksha-theme', t); } catch { /* ignore */ } }, theme);
}

for (const size of SIZES) {
  for (const theme of ['light', 'dark'] as const) {
    test(`screens ${size} ${theme}`, async ({ browser }) => {
      test.skip(!RUN, 'Set SCREENSHOTS=1 to capture screens');
      test.setTimeout(300_000);
      const vp = VIEWPORTS[size];
      const dir = `${size}/${theme}`;

      // Signed-out screens.
      const anon = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
      await setTheme(anon, theme);
      const p0 = await anon.newPage();
      await p0.goto('/login'); await shot(p0, dir, '01-login');
      await p0.goto('/signup'); await shot(p0, dir, '02-signup');
      await anon.close();

      // Part-way through sign-up: the verification screen.
      const mid = await startSignUp(browser, 'Chitra');
      await mid.page.setViewportSize(vp);
      await setTheme(mid.context, theme);
      await mid.page.reload(); await shot(mid.page, dir, '03-verify');
      await mid.context.close();

      const asha = await signUp(browser, 'Asha');
      await asha.page.setViewportSize(vp);
      await setTheme(asha.context, theme);
      await asha.page.goto('/'); await shot(asha.page, dir, '04-home-new');

      const bina = await signUp(browser, 'Bina');
      await bina.page.setViewportSize(vp);
      await setTheme(bina.context, theme);
      await link(asha, bina, 'Bina');

      const pages: [string, string][] = [
        ['/', '05-home'], ['/contacts', '06-contacts'], ['/safe-spaces', '07-safe-places'], ['/tools', '08-tools'],
        ['/walk', '09-walk'], ['/profile', '10-profile'], ['/profile/edit', '11-profile-edit'],
        ['/settings/alerts', '12-settings-alerts'], ['/settings/pin', '13-settings-pin'], ['/settings/access', '14-settings-access'],
        ['/settings/language', '15-settings-language'], ['/messages', '16-messages'], ['/sms', '17-sms'],
        ['/smart-excuse', '18-smart-excuse'], ['/videos', '19-videos'], ['/about', '20-about'], ['/legal', '21-legal'],
        ['/legal/privacy', '22-legal-privacy'], ['/delete-account', '23-delete-account'], ['/fake-call', '24-fake-call'],
      ];
      for (const [path, name] of pages) { await asha.page.goto(path); await shot(asha.page, dir, name); }

      // Emergency flow: SOS from Asha, received by Bina.
      await bina.page.goto('/');
      await holdSOS(asha.page);
      await shot(asha.page, dir, '25-sos-active');
      await shot(bina.page, dir, '26-incoming-alert');
      await asha.page.getByRole('button', { name: "I'm safe now" }).last().click();
      await shot(asha.page, dir, '27-confirm-safe');

      // App lock. Close Bina's incoming-alert screen first, or it covers the PIN form.
      const close = bina.page.getByRole('button', { name: /Close \(alert stays in your inbox\)/ });
      if (await close.isVisible().catch(() => false)) await close.click();
      await setPins(bina.page, '1357');
      await bina.page.goto('/');
      await shot(bina.page, dir, '28-app-lock');

      await asha.context.close();
      await bina.context.close();
    });
  }
}
