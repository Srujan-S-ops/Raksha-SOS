import { test, expect } from '@playwright/test';
import { signUp, holdSOS } from './helpers';

/**
 * The Privacy Policy keeps evidence clips "until you delete it or your account". Deleting them must be
 * possible in the app, and deleting a clip is what makes every shared link to it stop working.
 */
test('a clip recorded during a red SOS can be deleted from Profile, which revokes its link', async ({ browser }) => {
  const asha = await signUp(browser, 'Asha');

  await asha.page.goto('/profile/edit');
  await expect(asha.page.getByText('No clips stored.')).toBeVisible();
  await expect(asha.page.getByRole('button', { name: 'Delete all my clips' })).toBeDisabled();

  await holdSOS(asha.page);
  // The browser's fake camera records the 5-second clip; its link is kept with the running alert.
  // (Contacts receive it too on the real project; the emulator's http:// links are refused by the rules.)
  const clipLink = () => asha.page.evaluate((uid) => JSON.parse(localStorage.getItem(`activeAlert:${uid}`) || '{}').evidenceUrl ?? '', asha.uid);
  await expect.poll(clipLink, { timeout: 45_000 }).toContain(`evidence%2F${asha.uid}`);
  const clipUrl = await clipLink();
  expect((await fetch(clipUrl)).status).toBe(200);

  // Ending the alert keeps the clip; deleting it is the person's choice.
  await asha.page.goto('/');
  await asha.page.getByRole('button', { name: "I'm safe now" }).click();
  await asha.page.getByRole('button', { name: "Yes, I'm safe" }).click();
  await expect(asha.page.getByRole('button', { name: /trusted contact/ })).toBeVisible();
  expect((await fetch(clipUrl)).status).toBe(200);

  await asha.page.goto('/profile/edit');
  await expect(asha.page.getByText('Clips stored: 1')).toBeVisible({ timeout: 15_000 });
  await asha.page.getByRole('button', { name: 'Delete all my clips' }).click();
  await expect(asha.page.getByText(/Delete every clip\?/)).toBeVisible();
  await asha.page.getByRole('button', { name: 'Delete all my clips' }).click();
  await expect(asha.page.getByText('Clips deleted.')).toBeVisible();
  await expect(asha.page.getByText('No clips stored.')).toBeVisible();
  expect([403, 404]).toContain((await fetch(clipUrl)).status); // the link no longer serves the clip

  await asha.context.close();
});
