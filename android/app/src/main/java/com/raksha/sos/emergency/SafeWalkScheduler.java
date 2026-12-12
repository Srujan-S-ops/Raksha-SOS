package com.raksha.sos.emergency;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Safe-walk timers as AlarmManager alarms, so they ring with the app closed or the phone dozing.
 * With "Alarms & reminders" allowed (exact alarms) they fire on time; without it Android may deliver
 * them several minutes late. The server-side check (functions/safeWalk.js) still fires if the phone is
 * off, offline, or force-stopped (force-stop also cancels these alarms).
 */
public final class SafeWalkScheduler {
    static final String ACTION_PROMPT = "com.raksha.sos.emergency.WALK_PROMPT";
    static final String ACTION_FIRE = "com.raksha.sos.emergency.WALK_FIRE";

    private SafeWalkScheduler() {}

    static boolean exactAllowed(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    private static PendingIntent pi(Context c, String action, int code) {
        Intent i = new Intent(c, SafeWalkReceiver.class).setAction(action);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void schedule(Context c, Walk w) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        long now = System.currentTimeMillis();
        if (w.deadline > now) set(c, am, w.deadline, pi(c, ACTION_PROMPT, 10));
        set(c, am, Math.max(now + 1_000, w.fireAt()), pi(c, ACTION_FIRE, 11));
    }

    private static void set(Context c, AlarmManager am, long at, PendingIntent p) {
        try {
            if (exactAllowed(c)) {
                if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                else am.setExact(AlarmManager.RTC_WAKEUP, at, p);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        }
    }

    static void cancel(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        am.cancel(pi(c, ACTION_PROMPT, 10));
        am.cancel(pi(c, ACTION_FIRE, 11));
        Notifications.cancel(c, Notifications.ID_WALK_PROMPT);
    }
}
