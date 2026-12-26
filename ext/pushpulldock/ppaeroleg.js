/* bitGen Studio — ext/pushpulldock/ppaeroleg.js (3.550.0): THE LEGS OF THE WHEELS - oleo struts: gas for the spring, oil for the damping (window.PPAeroLeg / require() - pure).
 *
 * Tim (26 Dec, verbatim): "can you add more details to the olio, think that is quite important"
 *
 *   legs(S) -> [nose, left, right] each {k, F (its share of the weight, N), stroke, s0 (pressed in when it stands), F0 (what it takes to move it at all), kt (tyre), sag,
 *                charge / stand (bar, wheels hanging / standing), piston (m)}   null where there is no such strut (a tail wheel, springy legs)
 *   gas(L, s) / oil(L, v)     the two forces at a travel s (m) and a speed v (m/s, + = going in)
 *   press(L, d, s, dt)        one piece of time with the tyre pressed d deep in all -> {F, s, stop}   (used by ▶ Fly, 240 times a second)
 *   drop(S, v)                let fall onto its wheels at v m/s, the wings carrying two thirds: {n, used, stop, line, loop, back}
 *   parts(o)                  the strut in 3D: cylinder, polished piston, torque links and fork, or a trailing link with its shock absorber; o.ext = how far it is out (m)
 * Gas: F = F0 (x0 / (x0 - s))^1.2; oil: with the square of the speed, much harder coming back, so that it does not throw the aircraft up again.
 * Estimates for ordinary struts (standing a bit over half way in), not the setting of a maker's strut. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, P = node ? require("./ppaero.js") : root.PPAero, C = () => (node ? require("./ppaerocalc.js") : root.PPAeroCalc), G0 = 9.80665, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const POLY = 1.2, STAND = 0.55, ROOM = 1.08, LEVER = 0.55;
  const strokeOf = (S) => (S.gear.stroke > 0 ? S.gear.stroke : 0.3 * S.gear.h);
  const has = (S) => S.gear.type !== "none" && S.gear.shock === "oleo";
  function legs(S) {
    if (!has(S)) return [null, null, null]; const g = S.gear, W = C().weights(S), all = Math.max(W.kg, (S.wb && S.wb.gross) || 0) * G0, tri = g.type === "tri", back = tri ? clamp((W.x - g.nose) / Math.max(0.01, g.main - g.nose), 0.5, 0.95) : clamp((g.nose - W.x) / Math.max(0.01, g.nose - g.main), 0.5, 0.97), two = g.track > 0.05 * S.body.w;
    const one = (k, F, stroke, wheel, trail) => { const s0 = STAND * stroke, x0 = ROOM * stroke, F0 = F / Math.pow(x0 / (x0 - s0), POLY), kt = F / (0.07 * wheel), q = trail ? LEVER : 1, piston = Math.max(0.006, 0.0305 * Math.sqrt(F / q / 8000)), a = Math.PI * piston * piston / 4; return { k, F, stroke, s0, x0, F0, kt, sag: s0 + F / kt, ci: 0.25 * F, co: 2 * F, trail, piston, charge: F0 / q / a / 1e5, stand: F / q / a / 1e5 }; };
    const s = strokeOf(S), m = one("main", all * back / (two ? 2 : 1), s, g.wheel, g.link === "trail"); return [tri ? one("nose", all * (1 - back), s * 0.9, g.wheel * 0.82, false) : null, m, two ? Object.assign({}, m) : null];
  }
  const gas = (L, s) => L.F0 * Math.pow(L.x0 / (L.x0 - clamp(s, 0, L.stroke)), POLY), oil = (L, v) => (v >= 0 ? L.ci * v * v + 0.9 * L.F * v : -(L.co * v * v + 1.5 * L.F * -v));
  function press(L, d, s, dt) {
    if (d <= 0) return { F: 0, s: Math.max(0, s - Math.sqrt(gas(L, s) / L.co) * dt), stop: false };                              // off the ground: the gas pushes it out again
    const left = (x) => L.kt * Math.max(0, d - x) - gas(L, x) - oil(L, (x - s) / dt); if (left(0) <= 0) return { F: L.kt * d, s: 0, stop: false };
    if (left(L.stroke) >= 0) { const t = d - L.stroke; return { F: L.kt * t + 4 * L.kt * Math.max(0, t - 2.5 * L.F / L.kt), s: L.stroke, stop: true }; }   // on its stop: only the tyre is left
    let a = 0, b = L.stroke; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (left(m) > 0) a = m; else b = m; } const x = (a + b) / 2; return { F: L.kt * Math.max(0, d - x), s: x, stop: false };
  }
  /** one leg with its share of the aircraft on it */
  function fall(L, v0, T, up) { const m = L.F / G0, dt = 1 / 2000, line = [], loop = []; let d = 0, v = v0, s = 0, n = 0, most = 0, stop = false, back = 0; for (let i = 0; i * dt <= (T || 1.6); i++) { const r = press(L, d, s, dt); s = r.s; stop = stop || r.stop; n = Math.max(n, r.F / L.F); most = Math.max(most, s); if (i * dt < 0.35) { if (i % 10 === 0) loop.push([s, r.F]); } if (i % 20 === 0) line.push([i * dt, d, s, r.F]); v += (G0 * (1 - (up == null ? 0.67 : up) * Math.exp(-3 * i * dt)) - r.F / m) * dt; d += v * dt; back = Math.max(back, -d); } return { n, used: most / L.stroke, stop, line, loop, back }; }
  function drop(S, v, T) { const Q = legs(S).map((L) => (L ? fall(L, v, T) : null)), m = Q[1]; return m ? Object.assign({}, m, { each: Q, v }) : null; }

  /* ---------------- drawn */
  const hyp = Math.hypot;
  /** o: {x, y, top (z it hangs from), c (the wheel's middle, standing), rad, w (the wheel's width), leg (thickness), ext, L (its strut or null), nose, tools {rod, make, box}, col} -> parts; the wheel, its axle and its cover move by `by` */
  function parts(o) {
    const { rod, make } = o.tools, K = o.col, out = [], name = o.name, st = o.stroke, s0 = STAND * st, e = clamp(o.ext || 0, -(st - s0), s0), r = o.rad, t = o.leg, add = (n, color, f) => { const p = make("gear", name + " " + n, color); f(p); out.push(p); return p; }; let by = [0, 0, -e];
    if (!o.trail) {
      const x = o.x, y = o.y, crown0 = o.c[2] + r * 1.14, crown = crown0 - e, low = Math.min(o.top - 0.04 * st, crown0 + (st - s0) + 0.12 * st), rc = t * 1.5, rp = t * 1.05, hw = o.w * 0.5 + t * 0.9;
      add("oleo", K.metal, (p) => { rod(p, [x, y, o.top], [x, y, low], rc, rc); rod(p, [x, y, low + 0.16 * st], [x, y, low], rc * 1.22, rc * 1.22); rod(p, [x - rc * 0.6, y - rc * 1.1, low + 0.34 * st], [x + rc * 1.7, y - rc * 1.1, low + 0.34 * st], t * 0.35, t * 0.35); if (o.nose) { rod(p, [x - rc * 1.6, y - rc * 2.6, low + 0.5 * st], [x - rc * 1.6, y + rc * 1.4, low + 0.5 * st], t * 0.62, t * 0.62); rod(p, [x - rc * 1.6, y + rc * 1.4, low + 0.5 * st], [x - rc * 0.6, y + rc * 2.8, low + 0.5 * st], t * 0.28, t * 0.28); } });        // the cylinder, its gland, the filling valve; on the nose the shimmy damper
      add("piston", K.chrome, (p) => rod(p, [x, y, crown], [x, y, crown + st * 1.12 + 0.02], rp, rp));
      add("fork", K.metal, (p) => { rod(p, [x, y - hw, crown], [x, y + hw, crown], t * 0.85, t * 0.85); [-1, 1].forEach((s) => rod(p, [x, y + s * hw, crown], [x, y + s * hw, o.c[2] - e], t * 0.8, t * 0.65)); rod(p, [x, y - hw * 1.08, o.c[2] - e], [x, y + hw * 1.08, o.c[2] - e], t * 0.6, t * 0.6); });
      const U = [x + rc * 1.35, low + 0.1 * st], B = [x + rc * 1.35, crown + t * 0.4], far = U[1] - (crown0 - s0 + t * 0.4), l = 0.66 * far, h = (U[1] - B[1]) / 2, k = Math.sqrt(Math.max(1e-9, l * l - h * h)), M = [U[0] + k, (U[1] + B[1]) / 2];
      const link = (n, a, b) => add(n, K.dark, (p) => [-1, 1].forEach((s) => rod(p, [a[0], y + s * rc * 0.75, a[1]], [b[0], y + s * rc * 0.4, b[1]], t * 0.36, t * 0.3))); link("torque link, upper", U, M); link("torque link, lower", B, M);
    } else {
      const s = o.y < 0 ? -1 : 1, yi = o.y - s * (o.w * 0.5 + t * 1.3), La = Math.max(1.45 * r, 1.45 * Math.max(s0, st - s0)), up = 0.25 * r, px = o.c[0] - Math.sqrt(La * La - up * up), pz = o.c[2] + up, dz = -up - e, ax = px + Math.sqrt(Math.max(1e-6, La * La - dz * dz)), az = pz + dz, xt = Math.min(o.x, px + 0.1 * La); by = [ax - o.c[0], 0, -e];
      const yt = o.under ? yi : o.y * 0.6, H = clamp(0.55 * (o.top - pz), 0.8 * st, 2.1 * st), A = [px - t * 0.6, yi, pz + H], u = [(ax - px) / La, (az - pz) / La], B = [px + u[0] * LEVER * La - u[1] * t, yi, pz + u[1] * LEVER * La + u[0] * t * 1.4], B0 = (() => { const v = [(o.c[0] - px) / La, -up / La]; return [px + v[0] * LEVER * La - v[1] * t, pz + v[1] * LEVER * La + v[0] * t * 1.4]; })(), L0 = hyp(A[0] - B0[0], A[2] - B0[1]), D = [B[0] - A[0], 0, B[2] - A[2]], Ld = hyp(D[0], D[2]) || 1, w = D.map((v) => v / Ld), on = (q, m, g) => [q[0] + w[0] * m * g, yi, q[2] + w[2] * m * g];
      add("leg", K.metal, (p) => { rod(p, [xt, yt, o.top], [px, yi, pz], t * 1.55, t * 1.15); rod(p, [px, yi - t * 1.5, pz], [px, yi + t * 1.5, pz], t * 1.3, t * 1.3); rod(p, [A[0], yi - t * 1.2, A[2]], [A[0], yi + t * 1.2, A[2]], t * 0.7, t * 0.7); });
      add("trailing link", K.metal, (p) => { rod(p, [px, yi, pz], [ax, yi, az], t * 0.95, t * 0.8); rod(p, [ax, yi - s * t, az], [ax, o.y + s * o.w * 0.3, az], t * 0.65, t * 0.65); rod(p, [B[0], yi - t * 1.1, B[2]], [B[0], yi + t * 1.1, B[2]], t * 0.6, t * 0.6); });
      add("shock absorber", K.dark, (p) => { rod(p, A, on(A, 0.56 * L0, 1), t * 1.05, t * 1.05); rod(p, on(A, 0.5 * L0, 1), on(A, 0.56 * L0, 1), t * 1.25, t * 1.25); }); add("piston", K.chrome, (p) => rod(p, B, on(B, 0.62 * L0, -1), t * 0.68, t * 0.68));
    }
    return { parts: out, by };
  }
  const api = { legs, has, strokeOf, gas, oil, press, fall, drop, parts, STAND, LEVER };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroLeg = api;
})(typeof window !== "undefined" ? window : globalThis);
