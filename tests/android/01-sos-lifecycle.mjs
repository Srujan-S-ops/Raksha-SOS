// Scenario 1: SOS -> foreground service -> screen off / app in background -> location keeps flowing -> stop.
import * as h from './harness.mjs';

const asha = await h.createUser('Asha', `+9198${String(Date.now()).slice(-8)}`);
const bina = await h.createUser('Bina', `+9197${String(Date.now()).slice(-8)}`);
await h.linkUsers(asha, bina, 'Bina');
h.geo(12.9716, 77.5946);

h.sh(`am force-stop ${h.PKG}`);
h.sh(`pm clear ${h.PKG}`); // fresh install state
for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS']) h.sh(`pm grant ${h.PKG} android.permission.${p}`);
h.screenOn();
h.launch();
let page = await h.webview();
await h.signInApp(page, asha);

let alertId;
await h.check('A1', 'Holding SOS starts the native foreground service (type location)', async () => {
  await h.holdSOS(page);
  await page.getByTestId('sos-status').last().waitFor({ timeout: 15_000 });
  const st = await h.until('service foreground', () => { const s = h.serviceState(); return s.foreground ? s : null; });
  return st;
});

await h.check('A2', 'Contact receives the alert with a location', async () => {
  const [id, a] = await h.until('alert at Bina with location', async () => (await h.alertsAt(bina.uid)).find(([, x]) => x.location));
  alertId = id;
  return { alertId: id, status: a.status, level: a.level, loc: a.location };
});

await h.check('A3', 'SOS screen reports background sharing (screen-lock note)', async () => {
  await page.getByText(/keeps updating with the screen locked/).last().waitFor({ timeout: 15_000 });
  return 'note shown';
});

await h.check('A4', 'Ongoing notification shown, without location or contact names', async () => {
  const n = h.notifications();
  if (!/SOS active/.test(n)) throw new Error('no SOS notification: ' + n.slice(0, 500));
  if (/Bina|12\.97|77\.59/.test(n)) throw new Error('notification leaks data');
  return (n.match(/android.text=[^\n]*/) || [''])[0].trim();
});

await h.closeWebview();
h.sh('input keyevent KEYCODE_HOME');
h.screenOff();
await h.sleep(3000);

await h.check('A5', 'Screen off + app in background: new positions still reach the contact', async () => {
  const points = [[12.9800, 77.6000], [12.9900, 77.6100], [13.0000, 77.6200]];
  const seen = [];
  for (const [lat, lng] of points) {
    h.geo(lat, lng);
    const got = await h.until(`location ${lat}`, async () => {
      const a = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}/location`);
      return a && Math.abs(a.lat - lat) < 0.0005 ? a : null;
    }, { timeoutMs: 45_000 });
    seen.push(`${got.lat.toFixed(4)},${got.lng.toFixed(4)}@${got.at}`);
    await h.sleep(6000); // respect the 5 s minimum interval
  }
  return seen.join(' | ');
});

await h.check('A6', 'Standing still with the screen off: a heartbeat write arrives within ~70 s', async () => {
  const before = (await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}/location`)).at;
  const after = await h.until('heartbeat', async () => {
    h.geo(13.0000, 77.6200); // same place; emulator needs a fix to keep providing updates
    const l = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}/location`);
    return l.at > before ? l.at : null;
  }, { timeoutMs: 90_000, everyMs: 5000 });
  return `at advanced by ${Math.round((after - before) / 1000)} s`;
});

h.screenOn();
h.launch();
page = await h.webview();

await h.check('A7', 'Stopping in the app: contact sees "stopped", location removed, service and notification gone', async () => {
  await page.getByTestId('sos-status').last().waitFor({ timeout: 15_000 });
  await h.stopSOSInApp(page);
  const a = await h.until('stopped at Bina', async () => {
    const x = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
    return x && x.status === 'stopped' ? x : null;
  });
  if (a.location) throw new Error('location still present');
  await h.until('service stopped', () => !h.serviceState().running, { timeoutMs: 20_000 });
  if (/SOS active/.test(h.notifications())) throw new Error('notification still shown');
  const ptr = await h.dbGet(`users/${asha.uid}/activeSos`);
  if (ptr) throw new Error('activeSos pointer left behind');
  return 'stopped, no location, service gone';
});

await h.check('A8', 'After stop, a new position is NOT written to the contact', async () => {
  h.geo(13.05, 77.65);
  await h.sleep(15_000);
  const x = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
  if (x.location) throw new Error('location written after stop');
  return 'no location after stop';
});

await h.closeWebview();
console.log(JSON.stringify({ scenario: 1, asha: asha.uid, bina: bina.uid, results: h.results }));
await h.closeDevice();
