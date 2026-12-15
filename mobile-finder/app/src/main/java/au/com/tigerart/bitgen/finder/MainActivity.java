package au.com.tigerart.bitgen.finder;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.InputType;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * bitGen Finder (3.402.0) - its only screen. NOT PAIRED: the PC's address + the 6-digit code from bitGen Studio ▸ 📱 Phone ▸ ＋ 📟 Finder
 * phone (on the same Wi-Fi), a name -> Pair. PAIRED: what it last told the PC (when, how: Wi-Fi / tunnel / relay, or the error), "Share
 * where this phone is" (off = the PC forgets it), the permissions Android needs (location ALL THE TIME, notifications, no battery
 * limit), Report now, Unpair. No libraries - the views are made here.
 */
public class MainActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private LinearLayout root;
    private TextView status;
    private final Runnable refresh = new Runnable() { public void run() { paintStatus(); ui.postDelayed(this, 5000); } };

    @Override protected void onCreate(Bundle b) { super.onCreate(b); }
    @Override protected void onResume() { super.onResume(); build(); ui.post(refresh); }
    @Override protected void onPause() { super.onPause(); ui.removeCallbacks(refresh); }

    private TextView text(String s, float size, int color) { TextView t = new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color); t.setPadding(0, 12, 0, 12); return t; }
    private Button button(String s, View.OnClickListener l) { Button x = new Button(this); x.setText(s); x.setAllCaps(false); x.setOnClickListener(l); return x; }
    private EditText field(String hint, int type, String value) { EditText e = new EditText(this); e.setHint(hint); e.setInputType(type); e.setText(value); e.setTextColor(Color.WHITE); e.setHintTextColor(Color.GRAY); return e; }

    private void build() {
        ScrollView sv = new ScrollView(this); sv.setBackgroundColor(Color.rgb(20, 17, 14));
        root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setPadding(48, 64, 48, 48);
        sv.addView(root); setContentView(sv);
        root.addView(text("📟 bitGen Finder", 26, Color.rgb(245, 158, 44)));
        Store st = new Store(this);
        if (!st.paired()) buildPair(st); else buildPaired(st);
    }

    private void buildPair(Store st) {
        root.addView(text("Lets your bitGen Studio PC (and the bitGen app on your other phone) see where this phone is and ring it - even in silent mode.\n\n"
            + "On the PC: 📱 Phone ▸ ＋ 📟 Finder phone. Type what it shows - this phone must be on the same Wi-Fi as the PC.", 15, Color.LTGRAY));
        final EditText host = field("the PC's address, e.g. 192.168.1.20:8311", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI, "");
        final EditText code = field("the 6-digit code", InputType.TYPE_CLASS_NUMBER, "");
        final EditText name = field("a name for this phone", InputType.TYPE_CLASS_TEXT, Build.MANUFACTURER + " " + Build.MODEL);
        final TextView msg = text("", 14, Color.rgb(255, 138, 128));
        root.addView(host); root.addView(code); root.addView(name);
        root.addView(button("Pair with the PC", v -> {
            final String h = host.getText().toString().trim(), c = code.getText().toString().trim(), n = name.getText().toString().trim();
            msg.setTextColor(Color.LTGRAY); msg.setText("Pairing…");
            new Thread(() -> {
                try {
                    Map<String, Object> j = Link.claim(h, c, n, Build.MANUFACTURER + " " + Build.MODEL);
                    Link.Cfg cfg = new Link.Cfg(); cfg.host = h; cfg.id = Json.getStr(j, "id"); cfg.secret = Json.getStr(j, "secret"); cfg.rk = Json.getStr(j, "rk");
                    Link.takeAway(cfg, Json.getObj(j, "away"));
                    st.saveCfg(cfg); st.setName(Json.getStr(j, "name").isEmpty() ? n : Json.getStr(j, "name")); st.setSharing(true);
                    ui.post(() -> { askPermissions(); FinderService.start(this); build(); });
                } catch (Exception e) { ui.post(() -> { msg.setTextColor(Color.rgb(255, 138, 128)); msg.setText("Not paired: " + e.getMessage()); }); }
            }).start();
        }));
        root.addView(msg);
    }

    private void buildPaired(Store st) {
        Link.Cfg c = st.cfg();
        root.addView(text("\"" + st.name() + "\" (" + c.id + ") - paired with " + c.host + (c.awayMode.isEmpty() ? " (Wi-Fi only - turn on the relay or Cloudflare in bitGen Studio for away)" : " + " + c.awayMode + " away from home"), 15, Color.LTGRAY));
        status = text("", 15, Color.WHITE); root.addView(status);
        Switch sh = new Switch(this); sh.setText("Share where this phone is"); sh.setTextColor(Color.WHITE); sh.setChecked(st.sharing()); sh.setPadding(0, 16, 0, 16);
        sh.setOnCheckedChangeListener((v, on) -> { st.setSharing(on); FinderService.kick(this); });
        root.addView(sh);
        List<String> need = missing();
        if (!need.isEmpty()) {
            root.addView(text("Android still needs: " + String.join(", ", need), 14, Color.rgb(245, 158, 44)));
            root.addView(button("Allow…", v -> askPermissions()));
        }
        root.addView(button("Keep it running (no battery limit)", v -> { try { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (Exception e) { openAppSettings(); } }));
        root.addView(button("Report now", v -> { FinderService.start(this); FinderService.kick(this); }));
        root.addView(button("Unpair", v -> { FinderService.stopIt(this); Ringer.stop(this, false); st.unpair(); build(); }));
        FinderService.start(this);
    }

    private void paintStatus() {
        if (status == null) return;
        Store st = new Store(this);
        if (!st.paired()) return;
        long at = st.lastAt();
        String when = at == 0 ? "not yet" : ago(System.currentTimeMillis() - at);
        String err = st.lastErr();
        status.setText(err.isEmpty() ? "✓ Told the PC " + when + (st.lastVia().isEmpty() ? "" : " (" + st.lastVia() + ")") + (Ringer.ringing() ? "\n🔔 Ringing" : "")
            : "⚠ " + when + ": " + err);
        status.setTextColor(err.isEmpty() ? Color.rgb(108, 192, 112) : Color.rgb(255, 138, 128));
    }
    static String ago(long ms) { long s = ms / 1000; return s < 60 ? "just now" : s < 3600 ? (s / 60) + " min ago" : (s / 3600) + " h ago"; }

    private List<String> missing() {
        List<String> m = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) m.add("location");
        else if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) m.add("location \"Allow all the time\"");
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) m.add("notifications");
        return m;
    }
    /** location first, then "all the time" (Android 11+ sends you to the app's settings for that), then notifications */
    private void askPermissions() {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, 1); return;
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 2); return;
        }
        if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            if (Build.VERSION.SDK_INT >= 30) openAppSettings(); else requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, 3);
        }
    }
    private void openAppSettings() { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) { super.onRequestPermissionsResult(code, p, r); FinderService.start(this); FinderService.kick(this); build(); if (code < 3 && r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) ui.postDelayed(this::askPermissions, 400); }   // the next one only after a yes - never a loop
}
