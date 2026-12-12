import { test, expect, type Page } from '@playwright/test';
import { get, ref } from 'firebase/database';
import { signUp, link, holdSOS, rawClient, closeRaw, unlock } from './helpers';

/** Messages in someone's inbox, read with their own account (as the app would). */
async function inbox(who: { email: string; uid: string }) {
  const raw = await rawClient(who.email);
  try {
    const snap = await get(ref(raw.db, `users/${who.uid}/messages`));
    return Object.values((snap.val() || {}) as Record<string, { text: string; type: string; senderId: string }>);
  } finally {
    await closeRaw(raw);
  }
}

async function alerts(who: { email: string; uid: string }) {
  const raw = await rawClient(who.email);
  try {
    const snap = await get(ref(raw.db, `users/${who.uid}/incomingAlerts`));
    return Object.values((snap.val() || {}) as Record<string, { status: string; location?: { lat: number; lng: number; accuracy?: number; at?: number }; seen?: boolean }>);
  } finally {
    await closeRaw(raw);
  }
}

const sosStatus = (page: Page) => page.getByTestId('sos-status');

test.describe('SOS delivery status (never claims more than the server confirmed)', () => {
  test('with no accepted contact the screen says nobody was alerted', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    await holdSOS(asha.page);
    await expect(sosStatus(asha.page)).toHaveText('No one was alerted');
    await expect(asha.page.getByText('No trusted contact has accepted yet. Call 112 now.').last()).toBeVisible();
    await expect(asha.page.getByText('SOS sent')).toHaveCount(0);
    await asha.context.close();
  });

  test('SOS shows "sent" once the server stores it, then "seen" once the contact\'s app shows it', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');

    // Bina's app is not open: the alert is stored but not yet seen.
    await bina.page.goto('about:blank');

    await holdSOS(asha.page);
    await expect(sosStatus(asha.page)).toHaveText('SOS sent');
    await expect(asha.page.getByText(/we can't confirm anyone has opened it yet/).last()).toBeVisible();

    // Bina opens Raksha: her app marks the alert seen, and Asha's screen says so.
    await bina.page.goto('http://localhost:3100/');
    await expect(bina.page.getByText('Asha needs help')).toBeVisible();
    await expect(asha.page.getByText('Opened on your contact\u2019s phone.').last()).toBeVisible();
    const [a] = await alerts(bina);
    expect(a.seen).toBe(true);

    await asha.context.close();
    await bina.context.close();
  });

  test('offline: the screen says "Sending", not "sent", and catches up when the connection returns', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();

    await asha.context.setOffline(true);
    await holdSOS(asha.page, { reload: false });
    await expect(sosStatus(asha.page)).toHaveText('Sending SOS…');
    await expect(asha.page.getByRole('button', { name: /Send SMS to contacts now/ })).toBeVisible({ timeout: 15_000 });
    expect(await alerts(bina)).toHaveLength(0);

    await asha.context.setOffline(false);
    await expect(sosStatus(asha.page)).toHaveText('SOS sent', { timeout: 60_000 });
    expect(await alerts(bina)).toHaveLength(1);
    await asha.context.close();
    await bina.context.close();
  });

  test('two triggers in the same moment start only one alert', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();

    // Ten volume-up presses in one go: the 5th and the 10th both trigger SOS before React re-renders.
    await asha.page.evaluate(() => {
      for (let i = 0; i < 10; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'AudioVolumeUp' }));
    });
    await expect(sosStatus(asha.page)).toHaveText('SOS sent');
    await asha.page.waitForTimeout(1500);
    const started = (await inbox(bina)).filter(m => /triggered a RED alert/.test(m.text));
    expect(started).toHaveLength(1);
    expect(await alerts(bina)).toHaveLength(1);
    await asha.context.close();
    await bina.context.close();
  });

  test('contacts see how fresh and how precise the location is', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.context.setGeolocation({ latitude: 12.9716, longitude: 77.5946, accuracy: 25 });
    await bina.page.goto('/');
    await holdSOS(asha.page);
    await expect(bina.page.getByText('Asha needs help')).toBeVisible();
    await expect(bina.page.getByText(/Updated just now · within 25 m/)).toBeVisible();
    const [a] = await alerts(bina);
    expect(a.location?.accuracy).toBe(25);
    expect(typeof a.location?.at).toBe('number');
    await asha.context.close();
    await bina.context.close();
  });
});

