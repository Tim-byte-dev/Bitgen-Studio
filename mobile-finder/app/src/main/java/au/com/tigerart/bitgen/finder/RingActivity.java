package au.com.tigerart.bitgen.finder;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** bitGen Finder (3.402.0) - the full screen while it rings: one big STOP (over the lock screen) */
public class RingActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER); l.setBackgroundColor(Color.rgb(20, 17, 14));
        TextView t = new TextView(this); t.setText("🔔 bitGen is looking for this phone"); t.setTextColor(Color.WHITE); t.setTextSize(22); t.setGravity(Gravity.CENTER); t.setPadding(40, 40, 40, 60);
        Button s = new Button(this); s.setText("STOP"); s.setTextSize(34); s.setBackgroundColor(Color.rgb(245, 158, 44)); s.setTextColor(Color.rgb(26, 18, 6)); s.setPadding(80, 50, 80, 50);
        s.setOnClickListener(v -> { Ringer.stop(this, true); finish(); });
        l.addView(t); l.addView(s); setContentView(l);
    }
}
