// Scenario 2: combined failure and recovery on the Android emulator (not a physical device).
import * as h from './harness.mjs';

process.on('unhandledRejection', e => console.log('UNHANDLED', e?.message));
const only = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const want = (id) => !only || only.has(id);

h.geo(12.9716, 77.5946);

// ---- B1: locked + offline, then reconnect: only the newest position is sent ----
if (want('B1')) {
  const { bina, page } = await h.freshPair('B1');
  const alertId = await h.startSosAndWait(page, bina);
  h.sh('input keyevent KEYCODE_HOME'); h.screenOff();
  await h.check('B1', 'Screen locked + offline: on reconnect the newest position arrives', async () => {
    h.network(false);
    await h.sleep(3000);
    h.geo(12.9810, 77.6010); await h.sleep(7000);
    h.geo(12.9820, 77.6020); await h.sleep(7000);
    h.geo(12.9830, 77.6030); await h.sleep(7000);
    const during = await h.locAt(bina, alertId);
    if (during && Math.abs(during.lat - 12.983) < 0.0005) throw new Error('write landed while offline?');
    h.network(true);
    const l = await h.waitLoc(bina, alertId, 12.983, 120_000);
    return `after reconnect lat=${l.lat} (offline points 12.981/12.982 skipped as stale)`;
  });

  // ---- B2: Doze (forced idle) + battery saver ----
  await h.check('B2', 'Doze forced idle + battery saver: location still reaches the contact', async () => {
    h.sh('dumpsys battery unplug');
    h.sh('settings put global low_power 1');
    h.sh('dumpsys deviceidle force-idle');
    const idle = h.sh('dumpsys deviceidle get deep');
    await h.sleep(3000);
    h.geo(12.9900, 77.6100);
    const l = await h.waitLoc(bina, alertId, 12.99, 90_000);
    const fg = h.serviceState().foreground;
    h.sh('dumpsys deviceidle unforce'); h.sh('settings put global low_power 0'); h.sh('dumpsys battery reset');
    return `deviceidle=${idle}, low_power=1, write at ${l.at}, service foreground=${fg}`;
  });

  // ---- B3: contact removes the user: native stops writing to them, no crash ----
  await h.check('B3', 'Contact removes access mid-SOS: their copy stops updating, service keeps running', async () => {
    await h.dbPut(`links/${bina.uid}/${(await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}/fromUser`))}`, null);
    const before = await h.locAt(bina, alertId);
    h.geo(13.0100, 77.6300); await h.sleep(20_000);
    const after = await h.locAt(bina, alertId);
    if (after && Math.abs(after.lat - 13.01) < 0.0005) throw new Error('write after removal');
    const notif = h.notifications();
    return { stillRunning: h.serviceState().running, before: before?.lat, after: after?.lat, notifText: (notif.match(/android.text=[^\n]*/) || [''])[0].trim() };
  });
  h.screenOn();
}

// ---- B4: process killed (kill -9) during SOS: service restarts and resumes ----
if (want('B4')) {
  const { asha, bina, page } = await h.freshPair('B4');
  const alertId = await h.startSosAndWait(page, bina);
  h.sh('input keyevent KEYCODE_HOME');
  await h.check('B4', 'Process killed (kill -9) during SOS: sticky restart resumes sharing', async () => {
    const old = await h.rootKill();
    const restarted = await h.until('process back', () => { const p = h.pid(); return p && p !== old ? p : null; }, { timeoutMs: 120_000 });
    await h.until('service foreground again', () => h.serviceState().foreground, { timeoutMs: 60_000 });
    h.geo(12.9750, 77.5990);
    const l = await h.waitLoc(bina, alertId, 12.975, 90_000);
    const a = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
    return `old pid ${old} -> ${restarted}; status=${a.status}; new write lat=${l.lat}; activeSos=${!!(await h.dbGet(`users/${asha.uid}/activeSos`))}`;
  });
  // The app reopened after the kill adopts the running alert (no duplicate).
  await h.check('B5', 'Reopening after the kill shows the same alert, no duplicate', async () => {
    h.launch();
    const p2 = await h.webview();
    await p2.getByTestId('sos-status').last().waitFor({ timeout: 30_000 });
    const all = await h.alertsAt(bina.uid);
    if (all.length !== 1) throw new Error(`contact has ${all.length} alerts`);
    return `1 alert (${all[0][0]})`;
  });

  // ---- B6: stop while offline with queued updates; reconnect delivers the stop, no location comes back ----
  await h.check('B6', 'Stop while offline with a queued update: after reconnect contact sees stopped, no location', async () => {
    const p2 = await h.webview();
    h.network(false);
    await h.sleep(2000);
    h.geo(12.9770, 77.6010); await h.sleep(7000); // a write is now queued/retrying
    await h.stopSOSInApp(p2);
    await h.until('service gone', () => !h.serviceState().running, { timeoutMs: 30_000 });
    await h.sleep(3000);
    h.network(true);
    const a = await h.until('stopped at contact', async () => {
      const x = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
      return x && x.status === 'stopped' ? x : null;
    }, { timeoutMs: 180_000, everyMs: 3000 });
    await h.sleep(15_000);
    const later = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
    if (later.location) throw new Error('location reappeared after stop');
    return `status=${a.status}, location=${later.location ?? 'none'} 15 s later`;
  });
}

// ---- B7: location permission revoked during SOS ----
if (want('B7')) {
  const { bina, page } = await h.freshPair('B7');
  const alertId = await h.startSosAndWait(page, bina);
  h.sh('input keyevent KEYCODE_HOME');
  await h.check('B7', 'Location permission revoked mid-SOS: sharing stops, no crash loop, alert left for contacts', async () => {
    h.sh(`pm revoke ${h.PKG} android.permission.ACCESS_FINE_LOCATION`);
    h.sh(`pm revoke ${h.PKG} android.permission.ACCESS_COARSE_LOCATION`);
    await h.sleep(20_000);
    const st = h.serviceState();
    const a = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
    const crashes = (h.logcat(2000).match(/FATAL EXCEPTION[\s\S]{0,200}com\.raksha/g) || []).length;
    if (crashes) throw new Error(`${crashes} crash(es) in logcat`);
    return { serviceRunning: st.running, alertStatus: a.status, notifications: (h.notifications().match(/android.title=[^\n]*/g) || []).join(' / ') };
  });
  h.sh(`pm grant ${h.PKG} android.permission.ACCESS_FINE_LOCATION`);
  h.sh(`pm grant ${h.PKG} android.permission.ACCESS_COARSE_LOCATION`);
}

// ---- B8: session revoked (account disabled) mid-SOS ----
if (want('B8')) {
  const { asha, bina, page } = await h.freshPair('B8');
  const alertId = await h.startSosAndWait(page, bina);
  h.sh('input keyevent KEYCODE_HOME');
  await h.check('B8', 'Refresh token revoked (account disabled) mid-SOS: native stops and tells the user', async () => {
    await h.adminAuthUpdate(asha.uid, { disableUser: true });
    // Force a token refresh sooner than the 1 h expiry: kill the process so the restarted service must exchange the token.
    await h.rootKill();
    await h.until('service ended', () => !h.serviceState().running, { timeoutMs: 120_000, everyMs: 3000 });
    const n = h.notifications();
    const signedOut = /signed out|Sign in/i.test(n);
    const left = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
    if (!signedOut) throw new Error('no signed-out notification: ' + (n.match(/android.title=[^\n]*/g) || []).join(' / '));
    return { signedOutNotice: signedOut, alertAtContact: left.status };
  });
  await h.adminAuthUpdate(asha.uid, { disableUser: false });
}

// ---- B9: safe-walk alarm fires with the app closed ----
if (want('B9')) {
  const { asha, bina, page } = await h.freshPair('B9');
  const deadline = Date.now() + 25_000;
  const token = await h.refreshTokenFor(asha.email);
  await page.evaluate(async ([uid, deadline, contact, token]) => {
    return window.Capacitor.Plugins.RakshaEmergency.scheduleWalk({
      uid, deadline, graceMs: 5000, destination: 'Home', senderName: 'AshaB9', contacts: [contact], mode: 'emulator', refreshToken: token,
    });
  }, [asha.uid, deadline, bina.uid, token]);
  h.sh('input keyevent KEYCODE_HOME');
  await h.sleep(2000);
  await h.closeDevice();
  h.sh(`am kill ${h.PKG}`); // what the system does to a closed app in the background
  await h.check('B9', 'Safe-walk alarm with the app closed: walk SOS + message reach the contact once', async () => {
    const id = `alert_${asha.uid}_${deadline}`;
    const prompt = await h.until('check-in prompt notification', () => /Are you safe|check in/i.test(h.notifications()), { timeoutMs: 60_000 }).catch(() => false);
    const a = await h.until('walk alert at contact', () => h.dbGet(`users/${bina.uid}/incomingAlerts/${id}`), { timeoutMs: 120_000, everyMs: 2000 });
    const msg = await h.dbGet(`users/${bina.uid}/messages/msg_walk_${deadline}`);
    const all = await h.alertsAt(bina.uid);
    if (all.length !== 1) throw new Error(`${all.length} alerts`);
    if (!msg) throw new Error('no walk message');
    return { promptShown: !!prompt, alert: { status: a.status, level: a.level }, message: msg.text, firedAfterMs: Date.now() - deadline };
  });
}

// ---- B10: force-stop during SOS: Android stops everything; documented limitation ----
if (want('B10')) {
  const { asha, bina, page } = await h.freshPair('B10');
  const alertId = await h.startSosAndWait(page, bina);
  await h.check('B10', 'Force-stop during SOS: service ends and does not restart (Android rule); alert stays active for contacts', async () => {
    await h.closeDevice();
    h.sh(`am force-stop ${h.PKG}`);
    await h.sleep(30_000);
    const st = h.serviceState();
    const a = await h.dbGet(`users/${bina.uid}/incomingAlerts/${alertId}`);
    if (st.running) throw new Error('service survived force-stop?');
    return { serviceRunning: st.running, contactStatus: a.status, activeSos: !!(await h.dbGet(`users/${asha.uid}/activeSos`)), lastLocationAt: a.location?.at };
  });
}

await h.closeDevice();
console.log(JSON.stringify({ scenario: 2, results: h.results }));
