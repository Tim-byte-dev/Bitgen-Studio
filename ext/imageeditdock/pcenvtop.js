/* pcenvtop.js — ENVELOPE "MAKE WITH TOP OBJECT", MAKE WITH MESH AND ONE-KEY BLEND (3.238.0), window.PCEnvTop.
 *
 * Tim (verbatim, with a screenshot of the usual vector suite's three shortcuts): "can we do this in image editor?"
 *
 *   Ctrl+Alt+C  MAKE WITH TOP OBJECT (Layer ▸ Envelope: Make with Top Object): pick a text / shape and a closed vector shape
 *               on top of it (a click + Shift-click, a box, Ctrl-click in Layers) - the text / shape is bent to fill the top
 *               shape's outline ("CHERRY" filling a cherry). The outline's 4 corners are the points nearest its box's
 *               corners; the four curves between them are the envelope's sides, and the content's box is mapped onto them by
 *               a Coons patch, fitted as a grid of 8 x 8 curved patches - the layer's live warp grid (pclivewarp.js), so a
 *               TEXT stays text (type into it, change its font - the envelope follows) and a shape stays a shape. The top
 *               shape is used up: hidden, kept for Layer ▸ Envelope: Release Top Object (the envelope off, the shape shown
 *               again). The envelope keeps its size and place when the text gets longer / shorter (pclivewarp keepEnv:
 *               holder.envBox) - the word is squeezed into the outline, and it goes along when the layer is moved. ONE undo step. Edit the bent result with Edit ▸ Transform ▸ Warp (its nodes). With nothing that fits
 *               picked, Ctrl+Alt+C is Image ▸ Canvas Size… as before.
 *   Ctrl+Alt+M  MAKE WITH MESH… (Layer ▸ Envelope: Make with Mesh…): a small form (Columns, Rows - remembered) and the picked
 *               text / shape gets a warp grid of that many cells, each node draggable (the ⌗ Warp Grid session: Enter
 *               applies, Esc cancels). A layer with an envelope keeps its shape - the grid is split, not reset.
 *   Ctrl+Alt+B  BLEND (Layer ▸ Blend the Picked Shapes): two or more picked vector shapes - a blend between each pair in Layers
 *               order (bottom to top: A → B, B → C …), 10 steps each (the Blend tool edits them); ONE undo step.
 *
 * Pure (Node: scripts/test-ie323800.js): outlineOf(path), orient(poly), cornersOf(poly), sidesOf(poly), resample(pts, n),
 *   coonsAt(sides, u, v), cubicThrough(p0, p1, p2, p3) (the inner handles of a cubic through 4 points at t = 0, 1/3, 2/3, 1),
 *   latticeFor(sides, c, r) -> {P (abs), G}, fit(path, n) -> {P, G, corners, sides} | {err}, gridSize(v), pairs(list).
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const Q = isNode ? require("./pcpath.js") : root.PCPath;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const N_PATCH = 8;           // the top object's envelope: 8 x 8 curved patches (the sides follow the outline closely)
  const N_SIDE = 96;           // points per side after resampling

  /* ================================ pure ================================ */
  function signedArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], s = p[(i + 1) % p.length]; a += q[0] * s[1] - s[0] * q[1]; } return a / 2; }
  /** a polyline with points at most `step` apart */
  function dens(f, closed, step) {
    const out = [];
    for (let i = 0; i < f.length; i++) {
      out.push(f[i]); const nx = f[i + 1] || (closed ? f[0] : null); if (!nx) continue;
      const m = Math.ceil(Math.hypot(nx[0] - f[i][0], nx[1] - f[i][1]) / step);
      for (let k = 1; k < m; k++) out.push([f[i][0] + (nx[0] - f[i][0]) * k / m, f[i][1] + (nx[1] - f[i][1]) * k / m]);
    }
    return out;
  }
  /** the biggest closed contour of a path, as a dense polygon (no repeated end point) - null when there is none */
  function outlineOf(path) {
    if (!Q || !path || !path.subs) return null;
    let best = null, ba = 0;
    for (const s of path.subs) {
      if (!s.closed || !s.pts || s.pts.length < 2) continue;
      let f = Q.flatten(s, 0.2);
      if (f.length > 1 && Math.hypot(f[0][0] - f[f.length - 1][0], f[0][1] - f[f.length - 1][1]) < 1e-6) f = f.slice(0, -1);
      const a = Math.abs(signedArea(f)); if (a > ba) { ba = a; best = f; }
    }
    if (!best || best.length < 3 || ba < 1) return null;
    let w = 1, h = 1; { const xs = best.map((p) => p[0]), ys = best.map((p) => p[1]); w = Math.max(...xs) - Math.min(...xs); h = Math.max(...ys) - Math.min(...ys); }
    return dens(best, true, Math.max(0.5, Math.max(w, h) / 400));
  }
  /** clockwise on the screen (y down): TL -> TR -> BR -> BL is the positive way */
  const orient = (p) => (signedArea(p) < 0 ? p.slice().reverse() : p.slice());
  /** the indices of the points nearest the box's TL, TR, BR, BL corners - cyclic order checked (else four equal quarters
   *  of the outline from the TL point) */
  function cornersOf(p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const near = (cx, cy) => { let bi = 0, bd = Infinity; p.forEach(([x, y], i) => { const d = (x - cx) * (x - cx) + (y - cy) * (y - cy); if (d < bd) { bd = d; bi = i; } }); return bi; };
    const c = [near(x0, y0), near(x1, y0), near(x1, y1), near(x0, y1)], n = p.length;
    const rel = c.map((i) => (i - c[0] + n) % n);
    if (rel[1] > 0 && rel[2] > rel[1] && rel[3] > rel[2]) return c;
    // fallback: equal arc-length quarters from the TL point
    const cum = [0]; for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + Math.hypot(p[(c[0] + i) % n][0] - p[(c[0] + i - 1) % n][0], p[(c[0] + i) % n][1] - p[(c[0] + i - 1) % n][1]));
    const L = cum[n], at = (f) => { let i = 1; while (i < n && cum[i] < f * L) i++; return (c[0] + i) % n; };
    return [c[0], at(0.25), at(0.5), at(0.75)];
  }
  /** the walk from index a to index b (inclusive) round the closed polygon */
  function walk(p, a, b) { const n = p.length, out = []; for (let i = a; ; i = (i + 1) % n) { out.push(p[i].slice()); if (i === b) break; } return out; }
  /** the four sides: top TL -> TR, right TR -> BR, bottom BL -> BR, left TL -> BL */
  function sidesOf(poly) {
    const p = orient(poly), [tl, tr, br, bl] = cornersOf(p);
    return { top: walk(p, tl, tr), right: walk(p, tr, br), bottom: walk(p, br, bl).reverse(), left: walk(p, bl, tl).reverse() };
  }
  /** n + 1 points evenly spaced along a polyline (by length) */
  function resample(pts, n) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1], out = []; let j = 1;
    if (!(L > 0)) return Array.from({ length: n + 1 }, () => pts[0].slice());
    for (let k = 0; k <= n; k++) {
      const s = L * k / n; while (j < pts.length - 1 && cum[j] < s) j++;
      const f = (s - cum[j - 1]) / Math.max(1e-12, cum[j] - cum[j - 1]), a = pts[j - 1], b = pts[j];
      out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    out[0] = pts[0].slice(); out[n] = pts[pts.length - 1].slice();
    return out;
  }
  const lerpPts = (R, t) => { const n = R.length - 1, x = Math.max(0, Math.min(1, t)) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return [R[i][0] + (R[i + 1][0] - R[i][0]) * f, R[i][1] + (R[i + 1][1] - R[i][1]) * f]; };
  /** the sides resampled (each N_SIDE + 1 points) - the patch reads these */
  function prep(sides, n) { const k = n || N_SIDE; return { top: resample(sides.top, k), right: resample(sides.right, k), bottom: resample(sides.bottom, k), left: resample(sides.left, k) }; }
  /** a point of the Coons patch of the four (resampled) sides: exact on every side */
  function coonsAt(R, u, v) {
    const T = lerpPts(R.top, u), B = lerpPts(R.bottom, u), Lf = lerpPts(R.left, v), Rt = lerpPts(R.right, v);
    const p00 = R.top[0], p10 = R.top[R.top.length - 1], p01 = R.bottom[0], p11 = R.bottom[R.bottom.length - 1];
    return [0, 1].map((c) => (1 - v) * T[c] + v * B[c] + (1 - u) * Lf[c] + u * Rt[c]
      - ((1 - u) * (1 - v) * p00[c] + u * (1 - v) * p10[c] + (1 - u) * v * p01[c] + u * v * p11[c]));
  }
  /** the two inner control points of the cubic passing through p0 (t 0), p1 (t 1/3), p2 (t 2/3), p3 (t 1) */
  function cubicThrough(p0, p1, p2, p3) {
    const A = [0, 1].map((c) => 27 * p1[c] - 8 * p0[c] - p3[c]), B = [0, 1].map((c) => 27 * p2[c] - p0[c] - 8 * p3[c]);
    return [[0, 1].map((c) => (2 * A[c] - B[c]) / 18), [0, 1].map((c) => (2 * B[c] - A[c]) / 18)];
  }
  /** the warp lattice ((3c + 1) x (3r + 1) points, row-major, canvas px) whose c x r Bézier patches pass through the Coons
   *  patch at every lattice place - each row, then each column, of every patch turned from points into control points */
  function latticeFor(sides, c, r) {
    const R = sides.top && sides.top.length === N_SIDE + 1 ? sides : prep(sides), W = 3 * c + 1, H = 3 * r + 1, P = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) P.push(coonsAt(R, x / (W - 1), y / (H - 1)));
    for (let y = 0; y < H; y++) for (let i = 0; i < c; i++) { const k = y * W + 3 * i, h = cubicThrough(P[k], P[k + 1], P[k + 2], P[k + 3]); P[k + 1] = h[0]; P[k + 2] = h[1]; }
    for (let x = 0; x < W; x++) for (let j = 0; j < r; j++) { const k = 3 * j * W + x, h = cubicThrough(P[k], P[k + W], P[k + 2 * W], P[k + 3 * W]); P[k + W] = h[0]; P[k + 2 * W] = h[1]; }
    const knots = (n) => Array.from({ length: n + 1 }, (_, i) => r3(i / n));
    return { P: P.map(([x, y]) => [r3(x), r3(y)]), G: { c, r, us: knots(c), vs: knots(r) } };
  }
  /** the envelope fitted to a path's outline */
  function fit(path, n) {
    const poly = outlineOf(path); if (!poly) return { err: "the top shape needs a closed outline" };
    const sides = sidesOf(poly), R = prep(sides), m = latticeFor(R, n || N_PATCH, n || N_PATCH);
    return { P: m.P, G: m.G, corners: [R.top[0], R.top[N_SIDE], R.bottom[N_SIDE], R.bottom[0]], sides: R };
  }
  const gridSize = (v) => Math.max(1, Math.min(20, Math.round(+v) || 4));
  /** consecutive pairs (bottom to top) */
  const pairs = (list) => list.slice(1).map((b, i) => [list[i], b]);

  const api = { N_PATCH, N_SIDE, signedArea, outlineOf, orient, cornersOf, sidesOf, resample, coonsAt, cubicThrough, latticeFor, fit, gridSize, pairs, prep };
  if (isNode) { module.exports = api; return; }
  if (!root || !root.document) return;

  /* ================================ the editor ================================ */
  api.install = function install(E) {
    const S = E.S, D = E.D, say = E.say, LW = root.PCLiveWarp;
    if (!E.ui || !E.ui.addCmd || !Q || !LW) return;
    const byId = (id) => S.layers.find((x) => x.id === id) || null;
    const picked = () => {
      const L = E.multi && E.multi.list ? E.multi.list() : []; const A = E.layer();
      const out = L.length ? L : A ? [A] : [];
      return out.filter((x) => S.layers.includes(x)).sort((a, b) => S.layers.indexOf(a) - S.layers.indexOf(b));   // bottom -> top
    };
    const isShape = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.blendPath);
    const envOk = (L) => !!(L && (L.type === "text" || isShape(L)) && !L.locked && !(L.locks && L.locks.all));
    const pathOf = (L) => (L.shape.kind === "path" ? L.shape.path : Q.fromShape(L.shape));
    const docOpen = () => !!S.w;
    const fresh = () => { if (E.renderLayersPanel) E.renderLayersPanel(); if (E.renderOptions) E.renderOptions(); if (E.drawOverlay) E.drawOverlay(); };

    /* ---- Make with Top Object */
    function plan() {
      const L = picked(); if (L.length < 2) return { err: "pick a text / shape and a closed shape on top of it (Shift-click both)" };
      const top = L[L.length - 1];
      if (!isShape(top)) return { err: "the TOP picked layer must be a vector shape (its outline is the envelope)" };
      const m = fit(pathOf(top)); if (m.err) return { err: m.err };
      const contents = L.slice(0, -1).filter(envOk);
      if (!contents.length) return { err: "under the top shape pick a text or a shape to bend" };
      return { top, contents, m };
    }
    function makeTop() {
      const p = plan(); if (p.err) { say("Make with Top Object: " + p.err); return null; }
      const boxes = new Map(); for (const x of p.contents) { const b = LW.base(x); if (b) boxes.set(x, b.box); }
      if (!boxes.size) { say("Make with Top Object: nothing to bend - the layer is empty"); return null; }
      E.structOp("envelope: make with top object", () => {
        for (const [x, box] of boxes) {
          const h = LW.holder(x); LW.set(x, p.m.P, p.m.G, box); h.envTop = p.top.id; h.envBox = { x: box.x, y: box.y, w: box.w, h: box.h }; LW.dirty(x); D.rasterize(x);
        }
        p.top.visible = false;
        const first = [...boxes.keys()][boxes.size - 1]; S.active = S.layers.indexOf(first);
      });
      if (E.multi && E.multi.set) E.multi.set([...boxes.keys()].map((x) => x.id));
      fresh();
      say(`envelope: ${[...boxes.keys()].map((x) => "“" + x.name + "”").join(", ")} bent into “${p.top.name}” (hidden, kept) - ${[...boxes.keys()].some((x) => x.type === "text") ? "the text stays text; " : ""}Edit ▸ Transform ▸ Warp moves its nodes, Layer ▸ Envelope: Release Top Object undoes it`);
      return [...boxes.keys()];
    }
    const topOf = (L) => { const h = L && LW.holder(L); return h && h.envTop != null ? h.envTop : null; };
    function release(L0) {
      const L = L0 || E.layer(), id = topOf(L); if (id == null) { say("Release: this layer has no top-object envelope"); return false; }
      const T = byId(id);
      E.structOp("envelope: release top object", () => {
        const h = LW.holder(L); delete h.mesh; delete h.envTop; delete h.envBox; LW.dirty(L); D.rasterize(L);
        if (T) T.visible = true;
      });
      fresh(); say(T ? `envelope released - “${T.name}” shown again` : "envelope released (its top shape was deleted)");
      return true;
    }

    /* ---- Make with Mesh */
    const mopt = Object.assign({ c: 4, r: 4 }, E.store.get("envmesh", {}));
    function meshNow(L, c, r) {
      if (!E.warp || !E.warp.startQ) { say("Make with Mesh: the warp tools are not loaded"); return false; }
      if (L !== E.layer()) E.setActive(S.layers.indexOf(L));
      E.warp.startQ("warp"); if (!E.warp.state()) return false;
      E.warp.setGrid(gridSize(c), gridSize(r));
      say(`mesh envelope: ${gridSize(c)} x ${gridSize(r)} cells on “${L.name}” - drag any node (or inside a cell) · Enter applies, Esc cancels`);
      return true;
    }
    function makeMesh() {
      const L = picked().filter(envOk).pop() || null;
      if (!L) return say("Make with Mesh: pick a text or a vector shape");
      E.ui.dialog("Envelope: Make with Mesh", `<div style="display:flex;gap:12px;align-items:center;padding:6px 0"><label>Columns <input type="number" id="emC" min="1" max="20" value="${mopt.c}" style="width:56px"></label><label>Rows <input type="number" id="emR" min="1" max="20" value="${mopt.r}" style="width:56px"></label></div><div style="color:var(--pc-dim);font-size:12px">A grid of curved cells over “${String(L.name).replace(/[<>&"]/g, "")}” - each node draggable; the text / shape stays live.</div>`, (d) => {
        mopt.c = gridSize(d.querySelector("#emC").value); mopt.r = gridSize(d.querySelector("#emR").value); E.store.set("envmesh", mopt);
        setTimeout(() => meshNow(L, mopt.c, mopt.r), 0);
      }, { okLabel: "Make" });
    }

    /* ---- Blend the picked shapes */
    function blendPicked(n) {
      const B = E.blend; if (!B || !B.create) return say("Blend: the Blend tool is not loaded");
      const L = picked().filter((x) => isShape(x) && B.polyOf && B.polyOf(x.shape));
      if (L.length < 2) { say("Blend: pick two or more vector shapes (Shift-click, a box, or Ctrl-click in Layers)"); return []; }
      const n0 = S.undo.length, made = [];
      for (const [a, b] of pairs(L)) { const x = B.create(a, b, n); if (x) made.push(x); }
      const added = S.undo.splice(n0);
      if (added.length) S.undo.push({ t: "struct", before: added[0].before, after: added[added.length - 1].after, label: made.length > 1 ? `blend ${made.length} pairs` : "blend" });
      if (E.ui.history) E.ui.history();
      if (made.length) { S.active = S.layers.indexOf(made[made.length - 1]); if (E.multi && E.multi.set) E.multi.set(made.map((x) => x.id)); }
      fresh();
      say(made.length > 1 ? `${made.length} blends (${L.map((x) => x.name).join(" → ")}) - one ↶ step; the Blend tool (G) edits each` : made.length ? `blend: ${L[0].name} → ${L[1].name} - the Blend tool (G) edits it` : "Blend: nothing blended");
      return made;
    }

    /* ---- the commands: Layer ▸ … after the warp grid's, the keys */
    const C = E.ui.addCmd;
    C("env.top", "Envelope: Make with Top Object", "Ctrl+Alt+C", () => {
      // with nothing that fits picked the key is Canvas Size… as before (the menu item says why it does nothing)
      const p = plan(); if (p.err && E.ui.lastKey === "Alt+Ctrl+C" && E.ui.CMD.has("image.canvas")) return E.ui.run("image.canvas");
      makeTop();
    }, { enabled: docOpen }, ["Layer", "xf.warpoff", true]);
    C("env.mesh", "Envelope: Make with Mesh…", "Ctrl+Alt+M", makeMesh, { enabled: () => docOpen() && picked().some(envOk) }, ["Layer", "env.top"]);
    C("env.release", "Envelope: Release Top Object", "", () => release(), { enabled: () => docOpen() && topOf(E.layer()) != null }, ["Layer", "env.mesh"]);
    C("obj.blend", "Blend the Picked Shapes", "Ctrl+Alt+B", () => blendPicked(), { enabled: () => docOpen() && picked().filter(isShape).length >= 2 }, ["Layer", "env.release"]);
    E.envTop = { plan, makeTop, release, makeMesh, meshNow, blendPicked, topOf };
  };
  root.PCEnvTop = api;
})(typeof window !== "undefined" ? window : globalThis);
