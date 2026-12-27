/* bitGen Studio — ext/pushpulldock/ppnormals.js (3.559.0): A 🧊 SOLID'S TRUE SURFACE DIRECTIONS (window.PPNormals / require()).
 *
 * A round solid is drawn as triangles, and the light on it was worked out from how those triangles lie. On the A310's hull, with 48 windows cut in it,
 * the triangles run long and thin from a window's corner to the next one, and the skin looked creased above every window - in the view, and in the
 * picture ✨ Photo starts from. OpenCascade knows the direction of the real surface at every corner; it is kept with the solid now and drawn with.
 *   encode(mesh) -> text | null      3 directions a triangle, 4 bytes each, in the solid's own space; null = nothing round in it
 *   decode(text) -> Float32Array     9 numbers a triangle (kept while the text is the same)
 *   turned(M, L, so) -> Map(face id -> [n, n, n]) | null    in the model's space; null when the triangles do not lie that way (a drag under way,
 *                                    triangles changed by hand): the view works them out from the triangles, as before
 * Pure (Node: scripts/test-bring559.js). */
(function (root) {
  "use strict";
  const enc = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / s, v = y / s; if (z < 0) { const a = (1 - Math.abs(v)) * (u < 0 ? -1 : 1), b = (1 - Math.abs(u)) * (v < 0 ? -1 : 1); u = a; v = b; } return [Math.round(u * 32767), Math.round(v * 32767)]; };
  const dec = (a, b, out, i) => { let u = a / 32767, v = b / 32767; const z = 1 - Math.abs(u) - Math.abs(v); if (z < 0) { const p = (1 - Math.abs(v)) * (u < 0 ? -1 : 1), q = (1 - Math.abs(u)) * (v < 0 ? -1 : 1); u = p; v = q; } const l = Math.hypot(u, v, z) || 1; out[i] = u / l; out[i + 1] = v / l; out[i + 2] = z / l; };
  const toText = (B) => { if (typeof Buffer !== "undefined") return Buffer.from(B.buffer, B.byteOffset, B.byteLength).toString("base64"); let s = ""; for (let i = 0; i < B.length; i += 32768) s += String.fromCharCode.apply(null, B.subarray(i, i + 32768)); return root.btoa(s); };
  const toBytes = (t) => { if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(t, "base64")); const s = root.atob(t), B = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) B[i] = s.charCodeAt(i); return B; };
  function encode(mesh) {
    const V = mesh.vertices, N = mesh.normals, T = mesh.triangles; if (!N || !T || N.length !== V.length || !T.length) return null;
    const out = new Int16Array(T.length * 2); let round = false;
    for (let t = 0; t < T.length; t += 3) {
      const a = 3 * T[t], b = 3 * T[t + 1], c = 3 * T[t + 2], ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], wx = V[c] - V[a], wy = V[c + 1] - V[a + 1], wz = V[c + 2] - V[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz);
      [a, b, c].forEach((i, k) => { const q = Math.hypot(N[i], N[i + 1], N[i + 2]), e = q > 0.5 ? enc(N[i], N[i + 1], N[i + 2]) : enc(nx, ny, nz); out[2 * (t + k)] = e[0]; out[2 * (t + k) + 1] = e[1]; if (!round && l > 1e-9 && q > 0.5 && (nx * N[i] + ny * N[i + 1] + nz * N[i + 2]) / l / q < 0.9998) round = true; });
    }
    return round ? toText(new Uint8Array(out.buffer)) : null;
  }
  const KEPT = new Map();
  function decode(text) {
    if (KEPT.has(text)) { const r = KEPT.get(text); KEPT.delete(text); KEPT.set(text, r); return r; }
    const B = toBytes(text), I = new Int16Array(B.buffer, 0, B.length >> 1), out = new Float32Array(I.length / 2 * 3); for (let i = 0; i < I.length / 2; i++) dec(I[2 * i], I[2 * i + 1], out, 3 * i);
    KEPT.set(text, out); if (KEPT.size > 400) KEPT.delete(KEPT.keys().next().value); return out;
  }
  function turned(M, L, so) {
    if (!so || typeof so.vn !== "string" || !so.fr || !so.fr.R) return null;
    const N = decode(so.vn), R = so.fr.R, out = new Map(); let off = 0;
    for (const F of L) {
      if (F.t == null || 9 * F.t + 8 >= N.length || F.loops.length !== 1 || F.loops[0].length !== 3) return null;
      const n = [0, 1, 2].map((k) => { const i = 9 * F.t + 3 * k, x = N[i], y = N[i + 1], z = N[i + 2]; return [0, 1, 2].map((q) => x * R[0][q] + y * R[1][q] + z * R[2][q]); });
      const [a, b, c] = F.loops[0].map((i) => M.v[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(g[0], g[1], g[2]);
      const m = [0, 1, 2].map((q) => n[0][q] + n[1][q] + n[2][q]), ml = Math.hypot(m[0], m[1], m[2]) || 1;
      if (l > 1e-9 && (g[0] * m[0] + g[1] * m[1] + g[2] * m[2]) / l / ml < 0.7 && ++off > 3 + L.length * 0.02) return null;
      out.set(F.id, n);
    }
    return out;
  }
  const api = { encode, decode, turned };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) module.exports = api;
  else root.PPNormals = api;
})(typeof window !== "undefined" ? window : globalThis);
