package au.com.tigerart.bitgen.finder;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;

/**
 * bitGen Finder (3.402.0) - 🔔 RING: the phone's alarm sound on the ALARM stream at full alarm volume (it plays in silent / vibrate
 * mode - only Do Not Disturb set to "total silence" stops alarms), vibrating, a full-screen STOP over the lock screen (RingActivity) and a
 * notification with ■ Stop. Stops by itself after 5 minutes; the alarm volume is put back. stop(c, tellPc) also tells the PC
 * (POST /api/phone/<id>/ring/stop) so its 🔔 button goes back.
 */
public final class Ringer {
    static final String CH = "finder-ring";
    static final int NOTE = 7;
    private static MediaPlayer player;
    private static int oldVol = -1;
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static final Runnable AUTO_STOP = new Runnable() { public void run() { if (lastCtx != null) stop(lastCtx, true); } };
    private static Context lastCtx;
    private static long stoppedAt = 0;
    /** stopped here less than a minute ago - a check-in that still says "ring" is the PC not knowing yet, not a new ring */
    public static boolean stoppedRecently() { return System.currentTimeMillis() - stoppedAt < 60000; }

    private Ringer() { }
    public static synchronized boolean ringing() { return player != null; }

    public static synchronized void start(Context c0) {
        Context c = c0.getApplicationContext(); lastCtx = c;
        if (player != null) return;
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        try { oldVol = am.getStreamVolume(AudioManager.STREAM_ALARM); am.setStreamVolume(AudioManager.STREAM_ALARM, am.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0); } catch (Exception e) { oldVol = -1; }
        try {
            Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            MediaPlayer p = new MediaPlayer();
            p.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            p.setDataSource(c, u); p.setLooping(true); p.prepare(); p.start();
            player = p;
        } catch (Exception e) { player = new MediaPlayer(); }   // no sound found: it still vibrates and shows STOP
        try {
            Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(VibrationEffect.createWaveform(new long[] { 0, 800, 400 }, 0));
        } catch (Exception e) { /* no vibrator */ }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "Ringing (find this phone)", NotificationManager.IMPORTANCE_HIGH);
            ch.setSound(null, null); nm.createNotificationChannel(ch);
        }
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent full = PendingIntent.getActivity(c, 1, new Intent(c, RingActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), fl);
        PendingIntent stop = PendingIntent.getBroadcast(c, 2, new Intent(c, StopReceiver.class), fl);
        Notification n = new Notification.Builder(c, CH).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("bitGen is looking for this phone")
            .setContentText("Tap STOP when you have it").setCategory(Notification.CATEGORY_ALARM).setOngoing(true).setFullScreenIntent(full, true)
            .addAction(new Notification.Action.Builder(null, "■ Stop", stop).build()).build();
        nm.notify(NOTE, n);
        try { c.startActivity(new Intent(c, RingActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { /* the full-screen notification does it */ }
        H.removeCallbacks(AUTO_STOP); H.postDelayed(AUTO_STOP, 5 * 60 * 1000);
    }

    public static synchronized void stop(Context c0, boolean tellPc) {
        Context c = c0.getApplicationContext();
        H.removeCallbacks(AUTO_STOP);
        if (player != null) { try { player.stop(); } catch (Exception e) { /* not started */ } try { player.release(); } catch (Exception e) { /* gone */ } player = null; }
        try { Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE); if (v != null) v.cancel(); } catch (Exception e) { /* none */ }
        if (oldVol >= 0) { try { ((AudioManager) c.getSystemService(Context.AUDIO_SERVICE)).setStreamVolume(AudioManager.STREAM_ALARM, oldVol, 0); } catch (Exception e) { /* fine */ } oldVol = -1; }
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(NOTE);
        if (tellPc) {
            final Store st = new Store(c);
            new Thread(() -> { try { Link.post(st.cfg(), "/api/phone/" + st.cfg().id + "/ring/stop", "{}"); } catch (Exception e) { /* the next check-in says it */ } }).start();
        }
        stoppedAt = System.currentTimeMillis();
        FinderService.kick(c);   // report again soon - the PC sees it stopped
    }
}
