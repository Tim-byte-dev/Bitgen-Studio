package au.com.tigerart.bitgen.finder;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

/** 3.402.0: the bitGen Finder's pure Java (RelayBox, Json, Link) driven by scripts/test-finder402-java.js - not part of the app */
public final class FinderCheck {
    public static void main(String[] a) throws Exception {
        switch (a[0]) {
            case "seal": {   // key path body -> a sealed request box (base64)
                String head = RelayBox.requestHead(RelayBox.nonce(), System.currentTimeMillis(), "POST", a[2]);
                System.out.println(Base64.getEncoder().encodeToString(RelayBox.seal(a[1], RelayBox.AAD_REQ, RelayBox.pack(head, a[3].getBytes(StandardCharsets.UTF_8)))));
                break;
            }
            case "open": {   // key box(base64) -> head \n body (a reply box)
                byte[] p = RelayBox.open(a[1], RelayBox.AAD_RES, Base64.getDecoder().decode(a[2]));
                String[] u = p == null ? null : RelayBox.unpackHead(p);
                System.out.println(u == null ? "NULL" : u[0] + "\n" + u[1]);
                System.out.println("wrongkey=" + (RelayBox.open(Base64.getEncoder().encodeToString(new byte[32]), RelayBox.AAD_RES, Base64.getDecoder().decode(a[2])) == null));
                System.out.println("wrongaad=" + (RelayBox.open(a[1], RelayBox.AAD_REQ, Base64.getDecoder().decode(a[2])) == null));
                break;
            }
            case "json": {
                Map<String, Object> m = Json.parse(a[1]);
                System.out.println("ring=" + Json.getBool(m, "ring") + " every=" + (int) Json.getNum(m, "every", -1) + " mode=" + Json.getStr(Json.getObj(m, "away"), "mode")
                    + " url=" + Json.getStr(Json.getObj(m, "away"), "url") + " err=" + Json.getStr(m, "error") + " str=" + Json.str("a\"b\\c\n\u0001"));
                break;
            }
            case "live": {   // host code -> claim, then two check-ins (the second after the PC rang it), then STOP
                Map<String, Object> j = Link.claim(a[1], a[2], "Java finder", "JVM");
                Link.Cfg c = new Link.Cfg(); c.host = a[1]; c.id = Json.getStr(j, "id"); c.secret = Json.getStr(j, "secret"); c.rk = Json.getStr(j, "rk");
                Link.takeAway(c, Json.getObj(j, "away"));
                System.out.println("claimed=" + c.id + " secret=" + c.secret.length() + " rk=" + Base64.getDecoder().decode(c.rk).length);
                Link.Res r = Link.post(c, "/api/phone/" + c.id + "/here", "{\"lat\":-35.2809,\"lng\":149.13,\"acc\":12,\"battery\":64,\"charging\":false,\"bg\":true,\"sharing\":true,\"name\":\"Java finder\"}");
                System.out.println("here1=" + r.status + " via=" + r.via + " ring=" + Json.getBool(Json.parse(r.body), "ring") + " every=" + (int) Json.getNum(Json.parse(r.body), "every", -1));
                System.out.println("WAIT"); System.out.flush();
                new java.io.BufferedReader(new java.io.InputStreamReader(System.in)).readLine();   // Node rings it from the "PC"
                r = Link.post(c, "/api/phone/" + c.id + "/here", "{\"sharing\":true,\"bg\":true}");
                System.out.println("here2=" + r.status + " ring=" + Json.getBool(Json.parse(r.body), "ring") + " every=" + (int) Json.getNum(Json.parse(r.body), "every", -1));
                r = Link.post(c, "/api/phone/" + c.id + "/ring/stop", "{}");
                System.out.println("stop=" + r.status);
                break;
            }
            default: System.out.println("?");
        }
    }
}
