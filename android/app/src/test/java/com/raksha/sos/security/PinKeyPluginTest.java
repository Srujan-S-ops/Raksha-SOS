package com.raksha.sos.security;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class PinKeyPluginTest {
    @Test
    public void acceptsOnlyLowercaseHexOfWholeBytes() {
        assertTrue(PinKeyPlugin.validInput("00ff"));
        assertTrue(PinKeyPlugin.validInput(new String(new char[64]).replace('\0', 'a')));
        assertFalse(PinKeyPlugin.validInput(null));
        assertFalse(PinKeyPlugin.validInput(""));
        assertFalse(PinKeyPlugin.validInput("abc"));
        assertFalse(PinKeyPlugin.validInput("00FF"));
        assertFalse(PinKeyPlugin.validInput("zz"));
        assertFalse(PinKeyPlugin.validInput(new String(new char[258]).replace('\0', 'a')));
    }

    @Test
    public void hexRoundTrips() {
        byte[] b = { 0, 1, (byte) 0x7f, (byte) 0x80, (byte) 0xff };
        assertEquals("00017f80ff", PinKeyPlugin.toHex(b));
        assertArrayEquals(b, PinKeyPlugin.fromHex("00017f80ff"));
    }
}
