/* bitGen Studio — ext/pushpulldock/ppaeroavio.js (3.554.0): THE RADIOS, SWITCHES AND BREAKERS AT WORK in ▶ Fly (window.PPAeroAvio). What they are and how they look: ppradios.js.
 * Tim (26 Dec, verbatim): "this is the interior panel layout for the tb10, can we add the radio panels, breaker panels and make the yoke and pedals look like the pictures"
 *
 *   begin(Z)          a flight starts: the master on, the radios on the stations of the field
 *   tick(Z, d, dt)    after ppaeroflight.read(): puts what is tuned, switched and out into d for the instruments, and takes the current from what has none
 *   press(Z, r, q)    r = what PPGauges.value() gave for a click {sys | knob | act}; q = {n steps, big} for a knob -> what to say, "" or null (not for here)
 *   lit(Z)            the lights that burn: switched on, with their breaker in and the master on
 *   card(Z, p, fly)   📻 the stations round the field, with a button that tunes them */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports, R = () => (node ? require("./ppradios.js") : root.PPRadios), LIT = ["land", "strobe", "nav", "beacon"], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MHZ = (v, n) => v.toFixed(n || 2);
  const has = (Z, k) => Z.panel.items.some((i) => i.k === k), radios = (Z) => ["navcom", "adfr", "dme", "xpdr", "cdi", "adf"].some((k) => has(Z, k));
  function begin(Z) { Z.av = R().start(); Z.oil = { t: 0.25, p: 0, fp: 0, v: 12.6 }; LIT.forEach((k) => { Z.av.sw[k] = Z.o.lit[k] ? 1 : 0; }); }
  function lit(Z) { const o = {}; LIT.forEach((k) => { o[k] = !!Z.o.lit[k] && R().live(Z.av, k); }); return o; }
  function tick(Z, d, dt) {
    const a = Z.av, F = Z.F, q = Z.oil, c = F.ctl, run = d.engine && d.rpm > (d.jet ? 0.15 : 400), k = d.rpmmax ? clamp(d.rpm / d.rpmmax, 0, 1.1) : 0, go = (n, to, s) => { q[n] += (to - q[n]) * Math.min(1, dt * s); }; LIT.forEach((n) => { a.sw[n] = Z.o.lit[n] ? 1 : 0; });
    go("t", run ? 0.42 + 0.2 * k : 0.15, 0.03); go("p", run ? 0.35 + 0.3 * Math.min(1, k * 1.4) : 0, 3); go("fp", run && !F.dry ? 0.55 : a.sw.pump && R().live(a, "pump") && !F.dry ? 0.5 : 0, 4); go("v", a.alt && !a.cb.alt && run ? 14.1 : 12.3, 2);
    F.dead = R().live(a, "flaps") ? null : { flap: true };
    d.reg = (Z.S.paint && Z.S.paint.on && Z.S.paint.reg) || ""; d.av = a; d.nv = R().nav(a, F.pos, d.hdg); d.oil = q; d.hold = !!Z.hold; d.carb = c.carb || 0; d.mix = c.mix == null ? 1 : c.mix; return d;
  }
  /** 3.555.0: the fuel selector: turned; and what it says when an engine stops for want of fuel */
  const SIDE = { l: "LEFT", r: "RIGHT", off: "OFF" }; function turn(Z, to) { if (Z.F.ctl.sel === to) return ""; Z.F.ctl.sel = to; const t = Z.F.tank; return "Fuel " + SIDE[to] + (to === "off" ? ": the engine stops when the pipes are empty" : t ? ", " + Math.round(t[to === "r" ? 1 : 0] * 100) + " % in that tank" : ""); }
  function thirst(Z) { const s = Z.F.ctl.sel, t = Z.F.tank; if (!s || !t) return ""; if (s === "off") return "The fuel selector is on OFF"; const o = t[s === "r" ? 0 : 1]; return "The " + SIDE[s].toLowerCase() + " tank is empty" + (o > 0.01 ? ": fuel selector to " + SIDE[s === "r" ? "l" : "r"] : ", and so is the other one"); }
  /** the wing one does not take from gets heavy: told once each time */
  function uneven(Z) { const s = Z.F.ctl.sel, t = Z.F.tank; if (!t || !s || s === "off") return ""; const kg = (t[0] - t[1]) * Z.M.fuel / 2; if (Math.abs(kg) < 11 || (s === "l") === (kg > 0)) { if (Math.abs(kg) < 8) Z.uneven = false; return ""; } if (Z.uneven) return ""; Z.uneven = true; return "The " + (kg > 0 ? "left" : "right") + " wing is " + Math.round(Math.abs(kg)) + " kg heavier: time to change the tank"; }
  const NAME = { com: "COM ", nv: "NAV " }, CB = (n) => (R().CB.find((q) => q[0] === n) || [n, n])[1];
  const who = (of, f) => { const S = R().STATIONS, L = of === "adf" ? [S.ndb] : of === "nv" ? [S.ils, S.vor] : [], s = L.find((q) => Math.abs(q.f - f) < 0.004); return s ? " · " + s.name : ""; };
  function press(Z, r, q) {
    const a = Z.av; if (!r) return null; if (r.act === "hold") return "hold"; const o = r.sys || r.knob; if (!o) return null; const op = Object.assign({}, o); if (r.knob) op.d = (q && q.n ? q.n : 1) * (q && q.big ? o.big : o.small); if (op.op === "timer") op.t = Z.F.t;
    if (op.op === "sw" && LIT.includes(op.n)) { Z.o.lit[op.n] = !Z.o.lit[op.n]; a.sw[op.n] = Z.o.lit[op.n] ? 1 : 0; return { lights: op.n, say: R().SW.find((v) => v[0] === op.n)[1] + (a.sw[op.n] ? " on" : " off") + (a.sw[op.n] && !R().live(a, op.n) ? ", but no current: " + (a.master ? "its breaker is out" : "the master is off") : "") }; }
    if (!R().act(a, op)) return { say: "No current: " + (a.master ? "its breaker is out" : "the master is off") };
    switch (op.op) {
      case "sw": return { say: R().SW.find((v) => v[0] === op.n)[1] + (a.sw[op.n] ? " on" : " off") }; case "master": return { say: a.master ? "Master on" : "Master off: radios, lights and flaps have no current. The engine runs on" }; case "alt": return { say: "Alternator " + (a.alt ? "on" : "off: the battery alone") };
      case "cb": return { say: "Breaker " + CB(op.n) + (a.cb[op.n] ? " pulled" : " pushed in") }; case "swap": { const l = op.of === "adf" ? a.adf : a[op.of][op.n]; return { say: (op.of === "adf" ? "ADF " + l[0] : NAME[op.of] + (op.n + 1) + " " + MHZ(l[0])) + who(op.of, l[0]) }; }
      case "tune": { const l = op.of === "adf" ? a.adf : a[op.of][op.n]; return { say: (op.of === "adf" ? "ADF standby " + l[1] : NAME[op.of] + (op.n + 1) + " standby " + MHZ(l[1], op.of === "com" ? 3 : 2)) + who(op.of, l[1]) }; } case "obs": return { say: "NAV " + (op.n + 1) + " course " + ("00" + Math.round(a.obs[op.n])).slice(-3) + "°" }; case "code": return { say: "Transponder " + ("000" + a.code).slice(-4) }; case "mode": return { say: "Transponder " + ["off", "standby", "on, with height"][a.mode] }; case "timer": return { say: "Clock from 0" }; default: return { say: "" };
    }
  }
  /** what a click does, for the tip under the pointer */
  function tip(r) { if (!r) return ""; if (r.act) return "Hold height, heading and speed"; if (r.knob) return r.knob.op === "obs" ? "Course: turn the wheel (Shift = 10°)" : "Turn the wheel over it, or drag up and down; Shift = the big steps"; const o = r.sys; return !o ? "" : o.op === "swap" ? "Swap standby and active" : o.op === "cb" ? "Breaker " + CB(o.n) : ""; }
  function card(Z, p, el, btn, say) {
    const S = R().STATIONS, a = Z.av, row = (t, f, go, id) => { const r = el("div"); r.style.cssText = "display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;margin:4px 0"; const b = btn(go[0], go[1], "", id); r.append(el("span", "", t), el("b", "", f), b); p.append(r); }, up = (t) => { say(t, 4); };
    p.append(el("b", "t", "Stations round the field")); row(S.ils.name, MHZ(S.ils.f), ["on NAV 1", () => { a.nv[0][0] = S.ils.f; up("NAV 1 " + MHZ(S.ils.f) + ": keep both needles in the middle"); }], "tune-ils"); row(S.vor.name, MHZ(S.vor.f), ["on NAV 2", () => { a.nv[1][0] = S.vor.f; up("NAV 2 " + MHZ(S.vor.f)); }], "tune-vor"); row(S.ndb.name, String(S.ndb.f), ["on the ADF", () => { a.adf[0] = S.ndb.f; up("ADF " + S.ndb.f + ": the green needle points at it"); }], "tune-ndb");
    p.append(el("div", "", "In the cockpit: turn the mouse wheel over a radio's knob (Shift = the big steps), click ↔ to swap. DME shows the distance to what NAV 1 is on. Nobody answers on COM: there is no radio traffic."));
  }
  const api = { turn, thirst, uneven, SIDE, begin, tick, lit, press, tip, card, radios, has, LIT }; if (node) module.exports = api; if (root && typeof root === "object") root.PPAeroAvio = api;
})(typeof window !== "undefined" ? window : globalThis);
