/* bitGen Studio — ext/pushpulldock/ppaerogeo.js (3.544.0): THE AIRCRAFT IN 3D (window.PPAeroGeo / require() - pure). Tim's words are in ppfoil.js.
 *
 *   build(S) -> {parts, up, box}   parts [{k, name, color, alpha, pos, idx, ref, spin}] in the Sketcher's own axes (metres, Z up, the nose to the front view),
 *            each a closed body. Every control surface is a part of its own, turned about its hinge line by the angle it is set to; the wheels fold away by gear.up.
 *            ref = per corner [surface, side, share of the span, share of the chord, 1 top / -1 underneath] - what the pressure and stress colours are read by;
 *            spin = {at, dir} the propeller's axis;  up = how high the body's middle stands (the wheels touch z = 0)
 *   toWorld(S, up)(p)  a point of the calculations (x back, y right, z up) in the Sketcher
 *   volume(part)       its volume (closed = right, whatever point it is measured from) */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, P = node ? require("./ppaero.js") : root.PPAero, F = node ? require("./ppfoil.js") : root.PPFoil;
  const RAD = Math.PI / 180, lerp = (a, b, k) => a + (b - a) * k, clamp = F.clamp;
  const COL = { wing: "#e8e4da", ctl: "#f59e2c", flap: "#c96f1b", tab: "#d64545", tail: "#e8e4da", body: "#d8d2c4", glass: "#7fb2d9", dark: "#2f3338", metal: "#9aa3ab", chrome: "#dfe5ea", tyre: "#23262a", canard: "#e8e4da" };
  const new_ = (k, name, color, q) => Object.assign({ k, name, color, alpha: 1, pos: [], idx: [], ref: null }, q);
  /** rings of the same number of points -> a closed body; caps = pairs [i, j, k] of the ring's own points (or a fan) */
  function loft(part, rings, refs, cap) {
    const n = rings[0].length, b = part.pos.length / 3; rings.forEach((r) => r.forEach((p) => part.pos.push(p[0], p[1], p[2]))); if (refs) { part.ref = part.ref || []; refs.forEach((r) => r.forEach((q) => part.ref.push(q))); }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = b + i * n + j, c = b + i * n + (j + 1) % n, d = a + n, e = c + n; part.idx.push(a, c, e, a, e, d); }
    const T = cap || Array.from({ length: n - 2 }, (_, i) => [0, i + 1, i + 2]), z = b + (rings.length - 1) * n; T.forEach(([i, j, k]) => { part.idx.push(b + k, b + j, b + i, z + i, z + j, z + k); });
    return part;
  }
  /** a section's ring from its top and bottom points of the same x: over the top to the back, back underneath */
  const ringCap = (m) => { const T = [], n = 2 * m, top = (i) => i, bot = (i) => n - 1 - i; for (let i = 0; i < m - 1; i++) T.push([top(i), top(i + 1), bot(i + 1)], [top(i), bot(i + 1), bot(i)]); return T; };
  /** places along a surface: signed share of the half span -> {x, y, z, c, tw, g} */
  function lay(place) { return (e) => { const s = e < 0 ? -1 : 1, a = Math.abs(e), p = place(a), q = Object.assign({}, p); let g = p.g; if (a > 0.004 && a < 0.996) g = (place(a - 0.003).g + place(a + 0.003).g) / 2; else if (a <= 0.004) g = 0; q.y = s * p.y; q.g = s * g; if (p.fin) { q.y = p.y; q.g = Math.PI / 2; } return q; }; }
  const at3 = (p, x, z) => { const a = p.tw * RAD, u = (x - 0.25) * p.c, v = z * p.c, w = -u * Math.sin(a) + v * Math.cos(a); return [p.x + u * Math.cos(a) + v * Math.sin(a), p.y - w * Math.sin(p.g), p.z + w * Math.cos(p.g)]; };
  const turn = (hx, hz, d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return (x, z) => [hx + (x - hx) * c + (z - hz) * s, hz - (x - hx) * s + (z - hz) * c]; };
  const cosx = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (1 - Math.cos(Math.PI * i / n)) / 2);
  /** one lifting surface: foil, the stations' places, and what hinges where: ctl(e) -> null | {id, c, d, type, tab {c, d}, name, color} */
  function surface(out, o) {
    const f = F.get(o.foil), E = [...new Set(o.cuts.map((v) => +v.toFixed(5)))].sort((a, b) => a - b), fine = [E[0]]; for (let i = 1; i < E.length; i++) { const k = Math.max(1, Math.ceil((E[i] - E[i - 1]) / 0.08)); for (let j = 1; j <= k; j++) fine.push(lerp(E[i - 1], E[i], j / k)); }
    const groups = []; for (let i = 1; i < fine.length; i++) { const c = o.ctl ? o.ctl((fine[i] + fine[i - 1]) / 2) : null, id = c ? c.id : "", g = groups[groups.length - 1]; if (g && g.id === id) g.e.push(fine[i]); else groups.push({ id, c, e: [fine[i - 1], fine[i]] }); }
    const main = new_(o.k, o.name, o.color), add = (part, es, xs, top, bot, tf) => {
      const m = xs.length, R = [], Q = []; es.forEach((e) => { const p = o.at(e), r = [], q = [], s = o.fin != null ? (o.fin ? -1 : 1) : e < 0 ? -1 : 1; const put = (x, z, u) => { const t = tf ? tf(x, z) : [x, z]; r.push(at3(p, t[0], t[1])); q.push([o.k, s, Math.abs(e), x, u]); }; xs.forEach((x) => put(x, top(x), 1)); for (let i = m - 1; i >= 0; i--) put(xs[i], bot(xs[i]), -1); R.push(r); Q.push(q); });
      loft(part, R, Q, ringCap(m));
    };
    const TE = 0.0015, up = (x) => f.up(x) + TE * x * x, lo = (x) => f.lo(x) - TE * x * x;     // the back edge a little thick, so that it is a body and can be printed
    groups.forEach((g) => {
      const c = g.c; if (!c || c.type === "spoiler") { add(main, g.e, cosx(0, 1, 26), up, lo); if (c) { const x0 = 0.6, x1 = 0.74, th = 0.006, es = g.e, p = new_("ctl", c.name, c.color); const T = (x) => up(x) + th + 0.001, B = (x) => up(x) + 0.001; add(p, es, cosx(x0, x1, 3), T, B, turn(x0, up(x0), -c.d)); out.push(p); } return; }
      const xh = 1 - c.c, zc = (up(xh) + lo(xh)) / 2, r = (up(xh) - lo(xh)) / 2 * 0.92, gap = 0.006, k = clamp(c.d / Math.max(1, c.max || 40), 0, 1);
      if (c.type === "split") {
        const mid = (x) => (x <= xh ? lo(x) : lerp(lo(x), up(x), 0.45)); add(main, g.e, cosx(0, xh, 20).concat([xh + 1e-4], cosx(xh, 1, 10).slice(1)), up, mid);
        const p = new_("flap", c.name, c.color); add(p, g.e, cosx(xh + 0.002, 0.998, 8), (x) => lerp(lo(x), up(x), 0.38), lo, turn(xh, lo(xh), c.d)); out.push(p); return;
      }
      const nose = xh - r * 0.92; add(main, g.e, cosx(0, nose - gap, 20), up, lo);
      const T = (x) => (x >= xh ? up(x) : zc + r * Math.sqrt(Math.max(0, 1 - Math.pow((xh - x) / r, 2))) + (up(xh) - zc - r) * clamp(1 - (xh - x) / r, 0, 1)), B = (x) => (x >= xh ? lo(x) : zc - r * Math.sqrt(Math.max(0, 1 - Math.pow((xh - x) / r, 2))) - (zc - r - lo(xh)) * clamp(1 - (xh - x) / r, 0, 1));
      const slide = c.type === "fowler" ? 0.72 * c.c * Math.min(1, 1.5 * k) : c.type === "slotted" ? 0.035 * k : 0, drop = c.type === "fowler" || c.type === "slotted" ? 0.022 * k : 0, spin = turn(xh, c.type === "frise" || c.type === "slotted" || c.type === "fowler" ? lo(xh) : zc, c.d), tf = (x, z) => { const q = spin(x, z); return [q[0] + slide, q[1] - drop]; };
      const front = [nose, nose + r * 0.1, nose + r * 0.35, xh - r * 0.3, xh], xs = (to) => [...new Set(front.concat(cosx(xh, to, 8).slice(1)))].filter((x) => x <= to + 1e-9), p = new_(c.k || "ctl", c.name, c.color);
      if (!c.tab) add(p, g.e, xs(1), T, B, tf);
      else {                                                             // the trim tab: a piece of the back edge, on its own hinge
        const a = lerp(g.e[0], g.e[g.e.length - 1], c.tab.from), b = lerp(g.e[0], g.e[g.e.length - 1], c.tab.to), xt = 1 - c.c * c.tab.c, cut = (u, v) => [u].concat(g.e.filter((e) => e > u + 1e-4 && e < v - 1e-4), [v]), zt = (up(xt) + lo(xt)) / 2, e0 = g.e[0], e1 = g.e[g.e.length - 1];
        if (a - e0 > 1e-3) add(p, cut(e0, a), xs(1), T, B, tf); add(p, cut(a, b), xs(xt - 0.004), T, B, tf); if (e1 - b > 1e-3) add(p, cut(b, e1), xs(1), T, B, tf);
        const q = new_("tab", c.tab.name || "Trim tab", COL.tab), s2 = turn(xt, zt, c.tab.d); add(q, cut(a, b), cosx(xt, 1, 4), T, B, (x, z) => { const w = s2(x, z); return tf(w[0], w[1]); }); out.push(q);
      }
      out.push(p);
    });
    out.push(main); return main;
  }
  /* ---------------- round things */
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(2 * Math.PI * i / n));
  /** a body turned round an axis: prof [[along, radius] …] from c in the direction d */
  function lathe(part, c, d, prof, n) {
    const l = Math.hypot(...d) || 1, w = d.map((v) => v / l), h = Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]], ul = Math.hypot(...u), U = u.map((v) => v / ul), V = [w[1] * U[2] - w[2] * U[1], w[2] * U[0] - w[0] * U[2], w[0] * U[1] - w[1] * U[0]];
    return loft(part, prof.map(([a, r]) => ring(n || 16, (t) => [0, 1, 2].map((k) => c[k] + w[k] * a + (U[k] * Math.cos(t) - V[k] * Math.sin(t)) * Math.max(1e-5, r)))));
  }
  const rod = (part, a, b, r0, r1) => { const d = [0, 1, 2].map((k) => b[k] - a[k]); return lathe(part, a, d, [[0, r0], [Math.hypot(...d), r1 == null ? r0 : r1]], 10); };
  const wheel = (part, c, r, w) => lathe(part, [c[0], c[1] - w / 2, c[2]], [0, 1, 0], [[0, r * 0.72], [w * 0.14, r * 0.92], [w * 0.36, r], [w * 0.64, r], [w * 0.86, r * 0.92], [w, r * 0.72]], 28);
  const egg = (part, c, a, b, h, tail) => loft(part, Array.from({ length: 15 }, (_, i) => { const t = -1 + 2 * i / 14, x = t < 0 ? t : t * (tail || 1), k = Math.sqrt(Math.max(0.0004, 1 - t * t)); return ring(16, (q) => [c[0] + a * x, c[1] - b * k * Math.cos(q), c[2] + h * k * Math.sin(q)]); }));
  /** 3.549.0: a body with a closed cabin, and its panes: thin closed plates that lie on it */
  function cabin(out, S, K) {
    const b = S.body, sq = lerp(2.2, 3.4, b.shape), S3 = (u) => u * u * (3 - 2 * u), inC = (x) => S3(clamp((x - K.xb) / (K.xr - K.xb), 0, 1)) * (1 - S3(clamp((x - K.xe) / (K.xt - K.xe), 0, 1)));
    /** a point of the outside: t = the angle round it, 0 at the side, 90° on top; over the sill it leans in */
    const at = (x, t) => { const q = P.bodyAt(S, x), top = P.topAt(S, x, K), c = Math.cos(t), s = Math.sin(t), f = Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(s), sq), -1 / sq), z = q.mid + (s > 0 ? top - q.mid : q.h) * s * f, lean = 1 - 0.2 * inC(x) * clamp((z - K.sill) / (K.H - K.sill), 0, 1); return [x, q.w * c * f * lean, z]; };
    const p = new_("body", "Body", COL.body), X = [...new Set([...Array.from({ length: 61 }, (_, i) => i / 60 * b.len), K.xb, K.xr, K.xe, K.xt].map((v) => +v.toFixed(4)))].sort((u, v) => u - v).filter((v, i, L) => !i || v - L[i - 1] > 0.004 * b.len);
    out.push(loft(p, X.map((x, i) => { const last = i === X.length - 1, m = P.bodyAt(S, x).mid; return ring(56, (t) => { if (!i) return [0, -0.02 * b.w * Math.cos(t), m + 0.02 * b.h * Math.sin(t)]; const r = at(x, t); return last ? [x, -Math.max(0.012 * b.w, Math.abs(r[1])) * Math.sign(Math.cos(t) || 1), r[2]] : [x, -r[1], r[2]]; }); })));
    const angle = (x, z) => { let lo = 0, hi = Math.PI / 2; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(x, m)[2] < z) lo = m; else hi = m; } return (lo + hi) / 2; }, off = 0.007 * b.h, up = 50 * RAD;
    const pane = (xa, xb, from, to) => { const q = new_("body", "Window", COL.glass, { alpha: 0.75 }), n = 14, m = 12, R = []; for (let i = 0; i <= n; i++) { const x = lerp(xa, xb, i / n), a = from(x), c = to(x), O = [], I = []; for (let j = 0; j <= m; j++) { const t = lerp(a, c, j / m), v = at(x, t), dx = at(x + 0.01, t), dt = at(x, t + 0.01), A = [0, 1, 2].map((k) => dx[k] - v[k]), B = [0, 1, 2].map((k) => dt[k] - v[k]), N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = Math.hypot(...N) || 1, g = (N[1] * v[1] + N[2] * (v[2] - K.sill * 0.5) < 0 ? -1 : 1) / l; O.push([0, 1, 2].map((k) => v[k] + N[k] * g * off)); I.push([0, 1, 2].map((k) => v[k] - N[k] * g * off * 0.6)); } R.push(O.concat(I.reverse())); } return loft(q, R, null, ringCap(m + 1)); };
    const flip = (q) => { const r = new_(q.k, q.name, q.color, { alpha: q.alpha }); r.pos = q.pos.map((v, i) => (i % 3 === 1 ? -v : v)); r.idx = q.idx.slice(); return r; }, both = (q) => { out.push(q, flip(q)); }, d = 0.035 * b.h, sill = (x) => Math.min(angle(x, K.sill), up - 0.02);
    const L = K.xr - K.xb, T = K.xt - K.xe; both(pane(K.xb + 0.1 * L, K.xr - 0.07 * L, () => 57 * RAD, () => 88.6 * RAD)); both(pane(K.xb + 0.22 * L, K.xm - d, sill, () => up)); both(pane(K.xm + d, K.xe + 0.42 * T, sill, () => up)); out.push(pane(K.xe + 0.12 * T, K.xe + 0.72 * T, () => 60 * RAD, () => 120 * RAD));
  }
  /** 3.552.0: a body after a drawing, with its cowling (ppaeroform.js) */
  const FM = node ? require("./ppaeroform.js") : root.PPAeroForm, TOOLS = { make: new_, COL, loft, ringCap, rod: (p, a, b, r0, r1) => rod(p, a, b, r0, r1), egg: (...q) => egg(...q), at3 }, LI = () => (node ? require("./ppaerolight.js") : root.PPAeroLight);
  function body(out, S) {
    if (FM.on(S)) { FM.body(out, S, TOOLS); FM.details(out, S, TOOLS); return; }
    const K = P.cabinOf(S); if (K) return cabin(out, S, K);
    const b = S.body, p = new_("body", "Body", COL.body), xs = []; for (let i = 0; i <= 40; i++) xs.push(i / 40); const sq = lerp(2, 3.2, b.shape);
    const R = [[0, 0.02], ...xs.slice(1).map((u) => [u, 1])].map(([u, k]) => { const q = P.bodyAt(S, u * b.len), w = Math.max(q.w, b.w * 0.012) * (k < 1 ? 0.02 : 1), h = Math.max(q.h, b.h * 0.012) * (k < 1 ? 0.02 : 1); return ring(28, (t) => { const c = Math.cos(t), s = Math.sin(t), f = Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(s), sq), -1 / sq); return [u * b.len, -w * c * f, q.mid + h * s * f]; }); });
    out.push(loft(p, R));
    if (b.cabin) {                                                       // the window: in front of a high wing, over a low one
      const w = S.wing, high = w.pos > 0.7, x1 = high ? w.x + w.root * 0.25 : Math.min(b.len * 0.62, w.x + w.root * 0.75), L = Math.max(b.h * 0.9, Math.min(b.len * 0.24, x1 - b.len * b.nose * 0.45)), cx = Math.max(b.len * b.nose * 0.5 + L / 2, x1 - L / 2), q = P.bodyAt(S, cx);
      out.push(egg(new_("body", "Window", COL.glass, { alpha: 0.75 }), [cx - L * 0.12, 0, q.mid + q.h * 0.62], L / 2, q.w * 0.86, high ? q.h * 0.5 : q.h * 0.72, 1.25));
    }
  }
  function prop(out, S, x, y, z, dir, sp) {
    const e = S.eng, r = e.dia / 2, hub = r * 0.13, spin = { at: [x, y, z], dir: [1, 0, 0] }, a = new_("eng", "Propeller", COL.dark, { spin }), c = new_("eng", "Spinner", COL.ctl, { spin });
    lathe(c, [x, y, z], [-dir, 0, 0], sp ? [[-sp.back, sp.r], [0, sp.r * 0.99], [0.22, 0.92], [0.42, 0.78], [0.62, 0.58], [0.8, 0.35], [0.93, 0.15], [1, 0.03]].map((v, i) => (i < 2 ? v : [v[0] * sp.tip, v[1] * sp.r])) : [[-hub * 0.7, hub], [hub * 0.4, hub], [hub * 1.2, hub * 0.7], [hub * 1.8, hub * 0.05]], sp ? 36 : 18);
    for (let i = 0; i < e.blades; i++) { const t = 2 * Math.PI * i / e.blades + (sp ? 1.22 : 0), R = [0.1, 0.25, 0.45, 0.7, 0.9, 1].map((k) => { const ch = r * 0.17 * Math.sin(Math.PI * clamp(0.18 + 0.72 * k, 0, 1)) * (k > 0.95 ? 0.5 : 1), tw = lerp(62, 18, k) * RAD, th = ch * 0.13; return [[-ch / 2, 0], [0, th], [ch / 2, 0], [0, -th]].map(([u, v]) => { const px = (u * Math.sin(tw) + v * Math.cos(tw)) * dir, q = u * Math.cos(tw) - v * Math.sin(tw), ry = k * r; return [x + px, y + ry * Math.cos(t) - q * Math.sin(t), z + ry * Math.sin(t) + q * Math.cos(t)]; }); }); loft(a, dir > 0 ? R : R.map((g) => g.slice().reverse())); }
    out.push(c, a);
  }
  /** the fan one sees in the intake */
  const prop0 = (e, x, y, z) => { const f = new_("eng", "Fan", "#4b5563"); lathe(f, [x, y, z], [1, 0, 0], [[-0.1 * e.dia, 0.004], [0, 0.12 * e.dia], [0.01, 0.39 * e.dia], [0.06, 0.39 * e.dia]], 24); return f; };
  function engines(out, S) {
    const e = S.eng, b = S.body; if (e.type === "none") return;
    if (e.type === "nose" && FM.on(S)) { const s = FM.spin(S); FM.cowl(out, S, TOOLS); return prop(out, S, s.x, 0, s.z, 1, s); }
    if (e.type === "nose") return prop(out, S, -0.004 * b.len, 0, P.bodyAt(S, 0).mid, 1);
    if (e.type === "rear") { const q = P.bodyAt(S, b.len); return prop(out, S, b.len * 1.004, 0, q.mid, -1); }
    const r = e.dia / 2, pod = (x, y, z, L) => { const p = new_("eng", "Engine", COL.metal); lathe(p, [x, y, z], [1, 0, 0], [[0.12 * L, r * 0.62], [0.02 * L, r * 0.78], [0, r * 0.86], [0.03 * L, r * 0.95], [0.3 * L, r], [0.7 * L, r * 0.9], [L, r * 0.6], [0.94 * L, r * 0.5]], 26); out.push(p); };
    if (e.type === "jets") { const x = b.len * 0.68, L = Math.min(b.len * 0.2, e.dia * 2.6), q = P.bodyAt(S, x + L / 2); [1, -1].forEach((s) => { const y = s * (q.w + r * 1.35), z = q.mid + q.h * 0.45; pod(x, y, z, L); const p = new_("eng", "Pylon", COL.body); loft(p, [[0.15, 0], [0.8, 0]].map(([u]) => { const X = x + u * L, a = [s * q.w * 0.7, y], h = r * 0.14; return s > 0 ? [[X, a[0], z - h], [X, a[1], z - h], [X, a[1], z + h], [X, a[0], z + h]] : [[X, a[1], z - h], [X, a[0], z - h], [X, a[0], z + h], [X, a[1], z + h]]; })); out.push(p); }); return; }
    if (e.type === "pods") { const o = P.podAt(S), L = o.L, d = e.dia; [1, -1].forEach((s) => { const y = s * o.y, x = o.x, z = o.z; pod(x, y, z, L); out.push(prop0(e, x + 0.09 * L, y, z)); const q = new_("eng", "Pylon", COL.body), h = 0.05 * d; loft(q, [[x + 0.3 * L, z + 0.4 * d, 0], [x + 0.72 * L, z + 0.3 * d, 1]].map(([X, Z]) => [[X, y - h, Z], [X, y + h, Z], [X, y + h, Z + 0.22 * d], [X, y - h, Z + 0.22 * d]])); out.push(q); }); return; }   // 3.568.0: two fans hung under the wing
    const w = S.wing, zw = P.wingZ(S); [1, -1].forEach((s) => { const p = P.place(w, clamp((b.w / 2 + e.dia * 0.62) / (w.span / 2), 0.12, 0.7), zw, w.brk, w.dih, w.dih2, 0, 0), x = p.x - p.c * 0.25, rr = Math.max(e.dia * 0.13, 0.05 * p.c), q = new_("eng", "Engine", COL.metal); lathe(q, [x - p.c * 0.55, s * p.y, p.z], [1, 0, 0], [[0, rr * 0.8], [p.c * 0.12, rr], [p.c * 0.6, rr], [p.c * 1.1, rr * 0.3]], 22); out.push(q); prop(out, S, x - p.c * 0.56, s * p.y, p.z, 1); });
  }
  const ground = (S) => (S.gear.type === "none" ? -S.body.h / 2 : -S.body.h / 2 - S.gear.h - S.gear.wheel / 2);
  function gear(out, S) {
    const g = S.gear, b = S.body, r = g.wheel / 2; if (g.type === "none") return; const zg = ground(S), leg = Math.max(0.045 * g.wheel, 0.05 * g.h), low = S.wing.pos < 0.3;
    /** one leg: from where it is fixed to its axle, turned about its pivot as it folds (axis "y" = back, "x" = inwards) */
    const one = (x, y, top, rad, axis, name, zw, n) => {
      const w = rad * 0.62, oleo = n != null && LG().has(S) ? LG().parts({ name, x, y: y || 0, top, c: [x, y, zg + rad], rad, w, leg: leg * 0.62, stroke: LG().strokeOf(S) * (n ? 1 : 0.9), ext: g.ext ? g.ext[n] : 0, trail: n > 0 && g.link === "trail" && Math.abs(y) > 1e-9, nose: !n, under: axis === "x", col: COL, tools: { rod, make: new_ } }) : null, by = oleo ? oleo.by : [0, 0, 0];
      const c = [x + by[0], y, (zw == null ? zg + rad : zw) + by[2]], A = oleo ? oleo.parts.concat(new_("gear", name, COL.tyre)) : [new_("gear", name + " leg", COL.metal), new_("gear", name, COL.tyre)]; if (oleo) { const T = A[A.length - 1]; wheel(T, c, rad, w); } else { rod(A[0], [x, axis === "x" || Math.abs(y) < 1e-9 ? y : Math.sign(y) * Math.min(Math.abs(y) * 0.5, P.bodyAt(S, x).w * 0.6), top], [x, y + (y ? Math.sign(y) * -w * 0.75 : 0), c[2]], leg * 1.25, leg); if (y) rod(A[0], [x, y - Math.sign(y) * w * 0.85, c[2]], [x, y + Math.sign(y) * w * 0.3, c[2]], leg * 0.8); else rod(A[0], [x, -w * 0.62, c[2]], [x, w * 0.62, c[2]], leg * 0.8); wheel(A[1], c, rad, w); }
      if (g.fair) { const q = new_("gear", name + " cover", COL.wing); if (FM.on(S)) FM.spat(q, c, rad, w, loft); else egg(q, [c[0] + rad * 0.15, c[1], c[2] + rad * 0.32], rad * 1.75, w * 0.85, rad * 0.88, 1.35); A.push(q); }
      if (g.up > 0) { const a = g.up * (axis === "x" ? 90 : 92) * RAD, C = Math.cos(a), Q = Math.sin(a), s = y > 0 ? 1 : -1; A.forEach((p) => { for (let i = 0; i < p.pos.length; i += 3) { const dz = p.pos[i + 2] - top; if (axis === "x") { const dy = p.pos[i + 1] - y; p.pos[i + 1] = y + dy * C + s * dz * Q; p.pos[i + 2] = top - s * dy * Q + dz * C; } else { const dx = p.pos[i] - x; p.pos[i] = x + dx * C - dz * Q; p.pos[i + 2] = top + dx * Q + dz * C; } } }); }
      out.push(...A);
    };
    const bq = P.bodyAt(S, g.main), y = g.track / 2;
    if (y < 0.01 * b.w) one(g.main, 0, bq.mid - bq.h * 0.35, r, "y", "Main wheel", null, 1); else { const W = S.wing, e = clamp(y / (W.span / 2), 0, 1), p = P.place(W, e, P.wingZ(S), W.brk, W.dih, W.dih2, 0, 0), under = low && g.main > p.x - p.c * 0.25 && g.main < p.x + p.c * 0.75, top = under ? p.z : bq.mid - bq.h * 0.55; [1, -1].forEach((s) => one(g.main, s * y, top, r, under ? "x" : "y", "Main wheel", null, s > 0 ? 2 : 1)); }
    const nq = P.bodyAt(S, g.nose); if (g.type === "tri") one(g.nose, 0, nq.mid - nq.h * 0.5, r * 0.82, "y", "Nose wheel", null, 0); else { const q = r * 0.36, zt = nq.mid - nq.h - q * 1.6; one(g.nose, 0, nq.mid - nq.h * 0.3, q, "y", "Tail wheel", zt); }
  }
  function build(S) {
    const out = [], w = S.wing, zw = P.wingZ(S), D = P.deflections(S), a = S.ail, f = S.flap, B = [0, w.brk, 1]; if (a.on) B.push(a.from, a.to); if (f.on) B.push(f.from, f.to);
    const nm = { plain: "Aileron", diff: "Aileron", frise: "Aileron", flaperon: "Flaperon", spoileron: "Spoiler", elevon: "Elevon" }[a.type];
    surface(out, { k: "wing", name: "Wing", color: COL.wing, foil: w.foil, cuts: [].concat(...B.map((v) => [v, -v])), at: lay((e) => P.place(w, e, zw, w.brk, w.dih, w.dih2, w.twist, w.inc)),
      ctl: (e) => { const m = Math.abs(e), s = e < 0 ? "L" : "R"; if (P.flapAt(S, m)) return { id: (a.mid && m > a.to ? "g" : "f") + s, k: "flap", name: "Flap " + s, color: COL.flap, c: f.c, d: D.flap, max: f.max, type: f.type }; if (a.on && m > a.from && m < a.to) return a.type === "spoileron" ? { id: "s" + s, name: nm + " " + s, color: COL.ctl, type: "spoiler", d: s === "R" ? D.spR : D.spL } : { id: "a" + s, name: nm + " " + s, color: COL.ctl, c: a.c, d: s === "R" ? D.ailR : D.ailL, max: a.max, type: a.type === "frise" ? "frise" : "ail", tab: a.tab && s === "R" ? { c: 0.2, d: a.tab, from: 0.1, to: 0.45, name: "Aileron trim tab" } : a.bend != null && s === "R" ? { c: 0.14, d: a.bend, from: 0.42, to: 0.6, name: "Bent tab on the aileron" } : null }; return null; } });
    if (S.canard.on) { const c = S.canard, d = -D.elev, all = c.elev && c.c >= 0.95; surface(out, { k: "canard", name: "Canard", color: COL.canard, foil: c.foil, cuts: [-1, -0.96, -0.08, 0, 0.08, 0.96, 1], at: lay((e) => P.place(c, e, c.z, null, c.dih, null, 0, c.inc + (all ? d : 0))), ctl: (e) => (c.elev && !all && Math.abs(e) < 0.96 && Math.abs(e) > 0.08 ? { id: "ce" + (e < 0 ? "L" : "R"), name: "Elevator", color: COL.ctl, c: c.c, d, max: c.max, type: "elev" } : null) }); }
    const t = S.tail; if (t.type !== "none") {
      const z = P.tailZ(S), T = Object.assign({}, t, { x: z.x }), dih = t.type === "v" ? Math.max(20, t.dih || 35) : t.dih, el = (e) => D.elev + (t.type === "v" ? D.rud * (e < 0 ? -1 : 1) : 0), in0 = t.type === "t" ? 0.04 : 0.1;
      surface(out, { k: "tail", name: "Tailplane", color: COL.tail, foil: t.foil, cuts: [-1, -0.96, -in0, 0, in0, 0.96, 1], at: lay((e) => P.place(T, e, z.z, null, dih, null, 0, t.inc + (t.all ? D.elev : 0))), ctl: (e) => (!t.all && Math.abs(e) < 0.96 && Math.abs(e) > in0 ? { id: "e" + (e < 0 ? "L" : "R"), name: t.type === "v" ? "Ruddervator" : "Elevator", color: COL.ctl, c: t.c, d: el(e), max: t.max, type: "elev", tab: t.tab ? { c: t.tabc, d: t.tabd, from: e < 0 ? 0.35 : 0.1, to: e < 0 ? 0.9 : 0.65, name: "Elevator trim tab" } : null } : t.all && t.anti > 0 && Math.abs(e) < 0.96 && Math.abs(e) > in0 ? { id: "at" + (e < 0 ? "L" : "R"), name: "Trim tab along the tail", color: COL.tab, c: t.anti, d: P.antiOf(S), max: 15, type: "elev" } : null) });
    }
    P.finsOf(S).forEach((v, i) => { const q = S.fin; surface(out, { k: "fin", name: "Fin", color: COL.tail, foil: q.foil, fin: i, cuts: [0, 0.06, 0.95, 1], at: lay((e) => ({ fin: true, x: v.x + q.root / 4 + e * q.h * Math.tan(q.sweep * RAD), y: v.y, z: v.z + e * q.h, c: P.chordAt(q, e), tw: 0, g: Math.PI / 2 })), ctl: (e) => (e > 0.06 && e < 0.95 ? { id: "r", name: "Rudder", color: COL.ctl, c: q.c, d: D.rud, max: q.max, type: "rud", tab: q.tab ? { c: q.tabc, d: q.tabd, from: 0.15, to: 0.5, name: "Rudder trim tab" } : q.bend != null ? { c: 0.14, d: q.bend, from: 0.76, to: 0.93, name: "Bent tab on the rudder" } : null } : null) }); });
    if (S.wb) S.wb.items.forEach((i) => { if (!i.fuel || !i.tank || i.tank.in !== "tips") return; const d = BD().tipPod(S, i), p = P.place(w, 1, zw, w.brk, w.dih, w.dih2, 0, 0); [1, -1].forEach((s) => out.push(egg(new_("tank", "Tip tank", COL.wing), [p.x + 0.2 * p.c, s * (p.y + d[0] * 0.8), p.z], d[1], d[0], d[0], 1.1))); });   // 3.546.0
    body(out, S); engines(out, S); gear(out, S); if (S.lights && LI()) LI().parts(out, S, TOOLS);
    const up = -ground(S), W = toWorld(S, up), box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
    const parts = out.filter((p) => p.idx.length); parts.forEach((p) => { if (volume(p) < 0) for (let i = 0; i < p.idx.length; i += 3) { const q = p.idx[i + 1]; p.idx[i + 1] = p.idx[i + 2]; p.idx[i + 2] = q; } for (let i = 0; i < p.pos.length; i += 3) { const q = W([p.pos[i], p.pos[i + 1], p.pos[i + 2]]); for (let k = 0; k < 3; k++) { p.pos[i + k] = q[k]; box.min[k] = Math.min(box.min[k], q[k]); box.max[k] = Math.max(box.max[k], q[k]); } } if (p.spin) p.spin = { at: W(p.spin.at), dir: [0, 1, 0] }; });
    return { parts, up, box };
  }
  const toWorld = (S, up) => (p) => [S.at[0] - p[1], S.at[1] + p[0], S.at[2] + p[2] + up];
  function volume(p) { let v = 0; const q = p.pos; for (let i = 0; i < p.idx.length; i += 3) { const a = p.idx[i] * 3, b = p.idx[i + 1] * 3, c = p.idx[i + 2] * 3; v += (q[a] * (q[b + 1] * q[c + 2] - q[b + 2] * q[c + 1]) + q[a + 1] * (q[b + 2] * q[c] - q[b] * q[c + 2]) + q[a + 2] * (q[b] * q[c + 1] - q[b + 1] * q[c])) / 6; } return v; }
  /** edges used by an odd number of triangles (0 = closed), corners at the same place counted as one */
  function open(p) { const id = new Map(), key = (i) => [0, 1, 2].map((k) => Math.round(p.pos[i * 3 + k] * 1e6)).join(","), E = new Map(), at = (i) => { const k = key(i); if (!id.has(k)) id.set(k, id.size); return id.get(k); }; for (let i = 0; i < p.idx.length; i += 3) { const t = [at(p.idx[i]), at(p.idx[i + 1]), at(p.idx[i + 2])]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], q = Math.min(a, b) + "_" + Math.max(a, b); E.set(q, (E.get(q) || 0) + (a < b ? 1 : -1)); } } let n = 0; E.forEach((v) => { if (v) n++; }); return n; }
  /** the spar inside the wing: [e …] -> a body, for the strength picture */
  function spar(S, section, tc) {
    const p = new_("spar", "Spar", COL.metal), w = S.wing, zw = P.wingZ(S), f = F.get(w.foil), at = lay((e) => P.place(w, e, zw, w.brk, w.dih, w.dih2, w.twist, w.inc)), R = [], Q = []; for (let i = -24; i <= 24; i++) { const e = i / 24 || 0, q = at(e), z = section(S, Math.abs(e), tc), xm = S.spar.at, zm = f.camber(xm), hw = z.w / 2 / q.c, hh = z.h / 2 / q.c, n = 14, sq = S.spar.shape === "tube" ? 2 : 12; R.push(ring(n, (t) => { const c = Math.cos(t), s = Math.sin(t), k = Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(s), sq), -1 / sq); return at3(q, xm + hw * c * k, zm + hh * s * k); })); Q.push(Array.from({ length: n }, () => ["spar", e < 0 ? -1 : 1, Math.abs(e), xm, 1])); }
    loft(p, R, Q); const W = toWorld(S, -ground(S)); for (let i = 0; i < p.pos.length; i += 3) { const q = W([p.pos[i], p.pos[i + 1], p.pos[i + 2]]); p.pos[i] = q[0]; p.pos[i + 1] = q[1]; p.pos[i + 2] = q[2]; } return p;
  }
  /** 3.546.0: a tank inside the wing, as a body for the view (both sides); fill 0-1 = how high it stands */
  function tank(S, t, fill) {
    const w = S.wing, zw = P.wingZ(S), f = F.get(w.foil), at = lay((e) => P.place(w, e, zw, w.brk, w.dih, w.dih2, w.twist, w.inc)), W = toWorld(S, -ground(S)), out = [], xs = Array.from({ length: 9 }, (_, i) => lerp(t.c0, t.c1, i / 8)), k = clamp(fill == null ? 1 : fill, 0.04, 1); [1, -1].forEach((s) => { const p = new_("tank", "Tank", "#3f7fd0"), R = []; for (let i = 0; i <= 8; i++) { const e = s * lerp(t.from, t.to, (s > 0 ? i : 8 - i) / 8), q = at(e), lo = (x) => lerp(f.lo(x), f.up(x), 0.05), up = (x) => lerp(lo(x), lerp(f.lo(x), f.up(x), 0.95), k); R.push(xs.map((x) => at3(q, x, up(x))).concat(xs.slice().reverse().map((x) => at3(q, x, lo(x))))); } loft(p, R, null, ringCap(9)); for (let i = 0; i < p.pos.length; i += 3) { const q = W([p.pos[i], p.pos[i + 1], p.pos[i + 2]]); p.pos[i] = q[0]; p.pos[i + 1] = q[1]; p.pos[i + 2] = q[2]; } out.push(p); }); return out;
  }
  const LG = () => (node ? require("./ppaeroleg.js") : root.PPAeroLeg);
  const BD = () => (node ? require("./ppaerobuild.js") : root.PPAeroBuild);
  const api = { tank, build, toWorld, ground, volume, open, spar, COL };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroGeo = api;
})(typeof window !== "undefined" ? window : globalThis);
