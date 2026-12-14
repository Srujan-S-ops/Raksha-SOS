import { expect, test } from '@playwright/test';
import { ref, set, serverTimestamp, get } from 'firebase/database';
import { closeRaw, holdSOS, link, PASSWORD, rawClient, signUp, smsCount, startSignUp, verifyEmail } from './helpers';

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
  test('needs every consent checkbox, then signs in', async ({ browser }) => {
    const a = await signUp(browser, 'Asha');
    await expect(a.page.getByText('Your Safety ID')).toBeVisible();
    await a.context.close();
  });

  test('rejects a weak password', async ({ page }) => {
    await page.goto('/signup');
    await page.locator('#name').fill('Weak');
    await page.locator('#email').fill(`weak.${Date.now()}@example.test`);
    await page.locator('#password').fill('123');
    await page.locator('#agree-all').check();
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/signup/);
  });

  // Each SMS costs money and Raksha is free: no mobile number is asked for and no SMS is ever sent.
  test('asks for no mobile number and sends no SMS', async ({ browser }) => {
    const before = await smsCount();
    const a = await startSignUp(browser, 'Ria');
    await expect(a.page.locator('#phone, #code')).toHaveCount(0);
    await expect(a.page.getByText(/SMS|mobile number/i)).toHaveCount(0);
    await verifyEmail(a.page, a.email);
    await a.page.waitForURL(u => u.pathname === '/');
    expect(await smsCount()).toBe(before);
    await a.context.close();
  });

  test('a new account must verify its email before using the app', async ({ browser }) => {
    const a = await startSignUp(browser, 'Dia');
    await a.page.goto('/contacts');
    await expect(a.page).toHaveURL(/\/verify/); // kept here until verified
    await a.page.goto('/');
    await expect(a.page).toHaveURL(/\/verify/);
    await verifyEmail(a.page, a.email);
    await a.page.waitForURL(u => u.pathname === '/');
    await a.context.close();
  });
});

test.describe('email verification', () => {
  test('an unverified account that signs in again is sent back to /verify', async ({ browser, page }) => {
    const a = await startSignUp(browser, 'Kavya');
    await a.context.close();
    await page.goto('/login');
    await page.locator('#email').fill(a.email);
    await page.locator('#password').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/verify/);
    await page.goto('/messages');
    await expect(page).toHaveURL(/\/verify/);
  });

  test('/verify sends signed-out users to login and verified users home', async ({ browser, page }) => {
    await page.goto('/verify');
    await page.waitForURL(/\/login/);
    const a = await signUp(browser, 'Lata');
    await a.page.goto('/verify');
    await a.page.waitForURL(u => u.pathname === '/');
    await a.context.close();
  });

  test('signing out from /verify works', async ({ browser }) => {
    const a = await startSignUp(browser, 'Mira');
    await a.page.getByRole('button', { name: 'Sign out' }).click();
    await a.page.waitForURL(/\/login/);
    await a.context.close();
  });

  test('an account that never verified can still delete itself in the app', async ({ browser, page }) => {
    const a = await startSignUp(browser, 'Neha');
    await a.page.getByRole('button', { name: 'Delete this account' }).click();
    await a.page.locator('#del-pw').fill(PASSWORD);
    await a.page.locator('#del-word').fill('DELETE');
    await a.page.getByRole('button', { name: 'Permanently delete account' }).click();
    await a.page.waitForURL(/\/login/);
    await page.goto('/login');
    await page.locator('#email').fill(a.email);
    await page.locator('#password').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/login/);
    await a.context.close();
  });

  test('Edit profile has no mobile number to change', async ({ browser }) => {
    const a = await signUp(browser, 'Oviya');
    await a.page.goto('/profile/edit');
    await expect(a.page.getByRole('heading', { name: 'Email' })).toBeVisible();
    await expect(a.page.getByText(/mobile number/i)).toHaveCount(0);
    await a.context.close();
  });
});

