// Drives the real Raksha Android app (debug build wired to the local emulators) through
// a two-person scenario. Setup, see docs/TESTING.md:
//   emulators running, adb reverse 9099/9000/9199, app open.
// Usage: node tests/android/device-check.mjs <screenshot-dir>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { _android as android } from 'playwright';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, updateProfile } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, get, ref, remove, set, serverTimestamp } from 'firebase/database';

const out = process.argv[2] || '.';
const adb = join(process.env.LOCALAPPDATA, 'Android/Sdk/platform-tools/adb.exe');
const shot = (name) => writeFileSync(join(out, `${name}.png`), execFileSync(adb, ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
const key = (code) => execFileSync(adb, ['shell', 'input', 'keyevent', String(code)]);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

// --- Bina: a second person, driven directly against the emulators ---
const app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-raksha', databaseURL: 'https://demo-raksha-default-rtdb.firebaseio.com' }, 'bina');
const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const db = getDatabase(app); connectDatabaseEmulator(db, '127.0.0.1', 9000);
const stamp = Date.now();
const { user: bina } = await createUserWithEmailAndPassword(auth, `bina.${stamp}@example.test`, 'Test-pass-2026!');
await updateProfile(bina, { displayName: 'Bina' });
await set(ref(db, `users/${bina.uid}/profile`), { name: 'Bina' });

// --- Asha: the person holding the phone (fresh install state) ---
execFileSync(adb, ['shell', 'pm', 'clear', 'com.raksha.sos']);
for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'CAMERA', 'RECORD_AUDIO', 'POST_NOTIFICATIONS'])
  execFileSync(adb, ['shell', 'pm', 'grant', 'com.raksha.sos', `android.permission.${p}`]);
execFileSync(adb, ['shell', 'am', 'start', '-n', 'com.raksha.sos/.MainActivity']);
await sleep(5000);
shot('03-first-open');
const [device] = await android.devices();
const webview = await device.webView({ pkg: 'com.raksha.sos' });
const page = await webview.page();
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto('https://localhost/signup');
await page.locator('#name').fill('Asha');
await page.locator('#email').fill(`asha.${stamp}@example.test`);
await page.locator('#password').fill('Test-pass-2026!');
await page.locator('#agree').check();
await sleep(400); shot('04-signup');
await page.locator('button[type="submit"]').click();
await page.waitForURL(u => !u.pathname.startsWith('/signup'), { timeout: 30000 });
await page.getByText('Asha', { exact: true }).first().waitFor({ timeout: 10000 }).catch(() => {});
await sleep(800); shot('05-home');
check('sign up on the device', true);
check('home greets the new user by name', await page.getByText('Asha', { exact: true }).first().isVisible());

await page.goto('https://localhost/contacts');
const code = page.locator('code').first();
await code.filter({ hasNotText: /Loading/ }).waitFor();
const asha = (await code.textContent()).trim();

// Asha asks Bina; Bina accepts (as the app would).
await page.locator('#friendId').fill(bina.uid);
await page.locator('#nickname').fill('Bina');
await page.getByRole('button', { name: 'Send request' }).click();
for (let i = 0; i < 30 && !(await get(ref(db, `contactRequests/${bina.uid}/${asha}`))).exists(); i++) await sleep(300);
const request = (await get(ref(db, `contactRequests/${bina.uid}/${asha}`))).val();
check('request shows the sender\'s real name', request?.fromName === 'Asha', `fromName=${request?.fromName}`);
await set(ref(db, `links/${bina.uid}/${asha}`), { name: request?.fromName || 'Asha', acceptedAt: serverTimestamp() });
await remove(ref(db, `contactRequests/${bina.uid}/${asha}`));
await page.getByText('Accepted, will receive alerts').waitFor({ timeout: 15000 });
check('contact request accepted', true);

// The phone registers for push notifications and saves its token (read as admin: only Asha can read it).
let tokens = null;
for (let i = 0; i < 40 && !tokens; i++) {
  const r = await fetch(`http://127.0.0.1:9000/users/${asha}/pushTokens.json?ns=demo-raksha-default-rtdb`, { headers: { Authorization: 'Bearer owner' } });
  tokens = await r.json();
  if (!tokens) await sleep(500);
}
const tok = tokens && Object.values(tokens)[0];
check('phone saves its push token', !!tok && tok.platform === 'android' && tok.token.length > 100, tok ? `${tok.token.length}-char token` : 'none');

// Bina asks Asha; Asha accepts on the phone.
await set(ref(db, `contactRequests/${asha}/${bina.uid}`), { fromName: 'Bina', timestamp: serverTimestamp() });
await page.getByRole('button', { name: 'Accept' }).waitFor();
await sleep(500); shot('06-request');
await page.getByRole('button', { name: 'Accept' }).click();
await page.getByText('People I watch over (1)').waitFor();
await sleep(500); shot('07-contacts');
check('accept a request on the device', true);

// Asha holds SOS; Bina should receive it with live location.
await page.goto('https://localhost/');
const sos = page.getByRole('button', { name: /trusted contact/ });
await sos.waitFor();
const box = await sos.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down(); await sleep(2600); await page.mouse.up();
await sleep(2500); shot('08-sos-active');
let alert = null;
for (let i = 0; i < 30 && !alert; i++) {
  const snap = await get(ref(db, `users/${bina.uid}/incomingAlerts`));
  alert = snap.exists() ? Object.values(snap.val())[0] : null;
  if (!alert) await sleep(500);
}
check('SOS reaches the contact', !!alert && alert.status === 'active', alert ? `level=${alert.level}` : '');
for (let i = 0; i < 30 && alert && !alert.location; i++) {
  await sleep(500);
  alert = Object.values((await get(ref(db, `users/${bina.uid}/incomingAlerts`))).val())[0];
}
check('SOS carries live location', !!alert?.location && typeof alert.location.lat === 'number', alert?.location ? `${alert.location.lat.toFixed(3)},${alert.location.lng.toFixed(3)}` : 'none');

// Back on the home screen sends the app to the background (not closed), and the SOS keeps going.
key(4); await sleep(4000);
const alive = execFileSync(adb, ['shell', 'pidof', 'com.raksha.sos']).toString().trim();
const still = Object.values((await get(ref(db, `users/${bina.uid}/incomingAlerts`))).val())[0];
check('back button keeps the app running', !!alive, `pid ${alive}`);
check('SOS stays active in the background', still?.status === 'active');
execFileSync(adb, ['shell', 'am', 'start', '-n', 'com.raksha.sos/.MainActivity']); await sleep(1500);

// Stop the SOS.
await page.goto('https://localhost/');
await page.getByRole('button', { name: /I.m safe now/ }).last().click();
await sleep(800); shot('09-confirm-safe');

// Bina sends an alert to Asha, and pretends to be "Mom": the phone must show "Bina".
await set(ref(db, `users/${asha}/incomingAlerts/alert_${stamp}`), {
  alertId: `alert_${stamp}`, fromUser: bina.uid, senderName: 'Mom', timestamp: serverTimestamp(), status: 'active', level: 'red',
  location: { lat: 12.97, lng: 77.59 },
});
await page.getByText('Bina needs help').waitFor({ timeout: 15000 }).catch(() => {});
await sleep(800); shot('10-incoming');
check('incoming SOS shows full screen', await page.getByText('Bina needs help').isVisible());
check('sender cannot fake their name', !(await page.getByText('Mom needs help').isVisible()));

const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} device checks passed`);
await device.close().catch(() => {});
process.exit(failed ? 1 : 0);
