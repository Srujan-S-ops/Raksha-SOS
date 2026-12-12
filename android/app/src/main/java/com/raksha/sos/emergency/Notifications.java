package com.raksha.sos.emergency;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.raksha.sos.MainActivity;
import com.raksha.sos.R;

/**
 * Notifications shown by the native layer. None of them contain a location, a contact's name or a
 * phone number. There is deliberately no "Stop" button: stopping an SOS needs the app (and the Safety
 * PIN, if set), so someone who grabs the phone can't end it from the lock screen.
 */
public final class Notifications {
    static final String CH_ACTIVE = "sos_active";
    static final String CH_QUIET = "raksha_quiet";
    static final String CH_WALK = "safe_walk";
    static final int ID_SERVICE = 4101;
    static final int ID_RESUME = 4102;
    static final int ID_WALK_PROMPT = 4103;
    static final int ID_WALK_FIRED = 4104;
    static final int ID_SIGNED_OUT = 4105;

    private Notifications() {}

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel active = new NotificationChannel(CH_ACTIVE, "Active SOS", NotificationManager.IMPORTANCE_LOW);
        active.setDescription("Shown while Raksha shares your location during an SOS");
        active.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        nm.createNotificationChannel(active);
        // Duress (hidden) alerts: Android requires a notification for location sharing, so it is as
        // plain and quiet as Android allows (no "SOS" wording, no status-bar icon, hidden on the lock screen).
        NotificationChannel quiet = new NotificationChannel(CH_QUIET, "Background activity", NotificationManager.IMPORTANCE_MIN);
        quiet.setLockscreenVisibility(Notification.VISIBILITY_SECRET);
        quiet.setShowBadge(false);
        nm.createNotificationChannel(quiet);
        NotificationChannel walk = new NotificationChannel(CH_WALK, "Safe walk", NotificationManager.IMPORTANCE_HIGH);
        walk.setDescription("Check-in reminders and missed check-ins");
        walk.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        walk.enableVibration(true);
        nm.createNotificationChannel(walk);
    }

    static PendingIntent openApp(Context c, int requestCode) {
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, requestCode, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static Notification service(Context c, Session s) {
        ensureChannels(c);
        if (s.hidden) {
            return new NotificationCompat.Builder(c, CH_QUIET)
                    .setSmallIcon(R.drawable.ic_stat_raksha)
                    .setContentTitle("Raksha")
                    .setContentText("Running")
                    .setOngoing(true)
                    .setPriority(NotificationCompat.PRIORITY_MIN)
                    .setVisibility(NotificationCompat.VISIBILITY_SECRET)
                    .setContentIntent(openApp(c, 1))
                    .build();
        }
        int n = s.contacts.size();
        String text = n == 0
                ? "No contact can receive it yet. Open Raksha."
                : n + (n == 1 ? " contact" : " contacts") + " can see your live location. Open Raksha to stop.";
        Notification publicVersion = new NotificationCompat.Builder(c, CH_ACTIVE)
                .setSmallIcon(R.drawable.ic_stat_raksha)
                .setContentTitle("Raksha is sharing your location")
                .build();
        return new NotificationCompat.Builder(c, CH_ACTIVE)
                .setSmallIcon(R.drawable.ic_stat_raksha)
                .setContentTitle("red".equals(s.level) ? "SOS active" : "Sharing live location")
                .setContentText(text)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setPublicVersion(publicVersion)
                .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
                .setContentIntent(openApp(c, 1))
                .build();
    }

    /** Android didn't let the service start (or restart) in the background: ask the user to open the app. */
    static void resume(Context c, boolean hidden, String reason) {
        ensureChannels(c);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, hidden ? CH_QUIET : CH_WALK)
                .setSmallIcon(R.drawable.ic_stat_raksha)
                .setAutoCancel(true)
                .setContentIntent(openApp(c, 2));
        if (hidden) {
            b.setContentTitle("Raksha").setContentText("Tap to open").setVisibility(NotificationCompat.VISIBILITY_SECRET);
        } else {
            b.setContentTitle("Your SOS is still active")
                    .setContentText(reason)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(reason))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
        }
        post(c, ID_RESUME, b.build());
    }

    static void walkPrompt(Context c, long graceMs) {
        ensureChannels(c);
        post(c, ID_WALK_PROMPT, new NotificationCompat.Builder(c, CH_WALK)
                .setSmallIcon(R.drawable.ic_stat_raksha)
                .setContentTitle("Are you safe?")
                .setContentText("Your safe walk time is up. Check in within " + (graceMs / 1000) + " seconds or your contacts get an SOS.")
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(openApp(c, 3))
                .build());
    }

    static void walkFired(Context c, int contacts) {
        ensureChannels(c);
        String text = contacts > 0
                ? "You didn't check in, so your contacts were sent an SOS. Open Raksha to share your live location or tell them you're safe."
                : "You didn't check in, but no contact could be alerted. Open Raksha.";
        cancel(c, ID_WALK_PROMPT);
        post(c, ID_WALK_FIRED, new NotificationCompat.Builder(c, CH_WALK)
                .setSmallIcon(R.drawable.ic_stat_raksha)
                .setContentTitle("Safe walk SOS sent")
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setAutoCancel(true)
                .setContentIntent(openApp(c, 4))
                .build());
    }

    static void signedOut(Context c, boolean hidden) {
        resume(c, hidden, "Raksha needs you to sign in again before it can keep sharing your location.");
    }

    static void post(Context c, int id, Notification n) {
        try {
            NotificationManagerCompat.from(c).notify(id, n);
        } catch (SecurityException ignored) {
            // Notification permission denied: nothing to show.
        }
    }

    static void cancel(Context c, int id) {
        NotificationManagerCompat.from(c).cancel(id);
    }
}
