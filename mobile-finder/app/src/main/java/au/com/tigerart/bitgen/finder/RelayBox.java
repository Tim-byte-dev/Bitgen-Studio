package au.com.tigerart.bitgen.finder;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * bitGen Finder (3.402.0) - THE SEALED ENVELOPE through the relay, the same bytes as the PC's lib/relayBox.js and the bitGen app's
 * mobile/www/lib/net.js:  box = iv (12) | ciphertext | tag (16)  (AES-256-GCM), AAD "bgr1-req" / "bgr1-res",
 * text = length (4 bytes, big-endian) | JSON head | body.  Pure Java (javax.crypto) - scripts/test-finder402-java.js seals here and opens
 * with Node, and the other way round.
 */
public final class RelayBox {
    public static final byte[] AAD_REQ = "bgr1-req".getBytes(StandardCharsets.UTF_8);
    public static final byte[] AAD_RES = "bgr1-res".getBytes(StandardCharsets.UTF_8);
    private static final SecureRandom RND = new SecureRandom();

    private RelayBox() { }

    /** a head + a body -> the text that is sealed */
    public static byte[] pack(String headJson, byte[] body) {
        byte[] h = headJson.getBytes(StandardCharsets.UTF_8), b = body == null ? new byte[0] : body;
        byte[] out = new byte[4 + h.length + b.length];
        out[0] = (byte) (h.length >>> 24); out[1] = (byte) (h.length >>> 16); out[2] = (byte) (h.length >>> 8); out[3] = (byte) h.length;
        System.arraycopy(h, 0, out, 4, h.length);
        System.arraycopy(b, 0, out, 4 + h.length, b.length);
        return out;
    }

    /** the text -> {head JSON, body}, or null */
    public static String[] unpackHead(byte[] buf) {
        if (buf == null || buf.length < 4) return null;
        int n = ((buf[0] & 0xff) << 24) | ((buf[1] & 0xff) << 16) | ((buf[2] & 0xff) << 8) | (buf[3] & 0xff);
        if (n < 0 || n > buf.length - 4 || n > 65536) return null;
        String head = new String(buf, 4, n, StandardCharsets.UTF_8);
        String body = new String(buf, 4 + n, buf.length - 4 - n, StandardCharsets.UTF_8);
        return new String[] { head, body };
    }

    private static SecretKeySpec key(String b64) {
        byte[] k = Base64.getDecoder().decode(b64);
        if (k.length != 32) throw new IllegalArgumentException("the relay key is not 32 bytes");
        return new SecretKeySpec(k, "AES");
    }

    public static byte[] seal(String keyB64, byte[] aad, byte[] plain) throws Exception {
        byte[] iv = new byte[12]; RND.nextBytes(iv);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key(keyB64), new GCMParameterSpec(128, iv));
        c.updateAAD(aad);
        byte[] ct = c.doFinal(plain);                    // ciphertext || tag, as WebCrypto and Node give it
        byte[] out = new byte[12 + ct.length];
        System.arraycopy(iv, 0, out, 0, 12); System.arraycopy(ct, 0, out, 12, ct.length);
        return out;
    }

    /** null when the box is not ours (wrong key, changed, too short) */
    public static byte[] open(String keyB64, byte[] aad, byte[] box) {
        try {
            if (box == null || box.length < 28) return null;
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(keyB64), new GCMParameterSpec(128, box, 0, 12));
            c.updateAAD(aad);
            return c.doFinal(box, 12, box.length - 12);
        } catch (Exception e) { return null; }
    }

    /** 16 random bytes, base64url (the request's nonce - the PC refuses one it has seen) */
    public static String nonce() {
        byte[] b = new byte[16]; RND.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    /** the request head {v, n, t, m, p, h} the PC's lib/relayBox.js fresh() checks */
    public static String requestHead(String nonce, long now, String method, String path) {
        return "{\"v\":1,\"n\":" + Json.str(nonce) + ",\"t\":" + now + ",\"m\":" + Json.str(method) + ",\"p\":" + Json.str(path)
            + ",\"h\":{\"content-type\":\"application/json\"}}";
    }
}
