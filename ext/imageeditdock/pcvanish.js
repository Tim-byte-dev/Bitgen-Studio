/* pcvanish.js — VANISHING POINT (3.68.0), window.PCVanish.
 *
 * Tim: "continue with the next" - IMAGE-EDITOR-GAP Round 3 item 13: Vanishing Point (paste and clone in perspective
 * planes). Filter ▸ Vanishing Point… (Alt+Ctrl+V) turns the picture into the Vanishing Point workspace (its own tool and
 * options bar, the picture's own zoom / pan):
 *   ⊞ Create Plane   click the four corners of something flat in the picture (a wall, a floor, a box's side) - a blue grid
 *                    = a good plane, red = those corners make no plane (a corner folded in, crossing sides)
 *   ✥ Edit Plane     drag a corner (the grid follows), drag inside a plane to move it, Delete removes the picked one;
 *                    Grid (px) = the grid's spacing
 *   🖼 Place         + Place puts a layer's picture (its visible part) on the picked plane in perspective; drag it ON the
 *                    plane (it shrinks as it goes away), Size % / Turn °; clipped to the plane; Delete takes it off
 *   ⎘ Stamp          the Clone Stamp in perspective: Alt+click a source on a plane, then paint - the copy keeps the plane's
 *                    perspective (smaller far away) and may come from another plane; Size / Hardness / Opacity, Sample
 *                    All layers / Current layer
 *   ✔ Apply puts everything placed and stamped on a NEW layer "Vanishing Point" (one undo step); ✕ Cancel (Esc in Edit)
 *   leaves without it. The planes stay with the document (Save Project keeps them) for the next time. Ctrl+Z inside the
 *   workspace takes back the last stroke / placing.
 * A plane: the four corners q (picture px, in order round it). Plane coordinates (u, v) in "plane px": a W x H rectangle,
 * W / H = the mean lengths of its opposite sides, taken onto q by a homography (pcmesh.js) - so a placed picture keeps
 * about its proportions and a brush keeps its size ON the plane.
 * Pure (Node: scripts/test-ie36800.js): quadOk, planeOf, toPlane, toPic, gridLines, itemCorners, itemMesh, dabBox,
 * stampDab, falloff, bilinear, nearCorner, inQuad.
 */
