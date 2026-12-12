// Scenario 4: duplicate/concurrent starts, foreground-service type, lock-screen content (Android emulator).
import * as h from './harness.mjs';

process.on('unhandledRejection', e => console.log('UNHANDLED', e?.message));
h.geo(12.9716, 77.5946);
const { asha, bina, page } = await h.freshPair('D');
const alertId = await h.startSosAndWait(page, bina);

await h.check('D1', 'Android reports the service as a foreground service of type location', async () => {
  const out = h.sh(`dumpsys activity services ${h.PKG}/.emergency.EmergencyService`);
  const line = out.split('\n').filter(l => /isForeground|foregroundServiceType|types=|fgServiceType/i.test(l)).map(l => l.trim()).join(' | ');
  if (!/isForeground=true/.test(out)) throw new Error('not foreground: ' + line);
  if (!/location|0x0*8\b/i.test(out)) throw new Error('type not location: ' + line);
  return line;
});

await h.check('D2', 'Starting a second, different SOS while one runs is refused (no duplicate session)', async () => {
  const token = await h.refreshTokenFor(asha.email);
  const r = await page.evaluate(async ([uid, contact, token]) => {
    try {
      return await window.Capacitor.Plugins.RakshaEmergency.startSession({
        uid, alertId: `alert_${uid}_${Date.now()}`, level: 'red', senderName: 'X', hidden: false, contacts: [contact], mode: 'emulator', refreshToken: token,
      });
    } catch (e) { return { error: e.code || e.message }; }
  }, [asha.uid, bina.uid, token]);
  const services = (h.sh(`dumpsys activity services ${h.PKG}`).match(/ServiceRecord\{/g) || []).length;
  const alerts = await h.alertsAt(bina.uid);
  if (alerts.length !== 1) throw new Error(`${alerts.length} alerts at contact`);
  return { pluginResult: r, serviceRecords: services, alertsAtContact: alerts.length };
});

await h.check('D3', 'Starting the same SOS again (same alert ID) just updates it; still one service, one alert', async () => {
  const token = await h.refreshTokenFor(asha.email);
  const r = await page.evaluate(async ([uid, alertId, contact, token]) => window.Capacitor.Plugins.RakshaEmergency.startSession({
    uid, alertId, level: 'red', senderName: 'AshaD', hidden: false, contacts: [contact], mode: 'emulator', refreshToken: token,
  }), [asha.uid, alertId, bina.uid, token]);
  const services = (h.sh(`dumpsys activity services ${h.PKG}`).match(/ServiceRecord\{/g) || []).length;
  return { pluginResult: r, serviceRecords: services, alertsAtContact: (await h.alertsAt(bina.uid)).length };
});

await h.check('D4', 'Five rapid start calls in parallel: one service, one alert', async () => {
  const token = await h.refreshTokenFor(asha.email);
  const r = await page.evaluate(async ([uid, alertId, contact, token]) => Promise.all(Array.from({ length: 5 }, () =>
    window.Capacitor.Plugins.RakshaEmergency.startSession({
      uid, alertId, level: 'red', senderName: 'AshaD', hidden: false, contacts: [contact], mode: 'emulator', refreshToken: token,
    }).then(x => x.state || 'ok', e => e.code || e.message))), [asha.uid, alertId, bina.uid, token]);
  await h.sleep(3000);
  const services = (h.sh(`dumpsys activity services ${h.PKG}`).match(/ServiceRecord\{/g) || []).length;
  return { results: r, serviceRecords: services, alertsAtContact: (await h.alertsAt(bina.uid)).length };
});

await h.check('D5', 'Lock screen: notification has a public version with no names or location', async () => {
  h.screenOff(); await h.sleep(1500); h.sh('input keyevent KEYCODE_WAKEUP'); await h.sleep(1500);
  const n = h.sh('dumpsys notification --noredact');
  const ours = n.split(/NotificationRecord\(/).filter(b => b.includes(`pkg=${h.PKG}`));
  const vis = ours.map(b => (b.match(/vis=(\w+)/) || [])[1]).join(',');
  const pub = ours.map(b => /publicVersion=|mPublicVersion|publicNotification/i.test(b)).join(',');
  const leaks = ours.some(b => /Bina|12\.97|77\.59|did not check in/.test(b));
  if (leaks) throw new Error('names or location in notification');
  h.screenOn();
  return { notifications: ours.length, visibility: vis, hasPublicVersion: pub };
});

await h.check('D6', 'App-private storage: no refresh token in plain text', async () => {
  const files = h.sh(`ls /data/data/${h.PKG}/shared_prefs/`).split(/\s+/).filter(Boolean);
  const token = await h.refreshTokenFor(asha.email); // a new one; check the stored one is not plain either
  const all = files.map(f => h.sh(`cat /data/data/${h.PKG}/shared_prefs/${f}`)).join('\n');
  const plainToken = /"rt"\s*>\s*AM|refreshToken/i.test(all) || all.includes(token.slice(0, 20));
  if (plainToken) throw new Error('refresh token stored in plain text');
  const secure = h.sh(`cat /data/data/${h.PKG}/shared_prefs/raksha_emergency_secure.xml`);
  return { prefsFiles: files, secureFileHasCiphertext: /name="rt"/.test(secure) };
});

await h.stopSOSInApp(page);
await h.check('D7', 'After stop: encrypted token removed when nothing needs it', async () => {
  await h.until('service gone', () => !h.serviceState().running, { timeoutMs: 30_000 });
  await h.sleep(5000);
  const secure = h.sh(`cat /data/data/${h.PKG}/shared_prefs/raksha_emergency_secure.xml 2>/dev/null || echo none`);
  if (/name="rt"/.test(secure)) throw new Error('token still stored after stop');
  return 'token cleared';
});

await h.closeDevice();
console.log(JSON.stringify({ scenario: 4, results: h.results }));
