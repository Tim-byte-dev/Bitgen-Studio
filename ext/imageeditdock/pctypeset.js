/* pctypeset.js — 3.46.0: THE TYPE SET (IMAGE-EDITOR-GAP Round 1 item 3), window.PCTypeSet.
 *
 * Tim (verbatim): "please do what u can for the ps catchup"
 *
 *   Edit ▸ Find and Replace Text… (Shift+Ctrl+H) find in every text layer (or the active one), match
 *        case, whole word; Find Next opens the text with the match picked; Replace; Replace All (one History step,
 *        per-letter styles kept - each replacement shifts the runs like typing would)
 *   Layer ▸ Type: Glyphs…            punctuation, symbols, arrows, currency, maths, Latin accents, Greek, boxes, recent -
 *        a click puts the character at the caret while typing (the typing box keeps the focus), else appends it to the
 *        active text layer
 *   Layer ▸ Type: Copy / Paste Character Style    font, size, weight, italic, colour, tracking, leading, scales, baseline,
 *        faux / caps / underline / strike - the letters picked while typing get it (else the whole layer)
 *   Layer ▸ Type: Paste Placeholder Text          at the caret while typing; otherwise a new paragraph text layer
 *   Layer ▸ Type: ✓ Check Spelling as You Type    the typing box's spell check (the system's own dictionary - offline on
 *        Windows and macOS; right-click a red word for suggestions in the app window: electron/spellMenu.js)
 * Pure (Node: scripts/test-ie34600.js): GLYPHS, LOREM, STYLE_KEYS, matches(str, q, o), replaceIn(str, q, rep, o, onEach),
 * pickStyle(t, i), pushRecent(list, ch, max).
 */
