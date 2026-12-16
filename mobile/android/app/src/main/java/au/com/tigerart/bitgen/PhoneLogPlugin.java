package au.com.tigerart.bitgen;

// bitGen app (3.406.0): 💬 THE PHONE'S TEXTS + 📞 ITS CALL LOG, read for bitGen Studio on your PC - only after ⚙ Settings ▸ 💬 Texts + 📞
// calls to the PC is ticked (www/lib/logsync.js) and you allow Android's SMS / call log permission. Read only: it never sends a text or
// makes a call. Android 13+ and an app not from the Play Store: Android blocks these two permissions until App info ▸ ⋮ ▸ Allow restricted
// settings (the app says so).
// JS: Capacitor.Plugins.PhoneLog
//   check()                       -> {sms, calls, contacts}  ("granted" | "denied" | "prompt" | "prompt-with-rationale")
//   request({what: "sms"|"calls"|"contacts"})  -> the same, after Android's question
//   sms({since, limit})           -> {items: [{id, addr, name, body, at, box: "in"|"out", read}], more}   oldest first, after `since` (ms)
//   calls({since, limit})         -> {items: [{id, num, name, at, dur, type}], more}                       type: Android's 1..7
//   dial({number})                -> {} 3.408.0 (Tim: "if sam gives me a phone number to call and i am in the phone app can i click the
//                                    number to make the call using the normal phone?"): the phone's own dialer opens with the number in it
//                                    (Intent.ACTION_DIAL - no permission, nothing is called until you press call there)

import android.Manifest;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CallLog;
import android.provider.ContactsContract;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.HashMap;
import java.util.Map;

@CapacitorPlugin(
    name = "PhoneLog",
    permissions = {
        @Permission(alias = "sms", strings = { Manifest.permission.READ_SMS }),
        @Permission(alias = "calls", strings = { Manifest.permission.READ_CALL_LOG }),
        @Permission(alias = "contacts", strings = { Manifest.permission.READ_CONTACTS })
    }
)
public class PhoneLogPlugin extends Plugin {
    private static final Uri SMS = Uri.parse("content://sms");
    private static final int MAX = 2000;

    private String stateOf(String alias) {
        PermissionState s = getPermissionState(alias);
        return s == null ? "prompt" : s.toString();
    }
    private JSObject states() {
        JSObject o = new JSObject();
        o.put("sms", stateOf("sms"));
        o.put("calls", stateOf("calls"));
        o.put("contacts", stateOf("contacts"));
        return o;
    }

    @PluginMethod
    public void check(PluginCall call) { call.resolve(states()); }

    @PluginMethod
    public void request(PluginCall call) {
        String what = call.getString("what", "sms");
        if (!"sms".equals(what) && !"calls".equals(what) && !"contacts".equals(what)) { call.reject("what: sms, calls or contacts"); return; }
        if (getPermissionState(what) == PermissionState.GRANTED) { call.resolve(states()); return; }
        requestPermissionForAlias(what, call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) { call.resolve(states()); }

    private int limitOf(PluginCall call) {
        Integer n = call.getInt("limit", 500);
        int v = n == null ? 500 : n.intValue();
        return Math.max(1, Math.min(MAX, v));
    }
    private long sinceOf(PluginCall call) {
        Long s = call.getLong("since", 0L);
        return s == null ? 0L : s.longValue();
    }

    /** a number -> its contact's name ("" if none or no permission) - cached for one read */
    private String nameOf(ContentResolver cr, String num, Map<String, String> cache) {
        if (num == null || num.length() == 0) return "";
        if (cache.containsKey(num)) return cache.get(num);
        String name = "";
        if (getPermissionState("contacts") == PermissionState.GRANTED) {
            Cursor c = null;
            try {
                Uri u = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(num));
                c = cr.query(u, new String[] { ContactsContract.PhoneLookup.DISPLAY_NAME }, null, null, null);
                if (c != null && c.moveToFirst()) name = c.getString(0);
            } catch (Exception e) {
                name = "";
            } finally {
                if (c != null) c.close();
            }
        }
        cache.put(num, name == null ? "" : name);
        return name == null ? "" : name;
    }

