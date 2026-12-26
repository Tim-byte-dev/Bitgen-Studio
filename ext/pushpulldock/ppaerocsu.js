/* bitGen Studio — ext/pushpulldock/ppaerocsu.js (3.550.0): THE CONSTANT SPEED UNIT - a propeller whose blades turn, its governor, and the engine behind it
 * (window.PPAeroCsu / require() - pure).
 *
 * Tim (26 Dec, verbatim): "i think the tb10 had a csu as well"
 *
 *   on(S, e)            has this aircraft such a propeller on a piston engine?
 *   ambient(h) / full(e, h)     the air's pressure / the most the engine can breathe there (inches of mercury)
 *   map(e, h, thr)      manifold pressure for a throttle lever (0 … 1);  power(e, h, map, n) the share of its rated power at that pressure and n = rpm / rated rpm
 *   lever(prop)         the rpm asked for (a share of the rated) by the propeller lever (0 back … 1 forward)
 *   turn(S, e, q)       what the propeller settles at: q {thr, prop, V, h, dry} -> {n, map, power, blade (0 fine … 1 coarse), brake (drag of a windmilling propeller, m²)}
 *   throttleFor(…)      the lever for a power;  setting(e, h, share) -> {map, rpm} to set for so much power, the way it is done: no more inches than hundreds of rpm
 *
 * How it goes: the governor turns the blades coarser until the engine can only just hold the rpm asked for. When there is not enough power for that, the blades lie on
 * their fine stop and it is a propeller with fixed fine blades: the rpm falls. Held against a flight test of the TB 10: 23 inches and 2300 rpm at 4000 feet are 73 % there, 69 % here. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, C = node ? require("./ppaerocalc.js") : root.PPAeroCalc, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), IDLE = 10.5, LOW = 0.65, FINE = 0.68;
  const on = (S, e) => !!(e && !e.jet && !e.little && e.fuel !== "battery" && S.eng.prop === "cs" && !/turboprop/i.test(e.name));
  const ambient = (h) => { const A = C.air(h); return A.rho * 287.053 * A.T / 3386.39; };
  // a turbocharger holds its pressure up to its height; an ordinary engine loses a little in the filter and the carburettor
  const full = (e, h) => (e.top ? 36 * (h <= e.top ? 1 : ambient(h) / ambient(e.top)) : 0.955 * ambient(h));
  const map = (e, h, thr) => { const m = full(e, h); return Math.min(IDLE, m) + Math.max(0, m - IDLE) * Math.pow(clamp(thr, 0, 1), 0.85); };
  /** power goes with the pressure less about 4 inches, nearly with the rpm, and a little up with height (less back pressure in the exhaust) */
  function power(e, h, m, n) { const top = full(e, 0) - 4, back = e.top ? 1 : 1 + 0.01 * Math.min(h, 6000) / 305; return clamp((m - 4) / top, 0, 1.3) * Math.pow(Math.max(0, n), 0.95) * back * clamp((m - IDLE) / 5, 0, 1); }
  const lever = (p) => LOW + (1 - LOW) * clamp(p, 0, 1);
  function turn(S, e, q) {
    const m = q.dry ? 0 : map(e, q.h, q.thr), D = S.eng.dia, nr = e.rpm / 60, want = lever(q.prop), r = C.air(q.h).rho / 1.225, V = Math.max(0, q.V), P = (n) => (q.dry ? 0 : power(e, q.h, m, n));
    // on the fine stop: what such a propeller takes at that rpm; nothing any more when the air alone turns it that fast
    const free = V / (FINE * D) / nr, takes = (n) => (n <= free ? 0 : r * Math.pow(n, 3) * (1 - Math.pow(free / n, 2))); let n = want, blade = 0;
    if (takes(want) > P(want)) { let lo = 0, hi = want; for (let i = 0; i < 26; i++) { const k = (lo + hi) / 2; if (takes(k) > P(k)) hi = k; else lo = k; } n = (lo + hi) / 2; } else { const g = Math.max(free, 1e-6) / want, k = P(want) / Math.max(0.02, r * Math.pow(want, 3)); blade = clamp(Math.max(0.55 * (g - 1), 0.55 * g + 0.25 * k - 0.42), 0, 1); }
    if (!q.dry) n = Math.max(n, 0.26); const pw = P(n), idle = clamp(1 - pw / 0.12, 0, 1); return { n, map: q.dry ? ambient(q.h) : m, power: pw, blade, brake: idle * Math.PI * D * D / 4 * (0.045 - 0.03 * blade) };
  }
  function throttleFor(e, h, share, n) { let lo = 0, hi = 1; if (power(e, h, map(e, h, 1), n) <= share) return 1; for (let i = 0; i < 30; i++) { const k = (lo + hi) / 2; if (power(e, h, map(e, h, k), n) < share) lo = k; else hi = k; } return (lo + hi) / 2; }
  /** the lowest rpm that gives this power without more inches than hundreds of rpm (a turbo: 8 more), or all there is */
  function setting(e, h, share) { for (let n = 0.74; n <= 1.0001; n += 0.005) { const most = Math.min(full(e, h), n * e.rpm / 100 + (e.top ? 8 : 1)); if (power(e, h, most, n) < share) continue; let lo = IDLE, hi = most; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (power(e, h, m, n) < share) lo = m; else hi = m; } return { map: hi, rpm: Math.round(n * e.rpm / 10) * 10, share }; } const m = full(e, h); return { map: m, rpm: e.rpm, share: power(e, h, m, 1) }; }
  const api = { on, ambient, full, map, power, lever, turn, throttleFor, setting, LOW };
  if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroCsu = api;
})(typeof window !== "undefined" ? window : globalThis);
