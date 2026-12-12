package com.raksha.sos.emergency;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Map;
import java.util.regex.Pattern;

/**
 * Durable app settings (theme, Safety PIN hashes, app-lock choice, wrong-PIN counter).
 *
 * The WebView's localStorage is written to disk lazily, so a phone that kills apps hard when they are
 * swiped away can lose a change made seconds earlier (a reset theme, or a PIN that silently disappears).
 * These values are written with commit(), which returns only after the data is on disk.
 * App-private storage, excluded from backup and device transfer.
 */
@CapacitorPlugin(name = "RakshaSettings")
public class SettingsPlugin extends Plugin {
    private static final String PREFS = "raksha_settings";
    private static final Pattern KEY = Pattern.compile("^[A-Za-z0-9:_-]{1,100}$");
    private static final int MAX_VALUE = 4000;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean validKey(String key) {
        return key != null && KEY.matcher(key).matches();
    }

    @PluginMethod
    public void set(PluginCall call) {
        String key = call.getString("key");
        String value = call.getString("value");
        if (!validKey(key) || value == null || value.length() > MAX_VALUE) {
            call.reject("bad_argument");
            return;
        }
        boolean ok = prefs().edit().putString(key, value).commit();
        if (ok) call.resolve(); else call.reject("write_failed");
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String key = call.getString("key");
        if (!validKey(key)) {
            call.reject("bad_argument");
            return;
        }
        boolean ok = prefs().edit().remove(key).commit();
        if (ok) call.resolve(); else call.reject("write_failed");
    }

    @PluginMethod
    public void getAll(PluginCall call) {
        JSObject values = new JSObject();
        for (Map.Entry<String, ?> e : prefs().getAll().entrySet()) {
            if (e.getValue() instanceof String) values.put(e.getKey(), (String) e.getValue());
        }
        JSObject out = new JSObject();
        out.put("values", values);
        call.resolve(out);
    }
}
