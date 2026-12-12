// Android emulator test harness for Raksha's native emergency layer.
// Talks to: the Android emulator (adb), the Firebase Auth + Database emulators (REST, "owner" = admin),
// and the app's WebView (Chrome DevTools Protocol via adb forward, driven with Playwright).
// Debug build only: the app is built with NEXT_PUBLIC_FIREBASE_EMULATORS=1 and never touches production.
import { execFileSync } from 'node:child_process';
import { _android } from '@playwright/test';

const SDK = process.env.ANDROID_SDK_ROOT || `${process.env.LOCALAPPDATA}/Android/Sdk`;
const ADB = `${SDK}/platform-tools/adb.exe`;
export const SERIAL = process.env.ANDROID_SERIAL || 'emulator-5554';
export const PKG = 'com.raksha.sos';
const AUTH = 'http://127.0.0.1:9099';
const DB = 'http://127.0.0.1:9000';
const NS = 'ns=demo-raksha-default-rtdb';
export const PASSWORD = 'Test-pass-2026!';
/** Must match LEGAL.termsVersion / privacyVersion in lib/legal.ts, or the re-consent screen covers the app. */
export const TERMS = '2026-12-12-v2';

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export function adb(...args) {
  return execFileSync(ADB, ['-s', SERIAL, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
export const sh = (cmd) => adb('shell', cmd);

// ---------- Firebase emulators (REST) ----------
async function json(r) { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } }

export async function createUser(name, phone) {
  const email = `${name.toLowerCase()}.${Date.now()}@example.test`;
  const r = await json(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, displayName: name, returnSecureToken: true }),
  }));
  if (!r.localId) throw new Error('signUp failed ' + JSON.stringify(r));
  await adminAuthUpdate(r.localId, { emailVerified: true, phoneNumber: phone, displayName: name });
  await dbPut(`users/${r.localId}/profile`, { name });
  await dbPut(`users/${r.localId}/consent`, { terms: TERMS, privacy: TERMS, adult: true, sharing: true, notEmergency: true, platform: 'android', acceptedAt: Date.now() });
  return { uid: r.localId, email, name };
}

export async function adminAuthUpdate(localId, patch) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-raksha/accounts:update`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId, ...patch }),
  });
  if (!r.ok) throw new Error('accounts:update ' + r.status + ' ' + (await r.text()));
}

/** A fresh refresh token for a user (as the app would hold after signing in). */
export async function refreshTokenFor(email) {
  const r = await json(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  }));
  return r.refreshToken;
}

export async function dbPut(path, value) {
  const r = await fetch(`${DB}/${path}.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(value) });
  if (!r.ok) throw new Error(`PUT ${path} ${r.status}`);
}
export async function dbGet(path) {
  return json(await fetch(`${DB}/${path}.json?${NS}`, { headers: { Authorization: 'Bearer owner' } }));
}

/** `from` adds `to` as a contact and `to` accepts (what the app's contact flow writes). */
export async function linkUsers(from, to, nickname) {
  await dbPut(`users/${from.uid}/contacts/${to.uid}`, { name: nickname, addedAt: Date.now() });
  await dbPut(`links/${to.uid}/${from.uid}`, { name: from.name, acceptedAt: Date.now() });
}

export async function alertsAt(uid) {
  return Object.entries((await dbGet(`users/${uid}/incomingAlerts`)) || {});
}

