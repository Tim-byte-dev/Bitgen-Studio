/* pcassist.js — 3.55.0: ✨ THE EDITOR ASSISTANT + VISUAL MARKUP (IMAGE-EDITOR-GAP Round 2 item 9 - Round 2 done),
 * window.PCAssist.
 *
 * Tim (verbatim): "can u finish round 2"
 *
 * Edit ▸ ✨ Assistant… (also the ✨ box on the quick bar, and "✨ Ask the assistant" in the Command Palette, Ctrl+K): say
 * what you want in your own words - "make it warmer and a bit brighter", "blur the background", "remove this", "put a
 * red balloon here", "add a vignette" - and the local LLM (the prompt docker's model, on this computer) works out the
 * steps from the editor's OWN commands, filters and adjustments, and they run, each its own undo step:
 *   a filter / adjustment with its settings, a new adjustment layer, a selection (subject, sky, all, none, invert, by
 *   words, your markup), a ✨ run of your image / edit model (generate, edit, remove, refine, new background - a new
 *   layer, through ⏳ Pending), or any menu command.
 * ✏ VISUAL MARKUP: press 🖊 Mark and draw on the picture (magenta) where a change should go - a loop is filled in, a line
 *   is the line. "this" / "here" in what you ask = the markup. ✕ clears it; it is never part of the picture.
 * ☐ Run the steps straight away (on) - off = the plan is shown with ▶ Run so you check it first. ↶ Undo all takes back
 * everything the last request did.
 * Pure (Node: scripts/test-ie35500.js): commandsOf(CMD), filtersOf(FILTERS), closedLoop(pts, tol), stepWords(step).
 */
