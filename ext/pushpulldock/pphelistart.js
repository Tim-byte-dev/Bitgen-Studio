/* bitGen Studio — ext/pushpulldock/pphelistart.js (3.598.0): STARTING AND STOPPING THE ENGINES OF A DRAWN HELICOPTER IN THE FLIGHT SIMULATOR (window.PPHeliStart; the first half is pure, all of it
 * goes into the simulator as text with the screens).
 * Tim (1 Jan 2027, verbatim): "how do i start the engine?" - his picture: engine 1 turned by its starter at N1 20, no flame, the simulator's own start waiting for ever.
 *   make(n)          n = how many engines -> Q
 *   step(Q, s)       s = {t, ask: 0 | 1 start | 2 stop, ground, bat, brake, clutch, gov, sel, nr, E: [{n1, fire, st, valve, pump, press, mix, cond, ign, thr}]} -> what to do now:
 *                    [["K", event, value, …] | ["A", simulator value, unit, value]]. It only touches what does not stand right yet, and gives the simulator's own start the first word.
 *   say(Q)           for the engine screen: {mode: "" | "start" | "stop" | "fail", n, rows: [[word, right?]]}: a picture of it tells what is missing
 *   wire(C)          in the simulator: step(d) reads, acts, resets L:BITGEN_START (1 = the ENGINES button asks for a start, 2 = for a stop) */
