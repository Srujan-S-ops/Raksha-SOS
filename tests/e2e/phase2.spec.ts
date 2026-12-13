import { test, expect } from '@playwright/test';
import { signUp, signIn, link, holdSOS, adminSet, adminGet } from './helpers';

// Phase 2 behaviour that is visible in the browser build. Native Android behaviour (screen locked,
// process death, reboot) is tested on the Android emulator: see audit/BACKGROUND_SERVICE_TEST_REPORT.md.

type Alert = { status: string; level: string; location?: unknown; seen?: boolean };
/** "I'm safe now" on the SOS screen, then "Yes, I'm safe" (no Safety PIN set). */
async function stopSOS(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: "I'm safe now" }).last().click();
  await page.getByRole('button', { name: "Yes, I'm safe" }).click();
}
const alertsOf = async (uid: string) => Object.entries((await adminGet<Record<string, Alert>>(`users/${uid}/incomingAlerts`)) || {});

test.describe('stopping an SOS', () => {
  test('stopping removes the location from the contact’s copy', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.context.grantPermissions(['geolocation']);
    await asha.context.setGeolocation({ latitude: 12.9716, longitude: 77.5946, accuracy: 15 });
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    await holdSOS(asha.page, { reload: false });
    await expect.poll(async () => (await alertsOf(bina.uid))[0]?.[1]?.location ? 'has location' : 'none').toBe('has location');
    await stopSOS(asha.page);
    await expect.poll(async () => (await alertsOf(bina.uid))[0]?.[1]?.status).toBe('stopped');
    expect((await alertsOf(bina.uid))[0][1].location).toBeUndefined();
    expect(await adminGet(`users/${asha.uid}/activeSos`)).toBeNull();
    await asha.context.close();
    await bina.context.close();
  });

  test('cancelled while offline: after reconnecting the contact sees "stopped" and no location', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.context.grantPermissions(['geolocation']);
    await asha.context.setGeolocation({ latitude: 12.9716, longitude: 77.5946, accuracy: 15 });
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    await holdSOS(asha.page, { reload: false });
    await expect.poll(async () => (await alertsOf(bina.uid)).length).toBe(1);
    await asha.context.setOffline(true);
    // Moving while offline queues a location write; then the user stops the SOS, still offline.
    await asha.context.setGeolocation({ latitude: 12.99, longitude: 77.61, accuracy: 15 });
    await asha.page.waitForTimeout(6000);
    await stopSOS(asha.page);
    await asha.context.setOffline(false);
    await expect.poll(async () => (await alertsOf(bina.uid))[0]?.[1]?.status, { timeout: 20_000 }).toBe('stopped');
    await asha.page.waitForTimeout(3000); // let anything still queued arrive
    expect((await alertsOf(bina.uid))[0][1].location).toBeUndefined();
    await asha.context.close();
    await bina.context.close();
  });
});

test.describe('the same account on two phones', () => {
  test('an SOS started on one phone shows on the other, and stopping there ends it everywhere', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    const phone2 = await signIn(browser, asha.email);
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    await holdSOS(asha.page, { reload: false });
    await expect(phone2.page.getByTestId('sos-status')).toBeVisible();
    // Only one alert reached the contact, not one per phone.
    await expect.poll(async () => (await alertsOf(bina.uid)).length).toBe(1);
    await stopSOS(phone2.page);
    await expect(asha.page.getByTestId('sos-status')).toHaveCount(0);
    await expect.poll(async () => (await alertsOf(bina.uid))[0]?.[1]?.status).toBe('stopped');
    expect((await alertsOf(bina.uid)).length).toBe(1);
    await phone2.context.close();
    await asha.context.close();
    await bina.context.close();
  });
});

