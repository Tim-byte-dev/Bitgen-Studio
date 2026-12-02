/* pcshapebuild.js — SHAPE BUILDER (3.113.0), window.PCShapeBuild.
 *
 * Tim (verbatim): "yes please" - docs/ILLUSTRATOR-GAP.md Round E item 1.
 *
 *   LAYER ▸ ⬢ SHAPE BUILDER (Shift+M): the picked vector shapes (Ctrl-click in Layers - or every visible shape when one
 *   or none is picked) are cut into the REGIONS their overlaps make. Hover = the region under the pointer lights up;
 *   DRAG across regions = they become ONE shape (in the colour of the region you started in); ALT-drag = the regions you
 *   cross are deleted. Each drag is one undo step; the shapes the drag touched lose (or give up) those regions, the rest
 *   keep their exact curves. Esc / Enter / another tool = done.
 *   How: each shape's fill drawn into a mask at 2x; a pixel's KEY = which shapes cover it (a bit each); a region = the
 *   connected pixels with the same key. The new outlines come from the masks (PCPath.fromMask - the Shaping docker's way).
 * Pure (Node: scripts/test-ie311300.js): keysOf, regionsOf, regionMask, maskOr, maskAndNot, area.
 */
(function (root) {
  "use strict";
  /** n masks (Uint8, 0 / 255) -> per pixel which of them cover it (bit i = mask i) */
  function keysOf(masks, N) {
    const K = new Uint32Array(N);
    masks.forEach((m, b) => { const bit = 2 ** b; for (let i = 0; i < N; i++) if (m[i] > 127) K[i] += bit; });
    return K;
  }
  /** the regions: connected (4-way) pixels with the same non-zero key -> {lab (Int32 per pixel, -1 = none), list [{id, key, area, x0, y0, x1, y1}]} */
  function regionsOf(K, W, H, minArea) {
    const lab = new Int32Array(W * H).fill(-1), list = [], st = [];
    for (let s = 0; s < W * H; s++) {
      if (!K[s] || lab[s] >= 0) continue;
      const id = list.length, key = K[s]; let area = 0, x0 = W, y0 = H, x1 = -1, y1 = -1;
      lab[s] = id; st.push(s);
      while (st.length) {
        const p = st.pop(), x = p % W, y = (p - x) / W; area++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) if (q >= 0 && lab[q] < 0 && K[q] === key) { lab[q] = id; st.push(q); }
      }
      list.push({ id, key, area, x0, y0, x1, y1 });
    }
    // specks (anti-aliased edges between two shapes) folded into nothing - they are not regions anyone means
    const min = minArea == null ? 6 : minArea;
    for (const r of list) if (r.area < min) { r.speck = true; }
    return { lab, list };
  }
  /** the pixels of some regions (ids) -> a mask */
  function regionMask(lab, ids) { const S = new Set(ids), m = new Uint8Array(lab.length); for (let i = 0; i < lab.length; i++) if (lab[i] >= 0 && S.has(lab[i])) m[i] = 255; return m; }
  function maskOr(a, b) { const o = Uint8Array.from(a); for (let i = 0; i < o.length; i++) if (b[i] > o[i]) o[i] = b[i]; return o; }
  function maskAndNot(a, b) { const o = Uint8Array.from(a); for (let i = 0; i < o.length; i++) if (b[i] > 127) o[i] = 0; return o; }
  const area = (m) => { let n = 0; for (let i = 0; i < m.length; i++) if (m[i] > 127) n++; return n; };
  /** the top shape (the highest bit) of a key */
  const topOf = (key) => { let b = -1; for (let k = key; k; k = Math.floor(k / 2)) b++; return b; };

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, Q = root.PCPath, doc = E.doc || root.document, say = E.say;
    if (!E.tools || !Q || !Q.fromMask || !D || !E.ui || !E.ui.addCmd) return;
    const K2 = 2;   // masks at 2x - smoother outlines
    const isVec = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.locked && L.visible !== false && L.shape.fillOn !== false && L.shape.kind !== "line" && !L.shape.line);
    let A = null, prevTool = null, hov = -1, drag = null;
    function maskOf(L, W, H) {
      const c = doc.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
      g.setTransform(K2, 0, 0, K2, 0, 0); D.drawShape(g, Object.assign({}, L.shape, { appear: null, fill: "#000000", fillOn: true, fillGrad: null, meshFill: null, strokeOn: false, spot: null, tfill: null }));
      const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 3] > 127 ? 255 : 0; return m;
    }
    /** the arrangement of the shapes in play */
    function build(Ls) {
      const W = S.w * K2, H = S.h * K2, masks = Ls.map((L) => maskOf(L, W, H)), Kk = keysOf(masks, W * H), R = regionsOf(Kk, W, H, 6 * K2 * K2);
      A = { Ls, masks, W, H, lab: R.lab, list: R.list };
      return A;
    }
    function shapesInPlay() {
      const ids = new Set((S.picks || []).concat(E.layer() ? [E.layer().id] : []));
      const pick = S.layers.filter((L) => ids.has(L.id) && isVec(L));
      return pick.length >= 2 ? pick : S.layers.filter(isVec);
    }
    const regionAt = (fx, fy) => { if (!A) return -1; const x = Math.floor(fx * K2), y = Math.floor(fy * K2); if (x < 0 || y < 0 || x >= A.W || y >= A.H) return -1; const id = A.lab[y * A.W + x]; return id >= 0 && !A.list[id].speck ? id : -1; };
    const pathFrom = (m) => Q.transform(Q.fromMask(m, A.W, A.H, 0.8, 6 * K2 * K2), [1 / K2, 0, 0, 1 / K2, 0, 0]);
    /** a drag's regions merged (or deleted): one undo step */
    function commit(ids, del) {
      if (!A || !ids.length) return;
      const touched = regionMask(A.lab, ids), first = A.list[ids[0]], src = A.Ls[topOf(first.key)];
      let made = null;
      E.structOp(del ? "shape builder: delete" : "shape builder: merge", () => {
        A.Ls.forEach((L, i) => {
          let hit = false; for (const r of ids) if (A.list[r].key & (2 ** i)) { hit = true; break; }
          if (!hit) return;
          const left = maskAndNot(A.masks[i], touched);
          if (area(left) < 8) { S.layers.splice(S.layers.indexOf(L), 1); return; }
          if (L.shape.kind !== "path") L.shape = Q.toPathShape(L.shape);
          L.shape.path = pathFrom(left); delete L.shape.gen; delete L.shape.media; Q.syncShape(L.shape); D.rasterize(L);
        });
        if (!del) {
          made = E.makeLayer((src ? src.name.replace(/ \(merged\)$/, "") : "Shape") + " (merged)", S.w, S.h, "shape");
          const base = src ? (src.shape.kind === "path" ? src.shape : Q.toPathShape(src.shape)) : D.SHAPE_DEFAULT;
          made.shape = Object.assign(JSON.parse(JSON.stringify(Object.assign({}, base, { path: null }))), { path: pathFrom(touched) });
          delete made.shape.gen; delete made.shape.media; Q.syncShape(made.shape); D.rasterize(made);
          const tops = A.Ls.filter((L) => S.layers.includes(L)), at = tops.length ? Math.max(...tops.map((L) => S.layers.indexOf(L))) + 1 : S.layers.length;
          made.parent = src && src.parent != null ? src.parent : null;
          S.layers.splice(at, 0, made); S.active = S.layers.indexOf(made);
        }
      });
      const Ls = A.Ls.filter((L) => S.layers.includes(L)).concat(made ? [made] : []);
      build(Ls); E.renderLayersPanel && E.renderLayersPanel(); E.drawOverlay();
      say(del ? `shape builder: ${ids.length} region(s) deleted` : `shape builder: ${ids.length} region(s) merged into “${made.name}”`);
      return made;
    }
    E.tools.shapebuilder = {
      id: "shapebuilder", name: "Shape Builder", cursor: "crosshair",
      options() { return `<span style="color:var(--pc-dim)">Drag across the regions to merge them into one shape; Alt-drag deletes them. Esc / Enter = done</span><span class="sep"></span><span id="sbN" style="color:var(--pc-dim)">${A ? A.list.filter((r) => !r.speck).length + " regions" : ""}</span><button type="button" class="ghost" id="sbDone">✔ Done</button>`; },
      bindOptions(o) { const b = o.querySelector("#sbDone"); if (b) b.onclick = () => stop(); },
      hover(e, fx, fy) { hov = regionAt(fx, fy); },
      down(e, fx, fy) { const r = regionAt(fx, fy); drag = { del: !!(e && e.altKey), ids: r >= 0 ? [r] : [] }; E.drawOverlay(); },
      move(e, fx, fy) { if (!drag) return; const r = regionAt(fx, fy); hov = r; if (r >= 0 && !drag.ids.includes(r)) drag.ids.push(r); E.drawOverlay(); },
      up() { const d = drag; drag = null; if (!d) return; if (d.ids.length === 1 && !d.del) { E.drawOverlay(); return say("shape builder: one region - drag across two or more to merge (Alt-drag deletes)"); } commit(d.ids, d.del); },
      key(ev) { if (ev.key === "Escape" || ev.key === "Enter") { if (drag) { drag = null; E.drawOverlay(); return true; } stop(); return true; } return false; },
      leave() { drag = null; if (S.tool !== "shapebuilder") A = null; },
    };
    function start() {
      if (!S.w) return say("open a document first");
      const Ls = shapesInPlay(); if (Ls.length < 2) return say("Shape Builder: draw (or pick) two or more overlapping vector shapes with a fill");
      if (Ls.length > 24) return say("Shape Builder: pick at most 24 shapes (Ctrl-click in Layers)");
      prevTool = S.tool !== "shapebuilder" ? S.tool : prevTool;
      const B = root.H3Busy, go = () => build(Ls);
      if (B && B.heavy && S.w * S.h > 1.5e6) B.heavy("Finding the regions", async () => go()).then(() => { E.setTool("shapebuilder"); });
      else { go(); E.setTool("shapebuilder"); }
      say(`Shape Builder: ${Ls.length} shapes - drag across regions to merge, Alt-drag to delete; Esc = done`);
    }
    function stop() { A = null; drag = null; hov = -1; E.setTool(prevTool && prevTool !== "shapebuilder" ? prevTool : "move"); say("Shape Builder: done"); }
    E.ui.addCmd("layer.shapebuilder", "⬢ Shape Builder", "Shift+M", start);
    const M = E.ui.MENUS.find(([x]) => x === "Layer"); if (M) M[1].push("layer.shapebuilder");
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool !== "shapebuilder" || !A) return;
      const show = new Set(drag ? drag.ids : []); if (hov >= 0) show.add(hov);
      if (!show.size) return;
      const c = doc.createElement("canvas"); c.width = A.W; c.height = A.H; const cg = c.getContext("2d"), id = cg.createImageData(A.W, A.H), col = drag && drag.del ? [220, 40, 40] : [38, 128, 235];
      for (let i = 0; i < A.lab.length; i++) if (A.lab[i] >= 0 && show.has(A.lab[i])) { id.data[i * 4] = col[0]; id.data[i * 4 + 1] = col[1]; id.data[i * 4 + 2] = col[2]; id.data[i * 4 + 3] = 110; }
      cg.putImageData(id, 0, 0); g.save(); g.drawImage(c, 0, 0, S.w, S.h); g.restore();
    });
    E.shapeBuilder = { start, stop, build, commit, regionAt, state: () => A };
  }

  const api = { keysOf, regionsOf, regionMask, maskOr, maskAndNot, area, topOf, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCShapeBuild = api;
})(typeof window !== "undefined" ? window : globalThis);
