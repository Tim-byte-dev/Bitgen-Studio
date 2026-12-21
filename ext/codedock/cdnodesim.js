/* ext/codedock/cdnodesim.js — 3.494.0: ▶ SIMULATE a 🧩 node graph in the page (window.H3NodeSim; pure - Node tests require it).
 * Tim (21 Dec, agreed): "a simulate button" - the GRAPH runs (not the real chip): the same rules as the C++ that ⚙ Make the code writes
 * (ext/codedock/cdnodes.js) - one thread; ▶ On start once, then loop() again and again; ⏸ Wait blocks everything; ⏱ timers by millis();
 * ⚡ polling sees an edge on its next pass, an interrupt only sets a flag that loop() handles (30 ms debounce); whole numbers are whole,
 * decimals print with 2 places, true / false print 1 / 0; 💾 flash survives ⏻ a power cycle, the rest starts again.
 *   create(graph, P) -> sim:
 *     sim.run(ms)            - the virtual clock moves on ms (each loop() pass with nothing blocking costs 1 ms)
 *     sim.set(nodeId, what, v) - an input: a button (pressed true / false), a pot (0 - 4095), an accelerometer (x / y / z in g),
 *                              the screen's touch ({ x, y } or null)
 *     sim.out                - what the parts show: { [nodeId]: { on, level } LED / relay / transistor, rgb [r, g, b], serial [{ t, text }],
 *                              screens { [id]: { w, h, ops } }, flash {key: v}, vars {name: v} }
 *     sim.hot                - the order wires that ran since the last take(): take() -> [link index]
 *     sim.stuck              - a loop that never lets time pass (the real chip would hang there) -> its message; sim.warn - a While busy 5 s+
 *     sim.power()            - ⏻ off and on: RAM again, flash kept
 * Wi-Fi, Bluetooth and real sensors are not here - a node like that would be a stand-in. */
