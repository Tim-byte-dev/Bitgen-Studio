/* pcagent.js — 3.335.0: 🖼 THE IMAGE EDITOR FOR THE CHAT'S LLM (window.PCAgent) - the page half of lib/editorAgentTools.js.
 *
 * Tim (verbatim): "so i ask for something, the llm builds the plan and executes it with all the tools we have like i would" - stage 1
 * of claude/PROPOSAL-AGENT.md, the tool registry: the editor's own command table (E.ui.CMD + the menus it sits in), its filters
 * with their settings (window.IEFilters), the layers (E.scripts.bg - the 📜 Scripts API), the selection and the ✨ Assistant.
 * ext/promptdock/ptapp.js hands each "editor_*" ask from the server's tool loop to PCAgent.act(action) and posts the answer.
 * Every answer carries the editor's STATE after it (the picture, the layers, the selection, the last undo step) - what the step
 * checks itself against. Each change is an ordinary undo step. Commands that open a dialog are refused (the LLM uses
 * editor_filter / editor_layer / editor_assist with values instead); hardware commands (printing, a machine - lib/editorAgentTools.js
 * isHardware) run only when the server says the user approved them (hardwareOk).
 * Pure (Node: scripts/test-goal335.js): menuPaths(MENUS), scoreCmd(words, c), findIn(cmds, filters, words), isHardware(id).
 */
