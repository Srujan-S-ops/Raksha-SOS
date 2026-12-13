import { test, expect, type Page } from '@playwright/test';
import { get, ref, set } from 'firebase/database';
import { LEGAL } from '../../lib/legal';
import { signUp, link, rawClient, closeRaw, adminGet, adminSet, setPins, unlock, mobile, PASSWORD } from './helpers';

const EMU = 'http://127.0.0.1:9099/emulator/v1/projects/demo-raksha';
type Consent = { terms: string; privacy: string; adult: boolean; sharing: boolean; notEmergency: boolean; platform: string; text: string; clientAt: number; acceptedAt: number };

async function inbox(who: { email: string; uid: string }) {
  const raw = await rawClient(who.email);
  try {
    const snap = await get(ref(raw.db, `users/${who.uid}/messages`));
    return Object.values((snap.val() || {}) as Record<string, { text: string }>);
  } finally {
    await closeRaw(raw);
  }
}
async function alerts(who: { email: string; uid: string }) {
  const raw = await rawClient(who.email);
  try {
    const snap = await get(ref(raw.db, `users/${who.uid}/incomingAlerts`));
    return Object.values((snap.val() || {}) as Record<string, { status: string }>);
  } finally {
    await closeRaw(raw);
  }
}
const lockHeading = (page: Page) => page.getByRole('heading', { name: 'Raksha is locked' });
/** Waits until the home screen has loaded behind any overlay. */
const homeLoaded = (page: Page) => expect(page.getByText(/Protected · |Add a trusted contact|No contacts/).first()).toBeAttached();