(function (root) {
  "use strict";
  const N = () => root.H3Nodes || (typeof require === "function" ? require("./cdnodes.js") : null);
  const STUCK = 200000;   // node steps in one pass with no time passing = a While that never ends

  function create(graph, P, keepFlash) {
    const g = JSON.parse(JSON.stringify(graph)), Nn = N();
    const byId = new Map(g.nodes.map((n) => [n.id, n]));
    const into = (id, port) => g.links.find((l) => l.to.node === id && l.to.port === port) || null;
    const outIx = (id, port) => g.links.findIndex((l) => l.from.node === id && l.from.port === port);
    const prop = (n, k) => Nn.propOf(n, k);
    const order = [...g.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
    const sim = { now: 0, out: {}, hot: [], stuck: "", flash: Object.assign({}, keepFlash || {}) };
    const S = { vars: {}, idx: {}, inputs: {}, last: {}, flags: {}, deb: {}, timers: {}, pins: {} };
    const dev = (n, port) => { const l = into(n.id, port || "dev"); return l ? byId.get(l.from.node) : null; };

    /* ---- C++ types: which values are decimals (for printing), which variables are whole */
    const vtype = (n) => ({ "whole number": "i", decimal: "f", "true / false": "b", text: "s" }[prop(n, "type")] || "i");
    function kindOf(n, port) {
      switch (n.type) {
        case "var": return vtype(n);
        case "math": { const op = prop(n, "op"); return op === "÷" || op === "min" || op === "max" ? "f" : kindIn(n, "a") === "f" || kindIn(n, "b") === "f" ? "f" : "i"; }
        case "accel": case "load": return "f";
        case "compare": case "logic": case "truth": case "button": return "b";
        case "lcd": return port === "touched" ? "b" : "i";
        case "textc": case "join": return "s";
        default: return "i";
      }
    }
    function kindIn(n, port) { const l = into(n.id, port); if (!l) { const v = prop(n, port); return typeof v === "number" && !Number.isInteger(v) ? "f" : "i"; } return kindOf(byId.get(l.from.node), l.from.port); }
    const text = (v, k) => (typeof v === "boolean" ? (v ? "1" : "0") : typeof v === "string" ? v : k === "f" ? Number(v).toFixed(2) : String(Math.trunc(v)));

    /* ---- values */
    function val(n, port, want) {
      const l = into(n.id, port);
      let v, k;
      if (!l) {
        const t = Nn.TYPES[n.type], pr = t && t.props.find((p) => p.id === port), pv = prop(n, port);
        if (!pr) v = want === "text" ? "" : want === "bool" ? false : 0;
        else if (pr.kind === "text") v = want === "num" ? Number(pv) || 0 : String(pv);
        else if (pr.kind === "select") v = pv === "true" ? true : pv === "false" ? false : pv;
        else v = Number(pv) || 0;
        k = typeof v === "number" && !Number.isInteger(v) ? "f" : "i";
      } else { const src = byId.get(l.from.node); v = expr(src, l.from.port); k = kindOf(src, l.from.port); }
      if (want === "text") return typeof v === "string" ? v : text(v, k);
      if (want === "bool") return typeof v === "string" ? v.length > 0 : !!v;
      if (want === "num") return typeof v === "boolean" ? (v ? 1 : 0) : typeof v === "string" ? Number(v) || 0 : v;
      return v;
    }
    const L = (x) => Math.trunc(x);   // C++ long
    function expr(n, port) {
      const I = S.inputs[n.id] || {};
      switch (n.type) {
        case "var": return S.vars[n.id];
        case "number": return Number(prop(n, "value")) || 0;
        case "textc": return String(prop(n, "value"));
        case "truth": return prop(n, "value") === "true";
        case "compare": { const a = val(n, "a", "num"), b = val(n, "b", "num"); switch (prop(n, "op")) { case ">": return a > b; case ">=": return a >= b; case "<": return a < b; case "<=": return a <= b; case "==": return a === b; default: return a !== b; } }
        case "math": { const a = val(n, "a", "num"), b = val(n, "b", "num"), op = prop(n, "op"), whole = kindOf(n) === "i";
          const r = op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : op === "÷" ? (b !== 0 ? a / b : 0) : op === "remainder" ? L(a) % (L(b) || 1) : op === "min" ? Math.min(a, b) : Math.max(a, b);
          return whole && op !== "÷" ? L(r) : r; }
        case "logic": { const a = val(n, "a", "bool"), op = prop(n, "op"); return op === "not a" ? !a : op === "or" ? a || val(n, "b", "bool") : a && val(n, "b", "bool"); }
        case "map": { const x = L(val(n, "value", "num")), il = +prop(n, "inLo"), ih = +prop(n, "inHi"), ol = +prop(n, "outLo"), oh = +prop(n, "outHi"); return ih === il ? ol : L((x - il) * (oh - ol) / (ih - il) + ol); }
        case "join": return val(n, "a", "text") + val(n, "b", "text");
        case "millis": return Math.floor(sim.now);
        case "random": { const lo = L(+prop(n, "lo")), hi = L(+prop(n, "hi")); return hi <= lo ? lo : lo + Math.floor(Math.random() * (hi - lo)); }
        case "load": { const k = String(prop(n, "key")); return k in sim.flash ? sim.flash[k] : Number(prop(n, "def")) || 0; }
        case "button": return !!I.pressed;
        case "pot": { const v = I.value == null ? 2048 : I.value; return port === "pct" ? L(v * 100 / 4095) : v; }
        case "accel": { const v = I[port]; return v == null ? (port === "z" ? 1 : 0) : v; }
        case "lcd": { const t = I.touch; return port === "touched" ? !!t : t ? (port === "tx" ? t.x : t.y) : 0; }
        case "repeat": return S.idx[n.id] || 0;
        default: return 0;
      }
    }

    /* ---- the parts */
    const part = (id) => (sim.out[id] = sim.out[id] || {});
    function setOn(d, how) {
      const o = part(d.id), now = !!o.on;
      o.on = how === "toggle" ? !now : !!how; o.level = o.on ? 255 : 0;
    }
    function screen(d) {
      const rot = parseInt(prop(d, "rot"), 10) || 0, land = rot % 2 === 1;
      sim.out.screens = sim.out.screens || {};
      return (sim.out.screens[d.id] = sim.out.screens[d.id] || { w: land ? 320 : 240, h: land ? 240 : 320, ops: [] });
    }
    function begin() {
      for (const n of order) {
        if (n.type === "relay" || n.type === "transistor" || n.type === "led") part(n.id).on = false, part(n.id).level = 0;
        if (n.type === "lcd") { const s = screen(n); s.ops = [{ fill: "black" }]; }
        if (n.type === "var") { const t = vtype(n), iv = prop(n, "init"); S.vars[n.id] = t === "s" ? String(iv) : t === "b" ? /^(true|1|yes|on)$/i.test(String(iv)) : t === "f" ? Number(iv) || 0 : L(Number(iv) || 0); }
      }
      sim.out.serial = [];
    }

    /* ---- running: each node is a generator step (a ⏸ Wait yields the time it takes) */
    let steps = 0;
    function* chain(n, port) {
      const i = outIx(n.id, port); if (i < 0) return;
      sim.hot.push(i);
      const next = byId.get(g.links[i].to.node); if (next) yield* node(next);
    }
    function* node(n) {
      if (++steps > STUCK) throw new Error("stuck");
      switch (n.type) {
        case "if": if (val(n, "cond", "bool")) yield* chain(n, "yes"); else yield* chain(n, "no"); yield* chain(n, "after"); return;
        case "repeat": { const times = L(val(n, "n", "num")); for (let i = 0; i < times; i++) { S.idx[n.id] = i; yield* chain(n, "each"); } yield* chain(n, "after"); return; }
        case "while": { const t0 = sim.now; while (val(n, "cond", "bool")) { yield* chain(n, "each"); yield { wait: 1 }; if (sim.now - t0 > 5000 && !sim.warn) sim.warn = "A 🔁 While has run for 5 s - nothing else runs meanwhile (the real chip is busy in it too)."; } yield* chain(n, "after"); return; }
        case "wait": yield { wait: Math.max(0, val(n, "ms", "num")) }; break;
        case "set": { const v = dev(n, "var"); if (v && v.type === "var") { const t = vtype(v), m = prop(n, "mode"); let x = val(n, "value", t === "s" ? "text" : t === "b" ? "bool" : "num");
          if (m === "add") x = S.vars[v.id] + x; else if (m === "subtract") x = S.vars[v.id] - x;
          S.vars[v.id] = t === "i" ? L(x) : t === "b" ? !!x : x; } break; }
        case "save": sim.flash[String(prop(n, "key"))] = val(n, "value", "num"); break;
        case "print": sim.out.serial.push({ t: Math.floor(sim.now), text: val(n, "value", "text") }); if (sim.out.serial.length > 400) sim.out.serial.splice(0, sim.out.serial.length - 400); break;
        case "rgb": sim.out.rgb = ["r", "g", "b"].map((k) => Math.max(0, Math.min(255, L(val(n, k, "num"))))); break;
        case "onoff": { const d = dev(n); if (d) { const how = into(n.id, "on") ? val(n, "on", "bool") : prop(n, "on") === "on" ? true : prop(n, "on") === "off" ? false : "toggle"; setOn(d, how); } break; }
        case "level": { const d = dev(n); if (d) { const lv = Math.max(0, Math.min(255, L(val(n, "level", "num")))); const o = part(d.id); o.level = lv; o.on = lv > 0; } break; }
        case "scrText": { const d = dev(n); if (d && d.type === "lcd") { const sc = screen(d); sc.ops.push({ text: val(n, "text", "text"), x: +prop(n, "x"), y: +prop(n, "y"), size: +prop(n, "size") || 1, colour: prop(n, "colour"), bg: prop(n, "bg") }); if (sc.ops.length > 300) sc.ops = [sc.ops[0], ...sc.ops.slice(-250)]; } break; }
        case "scrFill": { const d = dev(n); if (d && d.type === "lcd") { const s = screen(d); s.ops = [{ fill: prop(n, "colour") }]; } break; }
      }
      yield* chain(n, "then");
    }
    // one loop() pass, in the order the code has them (by place on the board, top to bottom)
    function* pass() {
      for (const n of order) {
        if (n.type === "loop") yield* chain(n, "then");
        else if (n.type === "timer") { const ms = Math.max(1, +prop(n, "ms") || 1); if (sim.now - (S.timers[n.id] || 0) >= ms) { S.timers[n.id] = sim.now; yield* chain(n, "then"); } }
        else if (n.type === "change") {
          const d = dev(n); if (!d) continue;
          const edge = prop(n, "edge");
          if (prop(n, "how") === "interrupt" && d.type === "button") {
            if (S.flags[n.id]) { S.flags[n.id] = false; if (sim.now - (S.deb[n.id] || -1e9) > 30) { S.deb[n.id] = sim.now; yield* chain(n, "then"); } }
          } else {
            const now = d.type === "lcd" ? !!(S.inputs[d.id] || {}).touch : !!(S.inputs[d.id] || {}).pressed;
            if (now !== !!S.last[n.id]) { S.last[n.id] = now; if (edge === "both" || (edge === "pressed" ? now : !now)) yield* chain(n, "then"); }
          }
        }
      }
    }
    // the program: setup() once, then passes for ever; each pass costs 1 ms if nothing in it waited
    function* program() {
      begin();
      for (const n of order) if (n.type === "start") yield* chain(n, "then");
      for (;;) { const t0 = sim.now; yield* pass(); if (sim.now === t0) yield { wait: 1, pass: true }; }
    }
    let it = program(), waitLeft = 0;
    sim.run = (ms) => {
      if (sim.stuck) return sim;
      const until = sim.now + Math.max(0, ms);
      let guard = 0;
      while (sim.now < until && guard++ < 200000) {
        if (waitLeft > 0) { const d = Math.min(waitLeft, until - sim.now); sim.now += d; waitLeft -= d; if (waitLeft > 0) break; continue; }
        steps = 0;
        let r;
        try { r = it.next(); } catch (e) { if (String(e.message) === "stuck") { sim.stuck = "A loop never lets go (a 🔁 While whose test stays true with nothing changing it) - the real chip would hang here."; return sim; } throw e; }
        if (r.done) break;
        if (r.value && r.value.wait != null) waitLeft = r.value.wait;
      }
      return sim;
    };
    sim.set = (id, what, v) => {
      const n = byId.get(id); if (!n) return sim;
      const I = (S.inputs[id] = S.inputs[id] || {}), before = I[what];
      I[what] = v;
      // an interrupt sees the edge at once, whatever the program is doing (a Wait too)
      if (n.type === "button" && what === "pressed" && !!before !== !!v) for (const c of g.nodes) {
        if (c.type !== "change" || prop(c, "how") !== "interrupt") continue;
        const d = dev(c); if (!d || d.id !== id) continue;
        const e = prop(c, "edge"); if (e === "both" || (e === "pressed" ? v : !v)) S.flags[c.id] = true;
      }
      return sim;
    };
    sim.take = () => { const h = [...new Set(sim.hot)]; sim.hot.length = 0; return h; };
    Object.defineProperty(sim, "vars", { get: () => { const o = {}; for (const n of g.nodes) if (n.type === "var") o[String(prop(n, "name"))] = S.vars[n.id]; return o; } });
    sim.power = () => create(graph, P, sim.flash);
    sim.graph = g;
    return sim;
  }
  root.H3NodeSim = { create };
  if (typeof module !== "undefined" && module.exports) module.exports = root.H3NodeSim;
})(typeof window !== "undefined" ? window : globalThis);
