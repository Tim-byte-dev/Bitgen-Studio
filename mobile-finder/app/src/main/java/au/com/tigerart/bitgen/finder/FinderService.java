package au.com.tigerart.bitgen.finder;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import java.util.Map;

/**
 * bitGen Finder (3.402.0) - THE FINDER ITSELF: a foreground service (its notification "📟 bitGen Finder" always shows - Android's rule
 * for location in the background) that keeps the phone's position from GPS + the network and CHECKS IN with the PC:
 * POST /api/phone/<id>/here {lat, lng, acc, at, battery, charging, bg, sharing, name} -> {ring, every, away?}.
 *   every   the PC says how soon to report again: 60 s normally, 5 s while it rings or 📍 Where now? was asked (then GPS every 5 s too)
 *   ring    -> Ringer (unless STOP was pressed here less than a minute ago - then the stop is sent again)
 *   away    on the Wi-Fi the PC says how to reach it from outside (the relay / the tunnel) - kept for later
 *   sharing off (the switch in the app) -> only "I'm alive", no position - the PC forgets where the phone was
 * A failed check-in tries again in 60 s (2 minutes after five in a row). No AlarmManager: the location updates keep it awake enough.
 */
public class FinderService extends Service {
    static final String CH = "finder-on";
    static final int NOTE = 1;
    private static FinderService self;
    private HandlerThread thread;
    private Handler h;
    private LocationManager lm;
    private Location best;
    private int every = 60, fails = 0;
    private boolean fast = false;
    private final LocationListener ll = new LocationListener() {
        @Override public void onLocationChanged(Location l) { if (better(l, best)) best = l; }
        @Override public void onStatusChanged(String p, int s, Bundle b) { }
        @Override public void onProviderEnabled(String p) { }
        @Override public void onProviderDisabled(String p) { }
    };
    private final Runnable tick = new Runnable() { public void run() { checkIn(); } };

    public static void start(Context c) {
        Intent i = new Intent(c, FinderService.class);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }
    public static void stopIt(Context c) { c.stopService(new Intent(c, FinderService.class)); }
    /** report now (after STOP, a switch, the app opened) */
    public static void kick(Context c) { FinderService s = self; if (s != null && s.h != null) { s.h.removeCallbacks(s.tick); s.h.post(s.tick); } }

    @Override public void onCreate() {
        super.onCreate(); self = this;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CH) == null) nm.createNotificationChannel(new NotificationChannel(CH, "bitGen Finder is on", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CH).setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("📟 bitGen Finder")
            .setContentText("Your PC can find this phone and ring it").setOngoing(true).setContentIntent(open).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(NOTE, n);
        thread = new HandlerThread("finder"); thread.start(); h = new Handler(thread.getLooper());
        lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        listen(false);
        h.post(tick);
    }
    @Override public int onStartCommand(Intent i, int f, int id) { kick(this); return START_STICKY; }
    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onDestroy() {
        self = null;
        try { lm.removeUpdates(ll); } catch (Exception e) { /* none */ }
        if (h != null) h.removeCallbacksAndMessages(null);
        if (thread != null) thread.quitSafely();
        super.onDestroy();
    }

    /** GPS + the network's position: every 30 s / 25 m, or every 5 s while asked / ringing */
    private void listen(boolean quick) {
        fast = quick;
        try { lm.removeUpdates(ll); } catch (Exception e) { /* none */ }
        long ms = quick ? 5000 : 30000; float m = quick ? 0f : 25f;
        for (String p : new String[] { LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER }) {
            try {
                if (!lm.isProviderEnabled(p)) continue;
                lm.requestLocationUpdates(p, ms, m, ll, thread.getLooper());
                Location l = lm.getLastKnownLocation(p); if (better(l, best)) best = l;
            } catch (SecurityException e) { /* location not allowed - the app says so */ } catch (Exception e) { /* no such provider */ }
        }
    }
    /** a newer fix wins, unless it is much less accurate and the older one is under 2 minutes old */
    static boolean better(Location l, Location old) {
        if (l == null) return false; if (old == null) return true;
        long dt = l.getTime() - old.getTime();
        if (dt > 120000) return true; if (dt < -120000) return false;
        return l.getAccuracy() <= old.getAccuracy() + 30 || dt > 30000;
    }

    private void checkIn() {
        Store st = new Store(this);
        if (!st.paired()) { stopSelf(); return; }
        PowerManager.WakeLock wl = null;
        try { wl = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bitgen:finder"); wl.acquire(30000); } catch (Exception e) { wl = null; }
        Link.Cfg cfg = st.cfg();
        StringBuilder b = new StringBuilder("{\"bg\":true,\"name\":").append(Json.str(st.name())).append(",\"sharing\":").append(st.sharing());
        Intent bat = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (bat != null) {
            int lv = bat.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), sc = bat.getIntExtra(BatteryManager.EXTRA_SCALE, 100), pl = bat.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
            if (lv >= 0 && sc > 0) b.append(",\"battery\":").append(Math.round(lv * 100f / sc)).append(",\"charging\":").append(pl != 0);
        }
        if (st.sharing() && best != null) b.append(",\"lat\":").append(best.getLatitude()).append(",\"lng\":").append(best.getLongitude())
            .append(",\"acc\":").append(Math.round(best.getAccuracy())).append(",\"at\":").append(best.getTime());
        b.append('}');
        int next = 60;
        try {
            Link.Res r = Link.post(cfg, "/api/phone/" + cfg.id + "/here", b.toString());
            Map<String, Object> j = Json.parse(r.body);
            if (r.status == 401) { st.lastReport(System.currentTimeMillis(), r.via, "the PC does not know this finder any more - pair it again"); next = 600; }
            else if (!r.ok()) { st.lastReport(System.currentTimeMillis(), r.via, Json.getStr(j, "error").isEmpty() ? "the PC answered " + r.status : Json.getStr(j, "error")); next = 60; }
            else {
                fails = 0;
                st.lastReport(System.currentTimeMillis(), r.via, "");
                if (Link.takeAway(cfg, Json.getObj(j, "away"))) st.saveCfg(cfg);
                every = (int) Math.max(5, Math.min(300, Json.getNum(j, "every", 60)));
                next = every;
                if (Json.getBool(j, "ring")) {
                    if (Ringer.stoppedRecently()) new Thread(() -> { try { Link.post(cfg, "/api/phone/" + cfg.id + "/ring/stop", "{}"); } catch (Exception e) { /* next time */ } }).start();
                    else Ringer.start(this);
                } else if (Ringer.ringing()) Ringer.stop(this, false);    // stopped from the PC / the Fold
                if ((every <= 5) != fast) listen(every <= 5);
            }
        } catch (Exception e) {
            fails++; next = fails >= 5 ? 120 : 60;
            st.lastReport(System.currentTimeMillis(), "", String.valueOf(e.getMessage()));
        } finally { if (wl != null && wl.isHeld()) wl.release(); }
        h.removeCallbacks(tick); h.postDelayed(tick, next * 1000L);
    }
}
