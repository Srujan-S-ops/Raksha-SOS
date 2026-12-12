package com.raksha.sos.emergency;

import android.Manifest;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import androidx.annotation.Nullable;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

import org.json.JSONException;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Foreground service (type "location") that runs only while an SOS or live-location share is active.
 * It keeps the phone's location flowing to accepted contacts when the screen is locked or Raksha is in
 * the background, where Android would otherwise suspend the web view.
 *
 * - One instance (Android guarantees it) and one session at a time (EmergencyPlugin refuses a second).
 * - All database writes go through one thread, in order, so a stop can never be overtaken by an older
 *   location write, and queued location updates are dropped the moment the SOS is stopped.
 * - State is persisted (EmergencyStore). If Android kills the process, START_STICKY brings the service
 *   back and it carries on from the stored session. It cannot survive a force-stop, a shutdown, or a
 *   revoked location permission; then the user is asked to reopen the app.
 * - Stops by itself after Session.TTL_MS (12 h), like the web app.
 */
public class EmergencyService extends Service {
    static final String ACTION_START = "com.raksha.sos.emergency.START";
    static final String ACTION_UPDATE = "com.raksha.sos.emergency.UPDATE";
    static final String ACTION_STOP = "com.raksha.sos.emergency.STOP";
    static final String ACTION_HALT = "com.raksha.sos.emergency.HALT";
    static final String EXTRA_ALERT_ID = "alertId";

    /** Events for the web layer (EmergencyPlugin). */
    public interface Listener {
        void onLocation(LocationThrottle.Fix fix);
        void onState(String state, String detail);
    }

    static volatile Listener listener;
    static volatile boolean running;

    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private FusedLocationProviderClient fused;
    private Session session;
    private FirebaseRest rest;
    private volatile boolean stopped;
    /** Latest fix waiting to be written (only the newest is kept: no trail). */
    private volatile LocationThrottle.Fix pending;
    private LocationThrottle.Fix lastSent;
    private int failures;
    private boolean flushScheduled;

    private final LocationCallback callback = new LocationCallback() {
        @Override
        public void onLocationResult(LocationResult result) {
            Location l = result.getLastLocation();
            if (l != null) onFix(l);
        }
    };

    private final Runnable ttlCheck = new Runnable() {
        @Override
        public void run() {
            Session s = session;
            if (s == null || stopped) return;
            if (s.expired(System.currentTimeMillis())) {
                emit("expired", s.alertId);
                halt();
            } else {
                main.postDelayed(this, 60_000);
            }
        }
    };

