/* bitGen Studio — ext/pushpulldock/ppcanvas.js (3.218.0): 🖼 CANVASES in the 📏 Sketcher - reference pictures on planes, CALIBRATED
 * like Fusion's (C1 of claude/PROPOSAL-CANVASES.md) (window.PPCanvas / require()).
 *
 * Tim (5 Dec, verbatim): "can we add reference images to planes and calibrate the images like fusion and have a button to create
 * a 3d model from the reference images, hopefully using solids tools". This is C1 - the canvases; C2 (🧊 a model from them) next.
 *   🖼 Canvas (the Sketcher's bar, after 🧱 Picture → 3D scene) opens the canvas box (top left of the view):
 *     ＋ New: a plane (Top - the ground / Front / Right / the sketch plane in use) + a picture (Gallery, Assets, References, a
 *       folder or a file - pppicpick.js; a picture from this computer is saved into the project's images first) - it lies on the
 *       plane, its middle on the origin, 100 pixels = 1 m.
 *     the picked canvas: Width (its height follows the picture), X / Y (its middle on the plane), Turn (°), ⇋ Flip H / ⇵ Flip V,
 *       Offset (along the plane's normal), Opacity, 👁 shown, 🔒 locked (no change), 📏 Calibrate, 🗑 Delete.
 *     📏 Calibrate: click two points ON the canvas, type their real distance + Enter - the canvas is scaled about the first point
 *       (as Fusion's Calibrate). Esc cancels. 3.542.0 (Tim: "can you check if the reference images calibrate in sketcher?"): both
 *       points and the line between them show; the distance is typed in the canvas box itself (or in the Measurements box, as before),
 *       with a unit for a plain number and what it will make of the picture; the picture comes into view afterwards.
 *   Kept in the model (M.canvases - ppgeo toJson / fromJson, lib/pushPull.js), every change one ↶ step. Drawn in the view as a
 *   picture on a flat quad (not picked, not snapped to - the tools draw over it).
 *
 * C2 (3.219.0) 🧊 A MODEL FROM CANVASES (the box's last part): each shown canvas's picture is traced (its border colour - or a
 *   see-through background - is the outside; Threshold per canvas; the biggest shape + its holes; RDP) into a profile on its plane:
 *   one canvas = ⬆ extruded to the Depth; two or three on different planes = each extruded THROUGH the whole model and the
 *   others ⊕ INTERSECTED with the first (the three-view way) - a 🧊 solid whose steps stay in its ⏱ timeline.
 * 3.220.0 ↻ REVOLVE A HALF PROFILE + 👁 THE OUTLINE BEFORE BUILDING: the box's Way = ⬆ Extrude · ⊕ intersect (3.219) or ↻ Revolve -
 *   the picked canvas's outline cut at the Axis (│ up through its middle / ▏ along its left edge / ─ across its middle - following
 *   the picture as shown), its right (top) half turned a whole turn round it = a vase / bottle from ONE side picture; a hole the axis
 *   crosses is left out. 👁 Outline draws the traced outlines on the canvases (orange, holes blue; ↻ the kept half + the axis dashed)
 *   with their corner counts - set the Threshold before building. The outlines are traced once per picture / threshold / place.
 * 3.235.0 (Tim: "lets complete that plan, and could we add references to a face. for example if i need a cutout for a clock, could
 *   i add the picture of the clock to the face i want it to sit on when the shape is irregular?") - the plan's leftovers + FACES:
 *   - 🖼 ON A SOLID'S FACE: ＋ New ▸ Plane "On a solid's face (click it)" (or ✏ Draw on it ▸ 🖼 Picture… in the surface bar): the
 *     picture lies on the plane TOUCHING the face where you click (c.face) - drawn over the solid; 📏 Calibrate / move / turn it as
 *     any canvas, then ✂ Trace into the sketch (the surface bar / the box): its outline is laid ON the face (Project / Wrap -
 *     ppsurf.js) and ✓ Finish offers ⌧ Cut through / ⬇ Pocket / ▣ Deboss / ⧈ Emboss / ⬆ Boss - the clock's cut-out on any shape.
 *   - ✨ AI clean (per canvas): the picture's background taken away by the AI matte (Select ▸ Subject's - /api/subject/matte)
 *     before tracing - busy photos trace. (c.ai; the cleaned pixels kept per picture.)
 *   - ↻ Revolve: an Angle (360 = a whole turn) and ⊕ "Cut by the other views" (the other shown canvases extruded through and
 *     intersected with the turned body - a top view trims it).
 *   - the canvases are listed in the 🗂 Outline (ppoutline.js): 👁 / 🔒 / 🗑, a click picks it in the box, double-click renames.
 * Pure (Node: scripts/test-pp321800.js, test-pp321900.js, test-pp322000.js, test-pp323500.js): PLANES, planeOf, clean, frameOf, toPlane, calibrate, quad,
 * maskOf, largest, traceLoops, rdp, outlineOf, planeToWorld, profileFor, halfOf, revolveFeat, traceKey.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const r9 = (x) => Math.round(x * 1e9) / 1e9;
  const PX = 100;                                                     // pixels a metre when placed
  /** the planes a canvas can lie on: o, u (its X), w (its Y - up on an upright one), n (toward the viewer) */
  const PLANES = {
    top: { name: "Top (the ground)", o: [0, 0, 0], u: [1, 0, 0], w: [0, 1, 0], n: [0, 0, 1] },
    front: { name: "Front", o: [0, 0, 0], u: [1, 0, 0], w: [0, 0, 1], n: [0, -1, 0] },
    right: { name: "Right", o: [0, 0, 0], u: [0, 1, 0], w: [0, 0, 1], n: [1, 0, 0] },
  };
  /** a plane {o, u, w, n} from a kind, or from any normal + point (the sketch plane): u level when it can be */
  function planeOf(kind, n0, o0) {
    if (PLANES[kind]) { const P = PLANES[kind]; return { o: P.o.slice(), u: P.u.slice(), w: P.w.slice(), n: P.n.slice() }; }
    const n = norm(n0 || [0, 0, 1]); let u = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : norm(cross([0, 0, 1], n)); u = norm(sub(u, mul(n, dot(u, n))));
    return { o: (o0 || [0, 0, 0]).slice(), u, w: cross(n, u), n };
  }
  const P3 = (p) => (Array.isArray(p) && p.length === 3 && p.every((x) => Number.isFinite(+x)) ? p.map(Number) : null);
  const num = (x, d) => (Number.isFinite(+x) ? +x : d);
  /** a canvas as kept (anything odd dropped / defaulted) | null */
  function clean(c) {
    if (!c || typeof c !== "object" || !c.plane || typeof c.src !== "string" || !c.src) return null;
    const pl = c.plane, o = P3(pl.o), u = P3(pl.u), w = P3(pl.w), n = P3(pl.n); if (!o || !u || !w || !n) return null;
    const W = num(c.w, 1), H = num(c.h, 1); if (!(W > 0) || !(H > 0)) return null;
    return { id: +c.id || 0, name: String(c.name || "Canvas").slice(0, 60), src: c.src.slice(0, 400), plane: { o, u, w, n }, w: W, h: H, cx: num(c.cx, 0), cy: num(c.cy, 0), rot: num(c.rot, 0),
      flipH: !!c.flipH, flipV: !!c.flipV, off: num(c.off, 0), op: Math.max(0.05, Math.min(1, num(c.op, 0.6))), hidden: !!c.hidden, lock: !!c.lock, thr: Math.max(1, Math.min(255, num(c.thr, 60))),
      ...(c.ai ? { ai: true } : {}), ...(c.face && typeof c.face === "object" ? { face: { sid: +c.face.sid || 0, label: String(c.face.label || "").slice(0, 120) } } : {}) };   // 3.235.0
  }
  /** the canvas's own axes in the world: its middle, X (along its width, turned), Y, n - flips are the quad's, not the axes' */
  function frameOf(c) {
    const P = c.plane, a = (c.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const X = add(mul(P.u, ca), mul(P.w, sa)), Y = add(mul(P.u, -sa), mul(P.w, ca));
    const o = add(add(add(P.o, mul(P.u, c.cx || 0)), mul(P.w, c.cy || 0)), mul(P.n, c.off || 0));
    return { o, X, Y, n: P.n };
  }
  /** a world point -> the plane's own coordinates [x, y] (along u, w from the plane's origin) */
  function toPlane(c, p) { const d = sub(p, c.plane.o); return [dot(d, c.plane.u), dot(d, c.plane.w)]; }
  /** 📏 two points on the canvas (plane coordinates) + their real distance -> its new size and middle (scaled about the first) */
  function calibrate(c, p1, p2, real) {
    const d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); if (!(d > 1e-9) || !(real > 0)) return null;
    const k = real / d;
    return { w: r9(c.w * k), h: r9(c.h * k), cx: r9(p1[0] + (c.cx - p1[0]) * k), cy: r9(p1[1] + (c.cy - p1[1]) * k), k };
  }
  /** 3.542.0: a typed distance -> metres | NaN: 30mm, 1.5 m, 12", 5'6", 1 1/2", 1,5 (a decimal comma), 1,500 (a thousand); a number with no unit is in `unit` */
  const UNIT = { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, '"': 0.0254, ft: 0.3048, "'": 0.3048 };
  function realOf(text, unit) {
    let s = String(text == null ? "" : text).trim().toLowerCase().replace(/[”″]/g, '"').replace(/[’′]/g, "'").replace(/(\d),(?=\d{3}(\D|$))/g, "$1").replace(/(\d),(?=\d)/g, "$1.");
    const ft = /^(\d+(?:\.\d+)?)\s*(?:'|ft)\s*(.+)$/.exec(s); let more = 0;
    if (ft) { more = +ft[1] * UNIT.ft; s = /[a-z"]$/.test(ft[2]) ? ft[2] : ft[2] + '"'; if (!/(in|")$/.test(s)) return NaN; }
    const q = /^(?:(\d*\.?\d+)|(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+))\s*(mm|cm|m|km|in|"|ft|')?$/.exec(s); if (!q) return NaN;
    const v = q[1] != null ? +q[1] : (+q[2] || 0) + +q[3] / +q[4], r = more + v * UNIT[q[5] || (UNIT[unit] ? unit : "m")];
    return r > 0 && Number.isFinite(r) ? r9(r) : NaN;
  }
  /** 3.542.0: is it still where ＋ New put it - its middle, or the middle of its lower edge, on the origin? */
  function asPlaced(c) { const e = 1e-6 * Math.max(1, c.w, c.h); return !c.rot && Math.abs(c.cx || 0) < e && (Math.abs(c.cy || 0) < e || Math.abs((c.cy || 0) - c.h / 2) < e); }
  /** 3.542.0: is a plane point on the picture (a little over its edge counts)? */
  function onPicture(c, p) {
    const a = -(c.rot || 0) * Math.PI / 180, x = p[0] - (c.cx || 0), y = p[1] - (c.cy || 0), m = 0.02 * Math.max(c.w, c.h);
    return Math.abs(x * Math.cos(a) - y * Math.sin(a)) <= c.w / 2 + m && Math.abs(x * Math.sin(a) + y * Math.cos(a)) <= c.h / 2 + m;
  }
  /** the quad's four corners (world) + their picture coordinates [u, v] (flips swap them) - bottom-left, bottom-right, top-right, top-left */
  function quad(c) {
    const F = frameOf(c), hw = c.w / 2, hh = c.h / 2;
    const P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => add(add(F.o, mul(F.X, x)), mul(F.Y, y)).map(r9));
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => [c.flipH ? 1 - s : s, c.flipV ? 1 - t : t]);
    return { P, uv };
  }
  /* ---- C2 (3.219.0): 🧊 A MODEL FROM CANVASES - each picture's outline traced (pure, on RGBA pixels) */
  /** foreground pixels: a see-through picture = its opaque pixels; else the ones that differ from the border's colour by more than thr */
  function maskOf(rgba, W, H, thr) {
    const t = thr == null ? 60 : thr, m = new Uint8Array(W * H); let clear = 0, bn = 0; const bc = [0, 0, 0];
    const px = (x, y) => 4 * (y * W + x);
    for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const i = px(x, y); if (rgba[i + 3] < 128) clear++; bc[0] += rgba[i]; bc[1] += rgba[i + 1]; bc[2] += rgba[i + 2]; bn++; }
    for (let y = 0; y < H; y++) for (const x of [0, W - 1]) { const i = px(x, y); if (rgba[i + 3] < 128) clear++; bc[0] += rgba[i]; bc[1] += rgba[i + 1]; bc[2] += rgba[i + 2]; bn++; }
    const alpha = clear > bn * 0.5, b = bc.map((v) => v / bn);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = px(x, y); m[y * W + x] = alpha ? (rgba[i + 3] >= 128 ? 1 : 0) : (rgba[i + 3] >= 128 && Math.hypot(rgba[i] - b[0], rgba[i + 1] - b[1], rgba[i + 2] - b[2]) > t ? 1 : 0); }
    return m;
  }
  /** the biggest 4-connected shape of a mask (the others cleared) -> {mask, n} */
  function largest(m, W, H) {
    const lab = new Int32Array(W * H), sizes = [0]; let id = 0;
    for (let s0 = 0; s0 < W * H; s0++) {
      if (!m[s0] || lab[s0]) continue; id++; let n = 0; const st = [s0]; lab[s0] = id;
      while (st.length) { const k = st.pop(); n++; const x = k % W, y = (k - x) / W; [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(([a, b2]) => { if (a < 0 || b2 < 0 || a >= W || b2 >= H) return; const j = b2 * W + a; if (m[j] && !lab[j]) { lab[j] = id; st.push(j); } }); }
      sizes.push(n);
    }
    let best = 0; for (let i = 1; i < sizes.length; i++) if (!best || sizes[i] > sizes[best]) best = i;
    const out = new Uint8Array(W * H); if (best) for (let k = 0; k < W * H; k++) out[k] = lab[k] === best ? 1 : 0;
    return { mask: out, n: best ? sizes[best] : 0 };
  }
  /** a mask's outlines along the pixel edges (the shape on the right, y down): [{pts, area}] - the outer one has area > 0 */
  function traceLoops(m, W, H) {
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x] === 1, out = new Map(), K = (x, y) => x + "," + y;
    const addE = (a, b) => { const k = K(a[0], a[1]); if (!out.has(k)) out.set(k, []); out.get(k).push(b); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) addE([x, y], [x + 1, y]); if (!on(x + 1, y)) addE([x + 1, y], [x + 1, y + 1]);
      if (!on(x, y + 1)) addE([x + 1, y + 1], [x, y + 1]); if (!on(x - 1, y)) addE([x, y + 1], [x, y]);
    }
    const loops = [];
    for (const [k0, L0] of out) {
      while (L0.length) {
        const start = k0.split(",").map(Number), pts = [start]; let cur = start, prev = null, guard = 0;
        for (;;) {
          const L = out.get(K(cur[0], cur[1])); if (!L || !L.length) break;
          let i = 0;
          if (L.length > 1 && prev) { const d0 = [cur[0] - prev[0], cur[1] - prev[1]]; i = L.findIndex((q) => (q[0] - cur[0]) * d0[1] - (q[1] - cur[1]) * d0[0] < 0); if (i < 0) i = 0; }   // a pinch: turn the shape's way
          const nx = L.splice(i, 1)[0]; prev = cur; cur = nx;
          if (cur[0] === start[0] && cur[1] === start[1]) break;
          pts.push(cur); if (++guard > 4 * W * H + 8) break;
        }
        // straight runs merged
        const P = pts.filter((q, j) => { const a = pts[(j - 1 + pts.length) % pts.length], c = pts[(j + 1) % pts.length]; return (q[0] - a[0]) * (c[1] - q[1]) - (q[1] - a[1]) * (c[0] - q[0]) !== 0; });
        let A = 0; for (let j = 0; j < P.length; j++) { const a = P[j], c = P[(j + 1) % P.length]; A += a[0] * c[1] - c[0] * a[1]; }
        if (P.length >= 3) loops.push({ pts: P, area: A / 2 });
      }
    }
    return loops;
  }
  /** Ramer-Douglas-Peucker on a closed loop (pixels) */
  function rdp(P, tol) {
    if (P.length < 4) return P.slice();
    const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
    const run = (Q) => { if (Q.length < 3) return Q; let k = 0, d = 0; for (let i = 1; i < Q.length - 1; i++) { const e = seg(Q[i], Q[0], Q[Q.length - 1]); if (e > d) { d = e; k = i; } } return d <= tol ? [Q[0], Q[Q.length - 1]] : run(Q.slice(0, k + 1)).slice(0, -1).concat(run(Q.slice(k))); };
    let far = 0, fd = -1; P.forEach((q, i) => { const d = Math.hypot(q[0] - P[0][0], q[1] - P[0][1]); if (d > fd) { fd = d; far = i; } });
    const a = run(P.slice(0, far + 1)), b = run(P.slice(far).concat([P[0]]));
    return a.slice(0, -1).concat(b.slice(0, -1));
  }
  /** the picture's outline (the biggest shape + its holes) as points ON the canvas's plane [x, y] (m): {outer, holes} | null */
  function outlineOf(c, rgba, W, H, thr, tol) {
    const big = largest(maskOf(rgba, W, H, thr), W, H); if (!big.n) return null;
    const L = traceLoops(big.mask, W, H); if (!L.length) return null;
    const outer = L.reduce((a, x) => (x.area > a.area ? x : a));
    const a = (c.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const map = (q) => { let x = (q[0] / W - 0.5) * c.w, y = (0.5 - q[1] / H) * c.h; if (c.flipH) x = -x; if (c.flipV) y = -y; return [r9(c.cx + x * ca - y * sa), r9(c.cy + x * sa + y * ca)]; };
    const t = tol == null ? 1 : tol;
    return { outer: rdp(outer.pts, t).map(map), holes: L.filter((x) => x.area < 0).map((x) => rdp(x.pts, t).map(map)).filter((h) => h.length >= 3) };
  }
  /** an outline (outlineOf / halfOf) as a solid's profile: {fr (its frame - ppsolid frameOf on the plane), sk (a sketch: mm)}; S = ppsolid.
   * 3.220.0: an outline with an `axis` (halfOf) carries it as the sketch's shapeAxes.ax - the ↻ revolve's axis */
  function profileFor(c, o, S) {
    const r6 = (x) => Math.round(x * 1e6) / 1e6, org = add(c.plane.o, mul(c.plane.n, c.off || 0));
    let fr = S.frameOf(c.plane.n, org); const axes = {};
    if (o.axis) {   // a revolve: the frame's own Y IS the axis (origin on it) - a slanted axis rounded in the plane's frame left points a hair off it and OpenCascade's revolve failed
      const Dw = norm(add(mul(c.plane.u, o.axis.d[0]), mul(c.plane.w, o.axis.d[1]))), N = c.plane.n;
      fr = { o: planeToWorld(c, o.axis.o).map(r9), R: [norm(cross(Dw, N)), Dw, N.slice()], s: fr.s }; axes.ax = { o: [0, 0], d: [0, 1] };
    }
    const loc = (q) => { const p = S.toLocal(fr, planeToWorld(c, q)); return [o.axis && Math.abs(p[0]) < 1e-3 ? 0 : r6(p[0]), r6(p[1])]; };
    const outer = o.outer.map(loc), holes = o.holes.map((h) => h.map(loc));
    let A = 0; outer.forEach((a, i) => { const b = outer[(i + 1) % outer.length]; A += a[0] * b[1] - b[0] * a[1]; });
    const xs = outer.map((q) => q[0]), ys = outer.map((q) => q[1]);
    return { fr, sk: { from: "shape", shapeProfiles: [{ outer: S.loopSegs(outer), holes: holes.map((h) => S.loopSegs(h)), area: Math.abs(A / 2) }], shapeAxes: axes, box: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } } };
  }
  /* ---- 3.220.0: ↻ REVOLVE A HALF PROFILE (the lathe case - a vase, a bottle, a chess piece from ONE side picture) */
  const AXES = {
    mid: "│ Up through its middle (a whole side view)",
    left: "▏ Up along its left edge (a half profile drawn to the right)",
    across: "─ Across its middle (lying down)",
  };
  /** an outline (outlineOf) cut to the half on one side of the turning axis -> {outer, holes, axis: {o, d} (on the plane, m), dropped}
   * | {err}. The axis follows the PICTURE as shown (its turn): "mid" / "left" = upright through the shape's middle / along its left
   * edge, the right side kept; "across" = level through its middle, the top kept. A hole the axis crosses is dropped (counted). */
  function halfOf(c, o, kind) {
    if (!o || !o.outer || o.outer.length < 3) return { err: "no outline" };
    const an = (c.rot || 0) * Math.PI / 180, X = [Math.cos(an), Math.sin(an)], Y = [-Math.sin(an), Math.cos(an)];
    const to = (q) => { const dx = q[0] - c.cx, dy = q[1] - c.cy; return [dx * X[0] + dy * X[1], dx * Y[0] + dy * Y[1]]; };
    const back = (q) => [r9(c.cx + q[0] * X[0] + q[1] * Y[0]), r9(c.cy + q[0] * X[1] + q[1] * Y[1])];
    const k = kind === "across" ? 1 : 0, O = o.outer.map(to), vs = O.map((q) => q[k]), lo = Math.min(...vs), hi = Math.max(...vs);
    if (!(hi - lo > 1e-9)) return { err: "the outline has no width" };
    const a0 = kind === "left" ? lo : (lo + hi) / 2, eps = (hi - lo) * 1e-7, inn = (q) => q[k] >= a0 - eps;
    let tr = 0; O.forEach((q, i) => { if (inn(q) !== inn(O[(i + 1) % O.length])) tr++; });
    if (tr > 2) return { err: "the outline crosses the axis " + tr + " times - pick another axis, or a picture whose shape crosses it once at each end" };
    const cut = [];
    O.forEach((cur, i) => {
      const nx = O[(i + 1) % O.length], ci = inn(cur), ni = inn(nx);
      if (ci) cur[k] - a0 <= eps ? cut.push(k ? [cur[0], a0] : [a0, cur[1]]) : cut.push(cur.slice());       // a point on the axis sits ON it
      if (ci !== ni) { const t = (a0 - cur[k]) / (nx[k] - cur[k]), p = [cur[0] + t * (nx[0] - cur[0]), cur[1] + t * (nx[1] - cur[1])]; p[k] = a0; cut.push(p); }
    });
    const same = (a, b) => Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps;
    let Q = cut.filter((q, i) => !same(q, cut[(i + 1) % cut.length]));
    Q = Q.filter((q, j) => { const a = Q[(j - 1 + Q.length) % Q.length], b = Q[(j + 1) % Q.length]; return Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > eps * eps; });
    let A = 0; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; A += a[0] * b[1] - b[0] * a[1]; });
    if (Q.length < 3 || Math.abs(A) < eps * (hi - lo)) return { err: "nothing of the shape on the kept side of the axis" };
    let dropped = 0; const holes = [];
    (o.holes || []).forEach((h) => { const H = h.map(to); if (H.every((q) => q[k] > a0 + eps)) holes.push(h.map((q) => q.slice())); else dropped++; });
    const ao = back(k ? [0, a0] : [a0, 0]), ad = k ? X : Y;
    return { outer: Q.map(back), holes, axis: { o: ao, d: [r9(ad[0]), r9(ad[1])] }, dropped, crossings: tr };
  }
  /** the ↻ revolve of a half profile: a whole turn round its axis (the sketch's shapeAxes.ax) */
  const revolveFeat = (k, deg) => ({ type: "revolve", sketch: k, profiles: "all", angle: String(Math.max(1, Math.min(360, Math.abs(+deg) || 360))), axis: "ax", z: "0", mode: "new" });   // 3.235.0: + the angle
  /** what the 👁 preview / the build traces again only when it changed: the picture, its threshold, size, place, turn, flips */
  const traceKey = (c) => [c.src, c.thr, c.w, c.h, c.cx, c.cy, c.rot, c.flipH ? 1 : 0, c.flipV ? 1 : 0].join("|") + (c.ai ? "|ai" : "");   // 3.235.0: + ✨ AI clean
  /** the extrude of a canvas's profile: one canvas = D (mm) out along its normal; several = D through (both ways) */
  const extrudeFeat = (k, D, one) => ({ type: "extrude", sketch: k, profiles: "all", dist: String(Math.round(D * 1e6) / 1e6), dir: one ? "one" : "sym", dist2: "0", z: "0", mode: "new" });
  /** a point on the canvas's plane (m) -> the world */
  const planeToWorld = (c, q) => add(add(add(c.plane.o, mul(c.plane.u, q[0])), mul(c.plane.w, q[1])), mul(c.plane.n, c.off || 0));
  /** 3.235.0: an outline on a canvas (its plane, m) -> profiles in a surface sketch's plane W {o, X, Y} (mm) - straight down W's
   *  normal, so any canvas lying (about) parallel to it works; loops = S.loopSegs (ppsolid) */
  function surfProfiles(c, o, W, loopSegs) {
    const to = (q) => { const d = sub(planeToWorld(c, q), W.o); return [Math.round(dot(d, W.X) * 1e9) / 1e6, Math.round(dot(d, W.Y) * 1e9) / 1e6]; };
    const ar = (P) => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); };
    const outer = o.outer.map(to), holes = (o.holes || []).map((h) => h.map(to)).filter((h) => h.length >= 3);
    return [{ outer: loopSegs(outer), holes: holes.map((h) => loopSegs(h)), area: ar(outer) - holes.reduce((a, h) => a + ar(h), 0) }];
  }
  /** 3.235.0: a canvas plane from a surface sketch's frame W (the plane touching the face) */
  const facePlane = (W) => ({ o: W.o.slice(), u: W.X.slice(), w: W.Y.slice(), n: W.n.slice() });
  /** 3.235.0 ✨ the AI matte's mask (grey, white = the subject; W x H RGBA) made the picture's alpha -> a see-through picture's RGBA */
  function withMask(rgba, mask) { const out = new Uint8ClampedArray(rgba.length); for (let i = 0; i < rgba.length; i += 4) { out[i] = rgba[i]; out[i + 1] = rgba[i + 1]; out[i + 2] = rgba[i + 2]; out[i + 3] = Math.round((mask[i] + mask[i + 1] + mask[i + 2]) / 3 * (rgba[i + 3] / 255)); } return out; }
  const pure = { PX, PLANES, AXES, planeOf, clean, frameOf, toPlane, calibrate, realOf, onPicture, asPlaced, quad, maskOf, largest, traceLoops, rdp, outlineOf, planeToWorld, profileFor, extrudeFeat, halfOf, revolveFeat, traceKey, surfProfiles, facePlane, withMask };
  const doc = root.document;
  if (isNode || !doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; root.PPCanvas = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), G = () => root.PPGeo;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const U = { box: null, cur: null, cal: null, grp: null, tex: new Map(), pick: null, pendPick: null, tr: new Map(), done: new Map(), px: new Map(), prev: false, way: "ext", axis: "mid", angle: 360, cutBy: false, facePend: null, mx: new Map() };   // 3.235.0: + the turn's angle, ⊕ cut by the other views, a picture waiting for its face, the AI-cleaned pixels   // 3.220.0: + the traced outlines, the 👁 preview, the Way / Axis
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const list = (M) => (M && Array.isArray(M.canvases) ? M.canvases : []);
  const curOf = (M) => list(M).find((c) => c.id === U.cur) || null;
  function css() {
    if (doc.getElementById("ppCanvasCss")) return;
    const s = el("style"); s.id = "ppCanvasCss";
    s.textContent = "#ppCanvasBox{position:absolute;left:8px;top:8px;z-index:8;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:6px;font-size:11px;width:270px;max-height:calc(100% - 70px);overflow:auto;box-shadow:0 6px 20px #0008}"
      + "#ppCanvasBox .h{display:flex;justify-content:space-between;align-items:center;color:var(--tiger,#f59e2c);font-weight:600;margin-bottom:4px}#ppCanvasBox label{display:flex;gap:6px;align-items:center;margin:2px 0}"
      + "#ppCanvasBox label span{width:70px;opacity:.85}#ppCanvasBox input[type=text],#ppCanvasBox select{width:150px;font-size:11px}#ppCanvasBox .row{display:flex;flex-wrap:wrap;gap:3px;margin:4px 0}#ppCanvasBox button{font-size:11px;padding:2px 6px}#ppCanvasBox .pvinfo{opacity:.85;margin:2px 0 4px;line-height:1.35}";
    doc.head.appendChild(s);
  }
  /** one change = one ↶ step */
  function change(label, fn) {
    const st = ST(); if (!st || !st.M) return false;
    const before = P().snapshot(); const r = fn(st.M); if (r === false) return false;
    P().commit(label, before); st.dirty = true; draw(); paint(); if (root.PPOutline && root.PPOutline.paint) try { root.PPOutline.paint(); } catch (e) { /* fine */ } return true;
  }
  /* ---------------- the view: a picture on a quad per canvas (the "pp-canvas" group, drawn again after each rebuild) */
  function texOf(T, src) {
    if (U.tex.has(src)) return U.tex.get(src);
    const t = new T.TextureLoader().load(src, () => { const st = ST(); if (st && st.V) st.V.draw(); }, undefined, () => say("🖼 the canvas picture did not load: " + src));
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    U.tex.set(src, t); return t;
  }
  function draw() {
    const st = ST(), V = st && st.V; if (!V || !V.scene) return;
    const T = V.T || root.THREE; if (!T) return;
    if (U.grp) { U.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); V.scene.remove(U.grp); U.grp = null; }
    const L = list(st.M).filter((c) => !c.hidden); if (!L.length) { V.draw(); return; }
    const g = new T.Group(); g.name = "pp-canvas"; U.grp = g;
    L.forEach((c) => {
      const q = quad(c), geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute([].concat(...q.P), 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute([].concat(...q.uv), 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: texOf(T, c.src), transparent: true, opacity: c.op, side: T.DoubleSide, depthWrite: false, depthTest: !c.face, toneMapped: false }));   // 3.235.0: on a face = drawn over the solid
      m.renderOrder = c.face ? 3 : -1; m.userData.canvas = c.id; m.raycast = () => {};                     // never picked: the tools draw over it
      g.add(m);
      if (c.id === U.cur && U.box) {                                    // the picked one: its outline
        const ol = new T.BufferGeometry(); ol.setAttribute("position", new T.Float32BufferAttribute([].concat(...q.P, q.P[0]), 3));
        const ln = new T.Line(ol, new T.LineBasicMaterial({ color: 0xf59e2c, depthTest: false })); ln.raycast = () => {}; g.add(ln);
      }
    });
    if (U.prev && U.box) drawPreview(T, g, st.M);                       // 3.220.0: 👁 the traced outlines
    V.scene.add(g); V.draw();
  }
  /* ---------------- the box */
  function open() {
    const st = ST(), v = doc.getElementById("ppView"); if (!st || !st.M || !v) return false;
    css(); if (!U.box || !U.box.isConnected) { U.box = el("div"); U.box.id = "ppCanvasBox"; ["pointerdown", "wheel", "dblclick", "contextmenu"].forEach((t) => U.box.addEventListener(t, (e) => e.stopPropagation())); U.box.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); }); v.appendChild(U.box); }
    if (U.cur == null || !curOf(st.M)) { const L = list(st.M); U.cur = L.length ? L[L.length - 1].id : null; }
    paint(); draw(); return true;
  }
  function close() { stopCal(true); if (U.box) U.box.remove(); U.box = null; U.pick = null; draw(); }
  const isOpen = () => !!(U.box && U.box.isConnected);
  function paint() {
    const b = U.box, st = ST(); if (!b || !b.isConnected || !st || !st.M) return;
    b.textContent = "";
    const h = el("div", "h"); h.appendChild(el("span", "", "🖼 Canvases")); const x = el("button", "ghost", "✕"); x.type = "button"; x.title = "Close (the canvases stay)"; x.onclick = close; h.appendChild(x); b.appendChild(h);
    const L = list(st.M);
    const top = el("div", "row"), sel = el("select"); sel.dataset.k = "cur";
    L.forEach((c) => { const o = el("option", "", c.name + (c.hidden ? " (hidden)" : "")); o.value = String(c.id); if (c.id === U.cur) o.selected = true; sel.appendChild(o); });
    if (!L.length) { const o = el("option", "", "no canvas yet"); o.value = ""; sel.appendChild(o); }
    sel.onchange = () => { stopCal(true); U.cur = +sel.value || null; paint(); draw(); };
    const nb = el("button", "ghost", "＋ New"); nb.type = "button"; nb.title = "A picture on a plane"; nb.onclick = () => { stopCal(true); U.pick = U.pick ? null : { plane: "top" }; paint(); };
    top.appendChild(sel); top.appendChild(nb); b.appendChild(top);
    if (U.cal && !U.pick) { const cc = L.find((q) => q.id === U.cal.id); if (cc) { calForm(b, cc); return; } U.cal = null; drawCal(); }
    if (U.pick) { newForm(b); return; }
    const c = curOf(st.M); if (!c) { b.appendChild(el("div", "", "＋ New puts a picture on a plane (Top, Front, Right or the sketch plane) - then 📏 Calibrate it to its real size.")); return; }
    const row = (label, input, title) => { const r = el("label"); r.appendChild(el("span", "", label)); r.appendChild(input); if (title) r.title = title; b.appendChild(r); return input; };
    const lenIn = (label, k, title, pos) => {
      const i = el("input"); i.type = "text"; i.dataset.k = k; i.value = G().fmtLen(c[k]); i.disabled = c.lock;
      i.onchange = () => { const v = G().parseVcb(String(i.value).replace(/\s+/g, "")), val = v && v.vals.length ? v.vals[0] : NaN; if (!Number.isFinite(val) || (pos && !(val > 0))) { i.value = G().fmtLen(c[k]); return; } set(c.id, k === "w" ? { w: val, h: c.h * (val / c.w) } : { [k]: val }, "canvas " + k); };
      return row(label, i, title);
    };
    const nm = el("input"); nm.type = "text"; nm.value = c.name; nm.dataset.k = "name"; nm.onchange = () => set(c.id, { name: nm.value.trim().slice(0, 60) || c.name }, "canvas name"); row("Name", nm);
    lenIn("Width", "w", "the picture's width (its height follows) - or 📏 Calibrate it", true);
    lenIn("X", "cx", "its middle along the plane's X"); lenIn("Y", "cy", "its middle along the plane's Y (up on an upright plane)");
    const rt = el("input"); rt.type = "text"; rt.dataset.k = "rot"; rt.value = String(c.rot); rt.disabled = c.lock; rt.onchange = () => { const v = parseFloat(rt.value); if (Number.isFinite(v)) set(c.id, { rot: v }, "canvas turn"); else rt.value = String(c.rot); }; row("Turn (°)", rt);
    lenIn("Offset", "off", "moved along the plane's normal (a minus = behind it)");
    const op = el("input"); op.type = "range"; op.min = "5"; op.max = "100"; op.value = String(Math.round(c.op * 100)); op.dataset.k = "op"; op.onchange = () => set(c.id, { op: +op.value / 100 }, "canvas opacity"); row("Opacity", op);
    const acts = el("div", "row");
    const btn = (t, title, fn, dis) => { const x = el("button", "ghost", t); x.type = "button"; x.title = title; x.disabled = !!dis; x.onclick = fn; acts.appendChild(x); return x; };
    btn("📏 Calibrate", "Click two points on the picture, then type their real distance + Enter - it is scaled to that", () => startCal(c.id), c.lock).dataset.act = "cal";
    btn("⇋ Flip H", "Mirror it left - right", () => set(c.id, { flipH: !c.flipH }, "canvas flip"), c.lock);
    btn("⇵ Flip V", "Mirror it top - bottom", () => set(c.id, { flipV: !c.flipV }, "canvas flip"), c.lock);
    btn(c.hidden ? "👁 Show" : "👁 Hide", "Show / hide it", () => set(c.id, { hidden: !c.hidden }, "canvas shown", true));
    btn(c.lock ? "🔓 Unlock" : "🔒 Lock", "A locked canvas cannot be changed", () => set(c.id, { lock: !c.lock }, "canvas lock", true));
    btn("🗑", "Delete the canvas", () => remove(c.id));
    btn(c.ai ? "✨ AI clean: on" : "✨ AI clean", "Take the picture's background away with the AI matte before tracing (busy photos) - Select ▸ Subject's model", () => set(c.id, { ai: !c.ai }, "canvas AI clean", true)).dataset.act = "ai";
    b.appendChild(acts);
    const SF = root.PPSurf && root.PPSurf.state;                         // 3.235.0: drawing on a solid's surface - the outline goes into that sketch
    if (SF && SF.on) { const fr = el("div", "row"), tb = el("button", "", "✂ Trace into the face sketch"); tb.type = "button"; tb.dataset.act = "facetrace"; tb.title = "This canvas's outline laid on the surface you are drawing on (Project / Wrap) - then ✓ Finish: ⌧ Cut through, ⬇ Pocket, ▣ Deboss …"; tb.onclick = () => traceIntoSurf(c); fr.appendChild(tb); b.appendChild(fr); }
    if (c.face) b.appendChild(el("div", "pvinfo", "On a face" + (c.face.label ? " (" + c.face.label + ")" : "") + " - 📏 Calibrate it, then ✂ Trace into the face sketch (✏ Draw on it's bar has it too)."));
    // 3.219.0 (C2): 🧊 a model from the canvases shown - each picture's outline extruded through, the others INTERSECTED
    const mh = el("div", "h"); mh.appendChild(el("span", "", "🧊 A model from canvases")); b.appendChild(mh);
    const th = el("input"); th.type = "text"; th.dataset.k = "thr"; th.value = String(c.thr); th.onchange = () => { const v = parseFloat(th.value); if (v >= 1 && v <= 255) set(c.id, { thr: v }, "canvas threshold", true); else th.value = String(c.thr); };
    row("Threshold", th, "how different from the picture's border colour a pixel must be to count as the shape (1 - 255; a see-through picture: its opaque pixels)");
    // 3.220.0: the Way - ⬆ extrude / ⊕ intersect (3.219) or ↻ revolve a half profile round an axis (the lathe case)
    const wy = el("select"); wy.dataset.k = "way";
    [["ext", "⬆ Extrude · ⊕ intersect the views"], ["rev", "↻ Revolve (a turned shape)"]].forEach(([v, t]) => { const o = el("option", "", t); o.value = v; if ((U.way || "ext") === v) o.selected = true; wy.appendChild(o); });
    wy.onchange = () => { U.way = wy.value; paint(); draw(); };
    row("Way", wy, "⬆ each shown canvas's outline extruded (two or three: intersected - the three-view way) · ↻ the picked canvas's outline cut in half at the axis and turned a whole turn round it (a vase, a bottle, a chess piece)");
    if (U.way === "rev") {
      const ax = el("select"); ax.dataset.k = "axis";
      Object.keys(AXES).forEach((k) => { const o = el("option", "", AXES[k]); o.value = k; if ((U.axis || "mid") === k) o.selected = true; ax.appendChild(o); });
      ax.onchange = () => { U.axis = ax.value; paint(); draw(); };
      row("Axis", ax, "the line it turns round - follows the picture as shown (its turn); the shape's half on the right (or the top) of it is kept");
      const an = el("input"); an.type = "text"; an.dataset.k = "angle"; an.value = String(U.angle || 360); an.onchange = () => { const v = parseFloat(an.value); if (v > 0 && v <= 360) U.angle = v; an.value = String(U.angle); };
      row("Angle (°)", an, "how far it turns - 360 = a whole turn (3.235.0)");
      const cb = el("input"); cb.type = "checkbox"; cb.dataset.k = "cutby"; cb.checked = !!U.cutBy; cb.onchange = () => { U.cutBy = cb.checked; };
      row("⊕ Cut", cb, "cut the turned body by the OTHER shown canvases (each extruded through and intersected) - a top view trims it (3.235.0)");
    } else {
      const dp = el("input"); dp.type = "text"; dp.dataset.k = "depth"; if (U.depth == null || !U.depthSet) U.depth = Math.max(c.w, c.h) * 0.2;   // 3.542.0: follows the picture's size until typed
       dp.value = G().fmtLen(U.depth);
      dp.onchange = () => { const v = G().parseVcb(String(dp.value).replace(/\s+/g, "")); if (v && v.vals[0] > 0) { U.depth = v.vals[0]; U.depthSet = true; } dp.value = G().fmtLen(U.depth); };
      row("Depth", dp, "one canvas: how thick the model is (two or more: they cut each other through the whole model)");
    }
    const ma = el("div", "row"), mb = el("button", "", "🧊 Model from canvases"); mb.type = "button"; mb.dataset.act = "model";
    mb.title = U.way === "rev" ? "The picked canvas's outline (shown), cut in half at the Axis and turned a whole turn round it - a 🧊 solid with its ↻ step in the timeline"
      : "Each shown canvas's outline (the biggest shape, its holes) becomes a profile: one canvas = extruded to the Depth; two or three on different planes = each extruded through and INTERSECTED (the three-view way) - a 🧊 solid with its steps in the timeline";
    mb.onclick = () => model(); ma.appendChild(mb);
    const pv = el("button", "ghost", U.prev ? "👁 Outline: on" : "👁 Outline"); pv.type = "button"; pv.dataset.act = "prev";
    pv.title = "Show the traced outline on each shown canvas before building (orange = the shape, blue = its holes; ↻ the kept half + the axis dashed) - change the Threshold until it fits";
    pv.onclick = () => { U.prev = !U.prev; paint(); draw(); }; ma.appendChild(pv);
    b.appendChild(ma);
    if (U.prev) { const info = el("div", "pvinfo"); info.dataset.k = "previnfo"; info.textContent = previewWords(st.M); b.appendChild(info); }
  }
  function set(id, patch, label, evenLocked) {
    return change(label, (M) => { const c = list(M).find((q) => q.id === id); if (!c || (c.lock && !evenLocked)) return false; Object.assign(c, patch); });
  }
  function newForm(b) {
    const st = ST(), f = el("div");
    const r = el("label"), s = el("select"); r.appendChild(el("span", "", "Plane")); r.appendChild(s); s.dataset.k = "plane";
    Object.keys(PLANES).forEach((k) => { const o = el("option", "", PLANES[k].name); o.value = k; s.appendChild(o); });
    const sp = root.PPSketchPlane && root.PPSketchPlane.get ? root.PPSketchPlane.get() : null; if (sp) { const o = el("option", "", "The sketch plane"); o.value = "sketch"; s.appendChild(o); }
    if (((st.M && st.M.solids) || []).length) { const o = el("option", "", "On a solid's face (click it)"); o.value = "face"; s.appendChild(o); }   // 3.235.0
    s.value = U.pick.plane; s.onchange = () => { U.pick.plane = s.value; };
    f.appendChild(r);
    const host = el("div"); f.appendChild(host); b.appendChild(f);
    if (root.H3PicPick && root.H3PicPick.mount) root.H3PicPick.mount(host, { title: "The picture", onPick: (p) => { U.pendPick = p; } });
    else host.appendChild(el("div", "", "the picture picker (pppicpick.js) did not load"));
    const row = el("div", "row"), ok = el("button", "", "✓ Place"); ok.type = "button"; ok.dataset.act = "place";
    ok.onclick = () => { const p = U.pendPick; if (!p) { say("🖼 pick a picture first"); return; } place(p, U.pick.plane); };
    const no = el("button", "ghost", "✕"); no.type = "button"; no.onclick = () => { U.pick = null; paint(); };
    row.appendChild(ok); row.appendChild(no); b.appendChild(row);
  }
  /** a picked picture -> its URL (a picture from this computer saved into the project first) */
  function srcOf(p) {
    if (p && p.where === "output") return Promise.resolve("/outputs/" + encodeURIComponent(p.name));
    if (p && p.where === "images") return Promise.resolve("/passets/images/" + encodeURIComponent(p.name));
    if (p && p.url) return Promise.resolve(p.url);
    if (p && p.blob && root.H3PicPick && root.H3PicPick.toProject) return root.H3PicPick.toProject(p).then(srcOf);
    return Promise.reject(new Error("that picture cannot be used"));
  }
  /** a canvas made: src (a URL), the plane kind -> its id (one step) */
  function addCanvas(src, kind, opts) {
    const o = opts || {}, st = ST(); if (!st || !st.M) return Promise.resolve(null);
    return new Promise((ok) => { const im = new Image(); im.onload = () => ok([im.naturalWidth || 100, im.naturalHeight || 100]); im.onerror = () => ok([100, 100]); im.src = src; }).then(([pw, ph]) => {
      let id = null;
      change("canvas add", (M) => {
        const sp = kind === "sketch" && root.PPSketchPlane && root.PPSketchPlane.get ? root.PPSketchPlane.get() : null;
        const plane = o.plane ? o.plane : sp ? planeOf(null, sp.n, sp.p || sp.o) : planeOf(PLANES[kind] ? kind : "top");
        id = M.n++; const n = list(M).length + 1;
        (M.canvases = M.canvases || []).push(clean({ id, name: o.name || "Canvas " + n, src, plane, w: (o.w || pw / PX), h: (o.w ? o.w * ph / pw : ph / PX), cx: 0, cy: kind === "front" || kind === "right" ? (o.w ? o.w * ph / pw : ph / PX) / 2 : 0, op: kind === "face" ? 0.85 : 0.6, face: o.face, off: kind === "face" ? 0.0002 : 0 }));
      });
      U.cur = id; U.pick = null; U.pendPick = null; if (U.box) paint();
      if (kind !== "face") say("🖼 a canvas on the " + (PLANES[kind] ? PLANES[kind].name : "sketch plane") + " - 📏 Calibrate it: two points on it + their real distance");
      return id;
    });
  }
  function place(p, kind) {
    if (kind === "face") return startFace(p);                          // 3.235.0: click the face first
    return srcOf(p).then((src) => addCanvas(src, kind)).catch((e) => say("🖼 " + (e.message || e)));
  }
  /* ---------------- 3.235.0: 🖼 a picture on a solid's face */
  function startFace(p) {
    const st = ST(), L = (st && st.M && st.M.solids) || [], SO = root.PPSolid, so = L.find((x) => SO && SO.state && x.id === SO.state.sid) || L[L.length - 1];
    if (!so || !root.PPBrep) { say("🖼 no solid to put it on"); return Promise.resolve(null); }
    U.facePend = p; U.pick = null; paint();
    root.PPBrep.start(so.id, "face", "draw"); say("🖼 click the face of " + so.name + " where the picture should sit");
    return Promise.resolve(null);
  }
  /** ppsurf.js tells: drawing on a surface began - a picture waiting for its face is put there */
  function onSurfStart(SS) { const p = U.facePend; if (!p) return; U.facePend = null; placeOnFace(p, SS); }
  /** the picture on the plane touching the face (the surface sketch's frame) -> Promise<canvas id> */
  function placeOnFace(p, SS) {
    const W = SS && SS.W; if (!W) return Promise.resolve(null);
    return srcOf(p).then((src) => addCanvas(src, "face", { plane: facePlane(W), face: { sid: SS.sid, label: SS.label || "" }, w: Math.max(0.01, (SS.span || 0.25) * 0.4), name: "On " + String(SS.label || "a face").replace(/^the surface of /, "") }))
      .then((id) => { if (id != null) { if (!isOpen()) open(); if (root.PPSurf && root.PPSurf.bar) root.PPSurf.bar(); say("🖼 the picture lies on the face - 📏 Calibrate it (two points + their real size), move it, then ✂ Trace into the face sketch"); } return id; })
      .catch((e) => say("🖼 " + (e.message || e)));
  }
  /** its outline laid on the surface being drawn on (ppsurf SS.texts - shown at once, used by ✓ Finish) */
  function traceIntoSurf(c) {
    const SF = root.PPSurf, SS = SF && SF.state, S = root.PPSolid; if (!SS || !SS.on || !S) { say("✂ start ✏ Draw on it on the solid first (or ＋ New ▸ On a solid's face)"); return Promise.resolve(false); }
    say("✂ tracing " + c.name + "…");
    return traced(c).then((o) => {
      if (!o || o.outer.length < 3) { say("✂ no outline found on " + c.name + " - change the Threshold, or ✨ AI clean"); return false; }
      SS.texts.push({ text: c.name, pic: c.id, profiles: surfProfiles(c, o, SS.W, S.loopSegs) }); SS.tform = false;
      if (SF.overlay) SF.overlay(); if (SF.bar) SF.bar();
      say("✂ " + c.name + "'s outline is laid on the face (orange) - ✓ Finish, then Use ⌧ Cut through / ⬇ Pocket / ▣ Deboss (a clock's cut-out)");
      return true;
    });
  }
  function remove(id) { change("canvas delete", (M) => { M.canvases = list(M).filter((q) => q.id !== id); if (!M.canvases.length) delete M.canvases; }); if (U.cur === id) U.cur = null; if (isOpen()) open(); }
  function pickCanvas(id) { U.cur = id; U.pick = null; if (!isOpen()) open(); else { paint(); draw(); } }
  /* ---------------- 📏 Calibrate: two clicks on the canvas's plane, then the Measurements box */
  const UKEY = "h3.pp.calunit";
  function unit() { try { const u = root.localStorage.getItem(UKEY); return UNIT[u] ? u : "m"; } catch (e) { return "m"; } }
  function startCal(id) { U.cal = { id, p: [], text: "" }; U.pick = null; paint(); drawCal(); say("📏 click the first point on the picture (Esc cancels)"); }
  function stopCal(quiet) { if (!U.cal) return; U.cal = null; drawCal(); if (!quiet) say("📏 calibrate cancelled"); paint(); }
  /** 3.542.0: the box while calibrating - which point is next, then the distance */
  function calForm(b, c) {
    const C = U.cal, f = el("div"); f.dataset.k = "calform"; b.appendChild(f);
    f.appendChild(el("div", "h", "📏 Calibrate " + c.name));
    if (C.p.length < 2) f.appendChild(el("div", "pvinfo", C.p.length ? "Now click the second point." : "Click two points on the picture you know the distance between - far apart is more exact. Zoom in with the wheel."));
    else {
      const r = el("label"), i = el("input"), u = el("select"), info = el("div", "pvinfo"); r.appendChild(el("span", "", "Real distance")); r.appendChild(i); r.appendChild(u); f.appendChild(r); f.appendChild(info);
      i.type = "text"; i.dataset.k = "calreal"; i.autocomplete = "off"; i.style.width = "96px"; i.value = C.text || ""; u.dataset.k = "calunit"; u.style.width = "52px"; u.title = "The unit of a plain number (30mm, 1.5m, 12in, 5'6\" can be typed too)";
      ["mm", "cm", "m", "in", "ft"].forEach((k) => { const o = el("option", "", k); o.value = k; if (k === unit()) o.selected = true; u.appendChild(o); });
      const tell = () => { C.text = i.value; const v = realOf(i.value, u.value), d = v > 0 ? calibrate(c, C.p[0], C.p[1], v) : null; info.textContent = d ? "The picture becomes " + G().fmtLen(d.w) + " wide, " + G().fmtLen(d.h) + " high." : i.value.trim() ? "Type a length: 30mm, 1.5m, 12in" : "The distance between the two points."; ok.disabled = !d; };
      i.oninput = tell; u.onchange = () => { try { root.localStorage.setItem(UKEY, u.value); } catch (e) { /* fine */ } tell(); i.focus(); };
      i.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); calDone(realOf(i.value, u.value)); } };
      const row = el("div", "row"), ok = el("button", "", "✓ Calibrate"), again = el("button", "ghost", "↶ Points again"); ok.type = again.type = "button"; ok.dataset.act = "calok"; again.dataset.act = "calagain";
      ok.onclick = () => calDone(realOf(i.value, u.value)); again.onclick = () => startCal(c.id); row.appendChild(ok); row.appendChild(again); f.appendChild(row); tell();
      root.setTimeout(() => { if (U.cal === C && i.isConnected) i.focus({ preventScroll: true }); }, 0);
    }
    const x = el("button", "ghost", "✕ Cancel"); x.type = "button"; x.dataset.act = "calcancel"; x.onclick = () => stopCal(); f.appendChild(x);
  }
  /** 3.542.0: the points clicked and the line between them (to the pointer until the second one) - over everything, never picked */
  function drawCal() {
    const st = ST(), V = st && st.V, T = V && (V.T || root.THREE); if (!T || !V.scene) return;
    if (U.calG) { U.calG.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); V.scene.remove(U.calG); U.calG = null; }
    const C = U.cal, c = C && list(st.M).find((q) => q.id === C.id);
    if (c && C.p.length) {
      const g = new T.Group(), F = frameOf(c), at = (p) => add(add(add(c.plane.o, mul(c.plane.u, p[0])), mul(c.plane.w, p[1])), mul(F.n, c.off || 0)); g.name = "pp-cal"; U.calG = g;
      const pts = C.p.concat(C.p.length < 2 && C.hov ? [C.hov] : []).map(at), geo = (L) => { const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute([].concat(...L), 3)); return q; };
      const put = (o, n) => { o.renderOrder = 20 + n; o.raycast = () => {}; o.frustumCulled = false; g.add(o); };
      if (pts.length > 1) put(new T.Line(geo(pts), new T.LineBasicMaterial({ color: 0xf59e2c, depthTest: false, transparent: true })), 0);
      put(new T.Points(geo(C.p.map(at)), new T.PointsMaterial({ color: 0x000000, size: 13, sizeAttenuation: false, depthTest: false, transparent: true })), 1);
      put(new T.Points(geo(C.p.map(at)), new T.PointsMaterial({ color: 0xf59e2c, size: 9, sizeAttenuation: false, depthTest: false, transparent: true })), 2);
      V.scene.add(g);
    }
    V.draw();
  }
  /** the shown pictures' box (world) | null */
  function boxOf(L) { const P = [].concat(...L.map((c) => quad(c).P)); return P.length ? { min: [0, 1, 2].map((k) => Math.min(...P.map((q) => q[k]))), max: [0, 1, 2].map((k) => Math.max(...P.map((q) => q[k]))) } : null; }
  /** a picture that went out of the view or became a speck is brought into it */
  function bringIn(c) {
    const V = ST().V, R = V.canvas.getBoundingClientRect(), S = quad(c).P.map((q) => V.screen(q)); if (!S.every(Boolean)) return;
    const X = S.map((s) => s[0]), Y = S.map((s) => s[1]), w = Math.max(...X) - Math.min(...X), h = Math.max(...Y) - Math.min(...Y);
    const seen = S.every((s) => s[0] > -0.1 * R.width && s[0] < 1.1 * R.width && s[1] > -0.1 * R.height && s[1] < 1.1 * R.height && s[2] < 1), big = Math.max(w / R.width, h / R.height) > 0.25;
    if (!(seen && big) && V.frameBox) V.frameBox(Object.assign({ least: 0.02 }, boxOf([c])));
  }
  function hitPlane(c, ev) {
    const st = ST(), r = st.V.ray(ev), n = c.plane.n, F = frameOf(c), den = dot(n, r.d); if (Math.abs(den) < 1e-9) return null;
    const t = dot(sub(F.o, r.o), n) / den; if (!(t > 0)) return null;
    return toPlane(c, add(r.o, mul(r.d, t)));
  }
  function calVcb(text) {
    const st = ST(), C = U.cal; if (!C || C.p.length < 2) return false;
    return calDone(realOf(text, "m"));                                   // the Measurements box: a plain number is metres there, always
  }
  function calDone(real) {
    const st = ST(), C = U.cal; if (!C || C.p.length < 2) return false;
    const c = list(st.M).find((q) => q.id === C.id); if (!c) { stopCal(true); return false; }
    const r = calibrate(c, C.p[0], C.p[1], real); if (!r) { say("📏 type a length: 30mm, 1.5m, 12in"); return true; }
    if (asPlaced(c)) { r.cx = 0; r.cy = r9(c.cy * r.k); }                 // not moved since ＋ New: it stays at the origin, on the ground (a 6 cm part hung 1.5 m up)
    U.cal = null; drawCal(); set(c.id, { w: r.w, h: r.h, cx: r.cx, cy: r.cy }, "canvas calibrate");
    const now = list(ST().M).find((q) => q.id === c.id); if (now) bringIn(now);
    if (ST().V.canvas.focus) ST().V.canvas.focus({ preventScroll: true });
    say("📏 calibrated - those two points are " + G().fmtLen(real) + " apart now (× " + (+r.k.toFixed(4)) + ")");
    return true;
  }
  /* ---------------- 3.220.0: the traced outlines kept (by traceKey) - the 👁 preview and the build share them */
  /** a canvas's outline (outlineOf) -> Promise<{outer, holes} | null>; traced again only when its picture / threshold / place changed */
  function traced(c) {
    const k = traceKey(c); if (U.tr.has(k)) return U.tr.get(k);
    if (U.tr.size > 40) { U.tr.clear(); U.done.clear(); }
    const pr = (c.ai ? cleanPixels(c.src) : pixelsOf(c.src)).then((px) => outlineOf(c, px.rgba, px.W, px.H, c.thr, 1)).catch(() => null);
    U.tr.set(k, pr); pr.then((o) => { U.done.set(k, o); });
    return pr;
  }
  /** the canvas the ↻ revolve uses: the picked one if shown, else the first shown */
  const revCanvas = (M) => { const L = list(M).filter((c) => !c.hidden), c = curOf(M); return c && !c.hidden ? c : L[0] || null; };
  /** what the 👁 preview says under the button (from the outlines already traced) */
  function previewWords(M) {
    const L = U.way === "rev" ? [revCanvas(M)].filter(Boolean) : list(M).filter((c) => !c.hidden); if (!L.length) return "no canvas shown";
    return L.map((c) => {
      const k = traceKey(c); if (!U.done.has(k)) return c.name + ": tracing…";
      const o = U.done.get(k); if (!o) return c.name + ": no outline - change the Threshold";
      if (U.way !== "rev") return c.name + ": " + o.outer.length + " corners" + (o.holes.length ? ", " + o.holes.length + " hole" + (o.holes.length > 1 ? "s" : "") : "");
      const h = halfOf(c, o, U.axis || "mid"); if (h.err) return c.name + ": " + h.err;
      return c.name + ": the half - " + h.outer.length + " corners" + (h.holes.length ? ", " + h.holes.length + " hole" + (h.holes.length > 1 ? "s" : "") : "") + (h.dropped ? " (" + h.dropped + " hole" + (h.dropped > 1 ? "s" : "") + " on the axis left out)" : "");
    }).join(" · ");
  }
  /** the 👁 preview's lines in the "pp-canvas" group: the outline (orange), holes (blue); ↻ the kept half + the axis (dashed) */
  function drawPreview(T, g, M) {
    const L = U.way === "rev" ? [revCanvas(M)].filter(Boolean) : list(M).filter((c) => !c.hidden);
    const lift = (c, q) => { const p = planeToWorld(c, q); return add(p, mul(c.plane.n, 0.002)); };
    const fill = (c, outer, holes) => {   // the kept shape filled see-through: plain to see over any picture
      const sh = new T.Shape(outer.map((q) => new T.Vector2(q[0], q[1]))); holes.forEach((h) => sh.holes.push(new T.Path(h.map((q) => new T.Vector2(q[0], q[1])))));
      const geo = new T.ShapeGeometry(sh), pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const w = lift(c, [pos.getX(i), pos.getY(i)]); pos.setXYZ(i, w[0], w[1], w[2]); }
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xff8a00, transparent: true, opacity: 0.35, side: T.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false }));
      m.renderOrder = 4; m.raycast = () => {}; m.userData.prev = true; m.userData.fill = true; g.add(m);
    };
    const loop = (c, pts, col, closed) => { const P = pts.map((q) => lift(c, q)); if (closed) P.push(P[0]); const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute([].concat(...P), 3)); const ln = new T.Line(geo, new T.LineBasicMaterial({ color: col, depthTest: false })); ln.renderOrder = 5; ln.raycast = () => {}; ln.userData.prev = true; g.add(ln); return ln; };
    L.forEach((c) => {
      const k = traceKey(c);
      if (!U.done.has(k)) { traced(c).then(() => { draw(); if (isOpen() && !U.pick) paint(); }); return; }
      const o = U.done.get(k); if (!o) return;
      if (U.way !== "rev") { fill(c, o.outer, o.holes); loop(c, o.outer, 0xff8a00, true); o.holes.forEach((h) => loop(c, h, 0x38bdf8, true)); return; }
      const h = halfOf(c, o, U.axis || "mid"); if (h.err) { loop(c, o.outer, 0xef4444, true); return; }
      fill(c, h.outer, h.holes); loop(c, h.outer, 0xff8a00, true); h.holes.forEach((x) => loop(c, x, 0x38bdf8, true));
      const ext = Math.max(c.w, c.h) * 0.6, a = [h.axis.o[0] - h.axis.d[0] * ext, h.axis.o[1] - h.axis.d[1] * ext], b2 = [h.axis.o[0] + h.axis.d[0] * ext, h.axis.o[1] + h.axis.d[1] * ext];
      const ax = loop(c, [a, b2], 0xf59e2c, false); ax.material.dispose(); ax.material = new T.LineDashedMaterial({ color: 0xf59e2c, dashSize: ext / 20, gapSize: ext / 30, depthTest: false }); ax.computeLineDistances(); ax.userData.axis = true;
    });
  }
  /** a picture's pixels (at most 400 px a side) -> {rgba, W, H} (kept per picture) */
  function pixelsOf(src) {
    if (U.px.has(src)) return U.px.get(src);
    if (U.px.size > 12) U.px.clear();
    const pr = pixelsLoad(src); U.px.set(src, pr); pr.catch(() => U.px.delete(src)); return pr;
  }
  /** 3.235.0 ✨ the picture with its background taken away by the AI matte (POST /api/subject/matte - lib/subjectMatte.js) -> {rgba, W, H};
   *  not installed / failed = the plain picture (and why, in words) */
  function cleanPixels(src) {
    if (U.mx.has(src)) return U.mx.get(src);
    const pr = pixelsOf(src).then((px) => {
      const cv = doc.createElement("canvas"); cv.width = px.W; cv.height = px.H; const g = cv.getContext("2d"); g.putImageData(new ImageData(new Uint8ClampedArray(px.rgba), px.W, px.H), 0, 0);
      return new Promise((ok) => cv.toBlob(ok, "image/png")).then((blob) => root.fetch("/api/subject/matte" + (root.H3MatteFake ? "?fake=1" : ""), { method: "POST", body: blob }))
        .then((r) => (r.ok ? r.blob() : r.json().then((j) => { throw new Error((j && j.error) || "the AI matte failed"); })))
        .then((mb) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("the AI matte's mask did not load")); im.src = URL.createObjectURL(mb); }))
        .then((im) => { const c2 = doc.createElement("canvas"); c2.width = px.W; c2.height = px.H; const g2 = c2.getContext("2d"); g2.drawImage(im, 0, 0, px.W, px.H); return { rgba: withMask(px.rgba, g2.getImageData(0, 0, px.W, px.H).data), W: px.W, H: px.H }; })
        .catch((e) => { say("✨ " + (e.message || e) + " - traced without it (Image editor ▸ Select ▸ Subject Settings… ⬇ Install puts the AI matte in)"); U.mx.delete(src); return px; });
    });
    U.mx.set(src, pr); return pr;
  }
  function pixelsLoad(src) {
    return new Promise((ok, no) => {
      const im = new Image(); im.crossOrigin = "anonymous";
      im.onload = () => { const k = Math.min(1, 400 / Math.max(im.naturalWidth, im.naturalHeight)), W = Math.max(2, Math.round(im.naturalWidth * k)), H = Math.max(2, Math.round(im.naturalHeight * k));
        const cv = doc.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.drawImage(im, 0, 0, W, H); ok({ rgba: g.getImageData(0, 0, W, H).data, W, H }); };
      im.onerror = () => no(new Error("the picture did not load")); im.src = src;
    });
  }
  /** C2: the shown canvases -> one 🧊 solid (the first extruded, the others intersected with it) -> Promise<solid id | null> */
  function model() {
    const st = ST(), S = root.PPSolid, B = root.Body3D; if (!st || !st.M || !S || !B) return Promise.resolve(null);
    const L = list(st.M).filter((c) => !c.hidden); if (!L.length) { say("🧊 no canvas shown"); return Promise.resolve(null); }
    if (U.way === "rev") return revolveModel(revCanvas(st.M));
    say("🧊 tracing " + L.length + " canvas" + (L.length > 1 ? "es" : "") + "…");
    return Promise.all(L.map((c) => traced(c).then((o) => ({ c, o })))).then((R) => {
      const ok = R.filter((r) => r.o && r.o.outer.length >= 3);
      if (!ok.length) { say("🧊 no outline found - raise or lower the Threshold, or use a picture with a plain / see-through background"); return null; }
      const span = Math.max(...ok.map((r) => Math.max(r.c.w, r.c.h, Math.abs(r.c.cx) * 2 + r.c.w, Math.abs(r.c.cy) * 2 + r.c.h)));
      const one = ok.length === 1, D = (one ? U.depth || span * 0.2 : span * 2) * 1000;
      const prof = (r) => profileFor(r.c, r.o, S), feat = (k) => extrudeFeat(k, D, one), r6 = (x) => Math.round(x * 1e6) / 1e6; void r6;
      const P0 = prof(ok[0]);
      return S.create({ name: "From canvases", sk: { c0: P0.sk }, fr: P0.fr, feat: feat("c0") }).then((sid) => {
        if (sid == null) return null;
        return cutWith(sid, ok.slice(1), D, 1).then((good) => { say(good ? "🧊 a solid from " + ok.length + " canvas" + (ok.length > 1 ? "es (each one's outline cuts the others - the three-view way)" : " - extruded " + G().fmtLen(D / 1000)) + " · its steps are in the timeline" : "🧊 " + (S.state.err || "the canvases' outlines did not meet")); if (good) { U.prev = false; draw(); paint(); } return sid; });
      });
    });
  }
  /** each canvas's outline extruded THROUGH (D mm, both ways) and INTERSECTED with solid sid, one step each -> Promise<bool> */
  function cutWith(sid, rows, D, k0) {
    const S = root.PPSolid, B = root.Body3D; let chain = Promise.resolve(true);
    rows.forEach((r, i) => {
      chain = chain.then((good) => {
        if (!good) return false;
        const so = S.solidOf(ST().M, sid); if (!so) return false;
        const p = profileFor(r.c, r.o, S), k = "c" + (k0 + i);
        return S.addFeat(sid, { type: "combine", mode: "intersect", name: "Canvas " + r.c.name, tool: { params: [], features: [B.normFeature(Object.assign({ id: "fc" + Date.now().toString(36) + i }, extrudeFeat(k, D, false), { name: "Extrude " + r.c.name }))], snap: { [k]: p.sk } }, steps: S.stepsOf(p.fr, so.fr) });
      });
    });
    return chain;
  }
  /** 3.220.0: ↻ one canvas's outline cut in half at the Axis, turned a whole turn -> Promise<solid id | null> */
  function revolveModel(c) {
    const S = root.PPSolid; if (!c) { say("🧊 no canvas shown"); return Promise.resolve(null); }
    say("🧊 tracing " + c.name + "…");
    return traced(c).then((o) => {
      if (!o || o.outer.length < 3) { say("🧊 no outline found on " + c.name + " - raise or lower the Threshold, or use a picture with a plain / see-through background"); return null; }
      const h = halfOf(c, o, U.axis || "mid"); if (h.err) { say("↻ " + h.err); return null; }
      const P = profileFor(c, h, S);
      const deg = U.angle || 360;
      return S.create({ name: "From " + c.name + " (turned)", sk: { c0: P.sk }, fr: P.fr, feat: revolveFeat("c0", deg) }).then((sid) => {
        if (sid == null) { say("↻ " + (S.state.err || "the turn did not build")); return null; }
        const others = U.cutBy ? list(ST().M).filter((x) => !x.hidden && x.id !== c.id) : [];
        const done = (good, n) => { say((good ? "↻ a turned solid from " + c.name + (deg < 360 ? " (" + deg + "°)" : "") + " - its half outline round the axis" + (h.dropped ? " (" + h.dropped + " hole" + (h.dropped > 1 ? "s" : "") + " on the axis left out)" : "") + (n ? " · cut by " + n + " other view" + (n > 1 ? "s" : "") : "") : "↻ " + (S.state.err || "the other views did not meet the turned body")) + " · its steps are in the timeline"); U.prev = false; draw(); paint(); return sid; };
        if (!others.length) return done(true, 0);
        return Promise.all(others.map((x) => traced(x).then((ox) => ({ c: x, o: ox })))).then((R) => {
          const ok = R.filter((r) => r.o && r.o.outer.length >= 3); if (!ok.length) return done(true, 0);
          const span = Math.max(c.w, c.h, ...ok.map((r) => Math.max(r.c.w, r.c.h, Math.abs(r.c.cx) * 2 + r.c.w, Math.abs(r.c.cy) * 2 + r.c.h))) * 2000;
          return cutWith(sid, ok, span, 1).then((good) => done(good, ok.length));
        });
      });
    });
  }
  function install() {
    const st = ST(); if (!st || !st.V || !st.V.canvas || !st.V.hooks) { root.setTimeout(install, 500); return; }
    if (st.V.ppCanvas) return; st.V.ppCanvas = true;
    (st.V.moreBoxes = st.V.moreBoxes || []).push(() => { const s = ST(); return s && s.M ? boxOf(list(s.M).filter((c) => !c.hidden)) : null; });   // 3.542.0: ⤢ Zoom extents and the views reach the pictures
    st.V.hooks.push(() => { clearTimeout(U.ht); U.ht = setTimeout(() => { draw(); drawCal(); if (isOpen() && !U.pick) paint(); }, 0); });   // after every rebuild (an undo, another model opened)
    const sc = doc.getElementById("ppScene");
    if (sc && !doc.getElementById("ppCanvasBtn")) { const b = el("button", "ghost gbtn", "🖼 Canvas"); b.id = "ppCanvasBtn"; b.type = "button"; b.title = "🖼 Canvases: reference pictures on planes (Top / Front / Right), calibrated to real size - like Fusion's"; b.onclick = () => (isOpen() ? close() : open()); sc.insertAdjacentElement("afterend", b); }
    // 📏 the two calibrate clicks (before the tools) + Enter in the Measurements box
    root.addEventListener("pointerdown", (ev) => {
      const s = ST(); if (!U.cal || !s || !s.V || ev.target !== s.V.canvas || ev.button !== 0) return;
      const c = list(s.M).find((q) => q.id === U.cal.id); if (!c) { stopCal(true); return; }
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (U.cal.p.length >= 2) { say("📏 both points are set - type their real distance (↶ Points again picks new ones)"); paint(); return; }   // a third click used to be taken and ignored
      const q = hitPlane(c, ev); if (!q || !onPicture(c, q)) { say("📏 click on the picture itself"); return; }
      if (U.cal.p.length && !(Math.hypot(q[0] - U.cal.p[0][0], q[1] - U.cal.p[0][1]) > 1e-6)) { say("📏 the second point is on the first one - click another spot"); return; }
      U.cal.p.push(q); U.cal.hov = null; if (!isOpen()) open(); else paint(); drawCal();
      say(U.cal.p.length < 2 ? "📏 now the second point" : "📏 type the real distance between them + Enter");
    }, true);
    root.addEventListener("pointermove", (ev) => {                       // 3.542.0: the line to the pointer
      const s = ST(), C = U.cal; if (!C || C.p.length !== 1 || !s || !s.V || ev.target !== s.V.canvas || C.raf) return;
      C.raf = root.requestAnimationFrame(() => { C.raf = 0; if (U.cal !== C || C.p.length !== 1) return; const c = list(s.M).find((q) => q.id === C.id); if (c) { C.hov = hitPlane(c, ev); drawCal(); } });
    }, true);
    ["pointerup", "click"].forEach((t) => root.addEventListener(t, (ev) => { const s = ST(); if (U.cal && s && s.V && ev.target === s.V.canvas && ev.button === 0) ev.stopImmediatePropagation(); }, true));
    root.addEventListener("keydown", (ev) => {
      if (!U.cal) return;
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); stopCal(); return; }
      if (ev.key === "Enter" && ev.target && ev.target.id === "ppVcb" && U.cal.p.length >= 2) { ev.preventDefault(); ev.stopImmediatePropagation(); calVcb(ev.target.value); ev.target.value = ""; }
    }, true);
    draw();
  }
  root.PPCanvas = Object.assign({}, pure, { state: U, open, close, isOpen, add: addCanvas, place, model, revolveModel, traced, previewWords, pixelsOf, set, draw, paint, startCal, stopCal, calVcb, calDone, bringIn, hitPlane, placeOnFace, traceIntoSurf, onSurfStart, startFace, cleanPixels, remove, pickCanvas });
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", install); else root.setTimeout(install, 0);
})(typeof window !== "undefined" ? window : globalThis);
