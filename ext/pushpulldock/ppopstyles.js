/* bitGen Studio — ext/pushpulldock/ppopstyles.js (3.566.0): TWO MORE OPENINGS FOR A HOUSE (window.PPOpStyles / require()).
 *
 *   door "panel"    a PANEL LIFT garage door: its sections behind the opening, the tracks beside it, round the bend and back
 *                   under the ceiling, the spring shaft over it, the motor on its rail. Open 0..100 % = the sections run up the
 *                   track. op.dir: the works are on the wall's other side.
 *   door "cavity"   a leaf that slides into the wall beside it (op.flip: the other way; Open 0..100 %)
 *   window "awning" a top-hung sash over fixed panes (a light for every 60 cm of height), tilting out from the bottom (Open %;
 *                   op.dir: in)
 * draw(I, out, box) -> true when the style is one of these (pparch.js fixture). Pure. Node: scripts/test-house566.js. */
(function (root) {
  "use strict";
  const STEEL = "#b9bdc2", DARK = "#4a4f55";
  const sections = (h) => Math.max(3, Math.min(8, Math.round(h / 0.53)));
  /** the track's place s metres up it: [how far in, how high] - up H, round a bend r, then level */
  function track(H, r, s) {
    const a = Math.PI / 2 * r; if (s <= H) return [0, s];
    if (s <= H + a) { const t = (s - H) / r; return [r * (1 - Math.cos(t)), H + r * Math.sin(t)]; }
    return [r + (s - H - a), H + r];
  }
  function draw(I, out, box) {
    const op = I.op; if (op.kind === "door" && op.style === "panel") { panel(I, out, box); return true; }
    if (op.kind === "door" && op.style === "cavity") { cavity(I, out, box); return true; }
    if (op.kind === "window" && op.style === "awning") { awning(I, out, box); return true; }
    return false;
  }
  /** a solid between two outlines across the wall (x0, x1): prof = [[in, up] ...] */
  function slab(I, sg, x0, x1, prof, col, tag, out, lines) {
    const P = (x, q) => [I.o[0] + I.u[0] * x + I.nl[0] * sg * q[0], I.o[1] + I.u[1] * x + I.nl[1] * sg * q[0], q[1]];
    const c = prof.reduce((s, q) => [s[0] + q[0] / prof.length, s[1] + q[1] / prof.length], [0, 0]);
    const add = (ring, n) => out.polys.push({ rings: [ring], n, col, tag, layer: "main" });
    add(prof.map((q) => P(x0, q)), [-I.u[0], -I.u[1], 0]); add(prof.map((q) => P(x1, q)), [I.u[0], I.u[1], 0]);
    prof.forEach((q, i) => { const r = prof[(i + 1) % prof.length], d = [r[0] - q[0], r[1] - q[1]], L = Math.hypot(d[0], d[1]) || 1; let n = [d[1] / L, -d[0] / L]; const m = [(q[0] + r[0]) / 2 - c[0], (q[1] + r[1]) / 2 - c[1]]; if (n[0] * m[0] + n[1] * m[1] < 0) n = [-n[0], -n[1]];
      add([P(x0, q), P(x1, q), P(x1, r), P(x0, r)], [I.nl[0] * sg * n[0], I.nl[1] * sg * n[0], n[1]]);
      if (lines !== false) out.lines.push([P(x0, q), P(x1, q)], [P(x0, q), P(x0, r)], [P(x1, q), P(x1, r)]); });
  }
  function panel(I, out, box) {
    const op = I.op, tag = { ak: "op", id: op.id }, sg = op.dir ? -1 : 1, x0 = I.x0, x1 = I.x1, H = I.z1 - I.z0, z0 = I.z0, d = I.T / 2 + 0.012, fw = 0.045, frame = "#f2f0ec";
    box(I.o, I.u, I.nl, x0, x0 + fw, -d, d, z0, I.z1, frame, tag, out); box(I.o, I.u, I.nl, x1 - fw, x1, -d, d, z0, I.z1, frame, tag, out); box(I.o, I.u, I.nl, x0, x1, -d, d, I.z1 - fw, I.z1, frame, tag, out);
    const y0 = I.T / 2 + 0.045, r = Math.max(0.1, Math.min(0.35, I.R.z + I.R.h - I.z1 - 0.25)), n = sections(H), hs = H / n, off = (op.open || 0) / 100 * (H + r), at = (s) => { const q = track(H, r, s); return [y0 + q[0], z0 + q[1]]; }, th = 0.04;
    const bar = (s0, s1, w0, w1, t, col, back, lines) => { const a = at(s0), b = at(s1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; slab(I, sg, w0, w1, [[a[0] + m[0] * back, a[1] + m[1] * back], [b[0] + m[0] * back, b[1] + m[1] * back], [b[0] + m[0] * (back - t), b[1] + m[1] * (back - t)], [a[0] + m[0] * (back - t), a[1] + m[1] * (back - t)]], col, tag, out, lines); };
    const xa = x0 - 0.02, xb = x1 + 0.02;
    for (let k = 0; k < n; k++) {                                          // the sections, two pressed lines on each face
      const s0 = off + k * hs + 0.003, s1 = off + (k + 1) * hs - 0.003; bar(s0, s1, xa, xb, th, op.col, th / 2);
      [0.25, 0.75].forEach((f) => { const p = at(s0 + (s1 - s0) * f), a = at(s0), b = at(s1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; [th / 2 + 0.002, -th / 2 - 0.002].forEach((e) => { const Q = (x) => { const y = sg * (p[0] + m[0] * e); return [I.o[0] + I.u[0] * x + I.nl[0] * y, I.o[1] + I.u[1] * x + I.nl[1] * y, p[1] + m[1] * e]; }; out.lines.push([Q(xa), Q(xb)]); }); });
      [xa + 0.05, (xa + xb) / 2, xb - 0.05].forEach((x) => { if (k) bar(off + k * hs - 0.05, off + k * hs + 0.05, x - 0.03, x + 0.03, 0.012, STEEL, -th / 2, false); });       // hinges
    }
    const run = H + 0.45, bend = Math.PI / 2 * r; [[xa - 0.055, xa - 0.005], [xb + 0.005, xb + 0.055]].forEach(([a, b]) => {   // the tracks
      bar(0, H, a, b, 0.05, STEEL, 0.025); for (let k = 0; k < 5; k++) bar(H + bend * k / 5, H + bend * (k + 1) / 5, a, b, 0.05, STEEL, 0.025, false); bar(H + bend, H + bend + run - r, a, b, 0.05, STEEL, 0.025);
      const top = Math.max(z0 + H + r + 0.05, I.R.z + I.R.h); [0.45, 1].forEach((f) => { const p = at(H + bend + (run - r) * f); slab(I, sg, a + 0.01, b - 0.01, [[p[0] - 0.015, p[1]], [p[0] + 0.015, p[1]], [p[0] + 0.015, top], [p[0] - 0.015, top]], STEEL, tag, out, false); });
    });
    const zs = z0 + H + 0.17, hex = (R, c) => Array.from({ length: 10 }, (_, i) => [c[0] + R * Math.cos(i * Math.PI / 5), c[1] + R * Math.sin(i * Math.PI / 5)]), mx = (x0 + x1) / 2, ys = I.T / 2 + 0.09;
    slab(I, sg, xa - 0.05, xb + 0.05, hex(0.014, [ys, zs]), STEEL, tag, out, false);                                    // the shaft, two springs, the cable drums
    [[mx - 0.95, mx - 0.12], [mx + 0.12, mx + 0.95]].forEach(([a, b]) => slab(I, sg, a, b, hex(0.036, [ys, zs]), DARK, tag, out)); [[xa - 0.03, xa + 0.05], [xb - 0.05, xb + 0.03]].forEach(([a, b]) => slab(I, sg, a, b, hex(0.06, [ys, zs]), STEEL, tag, out));
    const zr = z0 + H + r + 0.09, yb = y0 + r + run; slab(I, sg, mx - 0.03, mx + 0.03, [[ys, zr], [yb, zr], [yb, zr + 0.045], [ys, zr + 0.045]], STEEL, tag, out);           // the rail, the motor on its end, the arm
    slab(I, sg, mx - 0.15, mx + 0.15, [[yb, zr - 0.04], [yb + 0.38, zr - 0.04], [yb + 0.38, zr + 0.11], [yb, zr + 0.11]], "#e9eaec", tag, out);
    const tip = at(off + H - 0.12), car = [Math.max(ys + 0.1, Math.min(yb - 0.1, tip[0] + 0.45)), zr]; slab(I, sg, mx - 0.02, mx + 0.02, [[tip[0] + 0.02, tip[1] - 0.015], [car[0], car[1] - 0.015], [car[0], car[1] + 0.015], [tip[0] + 0.02, tip[1] + 0.015]], STEEL, tag, out, false);
  }
  function cavity(I, out, box) {
    const op = I.op, tag = { ak: "op", id: op.id }, d = I.T / 2 + 0.012, fw = 0.035, fc = "#f2f0ec", W = I.x1 - I.x0, s = (op.open || 0) / 100 * (W - 0.09) * (op.flip ? -1 : 1), B = (a, b, y0, y1, za, zb, c) => box(I.o, I.u, I.nl, a, b, y0, y1, za, zb, c, tag, out);
    B(I.x0, I.x0 + fw, -d, d, I.z0, I.z1, fc); B(I.x1 - fw, I.x1, -d, d, I.z0, I.z1, fc); B(I.x0, I.x1, -d, d, I.z1 - fw, I.z1, fc);
    const a = Math.max(I.x0 + 0.002, I.x0 + s), b = Math.min(I.x1 - 0.002, I.x1 + s); B(a, b, -0.018, 0.018, I.z0 + 0.008, I.z1 - fw, op.col);       // what of the leaf is not in the wall
    const h = op.flip ? b - 0.06 : a + 0.06; [1, -1].forEach((q) => B(h - 0.02, h + 0.02, q > 0 ? 0.018 : -0.021, q > 0 ? 0.021 : -0.018, I.z0 + 0.95, I.z0 + 1.1, "#8d9096"));
  }
  const panes = (h) => Math.max(1, Math.round(h / 0.6));
  function awning(I, out, box) {
    const op = I.op, tag = { ak: "op", id: op.id }, u = I.u, n = I.nl, o = I.o, x0 = I.x0, x1 = I.x1, z0 = I.z0, z1 = I.z1, fw = 0.05, d = 0.045, col = op.col, glass = op.glass || "#9ec5e8", w = 0.04;
    box(o, u, n, x0, x0 + fw, -d, d, z0, z1, col, tag, out); box(o, u, n, x1 - fw, x1, -d, d, z0, z1, col, tag, out); box(o, u, n, x0 + fw, x1 - fw, -d, d, z0, z0 + fw, col, tag, out); box(o, u, n, x0 + fw, x1 - fw, -d, d, z1 - fw, z1, col, tag, out);
    if (op.sill > 0.05) box(o, u, n, x0 - 0.04, x1 + 0.04, -(I.T / 2 + 0.05), -d, z0 - 0.035, z0, col, tag, out);
    const k = panes(op.h), s = x0 + fw, e = x1 - fw, hh = (z1 - z0 - fw * 2 - (k - 1) * fw) / k, sg = op.dir ? 1 : -1, ang = (op.open || 0) / 100 * Math.PI / 4, gl = Object.assign({}, tag, { part: "glass" });
    for (let i = 1; i < k; i++) { const zt = z1 - fw - i * hh - (i - 1) * fw; box(o, u, n, s, e, -d, d, zt - fw, zt, col, tag, out); box(o, u, n, s, e, -0.004, 0.004, zt - fw - hh, zt - fw, glass, gl, out, 0.3, true); }       // the transoms, the fixed panes under them
    const top = z1 - fw, h = hh, c = Math.cos(ang), q = Math.sin(ang), at = (y, dn) => [y * c + dn * q, top - dn * c + y * q];
    const piece = (xa, xb, d0, d1, y0, y1, cl, tg, al) => { const m = out.polys.length; slab(I, sg, xa, xb, [at(y0, d0), at(y0, d1), at(y1, d1), at(y1, d0)], cl, tg, out, !al); if (al) for (let j = m; j < out.polys.length; j++) out.polys[j].alpha = al; };
    piece(s, s + w, 0, h, 0, 0.04, col, tag); piece(e - w, e, 0, h, 0, 0.04, col, tag); piece(s + w, e - w, 0, w, 0, 0.04, col, tag); piece(s + w, e - w, h - w, h, 0, 0.04, col, tag); piece(s + w, e - w, w, h - w, 0.016, 0.024, glass, gl, 0.3);
  }
  const api = { draw, track, sections, panes };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPOpStyles = api;
})(typeof window !== "undefined" ? window : globalThis);