    static boolean debuggable(Context c) {
        return (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    static boolean hasLocationPermission(Context c) {
        return ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        fused = LocationServices.getFusedLocationProviderClient(this);
        Notifications.ensureChannels(this);
    }

    @Override
    public int onStartCommand(@Nullable Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        Session stored = EmergencyStore.session(this);
        long now = System.currentTimeMillis();

        if (ACTION_STOP.equals(action)) {
            stopSession(intent.getStringExtra(EXTRA_ALERT_ID));
            return START_NOT_STICKY;
        }
        if (ACTION_HALT.equals(action)) {
            halt();
            return START_NOT_STICKY;
        }
        if (ACTION_UPDATE.equals(action)) {
            if (session != null && stored != null && stored.alertId.equals(session.alertId)) {
                session.contacts.clear();
                session.contacts.addAll(stored.contacts);
                Notifications.post(this, Notifications.ID_SERVICE, Notifications.service(this, session));
            }
            return session != null ? START_STICKY : START_NOT_STICKY;
        }

        // START, or a restart by Android after it killed the process (null intent).
        boolean restarted = action == null;
        if (stored == null || stored.expired(now)) {
            if (stored != null) {
                EmergencyStore.clearSession(this);
                EmergencyStore.releaseTokenIfUnused(this);
            }
            if (session == null) stopSelf();
            return START_NOT_STICKY;
        }
        if (session != null && session.alertId.equals(stored.alertId)) return START_STICKY; // already running
        begin(stored, restarted);
        return START_STICKY;
    }

    private void begin(Session s, boolean restarted) {
        stopped = false;
        if (!hasLocationPermission(this)) {
            // Android 14+ refuses a location service without the permission. The alert itself still
            // went out from the app; contacts just don't get live updates.
            emit("location_permission_missing", s.alertId);
            if (restarted) Notifications.resume(this, s.hidden, "Location permission is off, so your contacts can't see where you are. Open Raksha.");
            stopSelf();
            return;
        }
        try {
            int type = Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0;
            ServiceCompat.startForeground(this, Notifications.ID_SERVICE, Notifications.service(this, s), type);
        } catch (RuntimeException e) {
            // ForegroundServiceStartNotAllowedException (Android 12+) or SecurityException (Android 14+
            // while-in-use rule) when Android restarts us in the background. Ask the user to reopen.
            emit("foreground_denied", s.alertId);
            Notifications.resume(this, s.hidden, "Android paused Raksha. Open it to keep sharing your live location.");
            stopSelf();
            return;
        }
        Endpoints endpoints = Endpoints.forMode(s.mode, debuggable(this));
        String token = TokenVault.load(this, s.uid);
        if (endpoints == null || token == null) {
            emit("signed_out", s.alertId);
            Notifications.signedOut(this, s.hidden);
            halt();
            return;
        }
        session = s;
        running = true;
        lastSent = null;
        failures = 0;
        final String uid = s.uid;
        rest = new FirebaseRest(endpoints, new FirebaseRest.HttpTransport(), uid, token,
                rotated -> TokenVault.save(getApplicationContext(), uid, rotated));
        Notifications.cancel(this, Notifications.ID_RESUME);
        startLocation(s);
        main.removeCallbacks(ttlCheck);
        main.postDelayed(ttlCheck, 60_000);
        if (restarted) {
            // The app may not be running to do it: make sure every contact still has the alert.
            final Session snapshot = copy(s);
            writer.execute(() -> ensureAlert(snapshot));
        }
        emit(restarted ? "restarted" : "started", s.alertId);
    }

    @SuppressWarnings("MissingPermission")
    private void startLocation(Session s) {
        boolean red = "red".equals(s.level);
        long interval = red ? 10_000 : 15_000;
        LocationRequest req = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, interval)
                .setMinUpdateIntervalMillis(LocationThrottle.MIN_INTERVAL_MS)
                // No distance filter: a phone standing still must still deliver fixes, or the 60 s
                // heartbeat never fires and contacts can't tell "not moving" from "phone gone".
                // LocationThrottle decides which fixes are written. Found by emulator test A6.
                .setMaxUpdateDelayMillis(interval)
                .build();
        try {
            fused.requestLocationUpdates(req, callback, Looper.getMainLooper());
            fused.getLastLocation().addOnSuccessListener(l -> { if (l != null) onFix(l); });
        } catch (SecurityException e) {
            emit("location_permission_missing", s.alertId);
        }
    }

    private void onFix(Location l) {
        Session s = session;
        if (s == null || stopped) return;
        LocationThrottle.Fix fix = new LocationThrottle.Fix(l.getLatitude(), l.getLongitude(),
                l.hasAccuracy() ? l.getAccuracy() : Double.NaN, System.currentTimeMillis());
        if (!Validation.isCoordinate(fix.lat, fix.lng)) return;
        s.lastFix = fix;
        Listener ls = listener;
        if (ls != null) ls.onLocation(fix);
        if (!LocationThrottle.shouldSend(lastSent, fix, fix.at)) return;
        lastSent = new LocationThrottle.Fix(fix.lat, fix.lng, fix.accuracy, fix.at);
        EmergencyStore.saveSession(this, s); // latest fix only, for a restart
        pending = fix;
        flush();
    }

    /** Writes the newest pending fix to every contact, on the writer thread. */
    private void flush() {
        final Session s = session;
        if (s == null || stopped) return;
        final List<String> targets = new ArrayList<>(s.contacts);
        final String alertId = s.alertId;
        writer.execute(() -> {
            LocationThrottle.Fix f = pending;
            if (f == null || stopped) return;
            pending = null;
            boolean retry = false;
            for (String c : targets) {
                if (stopped) return; // stop arrived: drop the rest
                FirebaseRest.Result r;
                try {
                    r = rest.write("PUT", "users/" + c + "/incomingAlerts/" + alertId + "/location", AlertPayloads.location(f), System.currentTimeMillis());
                } catch (JSONException e) {
                    continue;
                }
                if (r == FirebaseRest.Result.DENIED) main.post(() -> dropContact(c));
                else if (r == FirebaseRest.Result.RETRY) retry = true;
                else if (r == FirebaseRest.Result.SIGNED_OUT) { main.post(this::onSignedOut); return; }
            }
            if (retry) {
                if (pending == null) pending = f; // keep the newest, never a queue of old ones
                main.post(this::scheduleRetry);
            } else {
                main.post(() -> { failures = 0; emit("location_sent", alertId); });
            }
        });
    }

    private void scheduleRetry() {
        if (stopped || flushScheduled) return;
        failures++;
        flushScheduled = true;
        emit("retrying", String.valueOf(failures));
        main.postDelayed(() -> { flushScheduled = false; flush(); }, LocationThrottle.backoffMs(failures));
    }

    /** The rules refused a write: the contact removed access or blocked the user. Stop sending to them. */
    private void dropContact(String contactId) {
        Session s = session;
        if (s == null || !s.contacts.remove(contactId)) return;
        EmergencyStore.saveSession(this, s);
        Notifications.post(this, Notifications.ID_SERVICE, Notifications.service(this, s));
        emit("contact_removed", contactId);
    }

    private void onSignedOut() {
        Session s = session;
        emit("signed_out", s == null ? "" : s.alertId);
        Notifications.signedOut(this, s != null && s.hidden);
        halt();
    }

    /** After a restart: re-write the alert to every contact (PATCH keeps their receipt and evidence link). */
    private void ensureAlert(Session s) {
        for (String c : s.contacts) {
            if (stopped) return;
            try {
                FirebaseRest.Result r = rest.write("PATCH", "users/" + c + "/incomingAlerts/" + s.alertId,
                        AlertPayloads.alert(s.alertId, s.uid, s.senderName, s.level, s.lastFix), System.currentTimeMillis());
                if (r == FirebaseRest.Result.DENIED) main.post(() -> dropContact(c));
                if (r == FirebaseRest.Result.SIGNED_OUT) { main.post(this::onSignedOut); return; }
            } catch (JSONException ignored) { }
        }
    }

    /** The user ended the alert in the app: tell every contact it stopped and remove the location. */
    private void stopSession(String alertId) {
        Session s = session != null ? session : EmergencyStore.session(this);
        if (s == null || (alertId != null && !alertId.equals(s.alertId))) {
            if (session == null) stopSelf();
            return;
        }
        stopped = true;
        pending = null;
        main.removeCallbacksAndMessages(null);
        try { fused.removeLocationUpdates(callback); } catch (RuntimeException ignored) { }
        EmergencyStore.clearSession(this);
        EmergencyStore.savePendingStop(this, s);
        final Session snapshot = copy(s);
        final FirebaseRest r0 = rest;
        // Queued behind any write already in flight, so the stop always lands last.
        writer.execute(() -> {
            boolean done = StopDelivery.deliver(getApplicationContext(), snapshot, r0);
            if (!done) EmergencyWorker.enqueueStop(getApplicationContext());
            main.post(this::finish);
        });
        emit("stopped", s.alertId);
    }

    /** Stop sharing without ending the alert (sign-out, expiry, lost session). */
    private void halt() {
        stopped = true;
        pending = null;
        main.removeCallbacksAndMessages(null);
        try { fused.removeLocationUpdates(callback); } catch (RuntimeException ignored) { }
        EmergencyStore.clearSession(this);
        EmergencyStore.releaseTokenIfUnused(this);
        emit("halted", session == null ? "" : session.alertId);
        finish();
    }

    private void finish() {
        session = null;
        running = false;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void emit(String state, String detail) {
        Listener ls = listener;
        if (ls != null) ls.onState(state, detail);
    }

    private static Session copy(Session s) {
        Session c = new Session();
        c.uid = s.uid; c.alertId = s.alertId; c.level = s.level; c.senderName = s.senderName;
        c.mode = s.mode; c.hidden = s.hidden; c.startedAt = s.startedAt; c.lastFix = s.lastFix;
        c.contacts.addAll(s.contacts);
        return c;
    }

    @Override
    public void onDestroy() {
        running = false;
        main.removeCallbacksAndMessages(null);
        try { fused.removeLocationUpdates(callback); } catch (RuntimeException ignored) { }
        writer.shutdown(); // lets an in-flight stop finish
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
