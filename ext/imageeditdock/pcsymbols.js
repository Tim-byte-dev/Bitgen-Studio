/* pcsymbols.js — SYMBOLS AND OBJECT STYLES (3.104.0), window.PCSymbols.
 *
 * Tim (verbatim): "cool , next please" - docs/CORELDRAW-GAP.md Round C item 3, part 2 (symbols - one master, many linked
 * copies - and object styles). The last of the print round.
 *
 *   SYMBOLS (Layer ▸ Symbols, Window ▸ Symbols & Styles…): a shape / type layer or a group of them becomes a SYMBOL - a group
 *     marked ⧉ whose layers are the drawing. ⧉ Place Copy puts another copy beside it; move / size each copy as you like.
 *     Change ANY copy's insides (recolour, reshape, add a shape) and ⟳ Update Copies: every copy of the symbol takes the
 *     change, each keeping its own place and size. ✂ Break Link = plain layers again. A copy remembers the drawing
 *     (L.symbol = {id, name, def: [the layers' settings in the symbol's own frame], box (the frame), at (where this copy
 *     was when last made: its box)}), so any copy can carry the symbol on its own (and it saves in the .bgi).
 *   OBJECT STYLES (the same window): a NAMED set of looks - fill, outline (colour, width, on / off), opacity, and for type
 *     its font, size, colour, weight - taken from the picked layer (＋ New from selection), applied to the picked layers
 *     (Apply), and changed in one place: ⟳ Redefine from selection = every layer with that style takes the new look.
 *     L.ostyle = {id, name}; the styles live with the app (yours for next time) and the document's layers.
 * Pure (Node: scripts/test-ie310400.js): fit, inv, mul, defOf, propsOf, applyProps, symbolsOf.
 */