test.describe('consent', () => {
  test('sign-up saves each confirmation with the document versions, and a history entry', async ({ browser }) => {
    const a = await signUp(browser, 'Asha'); // helper checks each box is required
    const consent = await adminGet<Consent>(`users/${a.uid}/consent`);
    expect(consent).toMatchObject({
      terms: LEGAL.termsVersion, privacy: LEGAL.privacyVersion,
      adult: true, sharing: true, notEmergency: true, platform: 'web',
    });
    expect(typeof consent!.acceptedAt).toBe('number');
    expect(typeof consent!.clientAt).toBe('number');
    // The exact words the person agreed to are stored, one confirmation per line.
    const lines = consent!.text.split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe(`I am ${LEGAL.minAge} years of age or older.`);
    expect(lines[1]).toContain(`Terms of Service (version ${LEGAL.termsVersion})`);
    expect(lines[2]).toContain(`version ${LEGAL.privacyVersion}`);
    expect(lines[3]).toContain('not an emergency service');
    // ...and they are the words shown on the consent screen.
    await adminSet(`users/${a.uid}/consent`, { terms: '2026-12-12', adult: true, acceptedAt: Date.now() });
    await a.page.goto('/');
    for (const line of lines) await expect(a.page.getByText(line, { exact: true })).toBeVisible();
    const log = Object.values((await adminGet<Record<string, Consent>>(`users/${a.uid}/consentLog`)) || {});
    expect(log).toHaveLength(1);
    expect(log[0]).toEqual(consent);
    // The person can't rewrite their history.
    const raw = await rawClient(a.email);
    const [id] = Object.keys((await adminGet<Record<string, Consent>>(`users/${a.uid}/consentLog`))!);
    await expect(set(ref(raw.db, `users/${a.uid}/consentLog/${id}/adult`), false)).rejects.toThrow();
    await expect(set(ref(raw.db, `users/${a.uid}/consentLog/${id}`), null)).rejects.toThrow();
    await closeRaw(raw);
    await a.context.close();
  });

  test('after the documents change, the app asks again and records a second entry', async ({ browser }) => {
    const a = await signUp(browser, 'Bela');
    await adminSet(`users/${a.uid}/consent`, { terms: '2026-12-12', adult: true, acceptedAt: Date.now() });
    await a.page.goto('/');
    await expect(a.page.getByRole('heading', { name: 'Before you continue' })).toBeVisible();
    const cont = a.page.getByRole('button', { name: 'Continue' });
    await expect(cont).toBeDisabled();
    await a.page.locator('#consent-adult').check();
    await expect(cont).toBeDisabled(); // one box is not enough
    await a.page.locator('#consent-all').check();
    await cont.click();
    await expect(a.page.getByRole('heading', { name: 'Before you continue' })).toBeHidden();
    expect((await adminGet<Consent>(`users/${a.uid}/consent`))!.terms).toBe(LEGAL.termsVersion);
    expect(Object.keys((await adminGet(`users/${a.uid}/consentLog`)) || {})).toHaveLength(2);
    await a.context.close();
  });

  test('accepting while offline is kept on the phone and saved when the connection returns', async ({ browser }) => {
    const a = await signUp(browser, 'Lata');
    await adminSet(`users/${a.uid}/consent`, { terms: '2026-12-12', adult: true, acceptedAt: Date.now() });
    await a.page.goto('/');
    await expect(a.page.getByRole('heading', { name: 'Before you continue' })).toBeVisible();
    await a.context.setOffline(true);
    await a.page.locator('#consent-all').check();
    await a.page.getByRole('button', { name: 'Continue' }).click();
    // The app opens straight away, even offline...
    await expect(a.page.getByRole('heading', { name: 'Before you continue' })).toBeHidden();
    expect(await a.page.evaluate((uid) => !!localStorage.getItem(`consentPending:${uid}`), a.uid)).toBe(true);
    // ...but the database only has it once the phone is back online.
    expect((await adminGet<Consent>(`users/${a.uid}/consent`))!.terms).toBe('2026-12-12');
    await a.context.setOffline(false);
    await expect.poll(async () => (await adminGet<Consent>(`users/${a.uid}/consent`))?.terms, { timeout: 30_000 }).toBe(LEGAL.termsVersion);
    expect(Object.keys((await adminGet(`users/${a.uid}/consentLog`)) || {})).toHaveLength(2);
    await expect.poll(() => a.page.evaluate((uid) => localStorage.getItem(`consentPending:${uid}`), a.uid)).toBeNull();
    await a.context.close();
  });

  test('the legal pages open without signing in', async ({ page }) => {
    for (const [path, title] of [['/legal', 'Legal'], ['/legal/terms', 'Terms of Service'], ['/legal/privacy', 'Privacy Policy'], ['/legal/security', 'Security & Data Protection'], ['/terms', 'Terms of Service'], ['/privacy', 'Privacy Policy']]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: title, exact: true }).first()).toBeVisible();
    }
    await expect(page.getByText(/Grievance Officer/).first()).toBeVisible();
  });

  // The test above loads each page and checks it straight away, before Firebase has said whether
  // anyone is signed in, so it can't see the sign-in redirect that follows. It passed while every
  // /legal page was sending signed-out visitors to the sign-in screen.
  test('the legal pages stay open for a signed-out visitor after the sign-in check runs', async ({ page }) => {
    // Every page the tab shows, in-app navigations included, so a redirect can't slip between checks.
    const paths: string[] = [];
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) paths.push(new URL(frame.url()).pathname); });

    // A private page still sends a signed-out visitor to sign in. Reaching /login also proves the
    // sign-in check has run, so from here on it judges each page the moment it opens.
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    paths.length = 0;
    await page.getByRole('link', { name: 'Terms & privacy', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Legal', exact: true })).toBeVisible();
    for (const title of ['Terms of Service', 'Privacy Policy', 'Security & Data Protection']) {
      await page.getByRole('link', { name: new RegExp(`^${title}`) }).click();
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Back' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Legal', exact: true })).toBeVisible();
    }
    expect(paths).not.toContain('/login');
    expect(paths).toEqual(expect.arrayContaining(['/legal', '/legal/terms', '/legal/privacy', '/legal/security']));
  });

  test('each document opens from its own checkbox, over the sign-up form, without ticking it', async ({ page }) => {
    await page.goto('/signup');
    const consent = page.getByRole('group', { name: 'Your consent' });
    for (const [box, title] of [['#agree-terms', 'Terms of Service'], ['#agree-privacy', 'Privacy Policy'], ['#agree-privacy', 'Security & Data Protection']] as const) {
      // The link sits inside the checkbox's own sentence.
      const row = page.locator(`label[for="${box.slice(1)}"]`);
      await row.getByRole('button', { name: title, exact: true }).click();
      const reader = page.getByRole('dialog', { name: title });
      await expect(reader.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
      await expect(page).toHaveURL(/\/signup(\?|$)/);
      await reader.getByRole('button', { name: 'Done' }).click();
      await expect(reader).toBeHidden();
      await expect(page.locator(box)).not.toBeChecked();
    }
    await expect(consent).toBeVisible();
    // The footer link opens the same reader rather than leaving the form.
    await page.getByRole('button', { name: 'Legal documents', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Terms of Service' })).toBeVisible();
  });

  test('reading a document from sign-up keeps everything typed, password included, and never stores the password', async ({ page }) => {
    await page.goto('/signup');
    await page.locator('#name').fill('Meera');
    await page.locator('#email').fill('meera@example.test');
    await page.locator('#phone').fill('98765 43210');
    await page.locator('#password').fill(PASSWORD);
    await page.locator('#agree-adult').check();
    await page.locator('#agree-terms').check();

    // Closed with Done.
    await page.locator('label[for="agree-terms"]').getByRole('button', { name: 'Terms of Service', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Terms of Service' })).toBeVisible();
    const stored = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }]));
    expect(stored).not.toContain(PASSWORD);
    await page.getByRole('button', { name: 'Done' }).click();
    // Closed with the back button (Android's back key goes through history.back()).
    await page.locator('label[for="agree-privacy"]').getByRole('button', { name: 'Privacy Policy', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Privacy Policy' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();

    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.locator('#name')).toHaveValue('Meera');
    await expect(page.locator('#email')).toHaveValue('meera@example.test');
    await expect(page.locator('#phone')).toHaveValue('98765 43210');
    await expect(page.locator('#password')).toHaveValue(PASSWORD);
    await expect(page.locator('#agree-adult')).toBeChecked();
    await expect(page.locator('#agree-terms')).toBeChecked();
    await expect(page.locator('#agree-privacy')).not.toBeChecked();
  });
});

