/* bitGen Studio — ext/pushpulldock/ppinstr.js (3.577.0): GAUGES, SWITCHES AND KNOBS THAT ARE THINGS, NOT PICTURES (window.PPInstr / require() - the first part pure).
 *
 * Tim (30 Dec, verbatim, with four pictures of a simulator's cockpit): "this is an example of gauges from ms fs2024. could we make our gauges, switches and knobs look this realistic?"
 * What those pictures have and ours had not: a dial lies deep in a case with eight corners, bevelled and worn to the metal at its edges, held by screws, under glass; its hand stands off the
 * face; a knob is ribbed or smooth ivory with a mark; a switch is a polished bat in a hexagon nut. The dials are painted by ppgauges.js as before; everything round them is made here,
 * from where the painter says it draws a dial or a knob - so it works for every cockpit and board, in ▶ Fly and in the flight simulator's export.
 *
 *   dress(C, panel, o)   -> C with the cases, screws, glass and knobs of its dials among its parts (o.drawn = the drawn cockpit's own controls made again too: redo)
 *   redo(name, T, o)     a drawn control (a bare cylinder or box) made as the real thing -> parts, or null = leave it
 *   where(C, panel)      board units -> a place in the cockpit: at(x, y, out) and how large one unit is there
 *   words(t, c, r, u, s) lettering as fine flat strokes
 *   hands(T, C, panel)   (page) the hands of all dials as solid things, set each time the dials are painted
 * A part may carry `wear` (0 … 1 for each corner: how likely the paint is gone there), see ppsoft.js coat(). bitGen's own shapes; no maker's name or mark. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, PG = () => (node ? require("./ppgauges.js") : root.PPGauges);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const C = { grey: "#66727a", dark: "#24282b", throat: "#0a0b0c", screw: "#7e868b", ivory: "#dcd6c6", black: "#17191b", metal: "#c2c7cb", mark: "#e07a1c", white: "#eceae2" };

  /* ================================ a heap of triangles that become one part ================================ */
  function heap(name, color, crease) { return { name, color, crease: crease == null ? 0.82 : crease, P: [], W: [] }; }
  const tri3 = (H, a, b, c, wa, wb, wc) => { H.P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); H.W.push(wa || 0, wb || 0, wc || 0); };
  /** rings of the same number of places, from the back to the front: w = the wear of each ring. cap = the last one closed */
  function loft(H, rings, w, cap) {
    const n = rings[0].length; for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j]; tri3(H, a, b, c, w[i], w[i], w[i + 1]); tri3(H, a, c, d, w[i], w[i + 1], w[i + 1]); }
    if (cap) { const L = rings[rings.length - 1], m = [0, 0, 0], q = w[w.length - 1]; L.forEach((p) => { m[0] += p[0] / n; m[1] += p[1] / n; m[2] += p[2] / n; }); for (let j = 0; j < n; j++) tri3(H, L[j], L[(j + 1) % n], m, q, q, 0); }
  }
  /** the heap as a part: round where it bends gently, sharp at its edges */
  function part(H, q) {
    const n = H.P.length / 9; if (!n) return null; const P = H.P, F = new Float32Array(n * 3), N = new Float32Array(n * 9), by = new Map(); let i, k, j;
    for (i = 0; i < n; i++) { const o = i * 9, x = P[o + 3] - P[o], y = P[o + 4] - P[o + 1], z = P[o + 5] - P[o + 2], u = P[o + 6] - P[o], v = P[o + 7] - P[o + 1], w = P[o + 8] - P[o + 2]; F[i * 3] = y * w - z * v; F[i * 3 + 1] = z * u - x * w; F[i * 3 + 2] = x * v - y * u; for (k = 0; k < 3; k++) { const key = Math.round(P[o + k * 3] * 5e4) * 73856093 ^ Math.round(P[o + k * 3 + 1] * 5e4) * 19349663 ^ Math.round(P[o + k * 3 + 2] * 5e4) * 83492791; let L = by.get(key); if (!L) by.set(key, L = []); L.push(i); } }
    for (i = 0; i < n; i++) { const a = [F[i * 3], F[i * 3 + 1], F[i * 3 + 2]], la = Math.hypot(...a) || 1e-20, o = i * 9; for (k = 0; k < 3; k++) { const key = Math.round(P[o + k * 3] * 5e4) * 73856093 ^ Math.round(P[o + k * 3 + 1] * 5e4) * 19349663 ^ Math.round(P[o + k * 3 + 2] * 5e4) * 83492791, L = by.get(key); let x = 0, y = 0, z = 0; for (j = 0; j < L.length; j++) { const f = L[j] * 3, l = Math.hypot(F[f], F[f + 1], F[f + 2]); if (l < 1e-16) continue; if ((F[f] * a[0] + F[f + 1] * a[1] + F[f + 2] * a[2]) / l / la > H.crease) { x += F[f]; y += F[f + 1]; z += F[f + 2]; } } const l = Math.hypot(x, y, z) || 1; N[o + k * 3] = x / l; N[o + k * 3 + 1] = y / l; N[o + k * 3 + 2] = z / l; } }
    return Object.assign({ k: "cockpit", name: H.name, color: H.color, alpha: 1, pos: new Float64Array(P), nrm: N, idx: Array.from({ length: n * 3 }, (_, i2) => i2), wear: new Float32Array(H.W), spin: null, moves: {} }, q);
  }

  /* ================================ the shapes ================================ */
  /** where a line from the middle at the angle a leaves an outline: eight corners (c = where the slanted side starts), or a rectangle with round corners */
  const eight = (a, w, h, c) => { const x = Math.cos(a), y = Math.sin(a), t = Math.min(Math.abs(x) > 1e-9 ? w / Math.abs(x) : 1e9, Math.abs(y) > 1e-9 ? h / Math.abs(y) : 1e9, (1 + c) / (Math.abs(x) / w + Math.abs(y) / h)); return [x * t, y * t]; };
  const soft = (n, w, h, r) => { const o = [], m = Math.max(1, Math.round(n / 4) - 1); [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([a, b, q]) => { for (let i = 0; i <= m; i++) { const t = (q + i / m) * Math.PI / 2; o.push([a * (w - r) + r * Math.cos(t), b * (h - r) + r * Math.sin(t)]); } }); return o; };
  /** a frame: {c, r (right), u (up), n (out)} */
  const at = (f, x, y, z) => [0, 1, 2].map((k) => f.c[k] + f.r[k] * x + f.u[k] * y + f.n[k] * z);
  /** a slotted screw head */
  function screw(B, f, x, y, z, r, a) {
    const N = 14, ring = (q, d) => Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI; return at(f, x + Math.cos(t) * q, y + Math.sin(t) * q, z + d); }), c = Math.cos(a), s = Math.sin(a), L = [[-0.78, -0.13], [0.78, -0.13], [0.78, 0.13], [-0.78, 0.13]].map(([u, v]) => at(f, x + (u * c - v * s) * r, y + (u * s + v * c) * r, z + r * 0.36));
    loft(B.screw, [ring(r, -r * 0.1), ring(r, r * 0.18), ring(r * 0.8, r * 0.34)], [0, 0.5, 0.2], true); tri3(B.throat, L[0], L[1], L[2]); tri3(B.throat, L[0], L[2], L[3]);
  }
  /** the case of a round dial, w x h its size: eight corners outside, round inside, deep; four screws; glass */
  function bezel(B, f, w, h, o) {
    o = o || {}; const N = 64, a = w / 2, b = h / 2, k = Math.min(w, h) / 0.088, r = Math.min(a, b) * (o.hole || 0.9), out = o.out || 0.0075 * k, S = o.dark ? B.dark : B.grey, T = (i) => (i + 0.5) / N * 2 * Math.PI, oct = (g, d) => Array.from({ length: N }, (_, i) => { const p = eight(T(i), a + g, b + g, o.corner || 0.6); return at(f, p[0], p[1], d); }), rnd = (q, d) => Array.from({ length: N }, (_, i) => at(f, Math.cos(T(i)) * q, Math.sin(T(i)) * q, d));
    const e = 0.0011 * k; loft(S, [oct(0.0012 * k, -0.004 * k), oct(0.0012 * k, out - e), oct(0.0012 * k - e, out)], [0, 1, 1]); loft(S, [oct(0.0012 * k - e, out), rnd(r + e, out)], [0.75, 0.25]); loft(S, [rnd(r + e, out), rnd(r, out - e * 1.3)], [0.25, 0.55]); loft(B.throat, [rnd(r, out - e * 1.3), rnd(r, 0.00005)], [0, 0]);
    const q = Math.min(a, b) * 0.8, s = 0.0032 * k * (o.dark ? 0.8 : 1); if (q * Math.SQRT2 > r + s) [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, y], i) => screw(B, f, x * (a - b > 0 ? a - 0.2 * b : q), y * (b - a > 0 ? b - 0.2 * a : q), out, s, (i * 2.3 + f.c[1] * 37 + f.c[2] * 53) % 3.1)); if (!o.bare) disc(B.glass, rnd(r + e * 0.3, out - e * 1.6));
  }
  const disc = (H, L) => { const m = [0, 0, 0], n = L.length; L.forEach((p) => p.forEach((v, k) => { m[k] += v / n; })); for (let i = 0; i < n; i++) tri3(H, L[i], L[(i + 1) % n], m); };
  /** a frame round something square: a screen, a radio's front */
  function rim(B, f, w, h, o) {
    o = o || {}; const N = 28, a = w / 2, b = h / 2, t = o.t || 0.004, d = o.out || 0.003, r = o.r || 0.004, S = o.dark ? B.dark : B.grey, L = (g, z, q) => soft(N, a + g, b + g, Math.max(0.0004, q)).map(([x, y]) => at(f, x, y, z)), e = Math.min(t, d) * 0.3;
    loft(S, [L(t, -0.002, r + t), L(t, d - e, r + t), L(t - e, d, r + t - e), L(e, d, r + e), L(0, d - e, r)], [0, 1, 0.8, 0.2, 0.4]); loft(B.throat, [L(0, d - e, r), L(0, 0.00005, r)], [0, 0]); if (o.glass) disc(B.glass, L(0.0002, d - e * 2, r));
    if (o.screws) [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, y], i) => screw(B, f, x * (a + t * 0.5), y * (b + t * 0.5), d, t * 0.3, i * 0.9 + 0.3));
  }
  /** a knob standing at f.c: r its radius, h its height. Large ones are ribbed with a skirt, small ones smooth; a mark shows where they point */
  function knob(B, f, r, h, o) {
    o = o || {}; const S = o.color === "black" ? B.black : B.ivory, big = r > 0.0072 && !o.plain, N = big ? 60 : 22, ribs = big ? Math.max(10, Math.min(20, Math.round(r / 0.0009 / 2) * 2)) : 0, turn = o.turn == null ? 0.35 : o.turn, ring = (q, d, rib) => Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI, g = q * (1 - (rib || 0) * (0.5 + 0.5 * Math.cos(t * ribs))); return at(f, Math.cos(t) * g, Math.sin(t) * g, d); });
    if (big) { const e = Math.min(0.0011, h * 0.1), s = h * 0.24; loft(S, [ring(r, -0.0006), ring(r, s - e), ring(r - e, s), ring(r * 0.86, s + e * 0.4)], [0, 0.6, 0.6, 0]); loft(S, [ring(r * 0.86, s, 0.075), ring(r * 0.83, h - e * 1.4, 0.075), ring(r * 0.8 - e * 0.4, h - e * 0.35, 0.05), ring(r * 0.8 - e * 1.4, h, 0)], [0.1, 0.5, 0.5, 0.2]); loft(S, [ring(r * 0.8 - e * 1.4, h), ring(r * 0.56, h), ring(r * 0.52, h - e * 0.6)], [0.2, 0, 0.1], true); }
    else { const e = Math.min(r * 0.22, h * 0.16); loft(S, [ring(r, -0.0006), ring(r, h - e), ring(r - e * 0.3, h - e * 0.3), ring(r - e, h)], [0, 0.4, 0.5, 0.2], true); }
    if (o.mark !== false) { const M = o.color === "black" ? B.white : B.mark, c = Math.cos(turn), s = Math.sin(turn), q = big ? r * 0.8 : r * 0.72, w = r * 0.075, z = h + 0.00012, L = big ? [[-w, r * 0.1], [w, r * 0.1], [w, q * 0.95], [-w, q * 0.95]] : [[-w, -r * 0.05], [w, -r * 0.05], [w, q], [-w, q]], g = L.map(([x, y]) => at(f, x * c - y * s, x * s + y * c, z)); tri3(M, g[0], g[1], g[2]); tri3(M, g[0], g[2], g[3]); if (big) { const t = [[-w * 3, q * 0.62], [w * 3, q * 0.62], [0, q * 0.98]].map(([x, y]) => at(f, x * c - y * s, x * s + y * c, z)); tri3(M, t[0], t[1], t[2]); const v = [[-w, r + 0.0001, 0.0002], [w, r + 0.0001, 0.0002], [w, r + 0.0001, h * 0.17], [-w, r + 0.0001, h * 0.17]].map(([x, y, d]) => at(f, x * c - y * s, x * s + y * c, d)); tri3(M, v[0], v[2], v[1]); tri3(M, v[0], v[3], v[2]); } }
  }
  /** a toggle switch: a hexagon nut, a ring, a polished bat that leans (lean 1 = up, -1 = down) */
  function toggle(B, f, s, lean) {
    const ring = (n, q, d, a) => Array.from({ length: n }, (_, i) => { const t = (i + (a || 0)) / n * 2 * Math.PI; return at(f, Math.cos(t) * q, Math.sin(t) * q, d); }), v = s * 0.36 * lean, len = s * 1.9, dir = unit([0, 1, 2].map((k) => f.n[k] * Math.cos(0.36) + f.u[k] * Math.sin(0.36) * lean)), x = f.r, y = unit(cross(dir, x)), foot = at(f, 0, 0, s * 0.1), stage = (q, d) => Array.from({ length: 14 }, (_, i) => { const t = i / 14 * 2 * Math.PI, o = add(foot, dir, d); return [0, 1, 2].map((k) => o[k] + (x[k] * Math.cos(t) + y[k] * Math.sin(t)) * q); }); void v;
    loft(B.screw, [ring(6, s * 0.62, -0.0005), ring(6, s * 0.62, s * 0.2), ring(6, s * 0.54, s * 0.26)], [0, 0.6, 0.4], true); loft(B.throat, [ring(16, s * 0.4, s * 0.262), ring(16, s * 0.34, s * 0.4), ring(16, s * 0.26, s * 0.41)], [0, 0, 0], true); loft(B.metal, [stage(s * 0.17, 0), stage(s * 0.17, len * 0.3), stage(s * 0.2, len * 0.6), stage(s * 0.29, len * 0.88), stage(s * 0.27, len * 0.96), stage(s * 0.16, len)], [0, 0, 0, 0, 0, 0], true);
  }
  /** a flat thing with straight sides (a button, a plate) with its front edges taken off: L = the outline seen from the front, d = how far it stands out */
  function prism(S, f, L, d, e, wear) {
    const n = L.length, inn = (g) => L.map((p, i) => { const a = L[(i + n - 1) % n], b = L[(i + 1) % n], u = unit([p[0] - a[0], p[1] - a[1], 0]), v = unit([b[0] - p[0], b[1] - p[1], 0]), m = [-(u[1] + v[1]), u[0] + v[0]], l = Math.hypot(m[0], m[1]) || 1, k = g / Math.max(0.35, (m[0] * -u[1] + m[1] * u[0]) / l); return [p[0] + m[0] / l * k, p[1] + m[1] / l * k]; }), at3 = (Q, z) => Q.map((p) => at(f, p[0], p[1], z)), w = wear == null ? 1 : wear;
    loft(S, [at3(L, -d), at3(L, -e), at3(inn(e), 0)], [0, w, w]); const T = at3(inn(e), 0); for (let i = 1; i < n - 1; i++) tri3(S, T[0], T[i], T[i + 1], w * 0.8, w * 0.8, w * 0.8);
  }
  /** lettering: every line of it a thin flat band. c = the middle, s = the size as in ppgauges.js text() */
  function words(H, t, f, s) {
    const X = PG().pieces; if (!X.net || !X.known(t)) return; const k = s * 0.72 / 14, w = X.wide(t, s), b = 0.95 * k; let x0 = -w / 2; const put = (a, c) => { const d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-9, u = [(c[0] - a[0]) / d * b, (c[1] - a[1]) / d * b], v = [-u[1], u[0]], q = [[a[0] - u[0] * 0.8 + v[0], a[1] - u[1] * 0.8 + v[1]], [a[0] - u[0] * 0.8 - v[0], a[1] - u[1] * 0.8 - v[1]], [c[0] + u[0] * 0.8 - v[0], c[1] + u[1] * 0.8 - v[1]], [c[0] + u[0] * 0.8 + v[0], c[1] + u[1] * 0.8 + v[1]]].map((p) => at(f, p[0], p[1], 0)); tri3(H, q[0], q[1], q[2]); tri3(H, q[0], q[2], q[3]); };
    for (const l of t) { const G = X.net[l]; let p = null; const P = (x, y) => [x0 + x * k, (7 - y) * k]; G.L.forEach((q) => { if (q[0] === "M") p = [q[1], q[2]]; else if (q[0] === "L") { put(P(p[0], p[1]), P(q[1], q[2])); p = [q[1], q[2]]; } else { const m = 4; let a = p; for (let i = 1; i <= m; i++) { const z = i / m, y = 1 - z, e = [0, 1].map((j) => y * y * y * p[j] + 3 * y * y * z * q[1 + j] + 3 * y * z * z * q[3 + j] + z * z * z * q[5 + j]); put(P(a[0], a[1]), P(e[0], e[1])); a = e; } p = [q[5], q[6]]; } }); x0 += (G.w + 3.1) * k; }
  }
  const box = () => ({ grey: heap("Cases of the dials", C.grey), dark: heap("Cases, black", C.dark), throat: heap("Inside of the cases", C.throat), screw: heap("Screws of the cases", C.screw, 0.9), glass: heap("Dial glass", "#ffffff"), ivory: heap("Knobs, ivory", C.ivory, 0.7), black: heap("Knobs, black", C.black, 0.7), metal: heap("Switch bats, screw", C.metal, 0.6), mark: heap("Knob marks", C.mark), white: heap("White marks", C.white) }), parts = (B) => Object.keys(B).map((k) => part(B[k], k === "glass" ? { alpha: 0.06, glass: true } : k === "mark" || k === "white" || /^Word: /.test(k) ? { fine: true } : null)).filter(Boolean);

  /* ================================ from the board's painting ================================ */
  /** a drawing that is not painted: it only keeps where one is (Node has no canvas) */
  function still() { let m = [1, 0, 0, 1, 0, 0]; const S = [], mul = (n) => { m = [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; }, real = { save: () => S.push(m.slice()), restore: () => { if (S.length) m = S.pop(); }, translate: (x, y) => mul([1, 0, 0, 1, x, y]), scale: (x, y) => mul([x, 0, 0, y, 0, 0]), rotate: (a) => mul([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]), setTransform: (...q) => { m = q; }, getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }), measureText: () => ({ width: 10 }) }, col = { addColorStop: () => {} }; return new Proxy(real, { get: (o, k) => (k in o ? o[k] : /^create/.test(String(k)) ? () => col : () => {}), set: () => true }); }
  /** the surfaces of a cockpit: a place on the board's drawing -> the place in the cockpit */
  function where(K, panel) {
    const L = K.faces || [{ id: "board", x: 0, y: 0, w: 1200, h: panel.h || 440, c: K.board.c, right: K.board.right, up: K.board.up, W: K.board.w, H: K.board.h }];
    return (x, y) => { const f = L.find((q) => x >= q.x - 0.01 && x <= q.x + q.w + 0.01 && y >= q.y - 0.01 && y <= q.y + q.h + 0.01); if (!f) return null; const s = f.W / f.w, n = unit(cross(f.right, f.up)); return { face: f, s, sy: f.H / f.h, f: { c: [0, 1, 2].map((k) => f.c[k] + f.right[k] * (x - f.x - f.w / 2) * s - f.up[k] * (y - f.y - f.h / 2) * f.H / f.h), r: f.right, u: f.up, n } }; };
  }
  /** its glass is kept apart: only ▶ Fly shows it */
  const split = (K, L) => { K.parts = K.parts.concat(L.filter((p) => !p.glass)); K.glass = (K.glass || []).concat(L.filter((p) => p.glass)); return K; };
  const SQUARE = /^(pfd|map|eng|a3sys)$/;
  function dress(K, panel, o) {
    o = o || {}; const G = PG(), W = where(K, panel), B = box(), seen = [], d = G.demo(2), H = { needle: () => {}, hub: () => {}, round: (g, i) => { const c = W(i.x + i.w / 2, i.y + i.h / 2); if (!c || Object.keys(c.face.moves || {}).length) return; seen.push(i.k); const w = Math.min(i.w, i.h); bezel(B, c.f, w * c.s, w * c.sy, { dark: !K.drawn }); }, knob: (g, x, y, r) => { const m = g.getTransform(), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f, c = W(X, Y); if (!c || Object.keys(c.face.moves || {}).length) return; const R = r * Math.hypot(m.a, m.b) * c.s; knob(B, c.f, R, R * 1.15 + 0.004 * (K.k || 1), { color: "black", turn: X * 0.37 + Y * 0.11 }); } };
    G.setReal(true, H); try { const g = still(); panel.items.forEach((i) => { try { g.setTransform(1, 0, 0, 1, 0, 0); G.one(g, i, d, panel.theme); } catch (e) { /* a dial that needs a real canvas */ } }); } finally { G.setReal(false); }
    panel.items.forEach((i) => { const c = SQUARE.test(i.k) ? W(i.x + i.w / 2, i.y + i.h / 2) : null; if (!c || Object.keys(c.face.moves || {}).length) return; rim(B, c.f, i.w * c.s, i.h * c.sy, { t: 0.0045 * (K.k || 1), out: 0.004 * (K.k || 1), r: 0.006 * (K.k || 1), dark: true, glass: true, screws: false }); });
    split(K, parts(B)); K.real = true; K.dials = seen.length; return K;
  }

  /* ================================ the drawn cockpit's controls, made again ================================ */
  /** the plates of a cockpit: which way the things on them look */
  function planes(L, eye) { return L.map((p) => { const by = []; p.T.forEach((t) => { const g = cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0])), a = Math.hypot(...g) / 2; if (a < 1e-12) return; const n = unit(g); let q = by.find((z) => dot(z.n, n) > 0.995); if (!q) by.push(q = { n, a: 0, d: 0 }); q.a += a; q.d += a * dot(n, t.p[0]); }); by.forEach((q) => { q.d /= q.a; }); const v = by.filter((q) => dot(q.n, sub(eye, p.c)) > 0).sort((x, y) => y.a - x.a)[0]; if (!v) return null; let r = 0; p.T.forEach((t) => t.p.forEach((k) => { r = Math.max(r, Math.hypot(...sub(k, p.c))); })); return { n: v.n, d: v.d, c: p.c, r }; }).filter(Boolean); }
  function lie(P, c, eye) { let best = null; P.forEach((p) => { const h = Math.abs(dot(p.n, c) - p.d), r = Math.hypot(...sub(c, p.c)); if (h < 0.04 && r < p.r * 1.05 + 0.01) { const s = h + r * 0.02; if (!best || s < best.s) best = { s, n: p.n }; } }); return best ? best.n : null; }
  /** a frame on a front with the normal n: up = as near to straight up as it can be (on a flat pedestal: away from the pilots) */
  function frame(c, n) { const r = unit(cross(Math.abs(n[2]) > 0.94 ? [-1, 0, 0] : [0, 0, 1], n)), u = cross(n, r); return { c, r, u, n }; }
  /** a piece seen along n: its front's outline, how far it stands out */
  function front(p, n) {
    let hi = -1e9, lo = 1e9; p.T.forEach((t) => t.p.forEach((v) => { const d = dot(v, n); hi = Math.max(hi, d); lo = Math.min(lo, d); })); const f = frame(add(p.c, n, hi - dot(p.c, n)), n), S = new Map(); p.T.forEach((t) => t.p.forEach((v) => { if (dot(v, n) < hi - 0.0004) return; const q = sub(v, f.c), x = dot(q, f.r), y = dot(q, f.u); S.set(Math.round(x * 2e4) + "," + Math.round(y * 2e4), [x, y]); }));
    const A = [...S.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (Q) => { const o = []; Q.forEach((q) => { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (q[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (q[0] - o[o.length - 2][0]) <= 1e-10) o.pop(); o.push(q); }); o.pop(); return o; }, L = A.length > 2 ? half(A).concat(half(A.slice().reverse())) : []; let r = 0; L.forEach((q) => { r = Math.max(r, Math.hypot(q[0], q[1])); });
    const mx = L.reduce((a, q) => [Math.min(a[0], q[0]), Math.max(a[1], q[0]), Math.min(a[2], q[1]), Math.max(a[3], q[1])], [1e9, -1e9, 1e9, -1e9]); return { f, L, d: hi - lo, r, w: mx[1] - mx[0], h: mx[3] - mx[2], m: [(mx[0] + mx[1]) / 2, (mx[2] + mx[3]) / 2] };
  }
  const WORD = { "Button words": ["OFF", C.white], "Amber words": ["FAULT", "#eda33a"], "Green words": ["AUTO", "#58cf66"] };
  /** one drawn thing after another: x = {P: planes, eye, B: the heaps, skip(c): leave this one out} -> true = made again, false = keep the drawn one */
  function redo(name, p, x) {
    const n = lie(x.P, p.c, x.eye); if (!n) return false; const q = front(p, n); if (q.L.length < 3 || q.d < 0.0008) return false; const mid = { c: at(q.f, q.m[0], q.m[1], -q.d), r: q.f.r, u: q.f.u, n }, B = x.B, col = (key, c, cr) => B[key] || (B[key] = heap(key, c, cr));
    if (/knobs?$/i.test(name)) { const r = Math.max(q.w, q.h) / 2; if (r > 0.03 || r < 0.002) return false; knob(B, mid, r, q.d, { color: /black/i.test(name) ? "black" : "ivory", turn: (p.c[1] * 61 + p.c[0] * 37) % 2.4 - 1.2 }); return true; }
    if (/gauges$/i.test(name)) { const s = Math.max(q.w, q.h); if (s < 0.018) return false; bezel(B, Object.assign({}, q.f, { c: at(q.f, q.m[0], q.m[1], 0.0002) }), s * 1.12, s * 1.12, { out: 0.0045 * s / 0.05 }); return false; }
    if (/toggles$/i.test(name)) { toggle(B, mid, Math.max(0.0065, Math.min(q.w, q.h) * 0.75), Math.round(p.c[1] * 1000) % 3 ? 1 : -1); return true; }
    if (WORD[name]) { // the words stand on their button, one half each: what it says when it is off, and when something is wrong (the drawing had them on the buttons' left edges)
      const [t, c] = WORD[name]; let b = null, l = 0.02; (x.on || []).forEach((k) => { const r = Math.hypot(...sub(k.c, p.c)); if (r < l) { l = r; b = k; } }); const w = b ? front(b, n) : q, s = b ? Math.min(0.0062, w.w * 0.3) : Math.min(0.0062, q.w * 0.5); words(col("Word: " + t, c), t, Object.assign({}, w.f, { c: at(w.f, w.m[0], w.m[1] + (b ? (t === "OFF" ? -0.2 : 0.22) * w.h : 0), 0.0003) }), s); return true; }
    if (/plates?$/i.test(name) && q.L.length <= 12) { const big = Math.min(q.w, q.h) > 0.028; prism(col(name, x.color), q.f, q.L, q.d, 0.0011, 1); if (big && q.L.length === 4) q.L.forEach((c, i) => { const l = Math.hypot(c[0] - q.m[0], c[1] - q.m[1]), s = 0.0066 / l * Math.SQRT2; screw(B, q.f, c[0] + (q.m[0] - c[0]) * Math.min(0.5, 0.0055 / Math.max(1e-4, Math.abs(c[0] - q.m[0]))), c[1] + (q.m[1] - c[1]) * Math.min(0.5, 0.0055 / Math.max(1e-4, Math.abs(c[1] - q.m[1]))), 0, 0.0023, i + p.c[1] * 41); void s; }); return true; }
    if (/buttons?( \d)?$|keys$|keypad$|rockers$|guards$|guard$|levers$|lights?$|screens?$|displays$/i.test(name) && q.L.length <= 48 && Math.max(q.w, q.h) < 0.14) { if (/screens?$|displays$/i.test(name)) { const f = Object.assign({}, q.f, { c: at(q.f, q.m[0], q.m[1], 0) }); if (q.L.length > 12) return false; rim(B, f, q.w, q.h, { t: 0.0016, out: 0.0016, r: 0.001, dark: true, glass: true }); return false; } prism(col(name, x.color), q.f, q.L, q.d, Math.min(0.0013, Math.min(q.w, q.h) * 0.16, q.d * 0.4), 0.55); return true; }
    return false;
  }
  const api = { C, heap, tri3, loft, part, bezel, rim, knob, toggle, prism, words, screw, box, parts, still, where, split, dress, planes, lie, front, frame, redo, at };
  if (node) { module.exports = api; return; }

  /* ================================ the page: the hands ================================ */
  /** solid hands over the dials: begin(), needle() for each the painter names, end(). The painter still paints their shadow on the face */
  function hands(T, K, panel) {
    const W = where(K, panel), G = new T.Group(), pool = new Map(), M = {}; let scale = 1, rank = 0, last = null;
    const mat = (c) => M[c] || (M[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0, emissive: c, emissiveIntensity: 0.12 })), stem = new T.MeshStandardMaterial({ color: 0x17191b, roughness: 0.45 }), hubM = new T.MeshStandardMaterial({ color: 0x1d2022, roughness: 0.35, metalness: 0.2 });
    const geo = (len, w, tail) => { const b = len * 0.42, H = heap("", "", 0.9), S = heap("", "", 0.9), e = [[0, -len, 6.2], [w * 0.62, -len + w * 2.1, 6], [w * 0.5, -b, 6], [w * 0.2, -b + w * 0.7, 6], [-w * 0.2, -b + w * 0.7, 6], [-w * 0.5, -b, 6], [-w * 0.62, -len + w * 2.1, 6]].map(([x, y, z]) => [x, -y, z]), ridge = [[0, len - w * 1.2, 7.6], [0, b, 7.6]], u = (p) => [p[0], p[1], 5], f = (h, a, c, d) => { const n = cross(sub(c, a), sub(d, a)); if (n[2] < 0) tri3(h, a, d, c); else tri3(h, a, c, d); };
      f(H, e[0], e[1], ridge[0]); f(H, e[1], e[2], ridge[1]); f(H, e[1], ridge[1], ridge[0]); f(H, e[2], e[3], ridge[1]); f(H, e[3], e[4], ridge[1]); f(H, e[4], e[5], ridge[1]); f(H, e[5], e[6], ridge[1]); f(H, e[6], ridge[0], ridge[1]); f(H, e[6], e[0], ridge[0]); for (let i = 0; i < 7; i++) { const a = e[i], c = e[(i + 1) % 7]; tri3(H, u(a), u(c), c); tri3(H, u(a), c, a); }
      const s = w * 0.17, Q = [[-s, -tail], [s, -tail], [s, b], [-s, b]], hi = Q.map(([x, y]) => [x, y, 6.1]), lo = Q.map(([x, y]) => [x, y, 5]); tri3(S, hi[0], hi[1], hi[2]); tri3(S, hi[0], hi[2], hi[3]); for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; tri3(S, lo[i], lo[k], hi[k]); tri3(S, lo[i], hi[k], hi[i]); } return [H, S].map((h) => { const p = part(h), g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(p.nrm, 3)); return g; }); };
    const take = (key, mk) => { let q = pool.get(key); if (!q) pool.set(key, q = { n: 0, L: [] }); if (q.n >= q.L.length) { const o = mk(q.L[0]); o.matrixAutoUpdate = false; o.traverse((m) => { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; }); G.add(o); q.L.push(o); } const o = q.L[q.n++]; o.visible = true; return o; };
    /** its place from where the painter stands: the drawing's y runs down, the cockpit's up */
    const put = (o, g, a, lift) => { const m = g.getTransform(), x = m.e / scale, y = m.f / scale, c = W(x, y); if (!c) { o.visible = false; return false; } const s = Math.hypot(m.a, m.b) / scale * c.s, t = Math.atan2(m.b, m.a) + a, C2 = Math.cos(t), S2 = Math.sin(t), f = c.f, X = [0, 1, 2].map((k) => (f.r[k] * C2 - f.u[k] * S2) * s), Y = [0, 1, 2].map((k) => (f.r[k] * S2 + f.u[k] * C2) * s), Z = f.n.map((v) => v * s); o.matrix.set(X[0], Y[0], Z[0], f.c[0] + Z[0] * lift, X[1], Y[1], Z[1], f.c[1] + Z[1] * lift, X[2], Y[2], Z[2], f.c[2] + Z[2] * lift, 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true; return true; };
    const shadow = (g, a, len, w, tail) => { const b = len * 0.42; g.save(); g.translate(2.4, 4.6); g.rotate(a); g.fillStyle = "rgba(0,0,0,.34)"; g.beginPath(); g.moveTo(0, -len); g.lineTo(w * 0.7, -len + w * 2.1); g.lineTo(w * 0.6, -b); g.lineTo(w * 0.3, -b); g.lineTo(w * 0.3, tail); g.lineTo(-w * 0.3, tail); g.lineTo(-w * 0.3, -b); g.lineTo(-w * 0.6, -b); g.lineTo(-w * 0.7, -len + w * 2.1); g.closePath(); g.fill(); g.restore(); };
    return { group: G, count: () => G.children.filter((o) => o.visible).length, begin(k) { scale = k; last = null; pool.forEach((q) => { q.n = 0; }); }, end() { pool.forEach((q) => { for (let i = q.n; i < q.L.length; i++) q.L[i].visible = false; }); },
      hook: { needle(g, a, len, w, c, tail) { const m = g.getTransform(), at2 = Math.round(m.e / 40) + "," + Math.round(m.f / 40); rank = at2 === last ? rank + 1 : 0; last = at2; shadow(g, a, len, w, tail); const col = c === "#ffffff" ? "#f2f0e8" : c, o = take([len.toFixed(1), w, tail, col].join(), () => { const [A, S] = geo(len, w, tail), q = new T.Group(); q.add(new T.Mesh(A, mat(col)), new T.Mesh(S, c === "#ffffff" || c === "#eceae2" ? stem : mat(col))); return q; }); put(o, g, a, -2.6 + rank * 2.3); }, hub(g, r) { const o = take("hub" + r, () => { const q = new T.Group(), c = new T.CylinderGeometry(r * 0.82, r, 10, 28); c.rotateX(Math.PI / 2); c.translate(0, 0, 5.4); q.add(new T.Mesh(c, hubM)); return q; }); put(o, g, 0, rank * 1.2); } },
      dispose() { G.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); Object.values(M).concat([stem, hubM]).forEach((m) => m.dispose()); } };
  }
  api.hands = hands; root.PPInstr = api;
})(typeof window !== "undefined" ? window : globalThis);