(function (root) {
  "use strict";
  const make = (n) => ({ n: Math.max(1, n || 1), mode: "", t0: 0, last: {}, tries: {}, hot: [], turn: 0, seen: [], cold: [], now: 0, rows: [], full: false });
  const FLAME = 15, AWAY = 50, LONG = 100;
  function step(Q, s) {
    const out = [], E = s.E.slice(0, Q.n), lit = E.every((e) => e.fire), K = (...c) => out.push(["K", ...c]), now = (k, sec) => { if (Q.last[k] != null && s.t - Q.last[k] < sec) return false; Q.last[k] = s.t; Q.tries[k] = (Q.tries[k] || 0) + 1; return true; };
    const go = (m) => { Q.mode = m; Q.t0 = s.t; Q.last = {}; Q.tries = {}; Q.hot = []; Q.turn = s.t; Q.full = false; Q.cold = []; };
    if (s.ask === 2) go("stop"); else if (s.ask === 1 && !lit) go("start"); else if ((Q.mode === "" || Q.mode === "fail") && s.ground && E.some((e) => e.st && !e.fire) && s.t - Q.t0 > 3) go("start");   // the simulator's own start (Ctrl+E) is helped too
    Q.now = Math.max(0, E.findIndex((e) => !e.fire));
    if (Q.mode === "start") {
      if (!s.bat && now("bat", 2)) K("TOGGLE_MASTER_BATTERY", 1); if (s.brake > 0.02 && now("brake", 2)) K("ROTOR_BRAKE_OFF"); if (!s.clutch && now("clutch", 2)) K("ROTOR_CLUTCH_SWITCH_SET", 1); if (!s.gov && now("gov", 3)) K("ROTOR_GOV_SWITCH_SET", 1, 0); if (!s.sel && now("sel", 3)) K("FUEL_SELECTOR_ALL");
      E.forEach((e, i) => {
        const n = i + 1; if (!e.valve && now("valve" + n, 1.5)) K("SET_FUEL_VALVE_ENG" + n, 1); if (!e.pump && (Q.tries["pump" + n] || 0) < 2 && now("pump" + n, 4)) K("TOGGLE_ELECT_FUEL_PUMP" + n); if (e.mix < 0.9 && now("mix" + n, 2)) K("MIXTURE" + n + "_RICH"); if (e.cond < 2 && now("cond" + n, 2)) K("CONDITION_LEVER_" + n + "_SET", 2);
        if (!e.fire && e.ign < 2 && now("ign" + n, 2)) { K("TURBINE_IGNITION_SWITCH_SET" + n, 2); out.push(["A", "TURB ENG IGNITION SWITCH EX1:" + n, "enum", 2]); } if (n < 3 && e.thr < 0.05 && !e.fire && now("thr" + n, 2)) K("HELICOPTER_THROTTLE" + n + "_SET", 4900);
        if (e.fire) { Q.hot[i] = null; if (e.st && e.n1 >= AWAY && now("off" + n, 3) && Q.tries["off" + n] > 1) K("SET_STARTER" + n + "_HELD", 0); return; }
        if (i !== Q.now) return; if (Q.was !== i) { Q.was = i; Q.turn = s.t; }
        /* turned by the starter and no flame: a moment for the simulator, then it is lit by hand */
        if (e.n1 >= FLAME) { if (Q.hot[i] == null) Q.hot[i] = s.t; if (s.t - Q.hot[i] > 3 && now("fire" + n, 0.5)) out.push(["A", "GENERAL ENG COMBUSTION:" + n, "bool", 1]); } else if (!e.st && s.t - Q.turn > 2.5 && now("st" + n, 3)) { if (Q.tries["st" + n] % 2) K("TOGGLE_STARTER" + n); else K("SET_STARTER" + n + "_HELD", 1); }
      });
      if (lit && E.every((e) => e.n1 >= AWAY)) { if (E.some((e) => e.thr < 0.95)) { if (now("full", 2)) K("HELICOPTER_THROTTLE_FULL"); } else Q.full = true; if (s.nr > 92) go(""); } if (Q.mode === "start" && s.t - Q.t0 > LONG) { const l = lit; Q.mode = l ? "" : "fail"; Q.t0 = s.t; }
    } else if (Q.mode === "stop") {
      if (now("cut", 30)) K("HELICOPTER_THROTTLE_CUT"); E.forEach((e, i) => { const n = i + 1; if (e.ign > 0 && now("ign" + n, 2)) { K("TURBINE_IGNITION_SWITCH_SET" + n, 0); out.push(["A", "TURB ENG IGNITION SWITCH EX1:" + n, "enum", 0]); } if (e.st && now("st" + n, 2)) K("SET_STARTER" + n + "_HELD", 0); if (e.cond > 0 && now("cond" + n, 2)) K("CONDITION_LEVER_" + n + "_SET", 0); if (e.valve && now("valve" + n, 2)) K("SET_FUEL_VALVE_ENG" + n, 0); if (e.fire && s.t - Q.t0 > 3 && now("fire" + n, 0.5)) out.push(["A", "GENERAL ENG COMBUSTION:" + n, "bool", 0]); });
      if (s.t - Q.t0 > 2 && (!E.some((e) => e.fire || e.st) || s.t - Q.t0 > 20)) go("");
    } else E.forEach((e, i) => { /* stopped with the simulator's own keys: its fuel valve was open and is shut, so the flame goes out too. Only on the ground, and only where the valve was seen to answer */
      if (e.valve && e.fire) { Q.seen[i] = true; Q.cold[i] = null; } else if (!e.fire) Q.seen[i] = false; else if (Q.seen[i] && s.ground && !e.valve) { if (Q.cold[i] == null) Q.cold[i] = s.t; if (s.t - Q.cold[i] > 3 && now("fire" + i, 0.5)) out.push(["A", "GENERAL ENG COMBUSTION:" + (i + 1), "bool", 0]); } else Q.cold[i] = null; });
    const e = E[Q.now] || {}; Q.rows = [["BATTERY", !!s.bat], ["FUEL VALVE", !!e.valve], ["FUEL PUMP", !!e.pump], ["FUEL PRESS", e.press > 0], ["LEVER", e.cond >= 2 || e.mix >= 0.9], ["IGNITION", e.ign > 0], ["STARTER", !!e.st || e.fire], ["FLAME", !!e.fire]]; return out;
  }
  const say = (Q) => ({ mode: Q.mode, n: Q.now + 1, rows: Q.rows });
  function wire(C) {
    const Q = make(C && C.n), get = (n, u) => { try { const v = SimVar.GetSimVarValue(n, u); return typeof v === "number" && isFinite(v) ? v : v === true ? 1 : 0; } catch (e) { return 0; } }, set = (n, u, v) => { try { SimVar.SetSimVarValue(n, u, v); } catch (e) { /* not settable here */ } };
    const key = (n, a, b) => { if (b != null) { try { Coherent.call("TRIGGER_KEY_EVENT", n, true, a, b, 0); return; } catch (e) { /* the plain way */ } } set("K:" + n, "number", a || 0); };
    return { Q, say: () => say(Q), step: (d) => {
      const ask = Math.round(get("L:BITGEN_START", "number")); if (ask) set("L:BITGEN_START", "number", 0); if (!ask && Q.look != null && d.time >= Q.look && d.time - Q.look < 0.2) return; Q.look = d.time;
      const E = []; for (let i = 1; i <= Q.n; i++) E.push({ n1: get("TURB ENG N1:" + i, "percent"), fire: get("GENERAL ENG COMBUSTION:" + i, "bool") > 0.5, st: get("GENERAL ENG STARTER:" + i, "bool") > 0.5, valve: get("GENERAL ENG FUEL VALVE:" + i, "bool") > 0.5, pump: get("GENERAL ENG FUEL PUMP ON:" + i, "bool") > 0.5 || get("GENERAL ENG FUEL PUMP SWITCH:" + i, "bool") > 0.5, press: get("GENERAL ENG FUEL PRESSURE:" + i, "psi"), mix: get("GENERAL ENG MIXTURE LEVER POSITION:" + i, "percent over 100"), cond: get("TURB ENG CONDITION LEVER POSITION:" + i, "enum"), ign: get("TURB ENG IGNITION SWITCH EX1:" + i, "enum"), thr: get("GENERAL ENG THROTTLE LEVER POSITION:" + i, "percent over 100") });
      step(Q, { t: d.time, ask, ground: get("SIM ON GROUND", "bool") > 0.5, bat: get("ELECTRICAL MASTER BATTERY:1", "bool") > 0.5, brake: get("ROTOR BRAKE HANDLE POS", "percent over 100"), clutch: get("ROTOR CLUTCH SWITCH POS", "bool") > 0.5, gov: get("ROTOR GOV SWITCH POS:1", "bool") > 0.5, sel: get("FUEL TANK SELECTOR:1", "enum"), nr: d.nr, E }).forEach((c) => { if (c[0] === "K") key(c[1], c[2], c[3]); else set(c[1], c[2], c[3]); });
    } };
  }
  const api = { make, step, say, wire }; if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PPHeliStart = api;
})(typeof window !== "undefined" ? window : globalThis);