test.describe('safe walk works from any screen', () => {
  test('time up while on another screen: the check-in prompt opens', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    await asha.page.goto('/contacts');
    await asha.page.evaluate((uid) => localStorage.setItem(`safeWalk:${uid}`, JSON.stringify({ deadline: Date.now() - 2000, destination: 'Home' })), asha.uid);
    await asha.page.waitForURL(/\/walk/);
    await expect(asha.page.getByText('Are you safe?')).toBeVisible();
    await asha.context.close();
  });

  test('no check-in: SOS goes out even though the Safe walk screen was never open', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await bina.page.goto('/');
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    await asha.page.evaluate((uid) => localStorage.setItem(`safeWalk:${uid}`, JSON.stringify({ deadline: Date.now() - 31_000, destination: 'Home' })), asha.uid);
    await expect(bina.page.getByText('Asha needs help')).toBeVisible();
    expect((await inbox(bina)).some(m => /did not check in after their safe walk to Home/.test(m.text))).toBe(true);
    await asha.context.close();
    await bina.context.close();
  });
});

test.describe('Safety PIN', () => {
  test('wrong PINs lock out; the duress PIN still works and keeps the alert running', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');

    await asha.page.goto('/settings/pin');
    await asha.page.getByLabel('Safety PIN', { exact: true }).fill('1234');
    await asha.page.getByLabel('Repeat Safety PIN').fill('1234');
    await asha.page.getByLabel('Duress PIN').fill('9999');
    await asha.page.getByRole('button', { name: 'Save PIN' }).click();
    await expect(asha.page.getByText('Safety PIN and duress PIN saved.')).toBeVisible();
    // Regression: saved for this account, not under an empty key while sign-in was still loading.
    expect(await asha.page.evaluate((uid) => !!localStorage.getItem(`pins:${uid}`) && !localStorage.getItem('pins:'), asha.uid)).toBe(true);

    await asha.page.goto('/');
    await unlock(asha.page, '1234'); // reopening Raksha with a PIN set shows the app lock
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    await asha.page.getByRole('button', { name: /Share location/ }).click();
    await asha.page.getByRole('button', { name: "I'm safe now" }).click();
    const pin = asha.page.locator('#safe-pin');
    const submit = asha.page.getByRole('button', { name: "Yes, I'm safe" });
    for (let i = 0; i < 5; i++) { await pin.fill('0000'); await submit.click(); }
    await expect(asha.page.getByText(/Wait 30 seconds before trying again/)).toBeVisible();
    // Even the right PIN is refused during the lockout...
    await pin.fill('1234'); await submit.click();
    await expect(asha.page.getByText(/Too many wrong PINs/)).toBeVisible();
    // ...but the duress PIN "works": the screen looks safe while the alert keeps running.
    await pin.fill('9999'); await submit.click();
    await expect(asha.page.getByRole('button', { name: /Share location/ })).toBeVisible();
    const msgs = await inbox(bina);
    expect(msgs.some(m => /DURESS PIN/.test(m.text))).toBe(true);
    const [a] = await alerts(bina);
    expect(a.status).toBe('active');
    await asha.context.close();
    await bina.context.close();
  });
});

test.describe('sign-out during an alert', () => {
  test('contacts are told live location stopped', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    await asha.page.getByRole('button', { name: /Share location/ }).click();
    await expect(asha.page.getByText(/Opened on your contact|Delivered to Raksha/).first()).toBeVisible();
    await asha.page.goto('/profile');
    asha.page.once('dialog', d => d.accept());
    await asha.page.getByRole('button', { name: 'Log out' }).click();
    await asha.page.waitForURL(/\/login/);
    expect((await inbox(bina)).some(m => /signed out of Raksha during an active alert/.test(m.text))).toBe(true);
    const [a] = await alerts(bina);
    expect(a.status).toBe('active'); // signing out must not cancel the alert
    await asha.context.close();
    await bina.context.close();
  });
});
