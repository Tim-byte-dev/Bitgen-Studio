/* bitGen Studio — ext/pushpulldock/ppaerobuild.js (3.546.0): WHAT AN AIRCRAFT IS BUILT OF, and what that weighs and does (window.PPAeroBuild / require() - pure).
 *
 * Tim (25 Dec, verbatim): "can we add spars with different materials like 6061-T6 alloys etc and skins from composites like carbon fibre or fiberglass and
 * estimate weight - and engines (light aircraft) like rotax, lycoming etc, the calculate max weight, empty weight, takeoff weight, tank placement"
 *
 *   SKINS / ENGINES / FUELS   what can be picked. Engines: power, dry weight and speed from the makers' data sheets and type certificates; the fuel they burn is a usual
 *                             figure for the kind, not a promise of the maker's
 *   parts(S, strength)        the weight of every part from its size and material: spar, skins, ribs, body, tail, wheels, engine with propeller and mount, equipment
 *   apply(S)                  those weights put into the aircraft (S.build.auto)
 *   size(S, X, B)             the spar as thin as it may be for the load asked, with 1.5 in hand
 *   torsion(S, X)             the skin's own job: the wing's twist - stress and angle
 *   tank(S, item)             a tank in the wing, the body or on the tips: litres, weight, where it balances; tankShape(S, item) for the view
 *   thrust(S, V, h) / perf(S, X, W, kg)   take-off run, climb, top and cruising speed, ceiling, fuel an hour
 *   limits(S, X, W, B)        the most it may weigh at take-off: held by the spar, the stall speed you allow, the climb; and which of them it is */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, P = node ? require("./ppaero.js") : root.PPAero, C = node ? require("./ppaerocalc.js") : root.PPAeroCalc, F = node ? require("./ppfoil.js") : root.PPFoil;
  const G0 = 9.80665, clamp = F.clamp, sq = (x) => x * x, RAD = Math.PI / 180, LB = 0.45359237;
  // rho kg/m³ of the sheet, t = a usual thickness (mm), core = foam between two sheets (kg/m²), G GPa and tau MPa for twisting, fix = glue, rivets, stringers as a share
  const SKINS = {
    al6061: { name: "Aluminium 6061-T6 sheet", rho: 2700, t: 0.6, G: 26, tau: 120, fix: 0.3 }, al2024: { name: "Aluminium 2024-T3 sheet", rho: 2780, t: 0.5, G: 27, tau: 140, fix: 0.3 },
    carbon: { name: "Carbon fibre", rho: 1550, t: 0.8, G: 25, tau: 90, fix: 0.2 }, carbonfoam: { name: "Carbon fibre on foam core", rho: 1550, t: 0.3, core: 0.35, G: 25, tau: 90, fix: 0.18 },
    glass: { name: "Fibreglass", rho: 1850, t: 1.2, G: 8, tau: 60, fix: 0.2 }, glassfoam: { name: "Fibreglass on foam core", rho: 1850, t: 0.4, core: 0.4, G: 8, tau: 60, fix: 0.18 },
    ply: { name: "Birch plywood", rho: 680, t: 1.5, G: 1, tau: 5, fix: 0.2 }, balsa: { name: "Balsa sheet", rho: 160, t: 1.5, G: 0.2, tau: 1.2, fix: 0.25 },
    fabric: { name: "Doped fabric", area: 0.35, t: 0.15, soft: true, fix: 0.6 }, film: { name: "Covering film (models)", area: 0.07, t: 0.05, soft: true, fix: 0.5 },
    pla: { name: "3D print, PLA", rho: 1240, t: 0.8, G: 1.2, tau: 15, fix: 0.25 }, epp: { name: "Solid foam, taped", rho: 1000, t: 0.1, solid: 18, G: 0.005, tau: 0.2, fix: 0.1 },
  };
  const FUELS = { avgas: { name: "Avgas", rho: 0.72 }, mogas: { name: "Petrol", rho: 0.745 }, jet: { name: "Jet fuel", rho: 0.8 }, battery: { name: "Battery", rho: 0 } };
  // kw (or kN of thrust), kg dry, rpm of the propeller, sfc kg of fuel for a kWh (jets: for a newton an hour), top = holds its power up to this height (turbocharged)
  const E = (name, kw, kg, rpm, sfc, fuel, q) => Object.assign({ name, kw, kg, rpm, sfc, fuel }, q);
  const ENGINES = {
    e300: E("Electric motor, 300 W", 0.3, 0.07, 9000, 0, "battery", { little: true }), e600: E("Electric motor, 600 W", 0.6, 0.12, 8500, 0, "battery", { little: true }), e1200: E("Electric motor, 1.2 kW", 1.2, 0.22, 7500, 0, "battery", { little: true }), e3000: E("Electric motor, 3 kW", 3, 0.5, 6500, 0, "battery", { little: true }), p26: E("Petrol, 26 cc", 2, 0.95, 7500, 0.6, "mogas", { little: true }),
    r912ul: E("Rotax 912 UL, 80 hp", 59.6, 57.1, 2550, 0.285, "mogas"), r912uls: E("Rotax 912 ULS, 100 hp", 73.5, 58.3, 2390, 0.285, "mogas"), r912is: E("Rotax 912 iS Sport, 100 hp", 73.5, 64.4, 2390, 0.255, "mogas"), r914: E("Rotax 914 UL, 115 hp turbo", 84.5, 71.7, 2390, 0.29, "mogas", { top: 4500 }), r915: E("Rotax 915 iS, 141 hp turbo", 105, 84.6, 2280, 0.295, "mogas", { top: 4500 }), r916: E("Rotax 916 iS, 160 hp turbo", 117, 85.8, 2280, 0.295, "mogas", { top: 4500 }),
    j2200: E("Jabiru 2200, 80 hp", 60, 62.8, 3300, 0.3, "avgas"), j3300: E("Jabiru 3300, 120 hp", 89, 83, 3300, 0.3, "avgas"),
    o200: E("Continental O-200, 100 hp", 75, 77.2, 2750, 0.31, "avgas"), io550: E("Continental IO-550, 300 hp", 224, 195.4, 2700, 0.27, "avgas"),
    o235: E("Lycoming O-235, 115 hp", 86, 111, 2800, 0.3, "avgas"), o320: E("Lycoming O-320, 160 hp", 119, 111, 2700, 0.3, "avgas"), o360: E("Lycoming O-360, 180 hp", 134, 117, 2700, 0.3, "avgas"), io360: E("Lycoming IO-360, 200 hp", 149, 150, 2700, 0.285, "avgas"), io390: E("Lycoming IO-390, 210 hp", 157, 140, 2700, 0.28, "avgas"), io540: E("Lycoming IO-540, 300 hp", 224, 199, 2700, 0.285, "avgas"),
    ae300: E("Austro AE300 diesel, 168 hp", 123.5, 186, 2300, 0.225, "jet", { top: 3000 }), pt6: E("Pratt & Whitney PT6A-135, 750 hp turboprop", 559, 157, 1900, 0.4, "jet"),
    fj1: E("Williams FJ44-1AP jet, 9.3 kN", 9.34, 212, 0, 0.07, "jet", { jet: true }), fj3: E("Williams FJ44-3 jet, 13.3 kN", 13.34, 234, 0, 0.07, "jet", { jet: true }), fj4: E("Williams FJ44-4 jet, 16 kN", 16.01, 303, 0, 0.07, "jet", { jet: true }),
    // 3.568.0: airliners' fans. Thrust: the take-off rating of the type certificate (233.4 kN, EASA.A.172); weight and use at cruise are usual published values
    cf6: E("General Electric CF6-80C2 turbofan, 233 kN", 233.4, 4300, 0, 0.0585, "jet", { jet: true, big: true }), cfm56: E("CFM56-5B turbofan, 120 kN", 120, 2380, 0, 0.0575, "jet", { jet: true, big: true }),
  };
  const KIND = {   // what the ready-made aircraft are made of: wing and tail skin, body skin (mm), rib spacing (m), equipment (kg), engine, slowest stall allowed (m/s)
    trainer: ["film", 0.05, "balsa", 2.5, 0.08, 0.08, "e300", 9], light: ["al2024", 0.5, "al2024", 0.8, 0.4, 125, "o320", 31.4], tb10: ["al2024", 0.6, "al2024", 0.8, 0.4, 145, "o360", 31.4, 2.15], glider: ["glassfoam", 0.8, "glass", 1.4, 0.8, 38, "", 24], canard: ["glassfoam", 0.75, "glassfoam", 0.8, 0.6, 38, "r914", 31.4], fwing: ["epp", 0.12, "epp", 0.2, 0.3, 0.04, "e300", 9],
    jet: ["al2024", 1.8, "al2024", 1.5, 0.45, 690, "fj3", 52], bush: ["fabric", 0.15, "fabric", 0.15, 0.3, 72, "r916", 23], aero: ["carbonfoam", 0.55, "carbon", 1.2, 0.5, 70, "o360", 31.4], a310: ["al2024", 4, "al2024", 2, 0.65, 24000, "cf6", 84] };
  const little = (S) => S.wing.span < 4;
  /** the aircraft's build sheet; made up from its kind or size when it has none yet */
  function buildOf(S) {
    if (S.build) return S.build; const k = KIND[S.kind] || (little(S) ? KIND.trainer : KIND.light), jet = P.isJet(S), e = S.eng.type === "none" ? "" : jet ? (ENGINES[k[6]] && ENGINES[k[6]].jet ? k[6] : "fj3") : ENGINES[k[6]] && !ENGINES[k[6]].jet ? k[6] : little(S) ? "e600" : "o320";
    return { auto: false, skin: k[0], t: k[1], body: k[2], bt: k[3], ribs: k[4], sys: k[5], engine: e, stall: k[7], ...(k[8] ? { sysx: k[8] } : {}) };
  }
  const count = (S) => (S.eng.type === "none" ? 0 : P.isJet(S) || S.eng.type === "wing" ? 2 : 1), engineOf = (S) => { const e = ENGINES[buildOf(S).engine]; return e && S.eng.type !== "none" ? e : null; };
  /** an engine as it sits in the aircraft: with propeller, mount, exhaust, oil (the usual formula of the design books: 2.575 W^0.922 in pounds) */
  const installed = (e) => (e.jet ? e.kg * 1.3 : e.little ? e.kg * 1.6 + 0.08 : 2.575 * Math.pow(e.kg / LB, 0.922) * LB);
  const areal = (id, t) => { const s = SKINS[id] || SKINS.al2024; return ((s.area != null ? s.area : s.rho * t / 1000 * (s.core ? 1 : 1)) * (s.core ? 2 : 1) + (s.core || 0)) * (1 + s.fix); };   // kg for each m² of surface
  const wetWing = (W) => 2.06 * P.area(W);
  function bodyArea(S) { let a = 0, p = null; const n = 40, L = S.body.len; for (let i = 0; i <= n; i++) { const q = P.bodyAt(S, L * i / n), u = Math.PI * (q.w + q.h) * 1.02; if (p != null) a += (u + p) / 2 * L / n; p = u; } return a; }
  function foilArea(id) { const f = F.get(id); let a = 0; for (let i = 0; i < 40; i++) a += (f.up((i + 0.5) / 40) - f.lo((i + 0.5) / 40)) / 40; return a; }
  /** the weight of each part */
  function parts(S, sparKg) {
    const b = buildOf(S), w = S.wing, s = SKINS[b.skin], out = [], put = (k, name, kg) => out.push({ k, name, kg: Math.max(0, kg) }), n = Math.max(2, Math.round(w.span / Math.max(0.02, b.ribs)) + 1), fa = foilArea(w.foil), ta = foilArea(S.tail.foil), small = little(S), m2 = (W) => (W.root * W.root + W.root * W.tip + W.tip * W.tip) / 3;
    const skin = s.solid ? s.solid * fa * m2(w) * w.span + wetWing(w) * s.rho * b.t / 1000 : wetWing(w) * areal(b.skin, b.t), rib = s.solid ? 0 : n * fa * m2(w) * (small ? 0.25 : 1.9) * (b.skin === "carbonfoam" || b.skin === "carbon" ? 0.75 : 1);
    put("wing", "Wing spar", sparKg); put("wing", s.solid ? "Wing foam and skin" : "Wing skin", skin); put("wing", n + " ribs", rib); put("wing", "Hinges, joints, controls", 0.16 * (sparKg + skin + rib));
    const B = SKINS[b.body], ba = bodyArea(S), bs = B.solid ? B.solid * Math.PI * S.body.w * S.body.h / 4 * S.body.len * 0.7 + ba * B.rho * b.bt / 1000 : ba * areal(b.body, b.bt); put("body", "Body skin", bs); put("body", B.soft ? "Welded steel tube frame" : "Frames, floor, windows", B.soft ? ba * (small ? 0.12 : 4.6) : bs * (small ? 0.35 : 0.65)); put("body", "Seats, instruments, controls", b.sys);
    const tail = (W, k) => (s.solid ? s.solid * ta * m2(W) * W.span + 2.05 * P.area(W) * s.rho * b.t / 1000 : 2.05 * P.area(W) * areal(b.skin, b.t * (small ? 1 : s.core ? 0.45 : 0.85)) * (s.soft ? 1 : 1.55) + (s.soft ? P.area(W) * (small ? 0.55 : 3) : 0)) * k; let t = 0; if (S.tail.type !== "none") t += tail(S.tail, 1); if (S.canard.on) t += tail(S.canard, 1.5); const f = S.fin; if (P.finsOf(S).length) t += P.finsOf(S).length * tail({ span: f.h, root: f.root, tip: f.tip }, 1.1); put("tail", S.tail.type === "none" && S.canard.on ? "Canard and fins" : "Tail and fins", t);
    const all = out.reduce((a, p) => a + p.kg, 0), e = engineOf(S), eng = e ? installed(e) * count(S) : 0, load = C.wbOf(S), take = load.gross || C.weights(S).kg; if (S.gear.type !== "none") put("gear", "Wheels and legs", (S.gear.retract ? 0.052 : S.gear.fair ? 0.058 : 0.055) * take * (small ? 1.5 : 1)); if (e) put("eng", (count(S) > 1 ? count(S) + " x " : "") + e.name + ", installed", eng); void all; return out;
  }
  const sum = (L, k) => L.reduce((a, p) => a + (p.k === k ? p.kg : 0), 0);
  /** the spar's own weight from its shape (as strength() adds it up) */
  function sparKg(S) { const m = P.MATS[S.spar.mat], f = F.get(S.wing.foil), tc = Math.max(0.005, f.up(S.spar.at) - f.lo(S.spar.at)), n = 24; let a = 0; for (let i = 0; i < n; i++) a += C.section(S, (i + 0.5) / n, tc).A / n; return a * S.wing.span * m.rho; }
  function apply(S) { if (!S.build || !S.build.auto) return S; const L = parts(S, sparKg(S)), r = (v) => (little(S) ? Math.round(v * 1e4) / 1e4 : Math.round(v * 10) / 10); ["wing", "body", "tail", "gear", "eng"].forEach((k) => { S.mass[k] = r(sum(L, k)); }); return S; }
  /** a ready-made aircraft as it is first shown: built of its own materials, its engine, its tanks where such aircraft have them */
  const TANKS = { light: [0.12, 0.42, 0.1, 0.28], tb10: [0.14, 0.492, 0.07, 0.37], bush: [0.1, 0.4, 0.08, 0.26], jet: [0.06, 0.92, 0.1, 0.33], a310: [[0.1, 0.525, 0.15, 0.53], [0.525, 0.88, 0.15, 0.483]] };
  function fit(S) {
    S.build = Object.assign({}, buildOf(S), { auto: true }); S.wb = P.copy(C.wbOf(S)); const t = TANKS[S.kind], fu = S.wb.items.filter((q) => q.fuel); if (t) (Array.isArray(t[0]) ? t : [t]).forEach((v, k) => { if (fu[k]) fu[k].tank = { in: "wing", from: v[0], to: v[1], c0: v[2], c1: v[3] }; }); settle(S); for (let k = 0; k < 2; k++) { apply(S); const all = C.weights(S).kg, st = little(S) ? 0.05 : all < 2000 ? 10 : 50; S.wb.gross = Math.round(Math.ceil(all * 1.06 / st) * st * 1000) / 1000; } const p = P.PLANES.find((q) => q.id === S.kind); if (p && p.gross) S.wb.gross = p.gross; return S;
  }
  /** a propeller that suits an engine: as big as its power wants, no tip faster than 0.8 of sound */
  const propFor = (e) => { if (!e || e.jet) return null; const d = Math.min((e.little ? 0.33 : 0.6) * Math.pow(e.kw, 0.25), 0.8 * 340 * 60 / (Math.PI * e.rpm)); return Math.round(d * 100) / 100; };
  /** the engines that can sit where this one does */
  const choices = (S) => Object.keys(ENGINES).filter((k) => { const e = ENGINES[k]; return P.isJet(S) ? !!e.jet && !!e.big === S.wing.span > 25 : !e.jet && !!e.little === little(S); });
  /** the spar thinned (or thickened) until it holds the load asked with 1.5 in hand, at the most the aircraft may weigh */
  function size(S, X) {
    const N = P.copy(S), s = N.spar, gross = C.wbOf(S).gross || X.w.kg, load = S.load * Math.max(1, gross / X.w.kg), sf = () => C.strength(N, X, load).sf, solid = s.shape === "solid"; const key = solid ? "w" : "wall", min = little(S) ? (solid ? 0.001 : 0.0003) : solid ? 0.01 : 0.0008; let grown = 0;
    for (;;) { let lo = min, hi = solid ? Math.max(0.6 * S.wing.root * 0.5, min * 4) : s.w * 0.45; s[key] = hi; if (sf() < 1.5) { if (solid || grown > 14) break; s.w *= 1.25; grown++; continue; } for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; s[key] = m; if (sf() >= 1.5) hi = m; else lo = m; } s[key] = hi; break; }
    const st = little(S) ? 1e-4 : 1e-4; s[key] = Math.ceil(s[key] / st - 1e-6) * st; if (!solid) s.w = Math.ceil(s.w / 1e-3 - 1e-6) * 1e-3; return { spar: { w: s.w, wall: s.wall }, sf: sf(), ok: sf() >= 1.49 };
  }
  /** the twisting of the wing, carried round by the skin (a closed tube of the section's shape) */
  function torsion(S, X) {
    const b = buildOf(S), k = SKINS[b.skin], half = S.wing.span / 2, Q = X.c.strips.filter((s) => s.surf === "wing" && s.side === 1).sort((a, c) => c.e - a.e), total = X.c.CL * X.sref, f = Math.abs(total) > 1e-6 * X.sref ? S.load * X.w.N / total : 0, fa = foilArea(S.wing.foil); if (k.soft || k.solid) return { soft: true };
    // the sideways load may be small when the wing lifts little: the section's own pull on the nose counts at the speed it flies (q), the lift part with the load
    let T = 0, tw = 0, worst = 0; const L = Q.map((s) => { const xs = s.xle + S.spar.at * s.c; return { e: s.e, c: s.c, len: s.len, t: (s.mx - s.n * xs) * f }; }); L.forEach((s) => { T += s.t * s.len; s.T = T; }); const t = b.t / 1000 * (k.core ? 2 : 1); L.slice().reverse().forEach((s) => { const A = 0.92 * fa * s.c * s.c, per = 2.06 * s.c, tau = Math.abs(s.T) / (2 * A * t) / 1e6; worst = Math.max(worst, tau); tw += s.T * per / (4 * A * A * t * k.G * 1e9) * s.len; }); void half; return { tau: worst, most: k.tau, sf: worst > 1e-9 ? Math.min(99, k.tau / worst) : 99, deg: tw / RAD, T };
  }
  /* ---------------- tanks */
  const WHERE = { body: "In the body", wing: "In the wings", tips: "On the wing tips" };
  const tankDef = (S) => ({ in: "wing", from: 0.12, to: 0.45, c0: 0.12, c1: Math.max(0.2, S.spar.at - 0.03) });
  function tank(S, i) {
    const t = i.tank, rho = (FUELS[fuelOf(S)] || FUELS.avgas).rho || 0.72; if (!t || t.in === "body") return { litres: i.max / rho, x: i.x, max: i.max, rho, z: 0 };
    const w = S.wing, zw = P.wingZ(S), at = (e) => P.place(w, e, zw, w.brk, w.dih, w.dih2, 0, 0); if (t.in === "tips") { const p = at(1); return { litres: i.max / rho, x: p.x + 0.2 * p.c, max: i.max, rho, z: p.z, y: p.y }; }
    const f = F.get(w.foil), n = 12; let v = 0, mx = 0, mz = 0, my = 0; for (let a = 0; a < n; a++) { const p = at(t.from + (t.to - t.from) * (a + 0.5) / n), ds = (t.to - t.from) * w.span / 2 / n; for (let c = 0; c < 10; c++) { const u = t.c0 + (t.c1 - t.c0) * (c + 0.5) / 10, h = Math.max(0, f.up(u) - f.lo(u) - 0.006) * p.c, d = h * (t.c1 - t.c0) * p.c / 10 * ds; v += d; mx += d * (p.x + (u - 0.25) * p.c); mz += d * p.z; my += d * p.y; } }
    // both wings, 7 % lost to ribs, walls and the air space above the fuel
    const l = 2 * v * 0.93 * 1000; return { litres: l, x: v ? mx / v : i.x, z: v ? mz / v : zw, y: v ? my / v : 0, max: l * rho, rho };
  }
  /** a tip tank: [half width, half length] of a drop of its size */
  const tipPod = (S, i) => { const v = (i.max / ((FUELS[fuelOf(S)] || FUELS.avgas).rho || 0.72)) / 2000, d = Math.cbrt(v * 6 / (4.5 * Math.PI)); return [d / 2, 2.25 * d]; };
  const fuelOf = (S) => { const e = engineOf(S), w = S.wb; if (w && w.kind === "battery") return "battery"; return e ? (e.fuel === "battery" ? "mogas" : e.fuel) : little(S) ? "mogas" : "avgas"; };
  /** the tanks put right after a change of the wing: their place, the most they hold */
  function settle(S) { if (!S.wb) return S; S.wb.items.forEach((i) => { if (!i.fuel || !i.tank || i.tank.in === "body") return; const q = tank(S, i); i.x = Math.round(q.x * 1000) / 1000; if (i.tank.in === "wing") { i.max = little(S) ? Math.round(q.max * 1000) / 1000 : Math.round(q.max * 10) / 10; i.kg = Math.min(i.kg, i.max); } }); return S; }
  function tankWords(S) { const L = [], w = S.wb; if (!w) return L; w.items.forEach((i) => { const t = i.tank; if (!i.fuel || !t || t.in !== "wing") return; if (S.ail.on && t.to > S.ail.from && t.c1 > 1 - S.ail.c || S.flap.on && t.to > S.flap.from && t.from < S.flap.to && t.c1 > 1 - S.flap.c) L.push(i.name + " runs into the " + (S.flap.on && t.from < S.flap.to && t.c1 > 1 - S.flap.c ? "flaps" : "ailerons") + ": end it further forward."); if (S.wing.span <= 25 && t.c0 < S.spar.at - 0.01 && t.c1 > S.spar.at + 0.01) L.push(i.name + " goes through the spar: two tanks, one in front and one behind it, keep the spar whole."); }); return L; }
  /* ---------------- the engine at work */
  const powerAt = (e, h) => { const r = C.air(h).rho / 1.225; return e.top ? (h <= e.top ? 1 : C.air(h).rho / C.air(e.top).rho) : clamp(1.132 * r - 0.132, 0, 1); };
  /** newtons at a speed, at full power (share < 1 = throttled) */
  function thrust(S, V, h, share) {
    const e = engineOf(S); if (!e) return 0; const A = C.air(h), n = count(S), k = (share == null ? 1 : share); if (e.jet) return n * e.kw * 1000 * Math.pow(A.rho / 1.225, 0.8) * clamp(1 - 0.32 * V / A.a * 1.6, 0.4, 1) * k;
    // an ideal disc of the propeller's size, 85 % of it reached. Blades that cannot turn suit one speed (they advance 0.75 of their size each turn): slower than that they hold the engine back
    const own = 0.75 * e.rpm / 60 * S.eng.dia, held = S.eng.prop === "fixed" ? 0.78 + 0.22 * clamp(V / own, 0, 1) : 1, Pw = e.kw * 1000 * powerAt(e, h) * k * 0.8 * held, D = Math.PI * sq(S.eng.dia / 2), f = (T) => T * (V + (-V / 2 + Math.sqrt(sq(V / 2) + T / (2 * A.rho * D)))) - Pw; let lo = 0, hi = Pw * 1.2 + 1; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } const tip = Math.PI * S.eng.dia * e.rpm / 60 / A.a; return n * lo * clamp(0.72 + V / 180, 0.72, 0.98) * (tip > 0.85 ? clamp(1 - (tip - 0.85) * 1.6, 0.4, 1) : 1);
  }
  /** the flaps as they are set for taking off: a third of the way (none = clean). Kept with the curves W, which belong to this shape */
  function takeoff(S, W) {
    if (!S.flap.on || S.flap.max < 6) return { d: 0, clmax: W.clmax, dCD: 0 }; if (W.to && W.to.d === Math.round(S.flap.max / 3)) return W.to;
    const d = Math.round(S.flap.max / 3), Q = C.sweep(C.withCtl(S, { flap: { d }, tail: { d: 0 } })), at = (w) => { const r = w.rows.filter((q) => q.a <= w.astall).sort((a, b) => a.CLt - b.CLt); return F.interp(r.map((q) => q.CLt), r.map((q) => q.CD), 0.9); }; W.to = { d, clmax: Math.max(W.clmax, Q.clmax), dCD: Math.max(0, at(Q) - at(W)) }; return W.to;
  }
  function perf(S, X, W, kg0) {
    const e = engineOf(S), kg = kg0 || X.w.kg, N = kg * G0, sr = X.sref, rows = W.rows.filter((r) => r.a >= -4 && r.a <= W.astall).sort((a, b) => a.CLt - b.CLt), cds = (cl) => F.interp(rows.map((r) => r.CLt), rows.map((r) => r.CD), cl), D = (V, h) => { const q = 0.5 * C.air(h).rho * V * V; return cds(clamp(N / (q * sr), rows[0].CLt, W.clmax)) * q * sr; }, vs = (h) => Math.sqrt(2 * N / (C.air(h).rho * sr * W.clmax)), out = { kg, vs: vs(0) }; if (!e || !rows.length) return out;
    const climb = (h) => { let b = -99, v = 0; for (let k = 1.15; k < 4; k += 0.08) { const V = vs(h) * k, r = (thrust(S, V, h) - D(V, h)) * V / N; if (r > b) { b = r; v = V; } } return { rate: b, v }; }, fast = (h, share) => { let V = vs(h) * 1.05, best = null; for (; V < Math.min(280, 0.72 * C.air(h).a); V *= 1.01) if (thrust(S, V, h, share) >= D(V, h)) best = V; return best; };
    const c0 = climb(0); out.climb = c0.rate; out.vy = c0.v; out.top = fast(0); const hc = little(S) ? 0 : e.jet ? Math.max(3000, S.height) : 2400; out.cruise = fast(hc, e.jet ? 0.8 : Math.min(1, 0.75 / Math.max(0.3, powerAt(e, hc)))); out.cruiseh = hc; let h = 0; if (c0.rate > 0.5) while (h < 15000 && climb(h + 250).rate > 0.5) h += 250; out.ceiling = h;
    // the run: on a hard, dry runway with the flaps a third out, lifting off at 1.1 x the stall, then up to 15 m
    const to = takeoff(S, W), clto = to.clmax, v1 = Math.sqrt(2 * N / (1.225 * sr * clto)), more = to.dCD, vr = 1.1 * v1; out.flapto = to.d; out.vlift = vr; let v = 0, s = 0, t = 0; while (v < vr && t < 120) { const L = 0.5 * 1.225 * v * v * sr * 0.4, dr = 0.5 * 1.225 * v * v * sr * (cds(0.4) + more), a = (thrust(S, v, 0) - dr - 0.04 * Math.max(0, N - L)) / kg; if (a < 0.05) { s = Infinity; break; } v += a * 0.05; s += v * 0.05; t += 0.05; } if (Number.isFinite(s)) s += vr * (little(S) ? 0.3 : 1);   // the pilot raises the nose: about a second
    out.run = s; const v2 = 1.2 * v1, g = (thrust(S, v2, 0) - (cds(clto / 1.44 * W.clmax / clto) + more) * 0.5 * 1.225 * v2 * v2 * sr) / N; out.over15 = Number.isFinite(s) && g > 0.01 ? s + (little(S) ? 5 : 15) / Math.sin(Math.min(1.2, g)) + 0.5 * vr : Infinity;
    if (e.jet) out.burn = out.cruise ? D(out.cruise, hc) * e.sfc : null; else if (e.fuel !== "battery") out.burn = count(S) * e.kw * powerAt(e, hc) * Math.min(1, 0.75 / Math.max(0.3, powerAt(e, hc))) * e.sfc; out.tw = thrust(S, 0, 0) / N; return out;
  }
  /** fuel an hour (kg) at a drag and a speed - for the time in the air on the Loading page; null = no engine picked */
  function burnFor(S, drag, V, h) { const e = engineOf(S); if (!e || e.fuel === "battery") return null; if (e.jet) return drag * e.sfc; const A = C.air(h || 0), D = Math.PI * sq(S.eng.dia / 2), T = drag / count(S), vi = -V / 2 + Math.sqrt(sq(V / 2) + T / (2 * A.rho * D)), kw = count(S) * T * (V + vi) / 0.8 / 1000, part = clamp(kw / (count(S) * e.kw), 0.1, 1); return kw * e.sfc * (part < 0.6 ? 1 + 0.5 * (0.6 - part) : 1); }
  /** the most it may weigh at take-off */
  function limits(S, X, W, B) {
    const L = [], b = buildOf(S), kg = X.w.kg, put = (k, name, v, why) => L.push({ k, name, kg: v, why }); put("spar", "the spar", kg * B.sf / 1.5, "holds " + S.load + " g with 1.5 in hand"); const rho = 1.225; put("stall", "the stall speed", 0.5 * rho * sq(b.stall) * X.sref * W.clmax / G0, "stalls no faster than " + b.stall.toFixed(1) + " m/s"); const e = engineOf(S); if (e) { let lo = 0, hi = kg * 6; const need = little(S) ? 2 : 1.5; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (perf1(S, X, W, m) >= need) lo = m; else hi = m; } put("climb", "the engine", lo, "still climbs " + need + " m/s"); } const least = L.reduce((a, q) => (q.kg < a.kg ? q : a), L[0]); return { list: L, most: least.kg, by: least };
  }
  const perf1 = (S, X, W, kg) => { const N = kg * G0, sr = X.sref, rows = W.rows.filter((r) => r.a >= -4 && r.a <= W.astall).sort((a, b) => a.CLt - b.CLt), xs = rows.map((r) => r.CLt), ys = rows.map((r) => r.CD), vs = Math.sqrt(2 * N / (1.225 * sr * W.clmax)); let b = -99; for (let k = 1.15; k < 3.2; k += 0.17) { const V = vs * k, q = 0.5 * 1.225 * V * V, d = F.interp(xs, ys, clamp(N / (q * sr), xs[0], W.clmax)) * q * sr; b = Math.max(b, (thrust(S, V, 0) - d) * V / N); } return b; };
  const api = { fit, propFor, choices, tipPod, SKINS, ENGINES, FUELS, WHERE, buildOf, engineOf, count, installed, areal, parts, sum, sparKg, apply, size, torsion, tank, tankDef, tankWords, fuelOf, settle, thrust, perf, burnFor, limits, takeoff, little };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroBuild = api;
})(typeof window !== "undefined" ? window : globalThis);
