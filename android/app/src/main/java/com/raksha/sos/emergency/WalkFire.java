package com.raksha.sos.emergency;

import android.content.Context;

import org.json.JSONException;

/**
 * Sends the missed-check-in SOS for a safe walk from native code, so it goes out even when the web
 * view isn't running. Uses the same alert and message IDs as the app and the server
 * (AlertPayloads.walkAlertId / walkMessageId): whichever sends first creates the alert, the others only
 * update it, so contacts get one alert and one push.
 */
final class WalkFire {
    enum Outcome { SENT, NOTHING_TO_DO, RETRY, NO_SESSION }

    private WalkFire() {}

    static Outcome run(Context c) {
        Walk w = EmergencyStore.walk(c);
        long now = System.currentTimeMillis();
        if (w == null) return Outcome.NOTHING_TO_DO;
        if (now < w.fireAt() - 1_000) {
            SafeWalkScheduler.schedule(c, w); // fired early (shouldn't happen): wait for the real time
            return Outcome.NOTHING_TO_DO;
        }
        FirebaseRest rest = StopDelivery.client(c, w.uid, w.mode);
        if (rest == null) {
            // Signed out on this phone: only the server-side check can still send it.
            Notifications.walkFired(c, 0);
            return Outcome.NO_SESSION;
        }
        String alertId = w.alertId();
        String msgId = AlertPayloads.walkMessageId(w.deadline);
        String to = w.destination.isEmpty() ? "" : " to " + w.destination;
        String text = w.senderName + " did not check in after their safe walk" + to + ". Raksha sent this SOS automatically.";
        int ok = 0;
        boolean retry = false;
        for (String contact : w.contacts) {
            try {
                FirebaseRest.Result r = rest.write("PATCH", "users/" + contact + "/incomingAlerts/" + alertId,
                        AlertPayloads.alert(alertId, w.uid, w.senderName, "red", w.lastFix), now);
                if (r == FirebaseRest.Result.OK) {
                    ok++;
                    // Refused if the server already wrote this message: that's fine.
                    rest.write("PUT", "users/" + contact + "/messages/" + msgId,
                            AlertPayloads.message(msgId, w.uid, w.senderName, text, "alert", "red"), now);
                } else if (r == FirebaseRest.Result.RETRY) {
                    retry = true;
                } else if (r == FirebaseRest.Result.SIGNED_OUT) {
                    Notifications.walkFired(c, 0);
                    return Outcome.NO_SESSION;
                }
            } catch (JSONException ignored) { }
        }
        if (retry && ok == 0) return Outcome.RETRY;
        w.fired = true;
        EmergencyStore.saveWalk(c, w);
        Notifications.walkFired(c, ok);
        return Outcome.SENT;
    }
}
