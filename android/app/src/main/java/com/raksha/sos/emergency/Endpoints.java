package com.raksha.sos.emergency;

/**
 * Where the native layer may send data. Fixed here, never taken from the web layer, so the stored
 * Firebase session can only ever be sent to Google's token service and Raksha's own database.
 * The emulator endpoints (plain HTTP to this device, forwarded by `adb reverse`) are accepted only in
 * debuggable builds; release builds also block cleartext traffic in the network security config.
 */
public final class Endpoints {
    public static final String MODE_PRODUCTION = "production";
    public static final String MODE_EMULATOR = "emulator";

    /** Public client key (it identifies the project; the database rules protect the data). */
    static final String API_KEY = "AIzaSyC1gg7v1GxmPPc5ZECTF-Kp7oKlwQ26uUg";
    static final String PROD_DB = "https://safety-for-women-762c5-default-rtdb.asia-southeast1.firebasedatabase.app";
    static final String PROD_TOKEN = "https://securetoken.googleapis.com/v1/token";
    static final String EMU_DB = "http://127.0.0.1:9000";
    static final String EMU_NS = "demo-raksha-default-rtdb";
    static final String EMU_TOKEN = "http://127.0.0.1:9099/securetoken.googleapis.com/v1/token";

    public final String mode;
    private final String db;
    private final String token;
    private final String ns;

    private Endpoints(String mode, String db, String token, String ns) {
        this.mode = mode; this.db = db; this.token = token; this.ns = ns;
    }

    /** Returns null for an unknown mode, or for the emulator in a release build. */
    public static Endpoints forMode(String mode, boolean debuggable) {
        if (MODE_PRODUCTION.equals(mode)) return new Endpoints(MODE_PRODUCTION, PROD_DB, PROD_TOKEN, null);
        if (MODE_EMULATOR.equals(mode) && debuggable) return new Endpoints(MODE_EMULATOR, EMU_DB, EMU_TOKEN, EMU_NS);
        return null;
    }

    /** REST URL for a database path (path segments are validated IDs, so no escaping is needed). */
    public String dbUrl(String path, String idToken) {
        StringBuilder b = new StringBuilder(db).append('/').append(path).append(".json?");
        if (ns != null) b.append("ns=").append(ns).append('&');
        b.append("auth=").append(idToken);
        return b.toString();
    }

    public String tokenUrl() {
        return token + "?key=" + API_KEY;
    }
}
