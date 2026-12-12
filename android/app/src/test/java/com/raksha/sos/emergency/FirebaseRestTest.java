package com.raksha.sos.emergency;

import static org.junit.Assert.*;

import org.json.JSONObject;
import org.junit.Test;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

/** FirebaseRest with a scripted transport: token exchange, result classification, token rotation. */
public class FirebaseRestTest {
    static final String UID = ValidationTest.UID;
    final Endpoints prod = Endpoints.forMode("production", false);

    static final class Script implements FirebaseRest.Transport {
        final Deque<Object> answers = new ArrayDeque<>();
        final List<String> calls = new ArrayList<>();
        Script then(int code, String body) { answers.add(new FirebaseRest.Response(code, body)); return this; }
        Script fail() { answers.add(new IOException("offline")); return this; }
        @Override public FirebaseRest.Response send(String method, String url, String ct, String body) throws IOException {
            calls.add(method + " " + url);
            Object a = answers.poll();
            if (a == null) throw new AssertionError("unexpected call " + url);
            if (a instanceof IOException) throw (IOException) a;
            return (FirebaseRest.Response) a;
        }
    }

    static String token(String uid, String rt) {
        return "{\"id_token\":\"ID\",\"user_id\":\"" + uid + "\",\"expires_in\":\"3600\",\"refresh_token\":\"" + rt + "\"}";
    }

    FirebaseRest client(Script s, List<String> rotated) {
        return new FirebaseRest(prod, s, UID, "refresh-token-0123456789", rotated::add);
    }

    @Test public void exchangesTokenOnceThenWrites() {
        Script s = new Script().then(200, token(UID, "refresh-token-0123456789")).then(200, "{}").then(200, "{}");
        FirebaseRest r = client(s, new ArrayList<>());
        assertEquals(FirebaseRest.Result.OK, r.write("PUT", "users/x/loc", new JSONObject(), 0));
        assertEquals(FirebaseRest.Result.OK, r.write("PUT", "users/x/loc", new JSONObject(), 1000));
        assertEquals(3, s.calls.size());
        assertTrue(s.calls.get(0).startsWith("POST https://securetoken.googleapis.com/v1/token?key="));
        assertTrue(s.calls.get(1).contains("auth=ID"));
    }

    @Test public void patchUsesPostWithOverride() {
        Script s = new Script().then(200, token(UID, "x-rotated-refresh-token")).then(200, "{}");
        client(s, new ArrayList<>()).write("PATCH", "users/x/a", new JSONObject(), 0);
        assertTrue(s.calls.get(1).startsWith("POST "));
        assertTrue(s.calls.get(1).endsWith("&x-http-method-override=PATCH"));
    }

    @Test public void rotatedRefreshTokenIsHandedBackForStorage() {
        List<String> rotated = new ArrayList<>();
        Script s = new Script().then(200, token(UID, "new-refresh-token-abcdefgh")).then(200, "{}");
        client(s, rotated).write("PUT", "p", new JSONObject(), 0);
        assertEquals(1, rotated.size());
        assertEquals("new-refresh-token-abcdefgh", rotated.get(0));
    }

    @Test public void permissionDeniedIsDeniedNotSignedOut() {
        // The database answers a rules refusal with 401 "Permission denied".
        Script s = new Script().then(200, token(UID, "r")).then(401, "{\"error\":\"Permission denied\"}");
        assertEquals(FirebaseRest.Result.DENIED, client(s, new ArrayList<>()).write("PUT", "p", new JSONObject(), 0));
    }

    @Test public void expiredIdTokenIsRefreshedOnce() {
        Script s = new Script().then(200, token(UID, "r"))
                .then(401, "{\"error\":\"Auth token is expired\"}")
                .then(200, token(UID, "r")).then(200, "{}");
        assertEquals(FirebaseRest.Result.OK, client(s, new ArrayList<>()).write("PUT", "p", new JSONObject(), 0));
        assertEquals(4, s.calls.size());
    }

    @Test public void revokedSessionIsSignedOut() {
        Script s = new Script().then(400, "{\"error\":{\"message\":\"TOKEN_EXPIRED\"}}");
        FirebaseRest r = client(s, new ArrayList<>());
        assertEquals(FirebaseRest.Result.SIGNED_OUT, r.write("PUT", "p", new JSONObject(), 0));
        assertTrue(r.isSignedOut());
        // No further network calls once signed out.
        assertEquals(FirebaseRest.Result.SIGNED_OUT, r.write("PUT", "p", new JSONObject(), 0));
        assertEquals(1, s.calls.size());
    }

    @Test public void tokenForAnotherUserIsRefused() {
        Script s = new Script().then(200, token(ValidationTest.OTHER, "r"));
        assertEquals(FirebaseRest.Result.SIGNED_OUT, client(s, new ArrayList<>()).write("PUT", "p", new JSONObject(), 0));
    }

    @Test public void offlineAndServerErrorsAreRetried() {
        assertEquals(FirebaseRest.Result.RETRY, client(new Script().fail(), new ArrayList<>()).write("PUT", "p", new JSONObject(), 0));
        Script s = new Script().then(200, token(UID, "r")).then(503, "").fail();
        FirebaseRest r = client(s, new ArrayList<>());
        assertEquals(FirebaseRest.Result.RETRY, r.write("PUT", "p", new JSONObject(), 0));
        assertEquals(FirebaseRest.Result.RETRY, r.write("PUT", "p", new JSONObject(), 0));
        assertFalse(r.isSignedOut());
    }

    @Test public void invalidDataIsNotRetried() {
        Script s = new Script().then(200, token(UID, "r")).then(400, "{\"error\":\"Invalid data; couldn't parse JSON object\"}");
        assertEquals(FirebaseRest.Result.DENIED, client(s, new ArrayList<>()).write("PUT", "p", new JSONObject(), 0));
    }
}