(function (root) {
  "use strict";
  const GLYPHS = {
    "Punctuation": "–—‘’“”‚„…·•‹›«»¡¿§¶†‡※‰′″",
    "Symbols": "©®™℗℠°№℮★☆✓✗✔✘♥♦♣♠☀☁☂☎✉✂✈⚑⚐♪♫☺☹",
    "Arrows": "←↑→↓↔↕↖↗↘↙⇐⇑⇒⇓⇔➜➔➤↩↪⟵⟶",
    "Currency": "€£¥¢₹₽₩₪₫₱₦₴₺₿฿",
    "Maths": "±×÷≈≠≤≥∞√∑∏∫∂∆∇∈∉∩∪⊂⊃∧∨¬∀∃°‰½⅓⅔¼¾⅛⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃",
    "Latin": "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØŒÙÚÛÜÝŸßàáâãäåæçèéêëìíîïñòóôõöøœùúûüýÿĀāĒēĪīŌōŪūŠšŽžŁłĆćŃńŚśŹźŻż",
    "Greek": "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψω",
    "Boxes": "─│┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬■□▪▫▲△▼▽◆◇○●◎◐◑",
  };
  const LOREM = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. " +
    "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. " +
    "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.";
  const STYLE_KEYS = ["font", "size", "weight", "italic", "color", "tracking", "leading", "hscale", "vscale", "baseline", "fauxBold", "fauxItalic", "caps", "smallcaps", "pos", "underline", "strike"];
  const RUN_SAFE = ["font", "size", "weight", "italic", "color", "tracking", "hscale", "vscale", "baseline", "fauxBold", "fauxItalic", "caps", "smallcaps", "pos", "underline", "strike"];

  const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const isWord = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
  /** every match of q in str: [[start, end] ...]; o.caseSens, o.whole (letters / digits around it end the word) */
  function matches(str, q, o) {
    o = o || {}; str = String(str || ""); q = String(q || "");
    if (!q) return [];
    const re = new RegExp(escRe(q), o.caseSens ? "gu" : "giu"), out = [];
    let m;
    while ((m = re.exec(str))) {
      const s = m.index, e = s + m[0].length;
      if (!o.whole || (!isWord(str[s - 1]) && !isWord(str[e]))) out.push([s, e]);
      if (m[0].length === 0) re.lastIndex++;
    }
    return out;
  }
  /** every match replaced, last first; onEach(before, after) after each one (the runs shift step by step) -> {str, n} */
  function replaceIn(str, q, rep, o, onEach) {
    let s = String(str || ""); const ms = matches(s, q, o); rep = String(rep == null ? "" : rep);
    for (let k = ms.length - 1; k >= 0; k--) {
      const [a, b] = ms[k], next = s.slice(0, a) + rep + s.slice(b);
      if (onEach) onEach(s, next);
      s = next;
    }
    return { str: s, n: ms.length };
  }
  /** a text's character style (the letter at i, its run on top of the layer's own) */
  function pickStyle(t, i) {
    const o = {}; if (!t) return o;
    for (const k of STYLE_KEYS) if (t[k] !== undefined) o[k] = t[k];
    if (i != null) for (const r of t.runs || []) if (i >= r.s && i < r.e) for (const k of RUN_SAFE) if (r[k] !== undefined) o[k] = r[k];
    return o;
  }
  /** a character in front of the recent list (no repeats, at most max) */
  function pushRecent(list, ch, max) { return [ch].concat((list || []).filter((c) => c !== ch)).slice(0, max || 24); }

  /* ================================ the page ================================ */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, D = root.PCDoc;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const store = { get: (k, d) => { try { const v = win.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { win.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* fine */ } } };
    const isText = (L) => !!(L && L.type === "text" && L.text);
    const editing = () => (E.textEditing ? E.textEditing() : null);
    const textLayers = () => S.layers.map((L, i) => [L, i]).filter(([L]) => isText(L));
    // the typing box stays open while these panels are used
    const prevKeep = E.keepTyping;
    E.keepTyping = (el) => !!((prevKeep && prevKeep(el)) || (el && el.closest && el.closest("#pcFindDlg, #pcGlyphs")));
    /** text in at the caret of the open typing box (its own input handler keeps the runs) */
    function insertAtCaret(t) {
      const ed = editing(); if (!ed || !ed.ta) return false;
      const ta = ed.ta, s = ta.selectionStart, e = ta.selectionEnd;
      ta.setRangeText(t, s, e, "end"); ta.dispatchEvent(new win.Event("input", { bubbles: true })); ta.focus();
      return true;
    }
    function panel(id, title, html, w) {
      let el = doc.getElementById(id);
      if (el) { el.remove(); return null; }                                      // the command again closes it
      el = doc.createElement("div"); el.id = id;
      el.style.cssText = `position:fixed;right:24px;top:120px;width:${w || 320}px;z-index:9000;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px`;
      el.innerHTML = `<div class="hd" style="display:flex;align-items:center;padding:6px 8px;border-bottom:1px solid var(--pc-line,#444);cursor:move"><b style="flex:1">${esc(title)}</b><button type="button" class="ghost x" title="Close">✕</button></div><div class="bd" style="padding:8px">${html}</div>`;
      doc.body.appendChild(el);
      el.querySelector(".x").onclick = () => el.remove();
      const hd = el.querySelector(".hd");
      hd.onpointerdown = (ev) => {
        if (ev.target.closest("button")) return;
        const r = el.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
        const mv = (e) => { el.style.left = (e.clientX - dx) + "px"; el.style.top = (e.clientY - dy) + "px"; el.style.right = "auto"; };
        const up = () => { win.removeEventListener("pointermove", mv); win.removeEventListener("pointerup", up); };
        win.addEventListener("pointermove", mv); win.addEventListener("pointerup", up);
      };
      return el;
    }

    /* ---------- Find and Replace Text ---------- */
    let cur = null;                                                             // the last match: {i (layer), s, e}
    function opts() {
      const el = doc.getElementById("pcFindDlg"), q = (id) => el && el.querySelector("#" + id);
      return { q: q("pcfQ") ? q("pcfQ").value : "", rep: q("pcfR") ? q("pcfR").value : "", caseSens: !!(q("pcfCase") && q("pcfCase").checked), whole: !!(q("pcfWhole") && q("pcfWhole").checked), all: !(q("pcfAll") && !q("pcfAll").checked) };
    }
    function scope(o) { const L = E.layer && E.layer(); return o.all ? textLayers() : isText(L) ? [[L, S.active]] : []; }
    function findNext(o) {
      o = o || opts(); if (!o.q) return say("type what to find"), null;
      const list = scope(o); if (!list.length) return say("no text layers"), null;
      const ed = editing();
      let startI = cur ? cur.i : ed ? S.layers.indexOf(ed.L) : S.active, from = cur ? cur.e : ed ? ed.ta.selectionEnd : 0;
      const order = list.map(([, i]) => i), k0 = Math.max(0, order.indexOf(startI));
      for (let step = 0; step <= order.length; step++) {
        const i = order[(k0 + step) % order.length], L = S.layers[i];
        const ms = matches(L.text.str, o.q, o).filter(([s]) => (step === 0 && i === startI ? s >= from : true));
        if (ms.length) { cur = { i, s: ms[0][0], e: ms[0][1] }; show(cur); return cur; }
        from = 0;
      }
      cur = null; say(`"${o.q}" not found`); return null;
    }
    function show(m) {
      const L = S.layers[m.i], ed = editing();
      if (!ed || ed.L !== L) { if (E.setActive) E.setActive(m.i); if (E.editText) E.editText(L); }
      setTimeout(() => { const e2 = editing(); if (e2 && e2.ta) { e2.ta.focus(); e2.ta.setSelectionRange(m.s, m.e); } }, 20);
      say(`found in "${L.name}" (letters ${m.s + 1}-${m.e})`);
    }
    function replaceOne() {
      const o = opts(), ed = editing();
      if (ed && cur && ed.L === S.layers[cur.i] && matches(ed.ta.value.slice(ed.ta.selectionStart, ed.ta.selectionEnd), o.q, Object.assign({}, o, { whole: false })).length) {
        const s = ed.ta.selectionStart; insertAtCaret(o.rep); cur = { i: cur.i, s, e: s + o.rep.length };
      }
      return findNext(o);
    }
    function replaceAll(o) {
      o = o || opts(); if (!o.q) return say("type what to find"), 0;
      if (E.endText) E.endText();
      const list = scope(o); let n = 0;
      const PR = root.PCRuns;
      const hits = list.filter(([L]) => matches(L.text.str, o.q, o).length);
      if (!hits.length) { say(`"${o.q}" not found`); return 0; }
      E.structOp(`replace "${o.q}"`, () => {
        for (const [L] of hits) {
          const t = L.text;
          const r = replaceIn(t.str, o.q, o.rep, o, (a, b) => { if (t.runs && PR) t.runs = PR.shiftRuns(t.runs, a, b); });
          t.str = r.str; n += r.n;
          if (t.runs && !t.runs.length) delete t.runs;
          if (D && D.rasterize) D.rasterize(L);
        }
      });
      cur = null;
      if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      say(`replaced ${n} × "${o.q}" in ${hits.length} text layer${hits.length === 1 ? "" : "s"}`);
      return n;
    }
    function findDialog() {
      const el = panel("pcFindDlg", "Find and Replace Text", `
        <div style="display:grid;grid-template-columns:70px 1fr;gap:6px;align-items:center">
          <span>Find</span><input type="text" id="pcfQ" spellcheck="false"><span>Replace</span><input type="text" id="pcfR" spellcheck="false"></div>
        <div style="margin:8px 0;display:flex;gap:10px;flex-wrap:wrap"><label><input type="checkbox" id="pcfAll" checked> All text layers</label>
          <label><input type="checkbox" id="pcfCase"> Match case</label><label><input type="checkbox" id="pcfWhole"> Whole word</label></div>
        <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" id="pcfNext">Find Next</button><button type="button" id="pcfOne">Replace</button><button type="button" id="pcfAllBtn">Replace All</button></div>`, 340);
      if (!el) return;
      const q = (id) => el.querySelector("#" + id);
      const ed = editing(); if (ed && ed.ta.selectionEnd > ed.ta.selectionStart) q("pcfQ").value = ed.ta.value.slice(ed.ta.selectionStart, ed.ta.selectionEnd);
      q("pcfNext").onclick = () => findNext(); q("pcfOne").onclick = () => replaceOne(); q("pcfAllBtn").onclick = () => replaceAll();
      q("pcfQ").oninput = () => { cur = null; };
      q("pcfQ").onkeydown = q("pcfR").onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === "Enter") { ev.preventDefault(); findNext(); } if (ev.key === "Escape") el.remove(); };
      setTimeout(() => q("pcfQ").focus(), 0);
    }

    /* ---------- Glyphs ---------- */
    let recent = store.get("h3.ie.glyphs.recent", []);
    function putGlyph(ch) {
      recent = pushRecent(recent, ch, 24); store.set("h3.ie.glyphs.recent", recent);
      if (insertAtCaret(ch)) return true;
      const L = E.layer && E.layer();
      if (isText(L)) { E.setLayer(L, "add " + ch, (x) => { x.text.str = String(x.text.str || "") + ch; }); return true; }
      say("click with the Type tool first (or pick a text layer) - then the character goes in");
      return false;
    }
    function glyphsPanel() {
      const sets = Object.keys(GLYPHS);
      const el = panel("pcGlyphs", "Glyphs", `<select id="pcgSet" style="width:100%;margin-bottom:6px">${["Recent"].concat(sets).map((s) => `<option${s === "Punctuation" ? " selected" : ""}>${s}</option>`).join("")}</select><div id="pcgGrid" style="display:grid;grid-template-columns:repeat(10,1fr);gap:2px;max-height:260px;overflow:auto"></div>`, 330);
      if (!el) return;
      const grid = el.querySelector("#pcgGrid"), sel = el.querySelector("#pcgSet");
      const paint = () => {
        const chars = sel.value === "Recent" ? recent : [...GLYPHS[sel.value]];
        grid.innerHTML = chars.length ? chars.map((c) => `<button type="button" class="ghost" data-ch="${esc(c)}" title="U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}" style="font-size:16px;padding:3px 0;min-width:0">${esc(c)}</button>`).join("") : `<i style="grid-column:1/-1;color:var(--pc-dim,#999)">nothing used yet</i>`;
      };
      sel.onchange = paint; paint();
      grid.addEventListener("mousedown", (ev) => { if (ev.target.closest("[data-ch]")) ev.preventDefault(); });   // the typing box keeps the focus
      grid.addEventListener("pointerdown", (ev) => { if (ev.target.closest("[data-ch]")) ev.preventDefault(); });
      grid.onclick = (ev) => { const b = ev.target.closest("[data-ch]"); if (b) { putGlyph(b.dataset.ch); if (sel.value === "Recent") paint(); } };
    }

    /* ---------- character style ---------- */
    let clip = store.get("h3.ie.charstyle", null);
    function copyStyle() {
      const ed = editing(), L = ed ? ed.L : E.layer && E.layer();
      if (!isText(L)) return say("pick a text layer first"), null;
      clip = pickStyle(L.text, ed ? ed.ta.selectionStart : null); store.set("h3.ie.charstyle", clip);
      say(`character style copied: ${clip.font || ""} ${clip.size || ""}px ${clip.weight >= 600 ? "bold " : ""}${clip.color || ""}`.replace(/\s+/g, " ").trim());
      return clip;
    }
    function pasteStyle() {
      if (!clip) return say("copy a character style first"), false;
      if (E.runs && E.runs.range && E.runs.range()) {
        const run = {}; for (const k of RUN_SAFE) if (clip[k] !== undefined) run[k] = clip[k];
        return E.runs.setRange("paste character style", run);
      }
      const L = E.layer && E.layer();
      if (!isText(L)) return say("pick a text layer first"), false;
      E.setLayer(L, "paste character style", (x) => { Object.assign(x.text, clip); });
      return true;
    }

    /* ---------- placeholder text ---------- */
    function lorem() {
      if (insertAtCaret(LOREM)) return true;
      if (!S.w) return say("open a picture first"), false;
      const size = Math.max(12, Math.round(Math.min(S.w, S.h) / 22));
      const L = E.makeLayer("Placeholder text", S.w, S.h, "text");
      L.text = Object.assign({}, D ? D.TEXT_DEFAULT : {}, { str: LOREM, size, x: Math.round(S.w * 0.1), y: Math.round(S.h * 0.15), box: { w: Math.round(S.w * 0.8), h: Math.round(S.h * 0.7) } });
      if (D && D.rasterize) D.rasterize(L);
      E.addLayer(L, "placeholder text");
      return L;
    }

    /* ---------- spell check while typing ---------- */
    let spell = store.get("h3.ie.spell", true) !== false;
    E.spellOn = () => spell;
    function toggleSpell(force) {
      spell = force == null ? !spell : !!force; store.set("h3.ie.spell", spell);
      const ed = editing(); if (ed && ed.ta) ed.ta.spellcheck = spell;
      say(spell ? "spelling is checked as you type (red underline - right-click for suggestions)" : "spell check off");
      return spell;
    }

    E.typeset = { findNext, replaceAll, findDialog, glyphsPanel, putGlyph, copyStyle, pasteStyle, lorem, toggleSpell, spell: () => spell };
    if (E.ui && E.ui.addCmd) {
      const hasT = () => isText(E.layer && E.layer()) || !!editing();
      E.ui.addCmd("edit.findtext", "Find and Replace Text…", "Shift+Ctrl+H", () => findDialog(), { enabled: () => !!S.w }, ["Edit", null, true]);
      E.ui.addCmd("type.glyphs", "Type: Glyphs…", "", () => glyphsPanel(), { enabled: () => !!S.w }, ["Layer", "type.shape"]);
      E.ui.addCmd("type.copystyle", "Type: Copy Character Style", "", () => copyStyle(), { enabled: hasT }, ["Layer", "type.glyphs"]);
      E.ui.addCmd("type.pastestyle", "Type: Paste Character Style", "", () => pasteStyle(), { enabled: () => hasT() && !!clip }, ["Layer", "type.copystyle"]);
      E.ui.addCmd("type.lorem", "Type: Paste Placeholder Text", "", () => lorem(), { enabled: () => !!S.w }, ["Layer", "type.pastestyle"]);
      E.ui.addCmd("type.spell", "Type: Check Spelling as You Type", "", () => toggleSpell(), { checked: () => spell }, ["Layer", "type.lorem"]);
    }
  }

  const api = { GLYPHS, LOREM, STYLE_KEYS, matches, replaceIn, pickStyle, pushRecent, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCTypeSet = api;
})(typeof window !== "undefined" ? window : globalThis);
