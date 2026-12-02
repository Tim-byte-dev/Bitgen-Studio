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
 *   3.105.0 (Tim: "complete these first please"): a TURNED copy keeps its turn (each copy carries its own matrix,
 *     L.symbol.m - read again from its shapes' nodes when it is updated, so a copy turned / skewed / flipped since stays
 *     so); PICTURES go in a symbol too (pixel layers kept as PNG in the drawing, smart objects by their settings); ✎ EDIT
 *     SYMBOL - the copy alone on the canvas (the rest hidden) under a banner: ✔ Done = every copy updated, ✕ Cancel =
 *     the edits taken back.
 * Pure (Node: scripts/test-ie310400.js, test-ie310500.js): fit, inv, mul, affineFit, defOf, propsOf, applyProps,
 *   symbolsOf.
 */
(function (root) {
  "use strict";
  const r4 = (v) => Math.round(v * 10000) / 10000;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  /** the matrix taking box a onto box b (scale + move, no turn) */
  function fit(a, b) { const sx = b.w / (a.w || 1), sy = b.h / (a.h || 1); return [sx, 0, 0, sy, b.x - a.x * sx, b.y - a.y * sy].map(r4); }
  const inv = (m) => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const OK_TYPES = ["shape", "text", "pixel", "smart"];
  /** the affine matrix [a, b, c, d, e, f] that best takes points src onto dst (least squares; >= 3 points not in a line)
   *  -> {m, err (the largest miss, px)} or null */
  function affineFit(src, dst) {
    const n = Math.min(src.length, dst.length); if (n < 3) return null;
    let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0;
    const r = [0, 0, 0, 0, 0, 0];   // Σ x·X, Σ y·X, Σ X, Σ x·Y, Σ y·Y, Σ Y
    for (let i = 0; i < n; i++) { const [x, y] = src[i], [X2, Y2] = dst[i]; sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y; r[0] += x * X2; r[1] += y * X2; r[2] += X2; r[3] += x * Y2; r[4] += y * Y2; r[5] += Y2; }
    const M = [sxx, sxy, sx, sxy, syy, sy, sx, sy, n], det = M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]);
    if (Math.abs(det) < 1e-9) return null;
    const solve = (v) => { const c = (A, B, C) => A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]); const col = [[M[0], M[3], M[6]], [M[1], M[4], M[7]], [M[2], M[5], M[8]]]; return [c(v, col[1], col[2]) / det, c(col[0], v, col[2]) / det, c(col[0], col[1], v) / det]; };
    const [a, c, e] = solve([r[0], r[1], r[2]]), [b, d, f] = solve([r[3], r[4], r[5]]), m = [a, b, c, d, e, f];
    let err = 0; for (let i = 0; i < n; i++) { const [x, y] = src[i]; err = Math.max(err, Math.hypot(a * x + c * y + e - dst[i][0], b * x + d * y + f - dst[i][1])); }
    return { m: m.map((v) => Math.round(v * 1e6) / 1e6), err };
  }
  const PXC = new Map();   // a picture's PNG (data URL) -> its decoded canvas
  /** a layer's settings for a symbol's drawing (shape / type: what makes it look as it does) */
  function defOf(L) {
    const o = { type: L.type, name: L.name || "Layer" };
    for (const k of ["shape", "text", "styles", "opacity", "blend", "fill", "smart"]) if (L[k] != null && !(k === "fill" && L.type !== "shape")) o[k] = clone(L[k]);
    if (o.shape) { delete o.shape._wbox; }
    if (L.type === "pixel" && L.canvas && L.canvas.toDataURL) {   // 3.105.0: a picture - its pixels (cut to what they cover) as PNG
      const g = L.canvas.getContext("2d"), W = L.canvas.width, H = L.canvas.height, d = g.getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) { const c = L.canvas.ownerDocument.createElement("canvas"); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1; c.getContext("2d").drawImage(L.canvas, -x0, -y0); const url = c.toDataURL("image/png"); PXC.set(url, c); o.px = { data: url, x: x0, y: y0 }; }
    }
    return o;
  }
  /** the looks an object style keeps, read from a layer */
  function propsOf(L) {
    if (L.type === "shape" && L.shape && Array.isArray(L.shape.appear) && L.shape.appear.length) { const p = propsOf(Object.assign({}, L, { shape: Object.assign({}, L.shape, { appear: null }) })); p.appear = clone(L.shape.appear); return p; }   // 3.116.0: a graphic style keeps the whole appearance (pcappear.js)
    if (L.type === "text" && L.text && Array.isArray(L.text.appear) && L.text.appear.length) { const p = propsOf(Object.assign({}, L, { text: Object.assign({}, L.text, { appear: null }) })); p.appear = clone(L.text.appear); return p; }   // 3.117.0: a type style keeps the type's appearance too
    if (L.type === "text" && L.text) { const t = L.text; return { kind: "text", font: t.font, size: t.size, color: t.color, weight: t.weight || 400, italic: !!t.italic, opacity: L.opacity == null ? 1 : L.opacity }; }
    if (L.type === "shape" && L.shape) { const s = L.shape; return { kind: "shape", fill: s.fill, fillOn: s.fillOn !== false, stroke: s.stroke, strokeOn: !!s.strokeOn, strokeW: s.strokeW || 0, dash: !!s.dash, opacity: L.opacity == null ? 1 : L.opacity }; }
    return null;
  }
  /** a style's looks put on a layer (only what fits it: a type style on type, a shape style on shapes) -> true if changed */
  function applyProps(L, p) {
    if (!p) return false;
    if (p.kind === "text" && L.type === "text" && L.text) L.text = Object.assign({}, L.text, { appear: Array.isArray(p.appear) ? clone(p.appear) : null });   // 3.117.0
    if (p.kind === "text" && L.type === "text" && L.text) { L.text = Object.assign({}, L.text, { font: p.font, size: p.size, color: p.color, weight: p.weight, italic: p.italic }); L.opacity = p.opacity; return true; }
    if (p.kind === "shape" && L.type === "shape" && L.shape) L.shape = Object.assign({}, L.shape, { appear: Array.isArray(p.appear) ? clone(p.appear) : null });   // 3.116.0: the style's appearance (none = the plain look)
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
    /** a drawing's pictures decoded (a .bgi opened since: their PNGs read again) */
    async function ready(def) {
      for (const d of def) if (d.px && !PXC.has(d.px.data)) await new Promise((ok) => { const im = new Image(); im.onload = () => { const c = doc.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); PXC.set(d.px.data, c); ok(); }; im.onerror = () => ok(); im.src = d.px.data; });
    }
    /** new layers drawn from a symbol's drawing, placed by m */
    function build(def, m) {
      return def.map((d) => {
        const L = E.makeLayer(d.name, S.w, S.h, d.type);
        for (const k of Object.keys(d)) if (k !== "type" && k !== "name" && k !== "px") L[k] = clone(d[k]);
        if (d.px && PXC.get(d.px.data)) L.canvas.getContext("2d").drawImage(PXC.get(d.px.data), d.px.x, d.px.y);
        if (d.type !== "pixel") D.rasterize(L);
        X.xformLayer(L, m, []); return L;
      });
    }
    /** the nodes of a shape (any kind) - for reading a copy's matrix back */
    const nodesOf = (sh) => { const Qp = root.PCPath; if (!Qp || !sh) return []; const p = sh.kind === "path" ? sh.path : Qp.fromShape(sh); return p && p.subs ? p.subs.flatMap((q) => q.pts.map((a) => [a.x, a.y])) : []; };
    /** where a copy stands now: the matrix from its symbol's drawing, read from a shape that was not reshaped (turned,
     *  skewed, flipped, moved - all kept); else the one it was built with; else its box */
    function matrixOf(C) {
      const sym = C.symbol, parts = leaves(C);
      for (let i = 0; i < Math.min(parts.length, sym.def.length); i++) {
        const d = sym.def[i], L = parts[i]; if (!d.shape || !L.shape) continue;
        const a = nodesOf(d.shape), b = nodesOf(L.shape); if (a.length < 3 || a.length !== b.length) continue;
        const f = affineFit(a, b); if (f && f.err < 0.75) return f.m;
      }
      if (sym.m) return sym.m;
      return fit(sym.box, X.boxOf(C) || sym.at);
    }
    function make() {
      const L = E.layer(); if (!L) return say("pick a shape, a type layer or a group of them");
      if (symOf(L)) return say("that is already a symbol (⧉ Place Copy makes another)");
      const parts = leaves(L);
      if (!parts.length || parts.some((x) => !OK_TYPES.includes(x.type))) return say("a symbol holds shapes, type, pictures and smart objects - not adjustment / fill layers");
      const box = X.boxOf(L); if (!box) return say("nothing to make a symbol of");
      const id = uid(), name = L.name || "Symbol";
      let G;
      E.structOp("make symbol", () => {
        if (L.type === "group") G = L;
        else { G = E.makeLayer(name, S.w, S.h, "group"); S.layers = D.group(S.layers, [L.id], G); }
        G.symbol = { id, name, def: parts.map(defOf), box: { x: box.x, y: box.y, w: box.w, h: box.h }, at: { x: box.x, y: box.y, w: box.w, h: box.h }, m: [1, 0, 0, 1, 0, 0] };
        G.name = "⧉ " + name.replace(/^⧉ /, ""); S.active = S.layers.indexOf(G);
      });
      E.renderLayersPanel && E.renderLayersPanel(); refreshPanel();
      say(`⧉ symbol “${name}” - ⧉ Place Copy for more; change any copy and ⟳ Update Copies changes them all`);
      return G;
    }
    function placeCopy(G0, dx, dy) {
      const G = G0 || symOf(E.layer()); if (!G) return say("pick a symbol (⧉) first");
      if (G.symbol.def.some((d) => d.px && !PXC.has(d.px.data))) return ready(G.symbol.def).then(() => placeCopy(G, dx, dy));
      const sym = G.symbol, at = X.boxOf(G) || sym.at, to = { x: at.x + (dx == null ? 30 : dx), y: at.y + (dy == null ? 30 : dy), w: at.w, h: at.h };
      const mm = mul([1, 0, 0, 1, dx == null ? 30 : dx, dy == null ? 30 : dy], matrixOf(G));
      let N;
      E.structOp("place symbol copy", () => {
        const parts = build(sym.def, mm);
        const gi = S.layers.indexOf(G); S.layers.splice(gi + 1, 0, ...parts);
        N = E.makeLayer(G.name, S.w, S.h, "group"); S.layers = D.group(S.layers, parts.map((x) => x.id), N);
        N.symbol = { id: sym.id, name: sym.name, def: clone(sym.def), box: clone(sym.box), at: to, m: mm }; S.active = S.layers.indexOf(N);
      });
      E.renderLayersPanel && E.renderLayersPanel(); refreshPanel(); return N;
    }
    /** a copy's insides changed: the new drawing (back in the symbol's frame) goes to every copy, each in its own place */
    function updateCopies(G0) {
      const G = G0 || symOf(E.layer()); if (!G) return say("pick a copy of a symbol (⧉) whose insides you changed");
      const parts = leaves(G); if (parts.some((x) => !OK_TYPES.includes(x.type))) return say("a symbol holds shapes and type - take the picture out first");
      if (G.symbol.def.some((d) => d.px && !PXC.has(d.px.data))) return ready(G.symbol.def).then(() => updateCopies(G));
      const sym = G.symbol, mats = new Map(S.layers.filter((x) => x.symbol && x.symbol.id === sym.id).map((C) => [C, C === G ? (G.__m0 || matrixOf(C)) : matrixOf(C)])), back = inv(mats.get(G));
      delete G.__m0;
      let n = 0;
      E.structOp("update symbol copies", () => {
        // the new drawing in the symbol's own frame: this copy's layers put back by the inverse of how it was placed
        const tmp = build(parts.map(defOf), back);   // (pictures too: defOf keeps their pixels, build draws them back)
        const def = tmp.map(defOf), bx = tmp.map((c) => X.boxOf(c)).filter(Boolean), box = bx.length ? (() => { const x0 = Math.min(...bx.map((b) => b.x)), y0 = Math.min(...bx.map((b) => b.y)), x1 = Math.max(...bx.map((b) => b.x + b.w)), y1 = Math.max(...bx.map((b) => b.y + b.h)); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; })() : sym.box;
        for (const C of S.layers.filter((x) => x.symbol && x.symbol.id === sym.id)) {
          // each copy: where it stands now (the edited one: where it stood before the edit), the new drawing fitted the same way
          const m = mats.get(C), fresh = build(def, m), old = kids(C);
          S.layers = S.layers.filter((x) => !old.includes(x) && !(x.parent != null && old.some((o) => o.id === x.parent)));
          const gi = S.layers.indexOf(C); fresh.forEach((f) => { f.parent = C.id; }); S.layers.splice(gi, 0, ...fresh);
          C.symbol = Object.assign({}, C.symbol, { def: clone(def), box: clone(box), at: X.boxOf(C) || C.symbol.at, m }); n++;
        }
        S.active = S.layers.indexOf(G);
      });
      E.renderLayersPanel && E.renderLayersPanel(); refreshPanel();
      say(`⟳ ${n} cop${n === 1 ? "y" : "ies"} of “${sym.name}” updated`); return n;
    }
    /* ---- ✎ Edit symbol: the copy alone on the canvas, a banner; Done = every copy updated, Cancel = the edits taken back */
    let editing = null;
    function editSymbol(G0) {
      const G = G0 || symOf(E.layer()); if (!G) return say("pick a symbol copy (⧉) to edit");
      if (editing) return say("already editing a symbol - ✔ Done or ✕ Cancel first");
      const inside = new Set([G.id]); let grew = true; while (grew) { grew = false; for (const L of S.layers) if (L.parent != null && inside.has(L.parent) && !inside.has(L.id)) { inside.add(L.id); grew = true; } }
      G.__m0 = matrixOf(G);   // where it stood before the edit (its shapes may be reshaped now)
      editing = { G, gid: G.id, start: S.undo.length, vis: S.layers.filter((L) => !inside.has(L.id)).map((L) => [L.id, L.visible]) };
      S.layers.forEach((L) => { if (!inside.has(L.id)) L.visible = false; });
      S.active = S.layers.indexOf(G); E.refresh(); E.renderLayersPanel && E.renderLayersPanel();
      const bar = doc.createElement("div"); bar.className = "sobanner"; bar.id = "pcSymBanner";
      bar.innerHTML = `<span>✎ Editing the symbol <b></b> - only it shows</span><button class="ghost" id="pcSymDone" title="Every copy takes the change">✔ Done</button><button class="ghost" id="pcSymCancel" title="Take the edits back">✕ Cancel</button>`;
      bar.querySelector("b").textContent = G.symbol.name;
      bar.querySelector("#pcSymDone").onclick = () => endEdit(true); bar.querySelector("#pcSymCancel").onclick = () => endEdit(false);
      (E.stage && E.stage.parentElement ? E.stage.parentElement : doc.body).appendChild(bar);
      say(`✎ editing “${G.symbol.name}” - change its shapes, type and pictures; ✔ Done updates every copy`);
      return bar;
    }
    function endEdit(keep) {
      const ed = editing; if (!ed) return 0; editing = null;
      const b = doc.getElementById("pcSymBanner"); if (b) b.remove();
      // by id: an undo puts layer objects back from its snapshots
      const show = () => { for (const [id, v] of ed.vis) { const L = S.layers.find((x) => x.id === id); if (L) L.visible = v; } };
      let n = 0;
      if (keep) { show(); const G = S.layers.find((x) => x.id === ed.gid); if (G) n = updateCopies(G); }
      else { while (S.undo.length > ed.start && E.undo) { const k = S.undo.length; E.undo(); if (S.undo.length >= k) break; } show(); const G = S.layers.find((x) => x.id === ed.gid); if (G) delete G.__m0; }
      E.refresh(); E.renderLayersPanel && E.renderLayersPanel(); refreshPanel();
      return n;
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
        <div class="kxrow" style="gap:4px;flex-wrap:wrap;margin:4px 0"><button class="ghost kxsm" id="symMake" title="The picked shape / type / group becomes a symbol">＋ Make symbol</button><button class="ghost kxsm" id="symEdit" title="The picked copy alone on the canvas - ✔ Done updates every copy">✎ Edit symbol</button><button class="ghost kxsm" id="symUpd" title="The picked copy's insides go to every copy">⟳ Update copies</button><button class="ghost kxsm" id="symBreak" title="The picked copy becomes plain layers">✂ Break link</button></div>
        <div style="font-weight:600;margin:8px 0 2px">◆ Object styles</div><div id="stList"></div>
        <div class="kxrow" style="gap:4px;margin:4px 0"><button class="ghost kxsm" id="stNew" title="A new style from the picked layer's fill / outline (or type)">＋ New from selection</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => d.querySelector("#" + id);
      $("symClose").onclick = () => d.remove(); $("symMake").onclick = () => make(); $("symUpd").onclick = () => updateCopies(); $("symEdit").onclick = () => editSymbol(); $("symBreak").onclick = () => breakLink(); $("stNew").onclick = () => newStyle();
      refreshPanel(); return d;
    }
    const C = E.ui.addCmd;
    C("layer.symbolmake", "Make Symbol", "", make, { enabled: () => !!E.layer() });
    C("layer.symbolcopy", "Place Symbol Copy", "", () => placeCopy(), { enabled: () => !!symOf(E.layer()) });
    C("layer.symbolupdate", "Update Symbol Copies", "", () => updateCopies(), { enabled: () => !!symOf(E.layer()) });
    C("layer.symbolbreak", "Break Symbol Link", "", () => breakLink(), { enabled: () => !!symOf(E.layer()) });
    C("layer.symboledit", "Edit Symbol", "", () => editSymbol(), { enabled: () => !!symOf(E.layer()) && !editing });
    C("win.symbols", "Symbols & Styles…", "", panel, {});
    const Lm = E.ui.MENUS.find(([x]) => x === "Layer"), Wm = E.ui.MENUS.find(([x]) => x === "Window");
    if (Lm) Lm[1].push({ label: "Symbols", items: ["layer.symbolmake", "layer.symbolcopy", "layer.symboledit", "layer.symbolupdate", "layer.symbolbreak"] });   // a submenu (pcui's sub())
    if (Wm) { const at = Wm[1].indexOf("win.tools"); Wm[1].splice(at >= 0 ? at : Wm[1].length, 0, "win.symbols"); }
    E.symbols = { make, placeCopy, updateCopies, breakLink, editSymbol, endEdit, matrixOf, ready, panel, symOf, newStyle, applyStyle, redefine, removeStyle, styles };
  }

  const api = { fit, inv, mul, affineFit, defOf, propsOf, applyProps, symbolsOf, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCSymbols = api;
})(typeof window !== "undefined" ? window : globalThis);
