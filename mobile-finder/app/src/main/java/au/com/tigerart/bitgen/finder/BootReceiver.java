package au.com.tigerart.bitgen.finder;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** bitGen Finder (3.402.0) - after the phone restarts, the finder starts again by itself (when it is paired) */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = i == null ? "" : String.valueOf(i.getAction());
        if ((Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) && new Store(c).paired()) FinderService.start(c);
    }
}
