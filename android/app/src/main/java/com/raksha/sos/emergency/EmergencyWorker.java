package com.raksha.sos.emergency;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONException;

import java.util.concurrent.TimeUnit;

/**
 * Deferrable follow-up work that must eventually reach the server but is not time-critical:
 * delivering a "stopped" status, a "phone restarted" notice, or retrying a missed-check-in SOS that
 * couldn't be sent when the alarm fired. Time-critical work (the live location itself, the safe-walk
 * alarm) never waits on WorkManager: its timing isn't guaranteed. The server-side safe-walk check is
 * the backstop if this phone never gets a connection.
 */
public class EmergencyWorker extends Worker {
    static final String KIND = "kind";
    static final String KIND_STOP = "stop";
    static final String KIND_WALK_FIRE = "walk_fire";
    static final String KIND_NOTICE = "notice";
    static final String TEXT = "text";
    static final String MSG_ID = "msgId";

    public EmergencyWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    private static Constraints online() {
        return new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
    }

    static void enqueueStop(Context c) {
        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(EmergencyWorker.class)
                .setConstraints(online())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .setInputData(new Data.Builder().putString(KIND, KIND_STOP).build())
                .build();
        WorkManager.getInstance(c).enqueueUniqueWork("raksha_stop", ExistingWorkPolicy.REPLACE, req);
    }

    static void enqueueWalkFire(Context c) {
        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(EmergencyWorker.class)
                .setConstraints(online())
                .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
                .setInputData(new Data.Builder().putString(KIND, KIND_WALK_FIRE).build())
                .build();
        WorkManager.getInstance(c).enqueueUniqueWork("raksha_walk_fire", ExistingWorkPolicy.KEEP, req);
    }

    static void enqueueNotice(Context c, String msgId, String text) {
        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(EmergencyWorker.class)
                .setConstraints(online())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .setInputData(new Data.Builder().putString(KIND, KIND_NOTICE).putString(MSG_ID, msgId).putString(TEXT, text).build())
                .build();
        WorkManager.getInstance(c).enqueueUniqueWork("raksha_notice_" + msgId, ExistingWorkPolicy.KEEP, req);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        String kind = getInputData().getString(KIND);
        if (KIND_STOP.equals(kind)) {
            Session p = EmergencyStore.pendingStop(c);
            if (p == null) return Result.success();
            return StopDelivery.deliver(c, p, null) ? Result.success() : Result.retry();
        }
        if (KIND_WALK_FIRE.equals(kind)) {
            return WalkFire.run(c) == WalkFire.Outcome.RETRY && getRunAttemptCount() < 20 ? Result.retry() : Result.success();
        }
        if (KIND_NOTICE.equals(kind)) {
            Session s = EmergencyStore.session(c);
            String msgId = getInputData().getString(MSG_ID);
            String text = getInputData().getString(TEXT);
            if (s == null || msgId == null || text == null) return Result.success();
            FirebaseRest rest = StopDelivery.client(c, s.uid, s.mode);
            if (rest == null) return Result.success();
            boolean retry = false;
            for (String contact : s.contacts) {
                try {
                    FirebaseRest.Result r = rest.write("PUT", "users/" + contact + "/messages/" + msgId,
                            AlertPayloads.message(msgId, s.uid, s.senderName, text, "alert", s.level), System.currentTimeMillis());
                    if (r == FirebaseRest.Result.RETRY) retry = true;
                } catch (JSONException ignored) { }
            }
            // Messages can't be overwritten (rules), so a retry only fills in contacts that were missed.
            return retry && getRunAttemptCount() < 10 ? Result.retry() : Result.success();
        }
        return Result.success();
    }
}
