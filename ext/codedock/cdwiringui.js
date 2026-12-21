/* ext/codedock/cdwiringui.js — 3.483.0: ⚡ WIRING beside the sketch in the 📝 panel (window.H3WiringUi). The sketch's wiring.json
 * (GET / POST /api/arduino/wiring - lib/arduinoWiring.js) drawn by H3Wiring (cdwiring.js):
 *   🔌 Board = the board as it is, every pin, each part beside the pins it uses · ▦ Diagram = the pins in use, straight lines
 *   Checks / Parts / Connections under the picture; ⬇ SVG; ✏ the wiring's JSON by hand; ✨ Draw it = the AI writes the wiring of the
 *   sketch as it is (✨ Write with "change nothing in the code").
 *   WIRE <-> CODE: hover a wire (or its row) = the sketch lines that use its GPIO light up in the gutter; click = the editor goes to the
 *   first; the caret on a line = the wires of the pins on that line glow. Checks are worked out against the open sketch each time.
 * pinsOnLine is pure. */
(function (root) {
  "use strict";
  const doc = root.document;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (id) => doc && doc.getElementById(id);
  const A = () => root.H3Arduino, W = () => root.H3Wiring;
  const MKEY = "h3.codedock.wiremode", OKEY = "h3.codedock.wireon";
  let on = false, mode = "board", tab = "checks", editing = false, zoom = 0, marks = { file: "", lines: new Set() };   // zoom 0 = fit
  const cache = new Map();   // sketch -> {w, errors, raw}
  try { mode = root.localStorage.getItem(MKEY) === "block" ? "block" : "board"; on = root.localStorage.getItem(OKEY) === "1"; } catch (e) { /* fine */ }
  /** the GPIOs a sketch line uses (pure - from H3Wiring.codeLines) */
  function pinsOnLine(lines, file, line) { const out = []; for (const [g, L] of Object.entries(lines || {})) if (L.some((x) => x.file === file && x.line === line)) out.push(+g); return out; }
  const sk = () => (A() && A().sketch && A().sketch()) || null;
  const curFile = () => { const s = A() && A().state && A().state(); return s && s.sk && s.sk.files[s.cur] ? s.sk.files[s.cur].name : ""; };
  async function load(name, force) {
    if (!name) return null;
    if (cache.has(name) && !force) return cache.get(name);
    let r = { wiring: null, errors: [] };
    try { const res = await root.fetch("/api/arduino/wiring?name=" + encodeURIComponent(name)); if (res.ok) r = await res.json(); } catch (e) { /* none */ }
    const p = r.wiring ? W().norm(r.wiring) : { w: null, errors: r.errors || [] };
    const v = { w: p.w, errors: (r.errors || []).concat(p.errors || []), raw: r.wiring ? JSON.stringify(r.wiring, null, 2) : "" };
    cache.set(name, v); return v;
  }
  function reload(name) { cache.delete(name); if (on && sk() && sk().name === name) paint(true); }
  function show(v) {
    const box = $("cdaWire"), btn = $("cdaWireBtn"); if (!box) return false;
    on = v == null ? !on : !!v; try { root.localStorage.setItem(OKEY, on ? "1" : "0"); } catch (e) { /* fine */ }
    box.style.display = on ? "" : "none"; if (btn) btn.classList.toggle("on", on);
    if (!on) { marks = { file: "", lines: new Set() }; repaintGutter(); }
    if (on) paint(); return on;
  }
  async function paint(force) {
    const box = $("cdaWire"); if (!box || !on) return;
    const s = sk(); if (!s) { box.innerHTML = `<div class="cdbdim">Open a sketch (📝) - its wiring shows here.</div>`; return; }
    const v = await load(s.name, force), Wm = W(), P = (A().target() || {}).P;
    let h = `<div class="cdwbar"><button type="button" class="ghost${mode === "board" ? " on" : ""}" data-act="mode" data-m="board" title="The board as it is - every pin, each part beside the pins it uses">🔌 Board</button><button type="button" class="ghost${mode === "block" ? " on" : ""}" data-act="mode" data-m="block" title="A clean diagram - only the pins in use, straight lines">▦ Diagram</button><button type="button" class="ghost" data-act="zoom" data-z="-1" title="Smaller">➖</button><button type="button" class="ghost${zoom ? "" : " on"}" data-act="zoom" data-z="0" title="Fit the pane">⊡</button><button type="button" class="ghost" data-act="zoom" data-z="1" title="Bigger (scroll to move round)">➕</button><span style="flex:1"></span>`;
    h += `<button type="button" class="ghost" data-act="draw" title="✨ The AI writes the wiring of this sketch as it is (it changes the code only if a pin is wrong)">✨ Draw it</button><button type="button" class="ghost${editing ? " on" : ""}" data-act="edit" title="✏ The wiring as JSON - parts, wires, notes">✏</button>${v.w ? `<button type="button" class="ghost" data-act="svg" title="⬇ The picture as an .svg file">⬇ SVG</button>` : ""}</div>`;
    if (editing) h += `<div class="cdwedit"><textarea id="cdwJson" spellcheck="false">${esc(v.raw || Wm.toJson({ title: s.name, board: P ? P.id : "", parts: [], wires: [], notes: [] }))}</textarea><div><button type="button" data-act="savejson">💾 Save the wiring</button> <button type="button" class="ghost" data-act="edit">✗</button> <span class="cdbdim" id="cdwJsonNote"></span></div></div>`;
    if (!v.w) {
      h += `<div class="cdwempty">No wiring for <b>${esc(s.name)}</b> yet.<br>✨ <b>Draw it</b> - the AI works it out from the sketch, or ＋ New project in ✨ (it writes the sketch and the wiring together), or ✏ by hand.</div>`;
      box.innerHTML = h; return;
    }
    const checks = Wm.check(v.w, P, s.files), bad = checks.filter((c) => c.level !== "note").length;
    h += `<div class="cdwsvg${zoom ? " zoomed" : ""}" id="cdwSvg">${Wm.svg(v.w, P, { mode })}</div>`;
    h += `<div class="cdwtabs"><button type="button" class="ghost${tab === "checks" ? " on" : ""}" data-act="tab" data-t="checks">${bad ? "⚠" : "✓"} Checks ${checks.length ? "(" + checks.length + ")" : ""}</button><button type="button" class="ghost${tab === "parts" ? " on" : ""}" data-act="tab" data-t="parts">🧾 Parts (${v.w.parts.length})</button><button type="button" class="ghost${tab === "wires" ? " on" : ""}" data-act="tab" data-t="wires">〰 Connections (${v.w.wires.length})</button></div>`;
    h += `<div class="cdwlist">${tab === "parts" ? Wm.bomHtml(v.w) : tab === "wires" ? Wm.tableHtml(v.w) : Wm.checksHtml(checks)}</div>`;
    if (v.w.notes.length) h += `<ul class="wnotes">${v.w.notes.map((n) => `<li>📝 ${esc(n)}</li>`).join("")}</ul>`;
    if (v.errors.length) h += `<div class="cdbdim">${v.errors.map(esc).join(" · ")}</div>`;
    box.innerHTML = h; sized(); caret();
  }
  /** ➖ ⊡ ➕: fit the pane, or the picture's own size × 1.25^n */
  function sized() { const svg = $("cdwSvg") && $("cdwSvg").querySelector("svg"); if (!svg) return; const w0 = +svg.getAttribute("width") || 800; svg.style.width = zoom ? Math.round(w0 * Math.pow(1.25, zoom - 1)) + "px" : ""; }
  /* ---- wire <-> code ---- */
  function lines() { const s = sk(); return s ? W().codeLines(s.files) : {}; }
  function hot(gpios, wi) {
    const box = $("cdaWire"); if (!box) return;
    box.querySelectorAll(".wwire.hot, tr.hot, li.hot").forEach((e) => e.classList.remove("hot"));
    for (const g of gpios) box.querySelectorAll(`.wwire[data-gpio="${g}"]`).forEach((e) => e.classList.add("hot"));
    if (wi != null) box.querySelectorAll(`[data-w="${wi}"]`).forEach((e) => e.classList.add("hot"));
  }
  function markLines(g) {
    const f = curFile(), L = g == null ? [] : (lines()[g] || []).filter((x) => x.file === f).map((x) => x.line);
    marks = { file: f, lines: new Set(L) }; repaintGutter();
  }
  function repaintGutter() { if (A() && A().gutter) A().gutter(); }
  /** cdarduino.js asks for each gutter line's class: "wl" = a line of the wire under the mouse */
  function gutterMark(n) { return marks.file === curFile() && marks.lines.has(n); }
  function wireGpio(el) { const w = el && el.closest && el.closest("[data-w]"); if (!w) return null; const i = +w.dataset.w, s = sk(), v = s && cache.get(s.name); const x = v && v.w && v.w.wires[i]; if (!x) return { i, g: null }; const e = x.a.part === "board" ? x.a : x.b.part === "board" ? x.b : null; const m = e && /^GPIO(\d+)$/.exec(e.pin); return { i, g: m ? +m[1] : null }; }
  function caret() {
    const ta = $("cdaText"); if (!ta || !on) return;
    const line = ta.value.slice(0, ta.selectionStart).split("\n").length;
    hot(pinsOnLine(lines(), curFile(), line));
  }
  function wire() {
    const box = $("cdaWire"); if (!box || box.dataset.wired) return !!box;
    box.dataset.wired = "1";
    const btn = $("cdaWireBtn"); if (btn) { btn.onclick = () => show(); btn.classList.toggle("on", on); }
    box.style.display = on ? "" : "none";
    box.onclick = async (e) => {
      const b = e.target.closest && e.target.closest("[data-act]");
      if (b) {
        const a = b.dataset.act;
        if (a === "mode") { mode = b.dataset.m; try { root.localStorage.setItem(MKEY, mode); } catch (x) { /* fine */ } paint(); }
        else if (a === "tab") { tab = b.dataset.t; paint(); }
        else if (a === "zoom") { const z = +b.dataset.z; zoom = z === 0 ? 0 : Math.max(-3, Math.min(6, (zoom || 1) + z)); if (zoom === 0 && z !== 0) zoom = z > 0 ? 1 : -1; $("cdwSvg").classList.toggle("zoomed", !!zoom); sized(); box.querySelectorAll('[data-act="zoom"][data-z="0"]').forEach((x) => x.classList.toggle("on", !zoom)); }
        else if (a === "edit") { editing = !editing; paint(); }
        else if (a === "svg") downloadSvg();
        else if (a === "savejson") saveJson();
        else if (a === "draw") draw();
        return;
      }
      const hit = wireGpio(e.target);
      if (hit && hit.g != null) { const L = (lines()[hit.g] || []); const f = curFile(), first = L.find((x) => x.file === f) || L[0]; if (first && A().go) A().go({ file: first.file, line: first.line, col: 1, own: true, here: true }); }
    };
    box.onmouseover = (e) => { const hit = wireGpio(e.target); if (!hit) return; hot(hit.g != null ? [hit.g] : [], hit.i); markLines(hit.g); };
    box.onmouseout = (e) => { if (e.relatedTarget && box.contains(e.relatedTarget) && e.relatedTarget.closest && e.relatedTarget.closest("[data-w]")) return; markLines(null); caret(); };
    const ta = $("cdaText"); if (ta) { ta.addEventListener("click", caret); ta.addEventListener("keyup", caret); }
    if (on) paint();
    return true;
  }
  async function saveJson() {
    const s = sk(), t = $("cdwJson"), n = $("cdwJsonNote"); if (!s || !t) return;
    const r = W().parse(t.value); if (!r.w) { if (n) { n.textContent = "✗ " + r.errors[0]; n.style.color = "#ff8a80"; } return; }
    const res = await root.fetch("/api/arduino/wiring", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: s.name, wiring: t.value }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { if (n) { n.textContent = "✗ " + (j.error || res.statusText); n.style.color = "#ff8a80"; } return; }
    editing = false; cache.delete(s.name); paint();
  }
  function downloadSvg() {
    const s = sk(), v = s && cache.get(s.name); if (!v || !v.w) return;
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n` + W().svg(v.w, (A().target() || {}).P, { mode })], { type: "image/svg+xml" });
    const a = doc.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${s.name}-wiring${mode === "block" ? "-diagram" : ""}.svg`; doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  /** ✨ Draw it: the AI's ✨ Write, asked for the wiring of the sketch as it is */
  async function draw() {
    const AI = root.H3SketchAi; if (!AI || !A()) return;
    A().panel("cdAi", "cdaAiBtn", true);
    const t = doc.querySelector("#cdAi #cdiAsk"); if (t) t.value = "Change nothing in the code (unless a pin is wrong for this board) - give the wiring for this sketch as it is: every part it uses, how each is wired, and the notes about power.";
    return AI.ask("write");
  }
  function boot() { if (!wire()) { let n = 0; const t = root.setInterval(() => { if (wire() || ++n > 600) root.clearInterval(t); }, 500); } }
  if (doc) { if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot(); }
  root.H3WiringUi = { show, paint, reload, load, gutterMark, pinsOnLine, wire, draw, state: () => ({ on, mode, tab, editing, zoom, marks: { file: marks.file, lines: [...marks.lines] } }) };
})(typeof window !== "undefined" ? window : globalThis);
