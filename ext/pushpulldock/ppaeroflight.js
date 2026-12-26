/* bitGen Studio — ext/pushpulldock/ppaeroflight.js (3.547.0): FLYING the aircraft of the ✈ Aerospace workspace (window.PPAeroFlight / require() - pure).
 *
 * Tim (25 Dec, verbatim): "is it possible to create the instrument cluster and custom controls, i would also like a weight and balance simulation. it would be nice to
 * be able to fly it in ms flightsim"; and (26 Dec): "flightsim 2024"
 *
 *   model(S)            what the aircraft does with every angle, control, flap and rate - read off the same lattice as the Tunnel page, once, into tables
 *   start(M, how)       a flight: {pos, vel, q, w, ctl …} on the runway or in the air (how = {air: height, wind, gust})
 *   step(M, F, dt)      a piece of time: six degrees of freedom, propeller or jet, wheels with springs and brakes, fuel burnt, crash when it hits too hard
 *   read(M, F)          what the instruments show (SI units: m/s, m, radians …) - the gauges (ppgauges.js) turn them into knots or km/h
 *   pilot(M, F, goal)   a simple autopilot: {alt, hdg, speed | throttle} -> moves the controls (the H key, and the tests)
 *   speeds(S, M)        stall, flap, cruise and never-exceed speed: the coloured arcs of the airspeed indicator
 *
 * Axes: the aircraft's own as in ppaero.js (x back, y right, z up); the world as the Sketcher's (X = -y, Y = x, Z = z at rest: the nose looks along -Y, that is north).
 * Left out, and said in the panel: the propeller's twist and wash (but for a little on the tail), spins as they really are, air squeezed near the speed of sound. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, P = node ? require("./ppaero.js") : root.PPAero, C = node ? require("./ppaerocalc.js") : root.PPAeroCalc, F = node ? require("./ppfoil.js") : root.PPFoil, B = node ? require("./ppaerobuild.js") : root.PPAeroBuild, U = node ? require("./ppaerocsu.js") : root.PPAeroCsu, LG = node ? require("./ppaeroleg.js") : root.PPAeroLeg;
  const RAD = Math.PI / 180, G0 = 9.80665, clamp = F.clamp, sq = (x) => x * x;
  /* ---------------- turning: q = [w, x, y, z], body -> world */
  const rot = (q, v) => { const [w, x, y, z] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
  const inv = (q) => [q[0], -q[1], -q[2], -q[3]], mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  const norm = (q) => { const l = Math.hypot(...q) || 1; return q.map((v) => v / l); }, axis = (x, y, z, a) => { const s = Math.sin(a / 2); return [Math.cos(a / 2), x * s, y * s, z * s]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // the body at rest in the world: x back = +Y, y right = -X  -> a quarter turn about Z
  const REST = axis(0, 0, 1, Math.PI / 2);

  const AL = [-20, -14, -9, -5, -2, 1, 4, 7, 9, 11, 13, 15, 17, 19, 22, 26];
  /** the tables. About 0.3 s for an ordinary aircraft */
  function model(S0) {
    const S = P.clean(P.copy(S0)); S.wb = P.copy(C.wbOf(S)); S.tail.d = 0; S.ail.stick = 0; S.fin.d = 0; S.gear.up = 0; if (S.gear.type === "none") S.gear.up = 0;
    const A = C.air(0), W = C.weights(S), sr = P.area(S.wing), mac = P.macOf(S.wing), b = S.wing.span, little = b < 4, vref = little ? Math.max(6, S.speed) : Math.max(20, S.speed); S.speed = vref; S.height = 0;
    const at = (T, al, how) => C.point(T, W, A, Object.assign({ alpha: al }, how)).c, T0 = C.withCtl(S, { flap: { d: 0 } }), FL = S.flap.on ? [0, S.flap.max / 2, S.flap.max] : [0];
    const tab = FL.map((d) => { let near = 0.05; const T = C.withCtl(S, { flap: { d } }), rows = AL.map((al) => { const c = at(T, al, { re: C.reFor(S, W, A, near) }); near = Math.max(near, c.CL + 0.2); const wing = c.strips.filter((s) => s.surf === "wing"), area = wing.reduce((a, s) => a + s.c * s.len, 0) || 1; return { a: al, CL: c.CL, CD: c.CD - c.CDg, Cm: c.Cm, lost: wing.filter((s) => s.st > 1.02).reduce((a, s) => a + s.c * s.len, 0) / area, CDi: c.CDi }; }); return { d, rows }; });
    const a0 = 3, base = at(T0, a0), kind = C.pitchControl(S), lim = kind === "canard" ? S.canard.max : kind === "elevon" ? S.ail.max : S.tail.max, el = (d) => { const c = at(C.withCtl(T0, { tail: { d } }), a0); return { Cm: c.Cm - base.Cm, CL: c.CL - base.CL, CD: Math.max(0, c.CD - base.CD) }; };
    const eU = kind ? el(-lim) : { Cm: 0, CL: 0, CD: 0 }, eD = kind ? el(lim) : { Cm: 0, CL: 0, CD: 0 }, ail = S.ail.on ? at(C.withCtl(T0, { ail: { stick: 1 } }), a0) : base, rr = S.fin.n || S.tail.type === "v" ? at(C.withCtl(T0, { fin: { d: S.fin.max } }), a0) : base;
    const be = at(T0, a0, { beta: 5 }), pr = at(T0, a0, { p: 0.06 }), gearCD = (() => { const g = Object.assign({}, S, { gear: Object.assign({}, S.gear, { up: 0 }) }); return at(C.withCtl(g, { flap: { d: 0 } }), a0).CDg; })();
    const t = S.tail, f = S.fin, lt = t.type === "none" ? 0 : P.tailZ(S).x + t.root / 4 - W.x, lc = S.canard.on ? S.canard.x + S.canard.root / 4 - W.x : 0, fins = P.finsOf(S), lf = fins.length ? fins[0].x + f.root / 4 + 0.42 * f.h * Math.tan(f.sweep * RAD) - W.x : lt, af = fins.length * f.h * (f.root + f.tip) / 2 || (t.type === "v" ? P.area(t) * 0.35 : 0), damp = (l, a) => 2 * 3.6 * a * l * l / (sr * mac * mac), cla = (tab[0].rows[7].CL - tab[0].rows[4].CL) / (9 * RAD);
    const M = { S, sr, mac, b, little, tab, lim, kind, xref: W.x, zref: W.z, gearCD, engine: B.engineOf(S), n: B.count(S), vref, cs: U.on(S, B.engineOf(S)), legs: LG.legs(S),
      eU, eD, ail: { Cl: ail.Cl - base.Cl, Cn: ail.Cn - base.Cn, CD: Math.max(0, ail.CD - base.CD) }, rud: { Cn: rr.Cn - base.Cn, Cl: rr.Cl - base.Cl, CY: rr.CY - base.CY, CD: Math.max(0, rr.CD - base.CD) },
      Clb: (be.Cl - base.Cl) / (5 * RAD), Cnb: (be.Cn - base.Cn) / (5 * RAD), CYb: (be.CY - base.CY) / (5 * RAD) - 0.6 * S.body.len * S.body.h / sr * 0.5, Clp: (pr.Cl - base.Cl) / 0.06, Cnp: (pr.Cn - base.Cn) / 0.06 / Math.max(0.1, base.CL),
      Cmq: -(damp(lt, t.type === "none" ? 0 : P.area(t)) + damp(lc, S.canard.on ? P.area(S.canard) : 0) + cla / 8) , Cnr: -(2 * 2.8 * af * lf * lf / (sr * b * b) + 0.02), cla };
    M.speeds = speeds(S, M); { const r = (f) => { const w = M.tab[f ? M.tab.length - 1 : 0].rows, i = w.findIndex((x) => x.a > 3 && x.lost > 0.12); return (i < 0 ? 16 : w[i].a) - 2.5; }, c = r(0), f = r(1); M.warnA = (flap) => c + (f - c) * clamp(flap, 0, 1); } mass(M, S.wb.used); M.kg0 = M.kg; try { M.nmax = C.strength(S, C.analyse(S, { quick: true })).nmax; } catch (e) { M.nmax = 99; } M.pts = points(M); F1zero(M); if (M.engine) M.zero = start(M, {}).pos[2]; return M;
  }
  /** weight, balance and how hard it is to turn, for so much fuel used */
  function mass(M, used) {
    const S = Object.assign({}, M.S, { wb: Object.assign({}, M.S.wb, { used }) }), W = C.weights(S), b = S.body, w = S.wing, m = S.mass; let xx = m.wing * sq(w.span) / 12 * 0.75 + m.body * (sq(b.w) + sq(b.h)) / 12, yy = m.body * b.len * b.len / 12 * 0.6 + m.wing * sq(M.mac) / 12, zz = m.wing * sq(w.span) / 12 * 0.75 + m.body * b.len * b.len / 12 * 0.6;
    W.list.forEach((p) => { const dx = p.x - W.x, dz = p.z - W.z, i = S.wb.items.find((q) => q.name === p.name && q.tank && q.tank.in !== "body"), y = i ? (i.tank.in === "tips" ? w.span / 2 : (i.tank.from + i.tank.to) / 4 * w.span) : 0; xx += p.kg * (dz * dz + y * y); yy += p.kg * (dx * dx + dz * dz); zz += p.kg * (dx * dx + y * y); });
    M.kg = W.kg; M.cg = [W.x, 0, W.z]; M.I = [Math.max(xx, 1e-6), Math.max(yy, 1e-6), Math.max(zz, 1e-6)]; M.fuel = S.wb.items.filter((i) => i.fuel).reduce((a, i) => a + i.kg, 0); M.used = used; return M;
  }
  /** where it can touch the ground: [place from the centre of gravity's datum, what, spring share] */
  function points(M) {
    const S = M.S, g = S.gear, b = S.body, w = S.wing, zg = -b.h / 2 - g.h - g.wheel / 2, L = [], tip = P.place(w, 1, P.wingZ(S), w.brk, w.dih, w.dih2, 0, 0), T = P.tailZ(S);
    if (g.type !== "none") { const y = g.track / 2; if (y > 0.05 * b.w) L.push({ at: [g.main, y, zg], k: "main", wheel: true }, { at: [g.main, -y, zg], k: "main", wheel: true }); else L.push({ at: [g.main, 0, zg], k: "main", wheel: true, one: true }); if (g.type === "tri") L.push({ at: [g.nose, 0, zg], k: "nose", wheel: true, steer: true }); else { const q = P.bodyAt(S, g.nose); L.push({ at: [g.nose, 0, q.mid - q.h - g.wheel * 0.46], k: "tail", wheel: true, steer: true }); } }
    [1, -1].forEach((s) => L.push({ at: [tip.x, s * tip.y, tip.z - 0.06 * tip.c], k: "wing tip" })); const n = P.bodyAt(S, b.len * 0.08), m = P.bodyAt(S, b.len * 0.45), e = P.bodyAt(S, b.len * 0.97); L.push({ at: [b.len * 0.08, 0, n.bot], k: "nose" }, { at: [b.len * 0.45, 0, m.bot], k: "belly" }, { at: [b.len * 0.97, 0, e.bot], k: "tail" }, { at: [b.len * 0.45, 0, m.top + 0.02 * b.h], k: "roof" });
    if (S.fin.n && S.fin.at !== "tips") L.push({ at: [S.fin.x + S.fin.root, 0, P.finTop(S) + S.fin.h], k: "fin" }); void T; return L;
  }
  function speeds(S, M) {
    const W0 = C.weights(S), N = W0.kg * G0, q = (cl) => Math.sqrt(2 * N / (1.225 * M.sr * cl)), arm = C.trimArm(S, W0), held = (r) => (Math.abs(arm) > 0.15 * M.mac ? r.CL + clamp(r.Cm * M.mac / arm, -0.4, 0.4) : r.CL), top = (t) => { let m = 0; t.rows.forEach((r) => { if (r.a > 0 && r.a < 22) m = Math.max(m, held(r)); }); return m; }, vs1 = q(top(M.tab[0])), vs0 = q(top(M.tab[M.tab.length - 1])), n = clamp(S.load || 3.8, 2, 9), va = vs1 * Math.sqrt(n), cd = (V) => { const cl = N / (0.5 * 1.225 * V * V * M.sr); return look(M.tab[0].rows, "CD", alphaFor(M.tab[0].rows, cl)) + M.gearCD * (S.gear.retract ? 0 : 1); }; let vh = vs1 * 1.3; if (M.engine) for (let V = vs1 * 1.2; V < 240; V *= 1.02) if (B.thrust(S, V, 0) >= cd(V) * 0.5 * 1.225 * V * V * M.sr) vh = V; if (!M.engine) vh = va * 1.1; const vno = Math.max(va, vh * 0.92), vne = Math.max(vno * 1.18, va * 1.25); let vy = vs1 * 1.35, best = -9; for (let V = vs1 * 1.1; V < vs1 * 3.2; V *= 1.03) { const r = ((M.engine ? B.thrust(S, V, 0) : 0) - cd(V) * 0.5 * 1.225 * V * V * M.sr) * V; if (r > best || best === -9) { best = r; vy = V; } } let vg = vs1 * 1.3, g = 0; for (let V = vs1 * 1.05; V < vs1 * 3; V *= 1.02) { const e = N / (cd(V) * 0.5 * 1.225 * V * V * M.sr); if (e > g) { g = e; vg = V; } }
    return { vs0, vs1, va, vfe: vs0 * 1.9 < vs1 * 1.35 ? vs1 * 1.35 : vs0 * 1.9, vno, vne, vy, vg, glide: g };
  }
  const look = (rows, k, a) => { let i = 1; while (i < rows.length - 1 && rows[i].a < a) i++; const u = clamp((a - rows[i - 1].a) / (rows[i].a - rows[i - 1].a), 0, 1); return rows[i - 1][k] + (rows[i][k] - rows[i - 1][k]) * u; };
  const alphaFor = (rows, cl) => { for (let i = 1; i < rows.length; i++) if (rows[i].CL >= cl && rows[i - 1].CL < cl) return rows[i - 1].a + (rows[i].a - rows[i - 1].a) * (cl - rows[i - 1].CL) / (rows[i].CL - rows[i - 1].CL); return cl < rows[0].CL ? rows[0].a : 15; };
  /** the coefficients at any angle at all, also flying backwards: the tables, then a flat plate */
  function coef(M, al, flap) {
    const n = M.tab.length, u = n < 2 ? 0 : clamp(flap, 0, 1) * (n - 1), i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, i + 1), k = u - i, g = (key) => { const A = look(M.tab[i].rows, key, al); return A + (look(M.tab[j].rows, key, al) - A) * k; }, lo = AL[0], hi = AL[AL.length - 1], out = { CL: g("CL"), CD: g("CD"), Cm: g("Cm"), lost: g("lost"), CDi: g("CDi") };
    if (al > hi || al < lo) { const w = clamp((al > hi ? al - hi : lo - al) / 18, 0, 1), s = Math.sin(al * RAD), c = Math.cos(al * RAD), CL = 1.05 * 2 * s * c, CD = 0.05 + 1.9 * s * s, Cm = -0.55 * s; out.CL += (CL - out.CL) * w; out.CD += (CD - out.CD) * w; out.Cm += (Cm - out.Cm) * w; out.lost = 1; out.CDi *= 1 - w; } return out;
  }
  const CTL = () => ({ pitch: 0, roll: 0, yaw: 0, trim: 0, throttle: 0, prop: 1, flap: 0, gear: 1, brake: 0 });     // pitch + = pull, roll + = right, yaw + = right; gear 1 = down
  function start(M, how) {
    const h = Object.assign({ air: 0, wind: [0, 0], gust: 0 }, how), S = M.S, F1 = { t: 0, ctl: CTL(), act: { flap: 0, gear: 1, thr: 0, prop: 1, pitch: 0, roll: 0, yaw: 0, ...(M.legs[1] ? { legs: [-1, -1, -1] } : null) }, sq: M.legs.map(() => 0), used: 0, w: [0, 0, 0], q: REST.slice(), wind: h.wind.slice(), gust: h.gust, g: 1, crash: null, ground: true, thrust: 0, rpm: 0, fuel: M.S.wb.used, seed: 7, turb: [0, 0, 0], far: 0 };
    mass(M, M.S.wb.used); F1.ctl.trim = 0;
    if (h.air > 0) { const V = M.engine ? Math.max(M.speeds.vy * 1.15, M.speeds.vs1 * 1.5) : M.speeds.vg * 1.05, need = M.kg * G0 / (0.5 * C.air(h.air).rho * V * V * M.sr), al = (() => { let x = alphaFor(M.tab[0].rows, need); for (let i = 0; i < 4; i++) { const e = trimFor(M, x, 0, V, 0); x = alphaFor(M.tab[0].rows, need - (e >= 0 ? e * M.eU.CL : -e * M.eD.CL)); } return x; })();   // what the elevator lifts or pushes down counts too
      F1.q = norm(mul(REST, axis(0, 1, 0, al * RAD))); F1.pos = [0, 0, h.air]; F1.vel = [0, -V, 0]; F1.ground = false; F1.air = { V, al, be: 0, stall: 0, q: 0, rho: C.air(h.air).rho }; const c = coef(M, al, 0), D = (c.CD + M.gearCD * (S.gear.type === "none" || S.gear.retract ? 0 : 1)) * 0.5 * C.air(h.air).rho * V * V * M.sr; F1.ctl.trim = trimFor(M, al, 0, V, M.engine ? D : 0); const T = M.engine ? B.thrust(S, V, h.air) : 0; F1.ctl.throttle = F1.act.thr = T > 0 ? (M.cs ? U.throttleFor(M.engine, h.air, D / T * U.power(M.engine, h.air, U.full(M.engine, h.air), 1), 1) : clamp(Math.pow(D / T, 0.85), 0, 1)) : 0; if (S.gear.retract) { F1.ctl.gear = 0; F1.act.gear = 0; } }
    else {
      // standing on its wheels: let down from just above and left to settle
      const g = S.gear, pt = M.pts.filter((p) => p.wheel); let pitch = 0; if (g.type === "tail" && pt.length) { const m = pt[0].at, t = pt[pt.length - 1].at; pitch = Math.atan2(t[2] - m[2], t[0] - m[0]); } F1.q = norm(mul(REST, axis(0, 1, 0, pitch))); const low = Math.min(...M.pts.filter((p) => pt.length ? p.wheel : !p.wheel).map((p) => rot(F1.q, sub(p.at, M.cg))[2])); F1.pos = [0, 0, -low + 0.002]; F1.vel = [0, 0, 0]; { const V = M.speeds.vs1 * 1.2; F1.ctl.trim = trimFor(M, alphaFor(M.tab[0].rows, 0.68 * maxCL(M)), 0, V, M.engine ? B.thrust(S, V, 0) : 0); }   // set for the climb: full power blows on the tail
      F1.ctl.brake = 1; for (let i = 0; i < 300; i++) step(M, F1, 1 / 240, true); F1.vel = [0, 0, 0]; F1.w = [0, 0, 0]; F1.t = 0; F1.crash = null; F1.used = 0;
      if (!M.engine) return start(M, Object.assign({}, h, { air: 500 }));
    } return F1;
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], maxCL = (M) => Math.max(...M.tab[0].rows.map((r) => r.CL));
  /** the trim (-1 … 1) that holds an angle with hands off */
  function trimFor(M, al, flap, V, T) { const c = coef(M, al, flap), q = V ? 0.5 * 1.225 * V * V : 0, k = q ? 1 + washOf(M, T || 0) / q : 1, Cm = (c.Cm + c.CL * (M.cg[0] - M.xref) / M.mac - (q && M.S.eng.type === "jets" ? (T || 0) * 0.225 * M.S.body.h / (q * M.sr * M.mac) : 0)) / k; return clamp(Cm > 0 ? Cm / Math.min(-1e-6, M.eD.Cm) : -Cm / Math.max(1e-6, M.eU.Cm), -1, 1); }
  /** the wind of a nose propeller over the tail, as extra pressure */
  const washOf = (M, T) => M.S.eng.type === "nose" && T > 0 ? 0.55 * T / M.n / (Math.PI * sq(M.S.eng.dia / 2)) : 0;
  /** 3.550.0: a constant speed propeller and its governor. Full throttle with the blue lever forward gives what the engine gave before */
  function csu(M, F1, V, still, dry) {
    const S = M.S, E = M.engine, h = Math.max(0, F1.pos[2]), a = F1.act, r = U.turn(S, E, { thr: a.thr, prop: a.prop, V, h, dry }), k = still || F1.n == null ? 1 : 0.16; F1.n = F1.n == null ? r.n : F1.n + (r.n - F1.n) * k; F1.blade = F1.blade == null ? r.blade : F1.blade + (r.blade - F1.blade) * k;
    F1.map = r.map; F1.rpm = F1.n * E.rpm; F1.power = dry ? 0 : U.power(E, h, r.map, F1.n); const all = U.power(E, h, U.full(E, h), 1), sh = clamp(F1.power / all, 0, 1.02); F1.thrust = sh > 0.004 ? B.thrust(S, Math.max(0, V), h, sh) : 0; F1.drag = r.brake * M.n; F1.lug = !dry && r.map > F1.rpm / 100 + (E.top ? 12 : 4) ? (F1.lug || 0) + 0.05 : 0;
  }
  /** one piece of time */
  function step(M, F1, dt, still) {
    if (F1.crash) return F1; const S = M.S, a = F1.act, c = F1.ctl, go = (k, v, rate) => { a[k] += clamp(v - a[k], -rate * dt, rate * dt); };
    go("pitch", clamp(c.pitch + c.trim, -1, 1), 6); go("roll", clamp(c.roll, -1, 1), 6); go("yaw", clamp(c.yaw, -1, 1), 5); go("flap", S.flap.on ? clamp(c.flap, 0, 1) : 0, M.little ? 1.5 : 0.18); go("gear", S.gear.retract ? c.gear : 1, 0.28); a.thr += (clamp(c.throttle, 0, 1) - a.thr) * Math.min(1, dt * (M.engine && M.engine.jet ? 0.45 : 3)); a.prop += (clamp(c.prop == null ? 1 : c.prop, 0, 1) - a.prop) * Math.min(1, dt * 4);
    const A = C.air(Math.max(0, F1.pos[2])), R = inv(F1.q);
    // the air moves too: wind, less of it near the ground, and gusts
    if (F1.gust) for (let k = 0; k < 3; k++) { F1.seed = (F1.seed * 16807) % 2147483647; F1.turb[k] += -F1.turb[k] * 0.7 * dt + (F1.seed / 2147483647 - 0.5) * 4.1 * F1.gust * Math.sqrt(dt) * (k === 2 ? 0.6 : 1); }
    const low = clamp(0.35 + 0.2 * Math.log10(1 + Math.max(0, F1.pos[2])), 0.35, 1), wind = [F1.wind[0] * low + F1.turb[0], F1.wind[1] * low + F1.turb[1], F1.turb[2] * clamp(F1.pos[2] / 20, 0, 1)], va = rot(R, sub(F1.vel, wind)), V = Math.hypot(...va), al = Math.atan2(-va[2], -va[0]) / RAD, be = V > 0.1 ? Math.asin(clamp(va[1] / V, -1, 1)) : 0, q = 0.5 * A.rho * V * V, w = F1.w, vb = Math.max(V, 0.15 * M.speeds.vs1);
    const k = coef(M, al, a.flap), stall = k.lost, ca = Math.cos(al * RAD), sa = Math.sin(al * RAD), hgt = Math.max(0.02, (F1.pos[2] + P.wingZ(S)) / M.b), ge = sq(16 * hgt) / (1 + sq(16 * hgt)); if (F1.pos[2] < M.b) { k.CD -= k.CDi * (1 - ge); k.CL *= 1 + 0.07 * (1 - ge); }
    // the engine, 20 times a second
    F1.tick = (F1.tick || 0) - dt; if (F1.tick <= 0) { F1.tick = 0.05; const E = M.engine, dry = E && E.fuel !== "battery" && M.fuel > 0 && F1.fuel >= 1 || E && M.fuel <= 0 && E.fuel !== "battery"; F1.dry = !!dry; const sh = E && !dry ? Math.pow(a.thr, 1.15) : 0; F1.power = sh; F1.thrust = E && sh > 0.002 ? B.thrust(S, Math.max(0, V * ca), Math.max(0, F1.pos[2]), sh) : 0; if (M.cs) csu(M, F1, V * ca, still, dry); else F1.rpm = !E ? 0 : dry ? (E.jet ? 0 : E.rpm * clamp(V / M.speeds.vno, 0, 0.5)) : E.jet ? 0.26 + 0.74 * a.thr : E.rpm * clamp(0.25 + 0.75 * Math.pow(sh, 0.4) + 0.06 * (V / M.speeds.vno - 0.7) * sh, 0.25, 1.08);
      if (E && !dry && !still) { const kgh = E.fuel === "battery" ? 0 : E.jet ? F1.thrust * E.sfc + 40 * M.n : M.n * E.kw * Math.max(0.06, M.cs ? F1.power : sh) * E.sfc; F1.flow = kgh; if (E.fuel === "battery") { const wh = M.fuel * 160 * 0.8; F1.fuel = Math.min(1, F1.fuel + (wh > 0 ? E.kw * 1000 * sh * 0.05 / 3600 / wh : 0)); } else if (M.fuel > 0) { F1.fuel = Math.min(1, F1.fuel + kgh * 0.05 / 3600 / M.fuel); if (Math.abs(F1.fuel - M.used) > 0.02) mass(M, F1.fuel); } } }
    const wash = washOf(M, F1.thrust), qt = q + wash, fr = clamp(1 - 0.75 * stall, 0.2, 1);
    const pu = a.pitch >= 0 ? a.pitch : 0, pd = a.pitch < 0 ? -a.pitch : 0, ef = clamp(1 - (Math.abs(al) - 16) / 28, 0.12, 1), eCm = (pu * M.eU.Cm + pd * M.eD.Cm) * ef, eCL = pu * M.eU.CL + pd * M.eD.CL, CL = k.CL, CD = k.CD + M.gearCD * (S.gear.type === "none" ? 0 : a.gear) + pu * M.eU.CD + pd * M.eD.CD + Math.abs(a.roll) * M.ail.CD + Math.abs(a.yaw) * M.rud.CD + 0.35 * sq(Math.sin(be));
    // forces: lift across the air's path, drag along it, the side force; then the push of the engine
    const N = M.sr, L = (CL * q + eCL * qt) * N, D = CD * q * N, Y = (M.CYb * Math.sin(be) * q + a.yaw * M.rud.CY * qt) * N, fx = -L * sa + D * ca, fz = L * ca + D * sa, f = [fx - F1.thrust + (F1.drag || 0) * q, Y - D * Math.sin(be), fz];
    const p = -w[0] * M.b / 2 / vb, r = w[2] * M.b / 2 / vb, y = w[1] * M.mac / 2 / vb, Cl = M.Clb * Math.sin(be) + M.Clp * p * fr + 0.24 * CL * r + a.roll * M.ail.Cl * fr + a.yaw * M.rud.Cl, Cm = k.Cm + (CL * (M.cg[0] - M.xref)) / M.mac, Cn = (M.Cnb * Math.sin(be) * (1 + 6 * be * be) + M.Cnp * CL * p) + a.roll * M.ail.Cn * clamp(CL / 0.5, 0.2, 2.5);
    const rho = q * N, rhot = qt * N, m = [rho * M.b * Cl, rho * M.mac * (Cm + M.Cmq * y) + rhot * M.mac * eCm, rho * M.b * Cn + rhot * M.b * (a.yaw * M.rud.Cn + M.Cnr * r)];
    if (S.eng.type === "jets" && F1.thrust) m[1] -= F1.thrust * 0.45 * S.body.h * 0.5;
    /* the ground */
    let on = false; const W = M.kg * G0, pts = M.pts, nW = pts.filter((o) => o.wheel).length || 3, s0 = M.little ? 0.006 : 0.055, ks = W / nW / s0, cs = 1.1 * Math.sqrt(ks * M.kg / nW);
    for (const o of pts) {
      if (o.wheel && a.gear < 0.95) continue; const rb = sub(o.at, M.cg), rw = rot(F1.q, rb), z = F1.pos[2] + rw[2], li = !o.wheel || !M.legs[1] ? -1 : o.k === "nose" ? 0 : o.k === "main" ? (o.at[1] < -1e-6 ? 1 : 2) : -1, leg = li < 0 ? null : M.legs[li] || M.legs[1], deep = leg ? leg.s0 - z : -z; if (deep <= 0) { o.on = false; if (leg) { F1.sq[li] = LG.press(leg, 0, F1.sq[li], dt).s; a.legs[li] = F1.sq[li] / leg.s0 - 1; } continue; }
      const vw = rot(F1.q, cross(w, rb)), vp = [F1.vel[0] + vw[0], F1.vel[1] + vw[1], F1.vel[2] + vw[2]], hard = M.little ? 3.5 : 3.8; if (!still && !o.on && (vp[2] < (o.wheel ? -hard : o.k === "tail" || o.k === "belly" ? -hard * 1.3 : -hard * 0.6) || !o.wheel && (o.k === "nose" || o.k === "roof" || o.k === "fin") && Math.hypot(vp[0], vp[1]) > (M.little ? 5 : 12))) { F1.crash = { why: o.wheel ? "The landing was too hard: " + (-vp[2]).toFixed(1) + " m/s straight down on the wheels." : "The " + o.k + " hit the ground.", v: vp }; F1.vel = [0, 0, 0]; F1.w = [0, 0, 0]; return F1; }
      o.on = true; on = true; let Fn; if (leg) { const r = LG.press(leg, deep, F1.sq[li], dt); Fn = clamp(r.F, 0, W * 6); F1.sq[li] = r.s; a.legs[li] = r.s <= leg.s0 ? r.s / leg.s0 - 1 : (r.s - leg.s0) / (leg.stroke - leg.s0); if (li) F1.used = Math.max(F1.used, r.s / leg.stroke); } else Fn = clamp(-z * ks - vp[2] * cs, 0, W * 6);
      // along the wheel it rolls, across it it grips
      let dir = rot(F1.q, [-1, 0, 0]); if (o.steer) { const st = a.yaw * (V < 0.6 * M.speeds.vs1 ? 24 : 9) * RAD * (o.k === "tail" ? -1 : 1), cs1 = Math.cos(-st), sn = Math.sin(-st); dir = [dir[0] * cs1 - dir[1] * sn, dir[0] * sn + dir[1] * cs1, 0]; } const dl = Math.hypot(dir[0], dir[1]) || 1, d0 = dir[0] / dl, d1 = dir[1] / dl, vl = vp[0] * d0 + vp[1] * d1, vs = -vp[0] * d1 + vp[1] * d0, soft = M.kg / nW * 12, grip = o.wheel ? 0.75 : 0.45, roll = o.wheel ? 0.025 + (o.k === "main" ? 0.4 * c.brake : 0) : 0.45, Fl = -clamp(vl * soft, -roll * Fn, roll * Fn), Fs = -clamp(vs * soft, -grip * Fn, grip * Fn);
      const Fw = [Fl * d0 - Fs * d1, Fl * d1 + Fs * d0, Fn], Fb = rot(R, Fw); f[0] += Fb[0]; f[1] += Fb[1]; f[2] += Fb[2]; const T = cross(rb, Fb); m[0] += T[0]; m[1] += T[1]; m[2] += T[2];
    }
    F1.ground = on; F1.g += (clamp(f[2] / W, -20, 20) - F1.g) * Math.min(1, dt * 12); if (!on && !still && Math.abs(F1.g) > M.nmax * M.kg0 / M.kg) { F1.crash = { why: "The wing broke at " + Math.abs(F1.g).toFixed(1) + " g: the spar holds " + (M.nmax * M.kg0 / M.kg).toFixed(1) + " g.", v: F1.vel.slice(), broke: true }; return F1; } const fw = rot(F1.q, f), I = M.I, Iw = [I[0] * w[0], I[1] * w[1], I[2] * w[2]], gy = cross(w, Iw);
    for (let i = 0; i < 3; i++) { F1.vel[i] += (fw[i] / M.kg - (i === 2 ? G0 : 0)) * dt; w[i] = clamp(w[i] + (m[i] - gy[i]) / I[i] * dt, -14, 14); } for (let i = 0; i < 3; i++) F1.pos[i] += F1.vel[i] * dt;
    const dq = mul(F1.q, [0, w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2]); F1.q = norm([0, 1, 2, 3].map((i) => F1.q[i] + dq[i])); F1.t += dt; F1.air = { V, al, be: be / RAD, stall, q, rho: A.rho };
    if (![...F1.pos, ...F1.vel, ...w].every(Number.isFinite)) F1.crash = { why: "The calculation broke down.", v: [0, 0, 0] }; return F1;
  }
  /** many small pieces for one picture */
  function run(M, F1, sec) { const h = M.little ? 1 / 700 : 1 / 240, n = Math.max(1, Math.min(400, Math.round(sec / h))); for (let i = 0; i < n; i++) step(M, F1, sec / n); return F1; }
  /** nose, bank and heading: radians */
  function attitude(q) { const f = rot(q, [-1, 0, 0]), r = rot(q, [0, 1, 0]), pitch = Math.asin(clamp(f[2], -1, 1)), hdg = (Math.atan2(-f[0], -f[1]) + 2 * Math.PI) % (2 * Math.PI), up = rot(q, [0, 0, 1]); return { pitch, hdg, bank: Math.atan2(-r[2], up[2]) }; }
  function read(M, F1) {
    const slow = !F1.air || F1.air.V < 0.25 * M.speeds.vs1, a = slow ? { V: F1.air ? F1.air.V : 0, al: 0, be: 0, stall: 0, rho: 1.225 } : F1.air, T = attitude(F1.q), S = M.S, w = F1.w, E = M.engine;
    return { ias: a.V * Math.sqrt(a.rho / 1.225), tas: a.V, gs: Math.hypot(F1.vel[0], F1.vel[1]), alt: F1.pos[2] - F1zero(M), vs: F1.vel[2], pitch: T.pitch, bank: T.bank, hdg: T.hdg, turn: -(w[2] * Math.cos(T.bank) - w[1] * Math.sin(T.bank)) , slip: a.be * RAD, aoa: a.al * RAD, aoamax: (M.warnA(F1.act.flap) + 2.5) * RAD, g: F1.g, stall: a.stall, warn: a.al > M.warnA(F1.act.flap) && !F1.ground, rpm: F1.rpm, rpmmax: E ? (E.jet ? 1 : E.rpm) : 0, jet: !!(E && E.jet), engine: !!E, power: F1.power || 0, fuel: M.fuel > 0 ? 1 - F1.fuel : 0, fuelkg: M.fuel * (1 - F1.fuel), flow: F1.flow || 0, battery: !!(E && E.fuel === "battery"), flapset: F1.ctl.flap, gearset: F1.ctl.gear, home: { brg: (Math.atan2(F1.pos[0], F1.pos[1] + 0) + 2 * Math.PI) % (2 * Math.PI), dist: Math.hypot(F1.pos[0], F1.pos[1]) }, flap: F1.act.flap * (S.flap.on ? S.flap.max : 0), flapmax: S.flap.on ? S.flap.max : 0, gear: S.gear.type === "none" ? null : F1.act.gear, retract: S.gear.retract, trim: F1.ctl.trim, throttle: F1.ctl.throttle, prop: F1.ctl.prop, cs: M.cs, map: M.cs ? F1.map : null, mapmax: M.cs ? U.full(E, 0) : 0, blade: M.cs ? F1.blade : null, legs: M.legs[1] ? F1.sq.map((s, i) => (M.legs[i] ? s / M.legs[i].stroke : null)) : null, brake: F1.ctl.brake, t: F1.t, speeds: M.speeds, stick: [F1.act.roll, F1.act.pitch, F1.act.yaw] };
  }
  const F1zero = (M) => { if (M.zero == null) { const w = M.pts.filter((p) => p.wheel); M.zero = -(Math.min(...(w.length ? w : M.pts).map((p) => p.at[2])) - M.cg[2]); } return M.zero; };
  /** hold a height, a heading, a speed; it takes over the nose and the throttle as the hands left them (3.549.0: from nothing, it sank after a take-off) */
  function pilot(M, F1, goal, dt) {
    F1zero(M); const A = attitude(F1.q), c = F1.ctl, s = M.speeds, air = F1.air || { V: 0 }, st = F1.ap || (F1.ap = { i: clamp(A.pitch, -0.25, 0.3), v: c.throttle }), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)); const dead = !M.engine || F1.dry, vsWant = dead ? clamp((air.V - s.vg * 1.05) * 0.45, -5, 4) - s.vg / s.glide : goal.vs != null ? goal.vs : clamp((goal.alt - (F1.pos[2] - M.zero)) * 0.25, -s.vs1 * 0.14, s.vs1 * 0.16), slow = clamp((air.V - s.vs1 * 1.25) / (s.vs1 * 0.2), -1, 1), bank = goal.hdg == null ? 0 : clamp(wrap(goal.hdg - A.hdg) * 1.3, -0.5, 0.5);
    let want = clamp((vsWant - F1.vel[2]) / Math.max(5, air.V) * 1.1, -0.12, 0.12); st.i = clamp(st.i + want * dt * 0.9, -0.25, 0.35); let pitch = clamp(want + st.i, -0.3, 0.35); if (slow < 0.3) pitch = Math.min(pitch, 0.02 + 0.12 * slow); const rate = F1.w[1], soft = clamp(sq(s.vs1 * 1.6 / Math.max(1, air.V)), 0.15, 1.5);
    c.pitch = clamp(((pitch - A.pitch) * 3.2 - rate * 0.9) * soft, -1, 1); c.roll = clamp(((bank - A.bank) * 1.6 + F1.w[0] * 0.5) * soft, -1, 1); c.yaw = clamp((air.be || 0) * RAD * 1.5, -0.5, 0.5); if (goal.throttle != null) c.throttle = goal.throttle; else if (goal.speed) { st.v = clamp(st.v + (goal.speed - air.V) / goal.speed * dt * 0.5, 0, 1); c.throttle = clamp(st.v + (goal.speed - air.V) / goal.speed * 3, 0, 1); } return c;
  }
  const api = { model, mass, start, step, run, read: (M, F1) => { F1zero(M); return read(M, F1); }, pilot, speeds, attitude, coef, trimFor, rot, inv, mul, axis, norm, REST, AL };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroFlight = api;
})(typeof window !== "undefined" ? window : globalThis);
