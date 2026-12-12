package com.raksha.sos.emergency;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** A safe walk the native alarms are watching. */
public final class Walk {
    public String uid;
    public long deadline;
    public long graceMs;
    public String destination;
    public String senderName;
    public String mode;
    public final List<String> contacts = new ArrayList<>();
    /** Where the phone was when the walk started or last reported (used if the SOS fires with the app closed). */
    public LocationThrottle.Fix lastFix;
    /** Set once the native side has sent the missed-check-in SOS. */
    public boolean fired;

    public long fireAt() {
        return deadline + graceMs;
    }

    public String alertId() {
        return AlertPayloads.walkAlertId(uid, deadline);
    }

    public JSONObject toJson() throws JSONException {
        JSONObject o = new JSONObject()
                .put("uid", uid).put("deadline", deadline).put("graceMs", graceMs)
                .put("destination", destination).put("senderName", senderName).put("mode", mode)
                .put("contacts", new JSONArray(contacts)).put("fired", fired);
        if (lastFix != null) o.put("lastFix", Session.fixJson(lastFix));
        return o;
    }

    public static Walk fromJson(String json) {
        if (json == null) return null;
        try {
            JSONObject o = new JSONObject(json);
            Walk w = new Walk();
            w.uid = o.getString("uid");
            w.deadline = o.getLong("deadline");
            w.graceMs = Math.max(0, Math.min(Validation.MAX_GRACE_MS, o.optLong("graceMs", 30_000)));
            w.destination = Validation.cleanDestination(o.optString("destination"));
            w.senderName = Validation.cleanName(o.optString("senderName"));
            w.mode = o.getString("mode");
            JSONArray c = o.optJSONArray("contacts");
            List<String> ids = new ArrayList<>();
            if (c != null) for (int i = 0; i < c.length(); i++) ids.add(c.optString(i));
            w.contacts.addAll(Validation.cleanContacts(ids, w.uid));
            w.lastFix = Session.fixFrom(o.optJSONObject("lastFix"));
            w.fired = o.optBoolean("fired");
            if (!Validation.isUid(w.uid)) return null;
            return w;
        } catch (JSONException e) {
            return null;
        }
    }
}
