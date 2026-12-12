package com.raksha.sos.emergency;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * After a restart (or an app update) Android has cancelled alarms and stopped the service.
 * - Safe walk: re-arm the alarms, or send the missed-check-in SOS if the deadline passed meanwhile.
 * - Active SOS: Android doesn't allow a location service to start from here without background
 *   location access (which Raksha doesn't ask for), so tell the user to open Raksha and tell contacts
 *   that live location is paused. Nothing is claimed that the phone can't do.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) return;
        Context c = context.getApplicationContext();
        long now = System.currentTimeMillis();

        Session s = EmergencyStore.session(c);
        if (s != null) {
            if (s.expired(now)) {
                EmergencyStore.clearSession(c);
            } else {
                boolean boot = Intent.ACTION_BOOT_COMPLETED.equals(action);
                Notifications.resume(c, s.hidden, boot
                        ? "Your phone restarted. Open Raksha to keep sharing your live location."
                        : "Raksha was updated. Open it to keep sharing your live location.");
                EmergencyWorker.enqueueNotice(c, "msg_paused_" + now,
                        s.senderName + "'s phone " + (boot ? "restarted" : "updated Raksha") + " during an active alert. Live location is paused until they open Raksha. The last known location is in the alert.");
            }
        }

        Walk w = EmergencyStore.walk(c);
        if (w != null && !w.fired) {
            if (now >= w.fireAt()) {
                final PendingResult result = goAsync();
                new Thread(() -> {
                    try {
                        if (WalkFire.run(c) == WalkFire.Outcome.RETRY) EmergencyWorker.enqueueWalkFire(c);
                    } finally {
                        result.finish();
                    }
                }, "raksha-walk-fire").start();
            } else {
                SafeWalkScheduler.schedule(c, w);
            }
        }

        if (EmergencyStore.pendingStop(c) != null) EmergencyWorker.enqueueStop(c);
        EmergencyStore.releaseTokenIfUnused(c);
    }
}
