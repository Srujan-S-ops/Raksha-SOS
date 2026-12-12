package com.raksha.sos.emergency;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/** Receives the safe-walk alarms (not exported: only Raksha's own PendingIntents reach it). */
public class SafeWalkReceiver extends BroadcastReceiver {
    private static final String TAG = "RakshaWalk"; // timing and outcome only: no IDs, names or location
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        Context c = context.getApplicationContext();
        if (SafeWalkScheduler.ACTION_PROMPT.equals(action)) {
            Walk w = EmergencyStore.walk(c);
            if (w != null && !w.fired && System.currentTimeMillis() < w.fireAt()) Notifications.walkPrompt(c, w.graceMs);
            return;
        }
        if (SafeWalkScheduler.ACTION_FIRE.equals(action)) {
            final PendingResult result = goAsync();
            Walk pending = EmergencyStore.walk(c);
            final long received = System.currentTimeMillis();
            if (pending != null) Log.i(TAG, "fire alarm received " + (received - pending.fireAt()) + " ms after due");
            new Thread(() -> {
                try {
                    WalkFire.Outcome o = WalkFire.run(c);
                    Log.i(TAG, "fire outcome " + o + " in " + (System.currentTimeMillis() - received) + " ms");
                    if (o == WalkFire.Outcome.RETRY) EmergencyWorker.enqueueWalkFire(c);
                } finally {
                    result.finish();
                }
            }, "raksha-walk-fire").start();
        }
    }
}
