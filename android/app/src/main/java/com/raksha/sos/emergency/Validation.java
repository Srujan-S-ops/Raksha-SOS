package com.raksha.sos.emergency;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Checks everything that arrives from the web layer before the native side acts on it.
 * The bridge is only reachable from Raksha's own bundled pages, but these checks keep a bug
 * (or injected script) from turning the service into a general-purpose writer.
 */
public final class Validation {
    private Validation() {}

    /** Same rule as isValidSafetyId in lib/sosLogic.ts (Firebase UIDs). */
    private static final Pattern UID = Pattern.compile("^[A-Za-z0-9]{20,64}$");
    private static final Pattern DIGITS = Pattern.compile("^[0-9]{10,16}$");

    public static final int MAX_CONTACTS = 50;
    public static final int MAX_NAME = 60;
    public static final int MAX_DESTINATION = 60;
    /** Longest safe walk the app offers is 60 min plus extensions; anything past this is rejected. */
    public static final long MAX_WALK_MS = 6L * 60 * 60 * 1000;
    public static final long MAX_GRACE_MS = 5L * 60 * 1000;

    public static boolean isUid(String s) {
        return s != null && UID.matcher(s).matches();
    }

    /** alert_{uid}_{epoch ms}: matches what the app and the server create, and the database rule. */
    public static boolean isAlertId(String alertId, String uid) {
        if (alertId == null || !isUid(uid)) return false;
        String prefix = "alert_" + uid + "_";
        return alertId.startsWith(prefix) && DIGITS.matcher(alertId.substring(prefix.length())).matches();
    }

    public static boolean isLevel(String level) {
        return "red".equals(level) || "orange".equals(level) || "yellow".equals(level);
    }

    public static String cleanName(String s) {
        String t = s == null ? "" : s.trim();
        if (t.length() > MAX_NAME) t = t.substring(0, MAX_NAME);
        return t.isEmpty() ? "User" : t;
    }

    public static String cleanDestination(String s) {
        String t = s == null ? "" : s.trim();
        return t.length() > MAX_DESTINATION ? t.substring(0, MAX_DESTINATION) : t;
    }

    /** Keeps valid, distinct contact IDs (never the user themself), at most MAX_CONTACTS. */
    public static List<String> cleanContacts(List<String> ids, String self) {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        if (ids != null) {
            for (String id : ids) {
                if (isUid(id) && !id.equals(self)) out.add(id);
                if (out.size() >= MAX_CONTACTS) break;
            }
        }
        return new ArrayList<>(out);
    }

    public static boolean isCoordinate(double lat, double lng) {
        return !Double.isNaN(lat) && !Double.isNaN(lng) && !Double.isInfinite(lat) && !Double.isInfinite(lng)
                && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }

    /** A safe-walk deadline must be in the future (small clock skew allowed) and not absurdly far. */
    public static boolean isWalkDeadline(long deadline, long now) {
        return deadline > now - 60_000 && deadline <= now + MAX_WALK_MS;
    }

    public static boolean isRefreshToken(String t) {
        return t != null && t.length() >= 20 && t.length() <= 4096 && !t.contains("\n");
    }

    /**
     * A whole number from a plugin argument. Capacitor's PluginCall.getLong returns the default when JS sends
     * a number that fits in an int (e.g. graceMs 5000 arrived as 30000), so read the raw value instead.
     * Returns null for anything that is not a whole number.
     */
    public static Long wholeNumber(Object v) {
        if (v instanceof Integer || v instanceof Long || v instanceof Short) return ((Number) v).longValue();
        if (v instanceof Double || v instanceof Float) {
            double d = ((Number) v).doubleValue();
            if (Double.isNaN(d) || Double.isInfinite(d) || d != Math.rint(d) || Math.abs(d) > 9.007199254740991E15) return null;
            return (long) d;
        }
        return null;
    }
}
