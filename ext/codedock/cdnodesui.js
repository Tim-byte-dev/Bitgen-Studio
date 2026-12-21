/* ext/codedock/cdnodesui.js — 3.493.0: 🧩 NODES in the 📝 sketch panel (window.H3NodesUi). The sketch drawn as nodes (H3Nodes - cdnodes.js),
 * its wires as PCB traces on two layers with vias (H3Pcb - cdpcb.js) or as curves; nodes.json in the sketch's folder
 * (GET / POST /api/arduino/nodes - lib/arduinoNodes.js), saved as you work.
 *   ＋ Add (or double-click the board) = search every node · drag a node by its title · drag from a pad to a pad = a wire (an input
 *   takes one wire - a new one replaces it; an order ▶ output feeds one node) · click a wire + Delete, or Alt+click a pad = gone ·
 *   click a node = its settings on the right · Delete = the node gone · Ctrl+Z = undo · wheel = zoom, drag the board = move round.
 *   ⚙ Make the code = the sketch's .ino written from the nodes (it asks first if the .ino was not made by them) + ⚡ wiring.json.
 * Tim (21 Dec): "a nodes pack visual style option in codes similar to comfyui nodes … wires could look like a pcb, with vias". */
(function (root) {
  "use strict";
  const doc = root.document;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (id) => doc && doc.getElementById(id);
  const A = () => root.H3Arduino, N = () => root.H3Nodes, R = () => root.H3Pcb;
  const OKEY = "h3.codedock.nodeson";
  const HEAD = 26, ROW = 20, PADS = 20,   /* ports at HEAD + 9 + 20 i: on the router's cell centres (no jog) */ PROWS = 3, PR = 15, W0 = 214, WB = 300, GRID = 10;   // pads every 2 grid cells: each its own lane
  const KCOL = { exec: "#e8e8e8", num: "#7cd67c", bool: "#ff7b7b", text: "#ff9de0", dev: "#b39dff", var: "#ffd54f", pin: "#e0904a", pwr: "#ff5252", i2c: "#e6c35c", spi: "#e6c35c", sr: "#e6c35c" };
  let on = false, g = null, name = "", view = { x: 40, y: 40, k: 0.8 }, sel = null, selLink = -1, traces = [], drag = null, saveT = 0, routeT = 0, undo = [], P = null, loaded = "";
  try { on = root.localStorage.getItem(OKEY) === "1"; } catch (e) { /* fine */ }
  const sk = () => (A() && A().sketch && A().sketch()) || null;
  const prof = () => (A() && A().target && A().target() && A().target().P) || null;
  const byId = (id) => g.nodes.find((n) => n.id === id);
  const T = (n) => N().TYPES[n.type];

  /* ---------------------------------------------------------------- a node's size and its pads */
  function layoutOf(n) {
    const t = T(n), ps = N().portsOf(n, P);
    if (t.board) {
      const left = ps.outs.filter((p) => p.side === "left"), right = ps.outs.filter((p) => p.side === "right"), extra = ps.outs.filter((p) => !p.side && p.kind !== "pwr");
      const v33 = ps.outs.find((p) => p.id === "v33"), v5 = ps.ins.find((p) => p.id === "v5");
      const rows = Math.max(left.length + 1, right.length + 1);
      const h = HEAD + rows * PADS + 10 + extra.length * ROW + 8, pos = {};
      if (v5) pos["in:v5"] = { x: n.x, y: n.y + HEAD + 9, dir: -1, p: v5 };
      if (v33) pos["out:v33"] = { x: n.x, y: n.y + HEAD + 9 + PADS, dir: -1, p: v33 };
      left.forEach((p, i) => { pos["out:" + p.id] = { x: n.x, y: n.y + HEAD + 9 + (i + 2) * PADS, dir: -1, p }; });
      right.forEach((p, i) => { pos["out:" + p.id] = { x: n.x + WB, y: n.y + HEAD + 9 + i * PADS, dir: 1, p }; });
      extra.forEach((p, i) => { pos["out:" + p.id] = { x: n.x + WB, y: n.y + HEAD + rows * PADS + 10 + i * ROW + 10, dir: 1, p }; });
      return { w: WB, h, pos };
    }
    const rows = Math.max(ps.ins.length, ps.outs.length), shown = shownProps(n);
    const h = HEAD + rows * ROW + (shown.length ? 6 + shown.length * PR : 0) + 8, pos = {};
    ps.ins.forEach((p, i) => { pos["in:" + p.id] = { x: n.x, y: n.y + HEAD + 9 + i * ROW, dir: -1, p }; });
    ps.outs.forEach((p, i) => { pos["out:" + p.id] = { x: n.x + W0, y: n.y + HEAD + 9 + i * ROW, dir: 1, p }; });
    return { w: W0, h, pos };
  }
  function shownProps(n) { const t = T(n); return t.props.filter((p) => p.id !== "name").slice(0, PROWS); }
  const propText = (n, p) => { const v = N().propOf(n, p.id); return (p.label ? p.label + ": " : "") + (v === "" ? "—" : String(v)); };

  /* ---------------------------------------------------------------- drawing */
  function nodeSvg(n) {
    const t = T(n), L = layoutOf(n), sel1 = sel === n.id, nm = t.hw ? N().propOf(n, "name") : "", isB = !!t.board;
    let s = `<g class="cdnn${sel1 ? " sel" : ""}" data-node="${esc(n.id)}">`;
    s += `<rect class="cdnbody" x="${n.x}" y="${n.y}" width="${L.w}" height="${L.h}" rx="7"/>`;
    s += `<path class="cdnhead" d="M${n.x} ${n.y + HEAD} L${n.x} ${n.y + 7} Q${n.x} ${n.y} ${n.x + 7} ${n.y} L${n.x + L.w - 7} ${n.y} Q${n.x + L.w} ${n.y} ${n.x + L.w} ${n.y + 7} L${n.x + L.w} ${n.y + HEAD} Z" fill="${t.color}" data-drag="${esc(n.id)}"/>`;
    s += `<text class="cdnt" x="${n.x + 10}" y="${n.y + 17}" data-drag="${esc(n.id)}">${esc(isB ? (P ? P.short || P.name : t.title) : t.title)}${nm ? ` · <tspan class="cdnnm">${esc(nm)}</tspan>` : ""}</text>`;
    if (isB) s += `<rect class="cdnchip" x="${n.x + 88}" y="${n.y + HEAD + 50}" width="${L.w - 176}" height="${Math.min(220, L.h - HEAD - 140)}" rx="4"/><text class="cdnchipt" x="${n.x + L.w / 2}" y="${n.y + HEAD + 70}" text-anchor="middle">ESP32-S3</text><text class="cdnchipt dim" x="${n.x + L.w / 2}" y="${n.y + HEAD + 88}" text-anchor="middle">WROOM-1</text>`;
    for (const [k, q] of Object.entries(L.pos)) {
      const isIn = k.startsWith("in:"), lab = q.p.label, kc = KCOL[q.p.kind] || "#999";
      const tx = q.dir < 0 ? q.x + 10 : q.x - 10, anchor = q.dir < 0 ? "start" : "end";
      const linked = g.links.some((l) => (isIn ? l.to.node === n.id && l.to.port === q.p.id : l.from.node === n.id && l.from.port === q.p.id));
      s += q.p.kind === "exec" ? `<path class="cdnpad exec${linked ? " on" : ""}" d="M${q.x - 5} ${q.y - 6} L${q.x + 5} ${q.y} L${q.x - 5} ${q.y + 6} Z" data-port="${isIn ? "in" : "out"}" data-n="${esc(n.id)}" data-p="${esc(q.p.id)}" style="--k:${kc}"/>`
        : `<circle class="cdnpad${linked ? " on" : ""}${q.p.kind === "pwr" || q.p.kind === "i2c" || q.p.kind === "spi" || q.p.kind === "sr" ? " big" : ""}" cx="${q.x}" cy="${q.y}" r="${q.p.kind === "i2c" || q.p.kind === "spi" || q.p.kind === "sr" ? 7 : q.p.kind === "pwr" ? 6 : 5}" data-port="${isIn ? "in" : "out"}" data-n="${esc(n.id)}" data-p="${esc(q.p.id)}" style="--k:${kc}"/>`;
      s += `<text class="cdnpl" x="${tx}" y="${q.y + 4}" text-anchor="${anchor}">${esc(lab)}</text>`;
    }
    if (!isB) { const sp = shownProps(n), rows = Math.max(N().portsOf(n, P).ins.length, N().portsOf(n, P).outs.length); sp.forEach((p, i) => { s += `<text class="cdnprop" x="${n.x + 10}" y="${n.y + HEAD + rows * ROW + 12 + i * PR}">${esc(propText(n, p).slice(0, 30))}</text>`; }); }
    return s + `</g>`;
  }
  function render() {
    const svg = $("cdnNodes"); if (!svg || !g) return;
    svg.innerHTML = g.nodes.map(nodeSvg).join("");
    drawTraces();
    $("cdnView").setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    side();
  }
  /** the traces: PCB (two layers + vias) or curves */
  function drawTraces() {
    const box = $("cdnTraces"); if (!box || !g) return;
    const pcb = g.style !== "curves", L = {}; g.nodes.forEach((n) => { L[n.id] = layoutOf(n); });
    const ends = (l, i) => { const a = L[l.from.node] && L[l.from.node].pos["out:" + l.from.port], b = L[l.to.node] && L[l.to.node].pos["in:" + l.to.port]; return a && b ? { a, b, i, kind: a.p.kind } : null; };
    let s = "";
    if (!pcb) {
      g.links.forEach((l, i) => { const e = ends(l, i); if (!e) return; const { a, b } = e, dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
        s += `<path class="cdntr curve k-${e.kind}${selLink === i ? " sel" : ""}" data-link="${i}" d="M${a.x} ${a.y} C${a.x + a.dir * dx} ${a.y} ${b.x + b.dir * dx} ${b.y} ${b.x} ${b.y}" style="--k:${KCOL[e.kind]};stroke-width:${N().KINDS[e.kind].w + 0.6}"/>`; });
      box.innerHTML = s; return;
    }
    const tr = new Map(traces.map((t) => [t.id, t]));
    const layer = (Ln) => {
      let out = "";
      g.links.forEach((l, i) => {
        const e = ends(l, i), t = tr.get("L" + i); if (!e) return;
        const w = N().KINDS[e.kind].w;
        if (!t || !t.ok) { if (Ln === 0) out += `<path class="cdntr rat${selLink === i ? " sel" : ""}" data-link="${i}" d="M${e.a.x} ${e.a.y} L${e.b.x} ${e.b.y}"/>`; return; }
        for (const run of R().runs(t.pts, Ln)) out += `<path class="cdntr l${Ln} k-${e.kind}${selLink === i ? " sel" : ""}" data-link="${i}" d="M${run.map((p) => p[0] + " " + p[1]).join(" L")}" style="stroke-width:${w}"/>`;
      });
      return out;
    };
    s += `<g class="cdnl1">${layer(1)}</g><g class="cdnl0">${layer(0)}</g><g class="cdnvias">`;
    for (const t of traces) if (t.ok) for (const v of t.vias) s += `<circle class="cdnvia" cx="${v[0]}" cy="${v[1]}" r="4.6"/><circle class="cdnviah" cx="${v[0]}" cy="${v[1]}" r="1.7"/>`;
    box.innerHTML = s + `</g>`;
  }
  /** route the PCB again (after a change - a moment later, so a drag stays smooth) */
  function reroute(now) {
    root.clearTimeout(routeT);
    const go = () => {
      if (!g || g.style === "curves") { traces = []; drawTraces(); return; }
      const L = {}, rects = g.nodes.map((n) => { L[n.id] = layoutOf(n); return { x: n.x, y: n.y, w: L[n.id].w, h: L[n.id].h }; });
      const links = []; g.links.forEach((l, i) => { const a = L[l.from.node] && L[l.from.node].pos["out:" + l.from.port], b = L[l.to.node] && L[l.to.node].pos["in:" + l.to.port]; if (!a || !b) return;
        links.push({ id: "L" + i, net: l.from.node + ":" + l.from.port, layer: N().KINDS[a.p.kind].layer, a: { x: a.x, y: a.y, dir: a.dir }, b: { x: b.x, y: b.y, dir: b.dir } }); });
      traces = R().route({ rects, links, grid: GRID }); drawTraces(); stat();
    };
    if (now) go(); else routeT = root.setTimeout(go, 120);
  }
  function stat() {
    const s = $("cdnStat"); if (!s || !g) return;
    const ok = traces.filter((t) => t.ok).length, vias = traces.reduce((a, t) => a + (t.ok ? t.vias.length : 0), 0), bad = traces.length - ok;
    s.textContent = g.style === "curves" ? `${g.nodes.length} nodes · ${g.links.length} wires` : `${g.nodes.length} nodes · ${g.links.length} traces · ${vias} vias${bad ? ` · ${bad} not routed (dashed)` : ""}`;
  }

  /* ---------------------------------------------------------------- the side: the picked node's settings + the checks */
  function side() {
    const box = $("cdnSide"); if (!box || !g) return;
    if (root.H3NodeSimUi && root.H3NodeSimUi.on()) { root.H3NodeSimUi.bench(); return; }   // ▶ the bench has the side while it runs
    const n = sel && byId(sel), checks = N().check(g, P), bad = checks.filter((c) => c.level === "error").length;
    let h = "";
    if (n) {
      const t = T(n);
      h += `<div class="cdnsh"><b>${esc(t.title)}</b>${t.help ? `<div class="cdbdim">${esc(t.help)}</div>` : ""}</div>`;
      for (const p of t.props) {
        const v = N().propOf(n, p.id);
        h += `<label class="cdnf">${esc(p.label || p.id)} `;
        if (p.kind === "select") h += `<select data-prop="${esc(p.id)}">${p.opts.map((o) => `<option${String(o) === String(v) ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
        else if (p.kind === "gpio") { const pads = N().boardPorts(P).outs.filter((q) => q.kind === "pin").map((q) => q.gpio); h += `<select data-prop="${esc(p.id)}" data-num="1">${pads.map((o) => `<option value="${o}"${+o === +v ? " selected" : ""}>GPIO${o}</option>`).join("")}</select>`; }
        else h += `<input data-prop="${esc(p.id)}"${p.kind === "num" ? ' type="number" step="any" data-num="1"' : ""} value="${esc(v)}">`;
        h += `</label>`;
      }
      h += `<div class="cdnacts"><button type="button" class="ghost" data-act="del" title="Delete">🗑 Delete</button><button type="button" class="ghost" data-act="dup" title="A copy beside it">⧉ Copy</button></div>`;
    } else h += `<div class="cdbdim">Click a node to change it. Double-click the board (or ＋ Add) for a new one.<br><span class="cdnkey"><i style="--k:#e8e8e8"></i>order (top layer)</span><span class="cdnkey"><i style="--k:#e0904a"></i>copper / power (top)</span><span class="cdnkey"><i style="--k:#5b9bd5"></i>values, buses (bottom)</span><span class="cdnkey"><i class="via"></i>a via</span></div>`;
    h += `<div class="cdnch"><b>${bad ? "⚠" : "✓"} Checks</b>${checks.length ? "" : `<div class="cdbdim">Nothing to fix.</div>`}<ul>${checks.map((c) => `<li class="w${c.level}"${c.node ? ` data-goto="${esc(c.node)}"` : ""}>${c.level === "error" ? "✗" : c.level === "warn" ? "⚠" : "·"} ${esc(c.msg)}</li>`).join("")}</ul></div>`;
    box.innerHTML = h;
  }

  /* ---------------------------------------------------------------- changes */
  function snap(v) { return Math.round(v / GRID) * GRID; }
  /** a node dropped on (or too close to) another moves down until there is a 40 px lane for traces - like a PCB part's clearance */
  function clear(n) {
    const GAP = 40;
    for (let k = 0; k < 60; k++) {
      const A = layoutOf(n); let hit = null;
      for (const m of g.nodes) { if (m === n) continue; const B = layoutOf(m); if (n.x < m.x + B.w + GAP && m.x < n.x + A.w + GAP && n.y < m.y + B.h + GAP && m.y < n.y + A.h + GAP) { hit = { m, B }; break; } }
      if (!hit) return;
      n.y = snap(hit.m.y + hit.B.h + GAP);
    }
  }
  function remember() { undo.push(JSON.stringify(g)); if (undo.length > 60) undo.shift(); }
  function changed(how) { render(); if (how !== "props") reroute(how === "now"); else reroute(); saveSoon(); if (root.H3NodeSimUi) root.H3NodeSimUi.graphChanged(); }
  function saveSoon() { root.clearTimeout(saveT); saveT = root.setTimeout(save, 700); }
  async function save() {
    const s = sk(); if (!s || !g) return null;
    const res = await root.fetch("/api/arduino/nodes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: s.name, nodes: g }) }).catch(() => null);
    const n = $("cdnSaved"); if (n) n.textContent = res && res.ok ? "💾 saved" : "✗ not saved";
    return res && res.ok;
  }
  let seq = 1;
  const newId = () => { let id; do { id = "n" + Date.now().toString(36).slice(-4) + (seq++); } while (g.nodes.some((n) => n.id === id)); return id; };
  function addNode(type, x, y) {
    remember();
    const n = { id: newId(), type, x: snap(x), y: snap(y), props: {} };
    const t = N().TYPES[type];
    if (t.hw && t.props.some((p) => p.id === "name")) { const base = N().propOf(n, "name"); let k = 1, nm = base; while (g.nodes.some((m) => m.type !== "board" && N().propOf(m, "name") === nm)) nm = base + ++k; n.props.name = nm; }
    g.nodes.push(n); clear(n); sel = n.id; selLink = -1; changed("now"); return n;
  }
  function delNode(id) { remember(); g.nodes = g.nodes.filter((n) => n.id !== id); g.links = g.links.filter((l) => l.from.node !== id && l.to.node !== id); if (sel === id) sel = null; selLink = -1; changed("now"); }
  function connect(a, b) {
    // a = {n, p, dir: "out"|"in"}, b the same - whichever way it was dragged
    let o = a.dir === "out" ? a : b, i = a.dir === "out" ? b : a;
    if (o.dir !== "out" || i.dir !== "in" || o.n === i.n) return false;
    const on_ = byId(o.n), in_ = byId(i.n);
    const po = N().portsOf(on_, P).outs.find((p) => p.id === o.p), pi = N().portsOf(in_, P).ins.find((p) => p.id === i.p);
    if (!po || !pi || !N().canLink(po.kind, pi.kind)) { say(`✗ ${po ? N().KINDS[po.kind].label : "?"} cannot go into ${pi ? N().KINDS[pi.kind].label : "?"}`); return false; }
    remember();
    // an input takes one wire (an order ▶ input takes many); an order ▶ output feeds one
    if (pi.kind !== "exec") g.links = g.links.filter((l) => !(l.to.node === i.n && l.to.port === i.p));
    if (po.kind === "exec") g.links = g.links.filter((l) => !(l.from.node === o.n && l.from.port === o.p));
    g.links.push({ from: { node: o.n, port: o.p }, to: { node: i.n, port: i.p } });
    changed("now"); return true;
  }
  function say(t) { const n = $("cdnSaved"); if (n) { n.textContent = t; n.style.color = /^✗/.test(t) ? "#ff8a80" : ""; root.setTimeout(() => { if (n.textContent === t) { n.textContent = ""; n.style.color = ""; } }, 3500); } }

  /* ---------------------------------------------------------------- ＋ Add: a search box (like ComfyUI's double-click) */
  function search(at) {
    const box = $("cdnSearch"); if (!box) return;
    box.style.display = ""; box.dataset.x = at.x; box.dataset.y = at.y;
    const inp = box.querySelector("input"); inp.value = ""; list(""); inp.focus();
  }
  /** the search's list: by category with nothing typed; with words, the best match first (the title starting with them, then a word of
   *  the title, then anywhere in it, then the help) - Enter adds the first */
  function list(q) {
    const box = $("cdnSearch"), ul = box && box.querySelector(".cdnlist"); if (!ul) return;
    const Q = q.trim().toLowerCase(), items = [];
    const plain = (t) => t.title.replace(/^[^A-Za-z0-9]+/, "").toLowerCase();
    for (const [k, t] of Object.entries(N().TYPES)) {
      if (t.board && g.nodes.some((n) => n.type === "board")) continue;
      let sc = 0;
      if (Q) { const ti = plain(t); sc = ti.startsWith(Q) ? 1 : new RegExp("\\b" + Q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(ti) ? 2 : ti.includes(Q) ? 3 : (t.cat + " " + (t.help || "")).toLowerCase().includes(Q) ? 4 : 0; if (!sc) continue; }
      items.push([k, t, sc]);
    }
    const ci = (t) => N().CATS.indexOf(t.cat);
    items.sort((a, b) => (Q ? a[2] - b[2] : 0) || ci(a[1]) - ci(b[1]));
    let h = "", last = "";
    items.forEach(([k, t], i) => { if (!Q && t.cat !== last) { h += `<div class="cdncat">${esc(t.cat)}</div>`; last = t.cat; } h += `<div class="cdnitem${i === 0 ? " hi" : ""}" data-type="${esc(k)}" title="${esc(t.help || "")}">${esc(t.title)}${Q ? ` <span class="cdbdim">${esc(t.cat)}</span>` : ""}</div>`; });
    ul.innerHTML = h || `<div class="cdbdim">No node like that.</div>`;
  }

  /* ---------------------------------------------------------------- the mouse */
  function world(e) { const svg = $("cdnSvg"), r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k }; }
  function onDown(e) {
    const svg = $("cdnSvg"); if (!svg) return;
    $("cdnSearch").style.display = "none";
    const pad = e.target.closest && e.target.closest("[data-port]"), hd = e.target.closest && e.target.closest("[data-drag]"), lk = e.target.closest && e.target.closest("[data-link]"), nd = e.target.closest && e.target.closest("[data-node]");
    if (pad && e.button === 0) {
      const a = { n: pad.dataset.n, p: pad.dataset.p, dir: pad.dataset.port };
      if (e.altKey) { remember(); g.links = g.links.filter((l) => !(a.dir === "in" ? l.to.node === a.n && l.to.port === a.p : l.from.node === a.n && l.from.port === a.p)); changed("now"); e.preventDefault(); return; }
      const L = layoutOf(byId(a.n)), q = L.pos[a.dir + ":" + a.p];
      drag = { kind: "wire", a, x0: q.x, y0: q.y, kindOf: q.p.kind }; e.preventDefault(); return;
    }
    if (lk && e.button === 0) { selLink = +lk.dataset.link; sel = null; render(); e.preventDefault(); return; }
    if ((hd || nd) && e.button === 0) {
      const id = (hd || nd).dataset.drag || (hd || nd).dataset.node; sel = id; selLink = -1;
      if (hd) { const n = byId(id), w = world(e); remember(); drag = { kind: "node", id, dx: w.x - n.x, dy: w.y - n.y, moved: false }; }
      render(); e.preventDefault(); return;
    }
    if (e.button === 0 || e.button === 1) { sel = null; selLink = -1; drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; render(); e.preventDefault(); }
  }
  function onMove(e) {
    if (!drag) return;
    if (drag.kind === "pan") { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; $("cdnView").setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`); return; }
    const w = world(e);
    if (drag.kind === "node") { const n = byId(drag.id); n.x = snap(w.x - drag.dx); n.y = snap(w.y - drag.dy); drag.moved = true; $("cdnNodes").innerHTML = g.nodes.map(nodeSvg).join(""); if (g.style === "curves") drawTraces(); else { traces = []; drawTraces(); } return; }
    if (drag.kind === "wire") { const ln = $("cdnDrag"); const dx = Math.max(30, Math.abs(w.x - drag.x0) * 0.5), d = drag.a.dir === "out" ? 1 : -1; ln.innerHTML = `<path class="cdntr curve live" d="M${drag.x0} ${drag.y0} C${drag.x0 + d * dx} ${drag.y0} ${w.x - d * dx} ${w.y} ${w.x} ${w.y}" style="--k:${KCOL[drag.kindOf]}"/>`; }
  }
  function onUp(e) {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.kind === "wire") { $("cdnDrag").innerHTML = ""; const pad = e.target.closest && e.target.closest("[data-port]"); if (pad) connect(d.a, { n: pad.dataset.n, p: pad.dataset.p, dir: pad.dataset.port }); return; }
    if (d.kind === "node") { if (d.moved) { clear(byId(d.id)); changed("move"); } else undo.pop(); }
  }
  function onWheel(e) {
    const svg = $("cdnSvg"), r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const k = Math.max(0.25, Math.min(2.5, view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    view.x = mx - (mx - view.x) * (k / view.k); view.y = my - (my - view.y) * (k / view.k); view.k = k;
    $("cdnView").setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`); e.preventDefault();
  }
  function fit() {
    const svg = $("cdnSvg"); if (!svg || !g || !g.nodes.length) return;
    const r = svg.getBoundingClientRect(); let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    for (const n of g.nodes) { const L = layoutOf(n); x1 = Math.min(x1, n.x); y1 = Math.min(y1, n.y); x2 = Math.max(x2, n.x + L.w); y2 = Math.max(y2, n.y + L.h); }
    const k = Math.max(0.25, Math.min(1.2, Math.min((r.width - 60) / (x2 - x1 + 80), (r.height - 40) / (y2 - y1 + 80))));
    view = { k, x: (r.width - (x2 - x1) * k) / 2 - x1 * k, y: 20 - y1 * k + 20 };
    $("cdnView").setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
  }

  /* ---------------------------------------------------------------- ⚙ make the code */
  async function make() {
    const s = sk(); if (!s || !g) return null;
    const r = N().generate(Object.assign({ title: s.name }, g), P), errs = r.checks.filter((c) => c.level === "error");
    const ino = s.files.find((f) => f.name === s.name + ".ino");
    if (ino && !String(ino.text).includes(N().MARK) && String(ino.text).replace(/\s+/g, "").length > 60) {
      const ok = root.H3Ask ? await root.H3Ask.ok(`${s.name}.ino was not made from these nodes - ⚙ Make the code writes it again from them (its code now is replaced; ↺ the editor's undo can bring it back). Go on?`, "🧩 Make the code") : true;
      if (!ok) return null;
    }
    await A().apply([{ name: s.name + ".ino", text: r.code }]);
    if (r.wiring) { await root.fetch("/api/arduino/wiring", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: s.name, wiring: r.wiring }) }).catch(() => null); if (root.H3WiringUi) root.H3WiringUi.reload(s.name); }
    await save();
    say(`⚙ ${s.name}.ino written${errs.length ? ` - ${errs.length} problem(s) in the checks first` : ""}${r.libraries.length ? " · needs: " + r.libraries.join(", ") + " (📚)" : ""}`);
    return r;
  }

  /* ---------------------------------------------------------------- show / load */
  async function load(force) {
    const s = sk(); if (!s) { g = null; return; }
    P = prof();
    if (loaded === s.name && g && !force) return;
    let r = { nodes: null }; try { const res = await root.fetch("/api/arduino/nodes?name=" + encodeURIComponent(s.name)); if (res.ok) r = await res.json(); } catch (e) { /* none */ }
    g = r.nodes || N().starter(P); name = s.name; loaded = s.name; undo = []; sel = null; selLink = -1;
    const fresh = !r.nodes;
    paintShell(); render(); reroute(true); root.setTimeout(fit, 30);
    const ino = s.files.find((f) => f.name === s.name + ".ino"), note = $("cdnNote");
    if (note) note.innerHTML = fresh && ino && !String(ino.text).includes(N().MARK) && String(ino.text).replace(/\s+/g, "").length > 60 ? `This sketch's code was not made from nodes - these are new. ⚙ Make the code would replace ${esc(s.name)}.ino (it asks first).` : "";
  }
  function paintShell() {
    const box = $("cdaNodes"); if (!box || box.dataset.shell) return;
    box.dataset.shell = "1";
    box.innerHTML = `<div class="cdnbar"><button type="button" data-act="add" title="＋ A node (or double-click the board)">＋ Add</button><button type="button" class="ghost" data-act="fit" title="All of it in view">⊡</button><button type="button" class="ghost" data-act="big" title="⤢ The whole window (Esc = back)">⤢</button>
      <span class="cdnseg"><button type="button" class="ghost" data-act="style" data-s="pcb" title="PCB traces - two layers, vias">▤ PCB</button><button type="button" class="ghost" data-act="style" data-s="curves" title="Curves (for a crowded board)">〰 Curves</button></span>
      <button type="button" class="ghost" data-act="undo" title="Undo (Ctrl+Z)">↶</button><span class="cdbdim" id="cdnStat"></span><span style="flex:1"></span><span class="cdbdim" id="cdnSaved"></span>
      <button type="button" class="ghost" data-act="sim" title="▶ Run the graph here - virtual LEDs, buttons, sliders, the screen, Serial (not the real chip)">▶ Simulate</button>
      <button type="button" data-act="make" title="Write the sketch's .ino (and its ⚡ wiring) from the nodes">⚙ Make the code</button></div>
      <div class="cdnnote" id="cdnNote"></div>
      <div class="cdnmain"><div class="cdncanvas"><svg id="cdnSvg" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="cdnGrid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9" fill="#2c5a43"/></pattern></defs>
        <rect width="100%" height="100%" fill="#0d2419"/><g id="cdnView"><rect x="-5000" y="-5000" width="10000" height="10000" fill="url(#cdnGrid)"/><g id="cdnTraces"></g><g id="cdnNodes"></g><g id="cdnDrag"></g></g></svg>
        <div class="cdnsearch" id="cdnSearch" style="display:none"><input placeholder="🔎 a node - led, if, buck, timer…"><div class="cdnlist"></div></div></div>
        <div class="cdnside" id="cdnSide"></div></div>`;
    const svg = $("cdnSvg");
    svg.addEventListener("mousedown", onDown); root.addEventListener("mousemove", onMove); root.addEventListener("mouseup", onUp);
    svg.addEventListener("wheel", onWheel, { passive: false });
    svg.addEventListener("dblclick", (e) => { if (e.target.closest && e.target.closest("[data-node]")) return; search(world(e)); });
    box.addEventListener("click", async (e) => {
      const b = e.target.closest && e.target.closest("[data-act]");
      if (b) { const a = b.dataset.act;
        if (a === "add") { const r = $("cdnSvg").getBoundingClientRect(); search({ x: (r.width / 2 - view.x) / view.k - 100, y: (r.height / 3 - view.y) / view.k }); }
        else if (a === "fit") fit();
        else if (a === "big") big();
        else if (a === "style") { remember(); g.style = b.dataset.s; changed("now"); paintBar(); }
        else if (a === "undo") doUndo();
        else if (a === "make") make();
        else if (a === "sim") { if (root.H3NodeSimUi) root.H3NodeSimUi.toggle(); }
        else if (a === "del" && sel) delNode(sel);
        else if (a === "dup" && sel) { const n = byId(sel), c = addNode(n.type, n.x + 30, n.y + 30); c.props = Object.assign({}, n.props, n.props.name ? { name: c.props.name } : {}); changed("now"); }
        return; }
      const it = e.target.closest && e.target.closest(".cdnitem");
      if (it) { const s = $("cdnSearch"); s.style.display = "none"; addNode(it.dataset.type, +s.dataset.x, +s.dataset.y); return; }
      const gt = e.target.closest && e.target.closest("[data-goto]");
      if (gt) { sel = gt.dataset.goto; selLink = -1; render(); const n = byId(sel), r = $("cdnSvg").getBoundingClientRect(); if (n) { view.x = r.width / 2 - n.x * view.k - 100; view.y = r.height / 3 - n.y * view.k; $("cdnView").setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`); } }
    });
    box.addEventListener("input", (e) => { const f = e.target; if (!f.dataset || !f.dataset.prop || !sel) return; const n = byId(sel); n.props[f.dataset.prop] = f.dataset.num ? (f.value === "" ? "" : +f.value) : f.value; $("cdnNodes").innerHTML = g.nodes.map(nodeSvg).join(""); saveSoon(); root.clearTimeout(box._pt); box._pt = root.setTimeout(() => { reroute(); side(); if (root.H3NodeSimUi) root.H3NodeSimUi.graphChanged(); }, 400); });
    box.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.prop) remember(); });
    const inp = box.querySelector("#cdnSearch input");
    inp.addEventListener("input", () => list(inp.value));
    inp.addEventListener("keydown", (e) => { if (e.key === "Escape") $("cdnSearch").style.display = "none"; if (e.key === "Enter") { const it = box.querySelector(".cdnitem"); if (it) it.click(); } });
    root.addEventListener("keydown", (e) => {
      if (!on || !g || !$("cdaNodes") || $("cdaNodes").style.display === "none") return;
      const tag = (e.target && e.target.tagName) || ""; if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selLink >= 0) { remember(); g.links.splice(selLink, 1); selLink = -1; changed("now"); e.preventDefault(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && sel) { delNode(sel); e.preventDefault(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { doUndo(); e.preventDefault(); }
      else if (e.key === "Escape" && $("cdaNodes").classList.contains("big") && $("cdnSearch").style.display === "none") { big(false); e.preventDefault(); }
    });
    paintBar();
  }
  /** ⤢ the editor over the whole window (the docker is often narrow) - and back */
  function big(v) { const box = $("cdaNodes"); if (!box) return false; const b = v == null ? !box.classList.contains("big") : !!v; box.classList.toggle("big", b); const btn = box.querySelector('[data-act="big"]'); if (btn) btn.classList.toggle("on", b); root.setTimeout(fit, 30); return b; }
  function paintBar() { const box = $("cdaNodes"); if (!box || !g) return; box.querySelectorAll('[data-act="style"]').forEach((b) => b.classList.toggle("on", (g.style || "pcb") === b.dataset.s)); }
  function doUndo() { if (!undo.length) return; g = JSON.parse(undo.pop()); sel = null; selLink = -1; changed("now"); paintBar(); }
  function show(v) {
    const box = $("cdaNodes"), btn = $("cdaNodesBtn"), split = doc.querySelector("#cdSketch .cdasplit"); if (!box) return false;
    on = v == null ? !on : !!v; try { root.localStorage.setItem(OKEY, on ? "1" : "0"); } catch (e) { /* fine */ }
    box.style.display = on ? "" : "none"; if (split) split.style.display = on ? "none" : ""; if (btn) btn.classList.toggle("on", on);
    if (!on && root.H3NodeSimUi && root.H3NodeSimUi.on()) root.H3NodeSimUi.toggle(false);
    if (on) load(); return on;
  }
  function wire() {
    const box = $("cdaNodes"); if (!box || box.dataset.wired) return !!box;
    box.dataset.wired = "1";
    const btn = $("cdaNodesBtn"); if (btn) btn.onclick = () => show();
    if (on) show(true);
    // another sketch opened: its nodes
    root.setInterval(() => { if (on && sk() && sk().name !== loaded) load(true); }, 800);
    return true;
  }
  function boot() { if (!wire()) { let n = 0; const t = root.setInterval(() => { if (wire() || ++n > 600) root.clearInterval(t); }, 500); } }
  if (doc) { if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot(); }
  /** a point of the board on the screen (for tests and the docs' pictures) */
  function toScreen(x, y) { const r = $("cdnSvg").getBoundingClientRect(); return { x: r.left + view.x + x * view.k, y: r.top + view.y + y * view.k }; }
  root.H3NodesUi = { show, load, make, save, fit, big, toScreen, side, addNode, connect, graph: () => g, traces: () => traces, layoutOf, state: () => ({ on, sel, selLink, name: loaded, style: g ? g.style : "", nodes: g ? g.nodes.length : 0, links: g ? g.links.length : 0 }) };
})(typeof window !== "undefined" ? window : globalThis);