test.describe('app lock', () => {
  test('asks for the Safety PIN when Raksha is opened; wrong PINs are refused', async ({ browser }) => {
    const a = await signUp(browser, 'Chitra');
    await setPins(a.page, '1234');
    await a.page.reload();
    await expect(lockHeading(a.page)).toBeVisible();
    await a.page.locator('#lock-pin').fill('0000');
    await a.page.getByRole('button', { name: 'Unlock' }).click();
    await expect(a.page.getByText(/Wrong PIN/)).toBeVisible();
    await expect(lockHeading(a.page)).toBeVisible();
    // SOS and 112 are reachable while locked.
    await expect(a.page.getByRole('link', { name: 'Call 112' })).toBeVisible();
    await unlock(a.page, '1234');

    // The lock can be switched off.
    await a.page.goto('/settings/pin');
    await unlock(a.page, '1234');
    await a.page.locator('#app-lock').uncheck();
    await a.page.goto('/');
    await homeLoaded(a.page);
    await expect(lockHeading(a.page)).toBeHidden();
    await a.context.close();
  });

  test('the duress PIN unlocks but quietly raises an SOS', async ({ browser }) => {
    const a = await signUp(browser, 'Deepa');
    const b = await signUp(browser, 'Esha');
    await link(a, b, 'Esha');
    await setPins(a.page, '1234', '9999');
    await a.page.goto('/');
    await expect(lockHeading(a.page)).toBeVisible();
    await a.page.locator('#lock-pin').fill('9999');
    await a.page.getByRole('button', { name: 'Unlock' }).click();
    await expect(lockHeading(a.page)).toBeHidden();
    await expect.poll(async () => (await inbox(b)).some(m => /DURESS PIN to unlock Raksha/.test(m.text))).toBe(true);
    await expect.poll(async () => (await alerts(b)).some(x => x.status === 'active')).toBe(true);
    await a.context.close();
    await b.context.close();
  });

  test('forgot PIN: the account password removes the PINs', async ({ browser }) => {
    const a = await signUp(browser, 'Farah');
    await setPins(a.page, '1234');
    await a.page.goto('/');
    await a.page.getByRole('button', { name: 'Forgot PIN?' }).click();
    await a.page.getByLabel('Account password').fill('wrong-password-1');
    await a.page.getByRole('button', { name: 'Remove PINs and unlock' }).click();
    await expect(a.page.getByText(/password is not right/)).toBeVisible();
    await a.page.getByLabel('Account password').fill(PASSWORD);
    await a.page.getByRole('button', { name: 'Remove PINs and unlock' }).click();
    await expect(lockHeading(a.page)).toBeHidden();
    expect(await a.page.evaluate((uid) => localStorage.getItem(`pins:${uid}`), a.uid)).toBeNull();
    await a.page.goto('/');
    await homeLoaded(a.page);
    await expect(lockHeading(a.page)).toBeHidden();
    await a.context.close();
  });
});

test.describe('offline SOS by text message', () => {
  test('accepted contacts\u2019 numbers are kept on the phone, and removed on sign-out', async ({ browser }) => {
    const a = await signUp(browser, 'Mira');
    const b = await signUp(browser, 'Nila');
    await link(a, b, 'Nila');
    await adminSet(`users/${a.uid}/contacts/${b.uid}/phone`, '+91 98765 43210');
    await a.page.goto('/');
    await expect.poll(() => a.page.evaluate((uid) => localStorage.getItem(`smsContacts:${uid}`), a.uid))
      .toBe(JSON.stringify([{ name: 'Nila', phone: '+91 98765 43210' }]));
    await a.page.goto('/profile');
    a.page.once('dialog', d => d.accept());
    await a.page.getByRole('button', { name: 'Log out' }).click();
    await a.page.waitForURL(/\/login/);
    expect(await a.page.evaluate((uid) => localStorage.getItem(`smsContacts:${uid}`), a.uid)).toBeNull();
    await a.context.close();
    await b.context.close();
  });
});

