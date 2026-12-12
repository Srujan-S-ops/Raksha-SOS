package com.raksha.sos.emergency;

import static org.junit.Assert.*;

import org.junit.Test;

/** Keys the durable settings store accepts: the app's own keys only, nothing path-like. */
public class SettingsPluginTest {
    @Test
    public void acceptsAppKeys() {
        assertTrue(SettingsPlugin.validKey("raksha-theme"));
        assertTrue(SettingsPlugin.validKey("pins:abcDEF123"));
        assertTrue(SettingsPlugin.validKey("pinFails:abc"));
        assertTrue(SettingsPlugin.validKey("appLock:abc"));
        assertTrue(SettingsPlugin.validKey("persist:migrated"));
    }

    @Test
    public void rejectsBadKeys() {
        assertFalse(SettingsPlugin.validKey(null));
        assertFalse(SettingsPlugin.validKey(""));
        assertFalse(SettingsPlugin.validKey("../etc"));
        assertFalse(SettingsPlugin.validKey("a b"));
        assertFalse(SettingsPlugin.validKey("x".repeat(101)));
        assertTrue(SettingsPlugin.validKey("x".repeat(100)));
    }
}
