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
 * 3.77.0 (Tim: "when user clicks selects a layer and right clicks, add filters->vanishing point to the context menu, that
 * will be the layer the vanishing point applies to. multiple vanishing points can be added. how do i take the vanishing
 * point around corners or curves"): right-click ▸ Filters ▸ Vanishing Point… (flt.vanishlayer) = V.target: Apply paints
 * onto it (E.pxOp; Into: a new layer too), the stamp samples it. Edit Plane: an edge's ◆ - drag = move the edge,
 * Ctrl+drag = TEAR OFF a plane joined along it (tearQuad); planes sharing two corners are joined (sharedEdge): a corner /
 * edge moves on all of them, a plane moves its group; a placed picture is drawn on every joined plane, unfolded across
 * each fold (reach + foldT - a similarity, mirrored when needed). ⌒ Curve… = curveStrips: joined strips with sizes of
 * their own (p.W / p.H: planeOf(q, W, H)). Pure (Node: scripts/test-ie37700.js): sharedEdge, foldT, tearQuad, curveStrips.
 * 3.78.0 (Tim: "can we make some vanishing point presets like cylinder,sphere and cube. allow user to rescale them or click a
 * plane and drag it to resize. and click a layer to apply the vanishing point to the layer, but user can move the layer
 * inside the vanishing point constraint"): + Preset (presetPlanes - cube 3 faces, cylinder 10 round strips, sphere 24
 * patches; joined planes); the picked plane's group box - its corners or Alt+drag a plane = "gscale" (W / H scaled too);
 * in Place a click on a layer (E.setActive wrapped) = place(L) with it.own: the layer hidden meanwhile, Apply replaces its
 * pixels (E.docOp); onItemPlane = the pointer read on whichever joined plane, carried back over the folds (drag / hit).
 * Pure (Node: scripts/test-ie36800.js): quadOk, planeOf, toPlane, toPic, gridLines, itemCorners, itemMesh, dabBox,
 * stampDab, falloff, bilinear, nearCorner, inQuad.
 * 3.80.0 (Tim: "can we catch up to photoshop?" - claude/VP-CATCHUP-PLAN.md release 1): ⬚ Marquee - a rectangle drawn ON a
 * plane (in its plane coordinates, so a perspective quad; it goes on round the folds of joined planes). Drag it = MOVE its
 * pixels along the plane (smaller as they go away; the place they left filled from round it - content-aware), Alt+drag =
 * a COPY (again and again: a row of windows), Ctrl+drag = FILL it from where you drag (the source outlined in orange).
 * Feather / Opacity / Heal (Off · On: blended with the light and colour where it lands - Poisson, pcretouch.js · Luminance:
 * its own colour, the light where it lands); changed straight after, the move is done again with them. A second plain drag
 * goes on moving the same pixels. Esc deselects; Ctrl+Z takes back one drag. Pure (Node: scripts/test-ie38000.js): rectOf,
 * featherW, affineOf, invAffine, piecesOf, picOfHome, homeOfPic, rectBox, rectOutline, rectMask, mqCopy, healLum.
 * 3.81.0 (Tim: "allow me to still edit the text/shapes while in vanishing point grid, including rotation, preset, color,size,
 * font etc.. ... when in a vp grid and user presses enter , apply the vp. and hide the grid, right click on a vp grid will
 * have option to extract contents from vp"): a placed picture FOLLOWS ITS LAYER (it.src / sig / cv - syncItems in the
 * overlay: any edit from Properties, Character, a preset, painting is taken again in perspective); the picked text / shape
 * has a ✎ row on the bar (font, size, colour, rotate, the words / fill, stroke) - one undo step each; Enter applies wherever
 * the focus is in the editor (a capture listener - not while typing in a box or a dialog); a right-click on the picture =
 * the grid's own menu (E.vanishMenu, asked by pcframes.js; pctextplus.js steps aside): ⤓ Extract Contents (the plane
 * clicked and every plane joined to it unfolded flat, the perspective taken out - a new layer centred on the planes),
 * Apply, Close, Delete This Plane. Pure (Node: scripts/test-ie38100.js): unfoldBox, extractPlanes.
 * 3.83.0 (Tim: "ok, lets continue with the vp catchup" - claude/VP-CATCHUP-PLAN.md release 2): STROKES ROUND THE FOLDS -
 * strokeAt: a stroke starts on a plane and the pointer is read on whichever joined plane it is over (onItemPlane), the dabs
 * laid on the pieces (eachInDab). ⎘ Stamp: foldStampDab (the source read through its own plane's pieces); Heal Off / On /
 * Luminance - while painting the copy ALONE is recorded (o.pure, a ring 1.3 R wide) with the weights (o.mask); on letting
 * go strokeEnd redoes the stroke's box as poisson(the picture before, the copy alone) blended by the weights (Luminance:
 * healLum) under the waiting pill. 🖌 Brush: maskDab keeps the stroke's cover (the most, so the opacity does not build up)
 * and paintOver lays the colour over the stroke's start - Size / Hardness / Opacity / colour. One undo step a stroke.
 * Pure (Node: scripts/test-ie38300.js): eachInDab, foldStampDab, maskDab, paintOver.
 * 3.85.0 (release 3 - planes and placing): cameraOf(pl, w, h) - the camera from a plane (focal length from its two vanishing
 * points at right angles, the picture's middle as its centre); a torn-off plane remembers {from, k} and Edit Plane's
 * ∠ Angle / Depth turn it round the shared edge to an exact angle (tearAt: 90 = away, 180 = flat on, 270 = towards you;
 * tearTo keeps planes joined at its far corners); ✥ the picked placed picture's handles - corners = size, the round one =
 * turn (itemHandleAt, on its plane); 📏 Measure (a mode): lines on the planes round the folds, Set scale (S.vp.unit - cm,
 * m, mm, in, ft, kept with the document); ▦ Grid → layer (gridToLayer). Pure (Node: scripts/test-ie38500.js): cameraOf,
 * tearAt.
 * 3.86.0 (Tim: "when in a vp grid and the user selects move move the layer inside the grid, edit inside the grid, don't show
 * the layers bounding boxes when in the vp grid, only show the handles at the edges and middle for easy transforms"): the
 * Move tool (its button, V) while the grid is open = ✋ Move (E.setTool wrapped); the picked picture shows handles only
 * (itemHandles, round the folds): corners = size, the edges' middles = stretch one way (it.sx / it.sy - itemPlanePt,
 * itemST), the middle = move, the round one = turn; pchandles.js / pcselhl.js draw no layer box while it is open; a
 * double-click on a text on the grid = its words (editWords). Pure (Node: scripts/test-ie38600.js).
 * 3.370.0 (Tim: "when press enter it puts the text in the right position, but edit in place stops working and the vp grid
 * dissappears so it can't be edited"): Apply / Enter keeps a TYPE or SHAPE layer LIVE on its plane - L.vp = {item: {pl, u, v, k, rot,
 * sx, sy}} (no pixels baked): pcdoc.js rasterize draws it flat and drawLive puts it onto the plane, so an edit anywhere (Character,
 * Properties, a preset) stays in perspective; a double-click on it (E.vpDbl, imageedit.js's stage) opens the grid again with it on,
 * at its place, to drag / edit in place; Cancel puts it back as it was. Picture layers are still baked as before.
 * 3.87.0 (release 4 - speed): a stroke reads / writes only the box it paints (foldStampDab dbox; was the whole picture each
 * move); the flattened source kept while the document is unchanged (sourcePixels - docKey: layers' ver, visibility,
 * opacity, blend, masks); the overlay redrawn once a frame (changed - requestAnimationFrame) and, with nothing placed, the
 * stamp layer drawn straight on. scripts/bench-vp-stamp.js: a 30-move stroke on 4000 x 3000 - 2.86 s -> 1.23 s (cached).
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
  function planeOf(q, ow, oh) {
    if (!quadOk(q)) return null;
    // 3.77.0: ow / oh = the plane's own size on the surface (a strip of a curve - narrower in the picture than it is)
    const W = ow > 0 ? +ow : Math.max(1, (dist(q[0], q[1]) + dist(q[3], q[2])) / 2), Hh = oh > 0 ? +oh : Math.max(1, (dist(q[0], q[3]) + dist(q[1], q[2])) / 2);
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
    const a = (+it.rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), dx = (s - 0.5) * it.w * it.k * (it.sx || 1), dy = (t - 0.5) * it.h * it.k * (it.sy || 1);   // 3.86.0: sx / sy - stretched one way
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
  /* ---- 3.77.0: ROUND CORNERS AND CURVES (Tim: "how do i take the vanishing point around corners or curves") ---- */
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1;
  /** the edge two planes share (two corners in the same place, next to each other in both): {a: [i, j], b: [m, n]} | null
   *  (a[0] is where b[0] is) */
  function sharedEdge(A, B) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, m = B.q.findIndex((c) => same(c, A.q[i])), n = B.q.findIndex((c) => same(c, A.q[j]));
      if (m >= 0 && n >= 0 && (Math.abs(m - n) === 1 || Math.abs(m - n) === 3)) return { a: [i, j], b: [m, n] };
    }
    return null;
  }
  const RECT = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const cornerUV = (pl, k) => [RECT[k][0] * pl.W, RECT[k][1] * pl.H];
  /** plane A's coordinates carried over the fold onto plane B (unfolded flat: the shared edge matched, A's side beyond it)
   *  -> f([u, v]) | null. A similarity (turn + size + shift), mirrored when needed so A lands on the far side */
  function foldT(plA, plB, e) {
    const a0 = cornerUV(plA, e.a[0]), a1 = cornerUV(plA, e.a[1]), b0 = cornerUV(plB, e.b[0]), b1 = cornerUV(plB, e.b[1]);
    const cdiv = (p, q) => { const d = q[0] * q[0] + q[1] * q[1]; return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]; };
    const cmul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
    const da = [a1[0] - a0[0], a1[1] - a0[1]], db = [b1[0] - b0[0], b1[1] - b0[1]]; if (!(da[0] || da[1])) return null;
    const make = (mir) => { const al = cdiv(db, mir ? [da[0], -da[1]] : da); return (p) => { const z = [p[0] - a0[0], p[1] - a0[1]], w = cmul(al, mir ? [z[0], -z[1]] : z); return [b0[0] + w[0], b0[1] + w[1]]; }; };
    const side = (p) => (b1[0] - b0[0]) * (p[1] - b0[1]) - (b1[1] - b0[1]) * (p[0] - b0[0]);
    const inB = side([plB.W / 2, plB.H / 2]), f = make(false), cA = f([plA.W / 2, plA.H / 2]);
    return side(cA) * inB < 0 ? f : make(true);
  }
  /** a plane TORN OFF plane q at its edge k (corners k, k + 1) pulled out by d [dx, dy] (picture px): four corners sharing
   *  that edge, wound like q | null */
  function tearQuad(q, k, d) {
    const e0 = q[k], e1 = q[(k + 1) % 4];
    // the shared edge is the new plane's FIRST side (q3 -> q0): its width runs away from the corner (⌒ Curve splits it that way)
    const add = (p) => [p[0] + d[0], p[1] + d[1]];
    for (const c of [[e1, add(e1), add(e0), e0], [e0, add(e0), add(e1), e1]]) {
      const qq = c.map((p) => [p[0], p[1]]); if (quadOk(qq) && Math.sign(cross(qq[0], qq[1], qq[2])) === Math.sign(cross(q[0], q[1], q[2]))) return qq;
    }
    return null;
  }
  /** a plane bent into a CURVE: n strips side by side (each a plane, sharing its edges), the top and bottom edges bowed
   *  by bend (-100..100 % of half the width, + = towards the bottom edge); round = a round surface (a column, a can):
   *  strips narrower towards the sides and as wide as the surface really is -> [{q, W, H}] | null */
  function curveStrips(q, n, bend, round) {
    const N = Math.max(2, Math.min(48, Math.round(+n || 8))), pl = planeOf(q); if (!pl) return null;
    const tl = q[0], tr = q[1], br = q[2], bl = q[3], half = dist(tl, tr) / 2, b = (+bend || 0) / 100;
    let nx = -(tr[1] - tl[1]), ny = tr[0] - tl[0]; const ln = Math.hypot(nx, ny) || 1; nx /= ln; ny /= ln;
    if (nx * (bl[0] - tl[0]) + ny * (bl[1] - tl[1]) < 0) { nx = -nx; ny = -ny; }
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, f = round ? (1 - Math.cos(Math.PI * t)) / 2 : t, bow = b * half * Math.sin(Math.PI * t);
      top.push([tl[0] + (tr[0] - tl[0]) * f + nx * bow, tl[1] + (tr[1] - tl[1]) * f + ny * bow]);
      bot.push([bl[0] + (br[0] - bl[0]) * f + nx * bow, bl[1] + (br[1] - bl[1]) * f + ny * bow]);
    }
    const W = pl.W * (round ? Math.PI / 2 : 1) / N, out = [];
    for (let i = 0; i < N; i++) { const qq = [top[i], top[i + 1], bot[i + 1], bot[i]]; if (!quadOk(qq)) return null; out.push({ q: qq, W, H: pl.H }); }
    return out;
  }
  /* ---- 3.78.0: PRESETS (Tim: "can we make some vanishing point presets like cylinder,sphere and cube. allow user to
     rescale them or click a plane and drag it to resize") ---- */
  const PRESETS = [["cube", "Cube"], ["cylinder", "Cylinder"], ["sphere", "Sphere"]];
  /** a preset's planes round (cx, cy), about s px across: [{q, W?, H?}] - joined planes (shared corners) */
  function presetPlanes(kind, cx, cy, s) {
    s = Math.max(40, +s || 200);
    if (kind === "cube") {           // three faces seen from above a corner: left, right, top
      const A = [cx, cy - 0.05 * s], B = [cx, cy + 0.5 * s], L = [cx - 0.45 * s, cy - 0.27 * s], Lb = [cx - 0.45 * s, cy + 0.22 * s];
      const R = [cx + 0.45 * s, cy - 0.27 * s], Rb = [cx + 0.45 * s, cy + 0.22 * s], Tb = [cx, cy - 0.5 * s];
      return [{ q: [L, A, B, Lb] }, { q: [A, R, Rb, B] }, { q: [L, Tb, R, A] }].map((x) => ({ q: x.q.map((p) => [p[0], p[1]]) }));
    }
    if (kind === "cylinder") {       // its side: round strips, the ends bowed (seen a little from above)
      const w = 0.6 * s, h = 0.8 * s, q = [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
      return curveStrips(q, 10, 18, true) || [];
    }
    if (kind === "sphere") {         // the side facing you as patches between lines of latitude and longitude
      const r = s / 2, LON = [-75, -50, -25, 0, 25, 50, 75], LAT = [60, 30, 0, -30, -60], rad = Math.PI / 180;
      const pt = (la, lo) => [cx + r * Math.cos(la * rad) * Math.sin(lo * rad), cy - r * Math.sin(la * rad)];
      const out = [];
      for (let i = 0; i < LAT.length - 1; i++) for (let j = 0; j < LON.length - 1; j++) {
        const q = [pt(LAT[i], LON[j]), pt(LAT[i], LON[j + 1]), pt(LAT[i + 1], LON[j + 1]), pt(LAT[i + 1], LON[j])];
        const mid = (LAT[i] + LAT[i + 1]) / 2 * rad;
        if (quadOk(q)) out.push({ q, W: r * (LON[j + 1] - LON[j]) * rad * Math.cos(mid), H: r * (LAT[i] - LAT[i + 1]) * rad });
      }
      return out;
    }
    return [];
  }
  /** the box round some planes' corners: {x0, y0, x1, y1, cx, cy} */
  function boxOf(list) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of list) for (const c of p.q) { x0 = Math.min(x0, c[0]); y0 = Math.min(y0, c[1]); x1 = Math.max(x1, c[0]); y1 = Math.max(y1, c[1]); }
    return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  /** a placed picture's (s, t) (0..1) at plane point P - itemPlanePt undone */
  function itemST(it, P) {
    const a = -(+it.rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), dx = P[0] - it.u, dy = P[1] - it.v;
    return [(dx * c - dy * sn) / (it.w * it.k * (it.sx || 1)) + 0.5, (dx * sn + dy * c) / (it.h * it.k * (it.sy || 1)) + 0.5];
  }
  /* ---- 3.80.0: ⬚ THE MARQUEE IN PERSPECTIVE (VP-CATCHUP-PLAN release 1: Tim "can we catch up to photoshop?") ----
     A selection is a rectangle r {u, v, w, h} in the plane coordinates of its HOME plane; the planes joined to it are
     "pieces" {pl, fwd (home -> its plane px), back (its -> home), bb}: the rectangle goes on round the folds. */
  /** a rectangle on a plane from two of its points */
  function rectOf(a, b) { return { u: Math.min(a[0], b[0]), v: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) }; }
  const inRect = (r, P) => !!r && P[0] >= r.u && P[1] >= r.v && P[0] <= r.u + r.w && P[1] <= r.v + r.h;
  const shiftRect = (r, d) => ({ u: r.u + d[0], v: r.v + d[1], w: r.w, h: r.h });
  /** plane point P's weight in r with a feather of f plane px: 1 inside, smooth to 0 at the rectangle's edges */
  function featherW(r, P, f) {
    if (!inRect(r, P)) return 0; const fe = Math.max(0, +f || 0); if (!fe) return 1;
    const d = Math.min(P[0] - r.u, r.u + r.w - P[0], P[1] - r.v, r.v + r.h - P[1]), x = Math.min(1, d / fe); return x * x * (3 - 2 * x);
  }
  /** an affine map read off a function (a fold is a similarity): [a, b, c, d, e, f] - x' = ax + by + c, y' = dx + ey + f */
  function affineOf(f) { const o = f([0, 0]), X = f([1, 0]), Y = f([0, 1]); return [X[0] - o[0], Y[0] - o[0], o[0], X[1] - o[1], Y[1] - o[1], o[1]]; }
  function invAffine(m) { const det = m[0] * m[4] - m[1] * m[3]; if (!det) return null; const a = m[4] / det, b = -m[1] / det, d = -m[3] / det, e = m[0] / det; return [a, b, -(a * m[2] + b * m[5]), d, e, -(d * m[2] + e * m[5])]; }
  const affF = (m) => (p) => [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]];
  /** reach()'s list [{pl (planeOf), f (home -> it)}] -> the pieces [{pl, fwd, back, bb}] */
  function piecesOf(list) {
    const out = [];
    for (const r of list || []) {
      const m = r && r.pl ? affineOf(r.f) : null, mi = m && invAffine(m); if (!mi) continue;
      const xs = r.pl.q.map((c) => c[0]), ys = r.pl.q.map((c) => c[1]);
      out.push({ pl: r.pl, fwd: affF(m), back: affF(mi), bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    }
    return out;
  }
  const onPl = (pl, c) => c[0] >= -0.01 && c[1] >= -0.01 && c[0] <= pl.W + 0.01 && c[1] <= pl.H + 0.01;
  /** a home plane point -> the picture, on whichever piece it falls (off them all: the home plane carried on) */
  function picOfHome(pcs, P) {
    for (const k of pcs) { const c = k.fwd(P); if (onPl(k.pl, c)) return toPic(k.pl, c[0], c[1]); }
    return pcs.length ? toPic(pcs[0].pl, P[0], P[1]) : null;
  }
  /** a picture point -> its home plane point (on a piece) | null */
  function homeOfPic(pcs, x, y) {
    for (const k of pcs) { if (x < k.bb[0] || y < k.bb[1] || x > k.bb[2] || y > k.bb[3]) continue; const c = toPlane(k.pl, x, y); if (onPl(k.pl, c)) return k.back(c); }
    return null;
  }
  /** the picture box a rectangle covers (its edge and inside sampled, across the folds), clipped to w x h */
  function rectBox(pcs, r, w, h) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let j = 0; j <= 12; j++) for (let i = 0; i <= 12; i++) {
      const p = picOfHome(pcs, [r.u + r.w * i / 12, r.v + r.h * j / 12]); if (!p) continue;
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
    }
    if (!isFinite(x0)) return null;
    return { x0: Math.max(0, Math.floor(x0) - 2), y0: Math.max(0, Math.floor(y0) - 2), x1: Math.min(w, Math.ceil(x1) + 2), y1: Math.min(h, Math.ceil(y1) + 2) };
  }
  /** the marquee's outline in the picture: [[x, y]...] closed, n points a side */
  function rectOutline(pcs, r, n) {
    const N = Math.max(2, n || 24), c = [[r.u, r.v], [r.u + r.w, r.v], [r.u + r.w, r.v + r.h], [r.u, r.v + r.h]], out = [];
    for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; for (let i = 0; i < N; i++) { const p = picOfHome(pcs, [a[0] + (b[0] - a[0]) * i / N, a[1] + (b[1] - a[1]) * i / N]); if (p) out.push(p); } }
    return out;
  }
  /** a rectangle's weights in the picture (0..255, feathered): -> {mask (w*h), box} */
  function rectMask(pcs, r, w, h, feather) {
    const mask = new Uint8Array(w * h), b = rectBox(pcs, r, w, h); if (!b) return { mask, box: null };
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const P = homeOfPic(pcs, x + 0.5, y + 0.5); if (P) mask[y * w + x] = Math.round(featherW(r, P, feather) * 255); }
    return { mask, box: b };
  }
  /** THE MARQUEE'S COPY into dst (RGBA w x h): inside rectangle r (feather, opacity) each pixel takes the picture src at its
   *  home plane point minus off (plane px), read on whichever plane that falls (round the folds) - the copy keeps the
   *  plane's perspective. It REPLACES (not over): an empty source leaves a hole. -> {mask (w*h 0..255), box, n} */
  function mqCopy(dst, src, w, h, o) {
    const pcs = o.pcs, r = o.r, off = o.off || [0, 0], op = Math.max(0, Math.min(1, o.opacity == null ? 1 : +o.opacity)), fe = +o.feather || 0;
    const mask = new Uint8Array(w * h), b = rectBox(pcs, r, w, h); let n = 0; if (!b) return { mask, box: null, n };
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
      const P = homeOfPic(pcs, x + 0.5, y + 0.5); if (!P) continue;
      const wt = featherW(r, P, fe) * op; if (wt <= 0) continue;
      const sp = picOfHome(pcs, [P[0] - off[0], P[1] - off[1]]), s = sp && bilinear(src, w, h, sp[0], sp[1]); if (!s) continue;
      const i = (y * w + x) * 4, da = dst[i + 3] / 255 * (1 - wt), sa = s[3] / 255 * wt, oa = da + sa;
      if (oa > 0) for (let k = 0; k < 3; k++) dst[i + k] = Math.round((dst[i + k] * da + s[k] * sa) / oa);
      dst[i + 3] = Math.round(oa * 255); mask[y * w + x] = Math.round(wt * 255); n++;
    }
    return { mask, box: b, n };
  }
  /** Heal: Luminance - the copy's own colour, the healed (blended) light: out = copy + (Y(healed) - Y(copy)) */
  function healLum(copy, healed, mask, w, box) {
    const out = Uint8ClampedArray.from(copy), Y = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const b = box || { x0: 0, y0: 0, x1: w, y1: mask.length / w };
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const j = y * w + x; if (mask[j] <= 127) continue; const i = j * 4, d = Y(healed, i) - Y(copy, i); for (let k = 0; k < 3; k++) out[i + k] = copy[i + k] + d; }
    return out;
  }
  /* ---- 3.81.0: ⤓ EXTRACT - the planes' contents taken out flat (Tim: "right click on a vp grid will have option to extract
     contents from vp") ---- */
  /** joined planes unfolded flat: the box they cover in home-plane coordinates {u0, v0, u1, v1} */
  function unfoldBox(pcs) {
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const k of pcs) for (const c of [[0, 0], [k.pl.W, 0], [k.pl.W, k.pl.H], [0, k.pl.H]]) { const P = k.back(c); u0 = Math.min(u0, P[0]); v0 = Math.min(v0, P[1]); u1 = Math.max(u1, P[0]); v1 = Math.max(v1, P[1]); }
    return { u0, v0, u1, v1 };
  }
  /** the planes' contents with the perspective taken out and the folds unfolded: src (RGBA w x h) read through each plane
   *  -> {data (W x H RGBA, empty where no plane is), W, H, scale (px per plane px - 1, less when over maxSide)} */
  function extractPlanes(src, w, h, pcs, scale, maxSide) {
    const b = unfoldBox(pcs), bw = Math.max(1e-6, b.u1 - b.u0), bh = Math.max(1e-6, b.v1 - b.v0), lim = maxSide || 4096;
    const sc = Math.min(scale || 1, lim / bw, lim / bh), W = Math.max(1, Math.round(bw * sc)), H = Math.max(1, Math.round(bh * sc)), out = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const P = [b.u0 + (x + 0.5) / sc, b.v0 + (y + 0.5) / sc];
      for (const k of pcs) {
        const c = k.fwd(P); if (!(c[0] >= 0 && c[1] >= 0 && c[0] <= k.pl.W && c[1] <= k.pl.H)) continue;
        const p = toPic(k.pl, c[0], c[1]), s = bilinear(src, w, h, p[0], p[1]); if (s) { const i = (y * W + x) * 4; out[i] = s[0]; out[i + 1] = s[1]; out[i + 2] = s[2]; out[i + 3] = s[3]; }
        break;
      }
    }
    return { data: out, W, H, scale: sc, box: b };
  }
  /* ---- 3.83.0: ⎘ THE STAMP ROUND THE FOLDS, WITH HEAL; 🖌 THE BRUSH IN PERSPECTIVE (VP-CATCHUP-PLAN release 2) ---- */
  /** every picture pixel a round dab covers - radius R plane px round home point c, on the pieces (round the folds):
   *  fn(i (pixel), d (distance / R), P (its home point)) -> the box | null */
  function eachInDab(pcs, c, R, w, h, fn) {
    const b = rectBox(pcs, { u: c[0] - R, v: c[1] - R, w: 2 * R, h: 2 * R }, w, h); if (!b) return null;
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
      const P = homeOfPic(pcs, x + 0.5, y + 0.5); if (!P) continue;
      const d = Math.hypot(P[0] - c[0], P[1] - c[1]) / R; if (d < 1) fn(y * w + x, d, P, x, y);
    }
    return b;
  }
  /** ONE STAMP DAB ROUND THE FOLDS into dst: each pixel copies src at the same plane offset from the source anchor - aS +
   *  (P - aD), read on the source plane's pieces (sPcs) - laid OVER dst with the falloff x opacity. o.pure / o.mask (Heal):
   *  the copy ALONE (a ring 1.3 R wide - the solve reads the copy's own gradients to the edge) and the weights (max) -> box */
  function foldStampDab(dst, src, w, h, o) {
    const R = Math.max(1, +o.R || 1), ring = o.pure ? 1.3 : 1, op = Math.max(0, Math.min(1, o.opacity == null ? 1 : +o.opacity)), hard = o.hardness == null ? 0.5 : +o.hardness;
    const db = o.dbox || null;            // 3.87.0: dst only the box of the picture being painted ({x0, y0, w}) - not the whole picture
    return eachInDab(o.pcs, o.c, R * ring, w, h, (i, d, P, x, y) => {
      if (db && (x < db.x0 || y < db.y0 || x >= db.x0 + db.w || y >= db.y0 + db.h)) return;
      const sp = picOfHome(o.sPcs, [o.aS[0] + P[0] - o.aD[0], o.aS[1] + P[1] - o.aD[1]]), s = sp && bilinear(src, w, h, sp[0], sp[1]); if (!s) return;
      const j0 = i * 4, j = db ? ((y - db.y0) * db.w + (x - db.x0)) * 4 : j0;
      if (o.pure) for (let k = 0; k < 4; k++) o.pure[j0 + k] = Math.round(s[k]);
      const wt = falloff(d * ring, hard) * op; if (wt <= 0) return;
      if (o.mask) o.mask[i] = Math.max(o.mask[i], Math.round(wt * 255));
      const sa = (s[3] / 255) * wt, da = dst[j + 3] / 255, oa = sa + da * (1 - sa); if (oa <= 0) return;
      for (let k = 0; k < 3; k++) dst[j + k] = Math.round((s[k] * sa + dst[j + k] * da * (1 - sa)) / oa);
      dst[j + 3] = Math.round(oa * 255);
    });
  }
  /** 🖌 a brush dab's cover into mask (0..255, the most so far - so a stroke's opacity does not build up where dabs overlap)
   *  -> box */
  function maskDab(mask, w, h, o) {
    const hard = o.hardness == null ? 0.5 : +o.hardness;
    return eachInDab(o.pcs, o.c, Math.max(0.5, +o.R || 1), w, h, (i, d) => { const v = Math.round(falloff(d, hard) * 255); if (v > mask[i]) mask[i] = v; });
  }
  /** a stroke's colour over base (RGBA w x h) inside box: out = colour at mask x opacity, over base -> Uint8ClampedArray (box) */
  function paintOver(base, mask, w, box, rgb, opacity) {
    const bw = box.x1 - box.x0, bh = box.y1 - box.y0, out = new Uint8ClampedArray(Math.max(0, bw * bh * 4)), op = Math.max(0, Math.min(1, +opacity));
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = (box.y0 + y) * w + box.x0 + x, j = i * 4, t = (y * bw + x) * 4, a = mask[i] / 255 * op, da = base[j + 3] / 255, oa = a + da * (1 - a);
      if (oa <= 0) continue;
      for (let k = 0; k < 3; k++) out[t + k] = Math.round((rgb[k] * a + base[j + k] * da * (1 - a)) / oa);
      out[t + 3] = Math.round(oa * 255);
    }
    return out;
  }
  /* ---- 3.85.0: THE CAMERA; A TORN-OFF PLANE AT AN EXACT ANGLE (VP-CATCHUP-PLAN release 3) ---- */
  const v3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], k: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
  /** the CAMERA a plane was seen with (square pixels, its centre the middle of the picture): the focal length from the plane's
   *  two vanishing points being at right angles (a plane with no perspective: a long lens) -> {f, cx, cy, A, B, C, X(u, v) ->
   *  [x, y, z] (camera space, any scale), P([x, y, z]) -> picture [x, y] | null behind} */
  function cameraOf(pl, w, h) {
    const H = pl.Hm, cx = w / 2, cy = h / 2, h1 = [H[0], H[3], H[6]], h2 = [H[1], H[4], H[7]], h3 = [H[2], H[5], H[8]];
    const f2 = -((h1[0] - cx * h1[2]) * (h2[0] - cx * h2[2]) + (h1[1] - cy * h1[2]) * (h2[1] - cy * h2[2])) / (h1[2] * h2[2]);
    const lo = Math.max(w, h) * 0.25, hi = Math.max(w, h) * 30, f = Math.max(lo, Math.min(hi, isFinite(f2) && f2 > 0 ? Math.sqrt(f2) : hi));
    const Ki = (v) => [(v[0] - cx * v[2]) / f, (v[1] - cy * v[2]) / f, v[2]];
    let A = Ki(h1), B = Ki(h2), C = Ki(h3); if (C[2] < 0) { A = v3.k(A, -1); B = v3.k(B, -1); C = v3.k(C, -1); }
    return { f, cx, cy, A, B, C, X: (u, v) => v3.add(v3.add(v3.k(A, u), v3.k(B, v)), C), P: (q) => (q[2] > 1e-9 ? [f * q[0] / q[2] + cx, f * q[1] / q[2] + cy] : null) };
  }
  /** a plane TORN OFF plane pl at its edge k (corners k, k + 1) standing at deg to it - 180 = carrying on flat, 90 = turned
   *  away from you (a box's side), 270 = towards you - len plane px deep, through the camera (cameraOf) -> four corners
   *  wound like tearQuad's | null (behind the camera / no plane) */
  function tearAt(pl, k, deg, len, cam) {
    const q0 = pl.q[k], q1 = pl.q[(k + 1) % 4], c0 = cornerUV(pl, k), c1 = cornerUV(pl, (k + 1) % 4);
    const E0 = cam.X(c0[0], c0[1]), E1 = cam.X(c1[0], c1[1]), M = cam.X(pl.W / 2, pl.H / 2), e = v3.sub(E1, E0);
    let o = v3.sub(v3.k(v3.add(E0, E1), 0.5), M); o = v3.unit(v3.sub(o, v3.k(e, v3.dot(o, e) / (v3.dot(e, e) || 1))));
    let n = v3.unit(v3.cross(cam.A, cam.B)); if (v3.dot(n, M) < 0) n = v3.k(n, -1);          // away from the camera
    const ph = Math.PI - (+deg || 0) * Math.PI / 180, d = v3.add(v3.k(o, Math.cos(ph)), v3.k(n, Math.sin(ph)));
    const across = k % 2 === 1 ? cam.A : cam.B, L = Math.max(1e-6, +len || 1) * Math.hypot(across[0], across[1], across[2]);   // len in the plane's own units across that edge
    const F0 = cam.P(v3.add(E0, v3.k(d, L))), F1 = cam.P(v3.add(E1, v3.k(d, L))); if (!F0 || !F1) return null;
    const wind = Math.sign(cross(pl.q[0], pl.q[1], pl.q[2]));
    for (const c of [[q1, F1, F0, q0], [q0, F0, F1, q1]]) { const qq = c.map((p) => [p[0], p[1]]); if (quadOk(qq) && Math.sign(cross(qq[0], qq[1], qq[2])) === wind) return qq; }
    return null;
  }
  const pure = { cameraOf, tearAt, eachInDab, foldStampDab, maskDab, paintOver, unfoldBox, extractPlanes, rectOf, inRect, shiftRect, featherW, affineOf, invAffine, piecesOf, picOfHome, homeOfPic, rectBox, rectOutline, rectMask, mqCopy, healLum,
    PRESETS, presetPlanes, boxOf, itemST, sharedEdge, foldT, tearQuad, curveStrips, quadOk, planeOf, toPic, toPlane, gridLines, itemPlanePt, itemCorners, itemMesh, inQuad, nearCorner, falloff, bilinear, dabBox, stampDab };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the workspace ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = root.document;
    const say = (t) => (E.say ? E.say(t) : null);
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const newCanvas = (w, h) => { const c = doc.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    let V = null;        // the session: {mode, pending, sel, items, active, stamp (canvas), hist, src, srcPt, anchor, prevTool, opts, dirty, view}
    const planes = () => (S.vp && Array.isArray(S.vp.planes) ? S.vp.planes : []);
    const plOf = (p) => (p ? planeOf(p.q, p.W, p.H) : null);
    let nid = 1;
    function enter(opts) {
      if (!S.w) return say("open a picture first");
      if (V) return;
      // 3.77.0: opened from a layer (right-click ▸ Filters ▸ Vanishing Point…) - THAT layer is the one it works on: Apply
      // puts the result onto it (a layer that cannot be painted: a new layer above it), the stamp copies from it
      const T = opts && opts.target != null ? S.layers.find((l) => l.id === opts.target) : null;
      if (!S.vp || !Array.isArray(S.vp.planes)) S.vp = { planes: [] };
      for (const p of S.vp.planes) nid = Math.max(nid, (p.id | 0) + 1);
      V = { mode: planes().length ? "edit" : "create", pending: [], sel: planes().length ? planes()[0].id : null, items: [], active: -1, stamp: newCanvas(S.w, S.h),
        hist: [], src: null, srcPt: null, anchor: null, prevTool: S.tool, view: null, drag: null, dirty: true,
        opts: { grid: 50, size: 40, hard: 50, opacity: 100, sample: T ? "layer" : "all", layer: null, feather: 0, mqOp: 100, heal: "off", sheal: "off", bcol: /^#[0-9a-f]{6}$/i.test(S.fg || "") ? S.fg : "#000000" }, mq: null, float: null, busy: false, target: T ? T.id : null, into: T && paintable(T) ? "layer" : "new" };
      V.planes0 = planesSig();   // 3.374.0: were the planes changed while open (an undo step at Apply)
      lastAct = E.layer() ? E.layer().id : null;   // 3.374.0: the layer picked as it opened (watchActive closes it when another is picked)
      if (E.setTool) E.setTool("vanishpt");
      // 3.79.0 (Tim: "when a layer is selected and vanishing point is selected show the layer inside the vp grid the same as
      // warp, if user ctrl+drag move the layer around the vp grid"): the picked layer is shown ON the planes at once (or as
      // soon as there is one) - Ctrl+drag moves it round them; ✔ Apply turns its pixels into that
      const S0 = T || E.layer(); V.auto = showable(S0) ? S0.id : null;
      say(planes().length ? "Vanishing Point - ✥ drag a plane's corners, 🖼 Place a picture or ⎘ Stamp on it; ✔ Apply" : "Vanishing Point - ⊞ click the four corners of something flat in the picture");
      tryAuto();
      E.drawOverlay();
    }
    /** 3.79.0: a layer worth showing on the planes when Vanishing Point opens: a picture layer with pixels that is not the
     *  whole photo itself (opaque in all four corners - that is what the planes are drawn on) */
    function showable(L) {
      if (!L || !L.canvas || L.type === "group" || L.type === "adjust" || (L.locks && (L.locks.all || L.locks.pixels))) return false;
      try {
        const c = L.canvas, g = c.getContext("2d"), a = (x, y) => g.getImageData(x, y, 1, 1).data[3];
        if (a(0, 0) > 250 && a(c.width - 1, 0) > 250 && a(0, c.height - 1) > 250 && a(c.width - 1, c.height - 1) > 250) return false;
      } catch (e) { return false; }
      return !!layerPicture(L);
    }
    /** put the picked layer on the planes once there is a plane (the mode kept) */
    function tryAuto() {
      if (!V || V.auto == null || !planes().length) return;
      const L = S.layers.find((l) => l.id === V.auto); V.auto = null;
      if (!L || V.items.some((it) => it.own === L.id)) return;
      const m = V.mode; place(L); V.mode = m === "create" ? "edit" : m; E.renderOptions();
      say(`🖼 ${L.name} is on the grid - Ctrl+drag it to move it round the planes; ✔ Apply puts it there`);
    }
    /** the placed picture under (x, y) - on its own plane or any plane joined to it: {i, it, c (its plane point)} | null */
    function itemAt(x, y) {
      for (let i = V.items.length - 1; i >= 0; i--) {
        const it = V.items[i], c = onItemPlane(it, x, y); if (!c) continue;
        const st = itemST(it, c); if (st[0] >= 0 && st[0] <= 1 && st[1] >= 0 && st[1] <= 1) return { i, it, c };
      }
      return null;
    }
    const paintable = (L) => !!(L && L.type === "pixel" && L.canvas && L.canvas.width === S.w && L.canvas.height === S.h && !(L.locks && (L.locks.all || L.locks.pixels)));
    const targetL = () => (V && V.target != null ? S.layers.find((l) => l.id === V.target) || null : null);
    /** 3.370.0: where a placed picture sits on its plane (what a live layer keeps in L.vp.item) */
    const pickItem = (it) => { const o = { pl: it.pl, u: +it.u, v: +it.v, k: +it.k, rot: +it.rot || 0 }; if (it.sx != null) o.sx = +it.sx; if (it.sy != null) o.sy = +it.sy; return o; };
    /** 3.370.0: draw a live layer (L.vp) - flat with paintFlat(g, c), then onto its plane (round its folds, clipped to the planes).
        false = not on a plane any more (its plane deleted) - drawn flat as usual */
    function drawLive(L, paintFlat) {
      const it0 = L.vp && L.vp.item, p = it0 && planes().find((x) => x.id === it0.pl);
      if (!p || !plOf(p) || !L.canvas) return false;
      const c = L.canvas, t = newCanvas(c.width, c.height); paintFlat(t.getContext("2d"), t);
      const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height);
      const bx = drawnBox(t); if (!bx) return true;
      // 3.373.0: L.vp.ref - where the words' middle was (flat) when they were put on the plane: typing more keeps every letter where it was
      // on the plane (a left-aligned line grows to the right, as it does flat) - it used to grow from its middle, the letters sliding
      if (!L.vp.ref) L.vp.ref = { cx: (bx.x0 + bx.x1) / 2, cy: (bx.y0 + bx.y1) / 2 };
      const pic = cropTo(t, bx);
      const R = render({ items: [Object.assign(shiftFor(it0, bx, L.vp.ref), { canvas: pic, w: pic.width, h: pic.height })], stamp: newCanvas(S.w, S.h), view: null, dirty: true });
      if (R) g.drawImage(R, 0, 0);
      return true;
    }
    liveDraw = drawLive;
    /** 3.373.0: the grid opened again with a live layer (L.vp) on it at its place (Ctrl+double-click it, or Filter ▸ Vanishing Point with it picked) */
    /** 3.374.0: the planes' corners (what an edit of the grid changes) */
    const planesSig = () => JSON.stringify(planes().map((p) => [p.id, p.q.map((c) => [Math.round(c[0] * 100) / 100, Math.round(c[1] * 100) / 100]), p.tear || null, p.curve || null]));
    /** 3.374.0: a placed item's own layer when it is a live type / shape layer */
    function liveOwn(it) {
      const L = it && it.own != null ? S.layers.find((l) => l.id === it.own) : null; if (!L) return null;
      if (it.pix && L.type === "pixel" && L.vpPic) return L;   // 3.374.1: a picture kept live on its plane
      return D.isLive && D.isLive(L) && (L.type === "text" || L.type === "shape") ? L : null;
    }
    /** 3.374.1: a live picture layer's state: where it sits (its plane's corners too) or "flat" */
    const pixSig = (L) => (L.vp && L.vp.item ? JSON.stringify([L.vp.item, L.vp.ref || null]) + planesSig() : "flat");
    /** 3.374.1: a live picture layer drawn from its flat pixels (L.vpPic) - onto its plane (L.vp), or flat when it has none (an undo of
        its first Apply) */
    function drawPix(L) {
      if (!L || !L.vpPic || !L.canvas) return;
      const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height);
      const it0 = L.vp && L.vp.item, p = it0 && planes().find((x) => x.id === it0.pl);
      if (p && plOf(p)) {
        const bx = drawnBox(L.vpPic);
        if (bx) {
          if (!L.vp.ref) L.vp.ref = { cx: (bx.x0 + bx.x1) / 2, cy: (bx.y0 + bx.y1) / 2 };
          const pic = cropTo(L.vpPic, bx);
          const R = render({ items: [Object.assign(shiftFor(it0, bx, L.vp.ref), { canvas: pic, w: pic.width, h: pic.height })], stamp: newCanvas(S.w, S.h), view: null, dirty: true });
          if (R) g.drawImage(R, 0, 0);
        }
      } else g.drawImage(L.vpPic, 0, 0);
      L.ver = (L.ver || 0) + 1; L._vpVer = L.ver; L._vpSig = pixSig(L);
    }
    /** 3.374.1: live picture layers kept in step after an undo / redo (L.vp comes back, its pixels do not) - painted ones are left alone */
    function pixWatch() {
      let any = false;
      for (const L of S.layers) {
        if (!L || L.type !== "pixel" || !L.vpPic || !L.canvas || L.ver !== L._vpVer) continue;
        if (V && V.items.some((it) => it.own === L.id)) continue;
        if (pixSig(L) !== L._vpSig) { drawPix(L); any = true; }
      }
      if (any && E.renderSoon) E.renderSoon();
    }
    /** 3.374.1: a new layer that IS a picture on a plane already (the AI's result for a plane text): its flat picture + where it sits */
    function adopt(L, live) {
      if (!L || !live || !live.pic || !live.vp) return false;
      L.vpPic = live.pic; L.vp = JSON.parse(JSON.stringify(live.vp));
      L._vpVer = L.ver; L._vpSig = pixSig(L); return true;
    }
    /** 3.374.0: a layer kept on a plane, grid open or shut: {vp: where it sits (its plane, place, size), flat: its picture drawn flat} |
        null. With the grid open the layer's L.vp is lifted off (place) - the item on the grid says where it is, its canvas is flat */
    function liveOf(L) {
      if (!L || !L.canvas) return null;
      const it = V ? V.items.find((x) => x.own === L.id) : null;
      if (it) { const f = newCanvas(L.canvas.width, L.canvas.height); f.getContext("2d").drawImage(L.canvas, 0, 0); return { vp: { item: pickItem(it) }, flat: f }; }
      if (L.vp && L.vp.item && planes().some((p) => p.id === L.vp.item.pl) && (L.type !== "pixel" || (L.vpPic && L.ver === L._vpVer))) { const f = flatOf(L); return f ? { vp: L.vp, flat: f } : null; }
      return null;
    }
    /* 3.374.0 (Tim, 14 Dec: "when the user selects the text show the whole grid with all of its nodes, the grid will remain editable and
       the text will remain editable, when user presses esc or a different layer the grid vanishes but it's content remains"): a live layer
       on a plane PICKED (Layers panel, or a click on it with the Move tool) = the grid opens with it on it - V.attached; Esc, Enter,
       another layer picked or another tool = the grid goes, the words stay on the plane */
    let lastAct = null;
    const attachable = (L) => !!(L && L.vp && L.vp.item && L.canvas && L.visible !== false && planes().some((p) => p.id === L.vp.item.pl)
      && (L.type === "text" || L.type === "shape" || (L.type === "pixel" && L.vpPic && L.ver === L._vpVer)));   // 3.374.1: + a live picture (not painted on since)
    function attach(L) { if (V || !attachable(L) || (E.textEditing && E.textEditing())) return false; lastAct = L.id; if (!reopen(L)) return false; V.attached = L.id; E.drawOverlay(); return true; }
    function watchActive() {
      const L = E.layer(), id = L ? L.id : null;
      if (id === lastAct) return; lastAct = id;
      if (V && V.attached != null && V.attached !== id) { leave(true); return; }
      if (!V && attachable(L)) attach(L);
    }
    { const rp = E.renderLayersPanel; if (typeof rp === "function") E.renderLayersPanel = function () { const r = rp.apply(this, arguments); try { pixWatch(); watchActive(); } catch (e) { /* the panel is drawn anyway */ } return r; }; }
    // the editor picks layers in many places (S.active set directly, its own setActive) - looked at a few times a second as well
    if (root.setInterval) root.setInterval(() => { try { if (S.w && !S.drag) { pixWatch(); watchActive(); } } catch (e) { /* next time */ } }, 150);
    // the Move tool's press on a live plane layer's letters = it picked + the grid (a drag or double-click then goes on in the grid)
    E.stage.addEventListener("pointerdown", (ev) => {
      if (V || S.tool !== "move" || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || !S.w) return;
      const [x, y] = E.pos(ev), xi = Math.floor(x), yi = Math.floor(y);
      for (let i = S.layers.length - 1; i >= 0; i--) {
        const L = S.layers[i]; if (!attachable(L)) continue;
        if (xi < 0 || yi < 0 || xi >= L.canvas.width || yi >= L.canvas.height) continue;
        let a = 0; try { a = L.canvas.getContext("2d").getImageData(xi, yi, 1, 1).data[3]; } catch (e) { a = 0; }
        if (a <= 8) continue;
        ev.stopImmediatePropagation(); ev.preventDefault();
        lastAct = L.id; S.active = i; attach(L); if (E.renderLayersPanel) E.renderLayersPanel();
        return;
      }
    }, true);
    function reopen(L) {
      enter(); if (!V) return false;
      if (!V.items.some((it) => it.own === L.id)) { V.auto = null; place(L); }
      V.attached = L.id; lastAct = L.id;   // 3.374.0: Esc / another layer / another tool = the grid goes, it stays on the plane
      V.mode = "place"; V.active = V.items.findIndex((it) => it.own === L.id); E.renderOptions(); E.drawOverlay();
      say(`🖼 ${L.name} back on the grid - drag it to move it on the plane${L.type === "text" ? ", double-click it to type" : ""}, Enter puts it back`);
      return true;
    }
    /** 3.373.0: a layer kept on a plane drawn FLAT (as if it were not on one) - a canvas of the picture's size; the layer is left as it was */
    function flatOf(L) {
      if (!L || !L.vp || !L.canvas) return null;
      if (L.type === "pixel" && L.vpPic) { const o = newCanvas(L.vpPic.width, L.vpPic.height); o.getContext("2d").drawImage(L.vpPic, 0, 0); return o; }   // 3.374.1
      const vp = L.vp; let out = null;
      try { L.vp = null; D.rasterize(L); out = newCanvas(L.canvas.width, L.canvas.height); out.getContext("2d").drawImage(L.canvas, 0, 0); }
      finally { L.vp = vp; D.rasterize(L); }
      return out;
    }
    /** 3.373.0: a flat picture of the picture's size put onto the plane the way L.vp's item sits (its folds, clipped to the planes) - null when the plane is gone */
    function onPlane(vp, flat, ref) {
      const it0 = vp && vp.item, p = it0 && planes().find((x) => x.id === it0.pl);
      if (!p || !plOf(p) || !flat) return null;
      const bR = drawnBox(flat); if (!bR) return null;
      // a result bigger / smaller than the words keeps the same place and size per pixel: its middle moved by how far its box's middle
      // is from where the words' middle was (vp.ref, or ref = the flat words' picture) - pcvanish's items sit by their middle
      const bB = vp.ref ? null : ref ? drawnBox(ref) : null, r0 = vp.ref || (bB ? { cx: (bB.x0 + bB.x1) / 2, cy: (bB.y0 + bB.y1) / 2 } : null);
      const pic = cropTo(flat, bR), it = Object.assign(shiftFor(it0, bR, r0), { canvas: pic, w: pic.width, h: pic.height });
      const R = render({ items: [it], stamp: newCanvas(S.w, S.h), view: null, dirty: true });
      const c = newCanvas(S.w, S.h); if (R) c.getContext("2d").drawImage(R, 0, 0); return c;
    }
    /** 3.370.0: a double-click on a live layer (L.vp) with the grid closed = the grid again, that layer on it (the words to edit for type) */
    E.vpDbl = (x, y, grid) => {   // 3.373.0: grid (Ctrl held) - a TEXT goes back on the grid too; otherwise a text is typed on where it is
      if (V || !S.w) return false;
      for (let i = S.layers.length - 1; i >= 0; i--) {
        const L = S.layers[i]; if (!L || L.visible === false || !L.vp || !L.canvas) continue;
        const xi = Math.floor(x), yi = Math.floor(y);   // 3.370.0: the pixel the point is in (round picked the next one at a glyph's edge)
        if (xi < 0 || yi < 0 || xi >= L.canvas.width || yi >= L.canvas.height) continue;   // 3.373.0: this check had been swallowed by the note above
        let a = 0; try { a = L.canvas.getContext("2d").getImageData(xi, yi, 1, 1).data[3]; } catch (e) { a = 0; }
        if (a <= 8) continue;
        S.active = i; if (E.renderLayersPanel) E.renderLayersPanel();
        if (!grid && L.type === "text" && L.text && E.editText) { E.editText(L, { x, y }); return true; }
        return reopen(L);
      }
      return false;
    };
    function leave(apply, o) {
      if (!V) return;
      o = o || {};   // 3.374.0: o.liveOnly - only the live type / shape layers are put back on their planes (another tool picked); o.keepTool
      const v = V; V = null;
      for (const h of v.hidden || []) { const L = S.layers.find((l) => l.id === h.id); if (L) L.visible = h.vis; }
      const own0 = v.items.filter((it) => it.own != null), rest = v.items.filter((it) => it.own == null);
      // 3.370.0: a TYPE / SHAPE layer stays live on its plane (L.vp - pcdoc.js rasterize draws it flat, then onto the plane): its words,
      // font, colour stay editable; a double-click on it opens the grid again with it on (vpDbl). Cancel: back where it was.
      const liveL = liveOwn;
      const live = own0.filter(liveL), own = own0.filter((it) => !liveL(it));
      if (live.length) {
        // 3.374.0: an item not moved keeps its L.vp as it was (its ref too); no undo step when nothing moved and no plane changed -
        // the grid now opens whenever the text is picked, so opening and closing it must not fill the History
        const same = (it) => !!(it.vpWas && it.vpWas.item && JSON.stringify(pickItem(it)) === JSON.stringify(pickItem(it.vpWas.item)));
        const moved = live.some((it) => !same(it)) || planesSig() !== v.planes0;
        const put = () => { for (const it of live) { const L = liveL(it); if (apply) L.vp = same(it) ? it.vpWas : { item: pickItem(it) }; else if (it.vpWas) L.vp = it.vpWas; else delete L.vp; if (it.pix) drawPix(L); else D.rasterize(L); } };   // 3.374.1: + pictures
        // 3.374.1: the undo step's "before" has each layer where it was (L.vp is lifted off while the grid is open - Ctrl+Z took a moved
        // text / picture flat instead of back to its old place)
        if (apply && moved) for (const it of live) { const L = liveL(it); if (L) { if (it.vpWas) L.vp = it.vpWas; else delete L.vp; } }
        if (apply && moved) E.structOp("Vanishing Point: " + live.map((it) => it.name).join(", ") + " on the grid", () => { put(); }); else put();
        if (apply && !v.attached) say(`Vanishing Point: ${live.map((it) => it.name).join(", ")} on its plane - still editable (click it for the grid, double-click to type)`);
        // 3.373.0: and NOT also baked into a new "Vanishing Point" layer below (3.370.0 left them in v.items - a second, dead copy of the
        // words sat under the live ones, so after an edit the old words showed through)
        v.items = v.items.filter((it) => !live.includes(it)); v.dirty = true;
      }
      if (o.liveOnly) {   // 3.374.0: another tool picked - the live words stay on their planes (they went flat to their old place before)
        for (const it of own) { const L = S.layers.find((l) => l.id === it.own); if (L && it.vpWas) { L.vp = it.vpWas; D.rasterize(L); } }
        if (live.length) say(`Vanishing Point closed - ${live.map((it) => it.name).join(", ")} kept on its plane`);
        lastAct = E.layer() ? E.layer().id : null;
        E.drawOverlay(); if (E.renderSoon) E.renderSoon(); return;
      }
      if (apply && own.length) {                         // 3.78.0: each layer put into perspective gets its own pixels replaced (one undo step)
        const view = { zoom: S.zoom, panX: S.panX, panY: S.panY, userView: S.userView };
        E.docOp("Vanishing Point: " + own.map((it) => it.name).join(", "), () => {
          for (const id of new Set(own.map((it) => it.own))) {
            const L = S.layers.find((l) => l.id === id); if (!L || !L.canvas) continue;
            const R1 = render(Object.assign({}, v, { items: own.filter((it) => it.own === id), stamp: newCanvas(S.w, S.h), view: null, dirty: true }));
            const g = L.canvas.getContext("2d"); g.clearRect(0, 0, L.canvas.width, L.canvas.height); g.drawImage(R1, 0, 0); L.ver = (L.ver || 0) + 1;
          }
        });
        Object.assign(S, view); if (E.applyView) E.applyView();
        v.items = rest; v.dirty = true; v.view = null;
        say(`Vanishing Point: ${own.map((it) => it.name).join(", ")} put into perspective`);
      }
      if (apply) {
        const R = render(v);
        const T = v.target != null ? S.layers.find((l) => l.id === v.target) : null;
        if ((v.items.length || v.touched) && v.into === "layer" && paintable(T)) {
          S.active = S.layers.indexOf(T); E.renderLayersPanel && E.renderLayersPanel();
          E.pxOp("Vanishing Point", (c, g) => { g.drawImage(R, 0, 0); });
          say(`Vanishing Point: put onto "${T.name}"`);
        } else if (v.items.length || v.touched) {
          const A = T || E.layer(); let N = null;
          E.structOp("Vanishing Point", () => {
            N = E.makeLayer("Vanishing Point", S.w, S.h); N.canvas.getContext("2d").drawImage(R, 0, 0);
            S.layers = D.insert(S.layers, N, A ? A.id : null, false); S.active = S.layers.indexOf(N);
          });
          if (E.renderLayersPanel) E.renderLayersPanel();
          say(`Vanishing Point: a new layer with ${v.items.length ? v.items.length + " placed picture" + (v.items.length > 1 ? "s" : "") : ""}${v.items.length && v.touched ? " and " : ""}${v.touched ? "the stamping" : ""}`);
        } else say("Vanishing Point: the planes are kept with the document");
      } else say("Vanishing Point closed - nothing put in (the planes are kept)");
      if (E.setTool && !o.keepTool) E.setTool(v.prevTool && v.prevTool !== "vanishpt" ? v.prevTool : "move");
      lastAct = E.layer() ? E.layer().id : null;   // 3.374.0: closing it does not open it again (the text is still picked)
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
        // 3.77.0: the picture carried ROUND THE CORNERS - onto every plane joined to its own (shared edges), unfolded
        for (const { plane, f } of reach(p)) {
          const plB = plOf(plane); if (!plB) continue;
          const mesh = M().gridMesh(24, (s2, t2) => { const q0 = itemPlanePt(it, s2, t2), q1 = f(q0); return toPic(plB, q1[0], q1[1]); });
          g.save(); g.beginPath(); plB.q.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.clip();
          M().drawMesh(g, it.canvas, mesh); g.restore();
        }
      }
      v.view = R; v.dirty = false; return R;
    }
    // 3.87.0: the overlay drawn again once a frame at most (a stroke's moves no longer each redraw the whole picture)
    let drawSoon = false;
    const changed = () => { if (!V) return; V.dirty = true; if (drawSoon) return; drawSoon = true; const go = () => { drawSoon = false; E.drawOverlay(); }; if (root.requestAnimationFrame) root.requestAnimationFrame(go); else setTimeout(go, 16); };
    /** the planes joined to p (through shared edges, any number of folds) with p's coordinates carried onto each:
     *  [{plane, f}] - p itself first (f = as it is) */
    function reach(p) {
      const out = [{ plane: p, f: (x) => x }], seen = new Set([p.id]);
      for (let k = 0; k < out.length && out.length < 64; k++) {
        const A = out[k], plA = plOf(A.plane); if (!plA) continue;
        for (const B of planes()) {
          if (seen.has(B.id)) continue;
          const e = sharedEdge(A.plane, B), plB = e && plOf(B); if (!plB) continue;
          const g1 = foldT(plA, plB, e); if (!g1) continue;
          seen.add(B.id); const f0 = A.f; out.push({ plane: B, f: (x) => g1(f0(x)) });
        }
      }
      return out;
    }
    /** 3.78.0: the pointer as a point of an item's OWN plane - read on whichever joined plane it is over, carried back
     *  across the folds (so a picture is dragged round corners and curves in perspective) | null off them */
    function onItemPlane(it, x, y) {
      const home = planes().find((q) => q.id === it.pl); if (!home) return null;
      const ids = new Set(group(home).map((q) => q.id)), ps = planes();
      for (let i = ps.length - 1; i >= 0; i--) {
        const B = ps[i]; if (!ids.has(B.id) || !inQuad(B.q, x, y)) continue;
        const plB = plOf(B); if (!plB) continue;
        const c = toPlane(plB, x, y); if (B === home) return c;
        const back = reach(B).find((r) => r.plane === home); if (back) return back.f(c);
      }
      const pl = plOf(home); return pl ? toPlane(pl, x, y) : null;     // off every plane: as its own plane goes on
    }
    /** the planes joined to p, p included (shared corners) */
    function group(p) { const out = [p]; for (let k = 0; k < out.length; k++) for (const B of planes()) if (!out.includes(B) && sharedEdge(out[k], B)) out.push(B); return out; }
    const selPlane = () => planes().find((p) => p.id === (V && V.sel)) || null;
    function planeAt(x, y) { const ps = planes(); for (let i = ps.length - 1; i >= 0; i--) if (inQuad(ps[i].q, x, y)) return ps[i]; return null; }

    /* ---- the overlay: the result, the planes' grids, the corners, what is being made */
    E.overlayHooks.push((g, px, cursor) => {
      if (!V) return;
      syncItems();
      g.drawImage(V.items.length ? render() : V.stamp, 0, 0);     // 3.87.0: nothing placed - the stamp layer straight on (no full-size compose)
      for (const p of planes()) {
        const pl = plOf(p), on = p.id === V.sel, col = pl ? (on ? "rgba(38,128,235,1)" : "rgba(38,128,235,.6)") : "rgba(230,40,40,.95)";
        g.strokeStyle = col; g.lineWidth = (on ? 1.2 : 0.8) * px;
        if (pl) for (const [a, b] of gridLines(pl, V.opts.grid)) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
        g.lineWidth = (on ? 2.5 : 1.5) * px; g.beginPath(); p.q.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.stroke();
        if (on || V.mode === "edit" || V.attached != null) for (const c of p.q) {   /* 3.374.0: the text picked - every plane's corners (draggable) */ const r = 4 * px; g.fillStyle = "#fff"; g.fillRect(c[0] - r, c[1] - r, 2 * r, 2 * r); g.strokeRect(c[0] - r, c[1] - r, 2 * r, 2 * r); }
        if (on && V.mode === "edit") for (let k = 0; k < 4; k++) {          // 3.77.0: the edges' middles - drag = move the edge, Ctrl+drag = tear off a plane
          const a = p.q[k], b = p.q[(k + 1) % 4], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = 4.5 * px;
          g.fillStyle = "#ff8a00"; g.beginPath(); g.moveTo(m[0], m[1] - r); g.lineTo(m[0] + r, m[1]); g.lineTo(m[0], m[1] + r); g.lineTo(m[0] - r, m[1]); g.closePath(); g.fill(); g.stroke();
        }
      }
      if (V.mode === "edit") { const gb = groupBox(); if (gb && gb.g.length > 1) {      // 3.78.0: the group's box - its corners resize it
        g.save(); g.setLineDash([5 * px, 4 * px]); g.strokeStyle = "rgba(255,138,0,.8)"; g.lineWidth = px; g.beginPath(); gb.h.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.stroke(); g.restore();
        for (const c of gb.h) { const r = 5 * px; g.fillStyle = "#ff8a00"; g.fillRect(c[0] - r, c[1] - r, 2 * r, 2 * r); g.strokeStyle = "#1a1a1a"; g.strokeRect(c[0] - r, c[1] - r, 2 * r, 2 * r); }
      } }
      if (V.pending.length) {
        g.strokeStyle = "#ff8a00"; g.lineWidth = 1.5 * px; g.beginPath(); V.pending.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1])));
        if (cursor) g.lineTo(cursor[0], cursor[1]); g.stroke();
        for (const c of V.pending) { g.fillStyle = "#ff8a00"; g.fillRect(c[0] - 3 * px, c[1] - 3 * px, 6 * px, 6 * px); }
      }
      const it = V.items[V.active];
      if (it && V.mode === "place") { const p0 = planes().find((x) => x.id === it.pl), pl0 = plOf(p0); if (pl0) {
          // 3.86.0 (Tim: "don't show the layers bounding boxes when in the vp grid, only show the handles at the edges and middle
          // for easy transforms"): no box - corners (size), the edges' middles (stretch one way), the middle (move), the round one (turn)
          const r = 4 * px, hh = itemHandles(pl0, it), rh = hh.find((h) => h.kind === "rot").p, top = hh[4].p;
          g.strokeStyle = "#ff8a00"; g.lineWidth = px; g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(rh[0], rh[1]); g.stroke();
          for (const h of hh) {
            g.lineWidth = px; g.strokeStyle = "#1a1a1a";
            if (h.kind === "move") { g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.arc(h.p[0], h.p[1], r * 1.4, 0, Math.PI * 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(h.p[0] - r, h.p[1]); g.lineTo(h.p[0] + r, h.p[1]); g.moveTo(h.p[0], h.p[1] - r); g.lineTo(h.p[0], h.p[1] + r); g.stroke(); }
            else if (h.kind === "rot") { g.fillStyle = "#ff8a00"; g.beginPath(); g.arc(h.p[0], h.p[1], r * 1.2, 0, Math.PI * 2); g.fill(); g.stroke(); }
            else { g.fillStyle = h.kind === "size" ? "#fff" : "#ffd9b0"; g.fillRect(h.p[0] - r, h.p[1] - r, 2 * r, 2 * r); g.strokeRect(h.p[0] - r, h.p[1] - r, 2 * r, 2 * r); }
          } } }
      for (const m of V.mode === "measure" ? V.measures || [] : []) {                                          // 3.85.0: 📏
        const pcs = pcsOf(m.pl), n = 24, pts = []; for (let i = 0; i <= n; i++) { const q = picOfHome(pcs, [m.a[0] + (m.b[0] - m.a[0]) * i / n, m.a[1] + (m.b[1] - m.a[1]) * i / n]); if (q) pts.push(q); }
        if (pts.length < 2) continue;
        g.save(); g.strokeStyle = m === V.meas ? "#ff8a00" : "#ffd000"; g.lineWidth = 2 * px; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
        const mid = pts[Math.floor(pts.length / 2)], t = fmtLen(m.len); g.font = `bold ${12 * px}px sans-serif`; const w = g.measureText(t).width;
        g.fillStyle = "rgba(0,0,0,.7)"; g.fillRect(mid[0] + 6 * px, mid[1] - 16 * px, w + 8 * px, 16 * px); g.fillStyle = "#fff"; g.fillText(t, mid[0] + 10 * px, mid[1] - 4 * px); g.restore();
      }
      if (V.mq && V.mode === "marquee") {                // 3.80.0: the marquee in perspective (round the folds), marching-ants style
        const pcs = pcsOf(V.mq.pl), ln = (r, col) => { const o = rectOutline(pcs, r, 24); if (o.length < 3) return; g.beginPath(); o.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.strokeStyle = col; g.stroke(); };
        g.save(); g.lineWidth = 1.2 * px; g.setLineDash([5 * px, 4 * px]); ln(V.mq.r, "#000"); g.lineDashOffset = 5 * px; ln(V.mq.r, "#fff");
        if (V.float && V.float.kind === "fill" && V.drag) { g.lineDashOffset = 0; ln(shiftRect(V.float.r0, [-V.float.off[0], -V.float.off[1]]), "#ff8a00"); }
        g.restore();
      }
      if (V.mode === "stamp" || V.mode === "brush") {
        if (V.srcPt && V.mode === "stamp") { const s = V.srcPt.pic; g.strokeStyle = "#ff8a00"; g.lineWidth = 1.5 * px; g.beginPath(); g.moveTo(s[0] - 8 * px, s[1]); g.lineTo(s[0] + 8 * px, s[1]); g.moveTo(s[0], s[1] - 8 * px); g.lineTo(s[0], s[1] + 8 * px); g.stroke(); }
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
    /** 3.87.0: the flattened picture kept while nothing in the document changed (a stroke no longer flattens it again) */
    let srcCache = null;
    const docKey = () => (V.opts.sample || "all") + "|" + (V.target || "") + "|" + S.w + "x" + S.h + "|" + S.layers.map((l) => [l.id, l.ver || 0, l.visible !== false ? 1 : 0, l.opacity == null ? 1 : l.opacity, l.blend || "", l.canvas ? l.canvas.width : 0, (l.mask && l.mask.ver) || 0].join(":")).join(",") + "|" + (V.hidden || []).map((h) => h.id).join(",");
    function sourcePixels() {
      const key = docKey(); if (srcCache && srcCache.key === key) return srcCache.data;
      const data = sourcePixels0(); srcCache = { key, data }; return data;
    }
    function sourcePixels0() {
      if (V.opts.sample === "layer") { const L = targetL() || E.layer(); if (L && L.canvas && L.canvas.width === S.w && L.canvas.height === S.h) return L.canvas.getContext("2d").getImageData(0, 0, S.w, S.h).data; }
      // 3.79.0: a layer shown on the grid is hidden meanwhile - it still counts as what is there to copy
      const back = (V.hidden || []).map((h) => S.layers.find((l) => l.id === h.id)).filter(Boolean).map((L) => [L, L.visible]); back.forEach(([L]) => { L.visible = true; });
      try { const F = E.flatten(); return F.getContext("2d").getImageData(0, 0, S.w, S.h).data; } finally { back.forEach(([L, v]) => { L.visible = v; }); }
    }
    /* ---- 3.83.0: STROKES - ⎘ the stamp (round the folds, Heal) and 🖌 the brush, both lying on the plane. A stroke starts on
       a plane and goes on round every plane joined to it (the pointer read on whichever one it is over - onItemPlane) */
    const hexRgb = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || "")); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    function strokeAt(x, y, first) {
      const w = S.w, h = S.h, o = V.opts, R = Math.max(1, o.size / 2);
      if (first) {
        const p = planeAt(x, y), pl = plOf(p); if (!pl) return false;
        const base = V.stamp.getContext("2d").getImageData(0, 0, w, h);
        V.hist.push(base); if (V.hist.length > 12) V.hist.shift(); V.touched = true;
        const st = V.stroke = { kind: V.mode, pl: p.id, pcs: pcsOf(p.id), at: toPlane(pl, x, y), last: null, base, box: null };
        if (st.kind === "stamp") {
          st.sPcs = pcsOf(V.srcPt.pl); V.src = sourcePixels();
          if (o.sheal !== "off") { st.vis0 = visiblePixels(); st.pure = st.vis0.slice(); st.mask = new Uint8Array(w * h); }
        } else { st.mask = new Uint8Array(w * h); st.rgb = hexRgb(o.bcol); }
      }
      const st = V.stroke; if (!st) return false;
      const c = onItemPlane({ pl: st.pl }, x, y); if (!c) return false;
      if (st.last && Math.hypot(c[0] - st.last[0], c[1] - st.last[1]) < R * 0.25) return true;
      const steps = st.last ? Math.max(1, Math.ceil(Math.hypot(c[0] - st.last[0], c[1] - st.last[1]) / (R * 0.25))) : 1, from = st.last || c;
      const g = V.stamp.getContext("2d");
      if (st.kind === "stamp") {
        // 3.87.0: only the box this move paints is read and written back (was the whole picture each move)
        const ring = st.pure ? 1.3 : 1, cs = []; let bx = null;
        for (let k = 1; k <= steps; k++) { const t = k / steps, cc = [from[0] + (c[0] - from[0]) * t, from[1] + (c[1] - from[1]) * t]; cs.push(cc); bx = union(bx, rectBox(st.pcs, { u: cc[0] - R * ring, v: cc[1] - R * ring, w: 2 * R * ring, h: 2 * R * ring }, w, h)); }
        if (bx && bx.x1 > bx.x0 && bx.y1 > bx.y0) {
          const db = { x0: bx.x0, y0: bx.y0, w: bx.x1 - bx.x0, h: bx.y1 - bx.y0 }, dd = g.getImageData(db.x0, db.y0, db.w, db.h);
          for (const cc of cs) st.box = union(st.box, foldStampDab(dd.data, V.src, w, h, { pcs: st.pcs, sPcs: st.sPcs, c: cc, aD: st.at, aS: V.srcPt.at, R, hardness: o.hard / 100, opacity: o.opacity / 100, pure: st.pure, mask: st.mask, dbox: db }));
          g.putImageData(dd, db.x0, db.y0);
        }
      } else {
        let bb = null;
        for (let k = 1; k <= steps; k++) { const t = k / steps, cc = [from[0] + (c[0] - from[0]) * t, from[1] + (c[1] - from[1]) * t]; bb = union(bb, maskDab(st.mask, w, h, { pcs: st.pcs, c: cc, R, hardness: o.hard / 100 })); }
        if (bb && bb.x1 > bb.x0 && bb.y1 > bb.y0) {
          st.box = union(st.box, bb);
          const id = g.createImageData(bb.x1 - bb.x0, bb.y1 - bb.y0); id.data.set(paintOver(st.base.data, st.mask, w, bb, st.rgb, o.opacity / 100)); g.putImageData(id, bb.x0, bb.y0);
        }
      }
      st.last = c; changed(); return true;
    }
    /** the stroke let go: ⎘ with Heal - the copy blended with the light and colour where it landed (Poisson, the copy alone as
     *  the texture; Luminance: its own colour) - redone from the stroke's start over its box. -> a promise (the waiting pill) */
    function strokeEnd() {
      const st = V.stroke; V.stroke = null;
      if (!st || st.kind !== "stamp" || !st.pure || !st.box) return null;
      const Rt = root.PCRetouch; if (!Rt || !Rt.poisson) return null;
      const go = () => {
        const w = S.w, h = S.h, b = st.box, m = new Uint8Array(w * h);
        for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const i = y * w + x; if (st.mask[i]) m[i] = 255; }
        let hd = Rt.poisson(st.vis0, st.pure, m, w, h, { iters: 300 }); if (V.opts.sheal === "lum") hd = healLum(st.pure, hd, m, w, b);
        const bw = b.x1 - b.x0, bh = b.y1 - b.y0; if (bw <= 0 || bh <= 0) return true;
        const g = V.stamp.getContext("2d"), id = g.createImageData(bw, bh), B = st.base.data, V0 = st.vis0;
        for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
          const i = (b.y0 + y) * w + b.x0 + x, j = i * 4, t = (y * bw + x) * 4, wt = st.mask[i] / 255;
          if (!wt) { for (let k = 0; k < 4; k++) id.data[t + k] = B[j + k]; continue; }
          for (let k = 0; k < 3; k++) id.data[t + k] = Math.round(V0[j + k] * (1 - wt) + hd[j + k] * wt);
          id.data[t + 3] = Math.round(V0[j + 3] * (1 - wt) + st.pure[j + 3] * wt);
        }
        g.putImageData(id, b.x0, b.y0); changed(); return true;
      };
      if (root.H3Busy && root.H3Busy.heavy) { V.busy = true; return Promise.resolve(root.H3Busy.heavy(V.opts.sheal === "lum" ? "Vanishing Point: healing (luminance)" : "Vanishing Point: healing", go)).finally(() => { if (V) V.busy = false; }); }
      return go();
    }

    /* ---- placing */
    function layerPicture(L) { return L && L.canvas ? canvasPicture(L.canvas) : null; }
    /** 3.370.0: a canvas's visible part (its alpha box) | null */
    /** 3.373.0: the box of a picture's drawn pixels (alpha > 8) | null */
    function drawnBox(c) {
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return x1 < 0 ? null : { x0, y0, x1, y1 };
    }
    /** 3.373.0: a picture's part in box b */
    function cropTo(c, b) { const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, o = newCanvas(w, h); o.getContext("2d").drawImage(c, b.x0, b.y0, w, h, 0, 0, w, h); return o; }
    /** 3.373.0: an item moved on its plane by how far a flat picture's middle (box b) is from ref {cx, cy} (flat pixels -> plane units) */
    function shiftFor(it, b, ref) {
      const o = Object.assign({}, it); if (!b || !ref) return o;
      const dx = ((b.x0 + b.x1) / 2 - ref.cx) * it.k * (it.sx || 1), dy = ((b.y0 + b.y1) / 2 - ref.cy) * it.k * (it.sy || 1);
      const a = (+it.rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
      o.u = +it.u + dx * c - dy * sn; o.v = +it.v + dx * sn + dy * c; return o;
    }
    function canvasPicture(c) {
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, o = newCanvas(w, h); o.getContext("2d").drawImage(c, x0, y0, w, h, 0, 0, w, h); return o;
    }
    function place(own) {
      const p = selPlane() || planes()[0], pl = plOf(p); if (!pl) return say("make a plane first (⊞ Create Plane)");
      const L = own || S.layers.find((l) => l.id === V.opts.layer) || E.layer();
      let was = null;                                    // 3.370.0: a type / shape layer applied live before - back flat, at its place on the plane
      if (own && own.vp && own.vp.item) { was = own.vp; delete own.vp; if (D.isLive && D.isLive(own) && D.rasterize) D.rasterize(own); }
      // 3.374.1 (Tim: "allow anything inside a vanishing point grid to be rotated and scaled"): a PICTURE layer put on the grid stays live
      // too - its flat pixels kept (L.vpPic), the layer drawn from them onto its plane (drawPix) - so it can be picked, moved, sized and
      // turned on the grid again later. A picture painted on since it was put there (L.ver moved) is taken as it is now
      let pixWas = false;
      if (own && own.type === "pixel" && own.canvas) {
        const g = own.canvas.getContext("2d");
        if (was && own.vpPic && own.ver === own._vpVer) { g.clearRect(0, 0, own.canvas.width, own.canvas.height); g.drawImage(own.vpPic, 0, 0); pixWas = true; }
        else { was = null; own.vpPic = newCanvas(own.canvas.width, own.canvas.height); own.vpPic.getContext("2d").drawImage(own.canvas, 0, 0); }
        own.ver = (own.ver || 0) + 1; own._vpVer = own.ver; own._vpSig = "flat";
      }
      if (own) {                                         // 3.78.0: the LAYER ITSELF goes into perspective: hidden while here, its pixels replaced on Apply
        if (V.items.some((it) => it.own === L.id)) { if (was) own.vp = was; say(`🖼 ${L.name} is already on the planes - drag it`); return null; }
        V.hidden = V.hidden || []; if (!V.hidden.some((h) => h.id === L.id)) V.hidden.push({ id: L.id, vis: L.visible !== false }); L.visible = false; if (E.renderSoon) E.renderSoon();
      }
      const pic = layerPicture(L); if (!pic) { if (was) { own.vp = was; if (D.rasterize) D.rasterize(own); } return say("that layer has nothing to place"); }
      const gw = Math.max(pl.W, (() => { const b = boxOf(group(p)); return b.x1 - b.x0; })());   // 3.78.0: on a strip of a curve - sized to the whole surface
      const k = Math.min(gw * 0.6 / pic.width, pl.H * 0.6 / pic.height);
      V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) });
      const at = was && planes().some((x) => x.id === was.item.pl) ? pickItem(shiftFor(was.item, was.ref ? drawnBox(L.canvas) : null, was.ref)) : { pl: p.id, u: pl.W / 2, v: pl.H / 2, k, rot: 0 };   // 3.370.0; 3.373.0: where its letters are now (typed on since)
      V.items.push(Object.assign({ canvas: pic, w: pic.width, h: pic.height, name: L.name, src: L.id, sig: sigOf(L), cv: L.canvas }, at, own ? { own: L.id } : {}, was ? { vpWas: was } : {}, own && own.type === "pixel" ? { pix: true } : {}));
      V.active = V.items.length - 1; V.mode = "place"; changed(); E.renderOptions();
      say(`🖼 ${L.name} is on the plane - drag it on the plane; Size / Turn on the bar`);
    }
    /* ---- 3.81.0 (Tim: "allow me to still edit the text/shapes while in vanishing point grid, including rotation, preset,
       color, size, font etc.."): a placed picture FOLLOWS ITS LAYER - a text / a shape / a picture changed while Vanishing
       Point is open (Properties, Character, the bar's ✎ row below, a preset, painting) is taken again, in perspective */
    function sigOf(L) { try { return [L.ver || 0, L.canvas ? L.canvas.width + "x" + L.canvas.height : "", JSON.stringify(L.text || L.shape || L.fill || null)].join("|"); } catch (e) { return String(L.ver || 0); } }
    function syncItems() {
      if (!V) return false; let any = false;
      for (const it of V.items) {
        const L = it.src != null ? S.layers.find((l) => l.id === it.src) : null; if (!L) continue;
        const sg = sigOf(L); if (sg === it.sig && L.canvas === it.cv) continue;
        it.sig = sg; it.cv = L.canvas; const pic = layerPicture(L); if (!pic) continue;
        it.canvas = pic; it.w = pic.width; it.h = pic.height; any = true;
      }
      if (any) V.dirty = true;
      return any;
    }
    /** the layer of the picked placed picture (a text / a shape is edited from the bar) */
    const itemLayer = () => { const it = V && V.items[V.active]; return it && it.src != null ? S.layers.find((l) => l.id === it.src) || null : null; };
    function editWords() { const L = itemLayer(); if (!L || L.type !== "text") return false; E.ui.dialog("✎ The words", `<textarea id="vpTStrIn" rows="4" style="width:100%">${esc(L.text.str)}</textarea>`, (d) => { const v = d.querySelector("#vpTStrIn").value; if (v.trim()) editLayer("text", (x) => { x.text.str = v; }); E.renderOptions(); }, { okLabel: "✔ Change" }); return true; }
    function editLayer(label, f) {
      const L = itemLayer(); if (!L) return;
      E.setLayer(L, label, (x) => f(x)); syncItems(); E.drawOverlay(); if (E.ui.props) E.ui.props();
    }

    function undoStep() {
      const h = V.hist.pop(); if (!h) return say("nothing to take back in Vanishing Point");
      if (h.items) { V.items = h.items; V.active = Math.min(V.active, V.items.length - 1); }
      else if (h.img) { V.stamp.getContext("2d").putImageData(h.img, 0, 0); V.mq = h.mq; V.float = null; }      // 3.80.0: a marquee drag
      else V.stamp.getContext("2d").putImageData(h, 0, 0);
      changed(); E.renderOptions();
    }

    /* ---- 3.80.0: ⬚ the marquee - move / copy / fill in perspective */
    function pcsOf(id) { const p = planes().find((q) => q.id === id); return p ? piecesOf(reach(p).map((r) => ({ pl: plOf(r.plane), f: r.f }))) : []; }
    /** what is there to move: what the stamp copies (sourcePixels) with this session's stamping and moving over it */
    function visiblePixels() {
      const c = newCanvas(S.w, S.h), g = c.getContext("2d"), id = g.createImageData(S.w, S.h); id.data.set(sourcePixels()); g.putImageData(id, 0, 0); g.drawImage(V.stamp, 0, 0);
      return g.getImageData(0, 0, S.w, S.h).data;
    }
    const union = (a, b) => (!a ? b : !b ? a : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
    /** the drag's result on the stamp layer - live (final = false: the copy only) or on letting go (final: the hole a move
     *  leaves filled from round it, then Heal). -> a promise when it shows the waiting pill */
    function mqRun(final) {
      const F = V && V.float; if (!F || !V.mq) return null;
      const pcs = pcsOf(V.mq.pl); if (!pcs.length) return null;
      const w = S.w, h = S.h, o = V.opts, Rt = root.PCRetouch, moved = Math.abs(F.off[0]) + Math.abs(F.off[1]) > 0.5;
      const go = () => {
        if (!F.work) F.work = F.vis.slice();
        else if (F.lastBox) { const b = F.lastBox; for (let y = b.y0; y < b.y1; y++) F.work.set(F.vis.subarray((y * w + b.x0) * 4, (y * w + b.x1) * 4), (y * w + b.x0) * 4); }
        const dest = F.kind === "fill" ? F.r0 : shiftRect(F.r0, F.off);
        const cp = mqCopy(F.work, F.vis, w, h, { pcs, r: dest, off: F.off, feather: o.feather, opacity: o.mqOp / 100 });
        let box = cp.box;
        if (final && F.kind === "move" && moved && Rt && Rt.inpaint) {      // the place it came from: filled from round it (content-aware)
          const hm = rectMask(pcs, F.r0, w, h, 0), hole = new Uint8Array(w * h); let any = false;
          for (let i = 0; i < hole.length; i++) if (hm.mask[i] > 127 && cp.mask[i] < 250) { hole[i] = 255; any = true; }
          if (any) {
            const fill = Rt.inpaint(F.work, w, h, hole, { seed: 9, margin: 1.5 });
            for (let i = 0; i < hole.length; i++) if (hole[i]) { const t = 1 - cp.mask[i] / 255; for (let k = 0; k < 4; k++) F.work[i * 4 + k] = F.work[i * 4 + k] * (1 - t) + fill[i * 4 + k] * t; }
            box = union(box, hm.box);
          }
        }
        if (final && o.heal !== "off" && Rt && Rt.poisson && cp.box) {        // Heal: the copy blended with where it landed
          const m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = cp.mask[i] > 127 ? 255 : 0;
          // the texture to keep: the copy ALONE (not pasted - a pasted edge's own step would be kept), a ring wider than it
          // so the solve reads the copy's gradients right up to its edge (a few picture px, in plane px)
          const bx = cp.box, e = 4 * Math.max(dest.w / Math.max(1, bx.x1 - bx.x0), dest.h / Math.max(1, bx.y1 - bx.y0)) + 1;
          const pure = F.vis.slice(); mqCopy(pure, F.vis, w, h, { pcs, r: { u: dest.u - e, v: dest.v - e, w: dest.w + 2 * e, h: dest.h + 2 * e }, off: F.off });
          let hd = Rt.poisson(F.work, pure, m, w, h, { iters: 300 }); if (o.heal === "lum") hd = healLum(pure, hd, m, w, cp.box);
          const b = cp.box; for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const j = y * w + x; if (m[j]) for (let k = 0; k < 3; k++) F.work[j * 4 + k] = hd[j * 4 + k]; }
        }
        const g = V.stamp.getContext("2d"), all = union(box, F.lastBox);
        if (all) {
          const bw = all.x1 - all.x0, bh = all.y1 - all.y0;
          if (bw > 0 && bh > 0) {
            const id = g.createImageData(bw, bh), B = F.base.data, Wk = F.work, Vs = F.vis;
            for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
              const j = ((all.y0 + y) * w + all.x0 + x) * 4, t = (y * bw + x) * 4;
              const ch = Wk[j] !== Vs[j] || Wk[j + 1] !== Vs[j + 1] || Wk[j + 2] !== Vs[j + 2] || Wk[j + 3] !== Vs[j + 3], A = ch ? Wk : B;
              id.data[t] = A[j]; id.data[t + 1] = A[j + 1]; id.data[t + 2] = A[j + 2]; id.data[t + 3] = ch ? Math.max(Wk[j + 3], Vs[j + 3]) : B[j + 3];
            }
            g.putImageData(id, all.x0, all.y0);
          }
        }
        F.lastBox = box; changed(); if (final) E.renderOptions();
        return true;
      };
      if (final && ((F.kind === "move" && moved) || o.heal !== "off") && root.H3Busy && root.H3Busy.heavy) {
        V.busy = true;
        return Promise.resolve(root.H3Busy.heavy(o.heal !== "off" ? "Vanishing Point: healing" : "Vanishing Point: filling where it was", go)).finally(() => { if (V) V.busy = false; });
      }
      return go();
    }

    /* ---- 3.85.0: planes and placing (VP-CATCHUP-PLAN release 3) */
    /** a torn-off plane turned round its edge to an exact angle, depth in its parent's own units (cameraOf / tearAt) */
    function tearTo(p, deg, len) {
      if (!p || !p.tear || p.tear.from == null) return null;
      const par = planes().find((x) => x.id === p.tear.from), pp = plOf(par); if (!pp) return say("the plane it was torn off is gone");
      const k = p.tear.k, L = len > 0 ? len : (k % 2 === 1 ? pp.W : pp.H), q = tearAt(pp, k, deg, L, cameraOf(pp, S.w, S.h));
      if (!q) { say(`∠ ${deg}° would put that plane behind the camera - try another angle`); E.renderOptions(); return null; }
      const oldQ = p.q.map((c) => c.slice());
      p.q = q; p.tear.angle = deg; p.tear.len = L;
      // a plane joined to this one at its far corners keeps up (the shared corners move with it)
      for (const B of planes()) if (B !== p && B !== par) B.q = B.q.map((c) => { const i = oldQ.findIndex((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) <= 1); return i >= 0 ? q[i].slice() : c; });
      changed(); E.renderOptions(); say(`∠ the plane at ${deg}° to the one it was torn off, ${Math.round(L)} deep`);
      return q;
    }
    /** ✥ the picked placed picture's handles: a corner (size) / the round one beyond its top (turn) -> a drag | null */
    /** the picked placed picture's handles (picture px): corners = size, the edges' middles = stretch that way, the middle =
     *  move, the round one beyond its top = turn */
    function itemHandles(pl, it) {
      const pcs = pcsOf(it.pl), P = (s2, t2) => { const q = itemPlanePt(it, s2, t2); return picOfHome(pcs, q) || toPic(pl, q[0], q[1]); };   // round the folds
      return [[0, 0, "size"], [1, 0, "size"], [1, 1, "size"], [0, 1, "size"], [0.5, 0, "sy"], [1, 0.5, "sx"], [0.5, 1, "sy"], [0, 0.5, "sx"]].map(([a, b, kind]) => ({ kind, p: P(a, b) }))
        .concat([{ kind: "move", p: P(0.5, 0.5) }, { kind: "rot", p: P(0.5, -0.18) }]);
    }
    function itemHandleAt(x, y) {
      const it = V.items[V.active]; if (!it) return null;
      const p = planes().find((z) => z.id === it.pl), pl = plOf(p); if (!pl) return null;
      const r = 8 / (S.zoom || 1), P0 = onItemPlane(it, x, y); if (!P0) return null;
      const order = ["rot", "size", "sx", "sy", "move"], hs = itemHandles(pl, it).filter((h) => Math.hypot(h.p[0] - x, h.p[1] - y) <= r).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
      const h = hs[0]; if (!h) return null;
      if (h.kind === "rot") return { kind: "irot", it, rot0: +it.rot || 0, a0: Math.atan2(P0[1] - it.v, P0[0] - it.u) };
      if (h.kind === "size") return { kind: "iscale", it, k0: it.k, d0: Math.max(1, Math.hypot(P0[0] - it.u, P0[1] - it.v)) };
      if (h.kind === "move") return { kind: "item", it, du: it.u - P0[0], dv: it.v - P0[1] };
      const loc = itemLocal(it, P0);
      return { kind: "istretch", it, axis: h.kind, s0: it[h.kind] || 1, l0: Math.max(0.5, Math.abs(h.kind === "sx" ? loc[0] : loc[1])) };
    }
    /** a plane point in the picture's own turned frame round its middle */
    function itemLocal(it, P) { const a = -(+it.rot || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), dx = P[0] - it.u, dy = P[1] - it.v; return [dx * c - dy * sn, dx * sn + dy * c]; }
    const fmtLen = (len) => { const u = S.vp && S.vp.unit; return u && u.per > 0 ? `${Math.round(len / u.per * 100) / 100} ${u.name}` : `${Math.round(len * 10) / 10} px on the plane`; };
    /** ▦ every plane's grid drawn onto a new layer */
    function gridToLayer() {
      if (!planes().length) return null;
      let N = null; const view = { zoom: S.zoom, panX: S.panX, panY: S.panY, userView: S.userView };
      E.structOp("Vanishing Point grid", () => {
        N = E.makeLayer("Vanishing Point Grid", S.w, S.h); const g = N.canvas.getContext("2d"); g.strokeStyle = "rgba(38,128,235,1)"; g.lineWidth = 1;
        for (const p of planes()) { const pl = plOf(p); if (!pl) continue; for (const [a, b] of gridLines(pl, V.opts.grid)) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } g.lineWidth = 2; g.beginPath(); p.q.forEach((c, i) => (i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1]))); g.closePath(); g.stroke(); g.lineWidth = 1; }
        const A = E.layer(); S.layers = D.insert(S.layers, N, A ? A.id : null, false); S.active = S.layers.indexOf(N);
      });
      Object.assign(S, view); if (E.applyView) E.applyView(); if (E.renderLayersPanel) E.renderLayersPanel(); E.drawOverlay();
      say(`▦ the grid of ${planes().length} plane${planes().length === 1 ? "" : "s"} is on a new layer "${N ? N.name : ""}"`);
      return N;
    }

    /* ---- the tool */
    const MODES = [["create", "⊞ Create Plane", "Click the four corners of something flat"], ["edit", "✥ Edit Plane", "Drag a plane's corners, or inside it to move it; Delete removes it"],
      ["place", "✋ Move", "Move, size, stretch and turn what is on the grid (the Move tool comes here too); + Place puts another layer's picture on a plane"], ["marquee", "⬚ Marquee", "Draw a rectangle on a plane; drag it = move its pixels along the plane, Alt+drag = a copy, Ctrl+drag = fill it from where you drag"],
      ["stamp", "⎘ Stamp", "Alt+click a source on a plane, then paint - a clone in perspective, round the folds of joined planes; Heal blends it"],
      ["brush", "🖌 Brush", "Paint in perspective - the brush lies on the plane (smaller far away) and goes round the folds"],
      ["measure", "📏 Measure", "Drag along a plane to measure in its own units (round the folds too); set what a line is in cm / m / in to measure the rest"]];
    const num = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" step="1" value="${Math.round(v)}" style="width:${w}px" title="${esc(tip)}">`;
    E.tools.vanishpt = {
      id: "vanishpt", name: "Vanishing Point", cursor: "crosshair",
      options() {
        if (!V) return `<span style="color:var(--pc-dim)">Filter ▸ Vanishing Point… opens it</span>`;
        const it = V.items[V.active], o = V.opts;
        const modes = MODES.map(([m, l, tip]) => `<button class="ghost tg${V.mode === m ? " on" : ""}" data-vpm="${m}" title="${esc(tip)}">${l}</button>`).join("");
        let more = `<span title="The grid's spacing on the plane">Grid</span>${num("vpGrid", o.grid, 4, 2000, 52, "Grid (plane px)")}`;
        if (V.mode === "create" || V.mode === "edit") more += `<select id="vpPre" title="A ready-made set of joined planes">${PRESETS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select><button class="ghost" id="vpPreAdd" title="Put the preset in the middle of the picture - drag its orange box corners (or Alt+drag a plane) to resize it, drag a plane to move it, its corners to fit">+ Preset</button>`;
        const edRow = !!(itemLayer() && /^(text|shape)$/.test(itemLayer().type) && /^(place|marquee|edit)$/.test(V.mode));   // 3.81.0: room for the ✎ row
        { const sp = V.mode === "edit" ? selPlane() : null, par = sp && sp.tear && sp.tear.from != null ? planes().find((x) => x.id === sp.tear.from) : null;     // 3.85.0
          if (par && plOf(par)) { const pp = plOf(par), dep = sp.tear.len || (sp.tear.k % 2 === 1 ? pp.W : pp.H);
            more += `<span title="The angle between this plane and the one it was torn off: 90° = turned away (a box's side), 180° = carrying on flat, 270° = towards you">∠ Angle</span>${num("vpTAng", sp.tear.angle == null ? 90 : sp.tear.angle, 1, 359, 48, "Angle (°)")}<span>°</span><span title="How deep it goes, in the other plane's own units">Depth</span>${num("vpTLen", dep, 1, 20000, 54, "Depth (plane px)")}`; } }
        if (V.mode === "edit") more += `<button class="ghost" id="vpGridL" title="Draw every plane's grid onto a new layer"${planes().length ? "" : " disabled"}>▦ Grid → layer</button>`;
        if (V.mode === "measure") { const u = (S.vp && S.vp.unit) || null, m = V.meas;
          more += `<span style="color:var(--pc-dim)">${m ? "this line: <b>" + esc(fmtLen(m.len)) + "</b>" : "drag along a plane"}</span>`
            + `<span title="Say what the last line really is - every length is then shown in that unit">= </span><input type="number" id="vpMVal" min="0.001" step="any" value="${m && u ? Math.round(m.len / u.per * 100) / 100 : ""}" placeholder="real length" style="width:70px">`
            + `<select id="vpMUnit">${["cm", "m", "mm", "in", "ft"].map((x) => `<option${u && u.name === x ? " selected" : ""}>${x}</option>`).join("")}</select><button class="ghost" id="vpMSet" title="The last line is this long - set the scale"${m ? "" : " disabled"}>Set scale</button>`
            + `<button class="ghost" id="vpMClr" title="Take the measuring lines off"${(V.measures || []).length ? "" : " disabled"}>✕ Lines</button>`; }
        if (V.mode === "edit") more += `<button class="ghost" id="vpDel" title="Remove the picked plane"${selPlane() ? "" : " disabled"}>🗑 Plane</button>`
          + `<button class="ghost" id="vpCurve" title="Bend the picked plane into a curve (a column, a can, a curved wall): strips joined side by side - a picture placed on it goes round"${selPlane() ? "" : " disabled"}>⌒ Curve…</button>`
          + (edRow ? "" : `<span style="color:var(--pc-dim)" title="Drag an edge's orange middle to move the edge; Ctrl+drag it to tear off a plane round the corner">${planes().length} plane${planes().length === 1 ? "" : "s"} · Ctrl+drag an edge ◆ = round a corner</span>`);
        if (V.mode === "place") {
          more += `<select id="vpLayer" title="The layer whose picture is placed">${S.layers.slice().reverse().filter((l) => l.canvas && l.type !== "group").map((l) => `<option value="${l.id}"${l.id === (o.layer || (E.layer() || {}).id) ? " selected" : ""}>${esc(l.name)}</option>`).join("")}</select>`
            + `<button class="ghost" id="vpPlace" title="Put it on the picked plane">+ Place</button>` + (edRow ? "" : `<span style="color:var(--pc-dim)" title="Click a layer in the Layers panel: that layer goes onto the picked plane - ✔ Apply turns its own pixels into the perspective version">or click a layer</span>`)
            + (it && !edRow ? `<span>Size</span>${num("vpK", it.k * 100, 1, 5000, 60, "Size (%)")}<span>%</span><span>Turn</span>${num("vpRot", it.rot, -360, 360, 52, "Turn (°)")}<span>°</span><button class="ghost" id="vpItemDel" title="Take this picture off">✕</button>` : "");
        }
        { const IL = itemLayer();                    // 3.81.0: the picked picture's text / shape edited here (it follows on the grid)
          if (IL && IL.type === "text" && IL.text && (V.mode === "place" || V.mode === "marquee" || V.mode === "edit")) {
            const t = IL.text, fonts = Object.keys((D && D.FONT_STACK) || {}).filter((f) => !/^(serif|sans-serif|monospace)$/.test(f));
            more += `<span class="sep"></span><span title="The text on the grid - edited here, in Properties or Character; it follows in perspective">✎</span>`
              + `<select id="vpTFont" title="Font" style="max-width:96px">${(t.font && !fonts.includes(t.font) ? [t.font] : []).concat(fonts).map((f) => `<option${f === t.font ? " selected" : ""}>${esc(f)}</option>`).join("")}</select>`
              + `${num("vpTSize", t.size || 48, 1, 2000, 50, "Font size (px)")}<input type="color" id="vpTCol" value="${esc(/^#[0-9a-f]{6}$/i.test(t.color || "") ? t.color : "#000000")}" title="Colour">`
              + `<span title="The text turned (°)">⟳</span>${num("vpTRot", t.rot || 0, -360, 360, 48, "Rotate (°)")}<button class="ghost" id="vpTStr" title="Change the words">Aa…</button>`
              + `<label title="✏ Edit with the AI on this text: the whole canvas is sent white with the words as a LINE DRAWING (black outlines) - the model re-draws them at their own size and place; off = in their own colours. The white is taken out and the result goes onto the plane" style="white-space:nowrap"><input type="checkbox" id="vpAiLines"${E.store.get("vp.aiLines", true) !== false ? " checked" : ""}>✏ lines</label>`;
          } else if (IL && IL.type === "shape" && IL.shape && (V.mode === "place" || V.mode === "marquee" || V.mode === "edit")) {
            const sh = IL.shape, hx = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : d);
            more += `<span class="sep"></span><span title="The shape on the grid - edited here or in Properties; it follows in perspective">✎ Shape</span>`
              + `<label title="Fill"><input type="checkbox" id="vpSFOn"${sh.fillOn !== false ? " checked" : ""}><input type="color" id="vpSF" value="${hx(sh.fill, "#2680eb")}"></label>`
              + `<label title="Stroke"><input type="checkbox" id="vpSSOn"${sh.strokeOn ? " checked" : ""}><input type="color" id="vpSS" value="${hx(sh.stroke, "#000000")}"></label>${num("vpSSW", sh.strokeW || 0, 0, 500, 44, "Stroke width (px)")}`;
          }
        }
        if (V.mode === "marquee") more += `<span title="A soft edge, on the plane">Feather</span>${num("vpFeather", o.feather, 0, 500, 48, "Feather (plane px)")}<span>Opacity</span>${num("vpMqOp", o.mqOp, 1, 100, 44, "Opacity of what is moved or copied (%)")}`
          + `<span>Heal</span><select id="vpHeal" title="Off: the pixels as they are · On: blended with the colour and light where they land · Luminance: their own colour, the light where they land"><option value="off"${o.heal === "off" ? " selected" : ""}>Off</option><option value="on"${o.heal === "on" ? " selected" : ""}>On</option><option value="lum"${o.heal === "lum" ? " selected" : ""}>Luminance</option></select>`
          + `<button class="ghost" id="vpDesel" title="Deselect (Esc)"${V.mq ? "" : " disabled"}>Deselect</button>`
          + `<span style="color:var(--pc-dim)">${V.mq ? "drag = move · Alt+drag = copy · Ctrl+drag = fill from" : "draw a rectangle on a plane"}</span>`;
        if (V.mode === "stamp") more += `<span>Size</span>${num("vpSize", o.size, 1, 2000, 52, "Brush size on the plane (plane px)")}<span>Hardness</span>${num("vpHard", o.hard, 0, 100, 44, "Hardness %")}<span>Opacity</span>${num("vpOp", o.opacity, 1, 100, 44, "Opacity %")}`
          + `<span>Heal</span><select id="vpSHeal" title="Off: the copy as it is · On: blended with the colour and light where it lands (when you let go) · Luminance: its own colour, the light where it lands"><option value="off"${o.sheal === "off" ? " selected" : ""}>Off</option><option value="on"${o.sheal === "on" ? " selected" : ""}>On</option><option value="lum"${o.sheal === "lum" ? " selected" : ""}>Luminance</option></select>`
          + `<select id="vpSample" title="What is copied"><option value="all"${o.sample === "all" ? " selected" : ""}>All layers</option><option value="layer"${o.sample === "layer" ? " selected" : ""}>Current layer</option></select>`
          + `<span style="color:var(--pc-dim)">${V.srcPt ? "source set" : "Alt+click the source"}</span>`;
        if (V.mode === "brush") more += `<span>Size</span>${num("vpSize", o.size, 1, 2000, 52, "Brush size on the plane (plane px)")}<span>Hardness</span>${num("vpHard", o.hard, 0, 100, 44, "Hardness %")}<span>Opacity</span>${num("vpOp", o.opacity, 1, 100, 44, "Opacity %")}`
          + `<input type="color" id="vpBCol" value="${esc(o.bcol)}" title="The brush's colour"><span style="color:var(--pc-dim)">paint on a plane - it goes round the folds</span>`;
        const T = targetL();
        const into = `<select id="vpInto" title="Where ✔ Apply puts the result"><option value="new"${V.into === "new" ? " selected" : ""}>Into a new layer</option>${T ? `<option value="layer"${V.into === "layer" ? " selected" : ""}${paintable(T) ? "" : " disabled"}>Into "${esc(T.name)}"</option>` : ""}</select>`;
        return `<b>Vanishing Point</b>${T ? ` <span style="color:var(--pc-dim)">on "${esc(T.name)}"</span>` : ""} ${modes} ${more} <span style="flex:1"></span>${into}<button class="ghost" id="vpOk" title="Put what was placed and stamped on a new layer">✔ Apply</button><button class="ghost" id="vpCancel" title="Leave without it (the planes are kept)">✕ Cancel</button>`;
      },
      bindOptions(o) {
        if (!V) return;
        const q = (id) => o.querySelector("#" + id);
        o.querySelectorAll("[data-vpm]").forEach((b) => { b.onclick = () => { V.mode = b.dataset.vpm; V.pending = []; V.float = null; E.renderOptions(); E.drawOverlay(); }; });
        if (q("vpGrid")) q("vpGrid").onchange = () => { V.opts.grid = Math.max(4, +q("vpGrid").value || 50); E.drawOverlay(); };
        if (q("vpDel")) q("vpDel").onclick = () => delPlane();
        for (const id of ["vpTAng", "vpTLen"]) if (q(id)) q(id).onchange = () => tearTo(selPlane(), +((q("vpTAng") || {}).value) || 90, +((q("vpTLen") || {}).value) || 0);
        if (q("vpGridL")) q("vpGridL").onclick = () => gridToLayer();
        if (q("vpMSet")) q("vpMSet").onclick = () => { const v = +q("vpMVal").value; if (!(v > 0) || !V.meas) return say("📏 type how long the last line really is"); S.vp.unit = { per: V.meas.len / v, name: q("vpMUnit").value }; E.renderOptions(); E.drawOverlay(); say(`📏 scale set - the last line is ${v} ${S.vp.unit.name}; every line shows in ${S.vp.unit.name}`); };
        if (q("vpMClr")) q("vpMClr").onclick = () => { V.measures = []; V.meas = null; E.renderOptions(); E.drawOverlay(); };
        if (q("vpCurve")) q("vpCurve").onclick = () => curveDialog();
        if (q("vpPreAdd")) q("vpPreAdd").onclick = () => addPreset(q("vpPre").value);
        if (q("vpInto")) q("vpInto").onchange = () => { V.into = q("vpInto").value; };
        if (q("vpLayer")) q("vpLayer").onchange = () => { V.opts.layer = +q("vpLayer").value || q("vpLayer").value; };
        if (q("vpPlace")) q("vpPlace").onclick = () => { if (q("vpLayer")) V.opts.layer = S.layers.find((l) => String(l.id) === q("vpLayer").value)?.id ?? null; place(); };
        const it = V.items[V.active];
        if (it && q("vpK")) q("vpK").onchange = () => { V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) }); it.k = Math.max(0.01, +q("vpK").value / 100); changed(); };
        if (it && q("vpRot")) q("vpRot").onchange = () => { V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) }); it.rot = +q("vpRot").value || 0; changed(); };
        if (q("vpItemDel")) q("vpItemDel").onclick = () => delItem();
        if (q("vpTFont")) q("vpTFont").onchange = () => editLayer("text font", (x) => { x.text.font = q("vpTFont").value; });
        if (q("vpTSize")) q("vpTSize").onchange = () => editLayer("text size", (x) => { x.text.size = Math.max(1, +q("vpTSize").value || 1); });
        if (q("vpTCol")) q("vpTCol").onchange = () => editLayer("text colour", (x) => { x.text.color = q("vpTCol").value; });
        if (q("vpTRot")) q("vpTRot").onchange = () => editLayer("text rotate", (x) => { const v = +q("vpTRot").value || 0; if (v) x.text.rot = v; else delete x.text.rot; });
        if (q("vpTStr")) q("vpTStr").onclick = () => editWords();
        if (q("vpAiLines")) q("vpAiLines").onchange = () => { E.store.set("vp.aiLines", !!q("vpAiLines").checked); say(q("vpAiLines").checked ? "✏ the AI gets the words as a line drawing" : "✏ the AI gets the words in their own colours"); };   // 3.374.1
        for (const [id, k, kind] of [["vpSF", "fill", "v"], ["vpSS", "stroke", "v"], ["vpSFOn", "fillOn", "c"], ["vpSSOn", "strokeOn", "c"], ["vpSSW", "strokeW", "n"]]) if (q(id)) q(id).onchange = () => editLayer("shape " + k, (x) => { const el = q(id); x.shape[k] = kind === "c" ? el.checked : kind === "n" ? Math.max(0, +el.value || 0) : el.value; if (k === "strokeOn" && el.checked && !x.shape.strokeW) x.shape.strokeW = 3; });
        for (const [id, k] of [["vpSize", "size"], ["vpHard", "hard"], ["vpOp", "opacity"]]) if (q(id)) q(id).onchange = () => { V.opts[k] = +q(id).value; E.drawOverlay(); };
        if (q("vpSample")) q("vpSample").onchange = () => { V.opts.sample = q("vpSample").value; };
        if (q("vpSHeal")) q("vpSHeal").onchange = () => { V.opts.sheal = q("vpSHeal").value; };
        if (q("vpBCol")) q("vpBCol").onchange = () => { V.opts.bcol = q("vpBCol").value; };
        // 3.80.0: the marquee's settings - changed straight after a move / copy, it is done again with them (as Photoshop)
        for (const [id, k] of [["vpFeather", "feather"], ["vpMqOp", "mqOp"], ["vpHeal", "heal"]]) if (q(id)) q(id).onchange = () => { V.opts[k] = k === "heal" ? q(id).value : +q(id).value; if (V.float && !V.drag) mqRun(true); else E.drawOverlay(); };
        if (q("vpDesel")) q("vpDesel").onclick = () => { V.mq = null; V.float = null; E.renderOptions(); E.drawOverlay(); };
        q("vpOk").onclick = () => leave(true); q("vpCancel").onclick = () => leave(false);
      },
      down(e, x, y) {
        if (!V) return false;
        const r = 8 / (S.zoom || 1);
        // 3.79.0: Ctrl+drag a placed picture (the picked layer shown on the grid) = move it round the planes, in any mode -
        // except on the picked plane's edge ◆ in Edit Plane (Ctrl+drag there tears off a plane)
        if ((e.ctrlKey || e.metaKey) && !e.altKey) {
          const sp = V.mode === "edit" ? selPlane() : null;
          const onEdge = !!sp && [0, 1, 2, 3].some((k) => { const a = sp.q[k], b = sp.q[(k + 1) % 4]; return Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y) <= r; });
          const hit = onEdge ? null : itemAt(x, y);
          if (hit) { V.active = hit.i; V.hist.push({ items: V.items.map((z) => Object.assign({}, z)) }); V.drag = { kind: "item", it: hit.it, du: hit.it.u - hit.c[0], dv: hit.it.v - hit.c[1] }; E.renderOptions(); return true; }
        }
        if (V.mode === "create") {
          V.pending.push([x, y]);
          if (V.pending.length === 4) {
            const q = V.pending; V.pending = [];
            if (!planeOf(q)) { say("⊞ those four corners make no plane (a corner folded in, or sides crossing) - click four corners round something flat"); E.drawOverlay(); return false; }
            const p = { id: nid++, q }; S.vp.planes.push(p); V.sel = p.id; V.mode = "edit"; E.renderOptions(); tryAuto();
            say("⊞ a plane - drag its corners to fit (✥ Edit Plane); 🖼 Place a picture or ⎘ Stamp on it");
          }
          E.drawOverlay(); return false;
        }
        if (V.mode === "edit") {
          const snap = () => planes().map((q) => ({ p: q, q: q.q.map((c) => c.slice()), W: q.W, H: q.H }));
          const gb = groupBox();                       // 3.78.0: RESIZE - the group box's corners, or Alt+drag a plane
          const gScale = (b) => { V.drag = { kind: "gscale", ids: new Set(gb.g.map((q) => q.id)), c: [gb.b.cx, gb.b.cy], d0: Math.max(4, Math.hypot(x - gb.b.cx, y - gb.b.cy)), all: snap() }; return true; };
          if (gb && gb.g.length > 1 && gb.h.some((c) => Math.hypot(c[0] - x, c[1] - y) <= r)) return gScale();
          if (gb && e.altKey && gb.g.some((q) => inQuad(q.q, x, y))) return gScale();
          const hit = nearCorner(planes(), x, y, r);
          if (hit) { const p = planes()[hit.i]; V.sel = p.id; const at = p.q[hit.k].slice(); V.drag = { kind: "corner", p, k: hit.k, at, before: p.q.map((c) => c.slice()), all: snap() }; E.renderOptions(); return true; }
          const sp = selPlane();
          if (sp) for (let k = 0; k < 4; k++) {         // 3.77.0: an edge's middle
            const a = sp.q[k], b = sp.q[(k + 1) % 4], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            if (Math.hypot(m[0] - x, m[1] - y) > r) continue;
            if (e.ctrlKey || e.metaKey) {               // TEAR OFF a plane round the corner (Photoshop's Ctrl+drag)
              const np = { id: nid++, q: tearQuad(sp.q, k, [0.001, 0.001]) || [a.slice(), b.slice(), b.slice(), a.slice()], tear: { from: sp.id, k } };
              S.vp.planes.push(np); V.sel = np.id; V.drag = { kind: "tear", p: np, from: sp, k, m, all: snap() }; E.renderOptions(); return true;
            }
            V.drag = { kind: "edge", p: sp, k, x0: x, y0: y, at: [a.slice(), b.slice()], all: snap() }; return true;
          }
          const p = planeAt(x, y); V.sel = p ? p.id : null; E.renderOptions();
          if (p) { V.drag = { kind: "plane", p, x0: x, y0: y, before: p.q.map((c) => c.slice()), all: snap() }; return true; }
          E.drawOverlay(); return false;
        }
        if (V.mode === "place") {
          const ih = itemHandleAt(x, y);                  // 3.85.0: ✥ a corner = size, the round handle = turn
          if (ih) { V.hist.push({ items: V.items.map((z) => Object.assign({}, z)) }); V.drag = ih; return true; }
          { const hc = nearCorner(planes(), x, y, r);     // 3.374.0: a plane's corner - the grid stays editable while a picture is on it
            if (hc) { const p = planes()[hc.i]; V.sel = p.id; V.drag = { kind: "corner", p, k: hc.k, at: p.q[hc.k].slice(), before: p.q.map((c) => c.slice()), all: planes().map((q) => ({ p: q, q: q.q.map((c) => c.slice()), W: q.W, H: q.H })) }; E.renderOptions(); return true; } }
          const hit = itemAt(x, y);
          if (hit) { V.active = hit.i; V.hist.push({ items: V.items.map((z) => Object.assign({}, z)) }); V.drag = { kind: "item", it: hit.it, du: hit.it.u - hit.c[0], dv: hit.it.v - hit.c[1] }; E.renderOptions(); return true; }
          say(V.items.length ? "🖼 press on a placed picture to drag it" : "🖼 + Place puts a layer's picture on the picked plane"); return false;
        }
        if (V.mode === "marquee") {                    // 3.80.0
          if (V.busy) return false;
          const P = V.mq ? onItemPlane({ pl: V.mq.pl }, x, y) : null;
          if (P && inRect(V.mq.r, P)) {
            const kind = e.altKey ? "dup" : (e.ctrlKey || e.metaKey) ? "fill" : "move";
            V.hist.push({ img: V.stamp.getContext("2d").getImageData(0, 0, S.w, S.h), mq: { pl: V.mq.pl, r: Object.assign({}, V.mq.r) } }); if (V.hist.length > 12) V.hist.shift();
            // a second plain drag goes on moving the same pixels (from where they were); a copy / a fill starts afresh
            if (!(kind === "move" && V.float && V.float.kind === "move")) V.float = { kind, base: V.stamp.getContext("2d").getImageData(0, 0, S.w, S.h), vis: visiblePixels(), r0: Object.assign({}, V.mq.r), off: [0, 0], work: null, lastBox: null };
            V.drag = { kind: "mq", at: P, off0: V.float.off.slice() }; V.touched = true; return true;
          }
          const p = planeAt(x, y), pl = plOf(p);
          V.float = null;
          if (!pl) { V.mq = null; E.renderOptions(); E.drawOverlay(); say("⬚ draw the marquee ON a plane"); return false; }
          const a = toPlane(pl, x, y); V.mq = { pl: p.id, r: rectOf(a, a) }; V.drag = { kind: "mqnew", a }; return true;
        }
        if (V.mode === "stamp") {
          const p = planeAt(x, y), pl = plOf(p);
          if (e.altKey) { if (!pl) { say("⎘ Alt+click ON a plane to set the source"); return false; } V.srcPt = { pl: p.id, at: toPlane(pl, x, y), pic: [x, y] }; E.renderOptions(); E.drawOverlay(); say("⎘ source set - now paint on a plane"); return false; }
          if (!V.srcPt) { say("⎘ Alt+click a source on a plane first"); return false; }
          if (!pl) { say("⎘ paint on a plane"); return false; }
          if (V.busy) return false;
          strokeAt(x, y, true); V.drag = { kind: "stroke" }; return true;
        }
        if (V.mode === "measure") {                     // 3.85.0
          const p = planeAt(x, y), pl = plOf(p); if (!pl) { say("📏 drag along a plane"); return false; }
          const a = toPlane(pl, x, y); V.meas = { pl: p.id, a, b: a, len: 0 }; V.measures = (V.measures || []).concat([V.meas]).slice(-12); V.drag = { kind: "meas" }; return true;
        }
        if (V.mode === "brush") {                       // 3.83.0
          if (V.busy) return false;
          if (strokeAt(x, y, true) === false) { say("🖌 paint on a plane"); return false; }
          V.drag = { kind: "stroke" }; return true;
        }
        return false;
      },
      move(e, x, y) {
        const d = V && V.drag; if (!d) return;
        // 3.77.0: a corner / an edge moves the same corner of the planes joined there too (the fold stays shut); a plane
        // moves with every plane joined to it
        const moveAt = (from, to) => { for (const s0 of d.all) s0.q.forEach((c, k) => { if (Math.hypot(c[0] - from[0], c[1] - from[1]) <= 1) s0.p.q[k] = [to[0], to[1]]; }); };
        if (d.kind === "corner") { moveAt(d.at, [x, y]); d.p.q[d.k] = [x, y]; changed(); }
        else if (d.kind === "edge") { const dx = x - d.x0, dy = y - d.y0; moveAt(d.at[0], [d.at[0][0] + dx, d.at[0][1] + dy]); moveAt(d.at[1], [d.at[1][0] + dx, d.at[1][1] + dy]); changed(); }
        else if (d.kind === "tear") { const q = tearQuad(d.from.q, d.k, [x - d.m[0], y - d.m[1]]); if (q) { d.p.q = q; d.ok = true; } changed(); }
        else if (d.kind === "gscale") {
          const k = Math.max(0.05, Math.hypot(x - d.c[0], y - d.c[1]) / d.d0);
          for (const s0 of d.all) if (d.ids.has(s0.p.id)) { s0.p.q = s0.q.map((c) => [d.c[0] + (c[0] - d.c[0]) * k, d.c[1] + (c[1] - d.c[1]) * k]); if (s0.W) { s0.p.W = s0.W * k; s0.p.H = s0.H * k; } }
          changed();
        }
        else if (d.kind === "plane") { const ids = new Set(group(d.p).map((q) => q.id)); for (const s0 of d.all) if (ids.has(s0.p.id)) s0.p.q = s0.q.map((c) => [c[0] + x - d.x0, c[1] + y - d.y0]); changed(); }
        else if (d.kind === "iscale" || d.kind === "irot" || d.kind === "istretch") {
          const c = onItemPlane(d.it, x, y); if (!c) return;
          if (d.kind === "iscale") d.it.k = Math.max(0.005, d.k0 * Math.hypot(c[0] - d.it.u, c[1] - d.it.v) / d.d0);
          else if (d.kind === "istretch") { const l = itemLocal(d.it, c); d.it[d.axis] = Math.max(0.02, d.s0 * Math.abs(d.axis === "sx" ? l[0] : l[1]) / d.l0); }
          else d.it.rot = Math.round((d.rot0 + (Math.atan2(c[1] - d.it.v, c[0] - d.it.u) - d.a0) * 180 / Math.PI) * 10) / 10;
          changed();
        }
        else if (d.kind === "meas") { const c = onItemPlane({ pl: V.meas.pl }, x, y); if (c) { V.meas.b = c; V.meas.len = Math.hypot(c[0] - V.meas.a[0], c[1] - V.meas.a[1]); E.drawOverlay(); } }
        else if (d.kind === "item") { const c = onItemPlane(d.it, x, y); if (c) { d.it.u = c[0] + d.du; d.it.v = c[1] + d.dv; changed(); } }
        else if (d.kind === "stroke") strokeAt(x, y, false);
        else if (d.kind === "mqnew") { const P = onItemPlane({ pl: V.mq.pl }, x, y); if (P) { V.mq.r = rectOf(d.a, P); E.drawOverlay(); } }
        else if (d.kind === "mq") {
          const P = onItemPlane({ pl: V.mq.pl }, x, y), F = V.float; if (!P || !F) return;
          const dl = [P[0] - d.at[0], P[1] - d.at[1]];
          if (F.kind === "fill") F.off = [-dl[0], -dl[1]]; else { F.off = [d.off0[0] + dl[0], d.off0[1] + dl[1]]; V.mq.r = shiftRect(F.r0, F.off); }
          mqRun(false);
        }
      },
      up() {
        const d = V && V.drag; if (!d) return; V.drag = null;
        if ((d.kind === "corner" || d.kind === "edge" || d.kind === "gscale") && planes().some((q) => !planeOf(q.q))) { for (const s0 of d.all) { s0.p.q = s0.q; if (s0.W) { s0.p.W = s0.W; s0.p.H = s0.H; } } say("✥ that made no plane - put back"); changed(); }
        if (d.kind === "tear") { if (!d.ok) { S.vp.planes = planes().filter((q) => q !== d.p); V.sel = d.from.id; say("⤴ drag further to tear off a plane"); } else say("⤴ a plane round the corner - a picture placed on either goes round it; drag its corners to fit the wall"); changed(); E.renderOptions(); }
        if (d.kind === "stroke") return strokeEnd();
        if (d.kind === "iscale" || d.kind === "irot" || d.kind === "istretch") E.renderOptions();
        if (d.kind === "meas") { if (V.meas && V.meas.len < 2) { V.measures = V.measures.filter((m) => m !== V.meas); V.meas = null; } E.renderOptions(); if (V.meas) say(`📏 ${fmtLen(V.meas.len)} - type its real length on the bar and Set scale to measure in cm / m / in`); }
        if (d.kind === "mqnew") { if (!V.mq || V.mq.r.w < 2 || V.mq.r.h < 2) V.mq = null; else say("⬚ drag it = move its pixels along the plane · Alt+drag = a copy · Ctrl+drag = fill it from where you drag"); E.renderOptions(); E.drawOverlay(); }
        if (d.kind === "mq") return mqRun(true);
      },
      hover() { /* the stamp's brush follows the pointer (drawn in the overlay) */ },
      /** 3.86.0: a double-click on a text on the grid = change its words (edit inside the grid) */
      dblclick(e, x, y) { if (!V || V.mode !== "place") return; const hit = itemAt(x, y); if (!hit) return; V.active = hit.i; E.renderOptions();
        { const it = V.items[hit.i], oid = it ? (it.own != null ? it.own : it.src) : null, OL = oid != null ? S.layers.find((l) => l.id === oid) : null;   // 3.373.0: a type layer in the grid - type on it right there
          if (OL && OL.type === "text" && OL.text && E.editText) { E.editText(OL, { x, y }); return; } } if (!editWords()) say("✎ edit it on the bar or in Properties - it follows on the grid"); },
      key(e) {
        if (!V) return false;
        if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) { undoStep(); return true; }
        if (e.key === "Escape") { if (V.pending.length) { V.pending = []; E.drawOverlay(); return true; } if (V.mq) { V.mq = null; V.float = null; E.renderOptions(); E.drawOverlay(); return true; } leave(V.attached != null); return true; }   // 3.374.0: opened by picking the text - Esc keeps it
        if (e.key === "Enter") { leave(true); return true; }
        if (e.key === "Delete" || e.key === "Backspace") { if (V.mode === "place" && V.items[V.active]) delItem(); else if (V.mode === "edit") delPlane(); return true; }
        return false;
      },
      leave() { if (V && V.items.some(liveOwn)) { leave(true, { liveOnly: true, keepTool: true }); return; }   // 3.374.0: another tool - the live words stay on their planes
        if (V) { const v = V; V = null; for (const h of v.hidden || []) { const L = S.layers.find((l) => l.id === h.id); if (L) L.visible = h.vis; } if (E.renderSoon) E.renderSoon(); E.drawOverlay(); if (v.items.length || v.touched) say("Vanishing Point closed without applying (another tool was picked)"); } },
    };
    function delPlane() { const p = selPlane(); if (!p) return; S.vp.planes = planes().filter((x) => x !== p); V.items = V.items.filter((it) => it.pl !== p.id); V.active = V.items.length - 1; V.sel = planes().length ? planes()[0].id : null; changed(); E.renderOptions(); }
    /** 3.78.0: a preset (cube / cylinder / sphere) - joined planes in the middle of the picture, picked */
    function addPreset(kind, cx, cy, size) {
      const list = presetPlanes(kind, cx == null ? S.w / 2 : cx, cy == null ? S.h / 2 : cy, size || Math.min(S.w, S.h) * 0.45); if (!list.length) return null;
      const made = list.map((x) => Object.assign({ id: nid++, q: x.q, preset: kind }, x.W ? { W: x.W, H: x.H } : {}));
      S.vp.planes.push(...made); V.sel = made[0].id; V.mode = "edit"; changed(); E.renderOptions(); tryAuto();
      say(`${(PRESETS.find(([k]) => k === kind) || [0, kind])[1]}: ${made.length} joined planes - drag the orange box's corners (or Alt+drag a plane) to resize, drag a plane to move it, its corners to fit; 🖼 Place a picture on it`);
      return made;
    }
    /** 3.78.0: the picked plane's group, its box (a little outside its corners) and the box's corner handles */
    function groupBox() { const p = selPlane(); if (!p) return null; const g = group(p), b = boxOf(g), pad = 10 / (S.zoom || 1); return { g, b, h: [[b.x0 - pad, b.y0 - pad], [b.x1 + pad, b.y0 - pad], [b.x1 + pad, b.y1 + pad], [b.x0 - pad, b.y1 + pad]] }; }
    /** 3.77.0: ⌒ Curve - the picked plane made into strips joined side by side (curveStrips) */
    function curve(n, bend, round) {
      const p = selPlane(); if (!p) return say("pick a plane first");
      const st = curveStrips(p.q, n, bend, round); if (!st) { say("⌒ those strips would be too thin to be planes - try fewer strips or less bend"); return false; }
      const i = planes().indexOf(p), made = st.map((x) => ({ id: nid++, q: x.q, W: x.W, H: x.H, strip: p.id }));
      V.items.forEach((it) => { if (it.pl === p.id) it.pl = made[0].id; });
      S.vp.planes.splice(i, 1, ...made); V.sel = made[Math.floor(made.length / 2)].id; changed(); E.renderOptions();
      say(`⌒ ${made.length} strips - a picture placed on any of them goes round the curve; drag their corners to fit`);
      return true;
    }
    function curveDialog() {
      E.ui.dialog("⌒ Curve", `<div style="color:var(--pc-dim)">The picked plane becomes strips joined side by side, its top and bottom bowed - a picture placed on it goes round the curve. Fit the plane's four corners to the curved surface's ends first.</div>
        <div class="rw"><span>Strips</span><input type="number" id="vpcN" min="2" max="48" value="8"></div>
        <div class="rw"><span>Bend (%)</span><input type="number" id="vpcB" min="-100" max="100" value="25" title="How much the top and bottom edges bow: + towards the bottom edge, - away from it"></div>
        <div class="rw"><label><input type="checkbox" id="vpcR" checked> Round (a column, a can - narrower towards the sides)</label></div>`,
      (d) => curve(+d.querySelector("#vpcN").value, +d.querySelector("#vpcB").value, d.querySelector("#vpcR").checked) !== false, { okLabel: "⌒ Curve it" });
    }
    function delItem() {
      const it = V.items[V.active]; if (!it) return; V.hist.push({ items: V.items.map((x) => Object.assign({}, x)) }); V.items.splice(V.active, 1); V.active = V.items.length - 1;
      if (it.own != null && !V.items.some((x) => x.own === it.own)) {      // 3.79.0: a layer taken off the grid is shown again as it is
        const h = (V.hidden || []).find((x) => x.id === it.own), L = S.layers.find((l) => l.id === it.own); if (h && L) { L.visible = h.vis; V.hidden = V.hidden.filter((x) => x !== h); if (E.renderSoon) E.renderSoon(); }
      }
      changed(); E.renderOptions();
    }

    // 3.78.0 (Tim: "click a layer to apply the vanishing point to the layer, but user can move the layer inside the vanishing
    // point constraint"): while 🖼 Place is on, clicking a layer in the Layers panel puts THAT layer on the picked plane -
    // drag it on the planes (round their corners); ✔ Apply replaces the layer's pixels with it in perspective
    if (E.setActive) { const base = E.setActive; E.setActive = function (i) { const r = base.apply(this, arguments); try { if (V && V.attached != null) { const L = S.layers[S.active]; if (!L || L.id !== V.attached) { lastAct = L ? L.id : null; leave(true); } return r; }   /* 3.374.0: the grid opened by picking a text - another layer picked = it closes (the words stay on the plane), not placed */
        if (V && V.mode === "place" && !V.drag) { const L = S.layers[S.active]; if (L && L.canvas && L.type !== "group" && planes().length) { place(L); E.renderOptions(); } } } catch (e) { /* fine */ } return r; }; }
    // 3.86.0 (Tim: "when in a vp grid and the user selects move move the layer inside the grid, edit inside the grid"): picking
    // the Move tool (its button, V) while Vanishing Point is open stays in it - ✋ Move / Place: drag what is on the grid
    { const baseSet = E.setTool;
      if (baseSet) E.setTool = function (t) {
        if (V && t === "move" && S.tool === "vanishpt") {
          V.mode = "place"; V.pending = []; V.float = null; if (V.active < 0 && V.items.length) V.active = V.items.length - 1;
          E.renderOptions(); E.drawOverlay(); say("✋ Move inside the grid - drag a layer on the planes; its handles: corners = size, edges = stretch, middle = move, round = turn");
          return;
        }
        return baseSet.apply(this, arguments);
      }; }
    E.ui.addCmd("flt.vanish", "Vanishing Point…", "Alt+Ctrl+V", () => { const L = E.layer(); if (!V && L && L.vp && L.canvas) reopen(L); else enter(); },   /* 3.373.0: a layer on a plane picked - the grid with it on it */ { enabled: () => !!S.w }, ["Filter", "flt.liquify"]);
    // 3.77.0 (Tim: "when user clicks selects a layer and right clicks, add filters->vanishing point to the context menu, that
    // will be the layer the vanishing point applies to")
    E.ui.addCmd("flt.vanishlayer", "Vanishing Point…", "", () => { const L = E.layer(); if (L && L.vp && L.canvas && !V) { reopen(L); return; } enter({ target: L ? L.id : null }); }, { enabled: () => !!(S.w && E.layer()) });
    const sub = { label: "Filters", items: ["flt.vanishlayer"] };
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat([sub]);
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat([sub]);
    /* ---- 3.81.0 (Tim: "when in a vp grid and user presses enter, apply the vp. and hide the grid"): Enter applies wherever the
       focus is in the editor (a bar button, a panel, the Layers list) - not while typing in a box */
    doc.addEventListener("keydown", (e) => {
      if (!V || e.key !== "Enter" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target, tag = (t && t.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag) && t.type !== "range" && t.type !== "checkbox" && t.type !== "color") return;
      if (t && t.isContentEditable) return;
      if (doc.querySelector(".kxdlg, .pcd") && t && t.closest && t.closest(".kxdlg, .pcd")) return;   // a dialog's own Enter
      if (E.kx && !E.kx.contains(t) && t !== doc.body) return;
      if (V.busy) return;
      e.preventDefault(); e.stopPropagation(); leave(true);
    }, true);
    /* ---- 3.81.0 (Tim: "right click on a vp grid will have option to extract contents from vp"): the grid's own menu */
    let ctxAt = null;
    E.ui.addCmd("vp.extract", "⤓ Extract Contents from Vanishing Point", "", () => extract(ctxAt), { enabled: () => !!V && planes().length > 0 });
    E.ui.addCmd("vp.apply", "✔ Apply Vanishing Point", "Enter", () => leave(true), { enabled: () => !!V });
    E.ui.addCmd("vp.cancel", "✕ Close Vanishing Point (nothing put in)", "Esc", () => leave(false), { enabled: () => !!V });
    E.ui.addCmd("vp.delplane", "🗑 Delete This Plane", "", () => { if (ctxAt && ctxAt.p) { V.sel = ctxAt.p.id; delPlane(); } }, { enabled: () => !!(V && ctxAt && ctxAt.p) });
    /** the menu a right-click on the picture shows while Vanishing Point is open (pcframes.js asks) | null */
    E.vanishMenu = (e) => {
      if (!V) return null;
      const [x, y] = E.pos(e), p = planeAt(x, y); ctxAt = { x, y, p };
      return ["vp.extract", E.ui.sep, "vp.apply", "vp.cancel"].concat(p ? [E.ui.sep, "vp.delplane"] : []);
    };
    /** ⤓ the contents of the plane right-clicked (and every plane joined to it, unfolded flat) taken out of the perspective
     *  onto a new layer - what the grid shows (the picture, the stamping, the placed pictures) */
    function extract(at) {
      if (!V) return null;
      const p = (at && at.p) || selPlane() || planes()[0]; if (!p || !plOf(p)) { say("⤓ make a plane first"); return null; }
      const c = newCanvas(S.w, S.h), g = c.getContext("2d"), id = g.createImageData(S.w, S.h);
      id.data.set(E.flatten().getContext("2d").getImageData(0, 0, S.w, S.h).data); g.putImageData(id, 0, 0); g.drawImage(render(), 0, 0);
      const pcs = pcsOf(p.id), ex = extractPlanes(g.getImageData(0, 0, S.w, S.h).data, S.w, S.h, pcs, 1, 4096);
      const flat = newCanvas(ex.W, ex.H), fg = flat.getContext("2d"), fd = fg.createImageData(ex.W, ex.H); fd.data.set(ex.data); fg.putImageData(fd, 0, 0);
      // where it goes: centred on the planes, made smaller when it is bigger than the picture
      const bx = boxOf(group(p)), k = Math.min(1, S.w / ex.W, S.h / ex.H), dw = Math.round(ex.W * k), dh = Math.round(ex.H * k);
      const x0 = Math.round(Math.max(0, Math.min(S.w - dw, bx.cx - dw / 2))), y0 = Math.round(Math.max(0, Math.min(S.h - dh, bx.cy - dh / 2)));
      let N = null; const view = { zoom: S.zoom, panX: S.panX, panY: S.panY, userView: S.userView };
      E.structOp("Extract from Vanishing Point", () => {
        N = E.makeLayer("Extracted from Vanishing Point", S.w, S.h); const ng = N.canvas.getContext("2d"); ng.imageSmoothingQuality = "high"; ng.drawImage(flat, x0, y0, dw, dh);
        const A = E.layer(); S.layers = D.insert(S.layers, N, A ? A.id : null, false); S.active = S.layers.indexOf(N);
      });
      Object.assign(S, view); if (E.applyView) E.applyView();
      if (E.renderLayersPanel) E.renderLayersPanel(); E.drawOverlay();
      say(`⤓ extracted ${pcs.length > 1 ? pcs.length + " joined planes, unfolded" : "the plane"} flat - ${ex.W} × ${ex.H} px${k < 1 ? ` (shown at ${Math.round(k * 100)} %)` : ""} on a new layer "${N ? N.name : ""}"`);
      return { layer: N, W: ex.W, H: ex.H, planes: pcs.length };
    }
    E.vanish = { flatOf, onPlane, reopen, liveOf, attach, watchActive, adopt, drawPix, pixWatch, boxCenter: (c) => { const b = c && drawnBox(c); return b ? { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 } : null; }, onAPlane: (L) => !!(L && ((V && V.items.some((x) => x.own === L.id && liveOwn(x))) || (L.vp && L.vp.item && planes().some((p) => p.id === L.vp.item.pl)))), extract: (at) => extract(at), syncItems: () => syncItems(), enter, leave, render: () => render(), state: () => V, planes, place, undo: () => undoStep(), planeOf, curve, reach: (p) => reach(p), addPreset, onItemPlane: (it, x, y) => onItemPlane(it, x, y), srcCached: () => !!srcCache, tearTo: (p, d, l) => tearTo(p, d, l), gridToLayer: () => gridToLayer(), measures: () => (V ? V.measures || [] : []), mqRun: (f) => mqRun(f), pieces: (id) => pcsOf(id) };
  }

  let liveDraw = null;   // 3.370.0: set by install - pcdoc.js rasterize asks PCVanish.drawLive for a layer kept on a plane (L.vp)
  const api = Object.assign({ install, drawLive: (L, f) => (liveDraw ? liveDraw(L, f) : false) }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCVanish = api;
})(typeof window !== "undefined" ? window : globalThis);
