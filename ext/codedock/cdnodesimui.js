/* ext/codedock/cdnodesimui.js — 3.494.0: ▶ SIMULATE in the 🧩 node editor (window.H3NodeSimUi). The graph runs in the page (H3NodeSim -
 * cdnodesim.js) on a virtual clock; the right-hand side becomes the BENCH: ▶ / ⏸, speed, ⟲ restart, ⏻ power cycle (flash kept), the
 * parts - LEDs that glow (PWM too), buttons you hold down, a pot's slider, the accelerometer's x / y / z, relays and transistors ON / OFF
 * (a load spins), the touch screen drawn (click it = a touch), the board's RGB LED - the Serial lines, the variables and the flash.
 * On the board: the order traces light as they run, an LED node glows, ON on a relay / transistor. A change to the graph restarts it.
 * Tim (21 Dec): "a simulate button" - agreed: the GRAPH is run, not the real chip (Wi-Fi, Bluetooth, real sensors: stand-ins). */
(function (root) {
  "use strict";
  const doc = root.document;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (id) => doc && doc.getElementById(id);
  const U = () => root.H3NodesUi, N = () => root.H3Nodes, S = () => root.H3NodeSim;
  const CSS = { white: "#fff", black: "#000", red: "#f33", green: "#3d3", blue: "#36f", yellow: "#ff3", cyan: "#3ff", magenta: "#f3f", orange: "#fa3" };
  let on = false, sim = null, running = true, speed = 1, last = 0, raf = 0, hotTill = new Map(), built = "";
  const prof = () => (root.H3Arduino && root.H3Arduino.target && root.H3Arduino.target() && root.H3Arduino.target().P) || null;
  const hw = () => { const g = U().graph(); return g ? [...g.nodes].filter((n) => N().TYPES[n.type] && N().TYPES[n.type].hw && !/^(battery|usb5|buck|boost|ldo)$/.test(n.type)).sort((a, b) => a.y - b.y || a.x - b.x) : []; };
  const nm = (n) => N().propOf(n, "name") || N().TYPES[n.type].title;

  function start(keep) { const g = U().graph(); if (!g) return; sim = S().create(g, prof(), keep ? sim && sim.flash : null); built = ""; hotTill.clear(); bench(); }
  function toggle(v) {
    on = v == null ? !on : !!v;
    const b = doc.querySelector('#cdaNodes [data-act="sim"]'); if (b) { b.classList.toggle("on", on); b.textContent = on ? "■ Stop" : "▶ Simulate"; }
    if (on) { start(false); running = true; last = 0; raf = root.requestAnimationFrame(frame); }
    else { root.cancelAnimationFrame(raf); sim = null; clearFx(); doc.querySelectorAll("#cdnTraces .hot").forEach((e) => e.classList.remove("hot")); built = ""; if (U().side) U().side(); }
    return on;
  }
  function graphChanged() { if (on) start(true); }

  /* ---------------------------------------------------------------- the frame: run, light the traces, show the parts */
  function frame(ts) {
    if (!on) return;
    const dt = last ? Math.min(100, ts - last) : 16; last = ts;
    if (running && sim && !sim.stuck) sim.run(dt * speed);
    if (sim) {
      const now = performance.now();
      for (const i of sim.take()) hotTill.set(i, now + 160);
      for (const [i, t] of [...hotTill]) { const els = doc.querySelectorAll(`#cdnTraces [data-link="${i}"]`); if (t < now) { els.forEach((e) => e.classList.remove("hot")); hotTill.delete(i); } else els.forEach((e) => e.classList.add("hot")); }
      fx(); update();
    }
    raf = root.requestAnimationFrame(frame);
  }
  /** on the board: an LED node glows, ON / OFF on relays and transistors, the board's RGB */
  function clearFx() { const f = $("cdnSimFx"); if (f) f.innerHTML = ""; }
  function fx() {
    const view = $("cdnView"); if (!view) return;
    let f = $("cdnSimFx"); if (!f) { f = doc.createElementNS("http://www.w3.org/2000/svg", "g"); f.id = "cdnSimFx"; view.appendChild(f); }
    const g = U().graph(); let s = "";
    for (const n of g.nodes) {
      const o = sim.out[n.id], L = U().layoutOf(n);
      if (n.type === "led" && o) s += `<circle cx="${n.x + L.w - 16}" cy="${n.y + 13}" r="8" fill="#ff5a3c" opacity="${(0.12 + 0.88 * (o.level || 0) / 255).toFixed(2)}" style="filter:drop-shadow(0 0 ${o.on ? 8 : 0}px #ff5a3c)"/>`;
      if ((n.type === "relay" || n.type === "transistor") && o) s += `<rect x="${n.x + L.w - 44}" y="${n.y + 5}" width="38" height="16" rx="8" fill="${o.on ? "#2e7d32" : "#444"}"/><text x="${n.x + L.w - 25}" y="${n.y + 17}" text-anchor="middle" fill="#fff" font-size="10" font-weight="700">${o.on ? "ON" : "OFF"}</text>`;
      if (n.type === "board" && sim.out.rgb) { const [r, gg, b] = sim.out.rgb; s += `<circle cx="${n.x + L.w - 18}" cy="${n.y + 13}" r="8" fill="rgb(${Math.min(255, r * 4)},${Math.min(255, gg * 4)},${Math.min(255, b * 4)})" style="filter:drop-shadow(0 0 6px rgb(${r},${gg},${b}))"/>`; }
      if (n.type === "button" && ((sim.__in || {})[n.id])) s += `<rect x="${n.x - 3}" y="${n.y - 3}" width="${L.w + 6}" height="${L.h + 6}" rx="9" fill="none" stroke="#ffd54f" stroke-width="3"/>`;
    }
    f.innerHTML = s;
  }

  /* ---------------------------------------------------------------- the bench (the right-hand side) */
  function bench() {
    const box = $("cdnSide"); if (!box || !on || !sim) return;
    const parts = hw(), sig = parts.map((n) => n.id + n.type).join();
    if (built === sig && box.querySelector(".cdsbench")) return;
    built = sig;
    let h = `<div class="cdsbench"><div class="cdsbar"><button type="button" data-sim="run" class="${running ? "on" : ""}">${running ? "⏸" : "▶"}</button>`;
    h += `<select data-sim="speed" title="How fast the clock runs">${[0.1, 0.25, 1, 4, 10].map((x) => `<option value="${x}"${x === speed ? " selected" : ""}>${x}×</option>`).join("")}</select>`;
    h += `<button type="button" class="ghost" data-sim="restart" title="Start again (the flash is kept, like a reset)">⟲</button><button type="button" class="ghost" data-sim="power" title="⏻ Off and on: everything starts again, the 💾 flash is kept">⏻</button><span class="cdbdim" id="cdsT"></span></div>`;
    h += `<div class="cdswarn" id="cdsWarn"></div><div class="cdbdim">The graph runs here (not the chip): the same steps the code does. Hold a button down; drag the sliders; click the screen to touch it.</div>`;
    for (const n of parts) {
      const id = esc(n.id), name = esc(nm(n));
      if (n.type === "led") h += `<div class="cdspart"><span class="cdsled" id="cdsv-${id}"></span> 💡 ${name} <span class="cdbdim" id="cdsl-${id}"></span></div>`;
      else if (n.type === "button") h += `<div class="cdspart"><button type="button" class="cdsbtn" data-press="${id}">🔘 ${name}</button> <span class="cdbdim">hold it down</span></div>`;
      else if (n.type === "pot") h += `<div class="cdspart">🎛 ${name} <input type="range" min="0" max="4095" value="2048" data-in="${id}" data-what="value"><span class="cdbdim" id="cdsl-${id}">2048</span></div>`;
      else if (n.type === "accel") { const g0 = parseInt(String(N().propOf(n, "range")).replace(/\D/g, ""), 10) || 2; h += `<div class="cdspart">📐 ${name}${["x", "y", "z"].map((a) => `<label class="cdsax">${a} <input type="range" min="${-g0}" max="${g0}" step="0.01" value="${a === "z" ? 1 : 0}" data-in="${id}" data-what="${a}"><span id="cdsl-${id}-${a}">${a === "z" ? "1.00" : "0.00"} g</span></label>`).join("")}</div>`; }
      else if (n.type === "relay") h += `<div class="cdspart">🔌 ${name}: <b id="cdsv-${id}">OFF</b></div>`;
      else if (n.type === "transistor") h += `<div class="cdspart">⚙ ${name}: <b id="cdsv-${id}">OFF</b></div>`;
      else if (n.type === "load") h += `<div class="cdspart"><span class="cdsspin" id="cdsv-${id}">🌀</span> ${name}</div>`;
      else if (n.type === "lcd") h += `<div class="cdspart">🖥 ${name}<canvas class="cdsscreen" id="cdsc-${id}" data-touch="${id}" width="320" height="240"></canvas></div>`;
    }
    h += `<div class="cdspart" id="cdsRgbRow" style="display:none">🌈 board RGB <span class="cdsled" id="cdsRgb"></span></div>`;
    h += `<div class="cdssec">🖨 Serial</div><pre class="cdsser" id="cdsSer"></pre><div class="cdssec">📦 Variables · 💾 flash</div><div class="cdsvars" id="cdsVars"></div></div>`;
    box.innerHTML = h;
  }
  function update() {
    if (!$("cdsT")) { built = ""; bench(); if (!$("cdsT")) return; }
    $("cdsT").textContent = (sim.now / 1000).toFixed(2) + " s";
    const w = $("cdsWarn"); w.textContent = sim.stuck || sim.warn || ""; w.style.display = sim.stuck || sim.warn ? "" : "none";
    const g = U().graph();
    for (const n of hw()) {
      const o = sim.out[n.id] || {}, v = $("cdsv-" + n.id), l = $("cdsl-" + n.id);
      if (n.type === "led" && v) { v.style.opacity = (0.15 + 0.85 * (o.level || 0) / 255).toFixed(2); v.style.boxShadow = o.on ? "0 0 10px #ff5a3c" : "none"; if (l) l.textContent = o.level && o.level < 255 ? `PWM ${o.level}` : o.on ? "on" : "off"; }
      if ((n.type === "relay" || n.type === "transistor") && v) { v.textContent = o.on ? "ON" : "OFF"; v.style.color = o.on ? "#7cd67c" : "#999"; }
      if (n.type === "load" && v) { const tr = g.links.find((k) => k.to.node === n.id && k.to.port === "pwr"), d = tr && sim.out[tr.from.node]; v.classList.toggle("spinning", !!(d && d.on)); }
      if (n.type === "lcd") draw(n);
    }
    if (sim.out.rgb) { $("cdsRgbRow").style.display = ""; const [r, gg, b] = sim.out.rgb; $("cdsRgb").style.background = `rgb(${Math.min(255, r * 4)},${Math.min(255, gg * 4)},${Math.min(255, b * 4)})`; }
    const ser = sim.out.serial || [], pre = $("cdsSer"), txt = ser.slice(-120).map((x) => `${(x.t / 1000).toFixed(3).padStart(8)}  ${x.text}`).join("\n");
    if (pre.textContent !== txt) { pre.textContent = txt; pre.scrollTop = pre.scrollHeight; }
    const vs = sim.vars, fl = sim.flash, vt = Object.entries(vs).map(([k, x]) => `📦 ${esc(k)} = <b>${esc(typeof x === "number" && !Number.isInteger(x) ? x.toFixed(2) : String(x))}</b>`).concat(Object.entries(fl).map(([k, x]) => `💾 ${esc(k)} = <b>${esc(x)}</b>`)).join("<br>") || `<span class="cdbdim">none</span>`;
    const vb = $("cdsVars"); if (vb.innerHTML !== vt) vb.innerHTML = vt;
  }
  function draw(n) {
    const c = $("cdsc-" + n.id), sc = sim.out.screens && sim.out.screens[n.id]; if (!c || !sc) return;
    if (c.width !== sc.w) { c.width = sc.w; c.height = sc.h; }
    const key = sc.ops.length + ":" + JSON.stringify(sc.ops[sc.ops.length - 1] || {}); if (c.dataset.k === key) return; c.dataset.k = key;
    const x = c.getContext("2d");
    for (const op of sc.ops) {
      if (op.fill) { x.fillStyle = CSS[op.fill] || "#000"; x.fillRect(0, 0, sc.w, sc.h); continue; }
      const s = op.size || 1, cw = 6 * s, ch = 8 * s, t = String(op.text);
      x.fillStyle = CSS[op.bg] || "#000"; x.fillRect(op.x, op.y, t.length * cw, ch);
      x.fillStyle = CSS[op.colour] || "#fff"; x.font = `${ch}px ui-monospace, Consolas, monospace`; x.textBaseline = "top"; x.fillText(t, op.x, op.y);
    }
  }

  /* ---------------------------------------------------------------- the bench's controls */
  function wire() {
    const box = $("cdaNodes"); if (!box || box.dataset.simWired) return !!box;
    box.dataset.simWired = "1";
    box.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-sim]"); if (!b || b.tagName === "SELECT") return;
      const a = b.dataset.sim;
      if (a === "run") { running = !running; b.textContent = running ? "⏸" : "▶"; b.classList.toggle("on", running); }
      else if (a === "restart") { start(true); }
      else if (a === "power") { sim = sim.power(); built = ""; bench(); }
    });
    box.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.sim === "speed") speed = +e.target.value; });
    box.addEventListener("input", (e) => {
      const t = e.target; if (!t.dataset || !t.dataset.in || !sim) return;
      sim.set(t.dataset.in, t.dataset.what, +t.value);
      const l = $("cdsl-" + t.dataset.in + (t.dataset.what === "value" ? "" : "-" + t.dataset.what)); if (l) l.textContent = t.dataset.what === "value" ? t.value : (+t.value).toFixed(2) + " g";
    });
    const press = (id, v) => { if (!sim) return; sim.set(id, "pressed", v); sim.__in = Object.assign({}, sim.__in, { [id]: v }); const b = box.querySelector(`[data-press="${id}"]`); if (b) b.classList.toggle("down", v); };
    let held = null;
    box.addEventListener("mousedown", (e) => {
      const b = e.target.closest && e.target.closest("[data-press]"); if (b) { held = b.dataset.press; press(held, true); e.preventDefault(); return; }
      const c = e.target.closest && e.target.closest("[data-touch]"); if (c && sim) { const r = c.getBoundingClientRect(), at = (ev) => ({ x: Math.round((ev.clientX - r.left) * c.width / r.width), y: Math.round((ev.clientY - r.top) * c.height / r.height) });
        sim.set(c.dataset.touch, "touch", at(e)); held = "touch:" + c.dataset.touch; e.preventDefault(); }
    });
    root.addEventListener("mouseup", () => { if (!held) return; if (held.startsWith("touch:")) { if (sim) sim.set(held.slice(6), "touch", null); } else press(held, false); held = null; });
    return true;
  }
  function boot() { if (!wire()) { let n = 0; const t = root.setInterval(() => { if (wire() || ++n > 600) root.clearInterval(t); }, 500); } }
  if (doc) { if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot(); }
  root.H3NodeSimUi = { toggle, on: () => on, bench, graphChanged, sim: () => sim, state: () => ({ on, running, speed, t: sim ? sim.now : 0 }) };
})(typeof window !== "undefined" ? window : globalThis);
