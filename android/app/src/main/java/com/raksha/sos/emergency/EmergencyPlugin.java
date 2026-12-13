package com.raksha.sos.emergency;

import android.Manifest;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

import java.util.ArrayList;
import java.util.List;

/**
 * Bridge between the web app and the native emergency layer. Only Raksha's own bundled pages can call
 * it (the web view loads nothing else). Every input is validated, and the stored Firebase session can
 * only be sent to the fixed endpoints in Endpoints.
 */
@CapacitorPlugin(name = "RakshaEmergency")
public class EmergencyPlugin extends Plugin implements EmergencyService.Listener {

    @Override
    public void load() {
        EmergencyService.listener = this;
        Context c = getContext();
        if (EmergencyStore.pendingStop(c) != null) EmergencyWorker.enqueueStop(c);
    }

    @Override
    protected void handleOnDestroy() {
        if (EmergencyService.listener == this) EmergencyService.listener = null;
    }

    private boolean debuggable() {
        return EmergencyService.debuggable(getContext());
    }

    private static List<String> contacts(PluginCall call) {
        List<String> out = new ArrayList<>();
        JSArray a = call.getArray("contacts", new JSArray());
        for (int i = 0; i < a.length() && i < 200; i++) out.add(a.optString(i));
        return out;
    }

    private static LocationThrottle.Fix fix(PluginCall call) {
        Double lat = call.getDouble("lat"), lng = call.getDouble("lng");
        if (lat == null || lng == null || !Validation.isCoordinate(lat, lng)) return null;
        Double acc = call.getDouble("accuracy");
        return new LocationThrottle.Fix(lat, lng, acc == null ? Double.NaN : acc, System.currentTimeMillis());
    }

    /** Starts live location for an alert the app has just created. */
    @PluginMethod
    public void startSession(PluginCall call) {
        Context c = getContext();
        String uid = call.getString("uid");
        String alertId = call.getString("alertId");
        String level = call.getString("level");
        String mode = call.getString("mode");
        String token = call.getString("refreshToken");
        if (!Validation.isUid(uid) || !Validation.isAlertId(alertId, uid) || !Validation.isLevel(level)
                || Endpoints.forMode(mode, debuggable()) == null || !Validation.isRefreshToken(token)) {
            call.reject("Invalid session", "INVALID");
            return;
        }
        long now = System.currentTimeMillis();
        Session existing = EmergencyStore.session(c);
        if (existing != null && !existing.expired(now)) {
            if (existing.alertId.equals(alertId)) {
                existing.contacts.clear();
                existing.contacts.addAll(Validation.cleanContacts(contacts(call), uid));
                EmergencyStore.saveSession(c, existing);
                TokenVault.save(c, uid, token);
                startService(EmergencyService.running ? EmergencyService.ACTION_UPDATE : EmergencyService.ACTION_START, alertId, !EmergencyService.running);
                call.resolve(new JSObject().put("started", true).put("alreadyRunning", true));
                return;
            }
            if (existing.uid.equals(uid)) {
                // One emergency session at a time: the app should join the running one, not start another.
                call.resolve(new JSObject().put("started", false).put("reason", "another_session").put("alertId", existing.alertId));
                return;
            }
            // A different account signed in on this phone: the old session can't continue.
            startService(EmergencyService.ACTION_HALT, null, false);
            EmergencyStore.clearSession(c);
        }
        if (!EmergencyService.hasLocationPermission(c)) {
            call.resolve(new JSObject().put("started", false).put("reason", "no_location_permission"));
            return;
        }
        Session s = new Session();
        s.uid = uid;
        s.alertId = alertId;
        s.level = level;
        s.senderName = Validation.cleanName(call.getString("senderName"));
        s.mode = mode;
        s.hidden = Boolean.TRUE.equals(call.getBoolean("hidden", false));
        s.startedAt = now;
        s.contacts.addAll(Validation.cleanContacts(contacts(call), uid));
        s.lastFix = fix(call);
        if (!TokenVault.save(c, uid, token)) {
            call.resolve(new JSObject().put("started", false).put("reason", "keystore_unavailable"));
            return;
        }
        EmergencyStore.saveSession(c, s);
        if (!startService(EmergencyService.ACTION_START, alertId, true)) {
            EmergencyStore.clearSession(c);
            EmergencyStore.releaseTokenIfUnused(c);
            call.resolve(new JSObject().put("started", false).put("reason", "foreground_denied"));
            return;
        }
        call.resolve(new JSObject().put("started", true));
    }

    /** Contacts changed during the alert (one accepted, removed or blocked). */
    @PluginMethod
    public void updateContacts(PluginCall call) {
        Context c = getContext();
        Session s = EmergencyStore.session(c);
        String alertId = call.getString("alertId");
        if (s == null || !s.alertId.equals(alertId)) {
            call.resolve(new JSObject().put("updated", false));
            return;
        }
        s.contacts.clear();
        s.contacts.addAll(Validation.cleanContacts(contacts(call), s.uid));
        EmergencyStore.saveSession(c, s);
        if (EmergencyService.running) startService(EmergencyService.ACTION_UPDATE, alertId, false);
        call.resolve(new JSObject().put("updated", true));
    }

    /** The user ended the alert: native tells contacts it stopped, removes the location, and stops. */
    @PluginMethod
    public void stopSession(PluginCall call) {
        String alertId = call.getString("alertId");
        Context c = getContext();
        Session s = EmergencyStore.session(c);
        if (s == null || (alertId != null && !alertId.equals(s.alertId))) {
            call.resolve(new JSObject().put("stopped", false));
            return;
        }
        if (!startService(EmergencyService.ACTION_STOP, s.alertId, false)) {
            // Couldn't reach the service (app in the background): hand the stop to WorkManager.
            EmergencyStore.clearSession(c);
            EmergencyStore.savePendingStop(c, s);
            EmergencyWorker.enqueueStop(c);
        }
        call.resolve(new JSObject().put("stopped", true));
    }

