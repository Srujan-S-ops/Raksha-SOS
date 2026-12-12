package com.raksha.sos.emergency;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * JSON bodies written by the native layer. They match what the web app writes and what
 * database.rules.json validates (no extra fields, server time for timestamps).
 */
public final class AlertPayloads {
    private AlertPayloads() {}

    static JSONObject serverTime() throws JSONException {
        return new JSONObject().put(".sv", "timestamp");
    }

    public static JSONObject location(LocationThrottle.Fix fix) throws JSONException {
        JSONObject o = new JSONObject().put("lat", fix.lat).put("lng", fix.lng);
        if (!Double.isNaN(fix.accuracy)) o.put("accuracy", Math.max(0, Math.min(100000, Math.round(fix.accuracy))));
        return o.put("at", serverTime());
    }

    /** Full alert, written with PATCH so a re-send keeps the contact's receipt and the evidence link. */
    public static JSONObject alert(String alertId, String uid, String senderName, String level, LocationThrottle.Fix fix)
            throws JSONException {
        JSONObject o = new JSONObject()
                .put("alertId", alertId)
                .put("fromUser", uid)
                .put("senderName", Validation.cleanName(senderName))
                .put("timestamp", serverTime())
                .put("status", "active")
                .put("level", level);
        if (fix != null && Validation.isCoordinate(fix.lat, fix.lng)) o.put("location", location(fix));
        return o;
    }

    /** Ends an alert: status stopped and the location removed, so contacts keep no trail after "I'm safe". */
    public static JSONObject stop() throws JSONException {
        return new JSONObject().put("status", "stopped").put("location", JSONObject.NULL);
    }

    public static JSONObject message(String msgId, String uid, String senderName, String text, String type, String priority)
            throws JSONException {
        JSONObject o = new JSONObject()
                .put("id", msgId)
                .put("senderId", uid)
                .put("senderName", Validation.cleanName(senderName))
                .put("text", text.length() > 500 ? text.substring(0, 500) : text)
                .put("timestamp", serverTime())
                .put("type", type);
        if (priority != null) o.put("priority", priority);
        return o;
    }

    /** Alert ID for a missed safe-walk check-in. The app, the alarm and the server all use this one,
     *  so whichever fires first creates the alert and the others only update it (one push, no duplicates). */
    public static String walkAlertId(String uid, long deadline) {
        return "alert_" + uid + "_" + deadline;
    }

    public static String walkMessageId(long deadline) {
        return "msg_walk_" + deadline;
    }
}