test.describe('safe walk: server-side backstop', () => {
  test('starting a walk records it for the server; checking in removes it', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    await asha.page.goto('/walk');
    await asha.page.locator('#dest').fill('Home');
    await asha.page.getByRole('button', { name: /Start 15-minute walk/ }).click();
    await expect.poll(async () => (await adminGet<{ status: string; destination: string }>(`safeWalks/${asha.uid}`))?.status).toBe('active');
    const w = await adminGet<{ deadline: number; graceMs: number; destination: string }>(`safeWalks/${asha.uid}`);
    expect(w!.destination).toBe('Home');
    expect(w!.graceMs).toBe(30_000);
    expect(Math.abs(w!.deadline - (Date.now() + 15 * 60_000))).toBeLessThan(60_000);
    await asha.page.getByRole('button', { name: /arrived safely/ }).click();
    await asha.page.getByRole('button', { name: "Yes, I'm safe" }).click();
    await expect.poll(async () => adminGet(`safeWalks/${asha.uid}`)).toBeNull();
    await asha.context.close();
  });

  test('a new walk is still recorded for the server when an old fired one is waiting for clean-up', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    // What the server leaves for a day after firing a missed check-in (e.g. one started on another phone).
    await adminSet(`safeWalks/${asha.uid}`, { deadline: Date.now() - 3_600_000, graceMs: 30_000, startedAt: 1, status: 'fired', firedAt: Date.now() - 3_000_000 });
    await asha.page.goto('/walk');
    await asha.page.locator('#dest').fill('Home');
    await asha.page.getByRole('button', { name: /Start 15-minute walk/ }).click();
    await expect.poll(async () => (await adminGet<{ status: string }>(`safeWalks/${asha.uid}`))?.status).toBe('active');
    const w = await adminGet<{ deadline: number }>(`safeWalks/${asha.uid}`);
    expect(Math.abs(w!.deadline - (Date.now() + 15 * 60_000))).toBeLessThan(60_000);
    await asha.context.close();
  });

  test('an SOS the server sent for a missed check-in shows on the user’s phone and can be stopped', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    // What functions/safeWalk.js writes when the phone never checked in.
    const deadline = Date.now() - 3 * 60_000;
    const id = `alert_${asha.uid}_${deadline}`;
    await adminSet(`users/${bina.uid}/incomingAlerts/${id}`, { alertId: id, fromUser: asha.uid, senderName: 'Asha', timestamp: Date.now(), status: 'active', level: 'red' });
    await adminSet(`users/${asha.uid}/activeSos`, { alertId: id, level: 'red', startedAt: Date.now(), hidden: false, source: 'server' });
    await expect(asha.page.getByTestId('sos-status')).toBeVisible();
    await stopSOS(asha.page);
    await expect.poll(async () => (await adminGet<Alert>(`users/${bina.uid}/incomingAlerts/${id}`))?.status).toBe('stopped');
    expect(await adminGet(`users/${asha.uid}/activeSos`)).toBeNull();
    await asha.context.close();
    await bina.context.close();
  });

  test('a missed check-in sent by the app and by the server is still one alert', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    await asha.page.goto('/');
    await expect(asha.page.getByText(/Protected · 1 contact/)).toBeVisible();
    const deadline = Date.now() - 31_000;
    const id = `alert_${asha.uid}_${deadline}`;
    // The server got there first...
    await adminSet(`users/${bina.uid}/incomingAlerts/${id}`, { alertId: id, fromUser: asha.uid, senderName: 'Asha', timestamp: Date.now(), status: 'active', level: 'red' });
    // ...then the app notices the same walk ran out.
    await asha.page.evaluate(([uid, d]) => localStorage.setItem(`safeWalk:${uid}`, JSON.stringify({ deadline: d, destination: 'Home' })), [asha.uid, deadline] as const);
    await expect(asha.page.getByTestId('sos-status')).toBeVisible();
    await asha.page.waitForTimeout(3000);
    const all = await alertsOf(bina.uid);
    expect(all.length).toBe(1);
    expect(all[0][0]).toBe(id);
    await asha.context.close();
    await bina.context.close();
  });
});

test.describe('data minimisation', () => {
  test('a contact’s app deletes its own alerts older than 30 days', async ({ browser }) => {
    const asha = await signUp(browser, 'Asha');
    const bina = await signUp(browser, 'Bina');
    await link(asha, bina, 'Bina');
    const old = Date.now() - 31 * 24 * 3600_000;
    const oldId = `alert_${asha.uid}_${old}`;
    const recentId = `alert_${asha.uid}_${Date.now() - 3600_000}`;
    await adminSet(`users/${bina.uid}/incomingAlerts/${oldId}`, { alertId: oldId, fromUser: asha.uid, senderName: 'Asha', timestamp: old, status: 'stopped', level: 'red' });
    await adminSet(`users/${bina.uid}/incomingAlerts/${recentId}`, { alertId: recentId, fromUser: asha.uid, senderName: 'Asha', timestamp: Date.now() - 3600_000, status: 'stopped', level: 'red' });
    await bina.page.goto('/');
    await expect.poll(async () => (await alertsOf(bina.uid)).map(([k]) => k)).toEqual([recentId]);
    await asha.context.close();
    await bina.context.close();
  });
});
