/* bitGen Studio — ext/pushpulldock/pphelipilot.js (3.597.0): THE FLIGHT COMPUTER OF A DRAWN HELICOPTER IN THE FLIGHT SIMULATOR (window.PPHeliPilot; the first half is pure, all of it goes into the
 * simulator as text with the screens).
 * Tim (1 Jan 2027, verbatim): "also we have to give the flightsim our controls, we don't have a collective as such, so we can't lift". A keyboard has no collective, no pedals and no feeling: with
 * COMPUTER on, the keys and the two LIFT buttons are wishes, and the computer moves collective, cyclic and tail. Letting go stops it in the air and holds place, height and heading.
 *
 *   make(C)                 C = {bx, by, bp: how hard the full stick turns it (rad/s², from the drawing), hover: the lever's place in the hover, vne (m/s)} -> P
 *   step(P, s, w, dt)       s = {pitch, bank, hdg (rad: nose up, right wing down, clockwise), nr (1 = full turns), ground, agl (m), vs, vf, vr (m/s: up, ahead, right)}, w = {x right, y back,
 *                           yaw right: -1 … 1, n: clicks up (+) and down (-)} -> u = {x, y, p: -1 … 1, c: 0 … 1}
 *   Tried on bitGen's own physics (scripts/test-helipilot597.js): controls half or twice as strong, 6 to 40 pictures a second, late answers, gusts, a stick that is not in the middle.
 *   tail(P, s, w, dt)       the same for the tail fan alone -> -1 … 1 (3.604.0, a drawn "Tail fan switch": AUTO while nobody flies with COMPUTER): it holds the nose, the pedals turn it
 *   KEYS, WAYS              the simulator's key events that become wishes; the ways to move each control and what is read back
 *   wire(C)                 in the simulator: takes the keys while it is on, finds out on the ground which events move the controls and which way, writes them. say() = what it found, for the screen
 * In the simulator: a big movement of a real stick takes it out (HAND), as in a real machine. */