(function (root) {
  "use strict";
  const M = () => root.PCMesh || (typeof require === "function" ? (() => { try { return require("./pcmesh.js"); } catch (e) { return null; } })() : null);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  /** four corners making a plane: convex, the same turn at every corner, not too thin */
  function quadOk(q) {
    if (!Array.isArray(q) || q.length !== 4 || q.some((p) => !Array.isArray(p) || !isFinite(p[0]) || !isFinite(p[1]))) return false;
    const s = [0, 1, 2, 3].map((i) => cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4]));
    if (!(s.every((v) => v > 0) || s.every((v) => v < 0))) return false;
    const area = Math.abs(cross(q[0], q[1], q[2]) + cross(q[0], q[2], q[3])) / 2;
    return area >= 64;
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** the plane's coordinates: {q, W, H, H (to the picture), Hi (from it)} | null */
  function planeOf(q) {
    if (!quadOk(q)) return null;
    const W = Math.max(1, (dist(q[0], q[1]) + dist(q[3], q[2])) / 2), Hh = Math.max(1, (dist(q[0], q[3]) + dist(q[1], q[2])) / 2);
    const m = M(), Hm = m.homography([[0, 0], [W, 0], [W, Hh], [0, Hh]], q); if (!Hm) return null;
    const Hi = m.invertH(Hm); if (!Hi) return null;
    return { q: q.map((p) => [p[0], p[1]]), W, H: Hh, Hm, Hi };
  }
  const toPic = (pl, u, v) => M().applyH(pl.Hm, u, v);
  const toPlane = (pl, x, y) => M().applyH(pl.Hi, x, y);
  /** the grid's lines (picture px segments) every `step` plane px, the edges included */
  function gridLines(pl, step) {
    const st = Math.max(4, +step || 50), out = [], nu = Math.min(200, Math.floor(pl.W / st)), nv = Math.min(200, Math.floor(pl.H / st));
    const us = [0], vs = [0]; for (let i = 1; i <= nu; i++) if (i * st < pl.W - 0.5) us.push(i * st); us.push(pl.W);
    for (let j = 1; j <= nv; j++) if (j * st < pl.H - 0.5) vs.push(j * st); vs.push(pl.H);
    for (const u of us) out.push([toPic(pl, u, 0), toPic(pl, u, pl.H)]);
    for (const v of vs) out.push([toPic(pl, 0, v), toPic(pl, pl.W, v)]);
    return out;
  }
  /** a placed picture {w, h, u, v (its centre, plane px), k (size: plane px per picture px), rot °}: its point at (s, t) in
   *  0..1 of the picture -> plane px */
  function itemPlanePt(it, s, t) {
    const a = (+it.rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), dx = (s - 0.5) * it.w * it.k, dy = (t - 0.5) * it.h * it.k;
    return [it.u + dx * c - dy * sn, it.v + dx * sn + dy * c];
  }
  const itemCorners = (pl, it) => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => { const p = itemPlanePt(it, s, t); return toPic(pl, p[0], p[1]); });
  function itemMesh(pl, it, n) { return M().gridMesh(n || 24, (s, t) => { const p = itemPlanePt(it, s, t); return toPic(pl, p[0], p[1]); }); }
  /** is the picture point inside quad q? */
  function inQuad(q, x, y) { const s = [0, 1, 2, 3].map((i) => cross(q[i], q[(i + 1) % 4], [x, y])); return s.every((v) => v >= 0) || s.every((v) => v <= 0); }
  /** the corner of any plane within r px of (x, y): {i (plane), k (corner)} | null */
  function nearCorner(planes, x, y, r) {
    let best = null, bd = r;
    (planes || []).forEach((p, i) => p.q.forEach((c, k) => { const d = Math.hypot(c[0] - x, c[1] - y); if (d <= bd) { bd = d; best = { i, k }; } }));
    return best;
  }
  /** brush falloff: 1 inside the hard core, smooth to 0 at the rim (d = distance / radius) */
  function falloff(d, hard) { const h = Math.max(0, Math.min(0.999, +hard || 0)); if (d >= 1) return 0; if (d <= h) return 1; const x = (d - h) / (1 - h); return 1 - x * x * (3 - 2 * x); }
  /** RGBA sample (bilinear) of src (w x h) at x, y (pixel centres at +0.5) -> [r, g, b, a] | null outside */
  function bilinear(src, w, h, x, y) {
    const fx = x - 0.5, fy = y - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy);
    if (x0 < -1 || y0 < -1 || x0 >= w || y0 >= h) return null;
    const ax = fx - x0, ay = fy - y0, out = [0, 0, 0, 0];
    const px = (xx, yy, wt) => { if (wt <= 0) return; xx = Math.max(0, Math.min(w - 1, xx)); yy = Math.max(0, Math.min(h - 1, yy)); const i = (yy * w + xx) * 4, a = src[i + 3] * wt; out[0] += src[i] * a; out[1] += src[i + 1] * a; out[2] += src[i + 2] * a; out[3] += a; };
    px(x0, y0, (1 - ax) * (1 - ay)); px(x0 + 1, y0, ax * (1 - ay)); px(x0, y0 + 1, (1 - ax) * ay); px(x0 + 1, y0 + 1, ax * ay);
    return out[3] > 0 ? [out[0] / out[3], out[1] / out[3], out[2] / out[3], out[3]] : [0, 0, 0, 0];
  }
  /** the picture box a dab of radius R (plane px) at plane point c covers (clipped to w x h) */
  function dabBox(pl, c, R, w, h) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, p = toPic(pl, c[0] + R * 1.42 * Math.cos(a), c[1] + R * 1.42 * Math.sin(a)); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    return { x0: Math.max(0, Math.floor(x0)), y0: Math.max(0, Math.floor(y0)), x1: Math.min(w, Math.ceil(x1)), y1: Math.min(h, Math.ceil(y1)) };
  }
  /** ONE STAMP DAB in perspective into dst (RGBA w x h): around plane point c of plane plD (radius R plane px), each pixel
   *  copies the source picture at the same plane offset from the source anchor: plane plS, point aS + (P - aD). The copy
   *  is laid over dst with the brush's falloff x opacity (only the dab's own plane: pixels off plD are left). */
  function stampDab(dst, src, w, h, o) {
    const { plD, plS, c, aD, aS, R } = o, op = Math.max(0, Math.min(1, o.opacity == null ? 1 : +o.opacity)), hard = o.hardness == null ? 0.5 : +o.hardness;
    const b = dabBox(plD, c, R, w, h); let n = 0;
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
      const P = toPlane(plD, x + 0.5, y + 0.5);
      if (!(P[0] >= 0 && P[1] >= 0 && P[0] <= plD.W && P[1] <= plD.H)) continue;
      const wt = falloff(Math.hypot(P[0] - c[0], P[1] - c[1]) / R, hard) * op; if (wt <= 0) continue;
      const sp = toPic(plS, aS[0] + P[0] - aD[0], aS[1] + P[1] - aD[1]), s = bilinear(src, w, h, sp[0], sp[1]); if (!s) continue;
      const i = (y * w + x) * 4, sa = (s[3] / 255) * wt, da = dst[i + 3] / 255, oa = sa + da * (1 - sa); if (oa <= 0) continue;
      for (let k = 0; k < 3; k++) dst[i + k] = Math.round((s[k] * sa + dst[i + k] * da * (1 - sa)) / oa);
      dst[i + 3] = Math.round(oa * 255); n++;
    }
    return n;
  }
  const pure = { quadOk, planeOf, toPic, toPlane, gridLines, itemPlanePt, itemCorners, itemMesh, inQuad, nearCorner, falloff, bilinear, dabBox, stampDab };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the workspace ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = root.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const newCanvas = (w, h) => { const c = doc.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    let V = null;        // the session: {mode, pending, sel, items, active, stamp (canvas), hist, src, srcPt, anchor, prevTool, opts, dirty, view}
    const planes = () => (S.vp && Array.isArray(S.vp.planes) ? S.vp.planes : []);
    const plOf = (p) => (p ? planeOf(p.q) : null);
    let nid = 1;
    function enter() {
      if (!S.w) return say("open a picture first");
      if (V) return;
      if (!S.vp || !Array.isArray(S.vp.planes)) S.vp = { planes: [] };
      for (const p of S.vp.planes) nid = Math.max(nid, (p.id | 0) + 1);
      V = { mode: planes().length ? "edit" : "create", pending: [], sel: planes().length ? planes()[0].id : null, items: [], active: -1, stamp: newCanvas(S.w, S.h),
        hist: [], src: null, srcPt: null, anchor: null, prevTool: S.tool, view: null, drag: null, dirty: true,
        opts: { grid: 50, size: 40, hard: 50, opacity: 100, sample: "all", layer: null } };
      if (E.setTool) E.setTool("vanishpt");
      say(planes().length ? "Vanishing Point - ✥ drag a plane's corners, 🖼 Place a picture or ⎘ Stamp on it; ✔ Apply" : "Vanishing Point - ⊞ click the four corners of something flat in the picture");
      E.drawOverlay();
    }
    function leave(apply) {
      if (!V) return;
      const v = V; V = null;
      if (apply) {
        const R = render(v);
        if (v.items.length || v.touched) {
          const A = E.layer(); let N = null;
          E.structOp("Vanishing Point", () => {
            N = E.makeLayer("Vanishing Point", S.w, S.h); N.canvas.getContext("2d").drawImage(R, 0, 0);
            S.layers = D.insert(S.layers, N, A ? A.id : null, false); S.active = S.layers.indexOf(N);
          });
          if (E.renderLayersPanel) E.renderLayersPanel();
          say(`Vanishing Point: a new layer with ${v.items.length ? v.items.length + " placed picture" + (v.items.length > 1 ? "s" : "") : ""}${v.items.length && v.touched ? " and " : ""}${v.touched ? "the stamping" : ""}`);
        } else say("Vanishing Point: the planes are kept with the document");
      } else say("Vanishing Point closed - nothing put in (the planes are kept)");
      if (E.setTool) E.setTool(v.prevTool && v.prevTool !== "vanishpt" ? v.prevTool : "move");
      E.drawOverlay(); if (E.renderSoon) E.renderSoon();
    }
    /** the session's result: the stamping, then the placed pictures (each clipped to its plane) */
    function render(v) {
      v = v || V; if (!v) return null;
      if (!v.dirty && v.view) return v.view;
      const R = v.view && v.view.width === S.w && v.view.height === S.h ? v.view : newCanvas(S.w, S.h), g = R.getContext("2d");
      g.clearRect(0, 0, S.w, S.h); g.drawImage(v.stamp, 0, 0);
      for (const it of v.items) {
        const p = planes().find((x) => x.id === it.pl), pl = plOf(p); if (!pl) continue;
        g.save(); g.beginPath(); pl.q.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.clip();
        M().drawMesh(g, it.canvas, itemMesh(pl, it, 24)); g.restore();
      }
      v.view = R; v.dirty = false; return R;
    }
    const changed = () => { if (V) { V.dirty = true; E.drawOverlay(); } };
    const selPlane = () => planes().find((p) => p.id === (V && V.sel)) || null;
    function planeAt(x, y) { const ps = planes(); for (let i = ps.length - 1; i >= 0; i--) if (inQuad(ps[i].q, x, y)) return ps[i]; return null; }

    /* ---- the overlay: the result, the planes' grids, the corners, what is being made */
    E.overlayHooks.push((g, px, cursor) => {
      if (!V) return;
      g.drawImage(render(), 0, 0);
      for (const p of planes()) {
        const pl = plOf(p), on = p.id === V.sel, col = pl ? (on ? "rgba(38,128,235,1)" : "rgba(38,128,235,.6)") : "rgba(230,40,40,.95)";
        g.strokeStyle = col; g.lineWidth = (on ? 1.2 : 0.8) * px;
        if (pl) for (const [a, b] of gridLines(pl, V.opts.grid)) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
        g.lineWidth = (on ? 2.5 : 1.5) * px; g.beginPath(); p.q.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.stroke();
        if (on || V.mode === "edit") for (const c of p.q) { const r = 4 * px; g.fillStyle = "#fff"; g.fillRect(c[0] - r, c[1] - r, 2 * r, 2 * r); g.strokeRect(c[0] - r, c[1] - r, 2 * r, 2 * r); }
      }
      if (V.pending.length) {
        g.strokeStyle = "#ff8a00"; g.lineWidth = 1.5 * px; g.beginPath(); V.pending.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1])));
        if (cursor) g.lineTo(cursor[0], cursor[1]); g.stroke();
        for (const c of V.pending) { g.fillStyle = "#ff8a00"; g.fillRect(c[0] - 3 * px, c[1] - 3 * px, 6 * px, 6 * px); }
      }
      const it = V.items[V.active];
      if (it && V.mode === "place") { const p = planes().find((x) => x.id === it.pl), pl = plOf(p); if (pl) { const q = itemCorners(pl, it); g.setLineDash([5 * px, 4 * px]); g.strokeStyle = "#ff8a00"; g.lineWidth = 1.5 * px; g.beginPath(); q.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.stroke(); g.setLineDash([]); } }
      if (V.mode === "stamp") {
        if (V.srcPt) { const s = V.srcPt.pic; g.strokeStyle = "#ff8a00"; g.lineWidth = 1.5 * px; g.beginPath(); g.moveTo(s[0] - 8 * px, s[1]); g.lineTo(s[0] + 8 * px, s[1]); g.moveTo(s[0], s[1] - 8 * px); g.lineTo(s[0], s[1] + 8 * px); g.stroke(); }
        const p = cursor && planeAt(cursor[0], cursor[1]), pl = plOf(p);
        if (pl) {                                              // the brush as it lies on the plane (an ellipse in perspective)
          const c = toPlane(pl, cursor[0], cursor[1]), R = V.opts.size / 2;
          g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = px; g.beginPath();
          for (let k = 0; k <= 32; k++) { const a = k / 32 * Math.PI * 2, q = toPic(pl, c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }
          g.stroke(); g.strokeStyle = "rgba(0,0,0,.6)"; g.stroke();
        }
      }
    });

    /* ---- stamping */
    function sourcePixels() {
      if (V.opts.sample === "layer") { const L = E.layer(); if (L && L.canvas && L.canvas.width === S.w && L.canvas.height === S.h) return L.canvas.getContext("2d").getImageData(0, 0, S.w, S.h).data; }
      const F = E.flatten(); return F.getContext("2d").getImageData(0, 0, S.w, S.h).data;
    }
    function stampStroke(x, y, first) {
      const p = planeAt(x, y), plD = plOf(p); if (!plD) return;
      const plS = plOf(planes().find((q) => q.id === V.srcPt.pl)); if (!plS) return;
      const c = toPlane(plD, x, y), R = Math.max(1, V.opts.size / 2);
      if (first) {
        V.hist.push(V.stamp.getContext("2d").getImageData(0, 0, S.w, S.h)); if (V.hist.length > 12) V.hist.shift();
        V.src = sourcePixels(); V.anchor = { pl: p.id, at: c }; V.last = null; V.touched = true;
      }
      if (V.anchor.pl !== p.id) return;                         // a stroke stays on the plane it began on
      if (V.last && Math.hypot(c[0] - V.last[0], c[1] - V.last[1]) < R * 0.25) return;
      const steps = V.last ? Math.max(1, Math.ceil(Math.hypot(c[0] - V.last[0], c[1] - V.last[1]) / (R * 0.25))) : 1, from = V.last || c;
      const g = V.stamp.getContext("2d"), dd = g.getImageData(0, 0, S.w, S.h);
      for (let k = 1; k <= steps; k++) {
        const t = k / steps, cc = [from[0] + (c[0] - from[0]) * t, from[1] + (c[1] - from[1]) * t];
        stampDab(dd.data, V.src, S.w, S.h, { plD, plS, c: cc, aD: V.anchor.at, aS: V.srcPt.at, R, hardness: V.opts.hard / 100, opacity: V.opts.opacity / 100 });
      }
      g.putImageData(dd, 0, 0); V.last = c; changed();
    }

    /* ---- placing */
    function layerPicture(L) {
      if (!L || !L.canvas) return null;
      const c = L.canvas, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, o = newCanvas(w, h); o.getContext("2d").drawImage(c, x0, y0, w, h, 0, 0, w, h); return o;
    }
    function place() {
      const p = selPlane() || planes()[0], pl = plOf(p); if (!pl) return say("make a plane first (⊞ Create Plane)");
      const L = S.layers.find((l) => l.id === V.opts.layer) || E.layer(), pic = layerPicture(L); if (!pic) return say("that layer has nothing to place");
      const k = Math.min(pl.W * 0.6 / pic.width, pl.H * 0.6 / pic.height);
      V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) });
      V.items.push({ pl: p.id, canvas: pic, w: pic.width, h: pic.height, u: pl.W / 2, v: pl.H / 2, k, rot: 0, name: L.name });
      V.active = V.items.length - 1; V.mode = "place"; changed(); E.renderOptions();
      say(`🖼 ${L.name} is on the plane - drag it on the plane; Size / Turn on the bar`);
    }
    function undoStep() {
      const h = V.hist.pop(); if (!h) return say("nothing to take back in Vanishing Point");
      if (h.items) { V.items = h.items; V.active = Math.min(V.active, V.items.length - 1); } else V.stamp.getContext("2d").putImageData(h, 0, 0);
      changed(); E.renderOptions();
    }

    /* ---- the tool */
    const MODES = [["create", "⊞ Create Plane", "Click the four corners of something flat"], ["edit", "✥ Edit Plane", "Drag a plane's corners, or inside it to move it; Delete removes it"],
      ["place", "🖼 Place", "Put a layer's picture on a plane in perspective and drag it there"], ["stamp", "⎘ Stamp", "Alt+click a source on a plane, then paint - a clone in perspective"]];
    const num = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" step="1" value="${Math.round(v)}" style="width:${w}px" title="${esc(tip)}">`;
    E.tools.vanishpt = {
      id: "vanishpt", name: "Vanishing Point", cursor: "crosshair",
      options() {
        if (!V) return `<span style="color:var(--pc-dim)">Filter ▸ Vanishing Point… opens it</span>`;
        const it = V.items[V.active], o = V.opts;
        const modes = MODES.map(([m, l, tip]) => `<button class="ghost tg${V.mode === m ? " on" : ""}" data-vpm="${m}" title="${esc(tip)}">${l}</button>`).join("");
        let more = `<span title="The grid's spacing on the plane">Grid</span>${num("vpGrid", o.grid, 4, 2000, 52, "Grid (plane px)")}`;
        if (V.mode === "edit") more += `<button class="ghost" id="vpDel" title="Remove the picked plane"${selPlane() ? "" : " disabled"}>🗑 Plane</button>`;
        if (V.mode === "place") {
          more += `<select id="vpLayer" title="The layer whose picture is placed">${S.layers.slice().reverse().filter((l) => l.canvas && l.type !== "group").map((l) => `<option value="${l.id}"${l.id === (o.layer || (E.layer() || {}).id) ? " selected" : ""}>${esc(l.name)}</option>`).join("")}</select>`
            + `<button class="ghost" id="vpPlace" title="Put it on the picked plane">+ Place</button>`
            + (it ? `<span>Size</span>${num("vpK", it.k * 100, 1, 5000, 60, "Size (%)")}<span>%</span><span>Turn</span>${num("vpRot", it.rot, -360, 360, 52, "Turn (°)")}<span>°</span><button class="ghost" id="vpItemDel" title="Take this picture off">✕</button>` : "");
        }
        if (V.mode === "stamp") more += `<span>Size</span>${num("vpSize", o.size, 1, 2000, 52, "Brush size on the plane (plane px)")}<span>Hardness</span>${num("vpHard", o.hard, 0, 100, 44, "Hardness %")}<span>Opacity</span>${num("vpOp", o.opacity, 1, 100, 44, "Opacity %")}`
          + `<select id="vpSample" title="What is copied"><option value="all"${o.sample === "all" ? " selected" : ""}>All layers</option><option value="layer"${o.sample === "layer" ? " selected" : ""}>Current layer</option></select>`
          + `<span style="color:var(--pc-dim)">${V.srcPt ? "source set" : "Alt+click the source"}</span>`;
        return `<b>Vanishing Point</b> ${modes} ${more} <span style="flex:1"></span><button class="ghost" id="vpOk" title="Put what was placed and stamped on a new layer">✔ Apply</button><button class="ghost" id="vpCancel" title="Leave without it (the planes are kept)">✕ Cancel</button>`;
      },
      bindOptions(o) {
        if (!V) return;
        const q = (id) => o.querySelector("#" + id);
        o.querySelectorAll("[data-vpm]").forEach((b) => { b.onclick = () => { V.mode = b.dataset.vpm; V.pending = []; E.renderOptions(); E.drawOverlay(); }; });
        if (q("vpGrid")) q("vpGrid").onchange = () => { V.opts.grid = Math.max(4, +q("vpGrid").value || 50); E.drawOverlay(); };
        if (q("vpDel")) q("vpDel").onclick = () => delPlane();
        if (q("vpLayer")) q("vpLayer").onchange = () => { V.opts.layer = +q("vpLayer").value || q("vpLayer").value; };
        if (q("vpPlace")) q("vpPlace").onclick = () => { if (q("vpLayer")) V.opts.layer = S.layers.find((l) => String(l.id) === q("vpLayer").value)?.id ?? null; place(); };
        const it = V.items[V.active];
        if (it && q("vpK")) q("vpK").onchange = () => { V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) }); it.k = Math.max(0.01, +q("vpK").value / 100); changed(); };
        if (it && q("vpRot")) q("vpRot").onchange = () => { V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) }); it.rot = +q("vpRot").value || 0; changed(); };
        if (q("vpItemDel")) q("vpItemDel").onclick = () => delItem();
        for (const [id, k] of [["vpSize", "size"], ["vpHard", "hard"], ["vpOp", "opacity"]]) if (q(id)) q(id).onchange = () => { V.opts[k] = +q(id).value; E.drawOverlay(); };
        if (q("vpSample")) q("vpSample").onchange = () => { V.opts.sample = q("vpSample").value; };
        q("vpOk").onclick = () => leave(true); q("vpCancel").onclick = () => leave(false);
      },
      down(e, x, y) {
        if (!V) return false;
        const r = 8 / (S.zoom || 1);
        if (V.mode === "create") {
          V.pending.push([x, y]);
          if (V.pending.length === 4) {
            const q = V.pending; V.pending = [];
            if (!planeOf(q)) { say("⊞ those four corners make no plane (a corner folded in, or sides crossing) - click four corners round something flat"); E.drawOverlay(); return false; }
            const p = { id: nid++, q }; S.vp.planes.push(p); V.sel = p.id; V.mode = "edit"; E.renderOptions();
            say("⊞ a plane - drag its corners to fit (✥ Edit Plane); 🖼 Place a picture or ⎘ Stamp on it");
          }
          E.drawOverlay(); return false;
        }
        if (V.mode === "edit") {
          const hit = nearCorner(planes(), x, y, r);
          if (hit) { const p = planes()[hit.i]; V.sel = p.id; V.drag = { kind: "corner", p, k: hit.k, before: p.q.map((c) => c.slice()) }; E.renderOptions(); return true; }
          const p = planeAt(x, y); V.sel = p ? p.id : null; E.renderOptions();
          if (p) { V.drag = { kind: "plane", p, x0: x, y0: y, before: p.q.map((c) => c.slice()) }; return true; }
          E.drawOverlay(); return false;
        }
        if (V.mode === "place") {
          for (let i = V.items.length - 1; i >= 0; i--) {
            const it = V.items[i], pl = plOf(planes().find((x0) => x0.id === it.pl)); if (!pl) continue;
            if (inQuad(itemCorners(pl, it), x, y)) { V.active = i; const c = toPlane(pl, x, y); V.hist.push({ items: V.items.map((z) => Object.assign({}, z)) }); V.drag = { kind: "item", it, pl, du: it.u - c[0], dv: it.v - c[1] }; E.renderOptions(); return true; }
          }
          say(V.items.length ? "🖼 press on a placed picture to drag it" : "🖼 + Place puts a layer's picture on the picked plane"); return false;
        }
        if (V.mode === "stamp") {
          const p = planeAt(x, y), pl = plOf(p);
          if (e.altKey) { if (!pl) { say("⎘ Alt+click ON a plane to set the source"); return false; } V.srcPt = { pl: p.id, at: toPlane(pl, x, y), pic: [x, y] }; E.renderOptions(); E.drawOverlay(); say("⎘ source set - now paint on a plane"); return false; }
          if (!V.srcPt) { say("⎘ Alt+click a source on a plane first"); return false; }
          if (!pl) { say("⎘ paint on a plane"); return false; }
          stampStroke(x, y, true); V.drag = { kind: "stamp" }; return true;
        }
        return false;
      },
      move(e, x, y) {
        const d = V && V.drag; if (!d) return;
        if (d.kind === "corner") { d.p.q[d.k] = [x, y]; changed(); }
        else if (d.kind === "plane") { d.p.q = d.before.map((c) => [c[0] + x - d.x0, c[1] + y - d.y0]); changed(); }
        else if (d.kind === "item") { const c = toPlane(d.pl, x, y); d.it.u = c[0] + d.du; d.it.v = c[1] + d.dv; changed(); }
        else if (d.kind === "stamp") stampStroke(x, y, false);
      },
      up() {
        const d = V && V.drag; if (!d) return; V.drag = null;
        if (d.kind === "corner" && !planeOf(d.p.q)) { d.p.q = d.before; say("✥ that corner made no plane - put back"); changed(); }
        if (d.kind === "stamp") { V.last = null; V.anchor = null; }
      },
      hover() { /* the stamp's brush follows the pointer (drawn in the overlay) */ },
      key(e) {
        if (!V) return false;
        if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) { undoStep(); return true; }
        if (e.key === "Escape") { if (V.pending.length) { V.pending = []; E.drawOverlay(); return true; } leave(false); return true; }
        if (e.key === "Enter") { leave(true); return true; }
        if (e.key === "Delete" || e.key === "Backspace") { if (V.mode === "place" && V.items[V.active]) delItem(); else if (V.mode === "edit") delPlane(); return true; }
        return false;
      },
      leave() { if (V) { const v = V; V = null; E.drawOverlay(); if (v.items.length || v.touched) say("Vanishing Point closed without applying (another tool was picked)"); } },
    };
    function delPlane() { const p = selPlane(); if (!p) return; S.vp.planes = planes().filter((x) => x !== p); V.items = V.items.filter((it) => it.pl !== p.id); V.active = V.items.length - 1; V.sel = planes().length ? planes()[0].id : null; changed(); E.renderOptions(); }
    function delItem() { if (!V.items[V.active]) return; V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) }); V.items.splice(V.active, 1); V.active = V.items.length - 1; changed(); E.renderOptions(); }

    E.ui.addCmd("flt.vanish", "Vanishing Point…", "Alt+Ctrl+V", () => enter(), { enabled: () => !!S.w }, ["Filter", "flt.liquify"]);
    E.vanish = { enter, leave, render: () => render(), state: () => V, planes, place, undo: () => undoStep(), planeOf };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCVanish = api;
})(typeof window !== "undefined" ? window : globalThis);