(function (root) {
  "use strict";
  /* ================================ pure ================================ */
  const isHardware = (id) => { const s = String(id || ""); return s === "file.print" || /^(laser|machine|plot|plotter|cnc|cutter|printer|h2d)\./.test(s) || /\.(send|sendjob|startjob|print)$/.test(s); };
  /** id -> "Menu ▸ Sub ▸" (where each command sits in the menus; nested {label, items} submenus too) */
  function menuPaths(MENUS) {
    const out = {};
    const walk = (items, trail) => { for (const it of items || []) { if (typeof it === "string") { if (it !== "-" && !out[it]) out[it] = trail.join(" ▸ "); } else if (it && Array.isArray(it.items)) walk(it.items, trail.concat(it.label)); } };
    for (const m of MENUS || []) if (Array.isArray(m)) walk(m[1], [m[0]]);
    return out;
  }
  const words = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((w) => w.length > 1);
  /** how well a command fits the words (0 = not at all) */
  function scoreCmd(ws, c) {
    const hay = (String(c.label || "") + " " + String(c.id || "").replace(/[._-]/g, " ") + " " + String(c.path || "")).toLowerCase();
    let n = 0; for (const w of ws) { if (hay.includes(w)) n += String(c.label || "").toLowerCase().includes(w) ? 3 : 1; else if (w.length > 4 && hay.includes(w.slice(0, -1))) n += 1; }
    return n;
  }
  /** the commands + filters for some words: {commands: [...15], filters: [...8]} */
  function findIn(cmds, filters, what) {
    const ws = words(what);
    const C = (cmds || []).map((c) => [scoreCmd(ws, c), c]).filter(([n]) => n > 0 || !ws.length).sort((a, b) => b[0] - a[0]).slice(0, 15).map(([, c]) => c);
    const F = (filters || []).map((f) => [scoreCmd(ws, { label: f.name, id: f.id, path: f.group }), f]).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, f]) => f);
    return { commands: C, filters: F };
  }
  const pure = { isHardware, menuPaths, scoreCmd, findIn, words };

  /* ================================ the page ================================ */
  function install(E) {
    const S = E.S || E.state, doc = E.doc || root.document, win = (doc && doc.defaultView) || root;
    const tick = (ms) => new Promise((ok) => win.setTimeout(ok, ms || 0));
    const bg = () => { if (!E.scripts || !E.scripts.bg) throw new Error("the editor's scripting part is not loaded"); return E.scripts.bg; };
    const need = () => { if (!S.w) throw new Error("no picture is open - make one with editor_new first"); };
    const openDialogs = () => (E.kx ? [...E.kx.querySelectorAll(".kxdlg")] : []).filter((d) => d.isConnected && d.offsetParent !== null);
    function selBox() {
      if (!(S.sel && S.selCount)) return null;
      let x0 = S.w, y0 = S.h, x1 = -1, y1 = -1;
      for (let y = 0; y < S.h; y += 2) for (let x = 0; x < S.w; x += 2) if (S.sel[y * S.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return x1 < 0 ? { pixels: S.selCount } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, pixels: S.selCount };
    }
    function state() {
      if (!S.w) return { picture: null, layers: [], note: "no picture open" };
      const act = E.layer ? E.layer() : null, last = S.undo && S.undo.length ? S.undo[S.undo.length - 1] : null;
      let layers = []; try { layers = bg().layers(); } catch (e) { layers = (S.layers || []).map((l, index) => ({ index, name: l.name, type: l.type })); }
      const bx = S.boxNet, box = bx ? { name: bx.name, outsidePage: bx.outside === "top" ? "top face" : "underside", panels: (bx.panels || []).filter((q) => !q.hidden).map((q) => q.name), page: S.pages && S.pages.list ? (S.pages.list[S.pages.cur] || {}).name : "" } : undefined;   // 3.360.0: a box document says so
      return { picture: { w: S.w, h: S.h, name: S.name || "" }, layers, picked: act ? act.name : null, selection: selBox(), lastStep: last ? (last.label || last.t || "") : "", undoSteps: S.undo ? S.undo.length : 0, box };
    }
    function registry() {
      const P = menuPaths(E.ui && E.ui.MENUS);
      return [...((E.ui && E.ui.CMD) || new Map()).values()].filter((c) => c && c.label && !c.hidden).map((c) => {
        let en = true; try { en = c.enabled ? !!c.enabled() : true; } catch (e) { en = false; }
        return { id: c.id, label: String(c.label), path: P[c.id] || "", dialog: /…$/.test(String(c.label)), enabled: en, hardware: isHardware(c.id) };
      });
    }
    function filterList() {
      const F = win.IEFilters && win.IEFilters.FILTERS ? win.IEFilters.FILTERS : [];
      return F.map((f) => ({ id: f.id, name: f.name, group: f.group || "", params: (f.params || []).filter((p) => ["range", "select", "check", "color"].includes(p.type))
        .map((p) => Object.assign({ id: p.id, type: p.type }, p.type === "range" ? { min: p.min, max: p.max, default: p.value } : {}, p.type === "select" ? { options: p.options } : {})) }));
    }
    const LAYER = {
      async new(a) { need(); const h = bg().newLayer(a.value || a.text || "Layer"); return "new layer " + h.name; },
      async text(a) { need(); const h = bg().text(a.text || a.value || "Text", { x: +a.x || Math.round(S.w * 0.1), y: +a.y || Math.round(S.h * 0.2), size: +a.size || Math.round(S.h / 12), color: a.color || "#000000", font: a.font || undefined }); return "text layer " + h.name; },
      async select(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); h.select(); return "picked " + h.name; },
      async rename(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); h.rename(String(a.value || a.text || "")); return "renamed to " + (a.value || a.text); },
      async show(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); h.show(true); return "shown " + h.name; },
      async hide(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); h.show(false); return "hidden " + h.name; },
      async opacity(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); h.opacity(+a.value); return h.name + " opacity " + a.value + " %"; },
      async blend(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); h.blend(String(a.value || "normal")); return h.name + " blend " + a.value; },
      async duplicate(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); const d = h.duplicate(); return "duplicated as " + (d ? d.name : ""); },
      async delete(a) { const h = bg().layer(a.which); if (!h) throw new Error("no layer " + a.which); const n = h.name; h.remove(); return "deleted " + n; },
      async fill(a) { need(); if (a.which != null) { const h = bg().layer(a.which); if (h) h.select(); } if (bg().fill(a.color || a.value || undefined) === false) throw new Error("nothing to fill (pick a picture layer, or select an area)"); return "filled with " + (a.color || a.value || "the foreground colour"); },
    };
    async function act(a) {
      const x = a || {};
      if (x.do === "editor_state") return { ok: true, result: JSON.stringify(state()) };
      if (x.do === "editor_find") return { ok: true, result: JSON.stringify(Object.assign(findIn(registry(), filterList(), x.what), { total: (E.ui && E.ui.CMD ? E.ui.CMD.size : 0) })) };
      if (x.do === "editor_new") {
        const w = Math.max(16, Math.min(16384, +x.width || 1920)), h = Math.max(16, Math.min(16384, +x.height || 1080)), b = String(x.background || "white");
        E.openDoc(w, h, x.name || ("Untitled-" + w + "x" + h), (g) => { if (b !== "none") { g.fillStyle = b === "white" ? "#fff" : b === "black" ? "#000" : b; g.fillRect(0, 0, w, h); } });
        await tick(30); return { ok: true, result: JSON.stringify({ did: "new picture " + w + "×" + h, state: state() }) };
      }
      if (x.do === "editor_run") {
        const c = E.ui && E.ui.CMD && E.ui.CMD.get(String(x.id));
        if (!c) return { ok: false, why: "no command " + x.id + " - find one with editor_find" };
        if (isHardware(c.id) && !x.hardwareOk) return { ok: false, why: "hardware commands only run with the user's approval" };
        if (/…$/.test(String(c.label))) return { ok: false, why: `"${c.label}" opens a dialog - use editor_filter / editor_layer / editor_assist with values instead` };
        let en = true; try { en = c.enabled ? !!c.enabled() : true; } catch (e) { en = false; }
        if (!en) return { ok: false, why: `"${c.label}" is not available now (${S.w ? "not for this layer / selection" : "no picture open"})` };
        const u0 = S.undo ? S.undo.length : 0;
        E.ui.run(c.id); await tick(60);
        const dl = openDialogs();
        if (dl.length) { dl.forEach((d) => { const cn = d.querySelector(".cn"); if (cn) cn.click(); }); return { ok: false, why: `"${c.label}" opened a dialog - closed it; use editor_filter / editor_layer / editor_assist with values` }; }
        return { ok: true, result: JSON.stringify({ label: c.label, did: c.label, changed: (S.undo ? S.undo.length : 0) !== u0, state: state() }) };
      }
      if (x.do === "editor_filter") {
        need();
        const F = win.IEFilters, f = F && F.byId ? F.byId(String(x.id)) : null;
        if (!f) return { ok: false, why: "no filter " + x.id + " - find one with editor_find" };
        if (!E.applyFilter(f.id, x.params || {}, f.name)) return { ok: false, why: f.name + " could not be applied (pick a picture layer)" };
        await tick(30); return { ok: true, result: JSON.stringify({ name: f.name, did: f.name, state: state() }) };
      }
      if (x.do === "editor_layer") {
        const fn = LAYER[String(x.action || "").toLowerCase()];
        if (!fn) return { ok: false, why: "action must be one of: " + Object.keys(LAYER).join(", ") };
        try { const did = await fn(x); await tick(30); return { ok: true, result: JSON.stringify({ did, state: state() }) }; } catch (e) { return { ok: false, why: String(e && e.message || e) }; }
      }
      if (x.do === "editor_select") {
        need();
        const w = String(x.what || "").toLowerCase();
        try {
          if (w === "all") bg().selectAll(); else if (w === "none") bg().deselect();
          else if (w === "invert" || w === "inverse") { if (E.ui.CMD.get("sel.inverse")) E.ui.run("sel.inverse"); }
          else if (w === "rect") { if (!(x.w > 0 && x.h > 0)) throw new Error("rect needs w and h"); bg().select(x.x, x.y, x.w, x.h); }
          else if (["subject", "sky", "words"].includes(w)) {
            if (!E.assist || !E.assist.runStep) throw new Error("the ✨ Assistant is not loaded");
            const why = await E.assist.runStep(w === "words" ? { select: "words", words: x.words } : { select: w }); if (why) throw new Error(why);
          } else throw new Error("what must be all | none | invert | rect | subject | sky | words");
        } catch (e) { return { ok: false, why: String(e && e.message || e) }; }
        await tick(30); return { ok: true, result: JSON.stringify({ did: "selection " + w, state: state() }) };
      }
      if (x.do === "editor_assist") {
        need();
        if (!E.assist || !E.assist.ask) return { ok: false, why: "the ✨ Assistant is not loaded" };
        const en = await E.assist.ask(String(x.text || ""), { llm_file: x.llm_file || "" });   // 3.454.2: the agent's model
        if (!en) return { ok: false, why: "the ✨ Assistant did not take it (busy, or no picture)" };
        const steps = (en.steps || []).map((s, i) => ({ step: win.PCAssist && win.PCAssist.stepWords ? win.PCAssist.stepWords(s) : JSON.stringify(s), result: (en.done || [])[i] || "" }));
        return en.err ? { ok: false, why: en.err } : { ok: true, result: JSON.stringify({ did: "✨ " + (en.reply || steps.length + " step(s)"), steps, state: state() }) };
      }
      if (x.do === "editor_design") {                                          // 3.349.0: 🎨 a whole designed piece from a spec (pcdesign.js)
        const PD = root.PCDesign; if (!PD || !PD.build) return { ok: false, why: "the designer (pcdesign.js) is not loaded" };
        try { if (x.into && x.into.doc && root.PCPieceEdit) await PD.alone(() => root.PCPieceEdit.open(E, { doc: x.into.doc })); const r = await PD.build(E, x.spec || {}, x.into ? { into: true } : undefined); await tick(60); return { ok: true, result: JSON.stringify(Object.assign(r, { state: state() })) }; }
        catch (e) { return { ok: false, why: String(e && e.message || e) }; }
      }
      // 3.434.0: 🔍 proof the piece like a designer (words, safe zone, type size, contrast, AI pictures, the press) / 📄 the print PDF (pcproof.js)
      if (x.do === "editor_proof" || x.do === "editor_print_pdf") {
        const PP = root.PCProof; if (!PP) return { ok: false, why: "the proof (pcproof.js) is not loaded" };
        try {
          // 3.528.0: the AI background is still being made when the design tool has answered - the proof and the print PDF wait for it (they
          // were made of the bare layout: a poster to print without its picture)
          let late = null; if ((x.opts || {}).wait !== false && root.PCDesign && root.PCDesign.settled) late = await root.PCDesign.settled(E, { ms: (x.opts || {}).waitMs });
          if (x.do === "editor_print_pdf" && late && late.left.length) return { ok: false, why: `${late.left.length} AI picture(s) of the design are still being made - make the print PDF when they are in` };
          const one = root.PCDesign && root.PCDesign.alone ? root.PCDesign.alone : (f) => f();   // never while the piece is being saved page by page
          const r = await one(async () => x.do === "editor_proof" ? await PP.proof(E, x.opts || {}) : await PP.printPdf(E, x.opts || {})); await tick(30);
          // 3.458.0: the proof's fixes kept in the piece's .bgi too (it was kept when it was designed - pcdesign.js keep)
          if (x.do === "editor_proof" && r && r.fixed && E.S && E.S.bgiName && root.PCDesign && root.PCDesign.keep) { const k = await root.PCDesign.keep(E, null, false); if (k) r.bgi = k.name; }
          if (late && late.lost.length && x.do === "editor_print_pdf") r.missing = late.lost.map((p) => p.name);
          return { ok: true, result: JSON.stringify(r) };
        }
        catch (e) { return { ok: false, why: String(e && e.message || e) }; }
      }
      // 3.529.0: ✏ a piece made before, opened (kept as it is now first) / its changes done and kept (pcpieceedit.js)
      if (x.do === "editor_piece" || x.do === "editor_piece_edit") {
        const PE = root.PCPieceEdit, PD = root.PCDesign; if (!PE) return { ok: false, why: "the piece editor (pcpieceedit.js) is not loaded" };
        try {
          if (x.do === "editor_piece") {
            const o = await PD.alone(() => PE.open(E, { bgi: x.bgi, fresh: x.fresh, doc: x.doc })); if (x.undo) await PD.alone(() => PE.putBack(E));   // 3.539.0
            const v = await PD.alone(() => PE.view(E)), dirty = E.S.undo && E.S.undo.length && E.S.undo[E.S.undo.length - 1] !== E.S.savedTop;
            if (x.keep !== false && !x.fresh && (dirty || !E.S.bgiName)) { const k = await PD.keep(E, null, false); if (k) v.bgi = k.name; }   // what you changed by hand since is part of the version kept
            return { ok: true, result: JSON.stringify(Object.assign(v, { open: !!o.open })) };
          }
          const r = await PD.alone(() => PE.apply(E, x.ops)), k = x.keep === false ? null : await PD.keep(E, null, false);   // 3.539.0: Tim's own document is not saved for him await tick(30);
          return { ok: true, result: JSON.stringify(Object.assign(r, { bgi: k ? k.name : E.S.bgiName, after: await PD.alone(() => PE.view(E)) })) };
        } catch (e) { return { ok: false, why: String(e && e.message || e) }; }
      }
      if (x.do === "editor_box") {                                             // 3.360.0: 📦 a whole box from a spec (pcboxdesign.js: Sketcher blank -> net -> panels)
        const PB = root.PCBoxDesign; if (!PB || !PB.run) return { ok: false, why: "the box designer (pcboxdesign.js) is not loaded" };
        try {
          const r = await (root.PCDesign && root.PCDesign.alone ? root.PCDesign.alone : (f) => f())(() => PB.run(E, x.spec || {}, { generate: x.generate !== false })); await tick(60);
          // 3.458.0 (Tim: "when designer creates something save as .bgi file ... so i can work on it later"): the box kept as a .bgi too
          if (x.keep !== false && root.PCDesign && root.PCDesign.keep) { const k = await root.PCDesign.keep(E, r.did ? String(r.did).replace(/^designed the box /, "") + " box" : "box", true); if (k) r.bgi = k.name; }
          return { ok: true, result: JSON.stringify(Object.assign(r, { state: state() })) };
        }
        catch (e) { return { ok: false, why: String(e && e.message || e) }; }
      }
      return { ok: false, why: "the image editor does not know " + x.do };
    }
    E.agent = { act, state, registry, filterList };
    root.PCAgent = Object.assign({ act, state, registry, filterList, E }, pure);
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root.PCAgent) root.PCAgent = api;
})(typeof window !== "undefined" ? window : globalThis);
