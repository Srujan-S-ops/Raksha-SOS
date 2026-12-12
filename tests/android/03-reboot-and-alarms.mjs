// Scenario 3: exact vs inexact walk alarms, and reboot during an SOS and during a walk (Android emulator).
import * as h from './harness.mjs';

process.on('unhandledRejection', e => console.log('UNHANDLED', e?.message));
h.geo(12.9716, 77.5946);

async function walkCase(id, exact) {
  const { asha, bina } = await h.freshPair(id);
  // Changing this app-op can make Android kill the app: relaunch and reattach afterwards.
  await h.closeDevice();
  h.sh(`appops set ${h.PKG} SCHEDULE_EXACT_ALARM ${exact ? 'allow' : 'default'}`);
  await h.sleep(1500);
  h.launch();
  const page = await h.webview();
  await page.getByText(/Protected · 1 contact/).waitFor({ timeout: 30_000 });
  h.adb('logcat', '-c');
  const deadline = Date.now() + 25_000;
  const token = await h.refreshTokenFor(asha.email);
  const r = await page.evaluate(async ([uid, deadline, contact, token]) => window.Capacitor.Plugins.RakshaEmergency.scheduleWalk({
    uid, deadline, graceMs: 5000, destination: 'Home', senderName: 'Asha', contacts: [contact], mode: 'emulator', refreshToken: token,
  }), [asha.uid, deadline, bina.uid, token]);
  h.sh('input keyevent KEYCODE_HOME');
  await h.closeDevice();
  h.sh(`am kill ${h.PKG}`);
  h.screenOff();
  await h.check(id, `Walk alarm, app closed, screen off, exact alarms ${exact ? 'allowed' : 'not allowed (default)'}`, async () => {
    const aid = `alert_${asha.uid}_${deadline}`;
    await h.until('walk alert', () => h.dbGet(`users/${bina.uid}/incomingAlerts/${aid}`), { timeoutMs: 15 * 60_000, everyMs: 1000 });
    const late = Date.now() - (deadline + 5000);
    const log = h.adb('logcat', '-d', '-s', 'RakshaWalk:I').split('\n').filter(l => /fire/.test(l)).map(l => l.replace(/^.*RakshaWalk:\s*/, '')).join('; ');
    return { pluginSaidExact: r?.exact, secondsAfterGraceEnded: Math.round(late / 1000), device: log };
  });
  h.screenOn();
  return { asha, bina };
}

const only = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const want = (id) => !only || only.has(id);
if (want('C1')) await walkCase('C1', true);
if (want('C2')) await walkCase('C2', false);
if (want('C3')) {
// ---- C3: reboot during an active SOS ----
  const { asha, bina } = await h.freshPair('C3');
  await h.closeDevice();
  h.sh(`appops set ${h.PKG} SCHEDULE_EXACT_ALARM allow`);
  await h.sleep(1500);
  h.launch();
  const page = await h.webview();
  await page.getByText(/Protected · 1 contact/).waitFor({ timeout: 30_000 });
  const alertId = await h.startSosAndWait(page, bina);
  // A walk is also pending, due after the reboot.
  const deadline = Date.now() + 4 * 60_000;
  const token = await h.refreshTokenFor(asha.email);
  await page.evaluate(async ([uid, deadline, contact, token]) => window.Capacitor.Plugins.RakshaEmergency.scheduleWalk({
    uid, deadline, graceMs: 5000, destination: 'Home', senderName: 'Asha', contacts: [contact], mode: 'emulator', refreshToken: token,
  }), [asha.uid, deadline, bina.uid, token]);
  await h.closeDevice();
  const msgsBefore = Object.keys((await h.dbGet(`users/${bina.uid}/messages`)) || {}).length;
  h.adb('reboot');
  h.adb('wait-for-device');
  await h.until('boot completed', () => h.sh('getprop sys.boot_completed') === '1', { timeoutMs: 240_000, everyMs: 3000 });
  try { h.adb('root'); } catch { /* already */ }
  await h.sleep(4000);
  h.adb('wait-for-device');
  h.reverse();
  await h.check('C3', 'Reboot during SOS: user is told sharing is paused, contacts get a "phone restarted" notice', async () => {
    const n = await h.until('resume notification', () => { const x = h.notifications(); return /still active|Open Raksha/i.test(x) ? x : null; }, { timeoutMs: 120_000, everyMs: 3000 });
    const msg = await h.until('notice message at contact', async () => {
      const m = Object.values((await h.dbGet(`users/${bina.uid}/messages`)) || {});
      return m.length > msgsBefore ? m.find(x => /restarted/.test(x.text)) : null;
    }, { timeoutMs: 6 * 60_000, everyMs: 5000 });
    const st = h.serviceState();
    const a = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
    return { serviceRunningAfterBoot: st.running, contactAlertStatus: a.status, notice: msg.text, notification: (n.match(/android.title=[^\n]*/g) || []).filter(t => /Raksha|SOS|active/i.test(t)).join(' / ') };
  });
  await h.check('C4', 'Walk scheduled before the reboot still fires after it (alarm re-armed at boot)', async () => {
    const aid = `alert_${asha.uid}_${deadline}`;
    await h.until('walk alert after reboot', () => h.dbGet(`users/${bina.uid}/incomingAlerts/${aid}`), { timeoutMs: 8 * 60_000, everyMs: 3000 });
    return { secondsAfterGraceEnded: Math.round((Date.now() - deadline - 5000) / 1000) };
  });
  h.screenOn();
  h.launch();
  await h.check('C5', 'Opening the app after reboot resumes live location for the still-active SOS', async () => {
    const page2 = await h.webview({ timeoutMs: 60_000 });
    await page2.getByTestId('sos-status').last().waitFor({ timeout: 30_000 });
    await h.until('service foreground', () => h.serviceState().foreground, { timeoutMs: 30_000 });
    h.geo(12.9600, 77.5800);
    const l = await h.waitLoc(bina, alertId, 12.96, 90_000);
    return `sharing resumed, lat=${l.lat}`;
  });
}

await h.closeDevice();
console.log(JSON.stringify({ scenario: 3, results: h.results }));