// ---------- Device ----------
export function pid() {
  try { return sh(`pidof ${PKG}`).split(/\s+/)[0] || null; } catch { return null; }
}
export function serviceState() {
  const out = sh(`dumpsys activity services ${PKG}/.emergency.EmergencyService`);
  return {
    running: /ServiceRecord\{/.test(out),
    foreground: /isForeground=true/.test(out),
    type: (out.match(/(?:foregroundServiceType|types)=(\S+)/) || [])[1] || (out.match(/[Ff]oreground[^\n]*?(location|0x0*8)\b/) || [])[1] || null,
  };
}
export function notifications() {
  return sh('dumpsys notification --noredact').split('\n').filter(l => l.includes(PKG) || /android.title=|android.text=/.test(l)).join('\n');
}
export function geo(lat, lng) { adb('emu', 'geo', 'fix', String(lng), String(lat)); }
export function logcat(lines = 200) { return adb('logcat', '-d', '-t', String(lines)); }

export function launch() { sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`); }
export function screenOff() { sh('input keyevent KEYCODE_SLEEP'); }
export function screenOn() { sh('input keyevent KEYCODE_WAKEUP'); sh('wm dismiss-keyguard'); }
/**
 * Offline = the OS reports no network (svc) AND the Firebase emulators are unreachable. The second part
 * matters because the test reaches them through `adb reverse`, which bypasses the device's network.
 */
export function network(on) {
  sh(`svc wifi ${on ? 'enable' : 'disable'}`);
  sh(`svc data ${on ? 'enable' : 'disable'}`);
  // Root on the emulator: reset every connection to the emulator ports, including open keep-alive sockets.
  for (const port of [9000, 9099]) {
    const rule = `OUTPUT -o lo -p tcp --dport ${port} -j REJECT --reject-with tcp-reset`;
    try { sh(`iptables -D ${rule}`); } catch { /* not present */ }
    if (!on) sh(`iptables -I ${rule}`);
  }
  reverse();
}
export function reverse() {
  adb('reverse', 'tcp:9099', 'tcp:9099');
  adb('reverse', 'tcp:9000', 'tcp:9000');
}

// ---------- WebView (Playwright's Android driver, over adb) ----------
let device = null;
export async function webview({ timeoutMs = 30_000 } = {}) {
  if (!device) {
    const devices = await _android.devices();
    device = devices.find(d => d.serial() === SERIAL);
    if (!device) throw new Error('emulator not found by Playwright');
  }
  const wv = await device.webView({ pkg: PKG }, { timeout: timeoutMs });
  const page = await wv.page();
  await page.waitForLoadState('domcontentloaded').catch(() => {});
  return page;
}
export async function closeWebview() { /* the device connection is reused */ }
export async function closeDevice() { if (device) await device.close().catch(() => {}); device = null; }

export async function signInApp(page, user) {
  await page.waitForLoadState('domcontentloaded');
  if (!page.url().includes('/login')) {
    await page.goto(new URL('/login', page.url()).href);
    await page.waitForURL(/\/login/, { timeout: 20_000 });
  }
  await page.locator('#email').fill(user.email);
  await page.locator('#password').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 30_000 });
  await page.getByText(/Protected · 1 contact/).waitFor({ timeout: 30_000 });
}

export async function holdSOS(page) {
  const sos = page.getByRole('button', { name: /trusted contact/ });
  await sos.scrollIntoViewIfNeeded();
  const box = await sos.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await sleep(2800);
  await page.mouse.up();
}

export async function stopSOSInApp(page) {
  await page.getByRole('button', { name: "I'm safe now" }).last().click();
  await page.getByRole('button', { name: "Yes, I'm safe" }).click();
}

/** Polls until fn() is truthy, or throws with the label. */
export async function until(label, fn, { timeoutMs = 30_000, everyMs = 1000 } = {}) {
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < timeoutMs) {
    try { last = await fn(); if (last) return last; } catch (e) { last = e.message; }
    await sleep(everyMs);
  }
  throw new Error(`Timed out: ${label} (last: ${JSON.stringify(last)})`);
}

// ---------- Result log ----------
export const results = [];
export async function check(id, title, fn) {
  const t0 = Date.now();
  try {
    const evidence = await fn();
    results.push({ id, title, status: 'PASS', ms: Date.now() - t0, evidence: evidence ?? '' });
    console.log(`PASS ${id} ${title}${evidence ? ` :: ${typeof evidence === 'string' ? evidence : JSON.stringify(evidence)}` : ''}`);
  } catch (e) {
    results.push({ id, title, status: 'FAIL', ms: Date.now() - t0, evidence: e.message });
    console.log(`FAIL ${id} ${title} :: ${e.message}`);
  }
}

export async function rootKill() {
  await closeDevice(); // the WebView connection dies with the process
  const p = pid();
  if (p) sh(`kill -9 ${p}`);
  return p;
}

/** Fresh pair (Asha -> Bina), app data cleared, Asha signed in on the emulator. */
export async function freshPair(tag) {
  const n = String(Date.now()).slice(-8);
  const asha = await createUser('Asha' + tag, `+9198${n}`);
  const bina = await createUser('Bina' + tag, `+9197${n}`);
  await linkUsers(asha, bina, 'Bina');
  await closeDevice();
  sh(`am force-stop ${PKG}`);
  sh(`pm clear ${PKG}`);
  for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS']) sh(`pm grant ${PKG} android.permission.${p}`);
  network(true);
  screenOn();
  launch();
  const page = await webview();
  await signInApp(page, asha);
  return { asha, bina, page };
}

export async function startSosAndWait(page, bina) {
  await holdSOS(page);
  await page.getByTestId('sos-status').last().waitFor({ timeout: 15_000 });
  await until('service foreground', () => serviceState().foreground);
  const [alertId] = await until('alert at contact', async () => (await alertsAt(bina.uid)).find(([, x]) => x.location));
  return alertId;
}

export const locAt = (bina, alertId) => dbGet(`users/${bina.uid}/incomingAlerts/${alertId}/location`);
export async function waitLoc(bina, alertId, lat, timeoutMs = 60_000) {
  return until(`location ${lat}`, async () => {
    const l = await locAt(bina, alertId);
    return l && Math.abs(l.lat - lat) < 0.0005 ? l : null;
  }, { timeoutMs });
}
