package au.com.tigerart.bitgen.finder;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * bitGen Finder (3.402.0) - HOW THE FINDER REACHES THE PC: its home Wi-Fi first (http://<the PC>:8311), then - away - Cloudflare's tunnel
 * (https://…trycloudflare.com) or the relay (sealed boxes - RelayBox), whichever the PC uses (it says so in every answer on the Wi-Fi).
 * Every request carries "X-Bitgen-Finder: <id>.<secret>" - the PC lets that key report where the phone is and stop its own ring,
 * nothing else (lib/phoneFinders.js, lib/remoteGuard.js). Pure Java (java.net) - scripts/test-finder402-java.js runs it against the studio.
 *   claim(host, code, name, model)   pairing, on the Wi-Fi -> the PC's answer {id, secret, rk, away}
 *   post(cfg, path, json)            -> {status, body, via ("wifi" | "tunnel" | "relay")}
 */
public final class Link {
    /** what the finder knows about its PC */
    public static final class Cfg {
        public String host = "";        // 192.168.1.20:8311
        public String id = "";          // finder1
        public String secret = "";
        public String rk = "";          // its own relay key (base64)
        public String awayMode = "";    // relay | tunnel | ""
        public String awayUrl = "";     // the relay's relay.php or the tunnel's https address
        public String relayPc = "";     // the PC's id on the relay
    }
    public static final class Res {
        public final int status; public final String body; public final String via;
        Res(int s, String b, String v) { status = s; body = b; via = v; }
        public boolean ok() { return status >= 200 && status < 300; }
    }

    private Link() { }

    public static String base(String host) {
        String h = host.trim().replaceAll("/+$", "");
        if (!h.startsWith("http://") && !h.startsWith("https://")) h = "http://" + h;
        if (!h.matches("^https?://[^/]+:\\d+.*")) h = h + ":8311";
        return h;
    }

    static Res http(String url, String method, byte[] body, String contentType, String finderKey, int timeoutMs, String via) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(timeoutMs); c.setReadTimeout(Math.max(timeoutMs, 15000));
        c.setRequestMethod(method); c.setInstanceFollowRedirects(false);
        c.setRequestProperty("User-Agent", "bitGen-Finder/1");
        if (finderKey != null) c.setRequestProperty("X-Bitgen-Finder", finderKey);
        if (body != null) { c.setDoOutput(true); c.setRequestProperty("Content-Type", contentType); try (OutputStream o = c.getOutputStream()) { o.write(body); } }
        int st = c.getResponseCode();
        InputStream in = st >= 400 ? c.getErrorStream() : c.getInputStream();
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        if (in != null) { byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) { bo.write(b, 0, n); if (bo.size() > 2_000_000) break; } in.close(); }
        c.disconnect();
        return new Res(st, bo.toString("UTF-8"), via);
    }

    /** 📟 pairing - on the Wi-Fi, with the code the PC's 📱 docker shows */
    public static Map<String, Object> claim(String host, String code, String name, String model) throws Exception {
        String json = "{\"code\":" + Json.str(code) + ",\"name\":" + Json.str(name) + ",\"model\":" + Json.str(model) + "}";
        Res r = http(base(host) + "/api/phone/finder/claim", "POST", json.getBytes(StandardCharsets.UTF_8), "application/json", null, 5000, "wifi");
        Map<String, Object> j = Json.parse(r.body);
        if (!r.ok()) throw new Exception(Json.getStr(j, "error").isEmpty() ? "the PC answered " + r.status : Json.getStr(j, "error"));
        return j;
    }

    /** a request to the PC: the Wi-Fi, else the tunnel, else the relay */
    public static Res post(Cfg cfg, String path, String json) throws Exception {
        String key = cfg.id + "." + cfg.secret;
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        Exception last = null;
        if (!cfg.host.isEmpty()) {
            try { Res r = http(base(cfg.host) + path, "POST", body, "application/json", key, 3000, "wifi"); if (r.status != 404 || !r.body.contains("Cannot POST")) return r; } catch (Exception e) { last = e; }
        }
        if ("tunnel".equals(cfg.awayMode) && cfg.awayUrl.startsWith("https://")) {
            try { return http(cfg.awayUrl.replaceAll("/+$", "") + path, "POST", body, "application/json", key, 8000, "tunnel"); } catch (Exception e) { last = e; }
        }
        if ("relay".equals(cfg.awayMode) && cfg.awayUrl.startsWith("https://") && !cfg.rk.isEmpty() && !cfg.relayPc.isEmpty()) {
            try { return relay(cfg, path, body); } catch (Exception e) { last = e; }
        }
        throw last != null ? last : new Exception("no way to the PC (not on its Wi-Fi, and it has no relay / tunnel)");
    }

    /** one sealed request through the relay (relay.php?a=send&pc=<the PC's id>) -> the sealed answer opened */
    static Res relay(Cfg cfg, String path, byte[] body) throws Exception {
        String n = RelayBox.nonce();
        byte[] box = RelayBox.seal(cfg.rk, RelayBox.AAD_REQ, RelayBox.pack(RelayBox.requestHead(n, System.currentTimeMillis(), "POST", path), body));
        String sep = cfg.awayUrl.contains("?") ? "&" : "?";
        HttpURLConnection c = (HttpURLConnection) new URL(cfg.awayUrl + sep + "a=send&pc=" + java.net.URLEncoder.encode(cfg.relayPc, "UTF-8")).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(45000); c.setRequestMethod("POST"); c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/octet-stream"); c.setRequestProperty("User-Agent", "bitGen-Finder/1");
        try (OutputStream o = c.getOutputStream()) { o.write(box); }
        int st = c.getResponseCode();
        InputStream in = st >= 400 ? c.getErrorStream() : c.getInputStream();
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        if (in != null) { byte[] b = new byte[8192]; int k; while ((k = in.read(b)) > 0) bo.write(b, 0, k); in.close(); }
        c.disconnect();
        if (st != 200) throw new Exception("the relay answered " + st);
        byte[] plain = RelayBox.open(cfg.rk, RelayBox.AAD_RES, bo.toByteArray());
        String[] u = plain == null ? null : RelayBox.unpackHead(plain);
        if (u == null) throw new Exception("the relay's answer could not be opened (pair again at home)");
        Map<String, Object> head = Json.parse(u[0]);
        if (!n.equals(Json.getStr(head, "n"))) throw new Exception("an answer to another request");
        return new Res((int) Json.getNum(head, "s", 0), u[1], "relay");
    }

    /** the PC's "away" answer (on the Wi-Fi: how to reach it from outside) into cfg */
    public static boolean takeAway(Cfg cfg, Map<String, Object> away) {
        if (away == null) return false;
        String m = Json.getStr(away, "mode"), u = Json.getStr(away, "url"), id = Json.getStr(away, "id");
        boolean changed = !m.equals(cfg.awayMode) || !u.equals(cfg.awayUrl) || !id.equals(cfg.relayPc);
        cfg.awayMode = m; cfg.awayUrl = u; cfg.relayPc = id;
        return changed;
    }
}