    @PluginMethod
    public void sms(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) { call.reject("no SMS permission"); return; }
        long since = sinceOf(call);
        int limit = limitOf(call);
        ContentResolver cr = getContext().getContentResolver();
        JSArray items = new JSArray();
        boolean more = false;
        Map<String, String> names = new HashMap<>();
        Cursor c = null;
        try {
            c = cr.query(SMS, new String[] { "_id", "address", "body", "date", "type", "read" }, "date > ?", new String[] { String.valueOf(since) }, "date ASC");
            int n = 0;
            while (c != null && c.moveToNext()) {
                int type = c.getInt(4);
                if (type != 1 && type != 2) continue;   // inbox / sent only (no drafts, no queued)
                if (n >= limit) { more = true; break; }
                String addr = c.getString(1);
                JSObject o = new JSObject();
                o.put("id", String.valueOf(c.getLong(0)));
                o.put("addr", addr == null ? "" : addr);
                o.put("name", nameOf(cr, addr, names));
                o.put("body", c.getString(2) == null ? "" : c.getString(2));
                o.put("at", c.getLong(3));
                o.put("box", type == 2 ? "out" : "in");
                o.put("read", c.getInt(5) != 0);
                items.put(o);
                n++;
            }
        } catch (Exception e) {
            call.reject("the texts could not be read: " + e.getMessage());
            return;
        } finally {
            if (c != null) c.close();
        }
        JSObject ret = new JSObject();
        ret.put("items", items);
        ret.put("more", more);
        call.resolve(ret);
    }

    /** 3.408.0: the phone's dialer with this number in it - Tim presses call there (no CALL_PHONE permission: nothing is dialled by us) */
    @PluginMethod
    public void dial(PluginCall call) {
        String raw = call.getString("number", "");
        String num = raw == null ? "" : raw.replaceAll("[^0-9+*#,;]", "");
        if (num.length() < 3 || num.length() > 32) { call.reject("not a phone number"); return; }
        try {
            Intent i = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(num)));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("the phone app did not open: " + e.getMessage());
        }
    }

    @PluginMethod
    public void calls(PluginCall call) {
        if (getPermissionState("calls") != PermissionState.GRANTED) { call.reject("no call log permission"); return; }
        long since = sinceOf(call);
        int limit = limitOf(call);
        ContentResolver cr = getContext().getContentResolver();
        JSArray items = new JSArray();
        boolean more = false;
        Cursor c = null;
        try {
            c = cr.query(CallLog.Calls.CONTENT_URI, new String[] { CallLog.Calls._ID, CallLog.Calls.NUMBER, CallLog.Calls.CACHED_NAME, CallLog.Calls.DATE, CallLog.Calls.DURATION, CallLog.Calls.TYPE },
                CallLog.Calls.DATE + " > ?", new String[] { String.valueOf(since) }, CallLog.Calls.DATE + " ASC");
            int n = 0;
            while (c != null && c.moveToNext()) {
                if (n >= limit) { more = true; break; }
                JSObject o = new JSObject();
                o.put("id", String.valueOf(c.getLong(0)));
                o.put("num", c.getString(1) == null ? "" : c.getString(1));
                o.put("name", c.getString(2) == null ? "" : c.getString(2));
                o.put("at", c.getLong(3));
                o.put("dur", c.getLong(4));
                o.put("type", c.getInt(5));
                items.put(o);
                n++;
            }
        } catch (Exception e) {
            call.reject("the call log could not be read: " + e.getMessage());
            return;
        } finally {
            if (c != null) c.close();
        }
        JSObject ret = new JSObject();
        ret.put("items", items);
        ret.put("more", more);
        call.resolve(ret);
    }
}
