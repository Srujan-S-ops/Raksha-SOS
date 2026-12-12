package com.raksha.sos.emergency;

/**
 * When to write a new location to contacts. Same rules as shouldSendLocation in lib/sosLogic.ts,
 * so the web and native layers cost the same: at most one write per 5 s, only after moving 25 m or a
 * big accuracy gain, and a 60 s heartbeat so contacts can tell the phone is still alive.
 */
public final class LocationThrottle {
    public static final long MIN_INTERVAL_MS = 5_000;
    public static final double MIN_MOVE_M = 25;
    public static final long HEARTBEAT_MS = 60_000;

    private LocationThrottle() {}

    /** A fix. accuracy is metres, or NaN when unknown. */
    public static final class Fix {
        public final double lat, lng, accuracy;
        public final long at;
        public Fix(double lat, double lng, double accuracy, long at) {
            this.lat = lat; this.lng = lng; this.accuracy = accuracy; this.at = at;
        }
    }

    public static double distanceMeters(double lat1, double lng1, double lat2, double lng2) {
        double r = 6371000;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    /** last: the last fix actually written (its `at` is when it was written), or null. */
    public static boolean shouldSend(Fix last, Fix next, long now) {
        if (next == null || !Validation.isCoordinate(next.lat, next.lng)) return false;
        if (last == null) return true;
        long elapsed = now - last.at;
        if (elapsed >= HEARTBEAT_MS) return true;
        if (elapsed < MIN_INTERVAL_MS) return false;
        if (distanceMeters(last.lat, last.lng, next.lat, next.lng) >= MIN_MOVE_M) return true;
        return !Double.isNaN(last.accuracy) && !Double.isNaN(next.accuracy) && next.accuracy < last.accuracy / 2;
    }

    /** Next retry delay after `failures` consecutive failed writes: 5 s doubling to 60 s. */
    public static long backoffMs(int failures) {
        if (failures <= 0) return 0;
        long d = 5_000L << Math.min(failures - 1, 4);
        return Math.min(d, 60_000L);
    }
}
