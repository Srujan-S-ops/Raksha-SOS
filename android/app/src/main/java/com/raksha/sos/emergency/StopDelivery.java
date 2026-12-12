package com.raksha.sos.emergency;

import android.content.Context;

import org.json.JSONException;

import java.util.ArrayList;
import java.util.List;

/** Delivers "alert stopped" (and removes the location) to each contact; remembers who is still owed it. */
final class StopDelivery {
    private StopDelivery() {}

    static FirebaseRest client(Context c, String uid, String mode) {
        Endpoints e = Endpoints.forMode(mode, EmergencyService.debuggable(c));
        String token = TokenVault.load(c, uid);
        if (e == null || token == null) return null;
        Context app = c.getApplicationContext();
        return new FirebaseRest(e, new FirebaseRest.HttpTransport(), uid, token, rotated -> TokenVault.save(app, uid, rotated));
    }

    /** Returns true when nothing is left to deliver (delivered, refused, or impossible without a session). */
    static boolean deliver(Context c, Session s, FirebaseRest rest) {
        if (rest == null) rest = client(c, s.uid, s.mode);
        if (rest == null) {
            // No stored session: the web app's own stop write is the only path left.
            EmergencyStore.clearPendingStop(c);
            EmergencyStore.releaseTokenIfUnused(c);
            return true;
        }
        List<String> remaining = new ArrayList<>();
        for (String contact : s.contacts) {
            FirebaseRest.Result r;
            try {
                r = rest.write("PATCH", "users/" + contact + "/incomingAlerts/" + s.alertId, AlertPayloads.stop(), System.currentTimeMillis());
            } catch (JSONException e) {
                continue;
            }
            if (r == FirebaseRest.Result.RETRY) remaining.add(contact);
            if (r == FirebaseRest.Result.SIGNED_OUT) { remaining.clear(); break; }
        }
        if (remaining.isEmpty()) {
            EmergencyStore.clearPendingStop(c);
            EmergencyStore.releaseTokenIfUnused(c);
            return true;
        }
        s.contacts.clear();
        s.contacts.addAll(remaining);
        EmergencyStore.savePendingStop(c, s);
        return false;
    }
}
