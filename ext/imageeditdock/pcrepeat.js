/* pcrepeat.js — 🔁 PATTERN (REPEAT THE SHAPE): a shape repeated along a path, in a grid or round a circle (3.20.0),
 * window.PCRepeat (E.repeat). (Not the Pattern LIBRARY - that is pcpattern.js: tiles for fills / Pattern Overlay.)
 *
 * Tim (verbatim): "is it possible to add a pattern to path, the user clicks a shape then a path, right click add pattern to
 * path, create a pattern along the path, in pattern properties, we have path, rectangular, circular or to path, number (will
 * be the number of times the shape is replicated?"
 *
 *   Pick the shape (any layer - a shape, a picture, text), then the path (the Pen's Work Path or a saved path in the Paths
 *   panel, or another shape layer - a line / curve / outline drawn with the shape tools) and right-click ▸ 🔁 Pattern (Repeat the
 *   Shape)… (on the layer, on the picture; 🔁 Pattern Along This Path… on the path in the Paths panel; also Layer ▸ …). The Pattern properties:
 *     Type      Path        copies along the path, upright
 *               To path     copies along the path, each turned with it (as if it rides the path)
 *               Rectangular a grid - columns x rows, the gaps between
 *               Circular    round a centre - the radius, where it starts, how far round (360 = all the way), turned with it
 *     Number    how many copies (Rectangular: columns and rows)
 *     Start / End % along the path, Turn each copy by °, Size first -> last %, Hide the original / Hide the path layer
 *   OK makes a "🔁 Pattern of …" layer above the shape (one undo). It keeps its properties (L.repeat): pick it and
 *   🔁 Pattern (Repeat the Shape)… again changes it (it is drawn again from the shape and the path as they are now).
 * Which shape, which path: the active layer is the shape - unless it is the path itself (clicking a shape layer as the path
 * makes it active), then it is the layer picked before it. The path: the one picked in the Paths panel, else the Work Path,
 * else the newest other shape layer.
 * Pure (Node: scripts/test-32000.js): TYPES, clean, polyLen, along, gridPlaces, circlePlaces, places, scaleAt.
 */
