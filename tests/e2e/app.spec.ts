import { expect, test } from '@playwright/test';
import { ref, set, serverTimestamp, get } from 'firebase/database';
import { closeRaw, holdSOS, link, PASSWORD, rawClient, signUp } from './helpers';

test.describe('public pages', () => {
  for (const path of ['/terms', '/privacy', '/delete-account']) {
    test(`${path} opens without an account`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(path));
      await expect(page.getByRole('heading').first()).toBeVisible();
    });
  }

  test('private screens send signed-out users to login', async ({ page }) => {
    for (const path of ['/', '/contacts', '/messages', '/profile']) {
      await page.goto(path);
      await page.waitForURL(/\/login/);
    }
  });

  test('delete-account page names the app and both ways to delete', async ({ page }) => {
    await page.goto('/delete-account');
    await expect(page.getByText('Delete my account')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Without the app' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What is kept' })).toBeVisible();
  });
});

test.describe('signup', () => {
  test('needs the 18+ and terms checkbox, then signs in', async ({ browser }) => {
    const a = await signUp(browser, 'Asha');
    await expect(a.page.getByText('Your Safety ID')).toBeVisible();
    await a.context.close();
  });

  test('rejects a weak password', async ({ page }) => {
    await page.goto('/signup');
    await page.locator('#name').fill('Weak');
    await page.locator('#email').fill(`weak.${Date.now()}@example.test`);
    await page.locator('#password').fill('123');
    await page.locator('#agree').check();
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/signup/);
  });
});

test.describe('alerts between two people', () => {
  test('SOS reaches an accepted contact, with the name they saved', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');

    await bina.page.goto('/');
    await holdSOS(asha.page);
    await expect(asha.page.getByText(/SOS is active|Stop/).first()).toBeVisible();
    await expect(bina.page.getByText('Asha needs help')).toBeVisible();
    await expect(bina.page.getByRole('link', { name: /Navigate to Asha/ })).toBeVisible();

    await asha.context.close();
    await bina.context.close();
  });

  test('a contact cannot pose as someone else ("Mom") in an alert', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await bina.page.goto('/');

    // Asha bypasses the app and writes an alert claiming to be "Mom".
    const raw = await rawClient(asha.email);
    await set(ref(raw.db, `users/${bina.uid}/incomingAlerts/alert_fake`), {
      alertId: 'alert_fake', fromUser: asha.uid, senderName: 'Mom', timestamp: serverTimestamp(), status: 'active', level: 'red',
      location: { lat: 12.9, lng: 77.6 },
    });
    await expect(bina.page.getByText('Asha needs help')).toBeVisible();
    await expect(bina.page.getByText('Mom needs help')).toHaveCount(0);
    await closeRaw(raw);
    await asha.context.close();
    await bina.context.close();
  });

  test('strangers cannot alert, message or read anyone', async ({ browser }) => {
    const bina = await signUp(browser, 'Bina');
    const cara = await signUp(browser, 'Cara');
    const raw = await rawClient(cara.email);
    const alert = { alertId: 'x', fromUser: cara.uid, senderName: 'Cara', timestamp: serverTimestamp(), status: 'active', level: 'red' };
    await expect(set(ref(raw.db, `users/${bina.uid}/incomingAlerts/x`), alert)).rejects.toThrow(/permission.denied/i);
    await expect(set(ref(raw.db, `users/${bina.uid}/messages/m`), { id: 'm', senderId: cara.uid, senderName: 'Cara', text: 'hi', timestamp: serverTimestamp(), type: 'alert' })).rejects.toThrow(/permission.denied/i);
    await expect(get(ref(raw.db, `users/${bina.uid}`))).rejects.toThrow(/permission.denied/i);
    // Making yourself someone's contact without their acceptance is refused too.
    await expect(set(ref(raw.db, `links/${bina.uid}/${cara.uid}`), { name: 'Cara', acceptedAt: serverTimestamp() })).rejects.toThrow(/permission.denied/i);
    // Control: a stranger *can* ask to become a contact; only the receiver can accept.
    await set(ref(raw.db, `contactRequests/${bina.uid}/${cara.uid}`), { fromName: 'Cara', timestamp: serverTimestamp() });
    await closeRaw(raw);
    await bina.context.close();
    await cara.context.close();
  });

  test('blocking stops a contact\'s alerts and new requests', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');

    // Control: before the block, the same kind of write is allowed.
    const raw = await rawClient(asha.email);
    const alert = { alertId: 'y', fromUser: asha.uid, senderName: 'Asha', timestamp: serverTimestamp(), status: 'active', level: 'red' };
    await set(ref(raw.db, `users/${bina.uid}/incomingAlerts/pre`), { ...alert, alertId: 'pre', status: 'stopped' });

    await bina.page.goto('/contacts');
    bina.page.once('dialog', d => d.accept());
    await bina.page.getByRole('button', { name: 'Block Asha' }).click();
    await expect(bina.page.getByText(/Blocked \(1\)/)).toBeVisible();

    await expect(set(ref(raw.db, `users/${bina.uid}/incomingAlerts/y`), alert)).rejects.toThrow(/permission.denied/i);
    await expect(set(ref(raw.db, `contactRequests/${bina.uid}/${asha.uid}`), { fromName: 'Asha', timestamp: serverTimestamp() })).rejects.toThrow(/permission.denied/i);
    await closeRaw(raw);
    await asha.context.close();
    await bina.context.close();
  });
});

test.describe('account', () => {
  test('deleting the account removes the login', async ({ browser, page }) => {
    const asha = await signUp(browser, 'Asha');
    await asha.page.goto('/profile/edit');
    await expect(asha.page.getByText(asha.email)).toBeVisible(); // sign-in restored
    await expect(asha.page.getByRole('textbox', { name: 'Name' })).toHaveValue('Asha'); // name fills in late
    await asha.page.getByRole('button', { name: 'Delete my account' }).click();
    await asha.page.locator('#del-pw').fill(PASSWORD);
    await asha.page.locator('#del-word').fill('DELETE');
    await asha.page.locator('form button[type="submit"]').last().click();
    await asha.page.waitForURL(/\/login/);

    await page.goto('/login');
    await page.locator('#email').fill(asha.email);
    await page.locator('#password').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('alert').filter({ hasText: /\w/ })).toBeVisible();
    await asha.context.close();
  });
});
