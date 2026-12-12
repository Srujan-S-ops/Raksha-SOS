package com.raksha.sos.emergency;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONException;

/**
 * Persists the active SOS session and safe walk (app-private storage, excluded from backups by
 * data_extraction_rules.xml), so both survive Android killing the process or the phone restarting.
 */
public final class EmergencyStore {
    private static final String PREFS = "raksha_emergency";
    private static final String SESSION = "session";
    private static final String WALK = "walk";
    private static final String PENDING_STOP = "pendingStop";

    private EmergencyStore() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized Session session(Context c) {
        return Session.fromJson(prefs(c).getString(SESSION, null));
    }

    public static synchronized void saveSession(Context c, Session s) {
        try {
            prefs(c).edit().putString(SESSION, s.toJson().toString()).commit();
        } catch (JSONException ignored) { }
    }

    public static synchronized void clearSession(Context c) {
        prefs(c).edit().remove(SESSION).commit();
    }

    public static synchronized Walk walk(Context c) {
        return Walk.fromJson(prefs(c).getString(WALK, null));
    }

    public static synchronized void saveWalk(Context c, Walk w) {
        try {
            prefs(c).edit().putString(WALK, w.toJson().toString()).commit();
        } catch (JSONException ignored) { }
    }

    public static synchronized void clearWalk(Context c) {
        prefs(c).edit().remove(WALK).commit();
    }

    /** A stop that has not reached every contact yet (delivered later by EmergencyWorker). */
    public static synchronized Session pendingStop(Context c) {
        return Session.fromJson(prefs(c).getString(PENDING_STOP, null));
    }

    public static synchronized void savePendingStop(Context c, Session s) {
        try {
            prefs(c).edit().putString(PENDING_STOP, s.toJson().toString()).commit();
        } catch (JSONException ignored) { }
    }

    public static synchronized void clearPendingStop(Context c) {
        prefs(c).edit().remove(PENDING_STOP).commit();
    }

    /** The refresh token is needed while any of these exist. */
    public static synchronized boolean needsToken(Context c) {
        return session(c) != null || walk(c) != null || pendingStop(c) != null;
    }

    /** Clears the stored session when nothing needs it any more. */
    public static void releaseTokenIfUnused(Context c) {
        if (!needsToken(c)) TokenVault.clear(c);
    }
}
