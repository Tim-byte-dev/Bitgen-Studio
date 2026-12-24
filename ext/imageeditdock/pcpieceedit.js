/* pcpieceedit.js — ✏ A PIECE THE DESIGNER MADE, CHANGED (3.529.0), window.PCPieceEdit - the page half of the editor_edit tool (lib/editorAgentTools.js).
 * Tim (24 Dec, verbatim): "can we make him edit his last job?"
 *   open(E, {bgi, fresh})  the piece to the front: its tab when it is open (your own changes in it stay), else its .bgi from the project; fresh = read again
 *                          from the file (a version put back) -> {title}
 *   view(E)                the piece as a list for the designer: every layer numbered, over all its pages - its words, box (shares of the page), size, colours
 *   apply(E, ops)          the changes (lib/designEdit.js), one undo step a page, nothing else touched -> {did: ["Title: “A” → “B”"], notes, generating, placed}
 *                          new words are fitted to the room there is; a text that grew moves what is right under it down instead of running over it
 * Pure (Node: scripts/test-pieceedit529.js): roomFor, pushDown, said.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), r3 = (v) => Math.round(v * 1000) / 1000;
  /* ================================ pure ================================ */
  /** the width a text has round its anchor, inside a margin (px) */
  function roomFor(t, W, m) { return t.align === "center" ? 2 * Math.min(t.x - m, W - m - t.x) : t.align === "right" ? t.x - m : W - m - t.x; }
  /** what must move down when a text now ends lower: boxes [{id, x, y, w, h}] under it (they were below its old end), only while they are in the way -> {id: dy} */
  function pushDown(was, now, boxes, gap) {
    const out = {}; let end = now.y + now.h;
    for (const b of (boxes || []).filter((q) => q.y >= was.y + was.h - Math.max(2, was.h * 0.12) && q.x < now.x + now.w && q.x + q.w > now.x).sort((p, q) => p.y - q.y)) {
      const need = end + Math.min(gap, Math.max(0, b.y - (was.y + was.h))) - b.y; if (need <= 0) break;
      out[b.id] = Math.round(need); end = b.y + need + b.h;
    }
    return out;
  }
  const cut = (t) => { const s = String(t || "").replace(/\s+/g, " ").trim(); return s.length > 60 ? s.slice(0, 57) + "…" : s; };
  /** one change in words */
  function said(name, was, op, now) {
    const p = [];
    if (op.text != null) p.push(`“${cut(was.text)}” → “${cut(now.text)}”`);
    if (op.size != null || (op.text != null && Math.abs(now.size - was.size) > 0.0015)) p.push(now.size > was.size ? "bigger" : now.size < was.size ? "smaller" : "the same size (no room for more)");
    if (op.color || op.fill) p.push("now " + (op.color || op.fill)); if (op.font) p.push(op.font); if (op.weight) p.push(op.weight >= 600 ? "bold" : "weight " + op.weight); if (op.italic != null) p.push(op.italic ? "italic" : "upright"); if (op.align) p.push("aligned " + op.align);
    if (op.x != null || op.y != null) p.push("moved"); if (op.w != null || op.h != null) p.push("resized"); if (op.opacity != null) p.push(Math.round(op.opacity * 100) + " % visible"); if (op.hide != null) p.push(op.hide ? "hidden" : "shown again"); if (op.gradient) p.push("a gradient"); if (op.shadow !== undefined) p.push(op.shadow ? "a shadow" : "no shadow"); if (op.outline !== undefined) p.push(op.outline ? "an outline" : "no outline"); if (op.picture) p.push("a new picture");
    return `${name}: ${p.join(", ") || "changed"}`;
  }
  const pure = { roomFor, pushDown, said };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) { module.exports = pure; return; }

  /* ================================ the page ================================ */
  const low = (s) => String(s || "").toLowerCase();
  const boxOf = (L) => (L.canvas && root.PCProof ? root.PCProof.alphaBox(L.canvas, 2) : null);
  async function open(E, o) {
    const x = o || {}, bgi = String(x.bgi || ""); if (!E || !E.bgi) throw new Error("the image editor is not loaded");
    if (E.smartBusy && E.smartBusy()) throw new Error("a smart object is being edited in the image editor - finish it first (✔ Done)");
    const isIt = () => E.S.w && low(E.S.bgiName) === low(bgi);
    if (!bgi) { if (!E.S.w) throw new Error("no piece is open"); return { title: E.S.name }; }
    const tab = E.docs ? E.docs.list().find((d) => { const st = E.docs.stateOf(d.id); return st && st.w && low(st.bgiName) === low(bgi); }) : null;
    if (tab && x.fresh) E.docs.closeNow(tab.id);
    else if (tab) { if (!tab.live) E.docs.activate(tab.id); if (isIt()) return { title: E.S.name, open: true }; }
    else if (isIt() && !x.fresh) return { title: E.S.name, open: true };
    const r = await E.bgi.openFromProject(bgi);
    if (!r && !isIt()) throw new Error(`${bgi} could not be opened - is it still in the project (Gallery ▸ Documents)?`);
    if (!E.S.bgiName) E.S.bgiName = bgi;
    for (let i = 0; i < 40 && !isIt(); i++) await new Promise((ok) => root.setTimeout(ok, 50));
    return { title: E.S.name };
  }
  /** fn(page | null, index) on every page of the piece, then the page that was in front again */
  async function pages(E, fn) {
    if (E.pages && E.pages.settle) E.pages.settle();
    const many = E.pages && E.pages.count && E.pages.count() > 1 && E.pages.eachPage;
    if (!many) return [await fn(null, 0)];
    const out = await E.pages.eachPage(async (p, i) => fn(p, i)); if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel(); return out;
  }
  let MAP = new Map();                                                      // n -> {id, page index} of the last view
  async function view(E) {
    const S = E.S; if (!S.w) throw new Error("no piece is open"); const layers = [], names = [], P = E.pages && E.pages.current ? E.pages.current() : null; MAP = new Map(); let n = 0;
    await pages(E, async (p, i) => {
      const W = S.w, H = S.h, dpi = (p && p.dpi) || (P && P.dpi) || 150; names.push(p ? p.name : "Front");
      S.layers.forEach((L, k) => {
        if (L.type === "group" || L.guide) return;
        n++; MAP.set(n, { id: L.id, i }); const back = k === 0 && L.type === "pixel", b = back ? null : L.visible === false ? null : boxOf(L), v = { n, page: p ? p.name : undefined, name: L.name, type: L.type === "text" || L.type === "shape" ? L.type : "pixel", back: back || undefined, hidden: L.visible === false || undefined, opacity: L.opacity == null ? 1 : L.opacity };
        if (b) Object.assign(v, { x: r3(b.x / W), y: r3(b.y / H), w: r3(b.w / W), h: r3(b.h / H) }); else if (!back) Object.assign(v, { x: 0, y: 0, w: 0, h: 0 });
        if (L.type === "text" && L.text) Object.assign(v, { text: String(L.text.str || ""), size: r3(L.text.size / H), pt: Math.round((L.text.size / dpi) * 720) / 10, font: L.text.font, weight: L.text.weight, italic: !!L.text.italic, align: L.text.align, color: low(L.text.color) });
        if (L.type === "shape" && L.shape) Object.assign(v, { kind: L.shape.kind, fill: L.shape.fillOn === false ? "" : L.shape.fillGrad ? "a gradient" : low(L.shape.fill), stroke: L.shape.strokeOn ? low(L.shape.stroke) : "" });
        layers.push(v);
      });
    });
    const dpi = (P && P.dpi) || 150;
    return { title: S.name || S.bgiName, bgi: S.bgiName, w: S.w, h: S.h, wmm: Math.round((S.w / dpi) * 25.4), hmm: Math.round((S.h / dpi) * 25.4), pages: names, layers };
  }
  async function apply(E, opsIn) {
    const S = E.S, D = E.D || root.PCDoc, PD = root.PCDesign, ops = (opsIn || []).filter((o) => o && (o.add || MAP.has(+o.layer))); if (!ops.length) throw new Error("nothing to change");
    const did = [], notes = [], waits = [], srcs = [], step = "🎨 " + (S.name || "the piece") + " changed";
    await pages(E, async (p, i) => {
      const W = S.w, H = S.h, m = Math.round(Math.min(W, H) * 0.05), mine = ops.filter((o) => (o.add ? (o.page ? low(o.page) === low(p ? p.name : "Front") : i === 0) : MAP.get(+o.layer).i === i)); if (!mine.length) return;
      const L_ = (id) => S.layers.find((x) => x.id === id), pageId = p && E.pages.current ? p.id : null, tag = { page: pageId, pageName: p ? p.name : "Front" }, by = p && E.pages.count() > 1 ? ` (${p.name})` : "";
      const g = root.document.createElement("canvas").getContext("2d"), measure = (t) => (str, size) => { g.font = PD.cssFont(D, t, size); if ("letterSpacing" in g) g.letterSpacing = (((t.tracking || 0) / 1000) * size).toFixed(2) + "px"; return g.measureText(str).width; };
      E.structOp(step, () => {
        const boxes = () => S.layers.filter((x, k) => k && x.visible !== false && (x.type === "text" || (x.type === "shape" && x.shape && x.shape.kind === "line"))).map((x) => Object.assign({ id: x.id }, boxOf(x) || { x: 0, y: 0, w: 0, h: 0 })).filter((b) => b.w);
        const shift = (L, dx, dy) => { if (L.text) L.text = Object.assign({}, L.text, { x: Math.round(L.text.x + dx), y: Math.round(L.text.y + dy) }); else if (L.shape) { L.shape = Object.assign({}, L.shape, { x: Math.round(L.shape.x + dx), y: Math.round(L.shape.y + dy) }); if (L.shape.path) L.shape.path = { subs: L.shape.path.subs.map((s) => Object.assign({}, s, { pts: s.pts.map((q) => Object.assign({}, q, { x: q.x + dx, ix: q.ix + dx, ox: q.ox + dx, y: q.y + dy, iy: q.iy + dy, oy: q.oy + dy })) })) }; } else { const c = L.canvas, n = E.newCanvas(c.width, c.height); n.getContext("2d").drawImage(c, dx, dy); L.canvas = n; } if (L.type !== "pixel") D.rasterize(L); L.ver = (L.ver || 0) + 1; };
        const fresh = new Set();   // 3.532.0: the texts added now - put where there is room when they land on another
        for (const o of mine) {
          if (o.add) {
            const N = PD.sideOf({ layers: [o.add] }, W, H).layers; if (!N.length) { notes.push("a new layer had nothing in it"); continue; }
            PD.slots(N, H); const L = PD.layerOf(E, N[0], W, H, tag, waits, srcs); S.layers.push(L); if (L.text) fresh.add(L.id); did.push(`${L.name}${by}: added${L.text ? ` “${cut(L.text.str)}”` : ""}`); continue;
          }
          const L = L_(MAP.get(+o.layer).id); if (!L) continue; const back = S.layers[0] === L, nm = (L.name || "layer") + by;
          if (o.delete) { S.layers.splice(S.layers.indexOf(L), 1); S.active = Math.min(S.active, S.layers.length - 1);   /* in place: a page of several keeps its own list */ did.push(`${nm}: taken out`); continue; }
          if (back || (L.type === "pixel" && !o.x && !o.y)) {
            if (o.picture) { waits.push(Object.assign({ id: L.id, prompt: o.picture, box: back ? { x: 0, y: 0, w: W, h: H } : boxOf(L) || { x: 0, y: 0, w: W, h: H }, shape: "rect", name: L.name }, tag)); did.push(said(nm, {}, { picture: 1 }, {})); }
            else if (o.fill || o.gradient) { const n = E.newCanvas(W, H); PD.paintBg(n.getContext("2d"), { gradient: PD.gradOf(o.gradient), color: o.fill || "#ffffff" }, W, H); L.canvas = n; L.ver = (L.ver || 0) + 1; did.push(said(nm, {}, o, {})); }
            if (o.opacity != null) L.opacity = o.opacity; if (o.hide != null) L.visible = !o.hide;
            continue;
          }
          const b0 = boxOf(L) || { x: 0, y: 0, w: 1, h: 1 };
          if (L.text) {
            const was = { text: L.text.str, size: L.text.size / H }, t = Object.assign({}, L.text), lines0 = String(L.text.str).split("\n").length, others = boxes().filter((b) => b.id !== L.id);
            if (o.color) t.color = o.color; if (o.font) t.font = o.font; if (o.weight) t.weight = o.weight; if (o.italic != null) t.italic = o.italic;
            if (o.align && o.align !== t.align) { t.x = o.align === "center" ? b0.x + b0.w / 2 : o.align === "right" ? b0.x + b0.w : b0.x; t.align = o.align; if (o.align === "center" && b0.w < W * 0.7 && Math.abs(b0.x + b0.w / 2 - W / 2) < W * 0.25) t.x = W / 2; }
            let up = 0; if (o.size != null) t.size = Math.round(o.size * H);
            if (o.text != null || o.size != null || o.font || o.weight) {
              const words = o.text != null ? o.text : String(t.str).replace(/\n/g, lines0 > 1 ? " " : "\n"), hand = o.text != null && /\n/.test(o.text), room = Math.max(W * 0.12, roomFor(t, W, m)),
                // new, longer words are set smaller to stay in the room the old ones had (down to 55 %) before anything is moved; a size asked for is that size
                under = others.filter((b) => b.y >= b0.y + b0.h * 0.88 && b.x < b0.x + b0.w && b.x + b.w > b0.x).sort((a, b) => a.y - b.y)[0],
                over = others.filter((b) => b.y + b.h <= b0.y + b0.h * 0.12 && b.x < b0.x + b0.w && b.x + b.w > b0.x).sort((a, b) => b.y + b.h - a.y - a.h)[0], free = Math.max(0, Math.min(H * 0.12, b0.y - (over ? over.y + over.h : m) - H * 0.03)),   // …and empty room above it is used too
                below = Math.max(b0.h * 1.05, (under ? under.y - H * 0.018 : H - m) - b0.y), high = o.text != null && o.size == null ? below + free : 0, fit = PD.fitText({ text: words, size: t.size, w: room, h: high, leading: t.leading || 1.2 }, measure(t));
              t.str = hand || o.text != null || o.size != null || fit.lines.length !== lines0 ? fit.lines.join("\n") : t.str; if (high) up = Math.max(0, Math.round(fit.lines.length * fit.size * (t.leading || 1.2) - below)); if (fit.size < t.size && o.size != null) notes.push(`${nm}: as big as the page has room for`); t.size = fit.size;
            }
            if (up && o.y == null) t.y -= up; L.text = t;
            if (o.shadow !== undefined || o.outline !== undefined || o.gradient) { const st = PD.sideOf({ layers: [{ type: "text", text: "x", shadow: o.shadow || null, outline: o.outline || null, gradient: o.gradient || null }] }, W, H).layers[0], ns = PD.styleOf(D, st, st.gradient) || {}, cur = Object.assign({}, L.styles || {}); if (o.shadow !== undefined) { if (ns.shadow) cur.shadow = ns.shadow; else delete cur.shadow; } if (o.outline !== undefined) { if (ns.stroke) cur.stroke = ns.stroke; else delete cur.stroke; } if (ns.gradientOverlay) cur.gradientOverlay = ns.gradientOverlay; L.styles = Object.keys(cur).length ? cur : null; }
            else if (o.color && L.styles && L.styles.gradientOverlay) { const cur = Object.assign({}, L.styles); delete cur.gradientOverlay; L.styles = cur; }   // a colour asked for shows - not the gradient over it
            D.rasterize(L); L.ver = (L.ver || 0) + 1; let b1 = boxOf(L) || b0;
            if (o.x != null || o.y != null) { shift(L, o.x != null ? o.x * W - b1.x : 0, o.y != null ? o.y * H - b1.y : 0); b1 = boxOf(L) || b1; }
            else if (b1.y + b1.h > b0.y + b0.h + 2) { const mv = pushDown(b0, b1, others, H * 0.02); for (const q of S.layers) if (mv[q.id]) shift(q, 0, mv[q.id]); if (Object.keys(mv).length) notes.push(`${Object.keys(mv).length} line(s) under ${nm} moved down to make room`); }
            if (o.opacity != null) L.opacity = o.opacity; if (o.hide != null) L.visible = !o.hide;
            did.push(said(nm, was, o, { text: L.text.str, size: L.text.size / H })); continue;
          }
          if (L.shape) {
            const s = Object.assign({}, L.shape); if (o.fill) { if (s.kind === "line" || (s.fillOn === false && s.strokeOn)) s.stroke = o.fill; else { s.fill = o.fill; s.fillOn = true; delete s.fillGrad; } } if (o.gradient) { const gr = PD.gradOf(o.gradient); if (gr) { s.fillGrad = gr; s.fillOn = true; } }
            if (!s.path) { const cx = s.x + s.w / 2, cy = s.y + s.h / 2; if (o.w != null) { s.w = Math.round(o.w * W); if (o.x == null) s.x = Math.round(cx - s.w / 2); } if (o.h != null) { s.h = Math.round(o.h * H); if (o.y == null) s.y = Math.round(cy - s.h / 2); } }
            L.shape = s; D.rasterize(L); L.ver = (L.ver || 0) + 1; const b1 = boxOf(L) || b0; if (o.x != null || o.y != null) shift(L, o.x != null ? o.x * W - b1.x : 0, o.y != null ? o.y * H - b1.y : 0);
          } else if (o.x != null || o.y != null) shift(L, o.x != null ? o.x * W - b0.x : 0, o.y != null ? o.y * H - b0.y : 0);
          if (o.opacity != null) L.opacity = o.opacity; if (o.hide != null) L.visible = !o.hide;
          did.push(said(nm, {}, o, {}));
        }
        if (fresh.size && root.PCProof && root.PCProof.apart) try {
          for (const a of root.PCProof.apart(E, { ids: fresh, fix: true, safe: m, dpi: (p && p.dpi) || (E.pages && E.pages.current && (E.pages.current() || {}).dpi) || 150, minPt: 9 })) notes.push(a.moved ? `${a.layer}: it landed on "${a.on}", so it was put where there is room${a.small ? ", a little smaller" : ""}` : `${a.layer} is on top of "${a.on}" and there is no free room - make one of them smaller or take something out`);
        } catch (e) { /* as it was placed */ }
        return did.length ? undefined : false;
      });
    });
    S.active = clamp(S.active, 0, S.layers.length - 1);
    if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
    if (waits.length) { PD.expect(waits, S.name); PD.queueAll(E, waits.slice()); }
    const placed = srcs.length ? await PD.placeAll(E, srcs) : [];
    return { did, notes, generating: waits.map((w) => ({ layer: w.name, page: w.pageName, prompt: String(w.prompt).slice(0, 160) })), placed: placed.map((q) => (q.ok ? q.name : q.name + " (its picture did not load)")) };
  }
  root.PCPieceEdit = Object.assign({ open, view, apply }, pure);
})(typeof window !== "undefined" ? window : globalThis);