(function (root) {
  "use strict";
  const r4 = (v) => Math.round(v * 10000) / 10000;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  /** the matrix taking box a onto box b (scale + move, no turn) */
  function fit(a, b) { const sx = b.w / (a.w || 1), sy = b.h / (a.h || 1); return [sx, 0, 0, sy, b.x - a.x * sx, b.y - a.y * sy].map(r4); }
  const inv = (m) => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const OK_TYPES = ["shape", "text"];
  /** a layer's settings for a symbol's drawing (shape / type: what makes it look as it does) */
  function defOf(L) {
    const o = { type: L.type, name: L.name || "Layer" };
    for (const k of ["shape", "text", "styles", "opacity", "blend", "fill"]) if (L[k] != null && !(k === "fill" && L.type !== "shape")) o[k] = clone(L[k]);
    if (o.shape) { delete o.shape._wbox; }
    return o;
  }
  /** the looks an object style keeps, read from a layer */
  function propsOf(L) {
    if (L.type === "text" && L.text) { const t = L.text; return { kind: "text", font: t.font, size: t.size, color: t.color, weight: t.weight || 400, italic: !!t.italic, opacity: L.opacity == null ? 1 : L.opacity }; }
    if (L.type === "shape" && L.shape) { const s = L.shape; return { kind: "shape", fill: s.fill, fillOn: s.fillOn !== false, stroke: s.stroke, strokeOn: !!s.strokeOn, strokeW: s.strokeW || 0, dash: !!s.dash, opacity: L.opacity == null ? 1 : L.opacity }; }
    return null;
  }
  /** a style's looks put on a layer (only what fits it: a type style on type, a shape style on shapes) -> true if changed */
  function applyProps(L, p) {
    if (!p) return false;
    if (p.kind === "text" && L.type === "text" && L.text) { L.text = Object.assign({}, L.text, { font: p.font, size: p.size, color: p.color, weight: p.weight, italic: p.italic }); L.opacity = p.opacity; return true; }
    if (p.kind === "shape" && L.type === "shape" && L.shape) { const s = Object.assign({}, L.shape, { fill: p.fill, fillOn: p.fillOn, stroke: p.stroke, strokeOn: p.strokeOn, strokeW: p.strokeW, dash: p.dash }); if (p.fillOn) { delete s.fillGrad; delete s.meshFill; delete s.spot; } L.shape = s; L.opacity = p.opacity; return true; }
    return false;
  }
  /** the symbols a document's layers hold: {id: {name, copies}} */
  function symbolsOf(layers) { const out = {}; for (const L of layers || []) if (L && L.symbol && L.symbol.id) (out[L.symbol.id] = out[L.symbol.id] || { name: L.symbol.name, copies: 0 }).copies++; return out; }

  function install(E) {
    const { S, D, doc, say, store } = E;
    if (!E.ui || !E.ui.addCmd || !doc || !E.dockers) return;
    const X = E.dockers, kids = (G) => S.layers.filter((L) => L.parent === G.id);
    const symOf = (L) => { let x = L; for (let g = 0; x && g < 50; g++) { if (x.symbol) return x; x = x.parent != null ? S.layers.find((y) => y.id === x.parent) : null; } return null; };
    const uid = () => "sym" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const leaves = (L) => (L.type === "group" ? S.layers.filter((x) => x.parent === L.id).flatMap(leaves) : [L]);
    /** new layers drawn from a symbol's drawing, placed by m */
    function build(def, m) {
      return def.map((d) => {
        const L = E.makeLayer(d.name, S.w, S.h, d.type);
        for (const k of Object.keys(d)) if (k !== "type" && k !== "name") L[k] = clone(d[k]);
        D.rasterize(L); X.xformLayer(L, m, []); return L;
      });
    }
    function make() {
      const L = E.layer(); if (!L) return say("pick a shape, a type layer or a group of them");
      if (symOf(L)) return say("that is already a symbol (⧉ Place Copy makes another)");
      const parts = leaves(L);
      if (!parts.length || parts.some((x) => !OK_TYPES.includes(x.type))) return say("a symbol holds shapes and type - this has a picture in it (make it a smart object instead)");
      const box = X.boxOf(L); if (!box) return say("nothing to make a symbol of");
      const id = uid(), name = L.name || "Symbol";
      let G;
      E.structOp("make symbol", () => {
        if (L.type === "group") G = L;
        else { G = E.makeLayer(name, S.w, S.h, "group"); S.layers = D.group(S.layers, [L.id], G); }
        G.symbol = { id, name, def: parts.map(defOf), box: { x: box.x, y: box.y, w: box.w, h: box.h }, at: { x: box.x, y: box.y, w: box.w, h: box.h } };
        G.name = "⧉ " + name.replace(/^⧉ /, ""); S.active = S.layers.indexOf(G);
      });
      E.renderLayersPanel && E.renderLayersPanel(); refreshPanel();
      say(`⧉ symbol “${name}” - ⧉ Place Copy for more; change any copy and ⟳ Update Copies changes them all`);
      return G;
    }
    function placeCopy(G0, dx, dy) {
      const G = G0 || symOf(E.layer()); if (!G) return say("pick a symbol (⧉) first");
      const sym = G.symbol, at = X.boxOf(G) || sym.at, to = { x: at.x + (dx == null ? 30 : dx), y: at.y + (dy == null ? 30 : dy), w: at.w, h: at.h };
      let N;
      E.structOp("place symbol copy", () => {
        const parts = build(sym.def, fit(sym.box, to));
        const gi = S.layers.indexOf(G); S.layers.splice(gi + 1, 0, ...parts);
        N = E.makeLayer(G.name, S.w, S.h, "group"); S.layers = D.group(S.layers, parts.map((x) => x.id), N);
        N.symbol = { id: sym.id, name: sym.name, def: clone(sym.def), box: clone(sym.box), at: to }; S.active = S.layers.indexOf(N);
      });
      E.renderLayersPanel && E.renderLayersPanel(); refreshPanel(); return N;
    }
    /** a copy's insides changed: the new drawing (back in the symbol's frame) goes to every copy, each in its own place */
    function updateCopies(G0) {
      const G = G0 || symOf(E.layer()); if (!G) return say("pick a copy of a symbol (⧉) whose insides you changed");
      const parts = leaves(G); if (parts.some((x) => !OK_TYPES.includes(x.type))) return say("a symbol holds shapes and type - take the picture out first");
      const sym = G.symbol, back = inv(fit(sym.box, sym.at));
      let n = 0;
      E.structOp("update symbol copies", () => {
        // the new drawing in the symbol's own frame: this copy's layers put back by the inverse of how it was placed
        const tmp = parts.map((x) => { const c = E.makeLayer(x.name, S.w, S.h, x.type); Object.assign(c, clone(defOf(x))); D.rasterize(c); X.xformLayer(c, back, []); return c; });
        const def = tmp.map(defOf), bx = tmp.map((c) => X.boxOf(c)).filter(Boolean), box = bx.length ? (() => { const x0 = Math.min(...bx.map((b) => b.x)), y0 = Math.min(...bx.map((b) => b.y)), x1 = Math.max(...bx.map((b) => b.x + b.w)), y1 = Math.max(...bx.map((b) => b.y + b.h)); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; })() : sym.box;
        for (const C of S.layers.filter((x) => x.symbol && x.symbol.id === sym.id)) {
          // each copy: where it stands now (the edited one: where it stood before the edit), the new drawing fitted the same way
          const placed = C === G ? sym.at : (X.boxOf(C) || C.symbol.at), m = mul(fit(C.symbol.box, placed), [1, 0, 0, 1, 0, 0]);
          const fresh = build(def, m), old = kids(C);
          S.layers = S.layers.filter((x) => !old.includes(x) && !(x.parent != null && old.some((o) => o.id === x.parent)));
          const gi = S.layers.indexOf(C); fresh.forEach((f) => { f.parent = C.id; }); S.layers.splice(gi, 0, ...fresh);
          C.symbol = Object.assign({}, C.symbol, { def: clone(def), box: clone(box), at: X.boxOf(C) || placed }); n++;
        }
        S.active = S.layers.indexOf(G);
      });
      E.renderLayersPanel && E.renderLayersPanel(); refreshPanel();
      say(`⟳ ${n} cop${n === 1 ? "y" : "ies"} of “${sym.name}” updated`); return n;
    }
    function breakLink(G0) {
      const G = G0 || symOf(E.layer()); if (!G) return say("pick a symbol copy (⧉)");
      E.setLayer(G, "break symbol link", (x) => { delete x.symbol; x.name = String(x.name).replace(/^⧉ /, ""); });
      E.renderLayersPanel && E.renderLayersPanel(); refreshPanel();
    }
    /* ---- object styles */
    const styles = () => { const mine = store.get("objStyles", []) || []; for (const L of S.layers) if (L.ostyle && L.ostyle.id && !mine.some((s) => s.id === L.ostyle.id)) mine.push(clone(L.ostyle)); return mine; };
    const keep = (list) => store.set("objStyles", list);
    const picked = () => { const p = X.picked ? X.picked() : null; return p && p.length ? p : E.layer() ? [E.layer()] : []; };
    function newStyle(name) {
      const L = E.layer(), p = L && propsOf(L); if (!p) return say("pick a shape or a type layer to take the style from");
      const st = { id: "os" + Date.now().toString(36), name: String(name || (p.kind === "text" ? "Type style " : "Shape style ") + (styles().length + 1)).slice(0, 60), props: p };
      keep(styles().concat([st])); E.setLayer(L, "object style", (x) => { x.ostyle = clone(st); });
      refreshPanel(); say(`object style “${st.name}” - Apply puts it on the picked layers; ⟳ Redefine changes every layer that has it`); return st;
    }
    function applyStyle(id, list) {
      const st = styles().find((s) => s.id === id); if (!st) return 0;
      let n = 0; const ls = (list || picked()).flatMap(leaves);
      E.structOp("apply object style", () => { for (const L of ls) { if (applyProps(L, st.props)) { L.ostyle = clone(st); D.rasterize(L); n++; } } });
      refreshPanel(); say(n ? `“${st.name}” on ${n} layer(s)` : `“${st.name}” is a ${st.props.kind} style - pick ${st.props.kind === "text" ? "type" : "shape"} layers`); return n;
    }
    function redefine(id) {
      const L = E.layer(), p = L && propsOf(L), list = styles(), st = list.find((s) => s.id === id);
      if (!st || !p || p.kind !== st.props.kind) return say("pick a layer of the style's kind to take the new look from"), 0;
      st.props = p; keep(list);
      let n = 0;
      E.structOp("redefine object style", () => { for (const X2 of S.layers) if (X2.ostyle && X2.ostyle.id === id) { applyProps(X2, p); X2.ostyle = clone(st); D.rasterize(X2); n++; } });
      refreshPanel(); say(`“${st.name}” redefined - ${n} layer(s) changed`); return n;
    }
    function removeStyle(id) { keep(styles().filter((s) => s.id !== id)); E.structOp("delete object style", () => { for (const L of S.layers) if (L.ostyle && L.ostyle.id === id) delete L.ostyle; }); refreshPanel(); }
    /* ---- the window */
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    function refreshPanel() {
      const d = doc.getElementById("pcSymDlg"); if (!d) return;
      const syms = symbolsOf(S.layers), sts = styles(), use = (id) => S.layers.filter((L) => L.ostyle && L.ostyle.id === id).length;
      d.querySelector("#symList").innerHTML = Object.keys(syms).length ? Object.entries(syms).map(([id, s]) => `<div class="kxrow" data-sym="${id}" style="gap:6px"><span style="flex:1">⧉ ${esc(s.name)} <span style="color:var(--pc-dim,#999)">· ${s.copies} cop${s.copies === 1 ? "y" : "ies"}</span></span><button class="ghost kxsm" data-sa="place" title="Another copy beside the picked one">⧉ Place</button><button class="ghost kxsm" data-sa="pick" title="Pick its copies">▣</button></div>`).join("") : `<div style="color:var(--pc-dim,#999)">No symbols yet - pick a shape / type / group and ＋ Make symbol</div>`;
      d.querySelector("#stList").innerHTML = sts.length ? sts.map((s) => { const p = s.props; return `<div class="kxrow" data-st="${s.id}" style="gap:6px"><span title="${p.kind}" style="display:inline-block;width:16px;height:16px;border:${p.kind === "shape" && p.strokeOn ? Math.min(4, Math.max(1, p.strokeW)) + "px solid " + p.stroke : "1px solid #666"};background:${p.kind === "text" ? "transparent" : p.fillOn ? p.fill : "transparent"};color:${p.color || "#fff"};font:bold 11px sans-serif;text-align:center">${p.kind === "text" ? "T" : ""}</span><span style="flex:1">${esc(s.name)} <span style="color:var(--pc-dim,#999)">· ${use(s.id)}</span></span><button class="ghost kxsm" data-ta="apply" title="Put it on the picked layers">Apply</button><button class="ghost kxsm" data-ta="redef" title="Take the look of the picked layer - every layer with this style changes">⟳</button><button class="ghost kxsm" data-ta="del" title="Delete the style (the layers keep their look)">🗑</button></div>`; }).join("") : `<div style="color:var(--pc-dim,#999)">No object styles yet - pick a shape / type and ＋ New from selection</div>`;
      d.querySelectorAll("[data-sa]").forEach((b) => { b.onclick = () => { const id = b.closest("[data-sym]").dataset.sym, cs = S.layers.filter((L) => L.symbol && L.symbol.id === id); const cur = symOf(E.layer()); if (b.dataset.sa === "place") placeCopy(cur && cur.symbol.id === id ? cur : cs[cs.length - 1]); else { E.setActive(S.layers.indexOf(cs[0])); if (E.dockers.pick) E.dockers.pick(cs); } }; });
      d.querySelectorAll("[data-ta]").forEach((b) => { b.onclick = () => { const id = b.closest("[data-st]").dataset.st; if (b.dataset.ta === "apply") applyStyle(id); else if (b.dataset.ta === "redef") redefine(id); else removeStyle(id); }; });
    }
    function panel() {
      const old = doc.getElementById("pcSymDlg"); if (old) { old.remove(); return null; }
      const d = doc.createElement("div"); d.id = "pcSymDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;right:330px;top:140px;z-index:8990;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:10px 12px;width:330px;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);max-height:70vh;overflow:auto";
      d.innerHTML = `<div class="kxrow" style="font-weight:600"><span style="flex:1">Symbols &amp; Styles</span><button class="ghost kxsm" id="symClose">✕</button></div>
        <div style="font-weight:600;margin:6px 0 2px">⧉ Symbols</div><div id="symList"></div>
        <div class="kxrow" style="gap:4px;flex-wrap:wrap;margin:4px 0"><button class="ghost kxsm" id="symMake" title="The picked shape / type / group becomes a symbol">＋ Make symbol</button><button class="ghost kxsm" id="symUpd" title="The picked copy's insides go to every copy">⟳ Update copies</button><button class="ghost kxsm" id="symBreak" title="The picked copy becomes plain layers">✂ Break link</button></div>
        <div style="font-weight:600;margin:8px 0 2px">◆ Object styles</div><div id="stList"></div>
        <div class="kxrow" style="gap:4px;margin:4px 0"><button class="ghost kxsm" id="stNew" title="A new style from the picked layer's fill / outline (or type)">＋ New from selection</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => d.querySelector("#" + id);
      $("symClose").onclick = () => d.remove(); $("symMake").onclick = () => make(); $("symUpd").onclick = () => updateCopies(); $("symBreak").onclick = () => breakLink(); $("stNew").onclick = () => newStyle();
      refreshPanel(); return d;
    }
    const C = E.ui.addCmd;
    C("layer.symbolmake", "Make Symbol", "", make, { enabled: () => !!E.layer() });
    C("layer.symbolcopy", "Place Symbol Copy", "", () => placeCopy(), { enabled: () => !!symOf(E.layer()) });
    C("layer.symbolupdate", "Update Symbol Copies", "", () => updateCopies(), { enabled: () => !!symOf(E.layer()) });
    C("layer.symbolbreak", "Break Symbol Link", "", () => breakLink(), { enabled: () => !!symOf(E.layer()) });
    C("win.symbols", "Symbols & Styles…", "", panel, {});
    const Lm = E.ui.MENUS.find(([x]) => x === "Layer"), Wm = E.ui.MENUS.find(([x]) => x === "Window");
    if (Lm) Lm[1].push({ label: "Symbols", items: ["layer.symbolmake", "layer.symbolcopy", "layer.symbolupdate", "layer.symbolbreak"] });   // a submenu (pcui's sub())
    if (Wm) { const at = Wm[1].indexOf("win.tools"); Wm[1].splice(at >= 0 ? at : Wm[1].length, 0, "win.symbols"); }
    E.symbols = { make, placeCopy, updateCopies, breakLink, panel, symOf, newStyle, applyStyle, redefine, removeStyle, styles };
  }

  const api = { fit, inv, mul, defOf, propsOf, applyProps, symbolsOf, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCSymbols = api;
})(typeof window !== "undefined" ? window : globalThis);