(function (root) {
  "use strict";
  const G = 9.80665, cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const AX = ["x", "y", "p"];
  function make(C) { const c = Object.assign({ bx: 8, by: 3, bp: 2.5, kx: 8, ky: 2, kp: 0.3, hover: 0.5, vne: 60 }, C), P = { C: c, L: {}, I: { x: 0, y: 0, p: 0 }, u: { x: 0, y: 0, p: 0, c: 0 }, last: null, r: { x: 0, y: 0, p: 0 }, land: true, alt: 0, hdg: 0, vf: 0, vr: 0, ci: c.hover * 0.6, hold: [0, 0], n: 0, t: 0 }; for (const k of AX) P.L[k] = { b: c["b" + k], k: c["k" + k] }; return P; }
  function step(P, s, w, dt0) {
    const dt = cl(dt0, 0.002, 0.2), u = P.u, now = { x: s.bank, y: s.pitch, p: s.hdg }, r = P.r; P.t += dt;
    if (P.last) for (const k of AX) { const d = (k === "y" ? now[k] - P.last[k] : wrap(now[k] - P.last[k])) / dt; r[k] += (d - r[k]) * Math.min(1, dt / 0.05); } else { P.hdg = s.hdg; P.alt = s.agl; }
    P.last = now; const V = Math.hypot(s.vf, s.vr), fast = cl((V - 9) / 9, 0, 1), x = cl(w.x || 0, -1, 1), y = cl(w.y || 0, -1, 1), yaw = cl(w.yaw || 0, -1, 1), dn = (w.n || 0) - P.n; P.n = w.n || 0;
    /* up and down: clicks move the height it holds */
    if (dn > 0 && P.land) { if (s.nr > 0.9) { P.land = false; P.alt = 3; P.hdg = s.hdg; P.vf = P.vr = 0; P.hold = [0, 0]; P.ci = Math.max(P.ci, P.C.hover * 0.55); } } else if (dn) { P.alt = Math.max(0, Math.max(P.alt, s.agl - 6) + dn * (s.agl < 15 ? 1.5 : s.agl < 60 ? 5 : 15)); if (dn < 0 && P.alt < 1.5) P.down = true; } if (dn > 0) P.down = false;
    if (P.down && s.ground && Math.abs(s.vs) < 0.5) { P.land = true; P.down = false; }
    if (P.land || s.nr < 0.5) { u.c = Math.max(0, u.c - dt * 0.4); for (const k of AX) { P.I[k] *= Math.max(0, 1 - dt); u[k] = P.I[k]; } P.hdg = s.hdg; P.ci = Math.max(P.C.hover * 0.55, u.c); return u; }
    /* speed: in the hover the stick asks for a speed over the ground, letting go stops; fast it asks for a bank and a speed */
    if (y) P.vf = cl(P.vf - y * (3.6 + fast) * dt, Math.max(-9, s.vf - 6), Math.min(P.C.vne * 0.85, s.vf + 6)); else if (P.vf < 7) P.vf -= cl(P.vf, -3 * dt, 3 * dt); P.vr += cl(x * 7 * (1 - fast) - P.vr, -4 * dt, 4 * dt);
    const still = !x && !y && Math.abs(P.vf) < 0.05 && V < 2.5; if (still && !s.ground) { const c = Math.cos(r.p * dt), q = Math.sin(r.p * dt), f = P.hold[0], g = P.hold[1]; P.hold = [cl(f * c + g * q + s.vf * dt, -8, 8), cl(g * c - f * q + s.vr * dt, -8, 8)]; } else P.hold = [0, 0];
    const ef = P.vf - s.vf - 0.35 * P.hold[0], er = P.vr - s.vr - 0.35 * P.hold[1]; P.If = cl((P.If || 0) + (Math.abs(ef) < 3 ? ef * 0.25 * dt : 0), -2.5, 2.5); P.Ir = cl((P.Ir || 0) + er * 0.25 * dt * (x ? 1 - fast : 1), -2, 2);   // the tail pushes it sideways at any speed: leant against
    const pT = cl(-Math.atan((cl(ef * 0.7, -3.5, 3.5 - 1.5 * fast) + P.If) / G), -0.35, 0.3), bT = (1 - fast) * cl(Math.atan((cl(er * 0.7, -3, 3) + P.Ir) / G), -0.3, 0.3) + fast * (x ? x * 0.55 : cl(Math.atan((cl(er * 0.25, -1.5, 1.5) + P.Ir) / G), -0.2, 0.2));
    /* the nose */
    const turn = fast * G * Math.tan(cl(s.bank, -1, 1)) / Math.max(12, V), slide = fast * cl(s.vr / Math.max(12, V), -0.3, 0.3); let yT; if (yaw || Math.abs(x) * fast > 0.02 || Math.abs(s.bank) * fast > 0.08) { yT = yaw * (0.7 - 0.5 * fast) + turn + slide; P.hdg = s.hdg + r.p * 0.3; } else yT = cl(wrap(P.hdg - s.hdg) * 1.2, -0.5, 0.5) + slide;
    const ease = s.ground ? 0.3 : 1, want = { x: cl((bT - s.bank) * 1.8, -0.9, 0.9), y: cl((pT - s.pitch) * 1.6, -0.5, 0.5), p: yT }, W = { x: 4, y: 3.5, p: 3 };
    for (const k of AX) { const L = P.L[k], g = W[k] * ease / L.b, e = want[k] - r[k], sat = Math.abs(u[k]) >= 1 && u[k] * e * g > 0; if (!sat) P.I[k] = cl(P.I[k] + g * Math.max(0.8, L.k) * e * dt, -0.9, 0.9); u[k] = cl(P.I[k] + g * e, -1, 1); }
    /* the lever */
    let vs = cl((P.alt - s.agl) * 0.7, P.alt < s.agl ? -(0.5 + 0.35 * Math.max(0, s.agl)) : 0, 5); vs = Math.max(vs, V < 12 ? -2.2 : -5); if (P.down && s.agl < 1.2) vs = -0.4; P.vsT = (P.vsT || 0) + cl(vs - (P.vsT || 0), -3 * dt, 2.5 * dt); const ev = P.vsT - s.vs; P.ci = cl(P.ci + ev * 0.05 * dt, 0, 1); let c = P.ci + ev * 0.055 + P.C.hover * 0.45 * (1 / Math.max(0.6, Math.cos(s.pitch) * Math.cos(s.bank)) - 1); if (s.nr < 0.95) { c -= (0.95 - s.nr) * 3; P.ci = Math.max(0, P.ci - (0.95 - s.nr) * 2 * dt); } u.c = cl(u.c + cl(cl(c, 0, 1) - u.c, -0.9 * dt, 0.9 * dt), 0, 1); return u;
  }
  function tail(P, s, w, dt0) {
    const dt = cl(dt0, 0.002, 0.2), L = P.L.p, yaw = cl(w.yaw || 0, -1, 1), V = Math.hypot(s.vf, s.vr), fast = cl((V - 9) / 9, 0, 1); if (P.h0 == null) { P.h0 = s.hdg; P.hdg = s.hdg; } P.r.p += (wrap(s.hdg - P.h0) / dt - P.r.p) * Math.min(1, dt / 0.05); P.h0 = s.hdg; const r = P.r.p;
    if (s.nr < 0.5) { P.I.p *= Math.max(0, 1 - dt); P.hdg = s.hdg; P.u.p = P.I.p; return P.u.p; }
    const turn = fast * G * Math.tan(cl(s.bank, -1, 1)) / Math.max(12, V), slide = fast * cl(s.vr / Math.max(12, V), -0.3, 0.3); let want; if (yaw || Math.abs(s.bank) * fast > 0.08) { want = yaw * (0.7 - 0.5 * fast) + turn + slide; P.hdg = s.hdg + r * 0.3; } else want = cl(wrap(P.hdg - s.hdg) * 1.2, -0.5, 0.5) + slide;
    const g = 3 * (s.ground ? 0.3 : 1) / L.b, e = want - r; if (!(Math.abs(P.u.p) >= 1 && P.u.p * e * g > 0)) P.I.p = cl(P.I.p + g * Math.max(0.8, L.k) * e * dt, -0.9, 0.9); return (P.u.p = cl(P.I.p + g * e, -1, 1));
  }
  /* ================================ in the simulator ================================ */
  /** the keys that are wishes while it is on: [event, axis, which way, a click of the lever instead] */
  const KEYS = [["AILERONS_LEFT", "x", -1], ["AILERONS_RIGHT", "x", 1], ["CYCLIC_LATERAL_LEFT", "x", -1], ["CYCLIC_LATERAL_RIGHT", "x", 1], ["ELEV_UP", "y", 1], ["ELEV_DOWN", "y", -1], ["ELEVATOR_UP", "y", 1], ["ELEVATOR_DOWN", "y", -1], ["CYCLIC_LONGITUDINAL_UP", "y", 1], ["CYCLIC_LONGITUDINAL_DOWN", "y", -1], ["RUDDER_LEFT", "yaw", -1], ["RUDDER_RIGHT", "yaw", 1], ["TAIL_ROTOR_DECR", "yaw", -1], ["TAIL_ROTOR_INCR", "yaw", 1],
    ["COLLECTIVE_INCR", "n", 1], ["COLLECTIVE_DECR", "n", -1], ["THROTTLE_INCR", "n", 1], ["THROTTLE_DECR", "n", -1], ["INCREASE_THROTTLE", "n", 1], ["DECREASE_THROTTLE", "n", -1], ["CENTER_AILER_RUDDER", "stop", 1]];
  /** a real stick: kept away while it is on, and a big movement of it takes the computer out */
  const STICKS = ["AXIS_AILERONS_SET", "AXIS_ELEVATOR_SET", "AXIS_RUDDER_SET", "AXIS_CYCLIC_LATERAL_SET", "AXIS_CYCLIC_LONGITUDINAL_SET", "AXIS_COLLECTIVE_SET", "AXIS_TAIL_ROTOR_SET", "AXIS_THROTTLE_SET", "AXIS_LEFT_BRAKE_SET", "AXIS_RIGHT_BRAKE_SET"].slice(0, 8);
  /** ways to move a control, the first that answers is taken: [event, short word, its middle, its half-way]; "A:" = the value itself. Then what is read back, and which way counts as + there
   *  (the simulator's papers: aileron and pedals - = full left, elevator - = full down) */
  const WAYS = { x: { say: "ROLL", how: [["AXIS_CYCLIC_LATERAL_SET", "CYC", 0, 16383], ["AXIS_AILERONS_SET", "AIL", 0, 16383], ["A:AILERON POSITION", "VAL", 0, 1]], see: [["AILERON POSITION", "position"], ["YOKE X POSITION", "position"]] }, y: { say: "NOSE", how: [["AXIS_CYCLIC_LONGITUDINAL_SET", "CYC", 0, 16383], ["AXIS_ELEVATOR_SET", "ELE", 0, 16383], ["A:ELEVATOR POSITION", "VAL", 0, 1]], see: [["ELEVATOR POSITION", "position"], ["YOKE Y POSITION", "position"]] },
    p: { say: "TAIL", how: [["AXIS_RUDDER_SET", "RUD", 0, 16383], ["AXIS_TAIL_ROTOR_SET", "ROT", 8192, 8191], ["A:RUDDER PEDAL POSITION", "VAL", 0, 1]], see: [["RUDDER PEDAL POSITION", "position"], ["TAIL ROTOR PEDAL POSITION", "percent over 100"]] }, c: { say: "LIFT", how: [["AXIS_COLLECTIVE_SET", "COL", 0, 16383]], see: [["ROTOR COLLECTIVE BLADE PITCH PCT", "percent over 100"]] } };
  function wire(C) {
    const Q = { mode: "hand", P: null, found: null, why: "", n: 0, keys: {}, L: null, sent: {}, seen: {}, at: 0, t: 0, chk: null, tail: "", tn: 0 }, get = (n, u) => { try { const v = SimVar.GetSimVarValue(n, u); return typeof v === "number" && isFinite(v) ? v : v === true ? 1 : 0; } catch (e) { return 0; } }, L = (n) => get("L:BITGEN_" + n, "number"), put = (n, v) => { try { SimVar.SetSimVarValue("L:BITGEN_" + n, "number", v); } catch (e) { /* next time */ } };
    const call = function () { try { if (typeof Coherent !== "undefined") return Coherent.call.apply(Coherent, arguments); } catch (e) { /* not there */ } return null; };
    function send(how, v) { const raw = how[2] + how[3] * cl(v, -1, 1); if (/^A:/.test(how[0])) { try { SimVar.SetSimVarValue(how[0].slice(2), "position", raw); } catch (e) { /* not settable */ } return; } const k = Math.round(raw); Q.sent[how[0]] = k; call("TRIGGER_KEY_EVENT", how[0], true, k, 0, 0); }
    const FEET = (k) => /RUDDER_(LEFT|RIGHT)$|TAIL_ROTOR|^AXIS_RUDDER/.test(k);
    /* which keys are wishes now: all of them for the whole computer, only the pedals for the tail fan, all but the pedals when the tail fan is flown by hand */
    function take(on) { Q.took = on; KEYS.map((k) => k[0]).concat(STICKS).forEach((k) => call("INTERCEPT_KEY_EVENT", k, on && (on === "tail" ? FEET(k) : !(Q.hand && FEET(k))) ? 1 : 0)); }
    function hear(key, v1, v0) { if (Q.mode !== "fly" && Q.mode !== "check" && Q.tail !== "auto") return; if (Q.mode !== "fly" && Q.mode !== "check" && !FEET(key)) return; const now = Date.now(), K = KEYS.find((k) => k[0] === key); if (K) { if (K[1] === "stop") { Q.keys = {}; if (Q.P) { Q.P.vf = Q.P.vr = 0; } } else if (K[1] === "n") { if (now - (Q.lift || 0) > 240) { Q.lift = now; Q.n += K[2]; } } else Q.keys[K[1]] = { v: K[2], till: now + 420 }; return; }
      if (STICKS.indexOf(key) < 0) return; let v = typeof v0 === "number" ? v0 : v1; if (typeof v !== "number") return; if (v >= 2147483648) v -= 4294967296; if (Math.abs(v - Q.sent[key]) < 3) return; const W = way(); if (Q.tail === "auto" && W && W.how[0] === key) { const a = (v - W.how[2]) / W.how[3] * W.s; Q.ped = Math.abs(a) < 0.08 ? 0 : a; return; } if (Q.seen[key] == null) Q.seen[key] = v; else if (Math.abs(v - Q.seen[key]) > 6000) { if (Q.tail === "auto") { put("TAILMAN", 1); Q.why = "YOUR PEDALS"; } else off("YOUR STICK"); } }
    function ears() { if (!Q.L) { try { Q.L = RegisterViewListener("JS_LISTENER_KEYEVENT", () => { Coherent.on("keyIntercepted", hear); if (Q.took) take(Q.took); }); } catch (e) { Q.L = null; } } }
    function off(why) { if (Q.took) take(false); Q.tail = ""; Q.mode = "hand"; Q.why = why || ""; Q.P = null; Q.seen = {}; put("FC", 0); }
    /* on the ground: each control a little to one side, then to the other, and what came back */
    function look(t, ground) {
      const X = Q.chk || (Q.chk = { ax: Q.mode === "check" ? ["x", "y", "p", "c"] : ["p"], i: 0, h: 0, s: 0, t, f: {} }), k = X.ax[X.i], W = WAYS[k]; if (!k && Q.mode !== "check") { Q.chk = null; if (X.f.p) Q.pf = X.f.p; else { Q.tail = "no"; if (Q.took) take(false); } return; } if (!k) { const bad = ["x", "y", "p", "c"].filter((q) => !X.f[q]); Q.found = X.f; Q.chk = null; if (bad.length) { Q.half = Q.found; Q.found = null; off("NO ANSWER: " + bad.map((q) => WAYS[q].say).join(" ")); Q.mode = "no"; } else start(); return; }
      if (!ground) { if (Q.mode !== "check") { Q.chk = null; return; } off("LAND FIRST"); return; } const how = W.how[X.h], a = k === "c" ? 0.12 : 0.25, read = () => W.see.map((q) => get(q[0], q[1]));
      if (X.s === 0) { send(how, a); X.s = 1; X.t = t; } else if (X.s === 1 && t - X.t > 0.45) { X.a = read(); send(how, k === "c" ? 0 : -a); X.s = 2; X.t = t; } else if (X.s === 2 && t - X.t > 0.45) { const b = read(); send(how, 0); let g = 0; W.see.forEach((q, i) => { const d = X.a[i] - b[i]; if (!g && Math.abs(d) > (k === "c" ? 0.03 : 0.08)) g = d; }); if (g) { X.f[k] = { how, s: g > 0 ? 1 : -1 }; X.i++; X.h = 0; } else if (++X.h >= W.how.length) { X.i++; X.h = 0; } X.s = 0; }
    }
    /** how the tail fan is moved, once that is found out, and where its pedals stand now: + = the nose to the right */
    const way = () => (Q.found && Q.found.p) || Q.pf || null, pedal = () => cl(get(WAYS.p.see[0][0], WAYS.p.see[0][1]), -0.9, 0.9);
    const key = (k) => (Q.keys[k] && Q.keys[k].till > Date.now() ? Q.keys[k].v : 0);
    /** how it stands and moves, in metres and radians */
    function where(d) { const R = Math.PI / 180, h = d.hdgt * R, ve = get("VELOCITY WORLD X", "meters per second"), vn = get("VELOCITY WORLD Z", "meters per second"); return { pitch: d.pitch, bank: d.bank, hdg: h, nr: d.nr / 100, ground: get("SIM ON GROUND", "bool") > 0.5, agl: get("PLANE ALT ABOVE GROUND MINUS CG", "meters"), vs: get("VELOCITY WORLD Y", "meters per second"), vf: vn * Math.cos(h) + ve * Math.sin(h), vr: ve * Math.cos(h) - vn * Math.sin(h) }; }
    /** nobody flies with COMPUTER: the tail fan still goes by itself, unless its switch says by hand. The way to it is found out once, on the ground, with the rotor at full turns */
    function alone(d, t, dt) {
      if (Q.hand || Q.tail === "no" || d.nr < 90) { if (Q.tail === "auto") { if (Q.took) take(false); Q.tail = ""; if (get("SIM ON GROUND", "bool") > 0.5) send(way().how, 0); } return; }
      const f = way(); if (!f) { ears(); look(t, get("SIM ON GROUND", "bool") > 0.5); return; } if (Q.tail !== "auto") { ears(); Q.tail = "auto"; Q.seen = {}; Q.keys = {}; Q.ped = 0; Q.P = make(C); Q.P.I.p = Q.P.u.p = pedal(); take("tail"); }
      send(f.how, tail(Q.P, where(d), { yaw: key("yaw") || Q.ped || 0 }, dt) * f.s);
    }
    function start() { Q.mode = "fly"; Q.why = ""; Q.P = make(C); Q.P.n = L("FCN") + Q.n; if (!get("SIM ON GROUND", "bool")) { Q.P.land = false; if (C.tail) Q.P.I.p = Q.P.u.p = pedal(); Q.P.ci = Q.P.u.c = get("ROTOR COLLECTIVE BLADE PITCH PCT", "percent over 100"); Q.fresh = true; } }
    function step1(d) {
      const t = d.time, dt = t - Q.t; Q.t = t; const want = L("FC") > 0.5, hand = !!C.tail && L("TAILMAN") > 0.5; if (hand !== !!Q.hand) { Q.hand = hand; if (Q.mode === "fly" || Q.mode === "check") take(true); } if (want && (Q.mode === "hand" || Q.mode === "no")) { ears(); const g = get("SIM ON GROUND", "bool") > 0.5; if (!Q.found && !g) { off("LAND FIRST"); return; } Q.seen = {}; Q.keys = {}; take(true); if (g) { Q.mode = "check"; Q.chk = null; } else start(); } else if (!want && (Q.mode === "fly" || Q.mode === "check")) { off(""); return; }
      if (!(dt > 0) || dt > 1) return; if (Q.mode === "check") { look(t, get("SIM ON GROUND", "bool") > 0.5); return; } if (Q.mode !== "fly") { if (C.tail) alone(d, t, dt); return; }
      const s = where(d), h = s.hdg;
      if (Q.fresh) { Q.fresh = false; Q.P.alt = s.agl; Q.P.hdg = h; Q.P.vf = s.vf; Q.P.vr = s.vr; Q.P.last = { x: s.bank, y: s.pitch, p: s.hdg }; } if (Math.abs(s.bank) > 1.2 || Math.abs(s.pitch) > 1) { off("TOO STEEP"); return; }
      const u = step(Q.P, s, { x: key("x"), y: key("y"), yaw: key("yaw"), n: L("FCN") + Q.n }, dt); ["x", "y", "p", "c"].forEach((k) => { const f = Q.found[k]; if (k === "p" && Q.hand) { Q.P.I.p = Q.P.u.p = pedal(); Q.P.hdg = h; return; } send(f.how, u[k] * (k === "c" ? 1 : f.s)); }); d.fcalt = Q.P.land ? 0 : Q.P.alt;
    }
    /** for the screen: what it does, and what it found out about the controls (a picture of it says what went wrong) */
    function say() { const f = Q.found || Q.half; return { mode: Q.mode, why: Q.why, found: f ? ["x", "y", "p", "c"].map((k) => WAYS[k].say + " " + (f[k] ? f[k].how[1] + (f[k].s < 0 ? "-" : "+") : "??")).join("  ") : "", tail: C.tail ? (Q.hand ? "HAND" : Q.mode === "fly" || Q.tail === "auto" ? "AUTO" : Q.tail === "no" ? "NO LINK" : "WAITS") : "" }; }
    return { step: step1, say, off, Q };
  }
  const api = { make, step, tail, wire, KEYS, WAYS }; if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PPHeliPilot = api;
})(typeof window !== "undefined" ? window : globalThis);
