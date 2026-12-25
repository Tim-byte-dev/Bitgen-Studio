/* bitGen Studio — ext/pushpulldock/ppfoil.js (3.544.0): AEROFOILS - their shapes and what the air does round them (window.PPFoil / require() - pure).
 *
 * Tim (25 Dec, verbatim): "can we add an aerospace workspace to sketcher, with preset aerofoil shapes, easy dihedral, anhedral wing placements,
 * ailerons , flaps, canards, trike gear, retractable gear, elevators, trim tabs, aileron types like differential, show simulated windtunnel tests,
 * stress points, center of gravity, center of pressure, lift drag ratio?"
 *
 *   SHAPES  get(id) -> {id, name, up(x), lo(x), t, camber(x), slope(x)}   chord 0..1. id: "naca2412" (any 4 digits), "naca23012" / "naca23112" (5 digits,
 *           the reflexed ones too), "clarky", "flat" (a thin plate, round nose), "diamond", or a shape of the user's own: "dat:<name>" after
 *           add(name, points). PRESETS = the list the workspace shows, with what each is good for. parseDat(text) = a Selig or Lednicer .dat file
 *   THE AIR solve(points) -> {cl(a), cp(a), cm(a) …}   a panel method (constant sources + one vortex strength, Kutta condition - Hess & Smith):
 *           flow without friction, two solutions (0° and 90°) joined for any angle
 *   polar(id, Re) -> {cl[], cd[], cm[], clmax, clmin, …}   + the boundary layer along both sides (laminar: Thwaites; transition: Michel's rule or a
 *           laminar bubble; turbulent: Head's method with Ludwieg-Tillmann skin friction; drag: Squire-Young) and the stall (clmaxOf, an estimate)
 *   lift(P, x)  the lift at an angle, through the stall and past it;  cdAt(P, cl) the drag at a lift
 * All written from the textbooks' formulas. How close it is to measured sections: scripts/test-aero544.js. */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
  /* ---------------- shapes */
  // the NACA thickness form, closed at the back (0.1036 instead of 0.1015)
  const thick = (t, x) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
  function naca4(m, p, t) {
    const yc = (x) => (m === 0 ? 0 : x < p ? m / (p * p) * (2 * p * x - x * x) : m / ((1 - p) * (1 - p)) * (1 - 2 * p + 2 * p * x - x * x));
    const dy = (x) => (m === 0 ? 0 : x < p ? 2 * m / (p * p) * (p - x) : 2 * m / ((1 - p) * (1 - p)) * (p - x));
    return { yc, dy, t };
  }
  // the 5-digit mean lines for a design lift of 0.3: r, k1 and (reflexed) k2/k1 by the place of the highest camber
  const M5 = { 1: [0.058, 361.4], 2: [0.126, 51.64], 3: [0.2025, 15.957], 4: [0.29, 6.643], 5: [0.391, 3.23] }, M5R = { 2: [0.13, 51.99, 0.000764], 3: [0.217, 15.793, 0.00677], 4: [0.318, 6.52, 0.0303], 5: [0.441, 3.191, 0.1355] };
  function naca5(L, P, Q, t) {
    const T = Q ? M5R[P] : M5[P]; if (!T) return null;
    const k = T[1] * (L * 0.15) / 0.3, r = T[0], q = T[2] || 0, r3 = r * r * r, w = (1 - r) * (1 - r) * (1 - r);
    const yc = Q ? (x) => (x < r ? k / 6 * ((x - r) ** 3 - q * w * x - r3 * x + r3) : k / 6 * (q * (x - r) ** 3 - q * w * x - r3 * x + r3)) : (x) => (x < r ? k / 6 * (x * x * x - 3 * r * x * x + r * r * (3 - r) * x) : k * r3 / 6 * (1 - x));
    const dy = Q ? (x) => (x < r ? k / 6 * (3 * (x - r) ** 2 - q * w - r3) : k / 6 * (3 * q * (x - r) ** 2 - q * w - r3)) : (x) => (x < r ? k / 6 * (3 * x * x - 6 * r * x + r * r * (3 - r)) : -k * r3 / 6);
    return { yc, dy, t };
  }
  const CLARK = { x: [0, 1.25, 2.5, 5, 7.5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100], u: [3.5, 5.45, 6.5, 7.9, 8.85, 9.6, 10.69, 11.36, 11.7, 11.4, 10.52, 9.15, 7.35, 5.22, 2.8, 1.49, 0], l: [3.5, 1.93, 1.47, 0.93, 0.63, 0.42, 0.15, 0.03, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
  const PRESETS = [
    { id: "naca2412", name: "NACA 2412", for: "All round: light aircraft and trainers - gentle stall, little drag" },
    { id: "naca4412", name: "NACA 4412", for: "More lift at low speed - nearly flat underneath, easy to build" },
    { id: "naca4415", name: "NACA 4415", for: "Thick and strong: slow, heavy lifters - room for a deep spar" },
    { id: "clarky", name: "Clark Y", for: "The classic with a flat bottom - builds on a flat table" },
    { id: "naca6409", name: "NACA 6409", for: "Thin and hollow underneath: slow flyers and gliders, small models" },
    { id: "naca23012", name: "NACA 23012", for: "High lift, hardly any pitching moment - but it stalls suddenly" },
    { id: "naca23112", name: "NACA 23112 (reflexed)", for: "The back edge turns up: flying wings, which have no tail to hold the nose" },
    { id: "naca0009", name: "NACA 0009", for: "Symmetrical and thin: tails and fins" },
    { id: "naca0012", name: "NACA 0012", for: "Symmetrical: tails, aerobatics - flies the same upside down" },
    { id: "naca0015", name: "NACA 0015", for: "Symmetrical and thick: aerobatics, struts" },
    { id: "flat", name: "Flat plate", for: "Foam board and balsa sheet: small slow models" },
    { id: "diamond", name: "Diamond 5 %", for: "Sharp front for supersonic flight - poor at the low speeds this tunnel tests" },
  ];
  const own = new Map(), cache = new Map();
  const interp = (X, Y, x) => { let i = 1; while (i < X.length - 1 && X[i] < x) i++; const k = (x - X[i - 1]) / ((X[i] - X[i - 1]) || 1); return Y[i - 1] + (Y[i] - Y[i - 1]) * clamp(k, 0, 1); };
  /** a smooth curve through a table (monotone cubic - no overshoot); near the nose it is read in √x, where a round nose is straight */
  function smooth(X, Y) {
    const S = X.map((x) => Math.sqrt(clamp(x, 0, 1))), n = S.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / ((S[i + 1] - S[i]) || 1e-9));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
    return (x) => { const s = Math.sqrt(clamp(x, 0, 1)); let i = 0; while (i < n - 2 && S[i + 1] < s) i++; const h = (S[i + 1] - S[i]) || 1e-9, u = (s - S[i]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * m[i + 1]; };
  }
  function wrap(id, name, up, lo) {
    let t = 0, cm = 0, cp = 0; for (let i = 0; i <= 100; i++) { const x = i / 100, c = (up(x) + lo(x)) / 2; t = Math.max(t, up(x) - lo(x)); if (Math.abs(c) > Math.abs(cm)) { cm = c; cp = x; } }
    const camber = (x) => (up(x) + lo(x)) / 2, slope = (x) => { const a = clamp(x - 0.01, 0.002, 1), b = clamp(x + 0.01, 0, 0.999); return (camber(b) - camber(a)) / (b - a); };
    return { id, name, up, lo, t, cmax: cm, cpos: cp, camber, slope };
  }
  function build(id) {
    const s = String(id || "").toLowerCase().replace(/[\s-]/g, "");
    if (own.has(String(id))) { const o = own.get(String(id)); return wrap(String(id), o.name, smooth(o.ux, o.uy), smooth(o.lx, o.ly)); }
    if (s === "clarky") { const X = CLARK.x.map((v) => v / 100); return wrap("clarky", "Clark Y", smooth(X, CLARK.u.map((v, i) => v / 100 - 0.035 * (1 - X[i]))), smooth(X, CLARK.l.map((v, i) => v / 100 - 0.035 * (1 - X[i])))); }
    if (s === "flat") { const h = 0.015, r = (x) => (x < 0.03 ? h * Math.sqrt(Math.max(0, 1 - (1 - x / 0.03) ** 2)) : x > 0.9 ? h * (1 - x) / 0.1 : h); return wrap("flat", "Flat plate", r, (x) => -r(x)); }
    if (s === "diamond") { const r = (x) => 0.025 * (x < 0.5 ? x / 0.5 : (1 - x) / 0.5); return wrap("diamond", "Diamond 5 %", r, (x) => -r(x)); }
    let m = /^(?:naca)?(\d)(\d)(\d\d)$/.exec(s), c = null, name = "";
    if (m) { c = naca4(+m[1] / 100, (+m[2] || 4) / 10, Math.max(3, +m[3]) / 100); name = "NACA " + m[1] + m[2] + m[3]; }
    else if ((m = /^(?:naca)?(\d)(\d)([01])(\d\d)$/.exec(s))) { c = naca5(+m[1], +m[2], +m[3], Math.max(3, +m[4]) / 100); name = "NACA " + m.slice(1).join(""); }
    if (!c) return null;
    // the thickness set square to the camber line, then read by x
    const X = [], UX = [], UY = [], LX = [], LY = [];
    for (let i = 0; i <= 120; i++) { const x = (1 - Math.cos(Math.PI * i / 120)) / 2, y = thick(c.t, x), a = Math.atan(c.dy(x)), z = c.yc(x); X.push(x); UX.push(x - y * Math.sin(a)); UY.push(z + y * Math.cos(a)); LX.push(x + y * Math.sin(a)); LY.push(z - y * Math.cos(a)); }
    const fix = (A) => { A[0] = 0; for (let i = 1; i < A.length; i++) A[i] = Math.max(A[i], A[i - 1] + 1e-7); return A; };
    return wrap("naca" + m.slice(1).join(""), name, smooth(fix(UX), UY), smooth(fix(LX), LY));
  }
  function get(id) { const k = String(id); if (!cache.has(k)) cache.set(k, build(k)); return cache.get(k); }
  /** a .dat file (Selig: once round from the back over the top; Lednicer: top, then bottom) -> {name, ux, uy, lx, ly} */
  function parseDat(text) {
    const L = String(text || "").split(/\r?\n/), P = []; let name = "";
    L.forEach((l, i) => { const m = /^\s*(-?[\d.]+(?:e[-+]?\d+)?)[\s,;]+(-?[\d.]+(?:e[-+]?\d+)?)\s*$/i.exec(l); if (m) P.push([+m[1], +m[2]]); else if (!P.length && l.trim() && !name) name = l.trim().slice(0, 40); });
    if (P.length < 10) throw new Error("this is not an aerofoil file - it needs two columns (x and y), 10 points at least");
    let U, D;
    if (P[0][0] > 1.5 && P[0][1] > 1.5) { const n = Math.round(P[0][0]), Q = P.slice(1); U = Q.slice(0, n); D = Q.slice(n); }
    else { let k = 0; P.forEach((p, i) => { if (p[0] < P[k][0]) k = i; }); U = P.slice(0, k + 1).reverse(); D = P.slice(k); }
    if (U.length < 4 || D.length < 4) throw new Error("this aerofoil file has only one side");
    const all = U.concat(D), x0 = Math.min(...all.map((p) => p[0])), c = Math.max(...all.map((p) => p[0])) - x0; if (!(c > 0)) throw new Error("this aerofoil has no length");
    const nose = U[0], N = (A) => { const S = A.map((p) => [(p[0] - x0) / c, p[1] / c]).sort((a, b) => a[0] - b[0]); const o = []; S.forEach((p) => { if (!o.length || p[0] - o[o.length - 1][0] > 1e-6) o.push(p); }); if (o[0][0] > 0) o.unshift([0, nose[1] / c]); if (o[o.length - 1][0] < 1) o.push([1, o[o.length - 1][1]]); return o; };
    let a = N(U), b = N(D); const mid = (A) => A.reduce((s, p) => s + p[1], 0) / A.length; if (mid(a) < mid(b)) { const t = a; a = b; b = t; }
    return { name: name || "My aerofoil", ux: a.map((p) => p[0]), uy: a.map((p) => p[1]), lx: b.map((p) => p[0]), ly: b.map((p) => p[1]) };
  }
  function add(id, d) { own.set(id, d); cache.delete(id); [...solved.keys()].forEach((k) => { if (k.startsWith(id + "|")) solved.delete(k); }); return get(id); }
  /** once round: from the back edge along the bottom to the nose and back over the top; flap = {c (share of the chord), d (degrees, down = +)} */
  function points(f, n, flap) {
    const h = (n || 100) / 2, P = [];
    for (let i = 0; i <= h; i++) { const x = (1 + Math.cos(Math.PI * i / h)) / 2; P.push([x, f.lo(x)]); }
    for (let i = 1; i <= h; i++) { const x = (1 - Math.cos(Math.PI * i / h)) / 2; P.push([x, f.up(x)]); }
    const e = (P[0][1] + P[P.length - 1][1]) / 2; P[0][1] = P[P.length - 1][1] = e;          // the back edge closed
    if (flap && flap.d) { const xh = 1 - flap.c, yh = f.camber(xh), a = -flap.d * RAD, c = Math.cos(a), s = Math.sin(a); P.forEach((p) => { if (p[0] > xh) { const x = p[0] - xh, y = p[1] - yh; p[0] = xh + x * c - y * s; p[1] = yh + x * s + y * c; } }); }
    return P;
  }
  /* ---------------- the flow without friction */
  function lu(A, n) {                                                    // in place, partial pivoting
    const p = new Int32Array(n); for (let i = 0; i < n; i++) p[i] = i;
    for (let k = 0; k < n; k++) {
      let m = k, v = Math.abs(A[k * n + k]); for (let i = k + 1; i < n; i++) { const q = Math.abs(A[i * n + k]); if (q > v) { v = q; m = i; } }
      if (v < 1e-14) throw new Error("the flow has no solution for this shape");
      if (m !== k) { for (let j = 0; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[m * n + j]; A[m * n + j] = t; } const t = p[k]; p[k] = p[m]; p[m] = t; }
      const d = 1 / A[k * n + k]; for (let i = k + 1; i < n; i++) { const f = A[i * n + k] * d; if (!f) continue; A[i * n + k] = f; for (let j = k + 1; j < n; j++) A[i * n + j] -= f * A[k * n + j]; }
    }
    return { A, p, n };
  }
  function back(L, b) {
    const { A, p, n } = L, x = new Float64Array(n);
    for (let i = 0; i < n; i++) { let s = b[p[i]]; for (let j = 0; j < i; j++) s -= A[i * n + j] * x[j]; x[i] = s; }
    for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let j = i + 1; j < n; j++) s -= A[i * n + j] * x[j]; x[i] = s / A[i * n + i]; }
    return x;
  }
  function solve(P) {
    const n = P.length - 1, xm = [], ym = [], S = [], C = [], len = [];
    for (let i = 0; i < n; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1e-9; xm.push((P[i][0] + P[i + 1][0]) / 2); ym.push((P[i][1] + P[i + 1][1]) / 2); C.push(dx / l); S.push(dy / l); len.push(l); }
    const N = n + 1, A = new Float64Array(N * N), Ts = new Float64Array(n * n), Tv = new Float64Array(n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      let b = Math.PI, lr = 0;
      if (i !== j) { const ax = xm[i] - P[j][0], ay = ym[i] - P[j][1], bx = xm[i] - P[j + 1][0], by = ym[i] - P[j + 1][1]; lr = 0.5 * Math.log((bx * bx + by * by) / (ax * ax + ay * ay)); b = Math.atan2(by * ax - bx * ay, bx * ax + by * ay); }
      const s = S[i] * C[j] - C[i] * S[j], c = C[i] * C[j] + S[i] * S[j], k = 1 / (2 * Math.PI);
      A[i * N + j] = k * (s * lr + c * b); A[i * N + n] += k * (c * lr - s * b);
      Ts[i * n + j] = k * (s * b - c * lr); Tv[i] += k * (s * lr + c * b);
    }
    for (let j = 0; j < n; j++) A[n * N + j] = Ts[j] + Ts[(n - 1) * n + j]; A[n * N + n] = Tv[0] + Tv[n - 1];
    const L = lu(A, N), one = (cx, cy) => { const b = new Float64Array(N); for (let i = 0; i < n; i++) b[i] = S[i] * cx - C[i] * cy; b[n] = -(C[0] * cx + S[0] * cy) - (C[n - 1] * cx + S[n - 1] * cy); const q = back(L, b), v = new Float64Array(n); for (let i = 0; i < n; i++) { let t = C[i] * cx + S[i] * cy + q[n] * Tv[i]; for (let j = 0; j < n; j++) t += q[j] * Ts[i * n + j]; v[i] = t; } return v; };
    const v0 = one(1, 0), v90 = one(0, 1);
    const vel = (a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD), v = new Float64Array(n); for (let i = 0; i < n; i++) v[i] = v0[i] * c + v90[i] * s; return v; };
    const loads = (a) => { const v = vel(a); let fx = 0, fy = 0, m = 0; for (let i = 0; i < n; i++) { const cp = 1 - v[i] * v[i], dx = cp * len[i] * S[i], dy = -cp * len[i] * C[i]; fx += dx; fy += dy; m += -(xm[i] - 0.25) * dy + ym[i] * dx; } const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return { cl: fy * c - fx * s, cm: m }; };
    // cl is a sine of the angle: two angles give it for all
    const c0 = loads(0).cl, c5 = loads(5).cl, k = (c5 - c0 * Math.cos(5 * RAD)) / Math.sin(5 * RAD);
    return { n, P, xm, ym, S, C, len, vel, cp: (a) => vel(a).map((v) => 1 - v * v), loads, cl: (a) => c0 * Math.cos(a * RAD) + k * Math.sin(a * RAD), alphaOf: (cl) => (Math.asin(clamp(cl / Math.hypot(c0, k), -1, 1)) - Math.atan2(c0, k)) / RAD, slope: k * RAD, a0: -Math.atan2(c0, k) / RAD };
  }
  const solved = new Map();
  /** the solution for a shape (with its flap turned), kept */
  function flow(id, flap) { const f = get(id) || get("naca0012"), k = f.id + "|" + (flap && flap.d ? flap.c.toFixed(3) + "|" + Math.round(flap.d) : ""); if (!solved.has(k)) { if (solved.size > 160) solved.delete(solved.keys().next().value); solved.set(k, solve(points(f, 100, flap && flap.d ? { c: flap.c, d: Math.round(flap.d) } : null))); } return solved.get(k); }

  /* ---------------- the boundary layer along one side: s (way along it), u (speed / free speed) */
  function layer(s, u, Re) {
    const n = s.length; let th2 = 0, i = 1, last = 0, H = 2.6, th = 0, tr = null, bubble = false, cf = 0, sep = null;
    const g = (k) => (k <= 0 ? (u[1] - u[0]) / (s[1] - s[0]) : (u[k] - u[k - 1]) / ((s[k] - s[k - 1]) || 1e-9));
    th = Math.sqrt(0.075 / (Re * Math.max(1e-3, g(1))));
    let I = th * th * Math.pow(u[0], 6);
    for (; i < n; i++) {
      I += 0.45 / Re * (Math.pow(u[i], 5) + Math.pow(u[i - 1], 5)) / 2 * (s[i] - s[i - 1]);
      th2 = I / Math.pow(u[i], 6); th = Math.sqrt(th2); const lam = clamp(Re * th2 * g(i), -0.12, 0.25);
      H = lam > 0 ? 2.61 - 3.75 * lam + 5.24 * lam * lam : 2.088 + 0.0731 / (lam + 0.14); const Ret = Re * u[i] * th, Rex = Re * u[i] * s[i];
      if (lam < -0.09) { tr = i; bubble = true; break; }
      if (Rex > 1e4 && Ret > 1.174 * (1 + 22400 / Rex) * Math.pow(Rex, 0.46)) { tr = i; break; }
    }
    if (tr == null) return { th, H, u: u[n - 1], tr: 1, sep: null, bubble: false };
    const xt = s[tr];
    if (bubble) { const Ret = Re * u[tr] * th; th *= 1 + clamp(60 / Math.max(20, Ret), 0, 1.6); }     // a laminar bubble: the layer comes back thicker, the more so at low speed
    H = bubble ? 1.7 : 1.4;
    const H1of = (h) => (h <= 1.6 ? 3.3 + 0.8234 * Math.pow(h - 1.1, -1.287) : 3.3 + 1.5501 * Math.pow(h - 0.6778, -3.064)), HofH1 = (h1) => (h1 <= 3.32 ? 3 : h1 < 5.3 ? 0.6778 + 1.1536 * Math.pow(h1 - 3.3, -0.326) : 1.1 + 0.86 * Math.pow(h1 - 3.3, -0.777));
    let q = u[tr] * th * H1of(H);
    for (i = tr + 1; i < n; i++) {
      const steps = 4, ds = (s[i] - s[i - 1]) / steps;
      for (let k = 0; k < steps; k++) {
        const uu = u[i - 1] + (u[i] - u[i - 1]) * (k + 0.5) / steps, du = (u[i] - u[i - 1]) / ((s[i] - s[i - 1]) || 1e-9), Ret = Math.max(50, Re * uu * th);
        cf = 0.246 * Math.pow(10, -0.678 * H) * Math.pow(Ret, -0.268);
        th += ds * (cf / 2 - (H + 2) * th / uu * du); th = Math.max(th, 1e-7);
        const h1 = Math.max(3.32, q / (uu * th)); q += ds * uu * 0.0306 * Math.pow(Math.max(1e-6, h1 - 3), -0.6169); H = clamp(HofH1(Math.max(3.32, q / (uu * th))), 1.15, 3);
      }
      last = i; if (H > 2.4) { sep = s[i]; break; }
    }
    return { th, H, u: u[Math.min(last || n - 1, n - 1)], tr: xt, sep, bubble };
  }
  /** both sides at one angle -> {cd, trU, trL, sepU (share of the chord still attached on top)} */
  function viscous(F, a, Re) {
    const v = F.vel(a), n = F.n; let st = -1; for (let i = 0; i < n - 1; i++) if (v[i] <= 0 && v[i + 1] > 0) { st = i; break; }
    if (st < 1 || st > n - 3) return null;
    const side = (dir) => { const s = [], u = [], x = []; let w = 0; const f = Math.abs(v[st]) / (Math.abs(v[st]) + Math.abs(v[st + 1]) || 1); for (let i = dir > 0 ? st + 1 : st, k = 0; i >= 0 && i < n; i += dir, k++) { w += k === 0 ? F.len[i] / 2 * (dir > 0 ? 2 * (1 - f) + 0.02 : 2 * f + 0.02) : (F.len[i] + F.len[i - dir]) / 2; s.push(w); u.push(Math.max(1e-3, Math.abs(v[i]))); x.push(F.xm[i]); } return { s, u, x }; };
    const T = side(1), B = side(-1), xOf = (Q, s) => interp(Q.s, Q.x, s);
    // the very last panels: friction-free flow stops dead at the back edge, real flow does not - the speed there is held from 97 % on
    [T, B].forEach((Q) => { let k = Q.x.findIndex((x, i) => i > 5 && x > 0.97); if (k > 0) for (let i = k; i < Q.u.length; i++) Q.u[i] = Q.u[k - 1]; });
    const t = layer(T.s, T.u, Re), b = layer(B.s, B.u, Re), sy = (L) => 2 * L.th * Math.pow(L.u, (Math.min(L.H, 2.4) + 5) / 2);
    return { cd: sy(t) + sy(b), trU: xOf(T, t.tr), trL: xOf(B, b.tr), sepU: t.sep ? xOf(T, t.sep) : 1, sepL: b.sep ? xOf(B, b.sep) : 1, bubble: t.bubble };
  }
  /** the highest lift: no formula gives it, so this is a table from the wind-tunnel measurements of the NACA sections (by thickness, at Re 6 million), plus what
   *  camber adds, less what a low Reynolds number takes away. An estimate: a real section can be 0.1 - 0.2 off */
  const T_CL = [0, 0.03, 0.06, 0.09, 0.12, 0.15, 0.18, 0.21, 0.24, 0.4], Y_CL = [0.6, 0.72, 0.92, 1.32, 1.58, 1.64, 1.52, 1.42, 1.32, 1];
  const L_RE = [4.3, 4.7, 5, 5.3, 5.7, 6, 6.5, 6.78, 7.5], F_RE = [0.42, 0.48, 0.55, 0.62, 0.74, 0.84, 0.95, 1, 1.04];
  function clmaxOf(f, Re, dir) {
    const l = Math.log10(clamp(Re, 2e4, 3e7)), sharp = f.id === "diamond", low = clamp((6.78 - l) / 1.5, 0, 1), c = f.cmax * dir;
    let y = interp(T_CL, Y_CL, sharp ? 0.02 : f.t) * interp(L_RE, F_RE, l);
    y += (c > 0 ? c : 0.8 * c) * (3 + 7 * low);
    if (c > 0 && f.cpos < 0.3) y += 0.2 * clamp(c / 0.018, 0, 1) * (0.3 - f.cpos) / 0.15 * (1 - low);
    return clamp(y, 0.25, 2.2);
  }
  /** the lift slope as a share of the friction-free 2 pi per radian (thin air layers at low speed take a little away) */
  const slopeOf = (Re) => clamp(0.86 + 0.06 * (Math.log10(Math.max(2e4, Re)) - 4.7), 0.8, 0.985);
  const pol = new Map();
  /** the section's drag against its lift, between its two stalls */
  function polar(id, Re) {
    const f = get(id) || get("naca0012"), r = Math.pow(10, Math.round(Math.log10(clamp(Re, 2e4, 3e7)) * 10) / 10), k = f.id + "|" + r.toFixed(0); if (pol.has(k)) return pol.get(k);
    const F = flow(f.id), hi = clmaxOf(f, r, 1), lo = -clmaxOf(f, r, -1), CL = [], CD = [], CM = [], X = [];
    for (let i = 0; i <= 24; i++) { const cl = lo + (hi - lo) * i / 24, a = F.alphaOf(cl), q = viscous(F, a, r); if (!q || !Number.isFinite(q.cd)) continue; CL.push(cl); CD.push(clamp(q.cd, 0.003, 0.2)); CM.push(F.loads(a).cm); X.push(q.trU); }
    // close to the stall the layer thickens faster than this method sees: the drag rises by what the measurements show there
    CL.forEach((c, i) => { const s = c > 0 ? c / hi : c / lo; if (s > 0.75) CD[i] *= 1 + 0.7 * Math.pow((s - 0.75) / 0.25, 2); });
    const P = { id: f.id, name: f.name, Re: r, cl: CL, cd: CD, cm: CM, tr: X, clmax: hi, clmin: lo, k: slopeOf(r), F, f };
    if (pol.size > 200) pol.delete(pol.keys().next().value); pol.set(k, P); return P;
  }
  /** the section's lift for an angle x (radians from its zero-lift angle), through and past the stall; up = what flaps add to the highest lift */
  function lift(P, x, up) {
    const s = 2 * Math.PI * P.k * Math.sin(x), hi = P.clmax + (up > 0 ? up : 0), lo = P.clmin + (up < 0 ? up : 0), one = (v, m) => {
      const e = v / m; if (e <= 0.85) return v; if (e < 1.35) { const u = (e - 0.85) / 0.5; return m * (0.85 + 0.5 * (u - 0.7 * u * u)); }        // rounded over the top
      const w = clamp((e - 1.35) / 0.9, 0, 1); return m * (1 - 0.32 * w); };
    return s >= 0 ? one(s, hi) : -one(-s, -lo);
  }
  function cdAt(P, cl) { return interp(P.cl, P.cd, clamp(cl, P.cl[0], P.cl[P.cl.length - 1])); }
  const api = { PRESETS, get, add, parseDat, points, solve, flow, viscous, polar, lift, cdAt, clmaxOf, slopeOf, layer, lu, back, clamp, interp, own };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.PPFoil = api;
})(typeof window !== "undefined" ? window : globalThis);
