package com.raksha.sos;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.raksha.sos.emergency.EmergencyPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-local plugin (native emergency service); must be registered before the bridge starts.
        registerPlugin(EmergencyPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
