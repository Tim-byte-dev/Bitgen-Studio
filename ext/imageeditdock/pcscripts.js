/* pcscripts.js — SCRIPTS (3.72.0), window.PCScripts.
 *
 * Tim: "finish the 3d path then start round 4" - IMAGE-EDITOR-GAP Round 4 item 14: a documented JavaScript API over the
 * editor's commands (the same ones Actions record), run from a panel.
 *
 * File ▸ 📜 Scripts… (Alt+Shift+Ctrl+J; Window ▸ Scripts) opens the Scripts panel: the project's scripts
 * (projects/<p>/editor_scripts/*.js - lib/editorScripts.js) and the built-in examples, a code box, ▶ Run (Ctrl+Enter),
 * 💾 Save, 🗑 Delete, New, 📖 API (the reference below), ↶ Undo the run (every step the run made, in one go), and what
 * the script logged. A script is the body of an async function given `bg` - it can await. It runs in the editor with
 * everything the page can do: run only scripts you trust.
 *   API (the editor's own commands underneath - every change is an ordinary undo step):
 *     bg.doc()  bg.layers()  bg.layer(which)  bg.active()  bg.newLayer(name)  bg.text(words, opts)  bg.fill(color, rect)
 *     bg.select(x, y, w, h)  bg.selectAll()  bg.deselect()  bg.filter(id, params)  bg.filters()  bg.run(id)
 *     bg.commands(match)  bg.action(set, name)  bg.undo(n)  bg.redo(n)  bg.pixel(x, y)  bg.log(...)  bg.wait(ms)  bg.ask(q, d)
 *   a layer handle: {id, name, type, select(), rename(n), show(on), opacity(pct), blend(mode), duplicate(), remove()}
 * API_DOC (pure) is the one list the 📖 reference and the Guide come from. Pure (Node: scripts/test-ie37200.js):
 * API_DOC, EXAMPLES, fmt(v), refText().
 */