test.describe('legal pages say no mobile number is collected', () => {
  test('privacy policy: no own number, no SMS; still names the Data Protection Board', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.getByText(/We do not ask for or verify your own mobile number/)).toBeVisible();
    await expect(page.getByText(/sign-up SMS/)).toHaveCount(0);
    await expect(page.getByText(/Data Protection Board of India/)).toBeVisible();
  });

  test('delete-account page lists the login without a mobile number', async ({ page }) => {
    await page.goto('/delete-account');
    await expect(page.getByText('Your login (email address and password)')).toBeVisible();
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
    const fakeId = `alert_${asha.uid}_${Date.now()}`;
    await set(ref(raw.db, `users/${bina.uid}/incomingAlerts/${fakeId}`), {
      alertId: fakeId, fromUser: asha.uid, senderName: 'Mom', timestamp: serverTimestamp(), status: 'active', level: 'red',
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
    const strangerId = `alert_${cara.uid}_${Date.now()}`;
    const alert = { alertId: strangerId, fromUser: cara.uid, senderName: 'Cara', timestamp: serverTimestamp(), status: 'active', level: 'red' };
    await expect(set(ref(raw.db, `users/${bina.uid}/incomingAlerts/${strangerId}`), alert)).rejects.toThrow(/permission.denied/i);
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
    const preId = `alert_${asha.uid}_${Date.now()}`;
    const postId = `alert_${asha.uid}_${Date.now() + 1}`;
    const alert = { alertId: postId, fromUser: asha.uid, senderName: 'Asha', timestamp: serverTimestamp(), status: 'active', level: 'red' };
    await set(ref(raw.db, `users/${bina.uid}/incomingAlerts/${preId}`), { ...alert, alertId: preId, status: 'stopped' });

    await bina.page.goto('/contacts');
    bina.page.once('dialog', d => d.accept());
    await bina.page.getByRole('button', { name: 'Block Asha' }).click();
    await expect(bina.page.getByText(/Blocked \(1\)/)).toBeVisible();

    await expect(set(ref(raw.db, `users/${bina.uid}/incomingAlerts/${postId}`), alert)).rejects.toThrow(/permission.denied/i);
    await expect(set(ref(raw.db, `contactRequests/${bina.uid}/${asha.uid}`), { fromName: 'Asha', timestamp: serverTimestamp() })).rejects.toThrow(/permission.denied/i);
    await closeRaw(raw);
    await asha.context.close();
    await bina.context.close();
  });

  test('reporting a contact saves the report for review, blocks them, and they cannot read it', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina'); // Bina receives Asha's alerts

    await bina.page.goto('/contacts');
    await bina.page.getByRole('button', { name: 'Report Asha' }).click();
    const sheet = bina.page.getByRole('dialog', { name: 'Report Asha' });
    await expect(sheet.getByRole('button', { name: 'Send report' })).toBeDisabled(); // a reason is required
    await sheet.getByLabel('Harassment, threats or abuse').check();
    await sheet.getByLabel('More details (optional)').fill('Sends threats in messages');
    await expect(sheet.getByLabel('Also block Asha')).toBeChecked();
    await sheet.getByRole('button', { name: 'Send report' }).click();
    await expect(bina.page.getByText('Report sent and Asha blocked. Thank you, we will review it.')).toBeVisible();
    await expect(bina.page.getByText(/Blocked \(1\)/)).toBeVisible();

    const mine = await rawClient(bina.email);
    const reports = Object.values((await get(ref(mine.db, `users/${bina.uid}/reports`))).val() || {}) as Array<Record<string, unknown>>;
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ reportedUid: asha.uid, reportedName: 'Asha', reason: 'harassment', details: 'Sends threats in messages', context: 'watched' });
    expect(typeof reports[0].timestamp).toBe('number');
    await closeRaw(mine);

    const theirs = await rawClient(asha.email);
    await expect(get(ref(theirs.db, `users/${bina.uid}/reports`))).rejects.toThrow(/permission.denied/i);
    await closeRaw(theirs);
    await asha.context.close();
    await bina.context.close();
  });

  test('a contact request can be reported without blocking', async ({ browser }) => {
    const bina = await signUp(browser, 'Bina');
    const cara = await signUp(browser, 'Cara');
    const raw = await rawClient(cara.email);
    await set(ref(raw.db, `contactRequests/${bina.uid}/${cara.uid}`), { fromName: 'Cara', timestamp: serverTimestamp() });
    await closeRaw(raw);

    await bina.page.goto('/contacts');
    await bina.page.getByRole('button', { name: 'Report', exact: true }).click();
    const sheet = bina.page.getByRole('dialog', { name: 'Report Cara' });
    await sheet.getByLabel('Spam or unwanted requests').check();
    await sheet.getByLabel('Also block Cara').uncheck();
    await sheet.getByRole('button', { name: 'Send report' }).click();
    await expect(bina.page.getByText('Report sent. Thank you, we will review it.')).toBeVisible();
    await expect(bina.page.getByText('Cara').first()).toBeVisible(); // the request is still there to accept or decline

    const mine = await rawClient(bina.email);
    const reports = Object.values((await get(ref(mine.db, `users/${bina.uid}/reports`))).val() || {}) as Array<Record<string, unknown>>;
    expect(reports).toMatchObject([{ reportedUid: cara.uid, reason: 'spam', context: 'request' }]);
    expect('details' in reports[0]).toBe(false);
    expect((await get(ref(mine.db, `users/${bina.uid}/blocked`))).exists()).toBe(false);
    await closeRaw(mine);
    await bina.context.close();
    await cara.context.close();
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