test.describe('appearance', () => {
  test('the theme choice is kept after reopening', async ({ browser }) => {
    const a = await signUp(browser, 'Gita');
    await a.page.goto('/profile');
    await a.page.getByRole('radio', { name: 'Dark' }).click();
    await expect(a.page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await a.page.reload();
    await expect(a.page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(a.page.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
    await a.page.getByRole('radio', { name: 'Light' }).click();
    await a.page.reload();
    await expect(a.page.locator('html')).toHaveAttribute('data-theme', 'light');
    await a.context.close();
  });
});

test.describe('changing email and mobile number', () => {
  test('a new email only takes effect after the link sent to it is opened', async ({ browser }) => {
    const a = await signUp(browser, 'Hema');
    const target = `hema.new.${Date.now()}@example.test`;
    await a.page.goto('/profile/edit');
    await a.page.getByRole('button', { name: 'Change email' }).click();
    await a.page.locator('#new-email').fill(target);
    await a.page.locator('#email-pw').fill('wrong-password-1');
    await a.page.getByRole('button', { name: 'Send verification link', exact: true }).click();
    await expect(a.page.getByText('Your password is incorrect.')).toBeVisible();
    await a.page.locator('#email-pw').fill(PASSWORD);
    await a.page.getByRole('button', { name: 'Send verification link', exact: true }).click();
    await expect(a.page.getByText(`We sent a link to ${target}`)).toBeVisible();
    // Not changed yet: the old email still signs in.
    await closeRaw(await rawClient(a.email));
    let link = '';
    await expect.poll(async () => {
      const { oobCodes = [] } = await (await fetch(`${EMU}/oobCodes`)).json();
      link = oobCodes.filter((c: { requestType: string; newEmail?: string }) => c.requestType === 'VERIFY_AND_CHANGE_EMAIL' && c.newEmail === target).pop()?.oobLink ?? '';
      return link;
    }).not.toBe('');
    await fetch(link);
    // Changed: the new email signs in, the old one no longer does.
    await closeRaw(await rawClient(target));
    await expect(rawClient(a.email)).rejects.toThrow();
    await a.context.close();
  });

  test('a new mobile number must be confirmed by SMS; one used by another account is refused', async ({ browser }) => {
    const a = await signUp(browser, 'Isha');
    const other = await signUp(browser, 'Jaya');
    const sendTo = async (num: string) => {
      await a.page.goto('/profile/edit');
      await a.page.getByRole('button', { name: 'Change mobile number' }).click();
      await a.page.locator('#new-phone').fill(num);
      await a.page.locator('#phone-pw').fill(PASSWORD);
      await a.page.getByRole('button', { name: 'Send code by SMS' }).click();
      await expect(a.page.locator('#phone-code')).toBeVisible();
      let code = '';
      await expect.poll(async () => {
        const { verificationCodes = [] } = await (await fetch(`${EMU}/verificationCodes`)).json();
        code = verificationCodes.filter((c: { phoneNumber: string }) => c.phoneNumber === `+91${num}`).pop()?.code ?? '';
        return code;
      }).not.toBe('');
      return code;
    };

    // Wrong code: nothing changes.
    const fresh = mobile();
    await sendTo(fresh);
    await a.page.locator('#phone-code').fill('000000');
    await a.page.getByRole('button', { name: 'Verify and change' }).click();
    await expect(a.page.locator('[role="status"]').filter({ hasText: /code|wrong|invalid/i })).toBeVisible();

    // Someone else's number is refused.
    const taken = await sendTo(other.phone);
    await a.page.locator('#phone-code').fill(taken);
    await a.page.getByRole('button', { name: 'Verify and change' }).click();
    await expect(a.page.getByText('This number is already linked to another Raksha account.')).toBeVisible();

    // The right code for a new number works.
    const code = await sendTo(fresh);
    await a.page.locator('#phone-code').fill(code);
    await a.page.getByRole('button', { name: 'Verify and change' }).click();
    await expect(a.page.getByText('Mobile number changed and verified.')).toBeVisible();
    await expect(a.page.getByText(`+91${fresh}`)).toBeVisible();
    await a.context.close();
    await other.context.close();
  });

});
