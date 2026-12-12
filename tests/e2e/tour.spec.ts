import { test } from '@playwright/test';
import { holdSOS, link, signUp, startSignUp, verifyPhone } from './helpers';

// Screenshot tour of the main screens, for design review. Off unless SHOTS_DIR is set:
//   SHOTS_DIR=/some/folder npm run test:e2e -- tour
// Add SHOTS_SCHEME=dark for the dark theme (the app follows the phone's setting by default).
const dir = process.env.SHOTS_DIR;
test.skip(!dir, 'set SHOTS_DIR to take screenshots');
test.use({ colorScheme: process.env.SHOTS_SCHEME === 'dark' ? 'dark' : 'light' });

test('screen tour', async ({ browser }) => {
  const shot = (page: import('@playwright/test').Page, name: string) => page.screenshot({ path: `${dir}/${name}.png` });
  const anon = await browser.newContext({ colorScheme: process.env.SHOTS_SCHEME === 'dark' ? 'dark' : 'light' });
  const p = await anon.newPage();
  for (const [path, name] of [['/login', '01-login'], ['/signup', '02-signup'], ['/delete-account', '03-delete-account']]) {
    await p.goto(path); await p.waitForTimeout(600); await shot(p, name);
  }
  await anon.close();

  const dia = await startSignUp(browser, 'Dia');
  await dia.page.waitForTimeout(600); await shot(dia.page, '19-verify-phone');
  await dia.page.getByRole('button', { name: 'Send code by SMS' }).click();
  await dia.page.locator('#code').waitFor(); await shot(dia.page, '20-verify-code');
  await verifyPhone(dia.page, dia.phone);
  await shot(dia.page, '21-verify-email');
  await dia.context.close();

  const asha = await signUp(browser, 'Asha');
  const bina = await signUp(browser, 'Bina');
  await link(asha, bina, 'Bina');
  const a = asha.page;
  for (const [path, name] of [['/', '04-home'], ['/contacts', '05-contacts'], ['/tools', '06-tools'], ['/profile', '07-profile'], ['/messages', '08-messages'], ['/settings/alerts', '09-alert-settings'], ['/profile/edit', '10-edit-profile'], ['/about', '11-about'], ['/walk', '15-walk'], ['/smart-excuse', '16-exit-scripts'], ['/fake-call', '17-fake-call'], ['/privacy', '18-privacy']]) {
    await a.goto(path); await a.waitForTimeout(900); await shot(a, name);
  }
  await bina.page.goto('/');
  await holdSOS(a);
  await a.waitForTimeout(1500); await shot(a, '12-sos-active');
  await bina.page.getByText('Asha needs help').waitFor();
  await bina.page.waitForTimeout(800); await shot(bina.page, '13-incoming');
  await a.getByRole('button', { name: /I.m safe now/ }).last().click();
  await a.waitForTimeout(700); await shot(a, '14-confirm-safe');
});
