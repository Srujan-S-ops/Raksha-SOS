package com.raksha.sos;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;

import androidx.core.view.WindowCompat;

import com.getcapacitor.BridgeActivity;
import com.raksha.sos.emergency.EmergencyPlugin;
import com.raksha.sos.emergency.SettingsPlugin;
import com.raksha.sos.security.DeviceAuthPlugin;
import com.raksha.sos.security.PinKeyPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-local plugins (native emergency service, durable settings); registered before the bridge starts.
        registerPlugin(EmergencyPlugin.class);
        registerPlugin(SettingsPlugin.class);
        registerPlugin(DeviceAuthPlugin.class);
        registerPlugin(PinKeyPlugin.class);
        super.onCreate(savedInstanceState);
        drawBehindSystemBars();
    }

    /**
     * Edge-to-edge on every Android version, as Android 15+ already enforces. Capacitor's SystemBars plugin
     * passes the bar sizes to the page as --safe-area-inset-* and the page pads itself; if the window also
     * stopped at the bars (the default before Android 15), that space was counted twice and the bars kept
     * the phone's light/dark colour instead of the app's chosen theme. With transparent bars the page's own
     * background shows through, and the icon colour is set from the app theme (lib/theme.ts).
     */
    private void drawBehindSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        // Before Android 8.1 navigation-bar icons are always white, so a clear bar over the light
        // theme would hide the back/home buttons. Those versions keep a translucent dark bar.
        getWindow().setNavigationBarColor(
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1 ? Color.TRANSPARENT : Color.argb(0x66, 0, 0, 0));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // No grey scrim behind the gesture bar; the page keeps its own padding clear of it.
            getWindow().setNavigationBarContrastEnforced(false);
        }
    }
}
