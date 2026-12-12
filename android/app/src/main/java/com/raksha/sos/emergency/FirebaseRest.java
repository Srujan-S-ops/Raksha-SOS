package com.raksha.sos.emergency;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Minimal Firebase client for the native layer: swaps the user's refresh token for a short-lived ID
 * token (as the web SDK does) and writes to the Realtime Database REST API. Every write still goes
 * through database.rules.json with the user's own identity: the native layer gets no extra power.
 */
public final class FirebaseRest {

    /** What a write's answer means for the caller. */
    public enum Result {
        /** Stored by the server. */
        OK,
        /** Refused by the rules (e.g. the contact removed access): don't retry this target. */
        DENIED,
        /** Network or server trouble: retry later. */
        RETRY,
        /** The session is no longer valid (signed out elsewhere, password changed, account disabled). */
        SIGNED_OUT,
    }

    public static final class Response {
        public final int code;
        public final String body;
        public Response(int code, String body) { this.code = code; this.body = body; }
    }

    public interface Transport {
        Response send(String method, String url, String contentType, String body) throws IOException;
    }

    /** Receives a rotated refresh token so it can be stored again. */
    public interface TokenSink {
        void onRefreshToken(String refreshToken);
    }

    private final Endpoints endpoints;
    private final Transport transport;
    private final String uid;
    private String refreshToken;
    private final TokenSink sink;
    private String idToken;
    private long idTokenExpiresAt;
    private boolean signedOut;

    public FirebaseRest(Endpoints endpoints, Transport transport, String uid, String refreshToken, TokenSink sink) {
        this.endpoints = endpoints;
        this.transport = transport;
        this.uid = uid;
        this.refreshToken = refreshToken;
        this.sink = sink;
    }

    public boolean isSignedOut() { return signedOut; }

    /** Exchanges the refresh token. Returns null on a network problem; sets signedOut if it was refused. */
    synchronized String idToken(long now) throws IOException {
        if (signedOut) return null;
        if (idToken != null && now < idTokenExpiresAt - 60_000) return idToken;
        String form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refreshToken, "UTF-8");
        Response r = transport.send("POST", endpoints.tokenUrl(), "application/x-www-form-urlencoded", form);
        if (r.code == 400 || r.code == 401 || r.code == 403) {
            // TOKEN_EXPIRED, USER_DISABLED, USER_NOT_FOUND, INVALID_REFRESH_TOKEN: only a new sign-in helps.
            signedOut = true;
            return null;
        }
        if (r.code < 200 || r.code >= 300) return null;
        try {
            JSONObject o = new JSONObject(r.body);
            // The token must belong to the user this session was started for.
            if (!uid.equals(o.optString("user_id"))) {
                signedOut = true;
                return null;
            }
            idToken = o.getString("id_token");
            long expiresIn = Long.parseLong(o.optString("expires_in", "3600"));
            idTokenExpiresAt = now + expiresIn * 1000L;
            String rotated = o.optString("refresh_token", null);
            if (rotated != null && !rotated.isEmpty() && !rotated.equals(refreshToken)) {
                refreshToken = rotated;
                if (sink != null) sink.onRefreshToken(rotated);
            }
            return idToken;
        } catch (JSONException | NumberFormatException e) {
            return null;
        }
    }

    /** PUT (replace), PATCH (merge) or DELETE at a database path. */
    public Result write(String method, String path, JSONObject body, long now) {
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String token = idToken(now);
                if (token == null) return signedOut ? Result.SIGNED_OUT : Result.RETRY;
                String url = endpoints.dbUrl(path, token);
                // HttpURLConnection has no PATCH; the database accepts POST with this override.
                String m = "PATCH".equals(method) ? "POST" : method;
                if ("PATCH".equals(method)) url += "&x-http-method-override=PATCH";
                Response r = transport.send(m, url, "application/json", body == null ? null : body.toString());
                Result result = classify(r);
                if (result != null) return result;
                // Token rejected (expired early or revoked): get a fresh one once. If a fresh token is
                // also rejected, the session itself is fine (the exchange worked), so try again later.
                synchronized (this) { idToken = null; }
            } catch (IOException e) {
                return Result.RETRY;
            }
        }
        return Result.RETRY;
    }

    /**
     * The database answers a rules refusal with 401 "Permission denied" (not 403), and an expired or
     * malformed ID token also with 401, so the body tells them apart. Returns null for "token rejected".
     */
    static Result classify(Response r) {
        if (r.code >= 200 && r.code < 300) return Result.OK;
        String body = r.body == null ? "" : r.body.toLowerCase(java.util.Locale.ROOT);
        if (r.code == 401 || r.code == 403) return body.contains("permission denied") ? Result.DENIED : null;
        if (r.code == 400) return Result.DENIED; // invalid data: retrying the same body cannot help
        return Result.RETRY;
    }

    /** Real HTTP. Timeouts are short so a dead network doesn't hold the single writer thread. */
    public static final class HttpTransport implements Transport {
        @Override
        public Response send(String method, String url, String contentType, String body) throws IOException {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            try {
                c.setConnectTimeout(10_000);
                c.setReadTimeout(15_000);
                c.setRequestMethod(method);
                c.setUseCaches(false);
                if (body != null) {
                    c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", contentType);
                    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                    c.setFixedLengthStreamingMode(bytes.length);
                    try (OutputStream os = c.getOutputStream()) { os.write(bytes); }
                }
                int code = c.getResponseCode();
                InputStream is = code >= 400 ? c.getErrorStream() : c.getInputStream();
                String text = "";
                if (is != null) {
                    try (InputStream in = is) {
                        java.io.ByteArrayOutputStream buf = new java.io.ByteArrayOutputStream();
                        byte[] chunk = new byte[4096];
                        int n;
                        while ((n = in.read(chunk)) > 0 && buf.size() < 64 * 1024) buf.write(chunk, 0, n);
                        text = buf.toString("UTF-8");
                    }
                }
                return new Response(code, text);
            } finally {
                c.disconnect();
            }
        }
    }
}
