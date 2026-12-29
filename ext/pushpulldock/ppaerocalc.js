/* bitGen Studio — ext/pushpulldock/ppaerocalc.js (3.544.0): THE NUMBERS of an aircraft (window.PPAeroCalc / require() - pure). Tim's words are in ppfoil.js,
 * the aircraft and the vortex lattice in ppaero.js.
 *
 *   air(h)               density, viscosity, speed of sound at a height (the standard atmosphere)
 *   weights(S)           the parts, the total, the centre of gravity
 *   analyse(S)           lift, drag and what it is made of, L/D, centre of pressure, neutral point, static margin, trim, hinge moments and the tab that
 *                        takes them away, ailerons (roll rate, which way the nose swings), what a side gust does - at the speed and angle set
 *   sweep(S)             the curves over the angle, stall angle and speed, where the stall begins, best glide, least sink
 *   trim(S)              the angle and elevator that carry the weight at this speed with nothing left turning the nose
 *   strength(S, A)       the wing's spar as a beam; velocity(S, A) -> f(x, y, z) the air round the aircraft (the smoke)
 *   3.545.0 (Tim, 25 Dec: "i would also like a weight and balance simulation"):
 *   wbOf(S)              its loading sheet (S.wb), or one made from the aircraft: places with a weight, a most and an arm; tanks; the most it may weigh
 *   loading(S, X)        the balance limits (front = what full elevator can still hold up, back = 5 % margin), the way the balance goes while it is loaded and
 *                        while the fuel is used, time and distance on that fuel, the weight on the nose or tail wheel
 *   nudge(S, X)          the nose after a gust turned it 2 degrees: [[seconds, degrees] …]
 *   verdicts(S, A, W, B) what is good, what to look at, what does not fly - in plain words
 * Its limits are said in the panel: an estimate for ordinary aircraft at ordinary angles, not a test and not a permission to fly. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, P = node ? require("./ppaero.js") : root.PPAero, F = node ? require("./ppfoil.js") : root.PPFoil;
  const BD = () => (node ? require("./ppaerobuild.js") : root.PPAeroBuild);   // asked when needed: it asks this file too
  const { RAD, G0 } = P, clamp = F.clamp, sq = (x) => x * x;
  function air(h) {
    const T = h < 11000 ? 288.15 - 0.0065 * h : 216.65, p = h < 11000 ? 101325 * Math.pow(T / 288.15, 5.25588) : 22632 * Math.exp(-(h - 11000) / 6341.6), rho = p / (287.053 * T), mu = 1.458e-6 * Math.pow(T, 1.5) / (T + 110.4);
    return { rho, mu, nu: mu / rho, a: Math.sqrt(1.4 * 287.053 * T), T };
  }
  const macLE = (W) => { const t = W.tip / W.root, y = W.span / 6 * (1 + 2 * t) / (1 + t), c = P.macOf(W); return { x: W.x + W.root / 4 + y * Math.tan(W.sweep * RAD) - c / 4, c, y }; };
  function weights(S) {
    const m = S.mass, M = macLE(S.wing), wz = P.wingZ(S), tz = P.tailZ(S), t = S.tail, f = S.fin, b = S.body, g = S.gear, L = [], put = (k, name, kg, x, z) => { if (kg > 0) L.push({ k, name, kg, x, z }); };
    put("wing", "Wing", m.wing, M.x + 0.42 * M.c, wz + M.y * Math.tan(S.wing.dih * RAD)); 
    // seats, instruments and battery sit where the crew is, not spread along the body - when their place is known (build.sysx)
    const bx = b.len * (0.5 - 0.12 * (b.tail - b.nose)), sheet = S.build || (BD() ? BD().buildOf(S) : null), eq = sheet && sheet.sysx > 0 ? Math.min(sheet.sys, 0.9 * m.body) : 0; put("body", "Body", m.body - eq, bx, 0); if (eq) put("body", "Seats, instruments", eq, sheet.sysx, 0);
    let ta = 0, tx = 0, tzz = 0; const add = (a, x, z) => { ta += a; tx += a * x; tzz += a * z; };
    if (t.type !== "none") add(P.area(t), tz.x + t.root * 0.45, tz.z); P.finsOf(S).forEach((v) => add(f.h * (f.root + f.tip) / 2, v.x + f.root * 0.45 + f.h * 0.4 * Math.tan(f.sweep * RAD), v.z + f.h * 0.4)); if (S.canard.on) add(P.area(S.canard), S.canard.x + S.canard.root * 0.45, S.canard.z);
    if (ta) put("tail", S.canard.on && t.type === "none" ? "Canard and fins" : "Tail", m.tail, tx / ta, tzz / ta); else put("tail", "Tail", m.tail, b.len * 0.9, 0);
    if (S.eng.type !== "none") put("eng", "Engine", m.eng, m.engx, 0);
    if (g.type !== "none") { const nz = -b.h / 2 - g.h * 0.6 * (1 - g.up), sh = g.type === "tri" ? 0.75 * g.main + 0.25 * g.nose : 0.85 * g.main + 0.15 * g.nose; put("gear", "Wheels", m.gear, sh, nz); }
    if (S.wb) S.wb.items.forEach((i) => put(i.fuel ? "fuel" : "load", i.name, i.fuel && S.wb.kind === "fuel" ? i.kg * (1 - S.wb.used) : i.kg, i.x, i.tank && i.tank.in !== "body" ? wz : 0)); else { put("fuel", "Battery or fuel", m.fuel, m.fuelx, 0); put("load", "People and cargo", m.load, m.loadx, 0); } put("ballast", "Nose weight", S.ballast, b.len * 0.04, 0);
    const kg = L.reduce((s, q) => s + q.kg, 0) || 1e-6, x = L.reduce((s, q) => s + q.kg * q.x, 0) / kg, z = L.reduce((s, q) => s + q.kg * q.z, 0) / kg;
    return { list: L, kg, N: kg * G0, x, z };
  }
  /** the drag of what does not lift: body, wheels, gaps (as areas: drag / dynamic pressure, m²) and the body's pull on the nose */
  function rest(S, A, V) {
    const b = S.body, n = 40, out = {}; let wet = 0, vol = 0, prev = null, xw = 0; for (let i = 0; i <= n; i++) { const x = b.len * i / n, q = P.bodyAt(S, x), per = Math.PI * (q.w + q.h) * 1.02, ar = Math.PI * q.w * q.h; if (prev) { const d = b.len / n; wet += (per + prev.per) / 2 * d; vol += (ar + prev.ar) / 2 * d; xw += (ar + prev.ar) / 2 * d * (x - d / 2); } prev = { per, ar }; }
    const Re = Math.max(1e4, V * b.len / A.nu), lam = clamp(1 - (Math.log10(Re) - 5) / 1.5, 0.05, 0.9), cf = lam * 1.328 / Math.sqrt(Re) + (1 - lam) * 0.455 / Math.pow(Math.log10(Re), 2.58), fr = b.len / Math.sqrt(b.w * b.h), ff = 1 + 60 / (fr * fr * fr) + fr / 400;
    const fin = P.FINISH[S.finish] || P.FINISH.normal; out.body = wet * cf * clamp(ff, 1, 2.2) * (S.eng.type === "none" ? 1.05 : fin.skin) + (b.cabin ? 0.035 * b.w * b.h * 0.4 : 0) + (P.isJet(S) || S.eng.type === "wing" ? 2 * 0.09 * Math.PI * sq(S.eng.dia / 2) : S.eng.type === "nose" ? fin.cool * b.w * b.h : 0);
    const g = S.gear, d = g.wheel, wh = d * d * 0.32, leg = g.h * d * 0.14, one = g.fair ? 0.13 * wh * 1.8 + 0.12 * leg : 0.28 * wh * 1.4 + 0.9 * leg, cnt = g.type === "none" ? 0 : g.type === "tri" ? 2.75 : g.track > 0.01 ? 2.2 : 1.2, open = g.up > 0.02 && g.up < 0.98 ? 1.25 : 1;
    out.gear = cnt * one * (1 - g.up) * open; out.vol = vol; out.xb = xw / (vol || 1); out.wet = wet; return out;
  }
  const withCtl = (S, q) => { const N = Object.assign({}, S); Object.keys(q).forEach((k) => { N[k] = q[k] && typeof q[k] === "object" ? Object.assign({}, S[k], q[k]) : q[k]; }); return N; };
  const pitchControl = (S) => (S.tail.type !== "none" ? "elev" : S.ail.on && S.ail.type === "elevon" ? "elevon" : S.canard.on && S.canard.elev ? "canard" : null);
  /** one state of flight, everything about the centre of gravity */
  function point(S, W, A, how) {
    const h = Object.assign({ alpha: S.alpha, beta: 0, p: 0, re: S.speed / A.nu }, how), L = P.lattice(S), R = P.run(L, h), c = P.loads(L, R, [W.x, W.z]), Q = rest(S, A, S.speed), sr = L.sref;
    // the body pulls the nose further round, up or sideways (Munk)
    const k = 2 * 0.8 * Q.vol / (sr * L.mac), kb = 2 * 0.7 * Q.vol / (sr * L.span); c.Cm += k * Math.sin(h.alpha * RAD) * Math.cos(h.alpha * RAD); c.Cn += kb * h.beta * RAD;
    // where the wing sits on the body: a high one rights the aircraft in a side wind, a low one does the opposite
    const dw = (S.wing.pos - 0.5) * 2; c.Cl += 1.2 * Math.sqrt(L.span * L.span / sr) * (dw * S.body.h / 2 / L.span) * (2 * S.body.w / L.span) * h.beta * RAD;
    c.CDb = (Q.body + podDrag(S)) / sr; c.CDg = Q.gear / sr; c.CDi = Math.max(0, c.CDi); 
    // the body and the wheels drag more the harder the wing works (0.38 x their drag x lift²: the usual figure of the design books)
    c.CDx = (S.eng.type === "none" ? 0.1 : (P.FINISH[S.finish] || P.FINISH.normal).gap) * (c.CDp + c.CDb) + 0.06 * c.CDi + 0.38 * (c.CDb + c.CDg) * c.CL * c.CL; c.CD = c.CDi + c.CDp + c.CDb + c.CDg + c.CDx;
    c.Cm += (Q.gear / sr) * -(S.body.h / 2 + S.gear.h * 0.6 + W.z) / L.mac;
    return { L, R, c, h };
  }
  function trimmed(S, W, A, alpha0) {
    const kind = pitchControl(S), q = 0.5 * A.rho * sq(S.speed), need = W.N / (q * P.area(S.wing)); if (!kind) return null;
    const lim = kind === "canard" ? S.canard.max : kind === "elevon" ? S.ail.max : S.tail.max; let a = alpha0 == null || alpha0 > 9 || alpha0 < -6 ? 3 : alpha0, d = 0, r = null;   // never begun from a stalled wing
    const at = (x, e) => { const T = withCtl(S, { tail: { d: e } }); return point(T, W, A, { alpha: x }); };
    for (let i = 0; i < 7; i++) {
      r = at(a, d); const e1 = need - r.c.CL, e2 = -r.c.Cm; if (Math.abs(e1) < 0.002 && Math.abs(e2) < 0.0008) break;
      const ra = at(a + 0.5, d), rd = at(a, d + 1), a11 = (ra.c.CL - r.c.CL) / 0.5, a12 = rd.c.CL - r.c.CL, a21 = (ra.c.Cm - r.c.Cm) / 0.5, a22 = rd.c.Cm - r.c.Cm, D = a11 * a22 - a12 * a21; if (Math.abs(D) < 1e-9) return null;
      a = clamp(a + clamp((e1 * a22 - a12 * e2) / D, -8, 8), -15, 30); d = clamp(d + clamp((a11 * e2 - a21 * e1) / D, -15, 15), -60, 60);
    }
    const ok = Math.abs(need - r.c.CL) < 0.02 && Math.abs(r.c.Cm) < 0.01;
    return { alpha: a, elev: d, lim, kind, ok: ok && Math.abs(d) <= lim + 0.01, solved: ok, need, CL: r.c.CL, CD: r.c.CD, LD: r.c.CL / r.c.CD, drag: r.c.CD * q * P.area(S.wing), r };
  }
  function analyse(S, o) {
    const A = air(S.height), W = weights(S), q = 0.5 * A.rho * sq(S.speed), sr = P.area(S.wing), M = macLE(S.wing), X = { air: A, w: W, q, sref: sr, mac: M.c, macx: M.x, AR: sq(S.wing.span) / sr, re: S.speed * M.c / A.nu, mach: S.speed / A.a, wload: W.kg / sr };
    const now = point(S, W, A), c = now.c; X.now = now; X.c = c;
    // 3.576.0: near the speed of sound the air over the wing goes faster than sound in places, and that costs drag (▶ Fly had it, this page not)
    X.wave = P.wave(S, X.mach, Math.max(0, c.CL)); c.CD += X.wave; X.lift = c.CL * q * sr; X.drag = c.CD * q * sr; X.LD = c.CD > 0 ? c.CL / c.CD : 0; X.n = X.lift / W.N;
    X.parts = [["Making lift", c.CDi], ["Wing and tail skin", c.CDp], ["Body", c.CDb], ["Wheels", c.CDg], ["Gaps and joints", c.CDx], ...(X.wave > 1e-5 ? [["Near the speed of sound", X.wave]] : [])].map(([n, v]) => ({ name: n, cd: v, N: v * q * sr }));
    X.cg = W.x; X.cgp = (W.x - M.x) / M.c * 100; X.cp = Math.abs(c.CZ) > 0.03 ? W.x - c.Cm * M.c / c.CZ : null; X.cpp = X.cp == null ? null : (X.cp - M.x) / M.c * 100;
    // the wing's own centre of pressure (the one that wanders with the angle)
    { let z = 0, m = 0; const L = now.L; L.T.forEach((s) => { if (s.surf !== "wing") return; for (let i = s.i0; i < s.i0 + s.nc; i++) { const p = L.Q[i], f = now.R.g[i] * Math.abs(p.B[1] - p.A[1]); z += f; m += f * (p.A[0] + p.B[0]) / 2; } }); X.wcp = Math.abs(z) > 1e-3 * sr ? m / z : null; X.wcpp = X.wcp == null ? null : (X.wcp - M.x) / M.c * 100; }
    // small changes round a level angle: the neutral point, what a side gust does
    const a0 = clamp(S.alpha, -4, 8), f0 = point(S, W, A, { alpha: a0 - 1, flat: true }), f1 = point(S, W, A, { alpha: a0 + 1, flat: true }), dcl = f1.c.CZ - f0.c.CZ, dcm = f1.c.Cm - f0.c.Cm;
    X.cla = (f1.c.CL - f0.c.CL) / 2; X.np = W.x - dcm / dcl * M.c; X.npp = (X.np - M.x) / M.c * 100; X.margin = -dcm / dcl * 100; X.cgAft = X.np - 0.05 * M.c; X.cgFwd = X.np - 0.25 * M.c;
    const b1 = point(S, W, A, { alpha: a0, beta: 3, flat: true }), b0 = point(S, W, A, { alpha: a0, beta: 0, flat: true }); X.rollBeta = (b1.c.Cl - b0.c.Cl) / 3; X.yawBeta = -(b1.c.Cn - b0.c.Cn) / 3;   // + = rights itself / turns into the wind
    { const w = c.strips.filter((s) => s.surf === "wing"), a = w.reduce((s, q) => s + q.c * q.len, 0) || 1; X.lost = w.filter((s) => s.st > 1.05).reduce((s, q) => s + q.c * q.len, 0) / a; }   // the share of the wing that has let go
    // ailerons: full stick to the right, then the roll it settles at
    if (S.ail.on) {
      const s1 = Object.assign({}, S.ail, { stick: 1 }), s0 = Object.assign({}, S.ail, { stick: 0 }), r1 = point(withCtl(S, { ail: s1 }), W, A), r0 = point(withCtl(S, { ail: s0 }), W, A), rp = point(withCtl(S, { ail: s0 }), W, A, { p: 0.05 }), dl = -(r1.c.Cl - r0.c.Cl), dp = (rp.c.Cl - r0.c.Cl) / 0.05, sa = Math.sin(S.alpha * RAD), ca = Math.cos(S.alpha * RAD);
      const yaw = (r1.c.Cn - r0.c.Cn) * ca - (r1.c.Cl - r0.c.Cl) * sa, pb = dp > 1e-4 ? dl / dp : 0;
      X.roll = { stalled: X.lost > 0.12, moment: dl * q * sr * S.wing.span, helix: pb, rate: pb * S.speed / (S.wing.span / 2) / RAD, yaw: yaw * q * sr * S.wing.span, ratio: dl > 1e-5 ? yaw / dl : 0, right: P.deflections(withCtl(S, { ail: s1 })) };
    }
    // the elevator's own turning moment about its hinge, and the tab that takes it away
    const HM = (k, V) => { const v = V.c.hinge[k] * q; return Number.isFinite(v) ? v : 0; };
    X.hinge = { elev: HM("elev", now), rud: HM("rud", now), ail: HM("ail", now) };
    const tabOf = (part, k, on) => { if (!on) return null; const T = withCtl(S, { [part]: { tabd: 0 } }), T1 = withCtl(S, { [part]: { tabd: 5 } }), h0 = HM(k, point(T, W, A)), h1 = HM(k, point(T1, W, A)), s = (h1 - h0) / 5; return Math.abs(s) > 1e-12 ? -h0 / s : null; };
    X.tabElev = tabOf("tail", "elev", S.tail.type !== "none" && S.tail.tab && !S.tail.all); X.tabRud = tabOf("fin", "rud", S.fin.tab && S.fin.n && S.tail.type !== "v");
    const T = S.tail, f = S.fin, qc = (x, r) => x + r / 4, arm = (x) => x - (M.x + M.c / 4); X.vh = T.type === "none" ? 0 : P.area(T) * arm(qc(P.tailZ(S).x, T.root)) / (sr * M.c); X.vv = P.finsOf(S).reduce((s, v) => s + f.h * (f.root + f.tip) / 2 * arm(qc(v.x, f.root) + 0.42 * f.h * Math.tan(f.sweep * RAD)), 0) / (sr * S.wing.span);
    if (!(o && o.quick)) X.trim = trimmed(S, W, A);
    return X;
  }
  /** where the force acts that holds the nose: behind the centre of gravity (+) or in front of it, metres */
  function trimArm(S, W) { const k = pitchControl(S), t = S.tail; if (k === "elev") return P.tailZ(S).x + t.root / 4 - W.x; if (k === "canard") return S.canard.x + S.canard.root / 4 - W.x; if (k === "elevon") { const e = (S.ail.from + S.ail.to) / 2, p = P.place(S.wing, e, 0, S.wing.brk, 0, 0, 0, 0); return p.x + 0.35 * p.c - W.x; } return 0; }
  /** the air as the wing meets it at the speed that this lift carries the weight at (Reynolds number for each metre of chord): near the stall it flies slowly, and holds less than at
   *  cruising speed. Never more than at the speed set */
  const reFor = (S, W, A, cl) => Math.min(S.speed, Math.sqrt(2 * W.N / (A.rho * P.area(S.wing) * Math.max(0.05, cl)))) / A.nu;
  function sweep(S) {
    const A = air(S.height), W = weights(S), sr = P.area(S.wing), rows = [], T0 = withCtl(S, { ail: Object.assign({}, S.ail, { stick: 0 }) }), arm = trimArm(S, W), mac = P.macOf(S.wing);
    // in flight something holds the nose: a tail behind pushes down for it (less lift is left), a canard lifts. CLt = the lift with the nose held
    const held = (c) => (Math.abs(arm) > 0.15 * mac ? c.CL + clamp(c.Cm * mac / arm, -0.4, 0.4) : c.CL);
    let top = -9, first = null, done = false, near = 0.05;
    for (let a = -6; a <= 28; a += a >= 8 && a < 20 ? 1 : 2) {
      const r = point(T0, W, A, { alpha: a, re: reFor(S, W, A, near) }), c = r.c, wing = c.strips.filter((s) => s.surf === "wing"), lost = wing.filter((s) => s.st > 1.05).reduce((s, q) => s + q.c * q.len, 0) / sr, on = c.strips.filter((s) => s.st > 1.02 && a > 0).sort((x, y) => y.st - x.st)[0];
      if (on && !first) first = { alpha: a, surf: on.surf, e: on.e };
      near = Math.max(near, c.CL + 0.12); rows.push({ a, CL: c.CL, CLt: held(c), CD: c.CD, Cm: c.Cm, LD: c.CL / c.CD, lost, st: r.R.st }); if (!done && c.CL > top) top = c.CL; else if (a > 4 && c.CL < top - 0.02) done = true;
    }
    // the stall: where more angle hardly brings more lift, or half of the wing has let go
    const lin = Math.max(0.02, (rows[3].CL - rows[1].CL) / (rows[3].a - rows[1].a)); let k = rows.findIndex((r, i) => r.a > 0 && (r.lost > 0.5 || (i < rows.length - 1 && r.lost > 0.02 && (rows[i + 1].CL - r.CL) / (rows[i + 1].a - r.a) < 0.35 * lin))); if (k < 0) k = rows.length - 1; let best = rows[0]; rows.slice(0, k + 1).forEach((r) => { if (r.CLt > best.CLt) best = r; });
    const v = (cl) => (cl > 0.02 ? Math.sqrt(2 * W.N / (A.rho * sr * cl)) : null), LDt = (r) => r.CLt / r.CD, fly = rows.filter((r) => r.CLt > 0.05 && r.a <= best.a), ld = fly.reduce((m, r) => (!m || LDt(r) > LDt(m) ? r : m), null), sink = fly.reduce((m, r) => { const s = r.CD / Math.pow(r.CLt, 1.5); return !m || s < m.s ? { s, r } : m; }, null);
    // between the points: a parabola through the best and its neighbours
    const peak = (g, f) => { const i = rows.indexOf(g); if (i < 1 || i > rows.length - 2) return { x: g.a, y: f(g) }; const [p, c, n] = [rows[i - 1], g, rows[i + 1]], x1 = p.a - c.a, x2 = n.a - c.a, y1 = f(p) - f(c), y2 = f(n) - f(c), d = x1 * x2 * (x1 - x2), A2 = (y1 * x2 - y2 * x1) / d, B2 = (y2 * x1 * x1 - y1 * x2 * x2) / d; if (!(A2 < 0)) return { x: c.a, y: f(c) }; const x = clamp(-B2 / (2 * A2), x1, x2); return { x: c.a + x, y: f(c) + B2 * x + A2 * x * x }; };
    const at = (a) => { let i = 1; while (i < rows.length - 1 && rows[i].a < a) i++; const u = clamp((a - rows[i - 1].a) / (rows[i].a - rows[i - 1].a), 0, 1); return rows[i - 1].CLt + (rows[i].CLt - rows[i - 1].CLt) * u; };
    const g = ld ? peak(ld, LDt) : null;
    return { rows, clmax: best.CLt, astall: best.a, vstall: v(best.CLt), first, best: g ? { LD: g.y, a: g.x, v: v(at(g.x)) } : null, sink: sink ? { a: sink.r.a, v: v(sink.r.CLt), w: sink.r.CD / sink.r.CLt * v(sink.r.CLt) } : null };
  }
  /* ---------------- the spar */
  function section(S, e, tc) {
    const s = S.spar, c = P.chordAt(S.wing, e), H = Math.max(1e-5, tc * c * s.depth), k = 1 - (1 - s.taper) * e, w = Math.max(1e-5, s.w * k), t = Math.max(1e-6, s.wall * k); let I, Aq, aw, h = H;
    if (s.shape === "tube") { h = Math.min(w, H); const d = Math.max(0, h - 2 * t); I = Math.PI / 64 * (h ** 4 - d ** 4); Aq = Math.PI / 4 * (h * h - d * d); aw = Aq / 2; }
    else if (s.shape === "solid") { I = w * h ** 3 / 12; Aq = w * h; aw = Aq / 1.5; }
    else { const tt = Math.min(t, h / 2.01), web = s.shape === "box" ? Math.min(2 * t, w) : Math.min(t, w), hi = h - 2 * tt; I = (w * h ** 3 - (w - web) * hi ** 3) / 12; Aq = w * h - (w - web) * hi; aw = web * h; }
    return { h, w, I, A: Aq, aw, fits: s.shape !== "tube" || w <= H * 1.001 };
  }
  /** 3.546.0: the fuel in one wing between two shares of its span (kg) - it hangs where the lift pulls up, so the spar carries less */
  function wingFuel(S) { const L = S.wb && S.wb.kind === "fuel" ? S.wb.items.filter((i) => i.fuel && i.kg > 0 && i.tank && i.tank.in !== "body").map((i) => ({ kg: i.kg * (1 - S.wb.used) / 2, a: i.tank.in === "tips" ? 0.94 : i.tank.from, b: i.tank.in === "tips" ? 1 : i.tank.to })) : []; return (a, b) => L.reduce((s, t) => s + t.kg * Math.max(0, Math.min(b, t.b) - Math.max(a, t.a)) / (t.b - t.a), 0); }
  /** the half wing held at the body: every strip's lift (less its own weight), at the load factor asked for */
  function strength(S, X, load) {
    const n = load == null ? S.load : load, m = P.MATS[S.spar.mat], foil = F.get(S.wing.foil), tc = Math.max(0.005, foil.up(S.spar.at) - foil.lo(S.spar.at)), c = X.c, half = S.wing.span / 2;
    const side = (sg) => c.strips.filter((s) => s.surf === "wing" && s.side === sg).sort((a, b) => a.e - b.e), R = side(1), L = side(-1), sum = (Q) => Q.reduce((s, q) => s + q.n * q.len, 0), Q = Math.abs(sum(R)) >= Math.abs(sum(L)) ? R : L;
    // the shape of the load comes from the tunnel, its size from the load factor: the whole aircraft carries n times its weight
    const total = c.CL * X.sref, k = Math.abs(total) > 1e-6 * X.sref ? n * X.w.N / total : 0, weight = S.mass.wing * G0 * n / X.sref, T = [], st = [], WF = wingFuel(S);
    let V = 0, M = 0; const ys = Q.map((q) => ({ y: q.e * half, len: q.len, e: q.e, f: q.n * k - weight * q.c - WF(q.e - q.len / half / 2, q.e + q.len / half / 2) * G0 * n / q.len }));
    // 3.576.0: fans under the wing hang where the lift pulls up, as the fuel does
    const pod = S.eng.type === "pods" ? { y: Math.abs(P.podAt(S).y), N: S.mass.eng / 2 * G0 * n } : null;
    const N = ys.length, V1 = new Array(N + 1).fill(0), M1 = new Array(N + 1).fill(0), Y1 = []; for (let i = 0; i <= N; i++) Y1.push(i < N ? ys[i].y - (i ? (ys[i].y - ys[i - 1].y) / 2 : ys[i].y) : half);
    for (let i = N - 1; i >= 0; i--) { const d = Y1[i + 1] - Y1[i]; V1[i] = V1[i + 1] + ys[i].f * d; M1[i] = M1[i + 1] + V1[i + 1] * d + ys[i].f * d * d / 2; if (pod && pod.y >= Y1[i] && pod.y < Y1[i + 1]) { V1[i] -= pod.N; M1[i] -= pod.N * (pod.y - Y1[i]); } }
    const E = m.E * 1e9; let sl = 0, w = 0, mass = 0, prev = null, worst = null, fits = true;
    for (let i = 0; i <= N; i++) {
      const e = Y1[i] / half, z = section(S, e, tc), sig = Math.abs(M1[i]) * z.h / 2 / z.I / 1e6, tau = 1.0 * Math.abs(V1[i]) / z.aw / 1e6, use = Math.max(sig / m.s, tau / m.tau), cur = M1[i] / (E * z.I); fits = fits && z.fits;
      if (prev) { const d = Y1[i] - prev.y; w += sl * d + (prev.cur / 3 + cur / 6) * d * d; sl += (prev.cur + cur) / 2 * d; mass += (z.A + prev.A) / 2 * d * m.rho; }
      const r = { y: Y1[i], e, V: V1[i], M: M1[i], sig, tau, use, w, h: z.h, kind: sig / m.s >= tau / m.tau ? "bending" : "shear" }; st.push(r); if (!worst || use > worst.use) worst = r; prev = { y: Y1[i], cur, A: z.A };
    }
    const sf = worst.use > 1e-9 ? 1 / worst.use : 99; return { st, worst, sf: Math.min(99, sf), nmax: Math.min(99, Math.abs(n) * sf), tip: w, tipp: Math.abs(w) / half * 100, mass: 2 * mass, mat: m, fits, load: n, room: tc * P.chordAt(S.wing, 0) };
  }
  /* ---------------- the air round it: f(x, y, z, out) in shares of the free speed */
  function velocity(X) {
    const { L, R } = X.now, S = L.S, n = L.n, o = [0, 0, 0], V = R.V, b = S.body, src = []; let p = 0; for (let i = 1; i <= 26; i++) { const x = b.len * i / 26, q = P.bodyAt(S, x), a = i === 26 ? 0 : Math.PI * q.w * q.h; src.push([x - b.len / 52, q.mid, a - p]); p = a; }
    // each strip as one vortex for points far from it, its panels only close by
    const T = L.T.map((s) => ({ s, G: L.Q.slice(s.i0, s.i0 + s.nc).reduce((a, q, k) => a + R.g[s.i0 + k], 0), r: 2.2 * Math.max(s.c, s.len) })), QM = L.T.map((s) => { let g = 0, A = [0, 0, 0], B = [0, 0, 0]; for (let i = s.i0; i < s.i0 + s.nc; i++) { const w = Math.abs(R.g[i]) + 1e-12; g += w; for (let k = 0; k < 3; k++) { A[k] += w * L.Q[i].A[k]; B[k] += w * L.Q[i].B[k]; } } return { A: A.map((v) => v / g), B: B.map((v) => v / g) }; });
    return (x, y, z, out) => {
      let u = V[0], v = V[1], w = V[2]; const pt = [x, y, z];
      for (let k = 0; k < T.length; k++) { const t = T[k], s = t.s, near = Math.abs(x - s.mid[0]) < t.r && Math.abs(y - s.mid[1]) < t.r && Math.abs(z - s.mid[2]) < t.r, core = 0.06 * s.c + 0.35 * s.len * 0.3; if (near) { for (let i = s.i0; i < s.i0 + s.nc; i++) { P.shoe(pt, L.Q[i].A, L.Q[i].B, core, o); const g = R.g[i]; u += g * o[0]; v += g * o[1]; w += g * o[2]; } } else { P.shoe(pt, QM[k].A, QM[k].B, core, o); u += t.G * o[0]; v += t.G * o[1]; w += t.G * o[2]; } }
      for (const q of src) { const dx = x - q[0], dz = z - q[1], r2 = dx * dx + y * y + dz * dz + 1e-4 * b.w * b.w, k = q[2] / (4 * Math.PI * r2 * Math.sqrt(r2)); u += k * dx; v += k * y; w += k * dz; }
      out[0] = u; out[1] = v; out[2] = w; return out;
    };
  }
  /** one line of smoke from a point: [[x, y, z, speed] …]; hollow(x, y, z) > 0 = inside the body (pushed out of it) */
  function streamline(X, vel, p0, len, steps) {
    const S = X.now.L.S, d = len / steps, P1 = [p0[0], p0[1], p0[2]], out = [], a = [0, 0, 0], b = [0, 0, 0]; vel(P1[0], P1[1], P1[2], a); out.push([P1[0], P1[1], P1[2], Math.hypot(a[0], a[1], a[2])]);
    for (let i = 0; i < steps; i++) {
      vel(P1[0], P1[1], P1[2], a); let s = Math.hypot(a[0], a[1], a[2]) || 1; vel(P1[0] + a[0] / s * d / 2, P1[1] + a[1] / s * d / 2, P1[2] + a[2] / s * d / 2, b); s = Math.hypot(b[0], b[1], b[2]) || 1; for (let k = 0; k < 3; k++) P1[k] += b[k] / s * d;
      if (P1[0] > 0 && P1[0] < S.body.len) { const q = P.bodyAt(S, P1[0]), y = P1[1] / (q.w * 1.04 + 1e-9), z = (P1[2] - q.mid) / (q.h * 1.04 + 1e-9), r = Math.hypot(y, z); if (r < 1 && r > 1e-6) { P1[1] /= r; P1[2] = q.mid + (P1[2] - q.mid) / r; } }
      out.push([P1[0], P1[1], P1[2], s]);
    }
    return out;
  }
  /* ---------------- 3.545.0: loading it */
  // [name, share of the load or fuel, place from the nose (m), the most (kg), fuel?]
  const SEATS = {
    trainer: [["Camera or cargo", 1, 0.33, 0.4], ["Battery", 1, 0.25, 0.4, 1]], fwing: [["Camera or cargo", 1, 0.05, 0.3], ["Battery", 1, 0.1, 0.4, 1]],
    light: [["Front seats", 0.674, 2.2, 220], ["Back seats", 0.261, 2.9, 200], ["Baggage", 0.065, 3.5, 54], ["Wing tanks", 1, 2.4, 155, 1]], tb10: [["Front seats", 0.6, 2.415, 220], ["Back seats", 0.32, 3.345, 206], ["Baggage", 0.08, 3.85, 65], ["Wing tanks", 1, 2.325, 147, 1]], glider: [["Pilot", 1, 1, 115]],
    canard: [["Pilot", 0.5, 1.3, 110], ["Back seat", 0.41, 1.8, 110], ["Baggage", 0.09, 1.8, 30], ["Tanks", 1, 3, 95, 1]], a310: [["Pilots", 0.0085, 3.3, 300], ["Front cabin", 0.38, 12, 10600], ["Rear cabin", 0.38, 25, 10600], ["Front hold", 0.14, 11.5, 11500], ["Rear hold", 0.0915, 28, 9500], ["Inner tanks", 0.72, 20.6, 22320, 1], ["Outer tanks", 0.28, 24.2, 5920, 1], ["Centre tank", 0, 18.75, 15712, 1], ["Trim tank", 0, 42.5, 4920, 1]], bush: [["Front seats", 0.89, 2.13, 220], ["Cargo", 0.11, 3.2, 180], ["Wing tanks", 1, 2.25, 105, 1]],
    aero: [["Pilot", 1, 3.1, 120], ["Tank", 1, 1.8, 65, 1]], jet: [["Pilots", 0.28, 2.4, 220], ["Front seats", 0.27, 4, 330], ["Back seats", 0.27, 5.1, 330], ["Baggage", 0.18, 4.8, 250], ["Wing tanks", 1, 6.55, 2300, 1]] };
  function wbOf(S) {
    if (S.wb) return S.wb; const m = S.mass, little = S.wing.span < 4, T = SEATS[S.kind] || [["People and cargo", 1, m.loadx, 0], ["Battery or fuel", 1, m.fuelx, 0, 1]], mean = (f) => { const Q = T.filter((t) => !!t[4] === f); return Q.reduce((s, t) => s + t[1] * t[2], 0) / (Q.reduce((s, t) => s + t[1], 0) || 1); }, dl = m.loadx - mean(false), df = m.fuelx - mean(true), r = (v) => (little ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10);
    const items = T.filter((t) => (t[4] ? m.fuel > 0 : true)).map((t) => { const kg = r((t[4] ? m.fuel : m.load) * t[1]); return { name: t[0], x: Math.round((t[2] + (t[4] ? df : dl)) * 1000) / 1000, kg, max: Math.max(t[3], r(kg * 1.5), little ? 0.1 : 50), fuel: !!t[4] }; });
    const all = weights(S).kg, step = little ? 0.05 : all < 2000 ? 10 : 50; return { items, gross: Math.round(Math.ceil(all * 1.06 / step) * step * 1000) / 1000, used: 0, kind: little ? "battery" : "fuel" };
  }
  /** the drag of tanks on the wing tips (m²) */
  const podDrag = (S) => (S.wb && BD() ? S.wb.items.reduce((s, i) => (i.fuel && i.tank && i.tank.in === "tips" ? s + 2 * 0.09 * Math.PI * sq(BD().tipPod(S, i)[0]) : s), 0) : 0);
  const withLoad = (S, q) => { const N = Object.assign({}, S); N.wb = Object.assign({}, wbOf(S), q); return N; };
  function loading(S, X) {
    const w = wbOf(S), now = withLoad(S, {}), A = X.air, M = X.mac, W = weights(now), sr = X.sref, big = pitchControl(S), out = { wb: w, w: W, over: w.gross > 0 && W.kg > w.gross + 1e-9 };
    out.aft = X.np - 0.05 * M; out.margin = (X.np - W.x) / M * 100;
    // as far forward as nine tenths of the elevator can still hold the nose up in slow flight (1.15 x the stall): there the lift acts just at that place
    let f = null; if (big) {
      const lim = big === "canard" ? S.canard.max : big === "elevon" ? S.ail.max : S.tail.max, U = withCtl(now, { tail: { d: -0.9 * lim } }), base = withCtl(now, { tail: { d: 0 } }); let top = -9; for (let a = 8; a <= 20; a += 2) top = Math.max(top, point(base, W, A, { alpha: a }).c.CL); const want = top / 1.32; let a = 10, r = null;
      for (let i = 0; i < 6; i++) { r = point(U, W, A, { alpha: a }); const e = want - r.c.CL; if (Math.abs(e) < 0.004) break; a = clamp(a + e / Math.max(0.03, X.cla), 0, 24); } if (r && Math.abs(r.c.CZ) > 0.05) f = W.x - r.c.Cm * M / r.c.CZ;
    }
    out.fwd = f == null || !Number.isFinite(f) ? X.np - 0.3 * M : Math.min(f, out.aft - 0.02 * M); out.byElevator = f != null;
    const at = (items, used) => weights(withLoad(S, { items, used })), dry = w.items.filter((i) => !i.fuel), tanks = w.items.filter((i) => i.fuel); out.empty = at([], 0); out.way = [[out.empty.x, out.empty.kg]]; const on = []; dry.concat(tanks).forEach((i) => { if (!(i.kg > 0)) return; on.push(i); const q = at(on, 0); out.way.push([q.x, q.kg, i.name]); });
    const burns = w.kind === "fuel" && tanks.some((i) => i.kg > 0); out.burn = burns ? Array.from({ length: 11 }, (_, i) => { const q = at(w.items, i / 10); return [q.x, q.kg]; }) : []; const ok = (x) => x >= out.fwd - 1e-9 && x <= out.aft + 1e-9; out.inside = ok(W.x); out.where = W.x < out.fwd ? "front" : W.x > out.aft ? "back" : ""; const bad = out.burn.findIndex((p, i) => i / 10 >= w.used && !ok(p[0])); out.later = out.inside && bad >= 0 ? { used: bad / 10, side: out.burn[bad][0] < out.fwd ? "front" : "back" } : null;
    const g = S.gear; if (g.type === "tri" && g.main > g.nose) out.nose = (g.main - W.x) / (g.main - g.nose) * 100; else if (g.type === "tail" && g.nose > g.main) out.tail = (W.x - g.main) / (g.nose - g.main) * 100;
    // time and distance: 0.3 kg of petrol a kWh, 0.08 kg an hour for each newton of jet thrust, 0.16 kWh in a kg of battery; a propeller hands on 75 %, a small electric drive half
    const kg = tanks.reduce((s, i) => s + i.kg, 0) * (1 - w.used), mid = withLoad(S, { used: w.kind === "fuel" ? w.used + (1 - w.used) / 2 : w.used }), t = kg > 0 && S.eng.type !== "none" ? trimmed(mid, weights(mid), A) : null;
    if (t && t.solved) { const kw = t.drag * S.speed / 1000, bf = BD() && w.kind === "fuel" ? BD().burnFor(mid, t.drag, S.speed, S.height) : null, h = bf ? kg / bf : w.kind === "battery" ? kg * 0.16 * 0.8 / (kw / 0.5) : P.isJet(S) ? kg / (t.drag * 0.08) : kg / (kw / 0.75 * 0.3); out.hours = h; out.km = h * S.speed * 3.6; out.fuelkg = kg; }
    return out;
  }
  /** the nose after a gust turned it by 2 degrees, hands off: the quick swing only (seconds), not the slow climb and dive that can follow */
  function nudge(S, X) {
    const W = X.w, q = X.q, sr = X.sref, c = X.mac, V = S.speed, t = S.tail, b = S.body; let I = S.mass.body * b.len * b.len / 12 * 0.6 + S.mass.wing * c * c / 12; W.list.forEach((p) => { I += p.kg * (sq(p.x - W.x) + sq(p.z - W.z)); });
    const a = X.cla / RAD, lt = t.type === "none" ? 0 : P.tailZ(S).x + t.root / 4 - W.x, lc = S.canard.on ? S.canard.x + S.canard.root / 4 - W.x : 0, damp = (l, A1) => 2 * 3.6 * A1 * l * l / (sr * c * c), Cq = -(damp(lt, t.type === "none" ? 0 : P.area(t)) + damp(lc, S.canard.on ? P.area(S.canard) : 0) + a / 8 + 2 * a * sq((X.np - W.x) / c)), Ca = -X.margin / 100 * a, Za = q * sr * a / (W.kg * V), Ma = q * sr * c * Ca / I, Mq = q * sr * c * Cq * c / (2 * V) / I;
    const T = S.wing.span < 4 ? 2.5 : 6, dt = 0.002, out = []; let al = 2 * RAD, th = 2 * RAD, r = 0; for (let i = 0; i * dt <= T; i++) { if (i % 15 === 0) out.push([i * dt, clamp(al / RAD, -45, 45)]); const da = r - Za * al, dr = Ma * al + Mq * r; al += da * dt; r += dr * dt; th += r * dt; if (Math.abs(al) > 1) { al = Math.sign(al); r = 0; } }
    const end = out[out.length - 1][1], half = out.find((p) => Math.abs(p[1]) < 1 && out.filter((o) => o[0] > p[0]).every((o) => Math.abs(o[1]) < 1.001)); return { line: out, runs: Math.abs(end) > 2, half: half ? half[0] : null, twice: Math.abs(end) > 2 ? (out.find((p) => Math.abs(p[1]) >= 4) || [null])[0] : null };
  }
  /* ---------------- in words */
  const pct = (v) => Math.round(v) + " %", where = (f) => (f.surf === "canard" ? "on the canard" : f.surf === "tail" ? "on the tail" : f.surf === "fin" ? "on the fin" : f.e < 0.35 ? "near the body" : f.e < 0.7 ? "half way out" : "near the tips");
  function loadWords(S, Q) {
    const L = [], put = (k, t) => L.push({ k, t }), little = S.wing.span < 4, kg = (v) => (little ? Math.round(v * 1000) + " g" : Math.round(v) + " kg"), cm = (v) => (little ? Math.round(v * 1000) + " mm" : Math.round(v * 100) + " cm");
    if (Q.over) put("bad", "Too heavy: " + kg(Q.w.kg - Q.wb.gross) + " over the most it may weigh."); if (Q.where === "front") put("bad", "Nose heavy: the balance is " + cm(Q.fwd - Q.w.x) + " in front of its limit. The elevator cannot hold the nose up for a slow landing. Move weight back."); if (Q.where === "back") put("bad", "Tail heavy: the balance is " + cm(Q.w.x - Q.aft) + " behind its limit. " + (Q.margin < 0 ? "Left alone, the nose wanders off by itself, and a stall may not end." : "It is twitchy, and a little further back it no longer steadies itself.") + " Move weight forward.");
    if (Q.later) put("bad", "It takes off in balance, but with " + Math.round(Q.later.used * 100) + " % of the fuel used it is too " + (Q.later.side === "front" ? "nose" : "tail") + " heavy. Check the landing, not only the start."); if (Q.nose != null) { if (Q.nose <= 0) put("bad", "On the ground it sits on its tail."); else if (Q.nose < 5) put("warn", "Only " + Math.round(Q.nose) + " % of the weight is on the nose wheel: hard to steer on the ground (8 to 15 % is usual)."); else if (Q.nose > 25) put("warn", Math.round(Q.nose) + " % of the weight is on the nose wheel: it lifts off late (8 to 15 % is usual)."); }
    if (Q.tail != null && Q.tail <= 0) put("bad", "On the ground it tips onto its nose."); if (!L.length) put("ok", "Loaded within its limits" + (Q.burn.length ? ", and it stays there until the tanks are empty." : ".")); return L;
  }
  function verdicts(S, X, W, B) {
    const L = [], put = (k, t) => L.push({ k, t });
    const m = X.margin; if (m < 0) put("bad", "It will not fly by itself: the centre of gravity is behind the neutral point by " + pct(-m) + " of the wing's chord. Move weight forward (nose weight, battery) or make the tail bigger."); else if (m < 5) put("warn", "Very twitchy in pitch: the static margin is only " + pct(m) + ". 5 to 25 % is usual."); else if (m > 40) put("warn", "Very nose heavy: the static margin is " + pct(m) + ". It is steady, but it takes a lot of elevator. 5 to 25 % is usual."); else put("ok", "Steady in pitch: static margin " + pct(m) + (m > 25 ? " (on the nose-heavy side)" : "") + ".");
    if (!pitchControl(S)) put("bad", "Nothing moves the nose up or down: it needs a tail, a canard with elevators, or elevons."); else if (X.trim) { const t = X.trim; if (!t.solved) put("bad", "It cannot stay level at this speed: " + (W && W.vstall && S.speed < W.vstall ? "it is slower than the stall." : "the elevator cannot balance it.")); else if (!t.ok) put("bad", "To stay level it would need the elevator at " + t.elev.toFixed(0) + "°, more than its " + t.lim + "°."); else put("ok", "Stays level at this speed with the nose at " + t.alpha.toFixed(1) + "° and the elevator at " + Math.abs(t.elev).toFixed(1) + "° " + (t.elev < -0.05 ? "up" : t.elev > 0.05 ? "down" : "") + "."); }
    if (W) {
      if (W.vstall && S.speed < W.vstall * 1.15) put(S.speed < W.vstall ? "bad" : "warn", S.speed < W.vstall ? "Too slow to fly: it stalls below " + spd(W.vstall) + "." : "Close to the stall (" + spd(W.vstall) + "). Leave 30 % in hand.");
      if (W.first) { const f = W.first; if (f.surf === "canard") put("ok", "The canard stalls first (at " + f.alpha + "°), so the nose drops by itself before the wing lets go."); else if (f.surf === "wing" && S.canard.on) put("bad", "The wing stalls before the canard: the nose then pitches up and it cannot recover. Give the canard more angle or the wing less."); else if (f.surf === "wing" && f.e >= 0.7) put("warn", "The stall begins " + where(f) + ", where the ailerons are: it may drop a wing. Twist the tips down (washout) or make them wider."); else if (f.surf === "wing") put("ok", "The stall begins " + where(f) + " (at about " + f.alpha + "°), the ailerons still work then."); }
    }
    if (X.rollBeta < -0.00005) put("warn", "In a side gust it rolls further over. Give the wing more dihedral, or set it higher."); else if (X.rollBeta > 0.0045) put("warn", "A lot of dihedral effect: it may wallow from side to side. Less dihedral or sweep, or a bigger fin."); else put("ok", "In a side gust it rolls back level" + (X.rollBeta < 0.0004 ? ", but only just" : "") + ".");
    if (X.yawBeta < 0.0002) put("bad", "The nose does not turn back into the wind: it needs more fin, or the fin further back."); else put("ok", "The fin keeps the nose into the wind.");
    if (X.lost > 0.12) put("bad", "Stalled: at this angle the air has let go of " + pct(X.lost * 100) + " of the wing. Lower the nose."); if (X.roll && !X.roll.stalled) { const r = X.roll; if (r.ratio > 0.12) put("warn", "Turning right, the nose swings left first (adverse yaw): use rudder with the ailerons, or try differential or Frise ailerons."); else if (r.ratio < -0.01) put("ok", "The ailerons pull the nose into the turn."); if (Math.abs(r.helix) < 0.04) put("warn", "Rolls slowly. Longer or wider ailerons, or more angle."); }
    if (B) { if (!B.fits) put("warn", "The spar's tube is thicker than the wing there; it is counted as thick as fits."); if (B.sf < 1) put("bad", "The spar breaks at this load: it holds " + B.nmax.toFixed(1) + " g and you asked for " + Math.abs(B.load) + " g."); else if (B.sf < 1.5) put("warn", "The spar holds, but with less than 1.5 times in reserve."); if (B.tipp > 15) put("warn", "The wing bends a lot: the tip moves " + pct(B.tipp) + " of the half span."); }
    if (X.mach > 0.45) put("warn", "Mach " + X.mach.toFixed(2) + ": the air is squeezed at this speed. The extra drag is counted (roughly), the change in lift is not: more for each degree, and the wing lets go earlier."); if (S.wing.foil === "diamond") put("warn", "A diamond aerofoil is for flight faster than sound. This tunnel is a slow one, so here it only shows how badly it does at low speed.");
    if (S.gear.type === "tri" && X.cg > S.gear.main) put("bad", "On the ground it sits on its tail: the main wheels must be behind the centre of gravity."); if (S.gear.type === "tail" && X.cg < S.gear.main) put("bad", "On the ground it tips onto its nose: with a tail wheel the main wheels must be in front of the centre of gravity.");
    return L;
  }
  const spd = (v) => (v == null ? "–" : v.toFixed(v < 20 ? 1 : 0) + " m/s (" + Math.round(v * 3.6) + " km/h)");
  const api = { air, weights, rest, point, analyse, sweep, reFor, trimArm, trimmed, strength, section, wbOf, loading, nudge, loadWords, withLoad, velocity, streamline, verdicts, macLE, pitchControl, withCtl, spd };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroCalc = api;
})(typeof window !== "undefined" ? window : globalThis);
