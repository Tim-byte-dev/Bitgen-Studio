package au.com.tigerart.bitgen.finder;

import android.content.Context;
import android.content.SharedPreferences;

/** bitGen Finder (3.402.0) - what the finder keeps on the phone (its PC, its key, sharing on / off, the last report) */
public final class Store {
    private final SharedPreferences p;
    public Store(Context c) { p = c.getSharedPreferences("finder", Context.MODE_PRIVATE); }

    public Link.Cfg cfg() {
        Link.Cfg c = new Link.Cfg();
        c.host = p.getString("host", ""); c.id = p.getString("id", ""); c.secret = p.getString("secret", ""); c.rk = p.getString("rk", "");
        c.awayMode = p.getString("awayMode", ""); c.awayUrl = p.getString("awayUrl", ""); c.relayPc = p.getString("relayPc", "");
        return c;
    }
    public void saveCfg(Link.Cfg c) {
        p.edit().putString("host", c.host).putString("id", c.id).putString("secret", c.secret).putString("rk", c.rk)
            .putString("awayMode", c.awayMode).putString("awayUrl", c.awayUrl).putString("relayPc", c.relayPc).apply();
    }
    public boolean paired() { return !p.getString("id", "").isEmpty() && !p.getString("secret", "").isEmpty(); }
    public void unpair() { p.edit().clear().apply(); }
    public String name() { return p.getString("name", ""); }
    public void setName(String n) { p.edit().putString("name", n).apply(); }
    public boolean sharing() { return p.getBoolean("sharing", true); }
    public void setSharing(boolean on) { p.edit().putBoolean("sharing", on).apply(); }
    public void lastReport(long at, String via, String err) { p.edit().putLong("lastAt", at).putString("lastVia", via).putString("lastErr", err).apply(); }
    public long lastAt() { return p.getLong("lastAt", 0); }
    public String lastVia() { return p.getString("lastVia", ""); }
    public String lastErr() { return p.getString("lastErr", ""); }
}
