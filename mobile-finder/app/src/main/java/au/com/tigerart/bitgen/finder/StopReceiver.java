package au.com.tigerart.bitgen.finder;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** bitGen Finder (3.402.0) - the ringing notification's ■ Stop: hush it and tell the PC */
public class StopReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) { Ringer.stop(c, true); }
}