(function (root) {
  "use strict";
  /* ================================ pure ================================ */
  const TYPES = [["path", "Path - copies along it, upright"], ["topath", "To path - turned with the path"], ["rect", "Rectangular - a grid"], ["circle", "Circular - round a centre"],
    ["scatter", "Scatter brush - strewn along"], ["brush", "Pattern brush - tiles along"]];   // 3.128.0 (pcpathbrush.js)
  const ALONG = ["path", "topath", "scatter", "brush"];      // the types that need a path
  const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  function clean(o) {
    o = o || {};
    return { type: TYPES.some(([t]) => t === o.type) ? o.type : "path", count: Math.round(num(o.count, 1, 1000, 12)),
      cols: Math.round(num(o.cols, 1, 200, 4)), rows: Math.round(num(o.rows, 1, 200, 3)), gapX: num(o.gapX, -2000, 4000, 10), gapY: num(o.gapY, -2000, 4000, 10),
      start: num(o.start, 0, 100, 0), end: num(o.end, 0, 100, 100), turn: num(o.turn, -360, 360, 0),
      cx: o.cx == null || o.cx === "" ? null : num(o.cx, -100000, 100000, 0), cy: o.cy == null || o.cy === "" ? null : num(o.cy, -100000, 100000, 0),
      radius: num(o.radius, 1, 100000, 150), angle0: num(o.angle0, -360, 360, 0), spread: num(o.spread, 1, 360, 360), turnCircle: o.turnCircle !== false,
      scale0: num(o.scale0, 1, 1000, 100), scale1: num(o.scale1, 1, 1000, 100), hideSrc: o.hideSrc !== false, hidePath: o.hidePath !== false,
      d3: o.d3 && typeof o.d3 === "object" ? JSON.parse(JSON.stringify(o.d3)) : null,   // 3.76.0: the path's 3D (pcpath3d.js)
      // 3.128.0: the Scatter brush (spacing % of a copy's width, size range %, scatter % of its height, rotation ± °, turned with
      // the path, seed) and the Pattern brush (fit, a Pattern Library tile or the shape); live = drawn again when the path / shape changes
      spacing: num(o.spacing, 5, 2000, 100), sizeLo: num(o.sizeLo, 1, 1000, 100), sizeHi: num(o.sizeHi, 1, 1000, 100), scatter: num(o.scatter, 0, 1000, 0),
      rotRand: num(o.rotRand, 0, 180, 0), turned: o.turned !== false, seed: Math.round(num(o.seed, 1, 99999, 1)), fit: o.fit === "space" ? "space" : "stretch",
      tile: typeof o.tile === "string" ? o.tile.slice(0, 80) : "", live: o.live != null ? !!o.live : (o.type === "scatter" || o.type === "brush") };
  }
  /** a polyline's length table: [[x, y], ...] -> {pts, len (cumulative), total} */
  function polyLen(pts) {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, len, total: len[len.length - 1] || 0 };
  }
  /** the point and direction (radians) at arc length s of a table */
  function pointOn(tab, s) {
    const P = tab.pts, L = tab.len;
    if (P.length < 2) return P.length ? { x: P[0][0], y: P[0][1], a: 0 } : { x: 0, y: 0, a: 0 };
    const q = Math.max(0, Math.min(tab.total, s));
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= q) lo = m; else hi = m; }
    const seg = L[hi] - L[lo] || 1, t = (q - L[lo]) / seg;
    return { x: P[lo][0] + (P[hi][0] - P[lo][0]) * t, y: P[lo][1] + (P[hi][1] - P[lo][1]) * t, a: Math.atan2(P[hi][1] - P[lo][1], P[hi][0] - P[lo][0]) };
  }
  /** 3.76.0: where the copies go along ONE path, as fractions 0..1 of it (along()'s rule: a closed path the whole way round
   *  = n even steps) */
  function fracsOf(o, closed) {
    const n = o.count, a = Math.min(o.start, o.end) / 100, b = Math.max(o.start, o.end) / 100, whole = !!closed && a <= 0 && b >= 1, out = [];
    for (let i = 0; i < n; i++) out.push(n === 1 ? a : whole ? a + (b - a) * i / n : a + (b - a) * i / (n - 1));
    return out;
  }
  const scaleAt = (o, i, n) => (n <= 1 ? o.scale0 : o.scale0 + (o.scale1 - o.scale0) * i / (n - 1)) / 100;
  /** copies along the path(s): polys = [{pts, closed}] (one after another, as one long path) -> [{x, y, rot, s}] */
  function along(polys, o) {
    const tabs = (polys || []).filter((p) => p && p.pts && p.pts.length >= 2).map((p) => Object.assign(polyLen(p.pts), { closed: !!p.closed }));
    const T = tabs.reduce((s, t) => s + t.total, 0), n = o.count;
    if (!(T > 0) || n < 1) return [];
    const a = (Math.min(o.start, o.end) / 100) * T, b = (Math.max(o.start, o.end) / 100) * T;
    // one closed path, the whole way round: n even steps (the last does not sit on the first); else from start to end
    const whole = tabs.length === 1 && tabs[0].closed && a <= 0 && b >= T;
    const out = [];
    for (let i = 0; i < n; i++) {
      let s = n === 1 ? a : whole ? a + (b - a) * i / n : a + (b - a) * i / (n - 1);
      let k = 0; while (k < tabs.length - 1 && s > tabs[k].total) { s -= tabs[k].total; k++; }
      const p = pointOn(tabs[k], s), turned = o.type === "topath";
      out.push({ x: p.x, y: p.y, rot: (turned ? p.a : 0) + o.turn * Math.PI / 180, s: scaleAt(o, i, n) });
    }
    return out;
  }
  /** 3.25.0: the point of the path(s) nearest (x, y) -> {s (arc length along them all, one after another), T (their whole
   *  length), pct (s / T in %), d (how far away)} | null - dragging an object along its path (pconpath.js) */
  function project(polys, x, y) {
    const tabs = (polys || []).filter((p) => p && p.pts && p.pts.length >= 2).map((p) => polyLen(p.pts));
    const T = tabs.reduce((s, t) => s + t.total, 0); if (!(T > 0)) return null;
    let best = null, base = 0;
    for (const t of tabs) {
      const P = t.pts;
      for (let i = 1; i < P.length; i++) {
        const ax = P[i - 1][0], ay = P[i - 1][1], dx = P[i][0] - ax, dy = P[i][1] - ay, L2 = dx * dx + dy * dy;
        const u = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
        const d = Math.hypot(x - (ax + dx * u), y - (ay + dy * u));
        if (!best || d < best.d) best = { d, s: base + t.len[i - 1] + Math.sqrt(L2) * u };
      }
      base += t.total;
    }
    return { s: best.s, T, pct: best.s / T * 100, d: best.d };
  }
  /** a grid: the first copy where the shape is (its middle cx, cy; its size w x h) */
  function gridPlaces(o, cx, cy, w, h) {
    const out = [], n = o.cols * o.rows;
    for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) {
      const i = r * o.cols + c;
      out.push({ x: cx + c * (w + o.gapX), y: cy + r * (h + o.gapY), rot: o.turn * Math.PI / 180, s: scaleAt(o, i, n) });
    }
    return out;
  }
  /** round a circle: angle 0 = the top, clockwise; spread 360 = all the way round (n even steps) */
  function circlePlaces(o, ox, oy) {
    const n = o.count, out = [], full = o.spread >= 360;
    for (let i = 0; i < n; i++) {
      const deg = o.angle0 + (n === 1 ? 0 : o.spread * i / (full ? n : n - 1)), a = deg * Math.PI / 180;
      out.push({ x: ox + o.radius * Math.sin(a), y: oy - o.radius * Math.cos(a), rot: (o.turnCircle ? a : 0) + o.turn * Math.PI / 180, s: scaleAt(o, i, n) });
    }
    return out;
  }
  /** every copy's place: o (clean), polys (the path, for path / topath), the shape's middle and size, the picture's size */
  function places(o, polys, src, W, H) {
    if (o.type === "rect") return gridPlaces(o, src.cx, src.cy, src.w, src.h);
    if (o.type === "circle") return circlePlaces(o, o.cx == null ? W / 2 : o.cx, o.cy == null ? H / 2 : o.cy);
    return along(polys, o);
  }
  const pure = { fracsOf, TYPES, ALONG, clean, polyLen, pointOn, along, project, gridPlaces, circlePlaces, places, scaleAt };

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, store = E.store, D = E.D, Q = () => root.PCPath;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const byId = (id) => S.layers.find((l) => l.id === id) || null;
    // the layer picked BEFORE the active one (clicking a shape layer as the path makes it active)
    let prevId = null, curId = null;
    if (E.setActive) { const base = E.setActive; E.setActive = function (i) { const a = S.layers[S.active]; const r = base.apply(this, arguments); const b = S.layers[S.active]; if (b && (!a || a.id !== b.id)) { prevId = a ? a.id : prevId; curId = b.id; } return r; }; }

    /** the paths there are: [{key, name, ref, path}] - the Work Path, saved paths, shape layers' outlines */
    function pathList(exceptId) {
      const out = [];
      if (S.work && S.work.subs && S.work.subs.length) out.push({ key: "work", name: "Work Path", ref: { k: "work" }, path: S.work });
      for (const e of S.paths || []) if (e && e.path) out.push({ key: "saved:" + e.id, name: "Path: " + e.name, ref: { k: "saved", id: e.id }, path: e.path });
      for (const L of S.layers.slice().reverse()) if (L.type === "shape" && L.shape && L.id !== exceptId && Q()) out.push({ key: "shape:" + L.id, name: "Shape: " + L.name, ref: { k: "shape", id: L.id }, path: Q().fromShape(L.shape) });
      return out;
    }
    function pathOf(ref) {
      if (!ref) return null;
      if (ref.k === "work") return S.work || null;
      if (ref.k === "saved") { const e = (S.paths || []).find((x) => x.id === ref.id); return e ? e.path : null; }
      if (ref.k === "shape") { const L = byId(ref.id); return L && L.shape && Q() ? Q().fromShape(L.shape) : null; }
      return null;
    }
    const keyOf = (ref) => (!ref ? "" : ref.k === "work" ? "work" : ref.k + ":" + ref.id);
    /** the path as polylines in picture px */
    function polysOf(path) {
      const P = Q(); if (!P || !path) return [];
      return (path.subs || []).map((s) => ({ pts: P.flatten(s, 0.3), closed: !!s.closed })).filter((p) => p.pts.length >= 2);
    }
    /** which shape, which path - as the user picked them */
    function guess() {
      const A = E.layer(), t = S.ptarget;
      let src = A, pathRef = null;
      if (A && A.repeat) return { pat: A, src: byId(A.repeat.src), pathRef: A.repeat.path };
      if (t && (t.k === "work" || t.k === "saved")) pathRef = { k: t.k, id: t.id };
      if (A && t && t.k === "shape" && t.id === A.id) { pathRef = { k: "shape", id: A.id }; src = byId(prevId) || null; }
      if (!pathRef) { const l = pathList(src && src.id)[0]; pathRef = l ? l.ref : null; }
      return { pat: null, src, pathRef };
    }
    /** the shape's pixels, cropped: {c, cx, cy, w, h} */
    function stamp(L) {
      const b = L && L.canvas ? E.alphaBox(L.canvas) : null; if (!b || b.w < 1 || b.h < 1) return null;
      const c = E.newCanvas(b.w, b.h); c.getContext("2d").drawImage(L.canvas, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
      return { c, cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h };
    }
    /** the pattern drawn into a canvas the picture's size -> {canvas, n} | {error} */
    function render(src, pathRef, o) {
      o = clean(o);
      const st = stamp(src); if (!st) return { error: "the shape layer is empty" };
      let polys = [];
      if (ALONG.includes(o.type)) { polys = polysOf(pathOf(pathRef)); if (!polys.length) return { error: "pick a path first - the Pen's path, a saved path, or a shape layer drawn as a line / curve" }; }
      const P3 = root.PCPath3D, TX = root.PCText;
      if ((o.type === "path" || o.type === "topath") && o.d3 && P3 && TX && P3.clean(o.d3).on) {
        // 3.76.0: the PATH IN 3D (Tim: "3d path will be able to take shapes, layers, images"): its first sub-path's own nodes
        // turned / tilted / wrapped / seen in perspective like a text's; each copy at its place, sized by its distance, the
        // far ones first, faded / its back as the 3D settings say; To path - turned with it, Path - upright
        const vt = P3.vtOfPath(pathOf(pathRef), o.d3), poly = vt ? TX.polyOf(vt) : null;
        if (poly && poly.length >= 2) {
          const fr = fracsOf(o, vt.path.closed), r3 = P3.places(vt, poly, fr.map(() => st.w), { fracs: fr, closed: vt.path.closed, size: st.h, offset: 0, align: "left" });
          const c = E.newCanvas(S.w, S.h), g = c.getContext("2d"); g.imageSmoothingQuality = "high";
          const list = r3.places.map((p, i) => Object.assign(p, { s: scaleAt(o, i, fr.length) })).sort((a, b) => a.z - b.z);
          for (const p of list) {
            if (!p.on || p.alpha <= 0.01) continue;
            g.save(); g.globalAlpha = p.alpha; g.translate(p.x, p.y);
            if (o.type === "topath") g.transform(p.m[0], p.m[1], p.m[2], p.m[3], 0, 0); else g.scale(p.k, p.k);
            g.rotate(o.turn * Math.PI / 180); g.scale(p.s, p.s); g.drawImage(st.c, -st.w / 2, -st.h / 2); g.restore();
          }
          return { canvas: c, n: list.length, places: list.map((p) => ({ x: p.x, y: p.y, rot: p.a, s: p.s * p.k })), d3: true };
        }
      }
      const PB = root.PCPathBrush;
      if (o.type === "brush" && PB) {                     // 3.128.0: the Pattern brush - the tile bent along the path
        const T0 = o.tile && E.patterns ? E.patterns.scaled(o.tile, 100) : st.c;
        if (!T0) { if (E.patterns) E.patterns.tile(o.tile); return { error: `the tile "${o.tile}" is still loading - try again in a moment` }; }
        const sl = PB.tileSlices(polys, T0.width, T0.height, o), c = E.newCanvas(S.w, S.h), g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        for (const q of sl) { g.save(); g.translate(q.x, q.y); g.rotate(q.a + o.turn * Math.PI / 180); g.drawImage(T0, q.sx, 0, q.sw, T0.height, -q.dw / 2, -q.dh / 2, q.dw, q.dh); g.restore(); }
        return { canvas: c, n: sl.length, slices: sl.length };
      }
      const pl = o.type === "scatter" && PB ? PB.scatterPlaces(polys, o, st.w, st.h) : places(o, polys, st, S.w, S.h), c = E.newCanvas(S.w, S.h), g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      for (const p of pl) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(p.s, p.s); g.drawImage(st.c, -st.w / 2, -st.h / 2); g.restore(); }
      return { canvas: c, n: pl.length, places: pl };
    }
    /** make the pattern layer (or change the picked one) - one undo */
    function make(src, pathRef, o, pat) {
      o = clean(o);
      const r = render(src, pathRef, o); if (r.error) { say("🔁 " + r.error); return null; }
      let L = pat;
      // 3.76.0: a pattern CHANGED is a whole-document step (its pixels and its settings come back on undo - a structure
      // step kept neither); the view kept
      const view = { zoom: S.zoom, panX: S.panX, panY: S.panY, userView: S.userView };
      (pat && E.docOp ? E.docOp : E.structOp)(pat ? "🔁 pattern changed" : "🔁 pattern", () => {
        if (!L) {
          L = E.makeLayer(("🔁 Pattern of " + src.name).slice(0, 60), S.w, S.h);
          S.layers = D.insert(S.layers, L, src.id, false);
        }
        const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.drawImage(r.canvas, 0, 0); L.ver = (L.ver || 0) + 1;
        L.repeat = { src: src.id, path: pathRef ? Object.assign({}, pathRef) : null, o };
        if (o.hideSrc) src.visible = false;
        if (o.hidePath && pathRef && pathRef.k === "shape" && ALONG.includes(o.type)) { const P = byId(pathRef.id); if (P && P !== src) P.visible = false; }
        S.active = S.layers.indexOf(L);
      });
      if (pat && E.docOp) { Object.assign(S, view); if (E.applyView) E.applyView(); }
      E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      say(r.slices ? `🔁 Pattern brush: ${o.tile ? "▦ " + o.tile : src.name} along the path` : `🔁 ${r.n} copies of ${src.name}`);
      return L;
    }

    // ---- the dialog (a live preview over the picture while it is open)
    let preview = null, pvDlg = null, pvDoc = null;
    // 3.241.0: only while ITS dialog is open, on the document it was opened on (it stayed over new documents before)
    E.overlayHooks.push((g) => { if (preview && (!pvDlg || !pvDlg.isConnected || pvDoc !== S.undo)) preview = null; if (preview) { g.save(); g.globalAlpha = 0.85; g.drawImage(preview, 0, 0); g.restore(); } });
    function dialog() {
      if (!S.w) return say("open a picture first");
      const gs = guess(), src0 = gs.src, pat = gs.pat;
      if (!src0) return say("🔁 pick the shape to repeat first (its layer), then the path");
      const o = clean(pat ? pat.repeat.o : JSON.parse(store.get("repeat.o", "{}") || "{}"));
      const srcs = S.layers.filter((l) => l.canvas && l.type !== "group" && !l.repeat);
      const paths = pathList(src0.id), pk = keyOf(gs.pathRef);
      const n = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" value="${v == null ? "" : Math.round(v * 100) / 100}" style="width:${w || 60}px"${tip ? ` title="${tip}"` : ""}>`;
      const html = `<div class="kxrow" style="gap:4px 12px;flex-wrap:wrap"><label>Repeat <select id="paSrc">${srcs.map((l) => `<option value="${l.id}"${l.id === src0.id ? " selected" : ""}>${esc(l.name)}</option>`).join("")}</select></label>
          <label>Type <select id="paType">${TYPES.map(([v, l]) => `<option value="${v}"${v === o.type ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
        <div class="kxrow paPath" style="gap:4px 12px;flex-wrap:wrap"><label>Path <select id="paPath">${paths.length ? paths.map((p) => `<option value="${esc(p.key)}"${p.key === pk ? " selected" : ""}>${esc(p.name)}</option>`).join("") : `<option value="">no path yet - draw one with the Pen (P) or a shape tool</option>`}</select></label>
          <label title="Where along the path the copies start and end">From ${n("paStart", o.start, 0, 100, 52)} % to ${n("paEnd", o.end, 0, 100, 52)} %</label></div>
        <div class="kxrow" style="gap:4px 12px;flex-wrap:wrap">
          <label class="paNum" title="How many copies">Number ${n("paCount", o.count, 1, 1000, 64)}</label>
          <span class="paRect"><label>Columns ${n("paCols", o.cols, 1, 200, 52)}</label> <label>Rows ${n("paRows", o.rows, 1, 200, 52)}</label>
            <label title="The space between the copies (px; less than 0 = they overlap)">Gaps ${n("paGx", o.gapX, -2000, 4000, 56)} × ${n("paGy", o.gapY, -2000, 4000, 56)} px</label></span></div>
        <div class="kxrow paCirc" style="gap:4px 12px;flex-wrap:wrap">
          <label title="The circle's middle (px - empty = the middle of the picture)">Centre ${n("paCx", o.cx, -100000, 100000, 64)} , ${n("paCy", o.cy, -100000, 100000, 64)}</label>
          <label>Radius ${n("paRad", o.radius, 1, 100000, 64)} px</label>
          <label title="Where the first copy sits (° - 0 = the top, clockwise)">Start at ${n("paA0", o.angle0, -360, 360, 52)}°</label>
          <label title="How far round (360 = the whole way)">Round ${n("paSpread", o.spread, 1, 360, 52)}°</label>
          <label><input type="checkbox" id="paTurnC"${o.turnCircle ? " checked" : ""}> Turn them with the circle</label></div>
        <div class="kxrow" style="gap:4px 12px;flex-wrap:wrap">
          <label title="Every copy turned this much more">Turn each ${n("paTurn", o.turn, -360, 360, 52)}°</label>
          <label class="paSize" title="The first copy's size and the last one's - the ones between grow or shrink evenly">Size ${n("paS0", o.scale0, 1, 1000, 56)} %<span class="paS1"> → ${n("paS1", o.scale1, 1, 1000, 56)} %</span></label></div>
        <div class="kxrow paScat" style="gap:4px 12px;flex-wrap:wrap">
          <label title="From one copy to the next, in % of a copy's width (100 = touching)">Spacing ${n("paSp", o.spacing, 5, 2000, 56)} %</label>
          <label title="Each copy's size, at random between these two">Size ${n("paSzA", o.sizeLo, 1, 1000, 52)} – ${n("paSzB", o.sizeHi, 1, 1000, 52)} %</label>
          <label title="How far off the path, at random (% of a copy's height)">Scatter ± ${n("paScatter", o.scatter, 0, 1000, 52)} %</label>
          <label title="Each copy turned at random up to this much either way">Rotation ± ${n("paRot", o.rotRand, 0, 180, 48)}°</label>
          <label><input type="checkbox" id="paTurned"${o.turned ? " checked" : ""}> Turned with the path</label>
          <label title="The same seed strews them the same way - another number, another strewing">Seed ${n("paSeed", o.seed, 1, 99999, 64)}</label></div>
        <div class="kxrow paBrush" style="gap:4px 12px;flex-wrap:wrap">
          <label title="The tile bent along the path: the picked shape, or a tile from the Pattern Library (Edit ▸ ▦ Make Pattern)">Tile <select id="paTile"><option value="">the shape (Repeat)</option>${(E.patterns && E.patterns.names ? E.patterns.names() : []).map((nm) => `<option value="${esc(nm)}"${nm === o.tile ? " selected" : ""}>▦ ${esc(nm)}</option>`).join("")}</select></label>
          <label title="Stretch to fit: a whole number of tiles, stretched a little to fill the path; Add space: tiles at their size, the rest as gaps">Fit <select id="paFit"><option value="stretch"${o.fit !== "space" ? " selected" : ""}>Stretch to fit</option><option value="space"${o.fit === "space" ? " selected" : ""}>Add space</option></select></label></div>
        <div class="kxrow paLive" style="gap:4px 12px;flex-wrap:wrap"><label title="Drawn again by itself when the path or the shape changes"><input type="checkbox" id="paLive"${o.live ? " checked" : ""}> Live - follows the path and the shape</label></div>
        <div class="kxrow" style="gap:4px 12px;flex-wrap:wrap"><label><input type="checkbox" id="paHideSrc"${o.hideSrc ? " checked" : ""}> Hide the original</label>
          <label class="paPath"><input type="checkbox" id="paHidePath"${o.hidePath ? " checked" : ""}> Hide the path's layer</label></div>
        <div id="paMsg" style="color:var(--pc-dim);min-height:1em">${pat ? "Changing " + esc(pat.name) + " - drawn again from the shape and the path as they are now." : ""}</div>`;
      const read = (d) => { const v = (id) => d.querySelector("#" + id);
        return clean({ type: v("paType").value, count: v("paCount").value, cols: v("paCols").value, rows: v("paRows").value, gapX: v("paGx").value, gapY: v("paGy").value,
          start: v("paStart").value, end: v("paEnd").value, turn: v("paTurn").value, cx: v("paCx").value, cy: v("paCy").value, radius: v("paRad").value,
          angle0: v("paA0").value, spread: v("paSpread").value, turnCircle: v("paTurnC").checked, scale0: v("paS0").value, scale1: v("paS1").value,
          hideSrc: v("paHideSrc").checked, hidePath: v("paHidePath").checked, d3: pat && pat.repeat && pat.repeat.o ? pat.repeat.o.d3 : null,   // 3.76.0: the 3D kept
          spacing: v("paSp").value, sizeLo: v("paSzA").value, sizeHi: v("paSzB").value, scatter: v("paScatter").value, rotRand: v("paRot").value,   // 3.128.0
          turned: v("paTurned").checked, seed: v("paSeed").value, tile: v("paTile").value, fit: v("paFit").value, live: v("paLive").checked }); };
      const refOf = (d) => { const k = d.querySelector("#paPath").value, p = paths.find((x) => x.key === k); return p ? p.ref : null; };
      const srcOf = (d) => byId(+d.querySelector("#paSrc").value) || byId(d.querySelector("#paSrc").value) || src0;
      E.ui.dialog("🔁 Pattern", html, (d) => {
        preview = null; E.drawOverlay();
        const o2 = read(d); store.set("repeat.o", JSON.stringify(o2));
        return make(srcOf(d), refOf(d), o2, pat) ? true : false;
      }, { okLabel: pat ? "🔁 Change it" : "🔁 Make the pattern", width: "780px", cancel: () => { preview = null; E.drawOverlay(); }, init: (d) => { pvDlg = d; pvDoc = S.undo;
        const show = () => { const t = d.querySelector("#paType").value;
          d.querySelectorAll(".paPath").forEach((e) => { e.style.display = ALONG.includes(t) ? "" : "none"; });
          d.querySelector(".paRect").style.display = t === "rect" ? "" : "none"; d.querySelector(".paNum").style.display = t === "rect" || t === "scatter" || t === "brush" ? "none" : "";
          d.querySelector(".paScat").style.display = t === "scatter" ? "" : "none"; d.querySelector(".paBrush").style.display = t === "brush" ? "" : "none";   // 3.128.0
          d.querySelector(".paSize").style.display = t === "scatter" ? "none" : ""; d.querySelector(".paS1").style.display = t === "brush" ? "none" : "";
          d.querySelector(".paCirc").style.display = t === "circle" ? "" : "none"; };
        let raf = 0;
        const live = () => { show(); if (raf) return; raf = (root.requestAnimationFrame || ((f) => setTimeout(f, 16)))(() => { raf = 0;
          const r = render(srcOf(d), refOf(d), read(d)), m = d.querySelector("#paMsg");
          preview = r.error ? null : r.canvas; m.style.color = r.error ? "#e88" : "var(--pc-dim)"; m.textContent = r.error ? "⚠ " + r.error : r.slices ? "the tile bent along the path" : `${r.n} copies`; E.drawOverlay(); }); };
        d.querySelectorAll("input, select").forEach((e) => { e.addEventListener("input", live); e.addEventListener("change", live); });
        d.querySelector("#paType").addEventListener("change", () => { const t = d.querySelector("#paType").value; d.querySelector("#paLive").checked = t === "scatter" || t === "brush"; });   // 3.128.0: live on for the brushes
        live();
      } });
    }
    E.ui.addCmd("layer.repeatpat", "🔁 Pattern (Repeat the Shape)…", "", dialog, { enabled: () => !!(S.w && E.layer()) }, ["Layer", null, true]);
    E.ui.addCmd("path.repeatpat", "🔁 Pattern Along This Path…", "", dialog, { enabled: () => !!(S.w && E.layer()) });
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["layer.repeatpat"]);
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat(["layer.repeatpat"]);
    E.ui.pathCtxItems = (E.ui.pathCtxItems || []).concat(["path.repeatpat"]);
    E.repeat = { dialog, make, render, pathList, guess, polysOf, pathOf, previewing: () => !!(preview && pvDlg && pvDlg.isConnected && pvDoc === S.undo) };
  }

  const PCRepeat = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = PCRepeat;
  else root.PCRepeat = PCRepeat;
})(typeof window !== "undefined" ? window : globalThis);
