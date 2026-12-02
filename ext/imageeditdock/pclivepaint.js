/* pclivepaint.js — LIVE PAINT (3.114.0), window.PCLivePaint.
 *
 * Tim (verbatim): "yes please" - docs/ILLUSTRATOR-GAP.md Round E item 2.
 *
 *   LAYER ▸ 🪣 LIVE PAINT (Alt+Ctrl+X): the picked vector shapes - closed shapes AND open lines - become a LIVE PAINT
 *   GROUP. The areas their outlines close off are REGIONS, like a colouring book: the Live Paint Bucket fills the region
 *   you click with the foreground colour (Alt-click empties it); hovering lights the region up. The fills FOLLOW THE
 *   PATHS: move, reshape or add a shape in the group and the regions are found again, each fill keeping its own.
 *   Gaps (none / small / medium / large) close small openings between lines before the regions are found.
 *   ⤓ Expand = every filled region becomes an ordinary shape (the group stays, with its outlines). ✖ Release = the fills
 *   are dropped and the group is an ordinary group again.
 *   Making it: each region takes the fill of the top shape over it, and the shapes keep only their outlines (as in the
 *   other program) - the fills now live on the group's bottom layer, "Live Paint fills" (L.lpaint = {gap, fills:
 *   [{x, y, c}]}: a SEED POINT in the region and its colour).
 *   How: every shape's centreline is drawn into a WALLS mask (1 px; at 2x for smaller pictures); gaps = the walls grown by
 *   half the gap; a region = connected non-wall pixels (PCShapeBuild.regionsOf); one touching the edge of the work area
 *   is the OUTSIDE (never filled). Each filled region is painted grown into the walls up to the centreline, so
 *   neighbouring fills meet with no seam and the outlines are drawn on top. After every change a fill that is alone in
 *   its region moves its seed to the region's deepest point (its pole), so it keeps tracking the region as it moves.
 * Pure (Node: scripts/test-ie311400.js): nearestOf, regionsFrom, owners, paintRGBA, anchors, keyOf.
 */
