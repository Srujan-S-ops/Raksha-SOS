package com.raksha.sos.emergency;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * An active SOS as the native layer remembers it, so it survives Android killing the process.
 * Holds no secrets (the Firebase session is in TokenVault) and no location history: only the latest fix.
 */
public final class Session {
    /** Same as ALERT_TTL_MS in lib/Store.tsx: after this the phone stops sharing by itself. */
    public static final long TTL_MS = 12L * 60 * 60 * 1000;

    public String uid;
    public String alertId;
    public String level;
    public String senderName;
    public String mode;
    public boolean hidden;
    public long startedAt;
    public final List<String> contacts = new ArrayList<>();
    /** Latest fix (not a trail). */
    public LocationThrottle.Fix lastFix;

    public boolean expired(long now) {
        return now - startedAt > TTL_MS;
    }

    public JSONObject toJson() throws JSONException {
        JSONObject o = new JSONObject()
                .put("uid", uid).put("alertId", alertId).put("level", level).put("senderName", senderName)
                .put("mode", mode).put("hidden", hidden).put("startedAt", startedAt)
                .put("contacts", new JSONArray(contacts));
        if (lastFix != null) o.put("lastFix", fixJson(lastFix));
        return o;
    }

    /** Returns null for anything malformed (treated as "no session"). */
    public static Session fromJson(String json) {
        if (json == null) return null;
        try {
            JSONObject o = new JSONObject(json);
            Session s = new Session();
            s.uid = o.getString("uid");
            s.alertId = o.getString("alertId");
            s.level = o.getString("level");
            s.senderName = Validation.cleanName(o.optString("senderName"));
            s.mode = o.getString("mode");
            s.hidden = o.optBoolean("hidden");
            s.startedAt = o.getLong("startedAt");
            JSONArray c = o.optJSONArray("contacts");
            List<String> ids = new ArrayList<>();
            if (c != null) for (int i = 0; i < c.length(); i++) ids.add(c.optString(i));
            s.contacts.addAll(Validation.cleanContacts(ids, s.uid));
            s.lastFix = fixFrom(o.optJSONObject("lastFix"));
            if (!Validation.isUid(s.uid) || !Validation.isAlertId(s.alertId, s.uid) || !Validation.isLevel(s.level)) return null;
            return s;
        } catch (JSONException e) {
            return null;
        }
    }

    static JSONObject fixJson(LocationThrottle.Fix f) throws JSONException {
        JSONObject o = new JSONObject().put("lat", f.lat).put("lng", f.lng).put("at", f.at);
        if (!Double.isNaN(f.accuracy)) o.put("accuracy", f.accuracy);
        return o;
    }

    static LocationThrottle.Fix fixFrom(JSONObject o) {
        if (o == null) return null;
        double lat = o.optDouble("lat", Double.NaN), lng = o.optDouble("lng", Double.NaN);
        if (!Validation.isCoordinate(lat, lng)) return null;
        return new LocationThrottle.Fix(lat, lng, o.optDouble("accuracy", Double.NaN), o.optLong("at", 0));
    }
}
