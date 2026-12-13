package com.raksha.sos.security;

import android.os.Build;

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

/**
 * The phone's own identity check: fingerprint, face, or the screen-lock PIN, pattern or password,
 * shown by Android's BiometricPrompt. Raksha never sees the fingerprint or the screen-lock code;
 * Android only reports whether the check passed.
 *
 * Outcomes: "ok"; "cancelled" (the person closed the prompt, so the action stops); "unavailable"
 * (no screen lock, no sensor, or the check can't run now: the app falls back to its own Safety PIN
 * or the account password, so there is always a secret to prove).
 */
@CapacitorPlugin(name = "RakshaDeviceAuth")
public class DeviceAuthPlugin extends Plugin {

    /** Strong biometrics combined with the screen lock is only supported from Android 11. */
    private static int authenticators() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ? BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.DEVICE_CREDENTIAL
            : BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
    }

    private boolean canAuthenticate() {
        return BiometricManager.from(getContext()).canAuthenticate(authenticators()) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    private static JSObject outcome(String value) {
        JSObject o = new JSObject();
        o.put("outcome", value);
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", canAuthenticate());
        r.put("biometric", BiometricManager.from(getContext())
            .canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(r);
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        if (!canAuthenticate()) {
            call.resolve(outcome("unavailable"));
            return;
        }
        String title = call.getString("title", "Confirm it's you");
        String subtitle = call.getString("subtitle", "");
        FragmentActivity activity = getActivity();
        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(activity, ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        call.resolve(outcome("ok"));
                    }

                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence message) {
                        boolean closedByPerson = code == BiometricPrompt.ERROR_USER_CANCELED
                            || code == BiometricPrompt.ERROR_NEGATIVE_BUTTON
                            || code == BiometricPrompt.ERROR_CANCELED;
                        call.resolve(outcome(closedByPerson ? "cancelled" : "unavailable"));
                    }
                    // onAuthenticationFailed (a finger not recognised): the prompt stays open for another try.
                });
            BiometricPrompt.PromptInfo.Builder info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setAllowedAuthenticators(authenticators());
            if (!subtitle.isEmpty()) info.setSubtitle(subtitle);
            prompt.authenticate(info.build());
        });
    }
}
