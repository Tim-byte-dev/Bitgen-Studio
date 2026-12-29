/* bitGen Studio — ext/pushpulldock/ppaerosteady.js (3.569.0): STEADY HANDS for ▶ Fly (window.PPAeroSteady / require(); no page needed).
 * Tim (29 Dec, verbatim): "is it possible to smooth the flight controls … for the a310?"
 *   A key is on or off; a hand is not. In between stands what airliners have had since the 1980s (control wheel steering): the stick asks for a turning speed that fits the
 *   size of the aircraft, slowly up and slowly off again; let go, and the nose and the wings stay as they are, in bumps, with flaps, wheels and power changing. The rudder keeps
 *   the ball in the middle.
 *   It only moves the stick, the pedals and nothing else: how the aircraft flies (ppaeroflight.js) is the same with and without it.
 *
 *   hands()                          a new pair: {x, y, r …}
 *   ease(st, M, want, dt)            keys / stick -1 … 1 {roll, pitch, yaw} -> softly, as fast as this size allows
 *   fly(st, M, F, want, dt)          -> F.ctl.roll / pitch / yaw. On the ground: the softened stick itself
 *   hold(st, M, F, goal, dt)         keep {alt, hdg, speed}: softly into it, however it began
 *   size(M)                          {tau, roll °/s, pitch °/s, bank ° most, up °, down °}
 * No number here belongs to one aircraft: everything comes from the span, the stall speed and the moments the model has anyway. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, FL = () => (node ? require("./ppaeroflight.js") : root.PPAeroFlight), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180, G0 = 9.80665, low = (rate, dt) => 1 - Math.exp(-rate * dt), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const size = (M) => { const b = M.b, big = clamp((b - 9) / 30, 0, 1); return { tau: M.little ? 0.07 : 0.1 + 0.16 * big, roll: clamp(620 / (4 + b), 12, 120), pitch: M.little ? 60 : 14 - 10 * big, bank: M.little ? 70 : 60 - 27 * big, up: M.little ? 60 : 30 - 10 * big, down: M.little ? 60 : 25 - 12 * big }; };
  const hands = () => ({ x: 0, x1: 0, y: 0, y1: 0, r: 0, r1: 0, on: false });
  /** two soft steps one after the other: it starts without a jerk and ends without one */
  function ease(st, M, w, dt) { const k = low(1 / size(M).tau, dt); [["x", w.roll], ["y", w.pitch], ["r", w.yaw]].forEach(([a, v]) => { const b = a + "1"; st[b] += ((v || 0) - st[b]) * k; st[a] += (st[b] - st[a]) * k; if (!v && Math.abs(st[a]) < 1e-3 && Math.abs(st[b]) < 1e-3) st[a] = st[b] = 0; }); return st; }
  /** the inner part: turning speeds asked for (rad/s) -> stick. How strongly a surface works at this speed is known, so one rule fits a model of 2 kg and an airliner */
  function inner(st, M, F, pw, qw, yaw, dt) {
    const c = F.ctl, a = F.air, S = size(M), qd = Math.max(a.q, 0.5 * 1.225 * Math.pow(0.7 * M.speeds.vs1, 2)), N = M.sr * qd, w = F.w, ti = S.tau, can = (I, arm, C) => Math.max(1e-6, N * arm * Math.abs(C) / I), Kr = can(M.I[0], M.b, M.ail.Cl), Kp = can(M.I[1], M.mac, (Math.abs(M.eU.Cm) + Math.abs(M.eD.Cm)) / 2), ge = clamp(1.35 * ti, 0.1, 0.45);
    const er = pw + w[0], ep = qw - w[1]; st.ip = clamp(st.ip + ep / ge / Kp * dt / (2.2 * ge), -1, 1); st.ir = clamp(st.ir + er / ge / Kr * dt / (3 * ge), -0.5, 0.5);
    // what the turning itself costs (the air slows a roll) is given at once, the rest is found by the sum over time
    const damp = Math.abs(M.Clp || 0.4) * pw * M.b / 2 / Math.max(5, a.V) / Math.max(1e-6, Math.abs(M.ail.Cl)); c.roll = clamp(er / ge / Kr + st.ir + damp, -1, 1); c.pitch = clamp(ep / ge / Kp + st.ip, -1 - c.trim, 1 - c.trim);
    const cl = FL().coef(M, a.al, F.act.flap).CL, coord = M.rud.Cn ? clamp(-c.roll * M.ail.Cn * clamp(cl / 0.5, 0.2, 2.5) / M.rud.Cn, -0.6, 0.6) : 0, A = st.A, still = G0 / Math.max(5, a.V) * Math.sin(A.bank), turn = -w[2] - still; st.ty += (turn - st.ty) * low(1 / 0.05, dt); c.yaw = clamp(yaw + coord + clamp((a.be || 0) * RAD * 1.4, -0.4, 0.4) * (Math.abs(yaw) > 0.05 ? 0.3 : 1), -1, 1); return c;
  }
  /** what has to be held all the time goes into the trim, as an airliner's trim wheel turns by itself */
  const w0 = (w) => Math.abs(w.pitch || 0) > 0.05; function trim(st, F, dt) { const c = F.ctl, d = clamp(clamp(st.ip, -0.12, 0.12) * 0.5 * dt, -1 - c.trim, 1 - c.trim); c.trim += d; st.ip -= d; }
  function begin(st, M, F) { const A = FL().attitude(F.q); st.on = true; st.pitch = A.pitch; st.bank = A.bank; st.ip = F.ctl.pitch; st.ir = F.ctl.roll; st.ty = 0; st.p = -F.w[0]; st.q = F.w[1]; st.A = A; st.air = 0; }
  /** the nose no higher than the wing can carry */
  const room = (M, F) => (M.warnA(F.act.flap) - 1.2 - F.air.al) * RAD;
  function drive(st, M, F, yaw, dt, rate) {
    const S = size(M), A = st.A, V = Math.max(5, F.air.V), g = 1 / clamp(2.6 * S.tau, 0.2, 0.8), P = S.roll * RAD, Q = S.pitch * RAD, turn = G0 / V * Math.tan(clamp(A.bank, -1.2, 1.2)) * Math.sin(A.bank);
    const pw = clamp((st.bank - A.bank) * g, -P, P) + (rate ? rate.p : 0) * 0.85, q0 = clamp((st.pitch - A.pitch) * g, -Q, Q) / Math.max(0.4, Math.cos(A.bank)) + (rate ? rate.q : 0) * 0.85, up = room(M, F); let qw = q0 + clamp(turn, -0.5, 0.5); if (up < 4 * RAD) qw = Math.min(qw, turn + Math.max(-Q, (up - 0.4 * RAD) * 1.2)); inner(st, M, F, pw, qw, yaw, dt);
  }
  function fly(st, M, F, want, dt) {
    const S = size(M), c = F.ctl; ease(st, M, want, dt); st.A = FL().attitude(F.q);
    if (F.ground || !F.air || F.air.V < 0.5 * M.speeds.vs1) { st.on = false; const go = (k, v) => { c[k] += clamp(v - c[k], -1.6 * dt, 1.6 * dt); }, v = st.y * 0.75; go("roll", st.x); go("pitch", v > 0 && want.cap != null ? v * want.cap : v); c.yaw = st.r; return c; }   // the wheels down: the nose is let down, not dropped
    if (!st.on) begin(st, M, F); st.air += dt; const A = st.A, most = Math.max(20 * RAD, Math.min(S.bank * RAD, Math.acos(clamp(Math.pow(1.2 * M.speeds.vs1 / Math.max(5, F.air.V), 2), 0.05, 1)))), p = st.x * S.roll * RAD * (st.x * st.bank > 0 ? clamp((most - Math.abs(st.bank)) / (0.3 * most), 0, 1) : 1), q = st.y * S.pitch * RAD;
    // a turn: not steeper than fits its size and its speed (the wing carries the turn as well); nearly level is level
    st.bank += p * dt; if (Math.abs(st.bank) > most) st.bank += (Math.sign(st.bank) * most - st.bank) * low(0.8, dt); if (st.x === 0 && Math.abs(st.bank) < 5 * RAD) st.bank -= st.bank * low(1.2, dt);
    st.bank = A.bank + clamp(wrap(st.bank - A.bank), -12 * RAD, 12 * RAD);
    // the nose: when the wing cannot carry it any more it comes down with it, and is not pulled back up into the same place
    st.held = null; if (!w0(want)) trim(st, F, dt);
    st.pitch = clamp(st.pitch + q * dt, -S.down * RAD, S.up * RAD); st.pitch = A.pitch + clamp(st.pitch - A.pitch, -6 * RAD, 6 * RAD); if (room(M, F) < 0.5 * RAD) st.pitch = Math.min(st.pitch, A.pitch); drive(st, M, F, st.r * 0.7, dt, { p, q }); return c;
  }
  function hold(st, M, F, goal, dt) {
    st.A = FL().attitude(F.q); if (F.ground || !F.air) { st.on = false; return FL().pilot(M, F, goal, dt); } if (!st.on || st.held !== goal) { begin(st, M, F); st.held = goal; st.vs = F.vel[2]; st.thr = F.ctl.throttle; } ease(st, M, {}, dt); const A = st.A, s = M.speeds, V = Math.max(5, F.air.V), S = size(M), c = F.ctl, dead = !M.engine || F.dry, zero = M.zero || 0, big = clamp((M.b - 9) / 30, 0, 1);
    // up or down so fast that it ends at the height without going past it, never by more than a passenger would like
    let vs = dead ? clamp((V - s.vg * 1.05) * 0.45, -5, 4) - s.vg / s.glide : goal.vs != null ? goal.vs : clamp((goal.alt - (F.pos[2] - zero)) * (0.22 - 0.1 * big), -s.vs1 * 0.14, s.vs1 * 0.16); const g = M.little ? 6 : 0.09 * G0; st.vs += clamp(vs - st.vs, -g * dt, g * dt);
    const slow = clamp((V - s.vs1 * 1.2) / (s.vs1 * 0.15), 0, 1), path = Math.asin(clamp(st.vs / V, -0.4, 0.4)), now = Math.asin(clamp(F.vel[2] / V, -1, 1)); st.pitch = clamp(st.pitch + (path - now) * (M.little ? 2 : 0.55) * dt, -S.down * RAD, S.up * RAD * (0.5 + 0.5 * slow)); st.pitch = A.pitch + clamp(st.pitch - A.pitch, -5 * RAD, 5 * RAD);
    const bw = goal.hdg == null ? 0 : clamp(wrap(goal.hdg - A.hdg) * 1.1, -Math.min(25, S.bank) * RAD, Math.min(25, S.bank) * RAD), r = S.roll * RAD * 0.35; st.bank += clamp((bw - st.bank) * 1.2, -r, r) * dt; st.bank = A.bank + clamp(wrap(st.bank - A.bank), -10 * RAD, 10 * RAD); trim(st, F, dt); drive(st, M, F, 0, dt, { p: 0, q: (path - now) * (M.little ? 1 : 0.35) });
    if (goal.throttle != null) c.throttle = goal.throttle; else if (goal.speed) { const e = (goal.speed - V) / goal.speed; st.thr = clamp(st.thr + e * dt * 0.5, 0, 1); const t = clamp(st.thr + e * 3, 0, 1); c.throttle += clamp(t - c.throttle, -0.35 * dt, 0.35 * dt); } return c;
  }
  const api = { size, hands, ease, fly, hold, begin }; if (node) module.exports = api; else root.PPAeroSteady = api;
})(typeof window !== "undefined" ? window : globalThis);