    /** Stop sharing without ending the alert (sign-out). Forgets the stored Firebase session. */
    @PluginMethod
    public void haltSession(PluginCall call) {
        Context c = getContext();
        startService(EmergencyService.ACTION_HALT, null, false);
        EmergencyStore.clearSession(c);
        EmergencyStore.clearWalk(c);
        SafeWalkScheduler.cancel(c);
        EmergencyStore.releaseTokenIfUnused(c);
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        Context c = getContext();
        JSObject out = new JSObject();
        try {
            Session s = EmergencyStore.session(c);
            Walk w = EmergencyStore.walk(c);
            out.put("running", EmergencyService.running);
            out.put("session", s == null ? null : JSObject.fromJSONObject(s.toJson()));
            out.put("walk", w == null ? null : JSObject.fromJSONObject(w.toJson()));
            out.put("pendingStop", EmergencyStore.pendingStop(c) != null);
        } catch (JSONException e) {
            call.reject("State unavailable");
            return;
        }
        call.resolve(out);
    }

    /** Arms native alarms for a safe walk (they ring even with the app closed). */
    @PluginMethod
    public void scheduleWalk(PluginCall call) {
        Context c = getContext();
        String uid = call.getString("uid");
        String mode = call.getString("mode");
        String token = call.getString("refreshToken");
        Long deadline = Validation.wholeNumber(call.getData().opt("deadline"));
        Object rawGrace = call.getData().opt("graceMs");
        Long grace = rawGrace == null ? Long.valueOf(30_000L) : Validation.wholeNumber(rawGrace);
        long now = System.currentTimeMillis();
        if (!Validation.isUid(uid) || deadline == null || !Validation.isWalkDeadline(deadline, now)
                || grace == null || grace < 0 || grace > Validation.MAX_GRACE_MS
                || Endpoints.forMode(mode, debuggable()) == null || !Validation.isRefreshToken(token)) {
            call.reject("Invalid walk", "INVALID");
            return;
        }
        Walk w = new Walk();
        w.uid = uid;
        w.deadline = deadline;
        w.graceMs = grace;
        w.destination = Validation.cleanDestination(call.getString("destination"));
        w.senderName = Validation.cleanName(call.getString("senderName"));
        w.mode = mode;
        w.contacts.addAll(Validation.cleanContacts(contacts(call), uid));
        w.lastFix = fix(call);
        if (!TokenVault.save(c, uid, token)) {
            call.resolve(new JSObject().put("scheduled", false).put("reason", "keystore_unavailable"));
            return;
        }
        EmergencyStore.saveWalk(c, w);
        SafeWalkScheduler.schedule(c, w);
        call.resolve(new JSObject().put("scheduled", true).put("exact", SafeWalkScheduler.exactAllowed(c)));
    }

    /** Checked in, cancelled, or the app has taken over a fired walk. */
    @PluginMethod
    public void cancelWalk(PluginCall call) {
        Context c = getContext();
        SafeWalkScheduler.cancel(c);
        EmergencyStore.clearWalk(c);
        Notifications.cancel(c, Notifications.ID_WALK_FIRED);
        EmergencyStore.releaseTokenIfUnused(c);
        call.resolve();
    }

    /** What this phone allows, for the "emergency readiness" checklist. */
    @PluginMethod
    public void getCapabilities(PluginCall call) {
        Context c = getContext();
        JSObject out = new JSObject();
        out.put("sdk", Build.VERSION.SDK_INT);
        out.put("fineLocation", ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED);
        out.put("coarseLocation", ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED);
        out.put("camera", ContextCompat.checkSelfPermission(c, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED);
        out.put("microphone", ContextCompat.checkSelfPermission(c, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED);
        out.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        out.put("exactAlarms", SafeWalkScheduler.exactAllowed(c));
        boolean restricted = false;
        if (Build.VERSION.SDK_INT >= 28) {
            ActivityManager am = c.getSystemService(ActivityManager.class);
            restricted = am != null && am.isBackgroundRestricted();
        }
        out.put("backgroundRestricted", restricted);
        PowerManager pm = c.getSystemService(PowerManager.class);
        out.put("batterySaver", pm != null && pm.isPowerSaveMode());
        out.put("ignoringBatteryOptimizations", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        call.resolve(out);
    }

    /** Opens Android's "Alarms & reminders" page for Raksha (Android 12+). */
    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) {
            Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(i); } catch (RuntimeException ignored) { }
        }
        call.resolve();
    }

    /** Opens Raksha's app settings (for battery or background restrictions). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); } catch (RuntimeException ignored) { }
        call.resolve();
    }

    private boolean startService(String action, String alertId, boolean foreground) {
        Context c = getContext();
        Intent i = new Intent(c, EmergencyService.class).setAction(action);
        if (alertId != null) i.putExtra(EmergencyService.EXTRA_ALERT_ID, alertId);
        try {
            if (foreground) ContextCompat.startForegroundService(c, i);
            else c.startService(i);
            return true;
        } catch (RuntimeException e) {
            // IllegalStateException / ForegroundServiceStartNotAllowedException from the background.
            return false;
        }
    }

    @Override
    public void onLocation(LocationThrottle.Fix f) {
        JSObject o = new JSObject().put("lat", f.lat).put("lng", f.lng).put("at", f.at);
        if (!Double.isNaN(f.accuracy)) o.put("accuracy", f.accuracy);
        notifyListeners("location", o);
    }

    @Override
    public void onState(String state, String detail) {
        notifyListeners("state", new JSObject().put("state", state).put("detail", detail));
    }
}
