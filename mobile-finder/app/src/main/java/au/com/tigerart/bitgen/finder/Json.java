package au.com.tigerart.bitgen.finder;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * bitGen Finder (3.402.0) - just enough JSON for the PC's answers (flat objects, one level of nested objects) - so the app needs no
 * library at all. Pure Java (scripts/test-finder402-java.js).
 *   str(s)            a JSON string literal
 *   parse(text)       {key: String | Double | Boolean | null | Map (nested object)} - arrays are skipped
 */
public final class Json {
    private Json() { }

    public static String str(String s) {
        if (s == null) return "null";
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c == '\n') b.append("\\n");
            else if (c == '\r') b.append("\\r");
            else if (c == '\t') b.append("\\t");
            else if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }

    public static Map<String, Object> parse(String text) {
        int[] at = { 0 };
        Object o = value(text == null ? "" : text.trim(), at);
        @SuppressWarnings("unchecked") Map<String, Object> m = o instanceof Map ? (Map<String, Object>) o : new LinkedHashMap<String, Object>();
        return m;
    }

    private static void ws(String s, int[] at) { while (at[0] < s.length() && Character.isWhitespace(s.charAt(at[0]))) at[0]++; }

    private static Object value(String s, int[] at) {
        ws(s, at);
        if (at[0] >= s.length()) return null;
        char c = s.charAt(at[0]);
        if (c == '{') {
            Map<String, Object> m = new LinkedHashMap<>(); at[0]++;
            while (true) {
                ws(s, at);
                if (at[0] >= s.length()) return m;
                if (s.charAt(at[0]) == '}') { at[0]++; return m; }
                if (s.charAt(at[0]) == ',') { at[0]++; continue; }
                String k = string(s, at); ws(s, at);
                if (at[0] < s.length() && s.charAt(at[0]) == ':') at[0]++;
                m.put(k, value(s, at));
            }
        }
        if (c == '[') {                                   // an array: skipped (nothing the app needs is one)
            int depth = 0;
            for (; at[0] < s.length(); at[0]++) {
                char d = s.charAt(at[0]);
                if (d == '"') { string(s, at); at[0]--; continue; }
                if (d == '[' || d == '{') depth++;
                if (d == ']' || d == '}') { depth--; if (depth == 0) { at[0]++; break; } }
            }
            return null;
        }
        if (c == '"') return string(s, at);
        if (s.startsWith("true", at[0])) { at[0] += 4; return Boolean.TRUE; }
        if (s.startsWith("false", at[0])) { at[0] += 5; return Boolean.FALSE; }
        if (s.startsWith("null", at[0])) { at[0] += 4; return null; }
        int st = at[0];
        while (at[0] < s.length() && "+-0123456789.eE".indexOf(s.charAt(at[0])) >= 0) at[0]++;
        try { return Double.valueOf(s.substring(st, at[0])); } catch (NumberFormatException e) { at[0] = Math.max(at[0], st + 1); return null; }
    }

    private static String string(String s, int[] at) {
        if (at[0] >= s.length() || s.charAt(at[0]) != '"') return "";
        StringBuilder b = new StringBuilder(); at[0]++;
        while (at[0] < s.length()) {
            char c = s.charAt(at[0]++);
            if (c == '"') break;
            if (c == '\\' && at[0] < s.length()) {
                char e = s.charAt(at[0]++);
                if (e == 'n') b.append('\n'); else if (e == 't') b.append('\t'); else if (e == 'r') b.append('\r');
                else if (e == 'u' && at[0] + 4 <= s.length()) { b.append((char) Integer.parseInt(s.substring(at[0], at[0] + 4), 16)); at[0] += 4; }
                else b.append(e);
            } else b.append(c);
        }
        return b.toString();
    }

    public static String getStr(Map<String, Object> m, String k) { Object o = m == null ? null : m.get(k); return o == null ? "" : String.valueOf(o); }
    public static boolean getBool(Map<String, Object> m, String k) { Object o = m == null ? null : m.get(k); return Boolean.TRUE.equals(o); }
    public static double getNum(Map<String, Object> m, String k, double d) { Object o = m == null ? null : m.get(k); return o instanceof Double ? (Double) o : d; }
    @SuppressWarnings("unchecked") public static Map<String, Object> getObj(Map<String, Object> m, String k) { Object o = m == null ? null : m.get(k); return o instanceof Map ? (Map<String, Object>) o : null; }
}
