package com.raksha.sos;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.raksha.sos.emergency.EmergencyPlugin;
import com.raksha.sos.emergency.SettingsPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-local plugins (native emergency service, durable settings); registered before the bridge starts.
        registerPlugin(EmergencyPlugin.class);
        registerPlugin(SettingsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