(function (root) {
  "use strict";
  const SB = (typeof module !== "undefined" && module.exports) ? require("./pcshapebuild.js") : root.PCShapeBuild;
  const GAPS = [["none", 0], ["small", 3], ["medium", 6], ["large", 12]];   // the gap closed, picture px

  /* ================================ pure ================================ */
  /** chamfer (1, √2) distance to the nearest SEED pixel and that seed's label: seed[i] >= 0 = a seed with that label */
  function nearestOf(seed, W, H) {
    const N = W * H, d = new Float32Array(N).fill(1e9), l = new Int32Array(N).fill(-1), R2 = Math.SQRT2;
    for (let i = 0; i < N; i++) if (seed[i] >= 0) { d[i] = 0; l[i] = seed[i]; }
    const rel = (i, j, w) => { const v = d[j] + w; if (v < d[i]) { d[i] = v; l[i] = l[j]; } };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x > 0) rel(i, i - 1, 1);
      if (y > 0) { rel(i, i - W, 1); if (x > 0) rel(i, i - W - 1, R2); if (x < W - 1) rel(i, i - W + 1, R2); }
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (x < W - 1) rel(i, i + 1, 1);
      if (y < H - 1) { rel(i, i + W, 1); if (x < W - 1) rel(i, i + W + 1, R2); if (x > 0) rel(i, i + W - 1, R2); }
    }
    return { d, l };
  }
  /** walls (Uint8, > 127 = a wall) -> the regions: {lab, list [{id, key, area, x0..y1, speck, outside, px, py (pole)}], dW}.
   *  gapR = the walls grown by this many px first (closes gaps up to 2 x gapR wide) */
  function regionsFrom(walls, W, H, gapR, minArea) {
    const N = W * H, seed = new Int32Array(N);
    for (let i = 0; i < N; i++) seed[i] = walls[i] > 127 ? 0 : -1;
    const dW = nearestOf(seed, W, H).d, K = new Uint32Array(N), g = Math.max(0, +gapR || 0);
    for (let i = 0; i < N; i++) K[i] = dW[i] > g + 0.01 ? 1 : 0;
    const R = SB.regionsOf(K, W, H, minArea == null ? 4 : minArea);
    for (const r of R.list) { r.outside = r.x0 === 0 || r.y0 === 0 || r.x1 === W - 1 || r.y1 === H - 1; r.best = -1; r.px = r.x0; r.py = r.y0; }
    for (let i = 0; i < N; i++) { const id = R.lab[i]; if (id < 0) continue; const r = R.list[id]; if (dW[i] > r.best) { r.best = dW[i]; r.px = i % W; r.py = (i - (i % W)) / W; } }
    return { lab: R.lab, list: R.list, dW, W, H };
  }
  /** a region's id at a crop pixel - a seed on a wall (or a speck) takes the nearest real region within `reach` px */
  function regionAtPx(R, G, x, y, reach) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= R.W || y >= R.H) return -1;
    const i = y * R.W + x, id = R.lab[i];
    if (id >= 0 && !R.list[id].speck) return R.list[id].outside ? -1 : id;
    if (G && G.l[i] >= 0 && G.d[i] <= reach) return R.list[G.l[i]].outside ? -1 : G.l[i];
    return -1;
  }
  /** the labels real regions grow from (specks are filled by their neighbours) - nearestOf over it = who owns a wall pixel */
  function growSeed(R) { const s = new Int32Array(R.lab.length); for (let i = 0; i < s.length; i++) { const id = R.lab[i]; s[i] = id >= 0 && !R.list[id].speck ? id : -1; } return s; }
  /** fills [{x, y, c}] (crop px through toPx) -> Map region id -> the index of the fill that owns it (the later one wins) + per region how many fills sit in it */
  function owners(fills, R, G, toPx, reach) {
    const own = new Map(), count = new Map();
    (fills || []).forEach((f, k) => {
      const [x, y] = toPx(f.x, f.y), id = regionAtPx(R, G, x, y, reach);
      if (id < 0) return;
      own.set(id, k); count.set(id, (count.get(id) || 0) + 1);
    });
    return { own, count };
  }
  const hexRgb = (h) => { const n = parseInt(String(h || "#000000").replace("#", "").slice(0, 6), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** the fills' pixels (RGBA, crop size): every pixel of a filled region + the wall pixels it is nearest to within `grow` */
  function paintRGBA(R, G, own, fills, grow) {
    const N = R.W * R.H, out = new Uint8ClampedArray(N * 4), col = new Map();
    for (const [id, k] of own) col.set(id, hexRgb(fills[k].c));
    if (!col.size) return out;
    for (let i = 0; i < N; i++) {
      const id = G.l[i]; if (id < 0 || G.d[i] > grow) continue;
      const c = col.get(id); if (!c) continue;
      const o = i * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
    }
    return out;
  }
  /** one region's grown pixels as a mask (Expand) */
  function grownMask(R, G, id, grow) { const m = new Uint8Array(R.W * R.H); for (let i = 0; i < m.length; i++) if (G.l[i] === id && G.d[i] <= grow) m[i] = 255; return m; }
  /** a fill alone in its region moves its seed to the region's pole (crop px back to picture px through fromPx) */
  function anchors(fills, R, G, toPx, fromPx, reach) {
    const O = owners(fills, R, G, toPx, reach); let moved = 0;
    for (const [id, k] of O.own) {
      if (O.count.get(id) !== 1) continue;
      const r = R.list[id], [x, y] = fromPx(r.px + 0.5, r.py + 0.5), f = fills[k];
      if (Math.abs(f.x - x) > 0.01 || Math.abs(f.y - y) > 0.01) { f.x = Math.round(x * 100) / 100; f.y = Math.round(y * 100) / 100; moved++; }
    }
    return moved;
  }
  /** what the fills depend on: the picture size, the gap, the fills, and every member's shape and visibility */
  function keyOf(w, h, lp, members) { return JSON.stringify([w, h, lp && lp.gap, lp && lp.fills, members.map((L) => [L.id, L.shape, !!L._shown])]); }

  /* ================================ the editor ================================ */
  const cache = new WeakMap();   // the fills layer -> its worked-out regions and picture (never cloned with the layer)
  const eds = [];                // the editors (layers -> the editor that holds them)
  let pending = null;            // the document being rendered (D.render) - its layers

  function install(E) {
    const S = E.S, D = E.D, Q = root.PCPath, doc = E.doc || root.document, say = E.say;
    if (!E.tools || !Q || !Q.fromMask || !D || !E.ui || !E.ui.addCmd || !SB) return;
    eds.push(E);
    const newC = (w, h) => { const c = doc.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    const isShape = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.lpaint);
    const groupOf = (F, layers) => (F && F.parent != null ? layers.find((x) => x.id === F.parent) : null);
    /** the shapes whose outlines make the regions: every shape in the group, at any depth, that is shown */
    function members(F, layers) {
      const G = groupOf(F, layers); if (!G) return [];
      return D.descendants(layers, G.id).filter((L) => L !== F && isShape(L)).map((L) => { L._shown = D.shown(layers, L); return L; }).filter((L) => L._shown);
    }
    /** a shape's outline as polylines (picture px) */
    function polys(L) {
      const s = JSON.parse(JSON.stringify(L.shape)); let p;
      if (s.kind === "path") { Q.fitShape(s); p = s.path; } else p = Q.fromShape(s);
      return ((p && p.subs) || []).map((q) => ({ pts: Q.flatten(q, 0.25), closed: !!q.closed })).filter((q) => q.pts.length > 1);
    }
    /** work out the regions of a fills layer F (the document's layers, its size) */
    function compute(F, layers, w, h) {
      const ms = members(F, layers), lp = F.lpaint, gap = Math.max(0, +lp.gap || 0);
      const K = w * h <= 1.3e6 ? 2 : 1, M = 4 + gap, all = ms.map(polys);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const ps of all) for (const q of ps) for (const [x, y] of q.pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
      const C = { K, gapR: (gap / 2) * K, members: ms };
      if (x0 === Infinity) { Object.assign(C, { ox: 0, oy: 0, cw: 1, ch: 1, R: null }); return C; }
      // the work area: the outlines' box + a margin, kept near the picture
      x0 = Math.max(-w, Math.floor(x0 - M)); y0 = Math.max(-h, Math.floor(y0 - M)); x1 = Math.min(2 * w, Math.ceil(x1 + M)); y1 = Math.min(2 * h, Math.ceil(y1 + M));
      const cw = Math.max(2, Math.round((x1 - x0) * K)), ch = Math.max(2, Math.round((y1 - y0) * K));
      const c = newC(cw, ch), g = c.getContext("2d");
      g.setTransform(K, 0, 0, K, -x0 * K, -y0 * K); g.strokeStyle = "#000"; g.lineWidth = 1; g.lineJoin = "round"; g.lineCap = "round";
      for (const ps of all) for (const q of ps) { g.beginPath(); q.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (q.closed) g.closePath(); g.stroke(); }
      const d = g.getImageData(0, 0, cw, ch).data, walls = new Uint8Array(cw * ch);
      for (let i = 0; i < walls.length; i++) walls[i] = d[i * 4 + 3] > 40 ? 255 : 0;
      const R = regionsFrom(walls, cw, ch, C.gapR, 4 * K * K), Gn = nearestOf(growSeed(R), cw, ch);
      Object.assign(C, { ox: x0, oy: y0, cw, ch, R, Gn, grow: C.gapR + K + 1.5, reach: C.gapR + 2 * K + 2 });
      C.toPx = (x, y) => [(x - x0) * K, (y - y0) * K]; C.fromPx = (x, y) => [x / K + x0, y / K + y0];
      return C;
    }
    /** the fills' picture for F (worked out again only when what it depends on changed) */
    function ensure(F, layers, w, h, force) {
      const ms = members(F, layers), key = keyOf(w, h, F.lpaint, ms), old = cache.get(F);
      if (old && old.key === key && !force) return old;
      // the regions are found again only when the outlines / the gap / the size changed - a new fill only repaints
      const gkey = keyOf(w, h, { gap: F.lpaint.gap }, ms), C = old && old.gkey === gkey && !force ? Object.assign({}, old) : compute(F, layers, w, h), lp = F.lpaint;
      C.gkey = gkey;
      if (C.R) { anchors(lp.fills || [], C.R, C.Gn, C.toPx, C.fromPx, C.reach); }   // the seeds follow their regions
      C.key = keyOf(w, h, lp, ms);
      C.own = C.R ? owners(lp.fills || [], C.R, C.Gn, C.toPx, C.reach).own : new Map();
      C.pic = null;
      if (C.R && C.own.size) { C.pic = newC(C.cw, C.ch); const pg = C.pic.getContext("2d"), id = pg.createImageData(C.cw, C.ch); id.data.set(paintRGBA(C.R, C.Gn, C.own, lp.fills, C.grow)); pg.putImageData(id, 0, 0); }
      cache.set(F, C); C.hl = null;
      return C;
    }
    const where = (F) => (pending && pending.layers.includes(F) ? pending : S.layers.includes(F) ? { layers: S.layers, w: S.w, h: S.h } : null);
    const stateOf = (F, force) => { const at = where(F); return at && F.lpaint ? ensure(F, at.layers, at.w, at.h, force) : null; };
    E.livePaintDraw = (g, F) => {
      const C = stateOf(F) || cache.get(F); if (!C || !C.pic) return;
      g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(C.pic, C.ox, C.oy, C.cw / C.K, C.ch / C.K); g.restore();
    };
    // before the document is drawn: a fills layer whose shapes changed is drawn again (the fills follow the paths)
    if (!D.render._lp) {
      const r0 = D.render;
      D.render = function (dc, env) {
        try {
          if (dc && dc.layers) for (const F of dc.layers) {
            if (!F.lpaint) continue;
            const old = cache.get(F), key = keyOf(dc.w, dc.h, F.lpaint, members(F, dc.layers));
            if (!old || old.key !== key) { pending = { layers: dc.layers, w: dc.w, h: dc.h }; try { D.rasterize(F); } finally { pending = null; } }
          }
        } catch (e) { pending = null; }
        return r0.apply(this, arguments);
      };
      D.render._lp = true;
    }

    /* ---- the Live Paint group */
    const opt = Object.assign({ gap: 0 }, E.store.get("livepaint", {}));
    const keep = () => E.store.set("livepaint", opt);
    /** the fills layer of the Live Paint group the layer L is part of (L itself, its group or a shape in it) */
    function lpOf(L) {
      if (!L) return null;
      if (L.lpaint) return L;
      const kids = (id) => S.layers.filter((x) => x.parent === id);
      if (L.type === "group") { const F = kids(L.id).find((x) => x.lpaint); if (F) return F; }
      for (let p = L.parent, n = 0; p != null && n < 60; n++) { const F = kids(p).find((x) => x.lpaint); if (F) return F; const P = S.layers.find((x) => x.id === p); p = P ? P.parent : null; }
      return null;
    }
    let cur = null, prevTool = null, hov = -1;
    function make() {
      if (!S.w) return say("open a document first");
      const A = E.layer(), F0 = lpOf(A);
      if (F0) { cur = F0; return enter(); }
      const ids = new Set((S.picks || []).concat(A ? [A.id] : []));
      let G = null, Ls = S.layers.filter((L) => ids.has(L.id) && isShape(L) && !L.locked);
      if (!Ls.length && A && A.type === "group") { G = A; Ls = D.descendants(S.layers, A.id).filter((L) => isShape(L) && !L.locked); }
      if (!Ls.length) return say("Live Paint: pick the shapes or lines to paint between (Ctrl-click in Layers), or a group of them");
      let F = null;
      const n = S.layers.filter((x) => x.lpaint).length + 1;
      E.structOp("make live paint", () => {
        if (!G) { G = E.makeLayer("Live Paint " + n, S.w, S.h, "group"); S.layers = D.group(S.layers, Ls.map((L) => L.id), G); }
        else if (!/live paint/i.test(G.name)) G.name = G.name + " (live paint)";
        F = E.makeLayer("Live Paint fills", S.w, S.h, "shape");
        F.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [] }, fillOn: false, strokeOn: false });
        F.lpaint = { gap: opt.gap, fills: [] };
        const kidsAt = D.descendants(S.layers, G.id).map((x) => S.layers.indexOf(x)), at = kidsAt.length ? Math.min(...kidsAt) : S.layers.indexOf(G);
        F.parent = G.id; S.layers.splice(at, 0, F);
        // each region takes the fill of the top shape over it; the shapes keep only their outlines
        const C = ensure(F, S.layers, S.w, S.h, true);
        if (C.R) {
          const tops = Ls.slice().sort((a, b) => S.layers.indexOf(b) - S.layers.indexOf(a));
          const masks = tops.map((L) => {
            if (L.shape.fillOn === false || L.shape.kind === "line" || L.shape.line) return null;
            const c = newC(C.cw, C.ch), g = c.getContext("2d"); g.setTransform(C.K, 0, 0, C.K, -C.ox * C.K, -C.oy * C.K);
            D.drawShape(g, Object.assign({}, L.shape, { fill: "#000000", fillOn: true, fillGrad: null, meshFill: null, strokeOn: false, spot: null, tfill: null }));
            return g.getImageData(0, 0, C.cw, C.ch).data;
          });
          for (const r of C.R.list) {
            if (r.outside || r.speck) continue;
            const i = r.py * C.cw + r.px, k = masks.findIndex((m) => m && m[i * 4 + 3] > 127);
            if (k < 0) continue;
            const [x, y] = C.fromPx(r.px + 0.5, r.py + 0.5); F.lpaint.fills.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, c: tops[k].shape.fill || "#000000" });
          }
          for (const L of Ls) if (L.shape.fillOn !== false && L.shape.kind !== "line" && !L.shape.line) { L.shape = Object.assign({}, L.shape, { fillOn: false }); D.rasterize(L); }
        }
        cache.delete(F); D.rasterize(F);
        S.active = S.layers.indexOf(G);
      });
      cur = F; enter();
      const C = cache.get(F), nR = C && C.R ? C.R.list.filter((r) => !r.outside && !r.speck).length : 0;
      say(`Live Paint: ${Ls.length} shape(s), ${nR} region(s) - click a region to fill it with the foreground colour, Alt-click empties it; move or reshape the shapes and the fills follow`);
      return F;
    }
    function enter() {
      prevTool = S.tool !== "livepaint" ? S.tool : prevTool;
      const B = root.H3Busy;
      if (B && B.heavy && S.w * S.h > 1.5e6) B.heavy("Finding the regions", async () => stateOf(cur)).then(() => E.setTool("livepaint"));
      else { stateOf(cur); E.setTool("livepaint"); }
    }
    function done() { hov = -1; E.setTool(prevTool && prevTool !== "livepaint" ? prevTool : "move"); say("Live Paint: done"); }
    /** the region under a picture point in the fills layer F (-1 = none: a wall or the outside) */
    function regionAt(F, fx, fy) { const C = F && stateOf(F); if (!C || !C.R) return -1; const [x, y] = C.toPx(fx, fy); return regionAtPx(C.R, null, x, y, 0); }
    /** the Live Paint group under the point: the current one first, then any other (top first) */
    function hit(fx, fy) {
      const list = [cur].concat(S.layers.filter((x) => x.lpaint && x !== cur).reverse()).filter((F) => F && S.layers.includes(F));
      for (const F of list) { const r = regionAt(F, fx, fy); if (r >= 0) return { F, r }; }
      return null;
    }
    /** fill (colour) or empty (null) the region r of F - one undo step */
    function paint(F, r, colour, fx, fy) {
      const C = stateOf(F); if (!C || !C.R) return false;
      E.setLayer(F, colour ? "live paint fill" : "live paint: empty", (x) => {
        const O = owners(x.lpaint.fills, C.R, C.Gn, C.toPx, C.reach);
        const drop = new Set(); x.lpaint.fills.forEach((f, k) => { const [px, py] = C.toPx(f.x, f.y); if (regionAtPx(C.R, C.Gn, px, py, C.reach) === r) drop.add(k); });
        if (!colour && !drop.size && !O.own.has(r)) return false;
        const fills = x.lpaint.fills.filter((f, k) => !drop.has(k));
        if (colour) { const pr = C.R.list[r], [sx, sy] = fx != null ? [fx, fy] : C.fromPx(pr.px + 0.5, pr.py + 0.5); fills.push({ x: Math.round(sx * 100) / 100, y: Math.round(sy * 100) / 100, c: colour }); }
        x.lpaint = Object.assign({}, x.lpaint, { fills });
      });
      E.drawOverlay();
      return true;
    }
    function setGap(F, v) {
      opt.gap = Math.max(0, +v || 0); keep();
      if (F) E.setLayer(F, "live paint gaps", (x) => { x.lpaint = Object.assign({}, x.lpaint, { gap: opt.gap }); });
      E.renderOptions(); E.drawOverlay();
    }
    /** ⤓ Expand: each filled region an ordinary shape (where the fills layer was); the group stays, with its outlines */
    function expand(F) {
      F = F || cur; if (!F || !F.lpaint) return say("Live Paint: pick a Live Paint group first");
      const C = stateOf(F, true); let made = [];
      const G = groupOf(F, S.layers), base = G ? G.name.replace(/ \(live paint\)$/, "") : "Live Paint";
      E.structOp("expand live paint", () => {
        const at = S.layers.indexOf(F);
        made = C && C.R ? [...C.own].map(([r, k], j) => {
          const m = grownMask(C.R, C.Gn, r, C.grow + 1), X = E.makeLayer(`${base} fill ${j + 1}`, S.w, S.h, "shape");
          const path = Q.transform(Q.fromMask(m, C.cw, C.ch, 0.8, 4 * C.K * C.K), [1 / C.K, 0, 0, 1 / C.K, C.ox, C.oy]);
          X.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path, fill: F.lpaint.fills[k].c, fillOn: true, strokeOn: false });
          Q.syncShape(X.shape); X.parent = F.parent; D.rasterize(X); return X;
        }).filter((X) => X.shape.path && X.shape.path.subs && X.shape.path.subs.length) : [];
        S.layers.splice(at, 1, ...made);
        if (G && G.name.endsWith(" (live paint)")) G.name = base;
        S.active = made.length ? S.layers.indexOf(made[made.length - 1]) : Math.max(0, Math.min(S.active, S.layers.length - 1));
      });
      cache.delete(F); if (cur === F) cur = null;
      if (S.tool === "livepaint") done();
      say(`Live Paint expanded: ${made.length} filled shape(s) under the outlines`);
      return made;
    }
    /** ✖ Release: the fills dropped - an ordinary group of the shapes (their outlines) again */
    function release(F) {
      F = F || cur; if (!F || !F.lpaint) return say("Live Paint: pick a Live Paint group first");
      const G = groupOf(F, S.layers);
      E.structOp("release live paint", () => { S.layers.splice(S.layers.indexOf(F), 1); if (G && G.name.endsWith(" (live paint)")) G.name = G.name.replace(/ \(live paint\)$/, ""); S.active = G ? S.layers.indexOf(G) : 0; });
      cache.delete(F); if (cur === F) cur = null;
      if (S.tool === "livepaint") done();
      say("Live Paint released: an ordinary group again");
    }

    /* ---- the Live Paint Bucket */
    E.tools.livepaint = {
      id: "livepaint", name: "Live Paint Bucket", cursor: "crosshair",
      options() {
        const F = cur && S.layers.includes(cur) ? cur : null, C = F ? cache.get(F) : null, g = F ? +F.lpaint.gap || 0 : opt.gap;
        const n = C && C.R ? C.R.list.filter((r) => !r.outside && !r.speck).length : 0;
        return `<span style="color:var(--pc-dim)">Click a region to fill it with the foreground colour <span style="display:inline-block;width:12px;height:12px;vertical-align:-2px;border:1px solid var(--pc-dim);background:${S.fg || "#000"}"></span>; Alt-click empties it</span><span class="sep"></span>`
          + `<label title="Close gaps between lines up to this wide before the regions are found">Gaps <select id="lpGap">${GAPS.map(([t, v]) => `<option value="${v}"${v === g ? " selected" : ""}>${t}${v ? " (" + v + " px)" : ""}</option>`).join("")}</select></label>`
          + `<span id="lpN" style="color:var(--pc-dim)">${F ? n + " regions" : ""}</span><span class="sep"></span>`
          + `<button type="button" class="ghost" id="lpExp" title="Each filled region becomes an ordinary shape">⤓ Expand</button><button type="button" class="ghost" id="lpRel" title="Drop the fills - an ordinary group again">✖ Release</button><button type="button" class="ghost" id="lpDone">✔ Done</button>`;
      },
      bindOptions(o) {
        const q = (id) => o.querySelector("#" + id);
        if (q("lpGap")) q("lpGap").onchange = () => setGap(cur && S.layers.includes(cur) ? cur : null, q("lpGap").value);
        if (q("lpExp")) q("lpExp").onclick = () => expand(cur);
        if (q("lpRel")) q("lpRel").onclick = () => release(cur);
        if (q("lpDone")) q("lpDone").onclick = () => done();
      },
      hover(e, fx, fy) { const h = hit(fx, fy); const nv = h ? h.r : -1; if (h && h.F !== cur) { cur = h.F; } if (nv !== hov) { hov = nv; E.drawOverlay(); } },
      down(e, fx, fy) {
        const h = hit(fx, fy);
        if (!h) return say("Live Paint: that is not a region - click inside an area the outlines close off (Gaps closes small openings)");
        cur = h.F; paint(h.F, h.r, e && e.altKey ? null : S.fg || "#000000", fx, fy);
      },
      key(ev) { if (ev.key === "Escape" || ev.key === "Enter") { done(); return true; } return false; },
      leave() { hov = -1; },
    };
    E.ui.addCmd("layer.livepaint", "🪣 Live Paint", "Alt+Ctrl+X", make);
    E.ui.addCmd("layer.livepaintexpand", "⤓ Expand Live Paint", "", () => expand(lpOf(E.layer()) || cur));
    const Mn = E.ui.MENUS.find(([x]) => x === "Layer"); if (Mn) Mn[1].push("layer.livepaint", "layer.livepaintexpand");
    (E.overlayHooks = E.overlayHooks || []).push((g) => {
      if (S.tool !== "livepaint" || !cur || hov < 0) return;
      const C = cache.get(cur); if (!C || !C.R || !C.R.list[hov]) return;
      if (!C.hl || C.hl.id !== hov) {
        const r = C.R.list[hov], w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1, c = newC(w, h), cg = c.getContext("2d"), id = cg.createImageData(w, h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (C.R.lab[(y + r.y0) * C.cw + x + r.x0] === hov) { const o = (y * w + x) * 4; id.data[o] = 38; id.data[o + 1] = 128; id.data[o + 2] = 235; id.data[o + 3] = 110; }
        cg.putImageData(id, 0, 0); C.hl = { id: hov, c, x: C.ox + r.x0 / C.K, y: C.oy + r.y0 / C.K, w: w / C.K, h: h / C.K };
      }
      g.drawImage(C.hl.c, C.hl.x, C.hl.y, C.hl.w, C.hl.h);
    });
    E.livePaint = { make, expand, release, paint, setGap, regionAt, hit, lpOf, state: (F) => stateOf(F || cur), current: () => cur, GAPS };
  }
  /** pcdoc.rasterize: the fills layer's picture (the editor that holds the layer works it out) */
  function draw(g, L) { for (const E of eds) if (E.livePaintDraw && (E.S.layers.includes(L) || (pending && pending.layers.includes(L)))) return E.livePaintDraw(g, L); }

  const api = { GAPS, nearestOf, regionsFrom, regionAtPx, growSeed, owners, paintRGBA, grownMask, anchors, keyOf, draw, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCLivePaint = api;
})(typeof window !== "undefined" ? window : globalThis);