(function (root) {
  "use strict";
  const API_DOC = [
    ["bg.doc()", "the picture: {w, h, name, bits, layers} (null with no picture open)"],
    ["bg.layers()", "every layer, bottom first: [{index, id, name, type, visible, opacity (%), blend}]"],
    ["bg.layer(which)", "a layer handle - by name, by index (0 = the bottom one) or none for the picked layer"],
    ["bg.active()", "the picked layer's handle"],
    ["bg.newLayer(name)", "a new empty picture layer above the picked one (picked) -> its handle"],
    ["bg.text(words, {x, y, size, font, color, bold, italic})", "a new text layer -> its handle"],
    ["bg.fill(color, {x, y, w, h})", "fill the picked picture layer: a rectangle, else the selection, else all of it"],
    ["bg.select(x, y, w, h)", "a rectangular selection (px)"],
    ["bg.selectAll(), bg.deselect()", "select everything / nothing"],
    ["bg.filter(id, params)", "a filter / adjustment by its id with its settings (no dialog) -> true when applied"],
    ["bg.filters()", "the filter ids (the ones Actions record)"],
    ["bg.run(id)", "any menu command by its id (its dialog opens and is waited for) - await it"],
    ["bg.commands(match)", "the command ids: [{id, label, key}] (match = words in the id or the label)"],
    ["bg.action(set, name)", "play a recorded Action - await it"],
    ["bg.undo(n), bg.redo(n)", "step back / forward"],
    ["bg.pixel(x, y)", "the picture's colour there: [r, g, b, a] (all layers)"],
    ["bg.log(...)", "write to the panel's output"],
    ["bg.wait(ms)", "await a pause"],
    ["bg.ask(question, default)", "await a typed answer (null = Cancel)"],
    ["layer handle", "{id, name, type, select(), rename(name), show(true|false), opacity(pct), blend(mode), duplicate(), remove()}"],
  ];
  const EXAMPLES = [
    ["Example: a title on a new layer", `// a white title near the top, then a soft drop shadow look from a darker copy\nconst d = bg.doc(); if (!d) throw new Error("open a picture first");\nconst t = bg.text("My Title", { x: Math.round(d.w * 0.08), y: Math.round(d.h * 0.06), size: Math.round(d.h / 10), color: "#ffffff", bold: true });\nbg.log("made", t.name);`],
    ["Example: list the layers", `for (const L of bg.layers()) bg.log(L.index, L.type, L.name, L.visible ? "" : "(hidden)", L.opacity + "%");`],
    ["Example: a red frame", `const d = bg.doc(); if (!d) throw new Error("open a picture first");\nconst L = bg.newLayer("Frame"); const b = Math.max(4, Math.round(Math.min(d.w, d.h) * 0.03));\nbg.fill("#c0392b", { x: 0, y: 0, w: d.w, h: b }); bg.fill("#c0392b", { x: 0, y: d.h - b, w: d.w, h: b });\nbg.fill("#c0392b", { x: 0, y: 0, w: b, h: d.h }); bg.fill("#c0392b", { x: d.w - b, y: 0, w: b, h: d.h });\nbg.log("frame on", L.name);`],
    ["Example: every layer half see-through", `for (const L of bg.layers()) bg.layer(L.index).opacity(50);\nbg.log(bg.layers().length, "layers at 50 %");`],
  ];
  const fmt = (v) => { if (typeof v === "string") return v; try { return JSON.stringify(v); } catch (e) { return String(v); } };
  const refText = () => API_DOC.map(([a, b]) => a + "  —  " + b).join("\n");
  const pure = { API_DOC, EXAMPLES, fmt, refText };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, win = doc.defaultView || root;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    let out = null;                     // the panel's output (a function while the panel is open)
    const need = () => { if (!S.w) throw new Error("open a picture first"); };
    function byWhich(which) {
      if (which == null) return E.layer();
      if (typeof which === "number") return S.layers[which] || null;
      if (typeof which === "object" && which.id != null) return S.layers.find((l) => l.id === which.id) || null;
      return S.layers.find((l) => l.name === String(which)) || null;
    }
    function handle(L) {
      if (!L) return null;
      const id = L.id, get = () => S.layers.find((l) => l.id === id);
      const op = (label, f) => { const x = get(); if (!x) throw new Error("that layer is gone"); E.structOp(label, () => f(x)); E.renderLayersPanel(); E.renderSoon(); return h; };
      const h = {
        id, get name() { const x = get(); return x ? x.name : null; }, get type() { const x = get(); return x ? x.type : null; },
        select() { const x = get(); if (x) { E.setActive(S.layers.indexOf(x)); E.renderLayersPanel(); } return h; },
        rename: (n) => op("rename layer", (x) => { x.name = String(n); }),
        show: (on) => op(on === false ? "hide layer" : "show layer", (x) => { x.visible = on !== false; }),
        opacity: (p) => op("opacity", (x) => { x.opacity = Math.max(0, Math.min(100, +p)) / 100; }),
        blend: (m) => op("blend mode", (x) => { x.blend = String(m); }),
        duplicate() { h.select(); E.duplicateLayer(); return handle(E.layer()); },
        remove() { h.select(); E.deleteLayer(); return null; },
      };
      return h;
    }
    const bg = {
      doc: () => (S.w ? { w: S.w, h: S.h, name: S.name || "", bits: S.bits === 16 ? 16 : 8, layers: S.layers.length } : null),
      layers: () => S.layers.map((l, index) => ({ index, id: l.id, name: l.name, type: l.type, visible: l.visible !== false, opacity: Math.round((l.opacity == null ? 1 : l.opacity) * 100), blend: l.blend || "normal" })),
      layer: (w) => handle(byWhich(w)),
      active: () => handle(E.layer()),
      newLayer(name) { need(); const L = E.makeLayer(name || "Layer", S.w, S.h); E.addLayer(L, "new layer", false); return handle(L); },
      text(words, o) {
        need(); const x = o || {}, L = E.makeLayer(x.name || String(words).slice(0, 30) || "Text", S.w, S.h, "text");
        L.text = Object.assign({}, D.TEXT_DEFAULT, { str: String(words == null ? "" : words), x: +x.x || 0, y: +x.y || 0, size: +x.size || 48, font: x.font || D.TEXT_DEFAULT.font, color: x.color || "#000000", weight: x.bold ? 700 : (+x.weight || 400), italic: !!x.italic });
        D.rasterize(L); E.addLayer(L, "text", false); return handle(L);
      },
      fill(color, r) {
        need();
        if (r && isFinite(r.w)) return E.pxOp("fill", (c, g) => { g.fillStyle = color || S.fg; g.fillRect(+r.x || 0, +r.y || 0, +r.w, +r.h); });
        return E.fillSelection ? E.fillSelection(color || S.fg) : false;
      },
      select(x, y, w, h) { need(); const m = new Uint8Array(S.w * S.h), x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(S.w, Math.ceil(x + w)), y1 = Math.min(S.h, Math.ceil(y + h)); for (let yy = y0; yy < y1; yy++) m.fill(255, yy * S.w + x0, yy * S.w + x1); E.changeSel(m); return true; },
      selectAll() { need(); E.selectAll(); return true; },
      deselect() { if (E.hasSel && E.hasSel()) E.deselect(); return true; },
      filter(id, params) { need(); return !!E.applyFilter(String(id), params || {}, String(id)); },
      filters() { const F = win.IEFilters; return F && F.FILTERS ? F.FILTERS.map((f) => f.id) : []; },
      async run(id) { if (!E.ui.CMD.get(id)) throw new Error("no command " + id + " - bg.commands() lists them"); if (E.actions && E.actions.runStep) await E.actions.runStep({ kind: "cmd", id }); else E.ui.run(id); return true; },
      commands(match) { const q = String(match || "").toLowerCase(); return [...E.ui.CMD.entries()].map(([id, c]) => ({ id, label: c.label, key: c.key || "" })).filter((c) => !q || c.id.toLowerCase().includes(q) || String(c.label).toLowerCase().includes(q)); },
      async action(set, name) {
        const sets = E.actions ? E.actions.sets() : [], st = sets.find((x) => x.name === set), a = st && st.actions.find((x) => x.name === name);
        if (!a) throw new Error(`no action "${name}" in "${set}"`); const r = await E.actions.play(a, 0, true); if (r && r.error) throw new Error(r.error); return true;
      },
      undo(n) { for (let i = 0; i < (n || 1); i++) E.undo(); },
      redo(n) { for (let i = 0; i < (n || 1); i++) E.redo(); },
      pixel(x, y) { need(); const F = E.flatten(); return Array.from(F.getContext("2d").getImageData(Math.floor(x), Math.floor(y), 1, 1).data); },
      log: (...a) => { const s = a.map(fmt).join(" "); if (out) out(s); else say("📜 " + s); },
      wait: (ms) => new Promise((ok) => win.setTimeout(ok, Math.max(0, +ms || 0))),
      ask: (q, d) => new Promise((ok) => { const dl = E.ui.dialog("📜 Script asks", `<div style="margin-bottom:6px">${esc(q)}</div><input type="text" id="scAsk" value="${esc(d == null ? "" : d)}" style="width:100%">`, (x) => { ok(x.querySelector("#scAsk").value); }, { cancel: () => ok(null) }); const i = dl && dl.querySelector("#scAsk"); if (i) i.focus(); }),
    };
    const AsyncFunction = Object.getPrototypeOf(async function () { /* */ }).constructor;
    /** run a script's text -> {ok, steps (undo steps made), error, ms} */
    async function runScript(code, log) {
      const u0 = S.undo.length, t0 = Date.now(), prev = out; if (log) out = log;
      try {
        await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("📜 Running the script", () => new AsyncFunction("bg", String(code || ""))(bg)) : new AsyncFunction("bg", String(code || ""))(bg));
        return { ok: true, steps: Math.max(0, S.undo.length - u0), ms: Date.now() - t0 };
      } catch (e) {
        return { ok: false, error: String((e && e.message) || e), line: lineOf(e), steps: Math.max(0, S.undo.length - u0), ms: Date.now() - t0 };
      } finally { out = prev; E.renderLayersPanel(); E.renderSoon(); }
    }
    function lineOf(e) { const m = /<anonymous>:(\d+):\d+/.exec(String(e && e.stack || "")); return m ? Math.max(1, +m[1] - 2) : null; }

    /* ---- the panel */
    const api = (u, o) => win.fetch(u, o).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j; });
    let panel = null, lastRun = null;
    async function openPanel() {
      if (panel && panel.isConnected) { panel.querySelector("#scCode").focus(); return panel; }
      const d = doc.createElement("div"); d.className = "kxdlg"; d.id = "pcScripts";   // 3.74.0: not .pcd (a dialog closed it), above the canvas (z-index 60 put it under)
      d.style.cssText = "position:fixed;left:auto;right:24px;top:90px;transform:none;width:560px;max-width:92vw;padding:0 8px 8px";
      d.innerHTML = `<h4 style="cursor:move;margin:0 -8px 6px">📜 Scripts</h4>
        <div class="kxrow"><select id="scList" style="flex:1" title="The project's scripts and the examples"></select><button class="ghost" id="scNew" title="A new, empty script">New</button><button class="ghost" id="scDel" title="Delete the saved script">🗑</button></div>
        <div class="kxrow"><span>Name</span><input type="text" id="scName" style="flex:1" placeholder="the script's name"><button class="ghost" id="scSave" title="Keep it in the project (editor_scripts/)">💾 Save</button></div>
        <textarea id="scCode" spellcheck="false" style="width:100%;height:240px;font:12px/1.45 ui-monospace,Consolas,monospace;tab-size:2;white-space:pre" placeholder="// bg.text(&quot;Hello&quot;, { x: 40, y: 40, size: 64, color: &quot;#ffffff&quot; })"></textarea>
        <div class="kxrow"><button class="ghost" id="scRun" title="Ctrl+Enter" style="border-color:var(--pc-accent)">▶ Run</button><button class="ghost" id="scUndo" title="Every step the last run made, undone" disabled>↶ Undo the run</button><button class="ghost" id="scRef" title="What bg can do">📖 API</button><span style="flex:1"></span><button class="ghost" id="scClose">Close</button></div>
        <pre id="scRefBox" style="display:none;max-height:180px;overflow:auto;font:11px/1.4 ui-monospace,Consolas,monospace;white-space:pre-wrap;margin:4px 0"></pre>
        <pre id="scOut" style="max-height:140px;min-height:40px;overflow:auto;font:11px/1.4 ui-monospace,Consolas,monospace;white-space:pre-wrap;margin:4px 0;background:rgba(0,0,0,.25);padding:4px"></pre>
        <div style="color:var(--pc-dim);font-size:11px">A script runs in the editor with everything it can do - run only scripts you trust.</div>`;
      (E.kx || E.host || doc.body).appendChild(d); panel = d;   // inside .kx: its theme colours if (E.ui.dragDialog) E.ui.dragDialog(d);
      const q = (id) => d.querySelector("#" + id), outBox = q("scOut");
      const write = (s, bad) => { const line = doc.createElement("div"); line.textContent = s; if (bad) line.style.color = "#ff6b6b"; outBox.appendChild(line); outBox.scrollTop = outBox.scrollHeight; };
      q("scRefBox").textContent = refText();
      async function fill(pick) {
        let saved = []; try { saved = (await api("/api/editor-scripts")).scripts; } catch (e) { write("could not list the scripts: " + e.message, true); }
        q("scList").innerHTML = `<optgroup label="This project">${saved.map((s) => `<option value="s:${esc(s.name)}">${esc(s.name)}</option>`).join("") || `<option value="" disabled>(none saved yet)</option>`}</optgroup>`
          + `<optgroup label="Examples">${EXAMPLES.map(([n], i) => `<option value="e:${i}">${esc(n)}</option>`).join("")}</optgroup>`;
        if (pick) q("scList").value = pick;
      }
      async function load(v) {
        if (!v) return;
        if (v.startsWith("e:")) { const ex = EXAMPLES[+v.slice(2)]; q("scName").value = ""; q("scCode").value = ex ? ex[1] : ""; return; }
        try { const j = await api("/api/editor-scripts/one?name=" + encodeURIComponent(v.slice(2))); q("scName").value = j.name; q("scCode").value = j.text; } catch (e) { write(e.message, true); }
      }
      q("scList").onchange = () => load(q("scList").value);
      q("scNew").onclick = () => { q("scList").value = ""; q("scName").value = ""; q("scCode").value = ""; q("scCode").focus(); };
      q("scSave").onclick = async () => {
        const nm = q("scName").value.trim(); if (!nm) { write("give it a name first", true); q("scName").focus(); return; }
        try { const j = await api("/api/editor-scripts/one?name=" + encodeURIComponent(nm), { method: "POST", headers: { "Content-Type": "text/plain" }, body: q("scCode").value }); q("scName").value = j.name; await fill("s:" + j.name); write("💾 saved " + j.name); } catch (e) { write(e.message, true); }
      };
      q("scDel").onclick = async () => {
        const v = q("scList").value; if (!v.startsWith("s:")) { write("pick a saved script to delete", true); return; }
        try { await api("/api/editor-scripts/one?name=" + encodeURIComponent(v.slice(2)), { method: "DELETE" }); write("🗑 deleted " + v.slice(2)); q("scName").value = ""; await fill(""); } catch (e) { write(e.message, true); }
      };
      const run = async () => {
        q("scRun").disabled = true; outBox.textContent = "";
        const r = await runScript(q("scCode").value, (s) => write(s));
        q("scRun").disabled = false; lastRun = r;
        if (r.ok) write(`✔ done in ${r.ms} ms - ${r.steps} undo step${r.steps === 1 ? "" : "s"}`);
        else write(`✖ ${r.error}${r.line ? " (line " + r.line + ")" : ""}${r.steps ? ` - ${r.steps} step${r.steps === 1 ? "" : "s"} were made before it stopped` : ""}`, true);
        q("scUndo").disabled = !(r.steps > 0);
      };
      q("scRun").onclick = run;
      q("scCode").onkeydown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); }
        else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); const t = e.target, a = t.selectionStart; t.setRangeText("  ", a, t.selectionEnd, "end"); }
        e.stopPropagation();
      };
      q("scUndo").onclick = () => { if (lastRun && lastRun.steps) { bg.undo(lastRun.steps); write(`↶ ${lastRun.steps} step${lastRun.steps === 1 ? "" : "s"} undone`); lastRun = null; q("scUndo").disabled = true; } };
      q("scRef").onclick = () => { const b = q("scRefBox"); b.style.display = b.style.display === "none" ? "block" : "none"; };
      q("scClose").onclick = () => { d.remove(); panel = null; };
      await fill("");
      q("scCode").focus();
      return d;
    }
    E.ui.addCmd("file.scripts", "📜 Scripts…", "Alt+Shift+Ctrl+J", () => { openPanel(); }, {}, ["File", null]);
    E.ui.addCmd("win.scripts", "Scripts", "", () => { openPanel(); }, {}, ["Window", null]);
    E.scripts = { bg, run: runScript, open: openPanel, panel: () => panel };
  }

  const PCScripts = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCScripts;
  root.PCScripts = PCScripts;
})(typeof window !== "undefined" ? window : globalThis);
