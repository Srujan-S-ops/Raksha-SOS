package com.raksha.sos.security;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.security.KeyStore;
import java.util.regex.Pattern;

import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;

/**
 * Binds the stored Safety PIN to this phone (lib/pin.ts). The web layer derives a slow PBKDF2 hash of
 * the PIN and sends it here; this returns an HMAC-SHA-256 of it under a key generated inside the Android
 * Keystore. The key can be used but never read out, so a copy of the stored PIN value taken off the
 * phone can't be checked against guesses anywhere else.
 *
 * The key needs no fingerprint or screen unlock (the PIN must work on the lock screen and during an
 * alert), and is not backed up. If Android ever loses it, the stored PIN stops matching and the person
 * resets it with their account password ("Forgot PIN"); SOS and Call 112 never need the PIN.
 */
@CapacitorPlugin(name = "RakshaPinKey")
public class PinKeyPlugin extends Plugin {

    private static final String ALIAS = "raksha_pin_mac";
    private static final Pattern HEX = Pattern.compile("^[0-9a-f]{2,256}$");

    static boolean validInput(String hex) {
        return hex != null && hex.length() % 2 == 0 && HEX.matcher(hex).matches();
    }

    private static synchronized SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN).build());
        return g.generateKey();
    }

    static String toHex(byte[] b) {
        StringBuilder s = new StringBuilder(b.length * 2);
        for (byte x : b) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }

    static byte[] fromHex(String h) {
        byte[] out = new byte[h.length() / 2];
        for (int i = 0; i < out.length; i++) out[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16);
        return out;
    }

    @PluginMethod
    public void mac(PluginCall call) {
        String data = call.getString("data");
        if (!validInput(data)) {
            call.reject("bad_argument");
            return;
        }
        try {
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(key());
            call.resolve(new JSObject().put("mac", toHex(m.doFinal(fromHex(data)))));
        } catch (Exception e) {
            call.reject("unavailable");
        }
    }
}
