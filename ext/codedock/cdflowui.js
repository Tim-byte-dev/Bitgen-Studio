/* ext/codedock/cdflowui.js — 3.492.0: 🔀 FLOW beside the sketch in the 📝 panel (window.H3FlowUi). The open file's functions drawn as a flow
 * chart by H3Flow (cdflow.js) from the editor's own text (unsaved changes too):
 *   the function the caret is in (↔ follows the caret) or one picked in the list · ➖ ⊡ ➕ · ⬇ SVG
 *   CHART <-> CODE: click a box = the editor goes to its line; ↗ on a call box = the function it calls (in any of the sketch's files);
 *   hover a box = its lines marked in the gutter; the caret on a line = its box glows. It redraws as you type (after a short pause).
 * Tim (21 Dec): "go with the code dockers flow chart" - picked in 3.483.0 with the wiring ("Code as a flow chart"). */
(function (root) {
  "use strict";
  const doc = root.document;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (id) => doc && doc.getElementById(id);
  const A = () => root.H3Arduino, F = () => root.H3Flow;
  const OKEY = "h3.codedock.flowon";
  let on = false, pick = "", zoom = 0, marks = { file: "", l1: 0, l2: -1 }, sig = "", model = null, shownFn = null, timer = 0;
  try { on = root.localStorage.getItem(OKEY) === "1"; } catch (e) { /* fine */ }
  const sk = () => (A() && A().sketch && A().sketch()) || null;
  const curFile = () => { const s = A() && A().state && A().state(); return s && s.sk && s.sk.files[s.cur] ? s.sk.files[s.cur].name : ""; };
  const text = () => { const ta = $("cdaText"); return ta ? ta.value : ""; };
  const caretLine = () => { const ta = $("cdaText"); return ta ? ta.value.slice(0, ta.selectionStart).split("\n").length : 1; };
  /** the sketch's files with the open one as it is in the editor now */
  function files() { const s = sk(), f = curFile(), t = text(); return s ? s.files.map((x) => (x.name === f ? { name: x.name, text: t } : x)) : []; }
  function show(v) {
    const box = $("cdaFlow"), btn = $("cdaFlowBtn"); if (!box) return false;
    on = v == null ? !on : !!v; try { root.localStorage.setItem(OKEY, on ? "1" : "0"); } catch (e) { /* fine */ }
    box.style.display = on ? "" : "none"; if (btn) btn.classList.toggle("on", on);
    if (!on) { marks = { file: "", l1: 0, l2: -1 }; repaintGutter(); }
    if (on) paint(true); return on;
  }
  /** parse again when the file or its text changed */
  function model_() {
    const f = curFile(), t = text(), s = f + "\u0000" + t.length + "\u0000" + hash(t);
    if (s !== sig || !model) { sig = s; model = /\.(ino|cpp|c|h|hpp)$/i.test(f) ? F().parseIn(t, files()) : { fns: [] }; }
    return model;
  }
  function hash(t) { let h = 0; for (let i = 0; i < t.length; i += 7) h = (h * 31 + t.charCodeAt(i)) | 0; return h; }
  /** the function to draw: the picked one, else the one the caret is in, else setup / the first */
  function chosen(m) {
    if (pick) { const f = m.fns.find((x) => x.name === pick); if (f) return f; }
    return F().fnAt(m, caretLine()) || m.fns.find((x) => /(^|::)loop$/.test(x.name)) || m.fns.find((x) => /(^|::)setup$/.test(x.name)) || m.fns[0] || null;
  }
  function paint(force) {
    const box = $("cdaFlow"); if (!box || !on) return;
    const s = sk(); if (!s) { box.innerHTML = `<div class="cdbdim">Open a sketch (📝) - its code shows here as a flow chart.</div>`; return; }
    const m = model_(), fn = chosen(m);
    if (!force && fn && shownFn && fn.name === shownFn.name && fn.line === shownFn.line && box.querySelector("svg") && box.dataset.sig === sig) { caret(); return; }
    shownFn = fn; box.dataset.sig = sig;
    let h = `<div class="cdwbar"><select id="cdfPick" title="The function drawn - ↔ = the one the caret is in"><option value="">↔ follows the caret${!pick && fn ? " (" + esc(fn.name) + ")" : ""}</option>${m.fns.map((f) => `<option value="${esc(f.name)}"${pick === f.name ? " selected" : ""}>${esc(f.name)}()  · line ${f.line}</option>`).join("")}</select>`;
    h += `<button type="button" class="ghost" data-act="zoom" data-z="-1" title="Smaller">➖</button><button type="button" class="ghost${zoom ? "" : " on"}" data-act="zoom" data-z="0" title="Fit the pane's width">⊡</button><button type="button" class="ghost" data-act="zoom" data-z="1" title="Bigger (scroll to move round)">➕</button><span style="flex:1"></span>`;
    h += fn ? `<span class="cdbdim">${F().count(fn.body)} steps</span><button type="button" class="ghost" data-act="svg" title="⬇ This chart as an .svg file">⬇ SVG</button>` : "";
    h += `</div>`;
    if (!m.fns.length) h += `<div class="cdwempty">${/\.(ino|cpp|c|h|hpp)$/i.test(curFile()) ? `No functions in <b>${esc(curFile())}</b> yet.` : `<b>${esc(curFile())}</b> is not C / C++ - pick the sketch's .ino tab.`}</div>`;
    else h += `<div class="cdfsvg${zoom ? " zoomed" : ""}" id="cdfSvg">${F().svg(fn)}</div><div class="cdbdim cdfhelp">Click a box = its line in the code · ↗ = the function it calls · the caret's box glows · yes ↓ no →</div>`;
    box.innerHTML = h; sized(); caret();
  }
  function sized() { const svg = $("cdfSvg") && $("cdfSvg").querySelector("svg"); if (!svg) return; const w0 = +svg.getAttribute("width") || 600; svg.style.width = zoom ? Math.round(w0 * Math.pow(1.25, zoom - 1)) + "px" : ""; }
  /** the caret's box glows (and the chart follows the caret into another function) */
  function caret() {
    const box = $("cdaFlow"); if (!box || !on) return;
    const m = model_();
    if (!pick) { const f = F().fnAt(m, caretLine()); if (f && shownFn && (f.name !== shownFn.name || f.line !== shownFn.line)) return paint(true); }
    box.querySelectorAll(".fnode.hot").forEach((e) => e.classList.remove("hot"));
    const n = shownFn && F().nodeAt(shownFn, caretLine());
    const el = n ? [...box.querySelectorAll(".fnode")].find((e) => +e.dataset.l1 === n.l1 && +e.dataset.l2 === n.l2 && !e.classList.contains("fcase")) : null;
    if (el) { el.classList.add("hot"); keepInView(el); }
  }
  function keepInView(el) {
    const pane = $("cdfSvg"); if (!pane) return;
    const r = el.getBoundingClientRect(), p = pane.getBoundingClientRect();
    if (r.top < p.top + 10 || r.bottom > p.bottom - 10) pane.scrollTop += (r.top - p.top) - p.height / 3;
  }
  function repaintGutter() { if (A() && A().gutter) A().gutter(); }
  /** cdarduino.js asks for each gutter line: is it a line of the box under the mouse? */
  function gutterMark(n) { return on && marks.file === curFile() && n >= marks.l1 && n <= marks.l2; }
  function goLine(file, line) { if (A() && A().go) A().go({ file, line, col: 1, own: true, here: true }); }
  function wire() {
    const box = $("cdaFlow"); if (!box || box.dataset.wired) return !!box;
    box.dataset.wired = "1";
    const btn = $("cdaFlowBtn"); if (btn) { btn.onclick = () => show(); btn.classList.toggle("on", on); }
    box.style.display = on ? "" : "none";
    box.onclick = (e) => {
      const b = e.target.closest && e.target.closest("[data-act]");
      if (b) {
        const a = b.dataset.act;
        if (a === "zoom") { const z = +b.dataset.z; zoom = z === 0 ? 0 : Math.max(-3, Math.min(6, (zoom || 1) + z)); if (zoom === 0 && z !== 0) zoom = z > 0 ? 1 : -1; const sv = $("cdfSvg"); if (sv) sv.classList.toggle("zoomed", !!zoom); sized(); box.querySelectorAll('[data-act="zoom"][data-z="0"]').forEach((x) => x.classList.toggle("on", !zoom)); }
        else if (a === "svg") downloadSvg();
        return;
      }
      const go = e.target.closest && e.target.closest(".fgo");
      if (go) {                                                    // ↗ the function a call box calls (any of the sketch's files)
        const name = go.dataset.fn, def = F().index(files()).find((x) => x.name === name);
        if (def) { goLine(def.file, def.line); if (!pick) setTimeout(() => paint(true), 30); }
        return;
      }
      const n = e.target.closest && e.target.closest(".fnode");
      if (n) goLine(curFile(), +n.dataset.l1);
    };
    box.onchange = (e) => { if (e.target && e.target.id === "cdfPick") { pick = e.target.value; paint(true); } };
    box.onmouseover = (e) => { const n = e.target.closest && e.target.closest(".fnode"); if (!n) return; marks = { file: curFile(), l1: +n.dataset.l1, l2: +n.dataset.l2 }; repaintGutter(); };
    box.onmouseout = (e) => { if (e.relatedTarget && box.contains(e.relatedTarget) && e.relatedTarget.closest && e.relatedTarget.closest(".fnode")) return; marks = { file: "", l1: 0, l2: -1 }; repaintGutter(); };
    const ta = $("cdaText");
    if (ta) {
      ta.addEventListener("click", caret); ta.addEventListener("keyup", (e) => { if (!/^(Arrow|Page|Home|End)/.test(e.key)) return; caret(); });
      ta.addEventListener("input", () => { root.clearTimeout(timer); timer = root.setTimeout(() => { if (on) paint(); }, 450); });
    }
    // another tab or sketch opened: redraw it, following the caret again (a light check - the panel has no event for it)
    root.setInterval(() => { if (!on) return; const k = ((sk() && sk().name) || "") + "/" + curFile(); if (k !== shownFile) { shownFile = k; pick = ""; paint(true); } }, 700);
    if (on) paint(true);
    return true;
  }
  let shownFile = "";
  function downloadSvg() {
    const s = sk(); if (!s || !shownFn) return;
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n` + F().svg(shownFn)], { type: "image/svg+xml" });
    const a = doc.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${s.name}-${shownFn.name.replace(/[^\w-]+/g, "_")}-flow.svg`; doc.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function boot() { if (!wire()) { let n = 0; const t = root.setInterval(() => { if (wire() || ++n > 600) root.clearInterval(t); }, 500); } }
  if (doc) { if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot(); }
  root.H3FlowUi = { show, paint, gutterMark, wire, state: () => ({ on, pick, zoom, fn: shownFn ? shownFn.name : "", marks: Object.assign({}, marks) }) };
})(typeof window !== "undefined" ? window : globalThis);
