import { expect, test } from '@playwright/test';
import { ref, set, serverTimestamp, get } from 'firebase/database';
import { closeRaw, holdSOS, link, mobile, PASSWORD, rawClient, signUp, startSignUp, verifyEmail, verifyPhone } from './helpers';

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
    await page.locator('#phone').fill(mobile());
    await page.locator('#password').fill('123');
    await page.locator('#agree-all').check();
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/signup/);
  });

  test('rejects a phone number that is not an Indian mobile', async ({ page }) => {
    await page.goto('/signup');
    await page.locator('#name').fill('Phone');
    await page.locator('#email').fill(`phone.${Date.now()}@example.test`);
    await page.locator('#phone').fill('12345');
    await page.locator('#password').fill(PASSWORD);
    await page.locator('#agree-all').check();
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText('Enter a valid 10-digit Indian mobile number.')).toBeVisible();
    await expect(page).toHaveURL(/\/signup/);
  });

  test('a new account must verify its phone and email before using the app', async ({ browser }) => {
    const a = await startSignUp(browser, 'Dia');
    await a.page.goto('/contacts');
    await expect(a.page).toHaveURL(/\/verify/); // kept here until verified
    await verifyPhone(a.page, a.phone);
    await a.page.goto('/');
    await expect(a.page).toHaveURL(/\/verify/); // email still missing
    await verifyEmail(a.page, a.email);
    await a.page.waitForURL(u => u.pathname === '/');
    await a.context.close();
  });

  test('one phone number cannot verify two accounts', async ({ browser }) => {
    const first = await signUp(browser, 'Esha');
    const second = await startSignUp(browser, 'Fara', first.phone);
    await second.page.getByRole('button', { name: 'Send code by SMS' }).click();
    // The number is only rejected once the code is confirmed.
    await expect(second.page.locator('#code')).toBeVisible();
    const { verificationCodes = [] } = await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-raksha/verificationCodes')).json();
    await second.page.locator('#code').fill(verificationCodes.filter((c: { phoneNumber: string }) => c.phoneNumber === `+91${first.phone}`).pop().code);
    await second.page.getByRole('button', { name: 'Verify number' }).click();
    await expect(second.page.getByText('This number is already linked to another Raksha account.')).toBeVisible();
    await first.context.close();
    await second.context.close();
  });
});

test.describe('phone and email verification', () => {
  test('accepts the number written with +91, spaces or a leading 0', async ({ browser }) => {
    const p = mobile();
    const a = await startSignUp(browser, 'Gita', `+91 ${p.slice(0, 5)} ${p.slice(5)}`);
    await verifyPhone(a.page, p); // the code goes to +91 and the same 10 digits
    await a.context.close();
    const q = mobile();
    const b = await startSignUp(browser, 'Hema', `0${q}`);
    await verifyPhone(b.page, q);
    await b.context.close();
  });

  for (const bad of ['5123456789', '98765', '98765432101', 'abcdefghij']) {
    test(`sign-up rejects "${bad}"`, async ({ page }) => {
      await page.goto('/signup');
      await page.locator('#name').fill('Bad');
      await page.locator('#email').fill(`bad.${Date.now()}@example.test`);
      await page.locator('#phone').fill(bad);
      await page.locator('#password').fill(PASSWORD);
      await page.locator('#agree-all').check();
      await page.locator('button[type="submit"]').click();
      await expect(page.getByText('Enter a valid 10-digit Indian mobile number.')).toBeVisible();
      await expect(page).toHaveURL(/\/signup/);
    });
  }

  test('a wrong SMS code is refused, the right one works', async ({ browser }) => {
    const a = await startSignUp(browser, 'Isha');
    await a.page.getByRole('button', { name: 'Send code by SMS' }).click();
    await a.page.locator('#code').fill('000000');
    await a.page.getByRole('button', { name: 'Verify number' }).click();
    await expect(a.page.getByText('That code is not right. Check the SMS and try again.')).toBeVisible();
    await a.page.locator('#code').fill('12');
    await expect(a.page.getByRole('button', { name: 'Verify number' })).toBeDisabled(); // needs all 6 digits
    await verifyPhone(a.page, a.phone);
    await a.context.close();
  });

  test('"Change" goes back to the number, which can then be corrected', async ({ browser }) => {
    const a = await startSignUp(browser, 'Jaya');
    await a.page.getByRole('button', { name: 'Send code by SMS' }).click();
    await a.page.getByRole('button', { name: 'Change' }).click();
    const other = mobile();
    await a.page.locator('#phone').fill(other);
    await verifyPhone(a.page, other);
    await a.context.close();
  });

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

  test('a deleted account frees its number for a new account', async ({ browser }) => {
    const a = await signUp(browser, 'Oviya');
    await a.page.goto('/profile/edit');
    await a.page.getByRole('button', { name: 'Delete my account' }).click();
    await a.page.locator('#del-pw').fill(PASSWORD);
    await a.page.locator('#del-word').fill('DELETE');
    await a.page.getByRole('button', { name: 'Permanently delete account' }).click();
    await a.page.waitForURL(/\/login/);
    const b = await startSignUp(browser, 'Pooja', a.phone);
    await verifyPhone(b.page, a.phone);
    await a.context.close();
    await b.context.close();
  });
});

test.describe('legal pages describe the phone number', () => {
  test('privacy policy says why the number is collected and who sends the SMS', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.getByText(/mobile number is stored in Firebase Authentication and is not shown to other users/)).toBeVisible();
    await expect(page.getByText(/sending the sign-up SMS code/)).toBeVisible();
    await expect(page.getByText(/Data Protection Board of India/)).toBeVisible();
  });

  test('delete-account page lists the verified number', async ({ page }) => {
    await page.goto('/delete-account');
    await expect(page.getByText('Your login (email address, verified mobile number and password)')).toBeVisible();
  });

  test('sign-up tells people their number stays private', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByText(/never shown to other users/)).toBeVisible();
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
