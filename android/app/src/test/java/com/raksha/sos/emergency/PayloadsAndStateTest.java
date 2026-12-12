package com.raksha.sos.emergency;

import static org.junit.Assert.*;

import org.json.JSONObject;
import org.junit.Test;

import java.util.Arrays;
import java.util.HashSet;

public class PayloadsAndStateTest {
    static final String UID = ValidationTest.UID;
    static final String OTHER = ValidationTest.OTHER;
    static final String ALERT = "alert_" + UID + "_1797090937969";

    @Test public void alertPayloadHasOnlyTheFieldsTheRulesAllow() throws Exception {
        JSONObject a = AlertPayloads.alert(ALERT, UID, "  Asha  ", "red", new LocationThrottle.Fix(12.9, 77.6, 12.4, 0));
        assertEquals(new HashSet<>(Arrays.asList("alertId", "fromUser", "senderName", "timestamp", "status", "level", "location")),
                keys(a));
        assertEquals("Asha", a.getString("senderName"));
        assertEquals("timestamp", a.getJSONObject("timestamp").getString(".sv"));
        JSONObject loc = a.getJSONObject("location");
        assertEquals(new HashSet<>(Arrays.asList("lat", "lng", "accuracy", "at")), keys(loc));
        assertEquals(12, loc.getLong("accuracy"));
        assertFalse("no location when unknown", AlertPayloads.alert(ALERT, UID, "A", "red", null).has("location"));
    }

    @Test public void stopRemovesTheLocation() throws Exception {
        JSONObject s = AlertPayloads.stop();
        assertEquals("stopped", s.getString("status"));
        assertTrue(s.isNull("location"));
        assertEquals(2, s.length());
    }

    @Test public void messagesAreBounded() throws Exception {
        String longText = new String(new char[900]).replace('\0', 'x');
        JSONObject m = AlertPayloads.message("msg_walk_1", UID, "A", longText, "alert", "red");
        assertEquals(500, m.getString("text").length());
        assertEquals("msg_walk_1", m.getString("id"));
    }

    @Test public void walkIdsAreDeterministicAndValid() {
        String id = AlertPayloads.walkAlertId(UID, 1797090937969L);
        assertEquals(id, AlertPayloads.walkAlertId(UID, 1797090937969L));
        assertTrue(Validation.isAlertId(id, UID));
    }

    @Test public void sessionRoundTripsAndRejectsTampering() throws Exception {
        Session s = new Session();
        s.uid = UID; s.alertId = ALERT; s.level = "red"; s.senderName = "Asha"; s.mode = "production";
        s.hidden = true; s.startedAt = 1797090937969L;
        s.contacts.add(OTHER);
        s.lastFix = new LocationThrottle.Fix(12.9, 77.6, Double.NaN, 5);
        Session back = Session.fromJson(s.toJson().toString());
        assertNotNull(back);
        assertEquals(ALERT, back.alertId);
        assertTrue(back.hidden);
        assertEquals(Arrays.asList(OTHER), back.contacts);
        assertTrue(Double.isNaN(back.lastFix.accuracy));

        JSONObject bad = s.toJson().put("alertId", "alert_" + OTHER + "_1797090937969");
        assertNull("alert must belong to the session's user", Session.fromJson(bad.toString()));
        assertNull(Session.fromJson("{not json"));
        assertNull(Session.fromJson(null));
    }

    @Test public void sessionExpiresAfterTwelveHours() {
        Session s = new Session();
        s.startedAt = 0;
        assertFalse(s.expired(Session.TTL_MS));
        assertTrue(s.expired(Session.TTL_MS + 1));
    }

    @Test public void walkRoundTripsAndClampsGrace() throws Exception {
        Walk w = new Walk();
        w.uid = UID; w.deadline = 1797090937969L; w.graceMs = 30_000; w.destination = "Home";
        w.senderName = "Asha"; w.mode = "production";
        w.contacts.add(OTHER);
        Walk back = Walk.fromJson(w.toJson().toString());
        assertEquals(w.deadline + 30_000, back.fireAt());
        assertEquals("alert_" + UID + "_1797090937969", back.alertId());
        JSONObject huge = w.toJson().put("graceMs", 999_999_999L);
        assertEquals(Validation.MAX_GRACE_MS, Walk.fromJson(huge.toString()).graceMs);
    }

    static HashSet<String> keys(JSONObject o) {
        HashSet<String> k = new HashSet<>();
        o.keys().forEachRemaining(k::add);
        return k;
    }
}
