/* bitGen Studio — ext/pushpulldock/ppheliflight.js (3.592.0): FLYING THE HELICOPTER YOU HAVE DRAWN, in bitGen itself (window.PPHeliFlight / require() - pure).
 *
 * Tim (1 Jan 2027, verbatim): "i wanted this airfield inside bitgen (when we test and verify the aircraft works) not the flightsims. yes please get the aircraft to work
 * inside bitgen."
 *
 *   model(S, o)            what flies: S = PPHeli.sums(M), o = {feet: PPHeli.feet(…), gear: can the wheels fold}
 *   start(M, how)          a flight: on the ground at how.at (metres, the world's), its nose to how.hdg; or in the air, how.air metres up at how.speed
 *   step(M, F, dt)         a piece of time: the rotor's lift by momentum and blade element, its wash, ground effect, sinking in its own wash, turns falling when the engines
 *                          cannot keep up, the tail's push, drag, wheels with springs. F.world = {floor(x, y, z), hit(p, r)} (pprays.js) is what it can stand on or strike
 *   hands(M, F, want, dt)  the flight computer: want = {x right, y back, yaw right, up} -1 … 1. In the hover the stick asks for a speed over the ground and letting go stops
 *                          it; faster than 20 knots it asks for a bank and a speed, letting go keeps both level and steady. steady: false = the stick asks for turning speeds
 *                          and up / down is the collective lever itself
 *   run(M, F, want, sec)   many small pieces for one picture                    read(M, F)   what the screens show
 *   fly(M, F, st, goal)    goes to places by itself (the test flight): -> want
 *   check(M, o)            a test flight without a picture: [{k, name, got, ok, note}]
 *
 * Axes as in ppaeroflight.js: the body's x back, y right, z up from the centre of gravity; the world as ▶ Fly has it: north = -Y, east = -X, z up. SI units.
 * Left out: blades that flap one by one, shaking, stalling blades on one side. A guide, not a proof that a real one would fly. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, A0 = () => (node ? require("./ppaeroflight.js") : root.PPAeroFlight), RAD = Math.PI / 180, G0 = 9.80665, RHO = 1.225, sq = (v) => v * v, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const FLAT = { floor: () => 0, hit: () => null };

  function model(S, o) {
    const q = o || {}, H = S.H, k = (S.bal ? H.base : H.kg) / S.empty, cg = S.cg, D = S.datum || cg, far = (S.loads || []).reduce((a, q) => { const p = sub(q.at, cg), g = q.kg; return [a[0] + g * (p[1] * p[1] + p[2] * p[2]), a[1] + g * (p[0] * p[0] + p[2] * p[2]), a[2] + g * (p[0] * p[0] + p[1] * p[1])]; }, [0, 0, 0]), blade = 8 * S.R * S.chord / 0.35, Ib = blade * S.R * S.R / 3, len = S.body.size[0], B = S.body;
    const M = { S, kg: H.kg, R: S.R, A: Math.PI * S.R * S.R, sol: S.sol, a: 6, om: S.om, Vt: S.Vt, kw: S.kw, n: S.blades, max: S.max, min: -0.5, dir: S.ccw ? 1 : -1, I: [S.I[0] * k + far[0], S.I[1] * k + far[1], S.I[2] * k + far[2]], bal: S.bal || null, most: H.most || 0, Ir: Ib * S.blades, h: S.mast[2] - cg[2], mx: S.mast[0] - cg[0], my: S.mast[1] - cg[1], mz: D[2] - cg[2], vh: S.vi, vne: S.vne, hover: S.hover, gearup: !!q.gear, fuel: H.fuel || 0,
      // how hard the hub holds the disc against the body (blades held at 8 % of the radius)
      Kh: 0.5 * S.blades * blade * S.R / 2 * 0.08 * S.R * S.om * S.om, Po: RHO * Math.PI * S.R * S.R * S.Vt ** 3 * S.sol * 0.0105 / 8,
      cda: H.cd * H.area, side: 0.9 * len * B.size[2] * 0.42, top: 0.9 * len * B.size[1] * 0.4, zmid: B.mid[2] - cg[2], arm: S.tail ? S.tail.arm : 0.55 * len, lift: S.tail ? S.tail.o[2] - cg[2] : 0, fin: { x: (S.fin ? S.fin.x : B.max[0] - 0.1 * len) - cg[0], va: S.fin ? S.fin.va : 0.05 * len * B.size[2], ha: S.fin ? S.fin.ha : 0.4 } };
    M.tmax = S.tail ? 2.6 * S.hover * 1000 / S.om / M.arm : 0; M.len = len;
    M.pts = (q.feet || []).map((p) => ({ at: sub(p.at, cg), k: p.k, wheel: p.k !== "skid", r: p.rad })); if (!M.pts.length) M.pts = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => ({ at: [x * 0.2 * len, y * 0.3 * B.size[1], B.min[2] - cg[2]], k: "skid", wheel: false, r: 0.05 }));
    const y = (v) => [v[0] - cg[0], v[1] - cg[1], v[2] - cg[2]], belly = Math.max(B.min[2], Math.min(...M.pts.map((p) => p.at[2] + cg[2])) + (M.gearup ? 0.45 : 0.1));
    // what of it can strike something: [place, how far round it, its name]
    M.body = [[y([B.min[0] + 0.3, 0, B.mid[2] - 0.1 * B.size[2]]), 0.35, "nose"], [y([B.mid[0], -0.4 * B.size[1], B.mid[2]]), 0.3, "side"], [y([B.mid[0], 0.4 * B.size[1], B.mid[2]]), 0.3, "side"], [y([B.max[0] - 0.4, 0, B.mid[2] + 0.1 * B.size[2]]), 0.45, "tail"], [y([B.min[0] + 0.72 * len, 0, B.mid[2]]), 0.4, "tail boom"]];
    M.belly = [[B.min[0] + 0.15 * len, 0], [B.mid[0], -0.3 * B.size[1]], [B.mid[0], 0.3 * B.size[1]], [B.max[0] - 0.05 * len, 0]].map(([x, z]) => ({ at: y([x, z, x > B.min[0] + 0.7 * len ? B.mid[2] - 0.05 * B.size[2] : belly]), k: x > B.min[0] + 0.7 * len ? "tail" : "belly", wheel: false }));
    M.stand = -Math.min(...M.pts.map((p) => p.at[2])); return M;
  }
  const CTL = () => ({ tx: 0, ty: 0, coll: 0, tail: 0, gear: 1, brake: 1, eng: 1 });
  const quat = (hdg) => { const { mul, axis, REST } = A0(); return mul(axis(0, 0, 1, -hdg), REST); };
  function start(M, how) {
    const h = Object.assign({ at: [0, 0], hdg: 0, air: 0, speed: 0, wind: [0, 0], gust: 0, world: null }, how), w = h.world || FLAT, z = w.floor(h.at[0], h.at[1], 1e4), q = quat(h.hdg);
    const F = { t: 0, q, pos: [h.at[0], h.at[1], z + M.stand + (h.air || 0.01)], vel: [-Math.sin(h.hdg) * h.speed, -Math.cos(h.hdg) * h.speed, 0], w: [0, 0, 0], ctl: CTL(), act: { tx: 0, ty: 0, coll: 0, tail: 0, gear: 1 }, nr: h.air ? 1 : 0, vi: h.air ? M.vh : 0, P: 0, T: 0, kwn: 0, used: 0, wind: h.wind.slice(), gust: h.gust, turb: [0, 0, 0], seed: 7, world: w, ground: !h.air, g: 1, crash: null, on: 0, hits: 0, zone: 0, warn: "" };
    F.st = { vf: h.speed, vr: 0, alt: F.pos[2], hdg: h.hdg, hold: null, land: !h.air, ia: [0, 0], ic: 0 }; if (h.air) { F.ctl.gear = F.act.gear = M.gearup && h.speed > 15 ? 0 : 1; F.act.coll = F.ctl.coll = 0.5; F.ctl.brake = 0; } else if (h.running) { F.nr = 1; }
    for (let i = 0; i < 240 && !h.air; i++) step(M, F, 1 / 240, true); F.t = 0; F.vel = F.vel.map((v) => (h.air ? v : 0)); if (!h.air) F.w = [0, 0, 0]; F.st.alt = F.pos[2]; F.home = F.pos.slice(); return F;
  }
  /** how the disc works at this moment: th = the blades' angle at 3/4 (rad) */
  function rotor(M, F, va, n) {
    const Vt = M.Vt * Math.max(0.05, F.nr), vz = va[0] * n[0] + va[1] * n[1] + va[2] * n[2], vp = Math.hypot(va[0] - vz * n[0], va[1] - vz * n[1], va[2] - vz * n[2]), mu = Math.min(0.5, vp / Vt), k = 0.5 * RHO * M.a * M.sol * M.A * Vt * Vt; return { Vt, vz, vp, mu, k, f: 1 / 3 + mu * mu / 2, la: (vz + F.vi) / Vt };
  }
  function step(M, F, dt, still) {
    if (F.crash) return F; const { rot, inv, mul, norm } = A0(), c = F.ctl, a = F.act, W = F.world || FLAT, go = (k, v, r) => { a[k] += clamp(v - a[k], -r * dt, r * dt); };
    go("coll", clamp(c.coll, 0, 1), 1.6); go("tail", clamp(c.tail, -1, 1), 6); go("gear", M.gearup ? c.gear : 1, 0.3); { const l = 1 - Math.exp(-dt / 0.06); a.tx += (clamp(c.tx, -0.2, 0.2) - a.tx) * l; a.ty += (clamp(c.ty, -0.2, 0.2) - a.ty) * l; }
    // the air: wind, less near the ground, gusts
    if (F.gust) for (let k = 0; k < 3; k++) { F.seed = (F.seed * 16807) % 2147483647; F.turb[k] += -F.turb[k] * 0.7 * dt + (F.seed / 2147483647 - 0.5) * 4.1 * F.gust * Math.sqrt(dt) * (k === 2 ? 0.6 : 1); }
    if (F.zt == null || (F.zt -= dt) <= 0) { F.zt = 1 / 60; F.zf = W.floor(F.pos[0], F.pos[1], F.pos[2] + 0.5); } const agl = F.pos[2] - F.zf, low = clamp(0.35 + 0.2 * Math.log10(1 + Math.max(0, agl)), 0.35, 1), R = inv(F.q), va = rot(R, [F.vel[0] - F.wind[0] * low - F.turb[0], F.vel[1] - F.wind[1] * low - F.turb[1], F.vel[2] - F.turb[2] * clamp(agl / 20, 0, 1)]), V = Math.hypot(...va), w = F.w, wt = M.kg * G0;
    // the main rotor. a.tx = the disc leant back, a.ty = leant right; it also leans back by itself when the air comes from ahead, and lags behind a turning body
    const L = 9 / M.om, ax = clamp(a.tx - va[0] / M.Vt * 0.16 - w[1] * L, -0.3, 0.3), ay = clamp(a.ty - va[1] / M.Vt * 0.16 + w[0] * L, -0.3, 0.3), n = norm([Math.sin(ax), Math.sin(ay), Math.cos(ax) * Math.cos(ay), 0]).slice(0, 3), Q = rotor(M, F, va, n), th = (M.min + (M.max - M.min) * a.coll) * RAD; let CTs = 0.5 * M.a * (th * Q.f - Q.la / 2); CTs = clamp(CTs, -0.03, 0.165 * (1 - 0.35 * Q.mu)); const T = CTs * M.sol * RHO * M.A * Q.Vt * Q.Vt;
    // its wash: slower to change than the blades' angle; the ground holds it up; sinking into it makes it worse
    const zr = Math.max(0.35 * M.R, agl + M.h), ge = 1 - sq(M.R / (4 * zr)) * clamp(1.3 - Q.vp / (2.2 * M.vh), 0, 1), sink = -Q.vz / M.vh, ring = Q.vp < 1.1 * M.vh ? clamp(1 - Math.abs(sink - 0.95) / 0.5, 0, 1) * (1 - Q.vp / (1.1 * M.vh)) : 0; F.zone += (ring - F.zone) * Math.min(1, dt * 1.5); const den = 2 * RHO * M.A * Math.max(0.45 * M.vh, Math.hypot(Q.vp, Q.vz + F.vi)), vt = Math.max(0, T) / den * ge * (1 + 0.9 * F.zone); F.vi += (vt - F.vi) * Math.min(1, dt * 9);
    // what it costs, and whether the engines can give it: they are told by the governor and take a moment
    const P0 = M.Po * F.nr ** 3 * (1 + 4.65 * Q.mu * Q.mu), Pr = (T * (1.15 * F.vi + Q.vz) + P0) / 0.93, on = c.eng > 0.5 && !(M.fuel > 0 && F.used >= M.fuel), top = M.kw * 1000 * (1 + 0), cold = F.nr < 0.9 && F.ground ? 0.16 : 1; F.Preq = Pr; const wantP = on ? clamp(Pr + (1 - F.nr) * 9 * M.hover * 1000 + (F.gi || 0), 0, top * cold) : 0; F.P += (wantP - F.P) * Math.min(1, dt / (on ? 0.35 : 0.25)); if (on && F.nr > 0.9) F.gi = clamp((F.gi || 0) + (1 - F.nr) * dt * 4 * M.hover * 1000, -0.2 * M.hover * 1000, 0.4 * M.hover * 1000); else F.gi = 0;
    const omega = Math.max(0.03, F.nr) * M.om; F.nr = clamp(F.nr + (F.P - Pr) / omega / M.Ir / M.om * dt, 0, 1.25); if (on && F.nr < 0.05) F.nr += dt * 0.05; if (!on && F.ground && F.nr > 0) F.nr = Math.max(0, F.nr - dt * 0.012 * (1 + 3 * (1 - F.nr))); if (on && !still) F.used += Math.max(0.12 * M.kw, F.P / 1000) * 0.36 / 3600 * dt; F.T = T; F.kwn = F.P / 1000;
    const f = [n[0] * T, n[1] * T, n[2] * T], m = [-M.Kh * F.nr * F.nr * ay, M.Kh * F.nr * F.nr * ax, 0], tq = cross([M.mx, M.my, M.h], f); for (let i = 0; i < 3; i++) m[i] += tq[i];
    // the engines turn the rotor one way and the body the other; the tail pushes against it
    m[2] -= M.dir * F.P / omega * clamp(F.nr * 3, 0, 1); const Tt = a.tail * M.tmax * F.nr * F.nr; F.Tt = Tt; f[1] += Tt; { const q = cross([M.arm, 0, M.lift], [0, Tt, 0]); for (let i = 0; i < 3; i++) m[i] += q[i]; }
    // the body in the air, its fins
    const k = -0.5 * RHO * V, D = [k * M.cda * va[0], k * M.side * va[1], k * M.top * va[2]]; f[0] += D[0]; f[1] += D[1]; f[2] += D[2]; const vy = va[1] + w[2] * M.fin.x, vz2 = va[2] - w[1] * M.fin.x, Fy = k * M.fin.va * 2.6 * vy, Fz = k * M.fin.ha * 2.6 * vz2; f[1] += Fy; f[2] += Fz; m[2] += M.fin.x * Fy - w[2] * M.I[2] * 0.25; m[1] -= M.fin.x * Fz; m[0] -= w[0] * M.I[0] * 0.3;
    /* what it stands on */
    let on2 = 0; const P = a.gear > 0.95 ? M.pts : M.belly, S0 = 0.09, ks = wt / M.pts.length / S0, cs = 0.9 * Math.sqrt(ks * M.kg / M.pts.length); for (const o of a.gear > 0.95 ? M.pts.concat(M.belly) : P) {
      const rw = rot(F.q, o.at), x = F.pos[0] + rw[0], y = F.pos[1] + rw[1], z = F.pos[2] + rw[2]; if (z - F.zf > 3 && agl > 6) { o.on = false; continue; } const fl = W.floor === FLAT.floor ? 0 : W.floor(x, y, z + 0.6), deep = fl - z; if (!(deep > 0)) { o.on = false; continue; }
      const vw = rot(F.q, cross(w, o.at)), vp = [F.vel[0] + vw[0], F.vel[1] + vw[1], F.vel[2] + vw[2]], hard = o.wheel || o.k === "skid" ? 4.4 : 2.2; if (!still && !o.on && -vp[2] > hard) { F.crash = { why: o.wheel ? "Too hard on the wheels: " + (-vp[2]).toFixed(1) + " m/s straight down." : "The " + o.k + " hit the ground at " + (-vp[2]).toFixed(1) + " m/s.", v: vp }; stop(F); return F; } if (!o.on && !still) F.touch = Math.max(F.touch || 0, -vp[2]); o.on = true; on2++;
      const Fn = clamp(deep * ks - vp[2] * cs, 0, wt * 5), dir = rot(F.q, [-1, 0, 0]), l = Math.hypot(dir[0], dir[1]) || 1, d0 = dir[0] / l, d1 = dir[1] / l, vl = vp[0] * d0 + vp[1] * d1, vs = -vp[0] * d1 + vp[1] * d0, soft = M.kg / M.pts.length * 14, roll = o.wheel ? 0.03 + 0.6 * c.brake : 0.6, Fl = -clamp(vl * soft, -roll * Fn, roll * Fn), Fs = -clamp(vs * soft, -0.7 * Fn, 0.7 * Fn) * (o.k === "nose" ? 0.35 : 1), Fb = rot(R, [Fl * d0 - Fs * d1, Fl * d1 + Fs * d0, Fn]), q = cross(o.at, Fb); for (let i = 0; i < 3; i++) { f[i] += Fb[i]; m[i] += q[i]; }
    }
    F.ground = on2 > 0; F.g += (clamp(f[2] / wt, -9, 9) - F.g) * Math.min(1, dt * 12); const fw = rot(F.q, f), I = M.I, gy = cross(w, [I[0] * w[0], I[1] * w[1], I[2] * w[2]]); for (let i = 0; i < 3; i++) { F.vel[i] += (fw[i] / M.kg - (i === 2 ? G0 : 0)) * dt; w[i] = clamp(w[i] + (m[i] - gy[i]) / I[i] * dt, -4, 4); } for (let i = 0; i < 3; i++) F.pos[i] += F.vel[i] * dt;
    const dq = mul(F.q, [0, w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2]); F.q = norm([0, 1, 2, 3].map((i) => F.q[i] + dq[i])); F.t += dt; F.air = { V, vx: -va[0], vy: va[1], vp: Q.vp, mu: Q.mu }; F.agl = agl - M.stand; if (![...F.pos, ...F.vel, ...w, F.nr].every(Number.isFinite)) { F.crash = { why: "The calculation broke down.", v: [0, 0, 0] }; stop(F); } return F;
  }
  const stop = (F) => { F.vel = [0, 0, 0]; F.w = [0, 0, 0]; };
  /** the body and the blades' tips against walls, trees, masts. Once for each picture is enough */
  function strike(M, F) {
    if (F.crash || !F.world || F.world === FLAT) return F; const { rot } = A0(), at = (p) => { const r = rot(F.q, p); return [F.pos[0] + r[0], F.pos[1] + r[1], F.pos[2] + r[2]]; }, W = F.world, bad = (what, name) => { F.crash = { why: "The " + what + " hit " + name + ".", v: F.vel.slice(), hit: name }; stop(F); }; if (Math.hypot(...F.vel) < 0.05 && F.ground && F.nr < 0.05) return F;
    if (F.nr > 0.1) for (let i = 0; i < 16; i++) { const b = i * Math.PI / 8, h = W.hit(at([M.mx + Math.cos(b) * M.R, M.my + Math.sin(b) * M.R, M.h]), 0.15); if (h) { bad("rotor", h); return F; } } for (const [p, r, k] of M.body) { const h = W.hit(at(p), r); if (h) { bad(k, h); return F; } } return F;
  }

  /* ================================ the flight computer ================================ */
  /** the angle of the blades that gives a lift, at this moment -> 0 … 1 */
  function collFor(M, F, T) { const { rot, inv } = A0(), va = rot(inv(F.q), F.vel), Q = rotor(M, F, va, [0, 0, 1]), th = (T / Math.max(1, Q.k) + Q.la / 2) / Q.f / RAD; return clamp((th - M.min) / (M.max - M.min), 0, 1); }
  /** how much faster the engines could still make it, m/s² */
  const can0 = (M, F, vf) => (0.8 * M.kw * 1000 - (1.15 * M.kg * G0 * F.vi + M.Po * (1 + 4.65 * sq(F.air ? F.air.mu : 0))) - 0.5 * RHO * M.cda * vf ** 3) / (M.kg * Math.max(9, vf));
  function hands(M, F, want, dt) {
    if (F.crash) return F.ctl; const { attitude } = A0(), c = F.ctl, s = F.st, A = attitude(F.q), w = F.w, sh = Math.sin(A.hdg), ch = Math.cos(A.hdg), vf = -F.vel[0] * sh - F.vel[1] * ch, vr = -F.vel[0] * ch + F.vel[1] * sh, V = Math.hypot(vf, vr), x = clamp(want.x || 0, -1, 1), y = clamp(want.y || 0, -1, 1), yaw = clamp(want.yaw || 0, -1, 1), up = clamp(want.up || 0, -1, 1), rate = -w[2], h = F.agl == null ? 0 : F.agl, steady = want.steady !== false;
    let pT, bT, rT; const fast = clamp((V - 9) / 9, 0, 1), alive = F.nr > 0.85;
    if (!steady) { // the stick asks for turning speeds, up / down moves the lever
      s.p = s.p == null ? A.pitch : clamp(s.p + y * 0.7 * dt, -0.7, 0.7); s.b = s.b == null ? A.bank : clamp(s.b + x * 1.1 * dt, -1, 1); if (F.ground) { s.p = A.pitch; s.b = A.bank; } pT = s.p; bT = s.b; s.hdg = null; rT = yaw * 1.1 + fast * G0 * Math.tan(clamp(A.bank, -1, 1)) / Math.max(12, V); c.coll = clamp(c.coll + up * dt * 0.35, 0, 1); s.alt = F.pos[2]; s.vf = vf; s.hold = null; s.land = false;
    } else {
      s.p = s.b = null; if (s.hdg == null) s.hdg = A.hdg; const idle = !x && !y;
      // on the ground: the lever down, or slowly up until it is light
      if (F.ground && (up <= 0 || F.nr < 0.8)) { s.on = (s.on || 0) + dt; if (s.on > 0.35 || F.nr < 0.8) s.land = true; } else if (!F.ground) s.on = 0; if (s.land && up > 0 && F.nr > 0.96) { s.land = false; s.alt = F.pos[2]; s.hdg = A.hdg; s.vf = 0; s.hold = F.pos.slice(); }
      if (s.land) { c.coll = Math.max(0, c.coll - dt * 0.7); s.ia = [0, 0]; s.vf = s.vr = 0; s.hdg = A.hdg; c.tx = c.ty = 0; pT = bT = null; rT = 0; s.alt = F.pos[2]; if (Math.abs(vf) > 1 || yaw) rT = yaw * 0.4; }
      else {
        // speed over the ground, ahead
        if (y) { s.vf = clamp(s.vf - y * (4.2 + 1.2 * fast) * dt, -11, M.vne * 0.92); s.vf = vf + clamp(s.vf - vf, -7, 7); if (can0(M, F, vf) < 0.15 && y < 0) s.vf = Math.min(s.vf, vf + 1); s.free = 0; } else { s.free = (s.free || 0) + dt; if (Math.abs(s.vf) < 7) s.vf -= clamp(s.vf, -2.6 * dt, 2.6 * dt); }
        s.vr += clamp(x * 8 * (1 - fast) - s.vr, -5 * dt, 5 * dt); if (idle && Math.abs(s.vf) < 0.05 && Math.abs(s.vr) < 0.05 && V < 0.7) { if (!s.hold) s.hold = F.pos.slice(); } else if (!idle || (V > 3 && !(s.auto > 0))) s.hold = null; s.auto = Math.max(0, (s.auto || 0) - dt);
        let ef = s.vf - vf, er = s.vr - vr; if (s.hold) { const dx = s.hold[0] - F.pos[0], dy = s.hold[1] - F.pos[1]; const m0 = s.auto > 0 ? 6 : 2, g0 = s.auto > 0 ? 0.4 : 0.55; ef += clamp((-dx * sh - dy * ch) * g0, -m0, m0); er += clamp((-dx * ch + dy * sh) * g0, -m0, m0); if (Math.hypot(dx, dy) > 12 && !(s.auto > 0)) s.hold = null; }
        s.ia[0] = Math.abs(ef) < 2.5 ? clamp(s.ia[0] + ef * 0.35 * dt, -1.5, 1.5) : s.ia[0] * (1 - Math.min(1, dt)); s.ia[1] = clamp(s.ia[1] + er * 0.35 * dt * (1 - fast), -2, 2); if (fast > 0.5) s.ia[1] *= 1 - Math.min(1, dt); const drag = 0.5 * RHO * M.cda * vf * Math.abs(vf) / M.kg, can = clamp(can0(M, F, vf), -0.4, 4.5), slow = F.nr < 0.985 && c.eng > 0.5 && vf > 9 ? (0.985 - F.nr) * 60 : 0, af = Math.min(clamp(ef * 0.95, -4.5, 4.5 - 2.3 * fast) + s.ia[0], can - slow) + drag, ar = clamp(er * 1.0, -4, 4) + s.ia[1] - (F.Tt || 0) / M.kg;   // the tail's push is known: leant against at once
        pT = clamp(-Math.atan(af / G0), -0.5, 0.42); bT = (1 - fast) * clamp(Math.atan(ar / G0), -0.4, 0.4) + fast * x * 0.62;
        // the nose: the pedals turn it slowly; in fast flight it goes where the machine goes
        const tr = fast * G0 * Math.tan(clamp(A.bank, -1, 1)) / Math.max(12, V); if (yaw || Math.abs(x) * fast > 0.02 || Math.abs(A.bank) * fast > 0.06) { rT = yaw * (1.0 - 0.75 * fast) + tr + fast * clamp(vr / Math.max(12, V), -0.3, 0.3) * 1.4; s.hdg = A.hdg + rate * 0.25; } else rT = clamp(wrap(s.hdg - A.hdg) * 1.8, -0.7, 0.7) + fast * clamp(vr / Math.max(12, V), -0.3, 0.3); if (fast > 0.5 && !x) bT -= clamp(vr * 0.02, -0.15, 0.15);
        // up and down, softly near the ground
        let vs = up > 0 ? up * 7 : up * 5.5; if (up) s.alt = F.pos[2] + F.vel[2] * 0.6; else { const c0 = s.va > 0 ? 6 : 3; vs = clamp((s.alt - F.pos[2]) * 0.8, -c0, c0); } s.va = Math.max(0, (s.va || 0) - dt); const least = -(0.55 + 0.42 * Math.max(0, h)); if (vs < least && V < 14) vs = least; if (F.zone > 0.35 && vs < -1) vs = Math.max(vs, -2); s.vs = s.vs == null || F.ground ? 0 : s.vs + clamp(vs - s.vs, -5 * dt, (F.agl < 1.5 ? 2 : 4.5) * dt); if (vs > s.vs || vs < least + 0.01 || up || Math.abs(vs - s.vs) > 0.3) vs = s.vs; else s.vs = vs;
        let coll; const lean = Math.max(0.5, Math.cos(A.pitch) * Math.cos(A.bank)); if (c.eng > 0.5) { s.ic = clamp(s.ic + (vs - F.vel[2]) * dt * 0.05, -0.12, 0.12); coll = collFor(M, F, M.kg * (G0 + clamp((vs - F.vel[2]) * 1.6, -3.5, 4)) / lean) + s.ic; if (F.nr < 0.97) coll -= (0.97 - F.nr) * 4; }
        else { // without engines: the air from below keeps the rotor turning; near the ground its swing carries the machine once
          const v = Math.max(0, -F.vel[2]), fl = h < v * v / 12 + 1.4, dn = (F.nr - (s.nr1 == null ? F.nr : s.nr1)) / dt; s.nr1 = F.nr; if (h < 30 && !F.ground) { s.flare = true; pT = h > 9 && V > 11 ? 0.34 : h > 6 ? 0.2 : h > 3 ? 0.08 : 0.02; s.vf = vf; } coll = fl ? collFor(M, F, M.kg * (G0 + clamp((-0.5 - 0.42 * h - F.vel[2]) * 2.4, -3, 8)) / lean) : clamp(c.coll + ((F.nr - 1.0) * 1.1 + clamp(dn, -0.4, 0.4) * (s.flare ? 0.3 : 0.9)) * dt * (s.flare && F.nr > 1 ? 14 : 3), 0, 0.75); if (!fl && s.flare) coll = Math.min(coll, Math.max(0, collFor(M, F, M.kg * (G0 + clamp((-2.4 - 0.13 * h - F.vel[2]) * 1.6, -7, 7)) / lean))); s.alt = F.pos[2]; }
        c.coll += clamp(clamp(coll, 0, 1) - c.coll, -1.6 * dt, 1.6 * dt);
      }
    }
    // the inner part: how the machine stands -> how the disc leans
    if (pT != null) { const power = Math.max(1, M.Kh * F.nr * F.nr + Math.max(0, F.T) * M.h), sp = F.ground ? 0.35 : 1, qT = clamp((pT - A.pitch) * 2.6, -0.8, 0.8), bR = clamp((bT - A.bank) * 3.2, -1.3, 1.3), lag = 9 / M.om, trim = -F.T * n1(M) / power, turn = Math.abs(rate) > 0.02 ? rate * Math.sin(A.bank) : 0; s.ip = clamp((s.ip || 0) + (qT + turn - w[1]) * dt * 0.02 * sp, -0.05, 0.05); s.ir = clamp((s.ir || 0) + (bR + w[0]) * dt * 0.02 * sp, -0.05, 0.05); if (F.ground) { s.ip *= 0.98; s.ir *= 0.98; }
      c.tx = clamp(trim + s.ip + M.I[1] * 5 * (qT + turn - w[1]) / power + w[1] * lag + (F.air ? -F.air.vx / M.Vt * 0.16 : 0), -0.19, 0.19) * sp; c.ty = clamp(F.T * M.my / power + s.ir + M.I[0] * 6 * (bR + w[0]) / power - w[0] * lag + (F.air ? F.air.vy / M.Vt * 0.16 : 0), -0.19, 0.19) * sp; }
    // the tail: against the rotor's pull, and the turning that is asked for
    if (M.tmax) { const omega = Math.max(0.2, F.nr) * M.om, ff = M.dir * F.P / omega / M.arm / M.tmax / Math.max(0.1, F.nr * F.nr), e = (rT || 0) - rate; s.iy = clamp((s.iy || 0) - e * dt * 0.35 * (F.ground ? 0.2 : 1), -0.3, 0.3); if (s.land) s.iy *= 0.98; c.tail = clamp(ff * (s.land ? 0.8 : 1) + s.iy - e * M.I[2] * 3.2 / M.arm / M.tmax / Math.max(0.1, F.nr * F.nr), -1, 1);
      // 3.604.0: the tail fan by hand: the pedals move it and it stays where they leave it
      if (want.feet) { s.ped = clamp((s.ped == null ? -(F.act ? F.act.tail : c.tail) : s.ped) + yaw * dt * 0.5, -1, 1); c.tail = -s.ped; s.iy = 0; s.hdg = A.hdg; } else s.ped = null; } return c;
  }
  const n1 = (M) => M.mx;
  function run(M, F, want, sec) { const n = Math.max(1, Math.min(60, Math.round(sec * 240))), d = sec / n; for (let i = 0; i < n && !F.crash; i++) { if (i % 2 === 0) hands(M, F, want, i + 1 < n ? 2 * d : d); step(M, F, d); } strike(M, F); return F; }
  function read(M, F) { const T = A0().attitude(F.q), kt = 1.943844, vf = -F.vel[0] * Math.sin(T.hdg) - F.vel[1] * Math.cos(T.hdg), vr = -F.vel[0] * Math.cos(T.hdg) + F.vel[1] * Math.sin(T.hdg), V = F.air ? F.air.V : 0; return { ias: V * kt, gs: Math.hypot(F.vel[0], F.vel[1]) * kt, vf, vr, alt: F.pos[2] - M.stand, agl: F.agl || 0, vs: F.vel[2], pitch: T.pitch, bank: T.bank, hdg: T.hdg, turn: -F.w[2], nr: F.nr * 100, kw: F.kwn, torque: F.kwn / M.kw * 100, coll: F.act.coll, pedal: F.act.tail, tx: F.act.tx, ty: F.act.ty, g: F.g, gear: F.act.gear, fuel: M.fuel ? 1 - F.used / M.fuel : 0, fuelkg: Math.max(0, M.fuel - F.used), ground: F.ground, zone: F.zone, warn: F.crash ? "" : F.nr < 0.92 && !F.ground ? "ROTOR SLOW" : F.zone > 0.45 ? "SINKING IN ITS OWN WASH: fly ahead" : V > M.vne ? "TOO FAST" : F.act.gear < 0.95 && (F.agl || 0) < 14 && F.vel[2] < -0.4 && V < 26 ? "WHEELS UP" : "" }; }

  /* ================================ by itself ================================ */
  /** to a place: goal = {to: [x, y], alt (over the ground there), speed, hdg, land} -> want for hands(); true in st.there when it has come there */
  function fly(M, F, st, goal) {
    const T = A0().attitude(F.q), dx = goal.to[0] - F.pos[0], dy = goal.to[1] - F.pos[1], d = Math.hypot(dx, dy), brg = Math.atan2(-dx, -dy), sh = Math.sin(T.hdg), ch = Math.cos(T.hdg), vf = -F.vel[0] * sh - F.vel[1] * ch, V = Math.hypot(F.vel[0], F.vel[1]), far = d > 60 || goal.pass, w = { x: 0, y: 0, yaw: 0, up: 0, steady: true }, s = F.st, floor = F.world ? F.world.floor(goal.to[0], goal.to[1], 1e4) : 0, alt = goal.alt == null ? 30 : goal.alt, now = F.pos[2] - M.stand - (d < 40 ? floor : F.zf || 0); st.there = false;
    const e = alt - now; if (!(goal.land && d < 3 && V < 1.2)) { if (s.land || F.ground) w.up = 0.7; else { s.alt = F.pos[2] + e; s.va = 0.2; } } if (st.lift == null) st.lift = F.pos[2]; const high = now > 2.5 || F.pos[2] - st.lift > 2.5; if (!high && !goal.land) return w;
    if (far) { // on course, then as fast as it may
      const a = wrap(brg - T.hdg), top = Math.min(goal.speed || 40, goal.pass ? 1e3 : Math.sqrt(2 * 1.7 * Math.max(0, d - 25)) + 3); if (V > 12) w.x = clamp(a * 1.6, -0.9, 0.9); else w.yaw = clamp(a * 1.5, -0.9, 0.9); if (Math.abs(a) < 0.5 || V > 12) w.y = clamp((vf - top) * 0.35, -1, 1); if (goal.pass && d < goal.pass) st.there = true; return w; }
    // near: the place itself is what it holds
    if (Math.abs(vf) > 7) w.y = clamp(vf * 0.12, 0.3, 1); else { s.vf = 0; s.hold = [goal.to[0], goal.to[1], 0]; s.auto = 0.2; } if (goal.hdg != null) w.yaw = clamp(wrap(goal.hdg - T.hdg) * 1.2, -0.8, 0.8); if (Math.abs(w.yaw) < 0.03) w.yaw = 0;
    if (goal.land) { if (d < 3 && V < 1.2) w.up = -0.55; st.there = F.ground && F.st.land; } else st.there = d < 2 && V < 0.8 && Math.abs(e) < 1.2; return w;
  }
  /** a round from a place and back to it, as a list of goals; follow() flies it -> want, show.say = words for the person, show.done = it stands again */
  function tour(p, h) { const f = [-Math.sin(h), -Math.cos(h)], r = [-Math.cos(h), Math.sin(h)], at = (a, b) => [p[0] + f[0] * a - r[0] * b, p[1] + f[1] * a - r[1] * b]; return { home: p, i: 0, t: 0, st: {}, L: [{ t: 2, say: "It flies by itself: watch" }, { to: p, alt: 8, stay: 3, say: "Hovers with its hands off" }, { turn: 6.3, say: "Turns on the spot" }, { to: p, alt: 25, hdg: h, stay: 0.5, say: "Up, clear of everything" }, { to: at(700, 250), alt: 60, speed: 38, pass: 160, gear: 0, say: "Away, the wheels go up" }, { to: at(900, 700), alt: 75, speed: 50, pass: 200 }, { to: at(-300, 800), alt: 75, speed: 55, pass: 220 }, { to: at(-700, 250), alt: 60, speed: 38, pass: 180, say: "Comes back in" }, { to: p, alt: 28, speed: 34, gear: 1, stay: 1, say: "Slows down over its place" }, { to: p, alt: 0, hdg: h, land: true, say: "And down" }] }; }
  function follow(M, F, s, dt) {
    const g = s.L[s.i]; if (!g) { s.done = true; s.say = "Landed by itself, " + Math.hypot(F.pos[0] - s.home[0], F.pos[1] - s.home[1]).toFixed(1) + " m from the middle, " + (F.touch || 0).toFixed(1) + " m/s at the touch"; return { steady: true }; }
    if (s.at !== s.i) { s.at = s.i; s.t = 0; s.st = {}; s.stay = 0; if (g.say) s.say = g.say; if (g.gear != null && M.gearup) F.ctl.gear = g.gear; if (g.land) F.touch = 0; } s.t += dt; if (g.t) { if (s.t > g.t && F.nr > 0.97) s.i++; return { steady: true }; } if (g.turn) { if (s.t > g.turn) s.i++; return { yaw: 1, steady: true }; }
    const w = fly(M, F, s.st, g); if (s.st.there) { s.stay += dt; if (s.stay > (g.stay || 0)) s.i++; } else s.stay = 0; return w;
  }
  /** the test flight: what a new helicopter has to show before anybody trusts it */
  /** where it hangs, in words: b = PPHeli.sums().bal */
  const where = (b) => { const cm = (v) => Math.round(Math.abs(v) * 100), x = cm(b.x), y = cm(b.y); return (x ? x + " cm " + (b.x > 0 ? "in front of" : "behind") + " the mast" : "right under the mast") + (y ? ", " + y + " cm to the " + (b.y > 0 ? "right" : "left") : ""); };
  function check(M, o) {
    const q = o || {}, out = [], add = (k, name, got, ok, note) => out.push({ k, name, got, ok: !!ok, note: note || "" }), at = { at: [0, 0], running: true }, go = (F, want, sec, each) => { for (let t = 0; t < sec && !F.crash; t += 1 / 30) { run(M, F, typeof want === "function" ? want(F, t) : want, 1 / 30); if (each) each(F, t); } return F; }, V = (F) => Math.hypot(F.vel[0], F.vel[1]), kmh = (v) => Math.round(v * 3.6) + " km/h", Z = { x: 0, y: 0, yaw: 0, up: 0 };
    if (M.bal) { const b = M.bal; add("weight", "Weight", Math.round(M.kg) + " of at most " + Math.round(M.most) + " kg", !b.over, b.over ? "too heavy by " + Math.round(M.kg - M.most) + " kg" : b.loads ? Math.round(b.loads) + " kg of it are loads" : "no loads"); add("bal", "Balance", where(b), !b.far, b.far ? "move a load nearer to the mast" : ""); }
    let F = start(M, { at: [0, 0] }), t0 = 0; go(F, Z, 60, (f, t) => { if (!t0 && f.nr > 0.98) t0 = t; }); add("spin", "Rotor up to speed", t0 ? t0.toFixed(0) + " s" : "never", t0 > 0);
    F = start(M, at); go(F, (f) => Object.assign({}, Z, { up: f.agl < 9 ? 0.5 : 0 }), 14); let far = 0, tilt = 0; const p0 = F.pos.slice(); let kw = 0, n = 0; go(F, Z, 12, (f) => { far = Math.max(far, Math.hypot(f.pos[0] - p0[0], f.pos[1] - p0[1], f.pos[2] - p0[2])); tilt = Math.max(tilt, Math.abs(A0().attitude(f.q).bank)); kw += f.kwn; n++; }); add("hover", "Hovers with the hands off", F.crash ? F.crash.why : "within " + far.toFixed(1) + " m for 12 s, leaning " + (A0().attitude(F.q).bank / RAD).toFixed(1) + "° against its tail", !F.crash && far < 3); add("power", "Power in the hover", Math.round(kw / n) + " of " + Math.round(M.kw) + " kW", kw / n < 0.85 * M.kw, kw / n > 0.7 * M.kw ? "little to spare" : "");
    let r = 0; const h0 = A0().attitude(F.q).hdg; go(F, Object.assign({}, Z, { yaw: 1 }), 5, (f) => { r = Math.max(r, -f.w[2]); }); go(F, Z, 4); const drift = Math.hypot(F.pos[0] - p0[0], F.pos[1] - p0[1]); add("turn", "Turns on the spot", Math.round(r / RAD) + "° a second, " + drift.toFixed(1) + " m away afterwards", r > 0.5 && drift < 8 && !F.crash, ""); void h0;
    let top = 0; F = start(M, { at: [0, 0], air: 60 }); go(F, Object.assign({}, Z, { up: 1 }), 14, (f, t) => { if (t > 5) top = Math.max(top, f.vel[2]); }); add("climb", "Climbs straight up", top.toFixed(1) + " m/s", top > 2.5 && !F.crash); 
    F = start(M, { at: [0, 0], air: 120 }); top = 0; let low = 1; go(F, Object.assign({}, Z, { y: -1 }), 60, (f) => { top = Math.max(top, V(f)); low = Math.min(low, f.nr); }); const dz = Math.abs(F.pos[2] - 120 - M.stand); add("fast", "Fastest level flight", F.crash ? F.crash.why : kmh(top) + " with " + Math.round(F.kwn) + " kW, height kept to " + dz.toFixed(0) + " m", !F.crash && top > 25 && dz < 15 && low > 0.92, low < 0.95 ? "the rotor slowed to " + Math.round(low * 100) + " %" : "");
    const v1 = V(F), q0 = F.pos.slice(); let ts = 0; go(F, (f) => Object.assign({}, Z, { y: -f.vel[1] * Math.cos(A0().attitude(f.q).hdg) - f.vel[0] * Math.sin(A0().attitude(f.q).hdg) > 1.5 && ts === 0 ? 1 : 0 }), 40, (f, t) => { if (!ts && V(f) < 2) ts = t; }); add("stop", "Stops from " + kmh(v1), F.crash ? F.crash.why : ts ? Math.round(Math.hypot(F.pos[0] - q0[0], F.pos[1] - q0[1])) + " m, " + ts.toFixed(0) + " s" : "it did not", !F.crash && ts > 0);
    F = start(M, { at: [0, 0], air: 80, speed: 35 }); let bank = 0, hl = 1e9, hh = -1e9; go(F, Object.assign({}, Z, { x: 1 }), 20, (f, t) => { bank = Math.max(bank, Math.abs(A0().attitude(f.q).bank)); if (t > 2) { hl = Math.min(hl, f.pos[2]); hh = Math.max(hh, f.pos[2]); } }); add("bank", "A steep turn at " + kmh(35), F.crash ? F.crash.why : Math.round(bank / RAD) + "° of bank, height within " + (hh - hl).toFixed(1) + " m", !F.crash && bank > 0.4 && hh - hl < 12);
    F = start(M, { at: [0, 0], air: 25, wind: [6, 5], gust: 1.5 }); go(F, Z, 6); { const p = F.pos.slice(); far = 0; go(F, Z, 20, (f) => { far = Math.max(far, Math.hypot(f.pos[0] - p[0], f.pos[1] - p[1])); }); } add("wind", "Holds its place in " + kmh(7.8) + " of gusty wind", F.crash ? F.crash.why : "within " + far.toFixed(1) + " m", !F.crash && far < 8);
    F = start(M, { at: [0, 0], air: 12 }); F.ctl.gear = F.act.gear = 1; F.touch = 0; go(F, (f) => Object.assign({}, Z, { up: f.st.land ? 0 : -0.7 }), 30); add("land", "Lands", F.crash ? F.crash.why : (F.touch || 0).toFixed(1) + " m/s at the touch", !F.crash && F.ground && F.st.land && F.touch < 2);
    F = start(M, { at: [0, 0], air: 250, speed: 32 }); F.ctl.gear = F.act.gear = 1; go(F, Z, 2); F.ctl.eng = 0; let slow = 9, sink = 0; F.touch = 0; go(F, (f) => Object.assign({}, Z, { y: f.agl < 35 && V(f) > 9 ? 0.8 : 0 }), 90, (f) => { if (f.agl > 20) slow = Math.min(slow, f.nr); sink = Math.max(sink, -f.vel[2]); }); add("auto", "Engines off at 250 m", F.crash ? F.crash.why : "down at " + (F.touch || 0).toFixed(1) + " m/s, fell at " + sink.toFixed(0) + " m/s at most", !F.crash && F.ground, F.crash ? "the rotor alone did not carry it down" : "the rotor kept at least " + Math.round(slow * 100) + " %"); void q; return out;
  }
  const api = { model, start, step, strike, hands, run, read, fly, tour, follow, check, collFor, where, FLAT };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPHeliFlight = api;
})(typeof window !== "undefined" ? window : globalThis);
