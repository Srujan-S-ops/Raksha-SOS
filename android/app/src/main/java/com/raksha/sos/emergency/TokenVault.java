package com.raksha.sos.emergency;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Holds the user's Firebase refresh token while a safety session (SOS or safe walk) is active, so the
 * native layer can keep writing after Android suspends the web view. Encrypted with an AES-GCM key
 * that lives in the Android Keystore and never leaves it. Cleared as soon as no session needs it.
 *
 * For comparison: the web SDK inside the app already keeps the same token, unencrypted, in the
 * web view's private storage. This copy adds no new exposure and is kept for less time.
 */
public final class TokenVault {
    private static final String ALIAS = "raksha_session_key";
    private static final String PREFS = "raksha_emergency_secure";
    private static final String KEY = "rt";
    private static final String KEY_UID = "uid";

    private TokenVault() {}

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return g.generateKey();
    }

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized boolean save(Context c, String uid, String refreshToken) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = cipher.getIV();
            byte[] ct = cipher.doFinal(refreshToken.getBytes(StandardCharsets.UTF_8));
            byte[] all = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, all, 0, iv.length);
            System.arraycopy(ct, 0, all, iv.length, ct.length);
            return prefs(c).edit().putString(KEY, Base64.encodeToString(all, Base64.NO_WRAP)).putString(KEY_UID, uid).commit();
        } catch (Exception e) {
            return false;
        }
    }

    /** The stored token, only if it belongs to `uid`. */
    public static synchronized String load(Context c, String uid) {
        SharedPreferences p = prefs(c);
        String b64 = p.getString(KEY, null);
        if (b64 == null || uid == null || !uid.equals(p.getString(KEY_UID, null))) return null;
        try {
            byte[] all = Base64.decode(b64, Base64.NO_WRAP);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, 12));
            return new String(cipher.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) {
            clear(c);
            return null;
        }
    }

    public static synchronized void clear(Context c) {
        prefs(c).edit().clear().commit();
    }
}
