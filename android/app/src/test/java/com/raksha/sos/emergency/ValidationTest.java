package com.raksha.sos.emergency;

import static org.junit.Assert.*;

import org.junit.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class ValidationTest {
    static final String UID = "abcdefghijklmnopqrstuvwxyz12";
    static final String OTHER = "ZYXWVUTSRQPONMLKJIHGFEDCBA98";

    @Test public void uids() {
        assertTrue(Validation.isUid(UID));
        assertFalse(Validation.isUid(null));
        assertFalse(Validation.isUid("short"));
        assertFalse(Validation.isUid("abcdefghijklmnopqrstuvwxyz/../x"));
        assertFalse(Validation.isUid("abcdefghijklmnopqrstuvwxyz12?auth=x"));
    }

    @Test public void alertIdsMustBelongToTheUser() {
        assertTrue(Validation.isAlertId("alert_" + UID + "_1797090937969", UID));
        assertFalse("someone else's alert", Validation.isAlertId("alert_" + OTHER + "_1797090937969", UID));
        assertFalse("path injection", Validation.isAlertId("alert_" + UID + "_1797090937969/../../x", UID));
        assertFalse(Validation.isAlertId("alert_" + UID + "_abc", UID));
        assertFalse(Validation.isAlertId(null, UID));
    }

    @Test public void levels() {
        assertTrue(Validation.isLevel("red"));
        assertTrue(Validation.isLevel("orange"));
        assertFalse(Validation.isLevel("purple"));
        assertFalse(Validation.isLevel(null));
    }

    @Test public void contactsAreCleaned() {
        List<String> in = new ArrayList<>(Arrays.asList(OTHER, OTHER, UID, "bad id", null));
        assertEquals(Arrays.asList(OTHER), Validation.cleanContacts(in, UID));
        List<String> many = new ArrayList<>();
        for (int i = 0; i < 80; i++) many.add(String.format("contact%021d", i));
        assertEquals(Validation.MAX_CONTACTS, Validation.cleanContacts(many, UID).size());
    }

    @Test public void namesAreBoundedAndNeverEmpty() {
        assertEquals("User", Validation.cleanName("   "));
        assertEquals(60, Validation.cleanName(new String(new char[100]).replace('\0', 'a')).length());
    }

    @Test public void walkDeadlines() {
        long now = 1_800_000_000_000L;
        assertTrue(Validation.isWalkDeadline(now + 15 * 60_000, now));
        assertFalse("past", Validation.isWalkDeadline(now - 120_000, now));
        assertFalse("too far", Validation.isWalkDeadline(now + 7L * 3600_000, now));
    }

    @Test public void coordinates() {
        assertTrue(Validation.isCoordinate(12.97, 77.59));
        assertFalse(Validation.isCoordinate(91, 0));
        assertFalse(Validation.isCoordinate(Double.NaN, 0));
        assertFalse(Validation.isCoordinate(0, Double.POSITIVE_INFINITY));
    }

    @Test public void emulatorEndpointsOnlyInDebugBuilds() {
        assertNotNull(Endpoints.forMode("production", false));
        assertNull("release build must never talk to plain-HTTP endpoints", Endpoints.forMode("emulator", false));
        assertNotNull(Endpoints.forMode("emulator", true));
        assertNull(Endpoints.forMode("https://evil.example", true));
        String url = Endpoints.forMode("production", false).dbUrl("users/" + UID + "/x", "TOKEN");
        assertTrue(url.startsWith("https://safety-for-women-762c5-default-rtdb.asia-southeast1.firebasedatabase.app/users/"));
        assertTrue(Endpoints.forMode("production", false).tokenUrl().startsWith("https://securetoken.googleapis.com/"));
    }

    @Test
    public void wholeNumbersFromPluginArgumentsKeepSmallValues() {
        // Regression: Capacitor's getLong dropped int-sized values, so a 5 s grace became 30 s.
        assertEquals(Long.valueOf(5000), Validation.wholeNumber(Integer.valueOf(5000)));
        assertEquals(Long.valueOf(1797095482393L), Validation.wholeNumber(Long.valueOf(1797095482393L)));
        assertEquals(Long.valueOf(30000), Validation.wholeNumber(Double.valueOf(30000.0)));
        assertNull(Validation.wholeNumber(Double.valueOf(1.5)));
        assertNull(Validation.wholeNumber(Double.NaN));
        assertNull(Validation.wholeNumber("5000"));
        assertNull(Validation.wholeNumber(null));
    }
}