(function (root) {
  "use strict";
  // the picture-editing families (the menus' File, Edit, Image, Layer, Select, Type, Shape, Path … commands); tools, views,
  // guides, documents, CAD and the window are left out - the list stays short enough for a local LLM's context
  const ALLOW = /^(file|edit|image|layer|style|fill|mask|vmask|sel|filter|type|shape|path|focus|auto|mode)\./;
  const SKIP = /^(edit\.assistant)$/;
  /** the editor's commands the LLM may use: [{id, label}] (the filter / adjustment menu items are left out - those are
   *  listed with their settings instead) */
  function commandsOf(CMD) {
    const out = [];
    for (const [id, c] of CMD instanceof Map ? CMD : new Map(Object.entries(CMD || {}))) {
      if (!c || !c.label || c.hidden || !ALLOW.test(id) || SKIP.test(id)) continue;
      out.push({ id, label: String(c.label).replace(/…$/, "").replace(/^[^\w(]+\s*/u, "").trim() || id });
    }
    return out;
  }
  /** the filters / adjustments with the settings a step may set (range / select / check / colour only) */
  function filtersOf(F) {
    return (F || []).map((f) => ({ id: f.id, name: f.name, group: f.group || "", params: (f.params || []).filter((p) => ["range", "select", "check", "color"].includes(p.type))
      .map((p) => Object.assign({ id: p.id, type: p.type }, p.type === "range" ? { min: p.min, max: p.max } : {}, p.type === "select" ? { options: p.options } : {})) }));
  }
  /** a stroke that ends near where it began (within tol px) is a loop - filled in */
  function closedLoop(pts, tol) {
    if (!pts || pts.length < 8) return false;
    const a = pts[0], b = pts[pts.length - 1]; let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return Math.hypot(a[0] - b[0], a[1] - b[1]) <= Math.max(tol, len * 0.12);
  }
  /** a step in words (the plan's list) */
  function stepWords(s) {
    if (!s) return "";
    if (s.filter) return `🎛 ${s.filter}` + (Object.keys(s.params || {}).length ? " (" + Object.entries(s.params).map(([k, v]) => `${k} ${v}`).join(", ") + ")" : "");
    if (s.adjust_layer) return `◐ new ${s.adjust_layer} layer` + (Object.keys(s.params || {}).length ? " (" + Object.entries(s.params).map(([k, v]) => `${k} ${v}`).join(", ") + ")" : "");
    if (s.select) return s.select === "words" ? `⬚ select "${s.words}"` : `⬚ select ${s.select}`;
    if (s.ai) return `✨ ${s.ai}${s.prompt ? ": " + s.prompt : ""} (${s.where}${s.strength ? ", " + s.strength + " %" : ""})`;
    if (s.cmd) return `▸ ${s.cmd}`;
    return "";
  }

  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, FX = root.IEFilters, D = root.PCDoc;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (t) => String(t == null ? "" : t).replace(/[<&"]/g, (c) => ({ "<": "&lt;", "&": "&amp;", '"': "&quot;" }[c]));
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.assist." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.assist." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    let marking = false, mark = null, markW = 0, markH = 0, stroke = null, busy = false, lastUndo = null;
    const log = [];
    /* ---- ✏ the markup: a canvas the picture's size, drawn in magenta on the overlay */
    function markCanvas() { if (!mark || markW !== S.w || markH !== S.h) { mark = doc.createElement("canvas"); mark.width = markW = S.w; mark.height = markH = S.h; } return mark; }
    function hasMark() { if (!mark || markW !== S.w || markH !== S.h) return false; const d = mark.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, S.w, S.h).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }
    function markMask(grow) {
      if (!hasMark()) return null;
      const d = mark.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, S.w, S.h).data, m = new Uint8Array(S.w * S.h);
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 20 ? 255 : 0;
      const g = Math.round(grow || 0); if (!g) return m;
      const out = new Uint8Array(m.length);                     // grown by g (a square) so a fill blends past the line
      for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (m[y * S.w + x]) for (let dy = -g; dy <= g; dy += Math.max(1, g >> 2)) for (let dx = -g; dx <= g; dx += Math.max(1, g >> 2)) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < S.w && yy < S.h) out[yy * S.w + xx] = 255; }
      return out;
    }
    function clearMark() { if (mark) mark.getContext("2d").clearRect(0, 0, mark.width, mark.height); if (E.drawOverlay) E.drawOverlay(); paintBar(); }
    if (E.overlayHooks) E.overlayHooks.push((g) => {
      if (stroke && stroke.pts.length > 1) { g.save(); g.strokeStyle = "rgba(255,0,200,0.8)"; g.lineWidth = stroke.w; g.lineCap = g.lineJoin = "round"; g.beginPath(); stroke.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore(); }
      if (mark && markW === S.w && markH === S.h) { g.save(); g.globalAlpha = 0.55; g.drawImage(mark, 0, 0); g.restore(); }
    });
    const stage = () => E.stage || doc.getElementById("ieStage");
    const posOf = (ev) => { const r = stage().getBoundingClientRect(); return [(ev.clientX - r.left - S.panX) / S.zoom, (ev.clientY - r.top - S.panY) / S.zoom]; };
    function down(ev) {
      if (!marking || ev.button !== 0 || !stage() || !stage().contains(ev.target)) return;
      ev.stopPropagation(); ev.preventDefault();
      stroke = { pts: [posOf(ev)], w: Math.max(4, 14 / (S.zoom || 1)) };
    }
    function move(ev) { if (!stroke) return; ev.stopPropagation(); stroke.pts.push(posOf(ev)); if (E.drawOverlay) E.drawOverlay(); }
    function up(ev) {
      if (!stroke) return; if (ev) ev.stopPropagation();
      const g = markCanvas().getContext("2d"); g.fillStyle = g.strokeStyle = "#ff00c8"; g.lineWidth = stroke.w; g.lineCap = g.lineJoin = "round";
      g.beginPath(); stroke.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      if (closedLoop(stroke.pts, 12 / (S.zoom || 1))) { g.closePath(); g.fill(); }
      g.stroke(); stroke = null; if (E.drawOverlay) E.drawOverlay(); paintBar();
    }
    function setMarking(on) {
      marking = on == null ? !marking : !!on;
      if (marking) { win.addEventListener("pointerdown", down, true); win.addEventListener("pointermove", move, true); win.addEventListener("pointerup", up, true); }
      else { win.removeEventListener("pointerdown", down, true); win.removeEventListener("pointermove", move, true); win.removeEventListener("pointerup", up, true); stroke = null; }
      if (stage()) stage().style.cursor = marking ? "crosshair" : "";
      paintBar(); if (marking) say("🖊 draw on the picture where the change should go - a loop is filled in; then say what to do there");
      return marking;
    }
    /* ---- what the LLM is told */
    function context(ask) {
      const L = E.layer && E.layer();
      return { ask, commands: commandsOf(E.ui.CMD), filters: filtersOf(FX && FX.FILTERS), adjust: ((D && D.ADJ_KINDS) || []).map((k) => k[0]),
        state: { w: S.w, h: S.h, selection: !!(E.hasSel && E.hasSel()), markup: hasMark(), layers: (S.layers || []).map((x) => ({ name: x.name, type: x.type, visible: x.visible, active: x === L })) } };
    }
    /* ---- running a step */
    async function runStep(s) {
      if (s.filter) {
        if (!S.w) return "open a picture first";
        const f = FX && FX.byId(s.filter); if (!f) return "no such filter";
        return E.applyFilter(s.filter, s.params || {}, f.name) ? "" : "the active layer cannot take a filter";
      }
      if (s.adjust_layer) {
        E.newAdjust(s.adjust_layer); const L = E.layer();
        if (!L || L.type !== "adjust") return "the adjustment layer was not made";
        if (Object.keys(s.params || {}).length) E.setLayer(L, "✨ assistant: " + s.adjust_layer, (x) => { Object.assign(x.adj.params, s.params); });
        return "";
      }
      if (s.select) {
        switch (s.select) {
          case "subject": if (!E.subject) return "Select Subject is not loaded"; await E.subject.selectSubject(); return "";
          case "sky": if (!E.refine || !E.refine.selectSky) return "Select Sky is not loaded"; E.refine.selectSky(); return "";
          case "all": E.selectAll(); return "";
          case "none": E.deselect(); return "";
          case "invert": E.selectInverse(); return "";
          case "markup": { const m = markMask(0); if (!m) return "nothing is marked - 🖊 Mark and draw on the picture first"; E.changeSel(m, "select: markup"); return ""; }
          case "words": if (!E.segByWords) return "Segment Anything is not loaded"; await E.segByWords(s.words, "selection"); return "";
        }
        return "unknown selection";
      }
      if (s.ai) {
        if (!E.runAI) return "the AI is not connected";
        const o = { mode: s.ai, prompt: s.prompt || "", direct: true, keep: E.layer && E.layer(), label: "✨ assistant: " + s.ai };
        if (s.where === "markup") { const m = markMask(Math.max(4, Math.round(Math.min(S.w, S.h) / 100))); if (!m) return "nothing is marked - 🖊 Mark and draw where first"; o.mask = m; }
        else if (s.where === "all") o.mask = new Uint8Array(S.w * S.h).fill(255);
        if (s.strength) o.strength = s.strength;
        await E.runAI(o);
        return "";
      }
      if (s.cmd) { const c = E.ui.CMD.get(s.cmd); if (!c) return "no such command"; if (c.enabled && !c.enabled()) return "not available now"; E.ui.run(s.cmd); return ""; }
      return "an empty step";
    }
    async function runSteps(steps, entry) {
      const u0 = S.undo.length; lastUndo = { from: u0 };
      for (let i = 0; i < steps.length; i++) {
        let err = ""; try { err = await runStep(steps[i]); } catch (e) { err = (e && e.message) || String(e); }
        entry.done[i] = err ? "✗ " + err : "✓"; paintLog();
      }
      lastUndo.to = S.undo.length; paintBar();
      return entry;
    }
    function undoAll() {
      if (!lastUndo) return 0; let n = 0;
      while (S.undo.length > lastUndo.from && n < 50) { E.undo(); n++; }
      lastUndo = null; paintBar(); say(n ? `↶ took back ${n} step${n === 1 ? "" : "s"}` : "nothing to take back");
      return n;
    }
    /* ---- asking */
    async function ask(text, opts) {
      const q = String(text || "").trim(); if (!q) return null;
      const llmFile = String((opts && opts.llm_file) || "");   // 3.454.2: an agent's ask runs on the agent's model (no model swap)
      if (!S.w) return say("open a picture first"), null;
      if (busy) return say("✨ the assistant is still on the last request"), null;
      open();
      const entry = { q, reply: "", steps: [], done: [], err: "" }; log.push(entry); paintLog();
      busy = true; paintBar();
      try {
        const go = async () => { const r = await win.fetch("/api/imageedit/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign(context(q), llmFile ? { llm_file: llmFile } : {})) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "the assistant did not answer"); return j; };
        const j = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("✨ The assistant is thinking", go) : go());
        entry.reply = j.reply || ""; entry.steps = j.steps || []; entry.done = entry.steps.map(() => ""); paintLog();
        if (entry.steps.length && auto()) await runSteps(entry.steps, entry);
        say("✨ " + (entry.reply || (entry.steps.length ? `${entry.steps.length} step(s)` : "nothing to change")));
      } catch (e) { entry.err = (e && e.message) || String(e); paintLog(); say("✨ assistant: " + entry.err); }
      finally { busy = false; paintBar(); }
      return entry;
    }
    const auto = () => store.get("auto", true) !== false;
    /* ---- the panel */
    function open() {
      let el = doc.getElementById("pcAsstDlg");
      if (el) { el.style.display = ""; return el; }
      el = doc.createElement("div"); el.id = "pcAsstDlg";
      el.style.cssText = "position:fixed;right:24px;bottom:70px;z-index:9000;width:340px;max-height:70vh;display:flex;flex-direction:column;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px";
      el.innerHTML = `<div style="display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--pc-line,#444)"><b>✨ Assistant</b><span style="color:var(--pc-dim,#999);flex:1">your words → the editor's own steps</span><button type="button" class="ghost" id="paX" title="Close (the markup stays)">✕</button></div>
        <div id="paLog" style="flex:1;overflow:auto;padding:8px 10px;display:flex;flex-direction:column;gap:8px;min-height:90px"></div>
        <div style="padding:6px 10px;border-top:1px solid var(--pc-line,#444);display:flex;gap:4px;align-items:center;flex-wrap:wrap">
          <button type="button" class="ghost" id="paMark" title="Visual markup: draw on the picture where a change should go">🖊 Mark</button>
          <button type="button" class="ghost" id="paClear" title="Clear the markup">✕ marks</button>
          <button type="button" class="ghost" id="paUndo" title="Take back everything the last request did">↶ Undo all</button>
          <label style="margin-left:auto" title="Off = the plan is shown first, with ▶ Run"><input type="checkbox" id="paAuto"${auto() ? " checked" : ""}> Run straight away</label></div>
        <div style="display:flex;gap:4px;padding:0 10px 10px"><textarea id="paIn" rows="2" placeholder="Say what to do - &quot;warmer and brighter&quot;, &quot;remove this&quot;, &quot;blur the background&quot;…" style="flex:1;resize:vertical"></textarea><button type="button" id="paGo">Send</button></div>`;
      doc.body.appendChild(el);
      const q = (id) => el.querySelector("#" + id);
      q("paX").onclick = () => { el.style.display = "none"; setMarking(false); };
      q("paMark").onclick = () => setMarking();
      q("paClear").onclick = () => clearMark();
      q("paUndo").onclick = () => undoAll();
      q("paAuto").onchange = () => store.set("auto", q("paAuto").checked);
      const send = () => { const t = q("paIn").value; q("paIn").value = ""; ask(t); };
      q("paGo").onclick = send;
      q("paIn").addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
      if (E.ui.dragDialog) { try { E.ui.dragDialog(el); } catch (e) { /* fixed */ } }
      paintLog(); paintBar();
      return el;
    }
    function paintBar() {
      const el = doc.getElementById("pcAsstDlg"); if (!el) return;
      const m = el.querySelector("#paMark"); m.classList.toggle("on", marking); m.style.outline = marking ? "1px solid var(--tiger,#f59e2c)" : "";
      el.querySelector("#paClear").disabled = !hasMark();
      el.querySelector("#paUndo").disabled = !lastUndo || busy;
      el.querySelector("#paGo").disabled = busy; el.querySelector("#paGo").textContent = busy ? "…" : "Send";
    }
    function paintLog() {
      const box = doc.getElementById("paLog"); if (!box) return;
      box.innerHTML = log.slice(-12).map((e, k) => {
        const i = log.length - Math.min(12, log.length) + k;
        const steps = e.steps.length ? `<ol style="margin:4px 0 0 16px;padding:0">${e.steps.map((s, j) => `<li>${esc(stepWords(s))} <b>${esc(e.done[j] || "")}</b></li>`).join("")}</ol>` + (e.steps.length && !e.done.some(Boolean) && !auto() ? `<button type="button" class="ghost" data-run="${i}">▶ Run</button>` : "") : "";
        return `<div><div style="color:var(--pc-dim,#999)">🧑 ${esc(e.q)}</div><div>✨ ${e.err ? `<span style="color:var(--bad,#e55)">${esc(e.err)}</span>` : esc(e.reply || (e.steps.length ? "" : "…"))}</div>${steps}</div>`;
      }).join("") || `<div style="color:var(--pc-dim,#999)">Ask in your own words. 🖊 Mark first to point at a place ("remove this", "make this red").</div>`;
      box.querySelectorAll("[data-run]").forEach((b) => { b.onclick = () => { const e = log[+b.dataset.run]; if (e) runSteps(e.steps, e); }; });
      box.scrollTop = box.scrollHeight;
    }
    E.assist = { ask, open, runStep, runSteps, undoAll, setMarking, clearMark, markMask, hasMark, context, log: () => log, marking: () => marking };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("edit.assistant", "✨ Assistant…", "", () => { open(); const t = doc.getElementById("paIn"); if (t) t.focus(); }, {}, ["Edit", "edit.histsrc", true]);
    // the quick bar: an ✨ ask box (natural-language edits right under the menus)
    if (E.quickBar && E.quickBar.el && !doc.getElementById("pcQbAsk")) {
      const box = doc.createElement("input"); box.type = "text"; box.id = "pcQbAsk"; box.placeholder = "✨ Ask the assistant…";
      box.title = "Say what to do with the picture - the local LLM runs the editor's own steps (Enter)";
      box.style.cssText = "margin-left:auto;width:240px;height:22px;font-size:12px";
      box.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && box.value.trim()) { const t = box.value; box.value = ""; ask(t); } });
      E.quickBar.el.appendChild(box);
    }
    // the Command Palette (Ctrl+K): what you typed can go to the assistant
    const prevDlg = E.ui.onDialog;
    E.ui.onDialog = function (d, title) {
      if (prevDlg) { try { prevDlg.apply(this, arguments); } catch (e) { /* the player */ } }
      if (title !== "Command Palette" || !d || !d.querySelector) return;
      const inp = d.querySelector("#pdQ"), list = d.querySelector("#pdList"); if (!inp || !list) return;
      const row = doc.createElement("div"); row.className = "kxlayer"; row.id = "pdAsk"; row.style.cssText = "margin-top:4px;display:none;cursor:pointer";
      list.insertAdjacentElement("afterend", row);
      const paint = () => { const t = inp.value.trim(); row.style.display = t.split(/\s+/).length >= 2 ? "" : "none"; row.innerHTML = `<span class="nm">✨ Ask the assistant: ${esc(t)}</span><span style="color:var(--pc-dim)">Ctrl+Enter</span>`; };
      inp.addEventListener("input", paint);
      const go = () => { const t = inp.value.trim(); if (!t) return; d.remove(); ask(t); };
      row.onclick = go;
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.ctrlKey) { e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation(); go(); } }, true);
    };
  }
  const api = { commandsOf, filtersOf, closedLoop, stepWords, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCAssist = api;
})(typeof window !== "undefined" ? window : globalThis);
