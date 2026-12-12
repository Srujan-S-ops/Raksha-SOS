package com.raksha.sos.emergency;

import static org.junit.Assert.*;

import org.junit.Test;

/** Same cases as tests/unit/sosLogic.test.ts (shouldSendLocation), so web and native cost the same. */
public class LocationThrottleTest {
    static LocationThrottle.Fix fix(double lat, double lng, double acc, long at) {
        return new LocationThrottle.Fix(lat, lng, acc, at);
    }

    @Test public void sendsFirstFixAndDropsInvalid() {
        assertTrue(LocationThrottle.shouldSend(null, fix(12.9, 77.6, 10, 0), 0));
        assertFalse(LocationThrottle.shouldSend(null, fix(200, 77.6, 10, 0), 0));
    }

    @Test public void minimumIntervalEvenAfterMoving() {
        LocationThrottle.Fix last = fix(12.9, 77.6, 10, 0);
        assertFalse(LocationThrottle.shouldSend(last, fix(12.91, 77.6, 10, 0), 4_000));
        assertTrue(LocationThrottle.shouldSend(last, fix(12.91, 77.6, 10, 0), 6_000));
    }

    @Test public void jitterIsIgnoredButHeartbeatIsSent() {
        LocationThrottle.Fix last = fix(12.9, 77.6, 10, 0);
        assertFalse(LocationThrottle.shouldSend(last, fix(12.90003, 77.6, 10, 0), 30_000));
        assertTrue(LocationThrottle.shouldSend(last, fix(12.9, 77.6, 10, 0), 60_000));
    }

    @Test public void bigAccuracyGainIsSent() {
        LocationThrottle.Fix last = fix(12.9, 77.6, 800, 0);
        assertTrue(LocationThrottle.shouldSend(last, fix(12.9, 77.6, 15, 0), 10_000));
        assertFalse(LocationThrottle.shouldSend(fix(12.9, 77.6, Double.NaN, 0), fix(12.9, 77.6, 15, 0), 10_000));
    }

    @Test public void tenMinutesStandingStillIsAboutTenWrites() {
        LocationThrottle.Fix last = null;
        int writes = 0;
        for (long t = 0; t < 600_000; t += 1_000) {
            LocationThrottle.Fix f = fix(12.9, 77.6, 10, t);
            if (LocationThrottle.shouldSend(last, f, t)) { writes++; last = f; }
        }
        assertTrue("writes=" + writes, writes >= 10 && writes <= 11);
    }

    @Test public void backoffDoublesAndCaps() {
        assertEquals(0, LocationThrottle.backoffMs(0));
        assertEquals(5_000, LocationThrottle.backoffMs(1));
        assertEquals(10_000, LocationThrottle.backoffMs(2));
        assertEquals(40_000, LocationThrottle.backoffMs(4));
        assertEquals(60_000, LocationThrottle.backoffMs(5));
        assertEquals(60_000, LocationThrottle.backoffMs(50));
    }

    @Test public void distanceIsRoughlyRight() {
        double d = LocationThrottle.distanceMeters(12.9716, 77.5946, 12.9816, 77.5946);
        assertEquals(1112, d, 5);
    }
}
