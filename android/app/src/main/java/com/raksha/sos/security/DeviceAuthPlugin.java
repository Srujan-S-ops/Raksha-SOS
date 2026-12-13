package com.raksha.sos.security;

import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

/**
 * Proves it's the phone's owner with a fingerprint or face, through Android's BiometricPrompt.
 * Raksha never sees the fingerprint or face; Android only reports whether the check passed.
 *
 * Only "strong" biometrics, never the phone's own PIN, pattern or password: someone who knows the
 * phone's PIN must still need the Safety PIN. And someone who knows it could enrol their own finger,
 * so the check is tied to a hardware key created when the owner switches this on (enroll). Android
 * destroys that key as soon as a fingerprint or face is added, and the check then reports "changed".
 *
 * Outcomes: "ok"; "cancelled" (the person closed the prompt, so the action stops); "unavailable"
 * (no fingerprint or face, the person chose the Safety PIN button, or the check can't run now: the
 * app asks for the Safety PIN or the account password); "changed" (see above; the app switches the
 * option off).
 */
@CapacitorPlugin(name = "RakshaDeviceAuth")
public class DeviceAuthPlugin extends Plugin {

    private static final String KEY_ALIAS = "raksha_device_unlock";
    private static final String STORE = "AndroidKeyStore";
    private static final int STRONG = BiometricManager.Authenticators.BIOMETRIC_STRONG;

    private boolean canAuthenticate() {
        return BiometricManager.from(getContext()).canAuthenticate(STRONG) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    private static JSObject outcome(String value) {
        JSObject o = new JSObject();
        o.put("outcome", value);
        return o;
    }

    private static KeyStore keyStore() throws Exception {
        KeyStore ks = KeyStore.getInstance(STORE);
        ks.load(null);
        return ks;
    }

    private static Cipher newCipher() throws Exception {
        return Cipher.getInstance(KeyProperties.KEY_ALGORITHM_AES + "/" + KeyProperties.BLOCK_MODE_CBC + "/"
            + KeyProperties.ENCRYPTION_PADDING_PKCS7);
    }

    /** A new key usable only after a strong biometric check, destroyed when a fingerprint or face is added. */
    private static void createKey() throws Exception {
        KeyGenParameterSpec.Builder spec = new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_CBC)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_PKCS7)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            spec.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        }
        KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
        gen.init(spec.build());
        gen.generateKey();
    }

    private static void deleteKey() {
        try { keyStore().deleteEntry(KEY_ALIAS); } catch (Exception ignored) { /* nothing stored */ }
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", canAuthenticate());
        call.resolve(r);
    }

    /** Switching the option on: (re)creates the key for the fingerprints and faces enrolled now. */
    @PluginMethod
    public void enroll(PluginCall call) {
        JSObject r = new JSObject();
        boolean ok = false;
        if (canAuthenticate()) {
            try {
                deleteKey();
                createKey();
                ok = true;
            } catch (Exception e) {
                deleteKey();
            }
        }
        r.put("ok", ok);
        call.resolve(r);
    }

    @PluginMethod
    public void forget(PluginCall call) {
        deleteKey();
        call.resolve();
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        if (!canAuthenticate()) {
            call.resolve(outcome("unavailable"));
            return;
        }
        Cipher cipher;
        try {
            SecretKey key = (SecretKey) keyStore().getKey(KEY_ALIAS, null);
            if (key == null) {
                // Never switched on on this phone (or removed): treat like a change, so the app asks again.
                call.resolve(outcome("changed"));
                return;
            }
            cipher = newCipher();
            cipher.init(Cipher.ENCRYPT_MODE, key);
        } catch (KeyPermanentlyInvalidatedException e) {
            deleteKey();
            call.resolve(outcome("changed"));
            return;
        } catch (Exception e) {
            call.resolve(outcome("unavailable"));
            return;
        }

        String title = call.getString("title", "Confirm it's you");
        String subtitle = call.getString("subtitle", "");
        String fallback = call.getString("fallback", "Use Safety PIN");
        final Cipher locked = cipher;
        FragmentActivity activity = getActivity();
        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(activity, ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        // Use the key once: this only works if Android unlocked it with an enrolled biometric.
                        try {
                            BiometricPrompt.CryptoObject c = result.getCryptoObject();
                            if (c == null || c.getCipher() == null) throw new IllegalStateException("no cipher");
                            c.getCipher().doFinal(new byte[] { 1 });
                            call.resolve(outcome("ok"));
                        } catch (Exception e) {
                            call.resolve(outcome("unavailable"));
                        }
                    }

                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence message) {
                        boolean closedByPerson = code == BiometricPrompt.ERROR_USER_CANCELED
                            || code == BiometricPrompt.ERROR_CANCELED;
                        // The button below the prompt ("Use Safety PIN"): fall back, don't stop.
                        call.resolve(outcome(closedByPerson ? "cancelled" : "unavailable"));
                    }
                    // onAuthenticationFailed (a finger not recognised): the prompt stays open for another try.
                });
            BiometricPrompt.PromptInfo.Builder info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setNegativeButtonText(fallback)
                .setAllowedAuthenticators(STRONG);
            if (!subtitle.isEmpty()) info.setSubtitle(subtitle);
            prompt.authenticate(info.build(), new BiometricPrompt.CryptoObject(locked));
        });
    }
}
