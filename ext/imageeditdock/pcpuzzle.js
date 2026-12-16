/* pcpuzzle.js — 🧩 THE JIGSAW ENGINE, THE PUZZLE EFFECT, THE 🧩 PUZZLE TOOL AND CUT LINES (3.329.0), window.PCPuzzle.
 *
 * Tim (verbatim): "in any layer add an effect(filter) to create puzzle pieces, allow user to select some pieces and remove them to show
 * the layer below. add another option to draw a puzzle layer over a layer so it can be cut out (laser/cnc/vinyl cutter)" - and: "a
 * choice of a few styles would be good, so we could even have a broken tile mosaic, removed pieces should leave a clean hole - i think
 * dropshadow could add the shadows, add a slider to the top properties for puzzle for depth and fillet so each puzzle piece can look
 * realistic" (release 2 of claude/PROPOSAL-PUZZLE.md).
 *
 *   THE ENGINE (pure)  rows x cols over a box, a seed, a knob size; STYLES: 🧩 classic (round knobs), ▣ square knobs, 〰 wonky (hand-cut:
 *                      the knobs and corners wander) and 💔 broken tiles (irregular cracked pieces - a broken-tile mosaic, no knobs).
 *                      Every edge is made ONCE and both pieces beside it use it (one forwards, one backwards), so neighbours fit
 *                      exactly; a piece = a closed run of cubic Béziers.
 *   THE EFFECT         styles.puzzle = {on, style, rows, cols, seed, knob, removed: [piece ids], seam, seamColor, depth, fillet, light,
 *                      box} - a live layer style drawn by pcdoc.styled: the removed pieces are cut out FIRST (a clean hole; the layer's
 *                      own drop shadow then falls into it), and over the layer each piece is shaded as a real piece: DEPTH = how strong
 *                      the light and shade on its rounded edges are, FILLET = how wide that rounding is (px), the light from LIGHT°
 *                      (135 = the top left), SEAM = the cut line between pieces (px, colour).
 *   THE 🧩 TOOL        (FX group - key G -, after the Reflection tool): click a layer = it becomes a puzzle (the bar's style / rows / cols, over
 *                      the layer's own pixels); click a piece = take it out (a clean hole) or put it back; the bar: the style,
 *                      Rows, Cols, Knob (Jagged for broken tiles), 🎲 a new cut, DEPTH and FILLET, Light°, Seam, ✕ Remove N at random,
 *                      ↺ Put all back, ⧉ Pieces to layers (each piece its own layer, shading kept), ✂ Cut-line layer, ⤓ .svg + .dxf,
 *                      ✕ Remove the effect. Also Filter ▸ 🧩 Puzzle Pieces….
 *   CUT LINES          ✂ a stroke-only shape layer over the layer: every edge once (the border optional), red hairline - the Laser
 *                      panel's Line job cuts it; ⤓ .svg + .dxf (in mm from the page's dpi) for vinyl / CNC software, saved in the
 *                      project's dtp folder (a zip) and downloaded.
 * Pure (Node: scripts/test-ie332900.js): STYLES, DEF, norm, generate, pieceAt, edgesOf, subOf, flattenSegs, svgOf, dxfOf, distField,
 * reliefRGBA, rngOf.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // 3.346.0 (Tim, with pictures of a 70-piece XL and a 260-piece "Unique" landscape puzzle): + 🌀 unique - curvy rows, every piece its own size
  const STYLES = { classic: "🧩 Classic", square: "▣ Square knobs", wonky: "〰 Wonky", broken: "💔 Broken tiles", unique: "🌀 Unique" };
  /** 3.346.0: what a bullet went through (the hole's 5th number: 0 glass - the 3.339.0 hole -, 1 torn metal, 2 a wall) */
  const BKINDS = { metal: "🔩 Torn metal", glass: "🪟 Glass", wall: "🧱 Wall" };
  const BKI = ["glass", "metal", "wall"];
  const DEF = { on: true, style: "classic", rows: 4, cols: 6, seed: 1, knob: 22, removed: [], seam: 1, seamColor: "#000000", depth: 45, fillet: 5, light: 135, box: null,
    look: "pieces", lead: 6, leadColor: "#3b3b3b", glass: 75, tint: 70,   // 3.331.0: 🪟 stained glass (look, lead px, lead colour, glass %, tint %)
    texture: "granite", texLayer: 0, texName: "", mortar: 6, mortarColor: "#8c857a", stoneTint: 0,
    texMap: "shuffle", picLayer: 0, picName: "",
    // 3.339.0 (Tim): what a hole shows ("picture" = the layer's own picture under the glass / stones; "clear" = see-through; "dark" = a
    // bullet hole), 💥 shattered glass (the hole's size %, the impact point 0..1 in the box; rows = rings, cols = cracks), 🔫 bullet holes
    // ([x, y, r, seed] in layer px; bullet = the next hole's size), 🪟 the mosaic picture (a hidden layer: each pane its average colour)
    hole: "", holeSize: 12, impact: null, holes: [], bullet: 14, mosaicLayer: 0, mosaicName: "",
    // 3.346.0: the frame's round corners (% - a kids' tray puzzle), the next bullet hole's kind and how much each one differs (Tim: "for
    // bulletholes every hole clicked to be random")
    corner: 0, bulletKind: "metal", bulletVary: 40,
    // 3.347.0 (Tim: "make the fx group a new layer that can still change it's properties"): an FX LAYER of its own - src = the layer it
    // was made from (its id, then its name: ids are new each session), hidden under it; the effect cuts that layer's pixels, live
    src: 0, srcName: "",
    // 3.347.0 (Tim: "for the stained glass use the picture set in stained glass properties bar and colors in the picture for the glass, add
    // option in properties to tint the glass" - "add reflection to the stained glass properties"): the panes keep the picture's own colours
    // unless 🎨 Tint is ticked (jewel colours, or one colour of your own, at Tint %); Reflection % = the light glancing off the glass
    tintOn: false, tintMode: "jewel", tintColor: "#d08a2a", reflect: 0 };   // 3.333.0: 🧱 stones from a picture in place | shuffled; 🪟 the glass's picture (a layer)   // 3.332.0: 🧱 stone wall (texture, its layer, mortar px + colour)
  const LOOKS = { pieces: "🧩 Pieces", glass: "🪟 Stained glass", stone: "🧱 Stone wall" };
  const FX = { shatter: "💥 Shattered glass", cobweb: "🕸 Cobweb", bullets: "🔫 Bullet holes" };   // 3.345.0: + 🕸 (Tim: "the shattered glass looks like cobwebs (keep them as cobwebs)")
  const SHAT = (l) => l === "shatter" || l === "cobweb";   // 3.339.0: movie FX looks - in the bar's FX dropdown (LOOKS are buttons)
  const FXLOOKS = Object.keys(FX);
  const HOLES = { picture: "🖼 the picture", clear: "◌ see-through", dark: "● dark" };   // 3.339.0: what a hole shows (3.342.0: 🪟 what is behind the glass)
  const TEXTURES = { granite: "Granite", sandstone: "Sandstone", slate: "Slate", marble: "Marble", wood: "Wood", terracotta: "Terracotta", basalt: "Basalt", layer: "A picture (a layer)" };   // 3.332.0; 3.334.0: + marble, wood, terracotta, basalt
  /** 3.331.0: the jewel colours a stained-glass pane is tinted with (one per pane, from the seed) */
  const GLASS = ["#b3122e", "#1d3fa8", "#138a3a", "#e09a12", "#6b2a9a", "#0e8c8c", "#2a62d8", "#f2c418", "#d9487a", "#c9dde0", "#7a1f12", "#4c9e2f"];
  const glassColor = (seed, id) => GLASS[Math.floor(rngOf(seed, 9, id)() * GLASS.length)];
  /** a puzzle with sane values */
  function norm(p) {
    const o = Object.assign({}, DEF, p || {});
    o.on = o.on !== false;
    if (!STYLES[o.style]) o.style = "classic";
    for (const [k, a, b] of [["rows", 1, 60], ["cols", 1, 60], ["seed", 1, 999999], ["knob", 5, 40], ["seam", 0, 10], ["depth", 0, 100], ["fillet", 0, 40], ["light", 0, 360]]) {
      const v = +o[k]; o[k] = Number.isFinite(v) ? clamp(v, a, b) : DEF[k];
    }
    o.rows = Math.round(o.rows); o.cols = Math.round(o.cols); o.seed = Math.round(o.seed);
    if (!/^#[0-9a-f]{6}$/i.test(String(o.seamColor))) o.seamColor = DEF.seamColor;
    if (!LOOKS[o.look] && !FX[o.look]) o.look = "pieces";                                   // 3.331.0: 🪟
    if (o.look !== "pieces") o.style = "broken";   // 3.333.0 (Tim: "don't use the standard puzzle pieces with the round nubs for stained glass or stone wall")
    o.texMap = o.texMap === "place" ? "place" : "shuffle"; o.picLayer = Math.max(0, Math.round(+o.picLayer) || 0); o.picName = String(o.picName || "").slice(0, 120);
    for (const [k, a, b] of [["lead", 1, 40], ["glass", 5, 100], ["tint", 0, 100]]) { const v = +o[k]; o[k] = Number.isFinite(v) ? clamp(v, a, b) : DEF[k]; }
    if (!/^#[0-9a-f]{6}$/i.test(String(o.leadColor))) o.leadColor = DEF.leadColor;
    if (!TEXTURES[o.texture]) o.texture = "granite";                         // 3.332.0: 🧱
    o.mortar = Number.isFinite(+o.mortar) ? clamp(+o.mortar, 0, 40) : DEF.mortar; o.stoneTint = Number.isFinite(+o.stoneTint) ? clamp(+o.stoneTint, 0, 100) : 0; o.texLayer = Math.max(0, Math.round(+o.texLayer) || 0); o.texName = String(o.texName || "").slice(0, 120);
    if (!/^#[0-9a-f]{6}$/i.test(String(o.mortarColor))) o.mortarColor = DEF.mortarColor;
    o.removed = Array.from(new Set((Array.isArray(o.removed) ? o.removed : []).map((v) => Math.round(+v)).filter((v) => Number.isFinite(v) && v >= 0))).sort((a, b) => a - b);
    // 3.339.0: the hole (Tim: "when a piece is removed show the layer behind it" - the picture the glass / stones sit on), 💥 / 🔫 / mosaic
    if (!HOLES[o.hole] || (o.hole === "dark" && o.look !== "bullets") || (o.hole === "picture" && o.look === "bullets")) o.hole = o.look === "bullets" ? "dark" : o.look === "pieces" ? "clear" : "picture";
    if (o.look === "pieces") o.hole = "clear";
    o.holeSize = Number.isFinite(+o.holeSize) ? clamp(+o.holeSize, 0, 80) : DEF.holeSize;
    o.impact = Array.isArray(o.impact) && o.impact.length === 2 && o.impact.every((v) => Number.isFinite(+v)) ? o.impact.map((v) => clamp(Math.round(+v * 1000) / 1000, 0, 1)) : [0.5, 0.5];
    o.bullet = Number.isFinite(+o.bullet) ? clamp(+o.bullet, 3, 120) : DEF.bullet;
    o.holes = (Array.isArray(o.holes) ? o.holes : []).filter((h) => Array.isArray(h) && h.length >= 3 && h.slice(0, 3).every((v) => Number.isFinite(+v))).slice(0, 400)
      .map((h) => { const a = [Math.round(+h[0] * 10) / 10, Math.round(+h[1] * 10) / 10, clamp(+h[2], 2, 150), Math.round(+h[3]) || 1]; if (h.length >= 5) a.push(clamp(Math.round(+h[4]) || 0, 0, BKI.length - 1)); return a; });   // 3.346.0: [x, y, r, seed, kind?]
    o.corner = Number.isFinite(+o.corner) ? clamp(Math.round(+o.corner), 0, 50) : 0;
    if (!BKINDS[o.bulletKind]) o.bulletKind = DEF.bulletKind;
    o.bulletVary = Number.isFinite(+o.bulletVary) ? clamp(Math.round(+o.bulletVary), 0, 80) : DEF.bulletVary;
    o.mosaicLayer = Math.max(0, Math.round(+o.mosaicLayer) || 0); o.mosaicName = String(o.mosaicName || "").slice(0, 120);
    o.src = Math.max(0, Math.round(+o.src) || 0); o.srcName = String(o.srcName || "").slice(0, 120);   // 3.347.0
    o.tintOn = o.tintOn === true || o.tintOn === "true"; o.tintMode = o.tintMode === "color" ? "color" : "jewel";
    if (!/^#[0-9a-f]{6}$/i.test(String(o.tintColor))) o.tintColor = DEF.tintColor;
    o.reflect = Number.isFinite(+o.reflect) ? clamp(Math.round(+o.reflect), 0, 100) : 0;
    o.box = Array.isArray(o.box) && o.box.length === 4 && o.box.every((v) => Number.isFinite(+v)) && +o.box[2] >= 1 && +o.box[3] >= 1 ? o.box.map((v) => Math.round(+v * 100) / 100) : null;
    return o;
  }
  /** a small seeded random generator (0 <= r() < 1) - the same seed, the same cut */
  function rngOf(...keys) {
    let h = 2166136261 >>> 0;
    for (const k of keys) { h ^= (k | 0) >>> 0; h = Math.imul(h, 16777619) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; }
    let s = h || 0x9e3779b9;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  /* ---------------- Béziers: a segment = [x0, y0, c1x, c1y, c2x, c2y, x1, y1] ---------------- */
  const lineSeg = (x0, y0, x1, y1) => [x0, y0, x0 + (x1 - x0) / 3, y0 + (y1 - y0) / 3, x0 + (2 * (x1 - x0)) / 3, y0 + (2 * (y1 - y0)) / 3, x1, y1];
  const revSegs = (segs) => segs.slice().reverse().map((s) => [s[6], s[7], s[4], s[5], s[2], s[3], s[0], s[1]]);
  const cubicAt = (s, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [a * s[0] + b * s[2] + c * s[4] + d * s[6], a * s[1] + b * s[3] + c * s[5] + d * s[7]]; };
  /** segments as one polyline (about tol px a step) */
  function flattenSegs(segs, tol) {
    const out = []; const tl = tol || 1.5;
    segs.forEach((s, i) => {
      const len = Math.hypot(s[2] - s[0], s[3] - s[1]) + Math.hypot(s[4] - s[2], s[5] - s[3]) + Math.hypot(s[6] - s[4], s[7] - s[5]);
      const straight = Math.abs((s[6] - s[0]) * (s[3] - s[1]) - (s[7] - s[1]) * (s[2] - s[0])) < 1e-6 && Math.abs((s[6] - s[0]) * (s[5] - s[1]) - (s[7] - s[1]) * (s[4] - s[0])) < 1e-6;
      const n = straight ? 1 : clamp(Math.ceil(len / tl), 2, 64);
      if (i === 0) out.push([s[0], s[1]]);
      for (let k = 1; k <= n; k++) out.push(cubicAt(s, k / n));
    });
    return out;
  }
  /* ---------------- the knobs: an edge from (0, 0) to (1, 0) in its own units, v = sideways (a share of its length) ---------------- */
  function knobLocal(style, knob, r) {
    const out = [], P = (a) => out.push(a);
    if (style === "broken") return out;
    const wob = style === "wonky";
    const m = 0.5 + (r() - 0.5) * (wob ? 0.26 : 0.08);
    let kk = (knob / 100) * (wob ? 0.78 + r() * 0.44 : 0.93 + r() * 0.14);
    const room = Math.min(m, 1 - m) - 0.06;
    let hw = kk * (style === "square" ? 0.55 : wob ? 0.48 + r() * 0.18 : 0.56); if (hw > room) { kk *= room / hw; hw = room; }
    const n = Math.min(hw * 0.78, kk * (style === "square" ? 0.3 : wob ? 0.3 + r() * 0.12 : 0.36)), h = kk * (wob ? 0.88 + r() * 0.26 : 1);
    const t = wob ? (r() - 0.5) * 0.06 : 0, sh1 = wob ? (r() - 0.5) * 0.05 : 0, sh2 = wob ? (r() - 0.5) * 0.05 : 0;
    const a = m - n, b = m + n, hl = m - hw + t, hr = m + hw + t, top = m + t;
    if (style === "square") {
      const q = [[0, 0], [a, 0], [a, 0.45 * h], [hl, 0.45 * h], [hl, h], [hr, h], [hr, 0.45 * h], [b, 0.45 * h], [b, 0], [1, 0]];
      for (let i = 0; i + 1 < q.length; i++) P(lineSeg(q[i][0], q[i][1], q[i + 1][0], q[i + 1][1]));
      return out;
    }
    const e = 0.13 * kk;                                                    // how far the head bulges past its sides
    P([0, 0, a / 3, sh1, (2 * a) / 3, sh1, a, 0]);                           // the shoulder
    P([a, 0, a + n * 0.55, 0.28 * h, hl - e, 0.3 * h, hl, 0.62 * h]);       // the neck pinches in, then flares out
    P([hl, 0.62 * h, hl + e * 0.75, 0.86 * h, top - hw * 0.55, h, top, h]); // the round head
    P([top, h, top + hw * 0.55, h, hr - e * 0.75, 0.86 * h, hr, 0.62 * h]);
    P([hr, 0.62 * h, hr + e, 0.3 * h, b - n * 0.55, 0.28 * h, b, 0]);
    P([b, 0, b + (1 - b) / 3, sh2, b + (2 * (1 - b)) / 3, sh2, 1, 0]);      // the other shoulder
    return out;
  }
  /** the local edge laid from A to B (v to the left-hand normal of A->B, times sign) */
  function mapLocal(loc, A, B, sign) {
    const dx = B[0] - A[0], dy = B[1] - A[1], W = (u, v) => [A[0] + u * dx - v * sign * dy, A[1] + u * dy + v * sign * dx];
    return loc.map((s) => { const p0 = W(s[0], s[1]), p1 = W(s[2], s[3]), p2 = W(s[4], s[5]), p3 = W(s[6], s[7]); return [p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]]; });
  }
  const polyArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function finishPiece(pc) {
    pc.poly = flattenSegs(pc.segs, 2); pc.poly.pop();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, sx = 0, sy = 0;
    for (const [x, y] of pc.poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; sy += y; }
    pc.bb = [x0, y0, x1, y1]; pc.cx = sx / pc.poly.length; pc.cy = sy / pc.poly.length; pc.area = Math.abs(polyArea(pc.poly));
    return pc;
  }
  /** 3.346.0 🧸 a quarter circle from P round the corner C to Q, as one Bézier */
  const arcSeg = (P, C, Q) => { const k = 0.5523; return [P[0], P[1], P[0] + (C[0] - P[0]) * k, P[1] + (C[1] - P[1]) * k, Q[0] + (C[0] - Q[0]) * k, Q[1] + (C[1] - Q[1]) * k, Q[0], Q[1]]; };
  /** 3.346.0 (Tim's kids' tray puzzle): the frame's four corners rounded rad px - BEFORE the pieces are put together. A border edge that
   *  ends in a corner: a top / bottom one carries the arc, a side one stops rad short of it, so the corner pieces stay closed loops */
  function roundBorder(edges, box, rad) {
    if (!(rad > 0.5)) return;
    const [bx, by, bw, bh] = box, eq = (a, b) => Math.abs(a - b) < 1e-6, isC = (p) => (eq(p[0], bx) || eq(p[0], bx + bw)) && (eq(p[1], by) || eq(p[1], by + bh));
    for (const e of edges) {
      if (!e.border) continue;
      const A = e.a, B = e.b, cA = isC(A), cB = isC(B); if (!cA && !cB) continue;
      if (eq(A[1], B[1])) {                                                   // top or bottom: the arcs
        const d = Math.sign(B[0] - A[0]) || 1, s = eq(A[1], by) ? 1 : -1, segs = []; let st = A, en = B;
        if (cA) { st = [A[0] + d * rad, A[1]]; segs.push(arcSeg([A[0], A[1] + s * rad], A, st)); }
        if (cB) en = [B[0] - d * rad, B[1]];
        segs.push(lineSeg(st[0], st[1], en[0], en[1]));
        if (cB) segs.push(arcSeg(en, B, [B[0], B[1] + s * rad]));
        e.segs = segs;
      } else {                                                                 // a side: stops short of the corner
        const d = Math.sign(B[1] - A[1]) || 1, st = cA ? [A[0], A[1] + d * rad] : A, en = cB ? [B[0], B[1] - d * rad] : B;
        e.segs = [lineSeg(st[0], st[1], en[0], en[1])];
      }
    }
  }
  const cornerPx = (o, cw, ch) => (o.corner > 0 ? (o.corner / 100) * 0.6 * Math.min(cw, ch) : 0);
  /* ---------------- the grid styles: classic, square, wonky ---------------- */
  function gridCut(o) {
    const R = o.rows, C = o.cols, [bx, by, bw, bh] = o.box, cw = bw / C, ch = bh / R;
    const jit = { classic: 0.035, square: 0, wonky: 0.11 }[o.style] || 0;
    const corner = [];
    for (let r = 0; r <= R; r++) {
      corner.push([]);
      for (let c = 0; c <= C; c++) {
        let x = bx + c * cw, y = by + r * ch;
        if (r > 0 && r < R && c > 0 && c < C && jit) { const q = rngOf(o.seed, 1, r, c); x += (q() - 0.5) * 2 * jit * cw; y += (q() - 0.5) * 2 * jit * ch; }
        corner[r].push([x, y]);
      }
    }
    const edges = [], Hd = [], Vd = [];
    const mk = (A, B, border, key) => {
      let segs;
      if (border) segs = [lineSeg(A[0], A[1], B[0], B[1])];
      else { const q = rngOf(o.seed, ...key); const sign = q() < 0.5 ? 1 : -1; segs = mapLocal(knobLocal(o.style, o.knob, q), A, B, sign); }
      const e = { id: edges.length, a: A, b: B, segs, border, p: [] }; edges.push(e); return e;
    };
    for (let r = 0; r <= R; r++) { Hd.push([]); for (let c = 0; c < C; c++) Hd[r].push(mk(corner[r][c], corner[r][c + 1], r === 0 || r === R, [2, r, c])); }
    for (let r = 0; r < R; r++) { Vd.push([]); for (let c = 0; c <= C; c++) Vd[r].push(mk(corner[r][c], corner[r + 1][c], c === 0 || c === C, [3, r, c])); }
    roundBorder(edges, o.box, cornerPx(o, cw, ch));                         // 3.346.0: 🧸 round corners
    const pieces = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const id = pieces.length, top = Hd[r][c], right = Vd[r][c + 1], bot = Hd[r + 1][c], left = Vd[r][c];
      [top, right, bot, left].forEach((e) => e.p.push(id));
      pieces.push(finishPiece({ id, r, c, segs: [].concat(top.segs, right.segs, revSegs(bot.segs), revSegs(left.segs)), edges: [top.id, right.id, bot.id, left.id] }));
    }
    return { pieces, edges };
  }
  /* ---------------- 3.346.0 🌀 unique: curvy rows, every piece its own width, the rows' joints not lined up ---------------- */
  /** like the 70-piece XL / 260-piece "Unique" landscape puzzles Tim showed: the lines between the rows are gentle waves (two sines each),
   *  each row splits into Cols pieces of their own widths with slanting sides, and a row's sides are NOT lined up with the next row's - so
   *  a piece can touch two or three pieces above or below it. The line between two rows is cut where either row has a side: every bit of
   *  it is an edge made once (a wonky knob when it is long enough, else a bowed cut), shared by the one piece above and the one below */
  function uniqueCut(o) {
    const R = o.rows, C = o.cols, [bx, by, bw, bh] = o.box, cw = bw / C, ch = bh / R, m = Math.min(cw, ch), TAU = Math.PI * 2;
    const wave = []; for (let k = 0; k <= R; k++) { const q = rngOf(o.seed, 41, k); wave.push({ off: (q() - 0.5) * 0.16 * ch, a1: (0.06 + q() * 0.07) * ch, f1: 0.7 + q() * (0.4 + C * 0.18), p1: q() * TAU, a2: (0.02 + q() * 0.03) * ch, f2: C * (0.3 + q() * 0.3), p2: q() * TAU }); }
    const Y = (k, x) => { if (k <= 0) return by; if (k >= R) return by + bh; const w = wave[k], t = (x - bx) / bw; return by + k * ch + w.off + w.a1 * Math.sin(TAU * w.f1 * t + w.p1) + w.a2 * Math.sin(TAU * w.f2 * t + w.p2) + (rngOf(o.seed, 46, k, Math.round(x * 64))() - 0.5) * 0.2 * ch; };   // + each joint a little up or down (the rows do not read as lines)
    const rows = [];
    for (let r = 0; r < R; r++) {
      const q = rngOf(o.seed, 42, r), w = []; for (let i = 0; i < C; i++) w.push(0.55 + q() * 0.9);
      const s = w.reduce((a, b) => a + b, 0); let acc = 0; const top = [bx], bot = [bx];
      for (let i = 0; i < C - 1; i++) { acc += w[i]; const x = bx + (acc / s) * bw, t = (q() - 0.5) * 0.5 * cw; top.push(x - t / 2); bot.push(x + t / 2); }
      top.push(bx + bw); bot.push(bx + bw);
      if (r > 0) for (let i = 1; i < C; i++) { const up = rows[r - 1].bot; for (let j = 1; j < up.length - 1; j++) if (Math.abs(up[j] - top[i]) < 0.18 * cw) top[i] = up[j]; }   // no sliver: a near joint becomes a crossing
      rows.push({ top, bot });
    }
    const edges = [], E = (a, b, segs, border) => { const e = { id: edges.length, a, b, segs, border, p: [] }; edges.push(e); return e; };
    /** an inside edge from A to B: a wonky knob (its size from Knob and the piece size, not from this edge's length) or a bowed cut;
     *  bow = how far the true curve's middle stands off the straight line (a share of its length, + = to the left) */
    const inner = (A, B, bow, key, sc) => {
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, q = rngOf(o.seed, ...key), k = sc == null ? 1 : sc;
      if (L < 0.3 * m || k < 0.3) { const h = k < 0 ? 0 : (4 / 3) * bow; return mapLocal([[0, 0, 1 / 3, h, 2 / 3, h, 1, 0]], A, B, 1); }
      const sign = q() < 0.5 ? 1 : -1, loc = knobLocal("wonky", clamp((o.knob * 1.2 * k * m) / L, 5, 40), q);
      return mapLocal(loc.map((s) => s.map((v, i) => (i % 2 ? v + bow * sign * 4 * s[i - 1] * (1 - s[i - 1]) : v))), A, B, sign);
    };
    const H = [];
    for (let k = 0; k <= R; k++) {
      const xs = [].concat(k > 0 ? rows[k - 1].bot : [], k < R ? rows[k].top : []).sort((a, b) => a - b).filter((x, i, a) => i === 0 || x - a[i - 1] > 1e-6);
      H.push([]);
      for (let j = 0; j + 1 < xs.length; j++) {
        const x0 = xs[j], x1 = xs[j + 1], A = [x0, Y(k, x0)], B = [x1, Y(k, x1)], border = k === 0 || k === R;
        if (border) { H[k].push(E(A, B, [lineSeg(A[0], A[1], B[0], B[1])], true)); continue; }
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, xm = (x0 + x1) / 2, ym = Y(k, xm), bow = ((ym - (A[1] + B[1]) / 2) * (B[0] - A[0])) / (L * L);
        const e = E(A, B, inner(A, B, bow, [43, k, j]), false); e.re = (sc) => inner(A, B, bow, [43, k, j], sc); H[k].push(e);
      }
    }
    const V = rows.map((rw, r) => rw.top.map((xt, i) => { const A = [xt, Y(r, xt)], B = [rw.bot[i], Y(r + 1, rw.bot[i])], border = i === 0 || i === C;
      const bow = (rngOf(o.seed, 44, r, i)() - 0.5) * 0.3, e = E(A, B, border ? [lineSeg(A[0], A[1], B[0], B[1])] : inner(A, B, bow, [45, r, i]), border);
      if (!border) e.re = (sc) => inner(A, B, bow, [45, r, i], sc); return e; }));
    untangle(edges, m);                                                      // knobs that would cross where joints are close: made smaller
    roundBorder(edges, o.box, cornerPx(o, cw, ch));                         // 🧸 round corners too
    const pieces = [], within = (e, x0, x1) => e.a[0] >= x0 - 1e-6 && e.b[0] <= x1 + 1e-6;
    rows.forEach((rw, r) => {
      for (let i = 0; i < C; i++) {
        const id = pieces.length, tops = H[r].filter((e) => within(e, rw.top[i], rw.top[i + 1])), bots = H[r + 1].filter((e) => within(e, rw.bot[i], rw.bot[i + 1])).reverse();
        const right = V[r][i + 1], left = V[r][i], segs = [], eids = [];
        for (const e of tops) { segs.push(...e.segs); eids.push(e.id); e.p.push(id); }
        segs.push(...right.segs); eids.push(right.id); right.p.push(id);
        for (const e of bots) { segs.push(...revSegs(e.segs)); eids.push(e.id); e.p.push(id); }
        segs.push(...revSegs(left.segs)); eids.push(left.id); left.p.push(id);
        pieces.push(finishPiece({ id, r, c: i, segs, edges: eids }));
      }
    });
    return { pieces, edges };
  }
  /** 3.346.0 🌀 where two joints are close, two knobs can run into each other: every pair of edges that crosses (not at a shared end)
   *  has its knobs made smaller - 60 %, then 35 %, then a plain bowed cut - until nothing crosses (a few passes; nearby edges only) */
  function untangle(edges, m) {
    const X = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d); return d1 * d2 < 0 && d3 * d4 < 0; };
    const cross = (A, B) => { for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j + 1 < B.length; j++) if (X(A[i], A[i + 1], B[j], B[j + 1])) return true; return false; };
    const steps = [0.6, 0.35, 0, -1], tol = Math.max(0.5, m / 60);       // -1: not even bowed
    const flat = (e) => { const f = flattenSegs(e.segs, tol); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of f) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { f, bb: [x0, y0, x1, y1] }; };
    const F = edges.map(flat), cell = Math.max(4, m), grid = new Map(), cellsOf = (bb) => { const out = []; for (let gx = Math.floor(bb[0] / cell); gx <= Math.floor(bb[2] / cell); gx++) for (let gy = Math.floor(bb[1] / cell); gy <= Math.floor(bb[3] / cell); gy++) out.push(gx + ":" + gy); return out; };
    F.forEach((it, i) => { for (const k of cellsOf(it.bb)) { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });   // the cells from the first (biggest) knobs hold every later, smaller one
    let check = edges.map((_, i) => i);                                      // pass 1: every edge; then only the ones just changed
    for (let pass = 0; pass < 8 && check.length; pass++) {
      const bad = new Set(), seen = new Set();
      for (const i of check) for (const k of cellsOf(F[i].bb)) for (const j of grid.get(k) || []) {
        if (i === j) continue; const key = i < j ? i + ":" + j : j + ":" + i; if (seen.has(key)) continue; seen.add(key);
        const A = F[i], B = F[j]; if (A.bb[2] < B.bb[0] || B.bb[2] < A.bb[0] || A.bb[3] < B.bb[1] || B.bb[3] < A.bb[1]) continue;
        if (cross(A.f, B.f)) { bad.add(i); bad.add(j); }
      }
      check = [];
      for (const i of bad) { const e = edges[i]; if (!e.re || (e.lvl || 0) >= steps.length) continue; e.lvl = (e.lvl || 0) + 1; e.segs = e.re(steps[e.lvl - 1]); F[i] = flat(e); check.push(i); }
      if (pass === 0 || check.length) for (const i of bad) if (!check.includes(i)) check.push(i);   // a straight edge still crossing: its partner must give way
      if (!check.some((i) => edges[i].re && (edges[i].lvl || 0) < steps.length)) break;
    }
  }
  /* ---------------- 💔 broken tiles: a cracked Voronoi of jittered sites, every crack made once ---------------- */
  /** a convex polygon (each vertex with the label of the edge that leaves it) clipped to the side of site i against site j */
  function clipHalf(poly, si, sj, j) {
    const mx = (si[0] + sj[0]) / 2, my = (si[1] + sj[1]) / 2, nx = sj[0] - si[0], ny = sj[1] - si[1];
    const f = (p) => (p[0] - mx) * nx + (p[1] - my) * ny, out = [];
    for (let k = 0; k < poly.length; k++) {
      const P = poly[k], Q = poly[(k + 1) % poly.length], fp = f(P), fq = f(Q), inP = fp <= 0, inQ = fq <= 0;
      const cut = () => { const t = fp / (fp - fq); return [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]; };
      if (inP && inQ) out.push([P[0], P[1], P[2]]);
      else if (inP && !inQ) { out.push([P[0], P[1], P[2]]); const I = cut(); out.push([I[0], I[1], j]); }
      else if (!inP && inQ) { const I = cut(); out.push([I[0], I[1], P[2]]); }
    }
    return out;
  }
  /** a crack between two points: a jagged polyline (midpoint displacement), the same for both tiles beside it */
  function crack(A, B, amp, q, depth) {
    let pts = [A, B];
    for (let d = 0; d < depth; d++) {
      const nx = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i], r = pts[i + 1], dx = r[0] - p[0], dy = r[1] - p[1], L = Math.hypot(dx, dy) || 1, off = (q() - 0.5) * 2 * amp * Math.pow(0.55, d);
        nx.push(p, [(p[0] + r[0]) / 2 - (dy / L) * off, (p[1] + r[1]) / 2 + (dx / L) * off]);
      }
      nx.push(pts[pts.length - 1]); pts = nx;
    }
    const segs = []; for (let i = 0; i + 1 < pts.length; i++) segs.push(lineSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    return segs;
  }
  function brokenCut(o) {
    const R = o.rows, C = o.cols, [bx, by, bw, bh] = o.box, cw = bw / C, ch = bh / R, sites = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const q = rngOf(o.seed, 5, r, c); sites.push([bx + (c + 0.5 + (q() - 0.5) * 0.8) * cw, by + (r + 0.5 + (q() - 0.5) * 0.8) * ch]); }
    const BOX = [[bx, by, -1], [bx + bw, by, -1], [bx + bw, by + bh, -1], [bx, by + bh, -1]];
    const cells = sites.map((si, i) => {
      const r = Math.floor(i / C), c = i % C; let poly = BOX.map((p) => p.slice());
      for (let rr = Math.max(0, r - 2); rr <= Math.min(R - 1, r + 2); rr++) for (let cc = Math.max(0, c - 2); cc <= Math.min(C - 1, c + 2); cc++) { const j = rr * C + cc; if (j !== i && poly.length) poly = clipHalf(poly, si, sites[j], j); }
      return poly;
    });
    const edges = [], byPair = new Map(), pieces = [], amp = (o.knob / 100) * 0.6 * Math.min(cw, ch) * 0.5;
    cells.forEach((poly, i) => {
      const segs = [], eids = [];
      for (let k = 0; k < poly.length; k++) {
        const P = poly[k], Q = poly[(k + 1) % poly.length], j = P[2]; if (Math.hypot(Q[0] - P[0], Q[1] - P[1]) < 1e-6) continue;
        if (j < 0) { const e = { id: edges.length, a: [P[0], P[1]], b: [Q[0], Q[1]], segs: [lineSeg(P[0], P[1], Q[0], Q[1])], border: true, p: [i] }; edges.push(e); segs.push(...e.segs); eids.push(e.id); continue; }
        const key = Math.min(i, j) + ":" + Math.max(i, j);
        let e = byPair.get(key);
        if (!e) {
          const len = Math.hypot(Q[0] - P[0], Q[1] - P[1]), dep = clamp(Math.round(Math.log2(Math.max(1, len / (Math.min(cw, ch) * 0.09)))), 1, 5);
          e = { id: edges.length, a: [P[0], P[1]], b: [Q[0], Q[1]], segs: crack([P[0], P[1]], [Q[0], Q[1]], amp * Math.min(1, len / Math.min(cw, ch)), rngOf(o.seed, 6, Math.min(i, j), Math.max(i, j)), dep), border: false, p: [] };
          edges.push(e); byPair.set(key, e); e.from = i;
        }
        e.p.push(i); segs.push(...(e.from === i ? e.segs : revSegs(e.segs))); eids.push(e.id);
      }
      pieces.push(finishPiece({ id: i, r: Math.floor(i / C), c: i % C, segs, edges: eids }));
    });
    return { pieces, edges };
  }
  /* ---------------- 3.339.0 💥 shattered glass: cracks out from the impact point, rings round it, the hole in the middle ---------------- */
  /** rows = the rings, cols = the radial cracks; the HOLE (piece 0) is the jagged area inside the first ring (holeSize % of the box's
   *  smaller side, 0 = no hole); every other piece a shard between two cracks and two rings; the far ring runs past the box */
  function shatterCut(o, glassy) {
    const [bx, by, bw, bh] = o.box, cx = bx + o.impact[0] * bw, cy = by + o.impact[1] * bh, N = clamp(o.cols, 5, 40), R = clamp(o.rows, 2, 30);
    const far = Math.hypot(Math.max(cx - bx, bx + bw - cx), Math.max(cy - by, by + bh - cy)) * 1.2 / Math.cos(Math.PI / N), r0 = Math.max(2, (o.holeSize / 100) * Math.min(bw, bh) * 0.5);
    const q = rngOf(o.seed, 21), ang = []; for (let i = 0; i < N; i++) ang.push(((i + (q() - 0.5) * (glassy ? 1.1 : 0.7)) / N) * Math.PI * 2);
    const jag = (o.knob / 40) * (glassy ? 0.6 : 0.35);
    // ring k radius: geometric from r0 to far (denser near the impact, as real glass breaks); each point jittered
    // 🕸 cobweb: rings all the way out, evenly; 💥 real glass (3.345.0): the rings crowd round the impact (out to ~40 %), long cracks beyond
    const rad = []; for (let k = 0; k <= R; k++) rad.push(glassy ? (k === R ? far : r0 * Math.pow(Math.max(r0 * 1.5, far * 0.4) / r0, k / Math.max(1, R - 1))) : r0 * Math.pow(far / r0, k / R));
    const P = (k, i) => { const rr = rngOf(o.seed, 22, k, i); const a = ang[(i % N + N) % N] + (k ? (rr() - 0.5) * 0.12 : 0), r = rad[k] * (k === R ? 1 : 1 + (rr() - 0.5) * jag); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const pts = []; for (let k = 0; k <= R; k++) { pts.push([]); for (let i = 0; i < N; i++) pts[k].push(P(k, i)); }
    const edges = [], E2 = new Map(), pieces = [];
    // each crack a little crooked: 3 kinks across it, the same for both shards either side of it (seeded by the crack's two ends)
    const crook = (a, b) => { const r = rngOf(o.seed, 24, Math.round(a[0] + b[0]), Math.round(a[1] + b[1])), dx = b[0] - a[0], dy = b[1] - a[1], L2 = Math.hypot(dx, dy) || 1, nx = -dy / L2, ny = dx / L2, pts = [a];
      for (let k = 1; k <= 3; k++) { const t = k / 4 + (r() - 0.5) * 0.08, d = (r() - 0.5) * L2 * (0.05 + jag * 0.5); pts.push([a[0] + dx * t + nx * d, a[1] + dy * t + ny * d]); }
      pts.push(b); const segs = []; for (let k = 0; k + 1 < pts.length; k++) segs.push(lineSeg(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1])); return segs; };
    const edge = (a, b, border) => { const key = a.join() + "|" + b.join(), kr = b.join() + "|" + a.join(); let e = E2.get(key) || E2.get(kr);
      if (!e) { e = { id: edges.length, a, b, segs: crook(a, b), border: !!border, p: [] }; edges.push(e); E2.set(key, e); } return e; };
    const loop = (poly, id, extra) => { const segs = [], eids = []; for (let k = 0; k < poly.length; k++) { const A = poly[k], B = poly[(k + 1) % poly.length], e = edge(A, B, false); e.p.push(id); segs.push(...(e.a === A ? e.segs : revSegs(e.segs))); eids.push(e.id); }
      pieces.push(finishPiece(Object.assign({ id, segs, edges: eids }, extra))); };
    loop(pts[0].slice(), 0, { r: 0, c: 0, hole: true });                         // the hole
    for (let k = 0; k < R; k++) for (let i = 0; i < N; i++) loop([pts[k][i], pts[k + 1][i], pts[k + 1][(i + 1) % N], pts[k][(i + 1) % N]], pieces.length, { r: k + 1, c: i });
    for (let k = 0; k <= R; k++) for (let i = 0; i < N; i++) { const e = E2.get(pts[k][i].join() + "|" + pts[k][(i + 1) % N].join()) || E2.get(pts[k][(i + 1) % N].join() + "|" + pts[k][i].join()); if (e) e.ring = k; }   // ring cracks (k = which ring)
    return { pieces, edges, impact: [cx, cy], r0 };
  }
  const cache = new Map();
  /** the cut: {o, pieces: [{id, r, c, segs (a closed loop), poly, bb, cx, cy, area, edges}], edges: [{id, a, b, segs, border, p: [piece ids]}]}
   *  (null without a box) - remembered by its numbers */
  function generate(p) {
    const o = norm(p); if (!o.box) return null;
    const key = [SHAT(o.look) || o.look === "bullets" ? o.look : o.style, o.rows, o.cols, o.seed, o.knob, o.box.join(","), SHAT(o.look) ? o.holeSize + ":" + o.impact.join(",") : "", o.corner].join("|");   // 3.346.0: + the round corners
    if (cache.has(key)) return cache.get(key);
    // 3.339.0: 💥 its own cut; 🔫 no pieces (the holes are placed one by one)
    const g = Object.assign({ o, key }, SHAT(o.look) ? shatterCut(o, o.look === "shatter") : o.look === "bullets" ? { pieces: [], edges: [] } : o.style === "broken" ? brokenCut(o) : o.style === "unique" ? uniqueCut(o) : gridCut(o));   // 3.346.0: 🌀
    cache.set(key, g); if (cache.size > 12) cache.delete(cache.keys().next().value);
    return g;
  }
  /** the piece under a point -> its id | -1 */
  function pieceAt(gen, x, y) {
    if (!gen) return -1;
    for (const pc of gen.pieces) { const b = pc.bb; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if (inPoly(x, y, pc.poly)) return pc.id; }
    return -1;
  }
  /** the edges to cut, each once (border: the outline round the whole too) */
  const edgesOf = (gen, border) => (gen ? gen.edges.filter((e) => border || !e.border) : []);
  /** a closed loop of segments as a PCPath sub-path (anchors with absolute handles) */
  function subOf(segs, closed) {
    const pts = segs.map((s, i) => { const pv = segs[(i - 1 + segs.length) % segs.length]; const inH = closed || i > 0 ? [pv[4], pv[5]] : [s[0], s[1]]; return { x: s[0], y: s[1], ix: inH[0], iy: inH[1], ox: s[2], oy: s[3], smooth: false }; });
    if (!closed && segs.length) { const l = segs[segs.length - 1]; pts.push({ x: l[6], y: l[7], ix: l[4], iy: l[5], ox: l[6], oy: l[7], smooth: false }); }
    return { closed: !!closed, op: "add", pts };
  }
  const f3 = (v) => (Math.round(v * 1000) / 1000).toString();
  /** the cut lines as an SVG in mm (mmpp = mm per picture px; W x H the page in px): red hairlines, each edge once */
  function svgOf(edges, W, H, mmpp, title) {
    const k = mmpp || 25.4 / 150, d = edges.map((e) => "M" + f3(e.segs[0][0] * k) + " " + f3(e.segs[0][1] * k) + e.segs.map((s) => "C" + [s[2], s[3], s[4], s[5], s[6], s[7]].map((v) => f3(v * k)).join(" ")).join("")).join("");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${f3(W * k)}mm" height="${f3(H * k)}mm" viewBox="0 0 ${f3(W * k)} ${f3(H * k)}">\n<title>${String(title || "puzzle cut lines").replace(/[<&>]/g, "_")}</title>\n<path d="${d}" fill="none" stroke="#ff0000" stroke-width="0.1"/>\n</svg>\n`;
  }
  /** the cut lines as a DXF (R12: one POLYLINE per edge on layer CUT, mm, y up from the page's bottom) */
  function dxfOf(edges, H, mmpp) {
    const k = mmpp || 25.4 / 150, L = ["0", "SECTION", "2", "HEADER", "9", "$INSUNITS", "70", "4", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"];
    for (const e of edges) {
      const pts = flattenSegs(e.segs, 0.75);
      L.push("0", "POLYLINE", "8", "CUT", "66", "1", "70", "0");
      for (const [x, y] of pts) L.push("0", "VERTEX", "8", "CUT", "10", f3(x * k), "20", f3((H - y) * k), "30", "0");
      L.push("0", "SEQEND", "8", "CUT");
    }
    L.push("0", "ENDSEC", "0", "EOF");
    return L.join("\n") + "\n";
  }
  /** how far (px) each pixel is from the nearest cut line (on = 1 where a line is), capped at cap - a two-pass chamfer (3-4) */
  function distField(on, W, H, cap) {
    // 3.331.0: plain comparisons in the inner loops (no Math.min) - about 3x faster on a 12-Mpx layer
    const BIG = 1e9, d = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) d[i] = on[i] ? 0 : BIG;
    for (let y = 0; y < H; y++) {
      const r = y * W, up = y > 0;
      for (let x = 0; x < W; x++) {
        const i = r + x; let v = d[i]; if (v === 0) continue; let t;
        if (x > 0) { t = d[i - 1] + 3; if (t < v) v = t; }
        if (up) { const u = i - W; t = d[u] + 3; if (t < v) v = t; if (x > 0) { t = d[u - 1] + 4; if (t < v) v = t; } if (x < W - 1) { t = d[u + 1] + 4; if (t < v) v = t; } }
        d[i] = v;
      }
    }
    for (let y = H - 1; y >= 0; y--) {
      const r = y * W, dn = y < H - 1;
      for (let x = W - 1; x >= 0; x--) {
        const i = r + x; let v = d[i]; if (v === 0) continue; let t;
        if (x < W - 1) { t = d[i + 1] + 3; if (t < v) v = t; }
        if (dn) { const u = i + W; t = d[u] + 3; if (t < v) v = t; if (x < W - 1) { t = d[u + 1] + 4; if (t < v) v = t; } if (x > 0) { t = d[u - 1] + 4; if (t < v) v = t; } }
        d[i] = v;
      }
    }
    const c = cap == null ? 1e6 : cap;
    for (let i = 0; i < W * H; i++) { const v = d[i] / 3; d[i] = v < c ? v : c; }
    return d;
  }
  /** a piece's height at a distance from its cut edge: a rounded (quarter-circle) edge fillet px wide, flat beyond */
  const heightAt = (d, fillet) => { if (fillet <= 0.5) return d >= 1 ? 1 : 0; const t = Math.min(1, d / fillet); return Math.sqrt(1 - (1 - t) * (1 - t)); };
  /** the pieces' light and shade (rgba: white where an edge faces the light, black where it faces away) from a distance field -
   *  o = {depth 0..100, fillet px, light° (135 = the top left)} */
  function reliefRGBA(dist, W, H, o) {
    const k = clamp(+o.depth || 0, 0, 100) / 100, f = Math.max(0.5, +o.fillet || 0), a = (+o.light || 135) * Math.PI / 180, lx = Math.cos(a), ly = -Math.sin(a);
    const h = new Float32Array(W * H), out = new Uint8ClampedArray(W * H * 4);
    if (!k) return out;
    // 3.332.0: inset px = the mortar's half-width - the piece's face starts there (below it: the sunk mortar, groove = its shade)
    const ins = Math.max(0, +o.inset || 0), gr = clamp(+o.groove || 0, 0, 1);
    for (let i = 0; i < W * H; i++) { const dd = dist[i] - ins; h[i] = dd >= f ? 1 : dd <= 0 ? 0 : heightAt(dd, f); }
    const gain = 1.4 * k * Math.max(1, f), far = f + ins + 1.5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (dist[i] > far) continue;   // 3.331.0: the flat middle of a piece (its neighbours are flat too) - nothing to shade
      if (gr && dist[i] < ins - 0.5) { out[i * 4 + 3] = Math.round(gr * 255); continue; }   // 3.332.0: the mortar, sunk in shade
      const gx = (h[x < W - 1 ? i + 1 : i] - h[x > 0 ? i - 1 : i]) / 2, gy = (h[y < H - 1 ? i + W : i] - h[y > 0 ? i - W : i]) / 2;
      const s = -(gx * lx + gy * ly) * gain; if (Math.abs(s) < 0.01) continue;
      const o4 = i * 4, al = Math.min(0.85, Math.abs(s));
      if (s > 0) { out[o4] = out[o4 + 1] = out[o4 + 2] = 255; } out[o4 + 3] = Math.round(al * 255);
    }
    return out;
  }
  /** 3.331.0: 🪟 the LEAD CAMES of stained glass from a distance field: a raised, rounded ridge lead px wide on every cut line, lit from
   *  light° (a highlight on the side facing it, dark on the other) -> rgba (its edge anti-aliased) */
  function leadRGBA(dist, W, H, o) {
    const r = Math.max(0.5, (+o.lead || DEF.lead) / 2), a = (+o.light || 135) * Math.PI / 180, lx = Math.cos(a), ly = -Math.sin(a), lz = 0.75;
    const n0 = parseInt(String(o.leadColor || DEF.leadColor).slice(1), 16), cr = (n0 >> 16) & 255, cg = (n0 >> 8) & 255, cb = n0 & 255;
    const h = new Float32Array(W * H), out = new Uint8ClampedArray(W * H * 4), lim = r + 0.75;
    for (let i = 0; i < W * H; i++) { const d = dist[i]; if (d < r) { const t = d / r; h[i] = Math.sqrt(1 - t * t) * r; } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = dist[i]; if (d >= lim) continue;
      const gx = (h[x < W - 1 ? i + 1 : i] - h[x > 0 ? i - 1 : i]) / 2, gy = (h[y < H - 1 ? i + W : i] - h[y > 0 ? i - W : i]) / 2;
      const nl = Math.hypot(gx, gy, 1), lam = Math.max(0, (-gx * lx - gy * ly + lz) / (nl * Math.hypot(lx, ly, lz))), k = 0.35 + 0.95 * lam, sp = Math.pow(lam, 18) * 120;
      const o4 = i * 4; out[o4] = cr * k + sp; out[o4 + 1] = cg * k + sp; out[o4 + 2] = cb * k + sp; out[o4 + 3] = Math.round(clamp(r + 0.5 - d, 0, 1) * 255);
    }
    return out;
  }
  /** 3.332.0: 🧱 a TILEABLE stone texture (w x h, rgba, opaque) - value noise on a wrapping lattice, several octaves:
   *  granite (grey, dark mica and white quartz flecks, a little pink feldspar), sandstone (warm, wavy layers), slate (blue-grey strata) */
  function stoneTexture(kind, w, h, seed) {
    const hash = (ix, iy, oc) => { let t = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(oc + 1, 2147483587) ^ Math.imul(seed | 0, 1274126177); t = Math.imul(t ^ (t >>> 13), 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
    const sm = (t) => t * t * (3 - 2 * t);
    const noise = (x, y, f, oc) => {   // f lattice cells across the tile (wraps)
      const fx = (x / w) * f, fy = (y / h) * f, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy), m = (v) => ((v % f) + f) % f;
      const a = hash(m(ix), m(iy), oc), b = hash(m(ix + 1), m(iy), oc), c = hash(m(ix), m(iy + 1), oc), d = hash(m(ix + 1), m(iy + 1), oc);
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    };
    const fbm = (x, y, f0, n) => { let s = 0, a = 0.5, t = 0; for (let o = 0; o < n; o++) { s += a * noise(x, y, f0 << o, o); t += a; a *= 0.5; } return s / t; };
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, sp = hash(x, y, 99), fine = (hash(x, y, 98) - 0.5) * 0.08;
      let r, g, b;
      if (kind === "marble") {               // 3.334.0: white with grey veins (a turbulent sine across - whole cycles, so it tiles)
        const n = fbm(x, y, 4, 5), vein = Math.abs(Math.sin((x / w) * Math.PI * 2 * 3 + (y / h) * Math.PI * 2 * 2 + n * 9)), v = 0.9 - 0.42 * Math.pow(1 - vein, 7) + (n - 0.5) * 0.12 + fine * 0.5;
        r = 238 * v + 8; g = 236 * v + 8; b = 232 * v + 10;
      } else if (kind === "wood") {            // 3.334.0: warm grain lines along it, a little figure
        const n = fbm(x, y, 4, 4), gr = Math.sin((y / h) * Math.PI * 2 * 14 + n * 5), v = 0.62 + 0.16 * Math.sign(gr) * Math.pow(Math.abs(gr), 0.35) + (n - 0.5) * 0.35 + fine * 0.6;
        r = 196 * v + 22; g = 128 * v + 12; b = 72 * v + 6;
      } else if (kind === "terracotta") {      // 3.334.0: fired clay - orange-red, mottled, fine grit
        const n = fbm(x, y, 6, 4); let v = 0.7 + (n - 0.5) * 0.4 + fine * 1.2; if (sp < 0.03) v *= 0.7; else if (sp > 0.985) v = Math.min(1.1, v * 1.2);
        r = 212 * v + 20; g = 108 * v + 10; b = 70 * v + 6;
      } else if (kind === "basalt") {          // 3.334.0: near-black volcanic stone, small pale pits
        const n = fbm(x, y, 8, 4); let v = 0.36 + (n - 0.5) * 0.3 + fine; if (sp > 0.965) v = Math.min(1, v * 1.9);
        r = 150 * v + 8; g = 150 * v + 8; b = 156 * v + 10;
      } else if (kind === "sandstone") {
        const n = fbm(x, y, 4, 4), band = Math.sin((y / h) * Math.PI * 2 * 6 + n * 6), v = 0.62 + 0.14 * band + (n - 0.5) * 0.55 + fine;
        r = 214 * v + 30; g = 170 * v + 22; b = 118 * v + 12;
      } else if (kind === "slate") {
        const n = fbm(x, y, 6, 4), st = Math.sin((y / h) * Math.PI * 2 * 10 + n * 3) * 0.5 + 0.5, v = 0.62 + 0.4 * (n - 0.5) + 0.14 * st + fine;
        r = 92 * v + 6; g = 100 * v + 6; b = 112 * v + 10;
      } else {
        const n = fbm(x, y, 8, 4); let v = 0.56 + (n - 0.5) * 0.55 + fine * 1.5;
        if (sp < 0.07) v *= 0.42; else if (sp > 0.955) v = Math.min(1, v * 1.45);
        r = 232 * v; g = 230 * v; b = 226 * v;
        if (sp > 0.5 && sp < 0.535) { r *= 1.16; g *= 0.94; b *= 0.9; }
      }
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
    }
    return out;
  }
  const api = { BKINDS, BKI, TEXTURES, stoneTexture, STYLES, LOOKS, FX, FXLOOKS, HOLES, shatterCut, GLASS, glassColor, leadRGBA, DEF, norm, rngOf, generate, pieceAt, edgesOf, subOf, flattenSegs, revSegs, svgOf, dxfOf, distField, heightAt, reliefRGBA, polyArea };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  /* ================================ the canvases pcdoc.styled draws ================================ */
  /** the exact box of what a canvas draws (alpha > 8) -> [x, y, w, h] | null */
  function boxOfCanvas(c, W, H) {
    try {
      const d = c.getContext("2d").getImageData(0, 0, W, H).data, on = (x, y) => d[(y * W + x) * 4 + 3] > 8;
      const row = (y) => { for (let x = 0; x < W; x++) if (on(x, y)) return true; return false; };
      let y0 = 0; while (y0 < H && !row(y0)) y0++; if (y0 >= H) return null;
      let y1 = H - 1; while (y1 > y0 && !row(y1)) y1--;
      let x0 = W, x1 = -1;
      for (let y = y0; y <= y1; y++) { for (let x = 0; x < x0; x++) if (on(x, y)) { x0 = x; break; } for (let x = W - 1; x > x1; x--) if (on(x, y)) { x1 = x; break; } }
      return [x0, y0, x1 + 1 - x0, y1 + 1 - y0];
    } catch (e) { return null; }
  }
  const measured = new WeakMap();                                           // a puzzle without its box: the box of the layer's (uncut) pixels
  function genFor(pz, content, W, H) {
    const o = norm(pz);
    if (!o.box) { let b = measured.get(pz); if (!b && content) { b = boxOfCanvas(content, W, H); if (b) measured.set(pz, b); } if (!b) return null; o.box = b; }
    return generate(o);
  }
  /** 3.345.0 (Tim: "they leave thin red lines were the pieces are removed (grey when is is saved)"): every piece taken out as ONE path,
   *  filled and stroked 1 px - pieces cut one by one left a hairline where two neighbours meet (each edge only part covered) */
  function holePath(pieces) {
    const p = new root.Path2D();
    for (const pc of pieces) { const sg = pc && pc.segs; if (!sg || !sg.length) continue; p.moveTo(sg[0][0], sg[0][1]); for (const x of sg) p.bezierCurveTo(x[2], x[3], x[4], x[5], x[6], x[7]); p.closePath(); }
    return p;
  }
  function gapless(g, P) { g.fill(P); g.save(); g.lineWidth = 1.2; g.lineJoin = "round"; g.strokeStyle = g.fillStyle; g.stroke(P); g.restore(); }
  const removedOf = (gen, o) => o.removed.map((id) => gen.pieces[id]).filter(Boolean);
  function path2d(segs) {
    const p = new root.Path2D(); if (!segs.length) return p;
    p.moveTo(segs[0][0], segs[0][1]); for (const s of segs) p.bezierCurveTo(s[2], s[3], s[4], s[5], s[6], s[7]); p.closePath(); return p;
  }
  const strokeEdges = (g, edges) => { g.beginPath(); for (const e of edges) { g.moveTo(e.segs[0][0], e.segs[0][1]); for (const s of e.segs) g.bezierCurveTo(s[2], s[3], s[4], s[5], s[6], s[7]); } g.stroke(); };
  /* ---------------- 3.332.0: 🧱 the stone wall ---------------- */
  const texCache = new Map();
  /** the texture a wall's stones are cut from: a picture layer (api.texSource - set by install, by id then name) or a procedural tile */
  function texOf(env, o) {
    if (o.texture === "layer" && api.texSource) { const c = api.texSource(o.texLayer, o.texName); if (c) return c; }
    const kind = o.texture === "layer" ? "granite" : o.texture;
    if (!texCache.has(kind)) { const c = env.newCanvas(256, 256), g = c.getContext("2d"), id = g.createImageData(256, 256); id.data.set(stoneTexture(kind, 256, 256, 7)); g.putImageData(id, 0, 0); texCache.set(kind, c); }
    return texCache.get(kind);
  }
  /** the wall: mortar where the layer is, each stone (not taken out) its own patch of the texture - a random spot, turn and size,
   *  a little lighter or darker -, the layer's own colours over it at tint % ("color": the stone's light and shade, the layer's hue),
   *  the mortar joints mortar px wide, then cut to the layer's shape */
  function stoneContent(env, gen, o, content, W, H) {
    const c = env.newCanvas(W, H), g = c.getContext("2d"), tex = texOf(env, o), pic = !!tex._pic;
    g.drawImage(content, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = o.mortarColor; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
    const avg = Math.sqrt(gen.pieces.reduce((a, p) => a + p.area, 0) / Math.max(1, gen.pieces.length)), M = root.DOMMatrix;
    // 3.333.0 (Tim: "for stone wall i could put a real picture of a stone texture behind"): a picture layer AS IT IS - the stones show it
    // where it lies (each a little lighter or darker), cut by the mortar and rounded by Depth / Fillet
    const inPlace = o.texture === "layer" && o.texMap === "place" && api.layerCanvas ? api.layerCanvas(o.texLayer, o.texName) : null;
    if (inPlace) g.drawImage(inPlace, 0, 0);
    const sc = pic ? Math.max(0.2, avg / Math.max(40, Math.min(tex.width, tex.height)) * 1.6) : clamp(avg / 150, 0.5, 4);
    for (const pc of gen.pieces) {
      if (o.removed.includes(pc.id)) continue;
      const r = rngOf(o.seed, 11, pc.id), P2 = path2d(pc.segs);
      if (inPlace) { const a = r() * 0.12; g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a.toFixed(3)})` : `rgba(255,255,255,${a.toFixed(3)})`; g.fill(P2); continue; }
      const pat = g.createPattern(tex, "repeat");
      if (pat && pat.setTransform && M) pat.setTransform(new M().translate(pc.cx + r() * tex.width, pc.cy + r() * tex.height).rotate(pic ? (r() - 0.5) * 16 : r() * 360).scale(sc * (0.85 + r() * 0.3)));
      g.fillStyle = pat || "#888"; g.fill(P2);
      const a = r() * 0.16; g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a.toFixed(3)})` : `rgba(255,255,255,${a.toFixed(3)})`; g.fill(P2);
    }
    if (o.stoneTint > 0) { g.save(); g.globalCompositeOperation = "color"; g.globalAlpha = o.stoneTint / 100; g.drawImage(content, 0, 0); g.restore(); }
    if (o.mortar > 0) { g.lineWidth = o.mortar; g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = o.mortarColor; strokeEdges(g, gen.edges.filter((e) => !e.border)); }
    g.globalCompositeOperation = "destination-in"; g.drawImage(content, 0, 0);
    if (o.removed.length) { g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; gapless(g, holePath(removedOf(gen, o))); }
    g.globalCompositeOperation = "source-over";
    return c;
  }
  /** 3.339.0: the pieces taken out (+ 💥's hole) show the layer's own picture (hole "picture" - Tim: "when a piece is removed show the
   *  layer behind it ... when it is saved it just looks white"): src drawn into those pieces, inside the layer's shape */
  function holesOf(gen, o) { return (gen.pieces || []).filter((pc) => o.removed.includes(pc.id) || (pc.hole && o.holeSize > 0)); }
  function fillHoles(env, c, gen, o, src, W, H) {
    const hs = holesOf(gen, o); if (!hs.length || o.hole !== "picture") return c;
    const m = env.newCanvas(W, H), mg = m.getContext("2d"); mg.fillStyle = "#000"; gapless(mg, holePath(hs));
    mg.globalCompositeOperation = "source-in"; mg.drawImage(src, 0, 0);
    const g = c.getContext("2d"); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;   // (the glass's context may still carry its Glass % alpha)
    g.globalCompositeOperation = "destination-out"; g.drawImage(m, 0, 0); g.globalCompositeOperation = "source-over"; g.drawImage(m, 0, 0); g.restore();
    return c;
  }
  /** 3.339.0 🪟 mosaic (Tim: "the stained glass will become a mosaic of that picture"): each pane's average colour of the picture laid over
   *  the box (cover-fit) - remembered per cut + picture */
  const mosaicCache = new Map();
  function mosaicColors(env, gen, pic) {
    const key = gen.key + "|" + (pic._mkey || (pic._mkey = Math.random().toString(36).slice(2))) + "|" + pic.width + "x" + pic.height;
    if (mosaicCache.has(key)) return mosaicCache.get(key);
    const [bx, by, bw, bh] = gen.o.box, k = Math.min(1, 512 / Math.max(bw, bh)), w = Math.max(1, Math.round(bw * k)), h = Math.max(1, Math.round(bh * k));
    const pb = boxOfCanvas(pic, pic.width, pic.height) || [0, 0, pic.width, pic.height];   // the picture where it is on its (page-size) layer
    const pc = env.newCanvas(w, h), pg = pc.getContext("2d"), s = Math.max(w / pb[2], h / pb[3]);
    pg.drawImage(pic, pb[0], pb[1], pb[2], pb[3], (w - pb[2] * s) / 2, (h - pb[3] * s) / 2, pb[2] * s, pb[3] * s);
    const px = pg.getImageData(0, 0, w, h).data, idc = env.newCanvas(w, h), ig = idc.getContext("2d");
    ig.setTransform(k, 0, 0, k, -bx * k, -by * k);
    gen.pieces.forEach((p, i) => { const n = i + 1; ig.fillStyle = `rgb(${n & 255},${(n >> 8) & 255},0)`; ig.fill(path2d(p.segs)); });
    const ids = ig.getImageData(0, 0, w, h).data, sum = gen.pieces.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < w * h; i++) { if (ids[i * 4 + 3] < 250) continue; const n = ids[i * 4] + (ids[i * 4 + 1] << 8) - 1; const a = sum[n]; if (!a || px[i * 4 + 3] < 20) continue; a[0] += px[i * 4]; a[1] += px[i * 4 + 1]; a[2] += px[i * 4 + 2]; a[3]++; }
    const out = sum.map((a) => (a[3] ? `rgb(${Math.round(a[0] / a[3])},${Math.round(a[1] / a[3])},${Math.round(a[2] / a[3])})` : "rgb(128,128,128)"));
    mosaicCache.set(key, out); if (mosaicCache.size > 4) mosaicCache.delete(mosaicCache.keys().next().value);
    return out;
  }
  /** 3.339.0 💥 shattered glass: the picture through the shards (each a little shifted and lighter / darker), white cracks with a dark
   *  edge, the hole (picture = clean, clear = see-through) - the shards taken out by click as holes too */
  function shatterContent(env, gen, o, content, W, H) {
    const c = env.newCanvas(W, H), g = c.getContext("2d"), d = o.depth / 100;
    g.drawImage(content, 0, 0);
    for (const pc of gen.pieces) {
      if (pc.hole || o.removed.includes(pc.id)) continue;
      // 💥 outside the inner rings a whole wedge moves as one (its broken arcs hide some edges)
      const r = rngOf(o.seed, 23, o.look === "shatter" && pc.r > 1 ? 1000 + pc.c : pc.id), P2 = path2d(pc.segs), dx = (r() - 0.5) * 3 * d, dy = (r() - 0.5) * 3 * d;
      if (Math.abs(dx) + Math.abs(dy) > 0.3) { g.save(); g.clip(P2); g.drawImage(content, dx, dy); g.restore(); }
      const a = r() * 0.14 * (0.4 + d); g.fillStyle = r() < 0.55 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(0,0,0,${(a * 0.7).toFixed(3)})`; g.fill(P2);
    }
    let cracks = gen.edges.filter((e) => !(e.p.length && e.p.every((id) => gen.pieces[id] && (gen.pieces[id].hole ? o.holeSize <= 0 : false))));
    // 💥 real glass (3.345.0): the outer rings are broken arcs, not whole circles (the cobweb keeps every ring); a crack round a shard taken out stays
    if (o.look === "shatter") cracks = cracks.filter((e) => e.ring == null || e.ring <= 1 || rngOf(o.seed, 25, e.id)() < 0.45 || e.p.some((id) => o.removed.includes(id)));
    g.lineJoin = "round"; g.lineCap = "round";
    g.save(); g.translate(0.7, 0.7); g.lineWidth = 1.6; g.strokeStyle = "rgba(0,0,0,0.35)"; strokeEdges(g, cracks); g.restore();
    g.lineWidth = 1.1; g.strokeStyle = "rgba(255,255,255,0.85)"; strokeEdges(g, cracks);
    g.globalCompositeOperation = "destination-in"; g.drawImage(content, 0, 0);
    g.fillStyle = "#000"; g.globalCompositeOperation = "destination-out"; gapless(g, holePath(holesOf(gen, o)));
    g.globalCompositeOperation = "source-over";
    return fillHoles(env, c, gen, o, content, W, H);
  }
  /** 3.339.0 🔫 bullet holes (Tim: "bullet holes common items for movie making"): each hole a jagged dark hole (or see-through), a scorched
   *  ring, short radial cracks and a broken ring of cracks round it - placed by clicking */
  function bulletPath(h) {
    const [x, y, r, sd] = h, kind = BKI[h[4] || 0], q = rngOf(sd, 31), n = kind === "metal" ? 28 : 14, pts = [];
    // 3.346.0: 🔩 a punched hole is nearly round, 🧱 a wall's is ragged; 🪟 glass keeps the 3.339.0 hole
    const lo = kind === "metal" ? 0.9 : kind === "wall" ? 0.62 : 0.75, sp = kind === "metal" ? 0.18 : kind === "wall" ? 0.6 : 0.45;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rr = r * (lo + q() * sp); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    const P = new (root.Path2D || Object)(); if (!P.moveTo) return null; P.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) P.lineTo(p[0], p[1]); P.closePath(); return P;
  }
  const TAU = Math.PI * 2, polar = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
  const fillPts = (g, pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); };
  /** 3.346.0 🔩 TORN METAL (Tim's picture of bullet holes in sheet metal): the bare metal pushed out round the hole - jagged petals of
   *  every length (a few long tears, most short), each lit or shaded by which way it faces the light (the top left), a raised funnel rim
   *  shaded across, a soft shadow under it all. Every hole its own: its seed turns it and sets its petals */
  function metalHole(g, h) {
    const [x, y, r, sd] = h, q = rngOf(sd, 33), rot = q() * TAU, n = 7 + Math.floor(q() * 7), rb = r * 1.32, petals = [];
    for (let i = 0; i < n; i++) petals.push({ a: rot + (i / n) * TAU + (q() - 0.5) * (2.4 / n), len: r * (0.35 + q() * q() * 2.4), wa: (0.4 + q() * 0.45) * (TAU / n) * 0.5, bend: (q() - 0.5) * 0.25 });
    const pts = [];
    petals.forEach((p, i) => {
      const nx = petals[(i + 1) % n], gap = ((nx.a - nx.wa) - (p.a + p.wa) + TAU * 2) % TAU;
      pts.push(polar(x, y, p.a - p.wa, rb), polar(x, y, p.a - p.wa * 0.45 + p.bend * 0.3, rb + p.len * 0.55), polar(x, y, p.a + p.bend * 0.5, rb + p.len), polar(x, y, p.a + p.wa * 0.4 + p.bend * 0.3, rb + p.len * 0.5), polar(x, y, p.a + p.wa, rb));
      for (let k = 1; k <= 2; k++) pts.push(polar(x, y, p.a + p.wa + (gap * k) / 3, rb * (1 + (q() - 0.3) * 0.18)));   // the torn edge between petals
    });
    g.save(); g.translate(r * 0.12 + 0.6, r * 0.12 + 0.6); fillPts(g, pts); g.fillStyle = "rgba(0,0,0,0.38)"; g.fill(); g.restore();   // its shadow
    fillPts(g, pts); const mg = g.createLinearGradient(x - rb * 2, y - rb * 2, x + rb * 2, y + rb * 2); mg.addColorStop(0, "rgba(238,239,243,0.94)"); mg.addColorStop(0.55, "rgba(176,179,186,0.94)"); mg.addColorStop(1, "rgba(112,115,123,0.94)"); g.fillStyle = mg; g.fill();
    for (const p of petals) {                                                  // each petal lit by the way it faces (light from the top left)
      const l = Math.cos(p.a - Math.PI * 1.25), tri = [polar(x, y, p.a - p.wa, rb), polar(x, y, p.a + p.bend * 0.5, rb + p.len), polar(x, y, p.a + p.wa, rb)];
      fillPts(g, tri); g.fillStyle = l > 0 ? `rgba(255,255,255,${(0.32 * l).toFixed(3)})` : `rgba(0,0,0,${(-0.3 * l).toFixed(3)})`; g.fill();
      g.beginPath(); g.moveTo(...polar(x, y, p.a, rb)); g.lineTo(...polar(x, y, p.a + p.bend * 0.5, rb + p.len * 0.92)); g.strokeStyle = l > 0 ? "rgba(90,92,98,0.35)" : "rgba(250,250,252,0.3)"; g.lineWidth = Math.max(0.6, r * 0.05); g.stroke();   // its crease
    }
    fillPts(g, pts); g.strokeStyle = "rgba(55,57,63,0.75)"; g.lineWidth = Math.max(0.7, r * 0.06); g.lineJoin = "round"; g.stroke();
    const rim = g.createLinearGradient(x - rb, y - rb, x + rb, y + rb); rim.addColorStop(0, "#fbfbfd"); rim.addColorStop(0.5, "#a9acb3"); rim.addColorStop(1, "#3d4047");   // the raised funnel round the hole
    g.beginPath(); g.arc(x, y, rb * 1.02, 0, TAU); g.fillStyle = rim; g.fill(); g.strokeStyle = "rgba(40,42,48,0.55)"; g.lineWidth = Math.max(0.6, r * 0.05); g.stroke();
    g.beginPath(); g.arc(x, y, r * 1.12, Math.PI * 0.9, Math.PI * 1.65); g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = Math.max(0.6, r * 0.08); g.stroke();
  }
  /** 3.346.0 🧱 a hit in a WALL: a ragged crater of bare plaster, a dark ring into the hole, chips and dust round it, a few short cracks */
  function wallHole(g, h) {
    const [x, y, r, sd] = h, q = rngOf(sd, 34), rot = q() * TAU, R = r * (1.7 + q() * 0.6);
    const du = g.createRadialGradient(x, y, r, x, y, R * 2.2); du.addColorStop(0, "rgba(214,206,192,0.55)"); du.addColorStop(1, "rgba(214,206,192,0)");
    g.fillStyle = du; g.beginPath(); g.arc(x, y, R * 2.2, 0, TAU); g.fill();
    const cr = []; for (let i = 0; i < 16; i++) cr.push(polar(x, y, rot + (i / 16) * TAU + (q() - 0.5) * 0.3, R * (0.7 + q() * 0.5)));
    fillPts(g, cr); const pg = g.createRadialGradient(x, y, r * 0.8, x, y, R * 1.1); pg.addColorStop(0, "rgba(120,110,98,0.85)"); pg.addColorStop(0.35, "rgba(205,197,183,0.9)"); pg.addColorStop(1, "rgba(232,226,214,0.85)"); g.fillStyle = pg; g.fill();
    g.strokeStyle = "rgba(70,64,56,0.5)"; g.lineWidth = Math.max(0.6, r * 0.06); g.stroke();
    const k = 4 + Math.floor(q() * 8);
    for (let i = 0; i < k; i++) {                                               // chips knocked off round it
      const a = q() * TAU, d = R * (1.05 + q() * 0.9), s = r * (0.15 + q() * 0.35), c = polar(x, y, a, d), ch = [];
      for (let j = 0; j < 5; j++) ch.push(polar(c[0], c[1], (j / 5) * TAU + q(), s * (0.6 + q() * 0.6)));
      fillPts(g, ch); g.fillStyle = "rgba(228,221,208,0.85)"; g.fill(); g.strokeStyle = "rgba(80,72,62,0.45)"; g.lineWidth = 0.6; g.stroke();
    }
    g.beginPath(); const nc = 2 + Math.floor(q() * 4);
    for (let i = 0; i < nc; i++) { const a = q() * TAU; let p = polar(x, y, a, R * 0.9); g.moveTo(p[0], p[1]); for (let s = 1; s <= 3; s++) { p = polar(x, y, a + (q() - 0.5) * 0.4, R * (0.9 + s * (0.3 + q() * 0.35))); g.lineTo(p[0], p[1]); } }
    g.strokeStyle = "rgba(40,36,30,0.6)"; g.lineWidth = Math.max(0.7, r * 0.07); g.lineCap = "round"; g.stroke();
  }
  /** 3.339.0 🪟 the glass hole's scorch, radial cracks and broken rings */
  function glassHole(g, h) {
    const [x, y, r, sd] = h, q = rngOf(sd, 32);
    const sc = g.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4); sc.addColorStop(0, "rgba(20,16,12,0.55)"); sc.addColorStop(1, "rgba(20,16,12,0)");
    g.fillStyle = sc; g.beginPath(); g.arc(x, y, r * 2.4, 0, Math.PI * 2); g.fill();
    const n = 7 + Math.floor(q() * 7), rays = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (q() - 0.5) * 0.5, len = r * (2.2 + q() * 4); let px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; const pts = [[px, py]];
      for (let k = 1; k <= 4; k++) { const t = len * k / 4, aa = a + (q() - 0.5) * 0.35; pts.push([x + Math.cos(aa) * (r + t), y + Math.sin(aa) * (r + t)]); }
      rays.push(pts);
    }
    const rings = [r * (1.7 + q() * 0.4), r * (2.8 + q() * 0.8)];
    const draw = (w, col, off) => {
      g.lineWidth = w; g.strokeStyle = col; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath();
      for (const pts of rays) { g.moveTo(pts[0][0] + off, pts[0][1] + off); for (const p of pts.slice(1)) g.lineTo(p[0] + off, p[1] + off); }
      for (const rr of rings) { const a0 = q() * Math.PI * 2, span = Math.PI * (0.6 + q() * 1.0); g.moveTo(x + Math.cos(a0) * rr + off, y + Math.sin(a0) * rr + off); for (let t = 1; t <= 12; t++) { const a = a0 + span * t / 12, j = rr * (1 + (q() - 0.5) * 0.08); g.lineTo(x + Math.cos(a) * j + off, y + Math.sin(a) * j + off); } }
      g.stroke();
    };
    draw(Math.max(1, r * 0.14), "rgba(0,0,0,0.4)", 0.8); draw(Math.max(0.8, r * 0.09), "rgba(255,255,255,0.85)", 0);
  }
  const HOLEART = { glass: glassHole, metal: metalHole, wall: wallHole };
  function bulletsContent(env, o, content, W, H) {
    const c = env.newCanvas(W, H), g = c.getContext("2d"); g.drawImage(content, 0, 0);
    g.globalCompositeOperation = "source-atop";
    for (const h of o.holes) { g.save(); HOLEART[BKI[h[4] || 0]](g, h); g.restore(); }   // 3.346.0: by what the bullet went through
    g.globalCompositeOperation = "source-over";
    for (const h of o.holes) {
      const P = bulletPath(h); if (!P) continue; const [x, y, r] = h, kind = BKI[h[4] || 0];
      if (o.hole === "clear") { g.fillStyle = "#000"; g.globalCompositeOperation = "destination-out"; g.fill(P); g.globalCompositeOperation = "source-over"; }
      else { g.save(); g.clip(P); const hg = g.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r * 1.2); hg.addColorStop(0, "#050505"); hg.addColorStop(0.75, "#141210"); hg.addColorStop(1, "#3a332b"); g.fillStyle = hg; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); g.restore(); }
      g.lineWidth = Math.max(0.8, r * 0.12); g.strokeStyle = kind === "metal" ? "rgba(28,29,33,0.85)" : kind === "wall" ? "rgba(70,62,52,0.7)" : "rgba(230,230,230,0.6)"; g.stroke(P);
    }
    g.globalCompositeOperation = "destination-in"; g.drawImage(content, 0, 0); g.globalCompositeOperation = "source-over";
    return c;
  }
  /** 3.347.0 (Tim: "the landscape should show through the window and completely where the pieces are missing. if user selects new layer
   *  use the visible layers below as the background and the one set in properties as the mosaic, for puzzles use the layer below only"):
   *  on an FX layer (src) the picture is its SOURCE layer's pixels now (inside the FX layer's own shape), and what a hole / the glass
   *  shows behind it is whatever is visible below the FX layer (its source is hidden) - so 🖼 "the picture" means see-through there */
  function fromSource(env, o, content, W, H) {
    if (!o.src) return content;
    if (o.hole === "picture") o.hole = "clear";
    const s = api.layerCanvas ? api.layerCanvas(o.src, o.srcName) : null; if (!s || s === content) return content;
    const k = env.newCanvas(W, H), kg = k.getContext("2d"); kg.drawImage(s, 0, 0); kg.globalCompositeOperation = "destination-in"; kg.drawImage(content, 0, 0); kg.globalCompositeOperation = "source-over";
    return k;
  }
  /** 3.347.0 🪟 REFLECTION (Tim: "add reflection to the stained glass properties"): light glancing off the glass - two soft bright bands
   *  across the window from the Light° side, each pane catching it a little differently (its own sheen, brighter towards its lit edge),
   *  at Reflection % - over the panes still in only (not the holes), inside the layer's shape; light is ADDED (screen), so a dark picture
   *  gets a glint and a bright one stays bright. Returns out (drawn on it) */
  function glare(env, gen, o, content, out, W, H) {
    const k = (o.reflect || 0) / 100; if (k <= 0) return out;
    const [bx, by, bw, bh] = gen.o.box, a = ((o.light || 135) * Math.PI) / 180, dx = Math.cos(a), dy = -Math.sin(a), cx = bx + bw / 2, cy = by + bh / 2, R = Math.hypot(bw, bh) / 2;
    const m = env.newCanvas(W, H), mg = m.getContext("2d");
    const gr = mg.createLinearGradient(cx + dx * R, cy + dy * R, cx - dx * R, cy - dy * R);   // from the light's side across
    gr.addColorStop(0, "rgba(255,255,255,0.7)"); gr.addColorStop(0.14, "rgba(255,255,255,0.04)"); gr.addColorStop(0.26, "rgba(255,255,255,0.8)"); gr.addColorStop(0.32, "rgba(255,255,255,0.04)");
    gr.addColorStop(0.47, "rgba(255,255,255,0.4)"); gr.addColorStop(0.53, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    mg.fillStyle = gr; mg.fillRect(bx, by, bw, bh);
    for (const pc of gen.pieces) {                                           // each pane its own sheen, brighter on its lit side
      if (o.removed.includes(pc.id) || pc.hole) continue;
      const r = rngOf(o.seed, 51, pc.id), b = pc.bb, pr = Math.max(4, Math.hypot(b[2] - b[0], b[3] - b[1]) / 2), sg = mg.createLinearGradient(pc.cx + dx * pr, pc.cy + dy * pr, pc.cx - dx * pr, pc.cy - dy * pr);
      sg.addColorStop(0, `rgba(255,255,255,${(0.2 + r() * 0.45).toFixed(3)})`); sg.addColorStop(0.38, "rgba(255,255,255,0)"); mg.fillStyle = sg; mg.fill(path2d(pc.segs));
    }
    mg.globalCompositeOperation = "destination-in"; mg.drawImage(content, 0, 0);
    const rm = removedOf(gen, o); if (rm.length) { mg.globalCompositeOperation = "destination-out"; mg.fillStyle = "#000"; mg.fill(holePath(rm)); }
    const og = out.getContext("2d"); og.save(); og.setTransform(1, 0, 0, 1, 0, 0); og.globalAlpha = Math.min(1, k * 1.25); og.globalCompositeOperation = "screen"; og.drawImage(m, 0, 0); og.restore();
    return out;
  }
  /** the layer with its removed pieces cut out - a CLEAN HOLE (drawn before the shadows, so the drop shadow falls into it) */
  /** 3.347.0: the cut (below), then the 🪟 glass's Reflection over whatever way it came out (on the picture, see-through, Glass %) */
  function cutContent(env, L, content, pz, W, H) {
    const out = cutPlain(env, L, content, pz, W, H), o = norm(pz);
    if (!o.on || o.look !== "glass" || !(o.reflect > 0) || out === content) return out;
    const shape = fromSource(env, o, content, W, H), gen = genFor(pz, shape, W, H);
    return gen ? glare(env, gen, o, shape, out, W, H) : out;
  }
  function cutPlain(env, L, content, pz, W, H) {
    const o = norm(pz); if (!o.on) return content;
    content = fromSource(env, o, content, W, H);                              // 3.347.0: an FX layer cuts its source layer, live
    if (o.look === "bullets") return o.holes.length ? bulletsContent(env, o, content, W, H) : content;   // 3.339.0: 🔫 (no pieces)
    const gen = genFor(pz, content, W, H), glass = o.look === "glass"; if (!gen) return content;
    if (SHAT(o.look)) return shatterContent(env, gen, o, content, W, H);   // 3.339.0: 💥 (3.345.0: + 🕸)
    if (o.look === "stone") return fillHoles(env, stoneContent(env, gen, o, content, W, H), gen, o, content, W, H);   // 3.332.0: 🧱 (3.339.0: the holes show the picture)
    const frame = o.corner > 0 && o.look === "pieces" && o.style !== "broken";   // 3.346.0: 🧸 round corners - the layer outside them goes
    if (frame) {                                                             // the layer kept inside the pieces' outline only
      const f = env.newCanvas(W, H), fg = f.getContext("2d"); fg.fillStyle = "#000"; gapless(fg, holePath(gen.pieces));
      fg.globalCompositeOperation = "source-in"; fg.drawImage(content, 0, 0); content = f;
    }
    if (!o.removed.length && !glass) return content;
    const c = env.newCanvas(W, H), g = c.getContext("2d");
    // 3.333.0 (Tim: "for the stained glass we could also add a real picture behind and tint it like they do in churches"): the panes
    // show a PICTURE layer where it is (else the layer itself) - each tinted its jewel colour by MULTIPLY (light through coloured glass:
    // white turns the colour, the picture's detail stays), then cut to the layer's own shape
    const pic = glass && o.picLayer && api.layerCanvas ? api.layerCanvas(o.picLayer, o.picName) : null;
    const mos = glass && o.mosaicLayer && api.layerCanvas ? api.layerCanvas(o.mosaicLayer, o.mosaicName) : null;   // 3.339.0: 🪟 a mosaic of a picture
    if (mos) { const cols = mosaicColors(env, gen, mos); gen.pieces.forEach((pc, i) => { g.fillStyle = cols[i]; g.fill(path2d(pc.segs)); }); }
    else g.drawImage(pic || content, 0, 0);
    if (glass && o.tintOn && o.tint > 0 && !mos) {                          // 3.347.0: only when 🎨 Tint is ticked - else the picture's own colours
      g.globalCompositeOperation = "multiply"; g.globalAlpha = o.tint / 100;
      for (const pc of gen.pieces) { if (o.tintMode === "color") g.fillStyle = o.tintColor; else g.fillStyle = glassColor(o.seed, pc.id); g.fill(path2d(pc.segs)); }
      g.globalAlpha = 1;
    }
    if (glass) { g.globalCompositeOperation = "destination-in"; g.drawImage(content, 0, 0); }
    g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
    if (o.removed.length) gapless(g, holePath(removedOf(gen, o)));
    g.globalCompositeOperation = "source-over";
    if (!glass) return c;
    // 3.342.0 (Tim: "the stained glass seems to be using the layer behind it and cutting it out as well to the transparent background, even
    // when using a mosaic picture it doesn't show the layer under"): with Behind = 🖼 the picture (the default) the glass SITS ON the
    // picture - the picture (its Picture layer, else the layer itself) at full strength, cut to the layer's shape, and the panes at Glass %
    // over it; a pane taken out = the picture there. The layer stays solid, so nothing turns transparent (white when saved).
    if (o.hole === "picture") {
      const t = env.newCanvas(W, H), tg = t.getContext("2d");
      tg.drawImage(pic || content, 0, 0);
      if (pic) { tg.globalCompositeOperation = "destination-in"; tg.drawImage(content, 0, 0); tg.globalCompositeOperation = "source-over"; }
      tg.globalAlpha = o.glass / 100; tg.drawImage(c, 0, 0); tg.globalAlpha = 1;
      return t;
    }
    if (o.glass >= 100) return c;                                           // ◌ the layers under it: see-through panes, clean holes
    const t = env.newCanvas(W, H), tg = t.getContext("2d"); tg.globalAlpha = o.glass / 100; tg.drawImage(c, 0, 0);
    return t;
  }
  const reliefCache = new Map(), distCache = new Map();
  /** the pieces' light and shade (DEPTH, FILLET, LIGHT°) + the seams, over the box - remembered by its numbers */
  function reliefOf(env, gen, o, W, H) {
    const [bx, by, bw, bh] = gen.o.box, x0 = clamp(Math.floor(bx) - 2, 0, W), y0 = clamp(Math.floor(by) - 2, 0, H), x1 = clamp(Math.ceil(bx + bw) + 2, 0, W), y1 = clamp(Math.ceil(by + bh) + 2, 0, H);
    const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return null;
    const glass = o.look === "glass", stone = o.look === "stone", key = [gen.key, o.look, o.depth, o.fillet, o.light, glass ? o.lead + o.leadColor : stone ? o.mortar : o.seam + o.seamColor, W, H].join("|");
    if (reliefCache.has(key)) return reliefCache.get(key);
    // 3.331.0: the distance field is kept per cut (capped at the biggest fillet), so Depth / Fillet / Light° only redo the shading
    const dkey = [gen.key, x0, y0, w, h].join("|");
    let dist = distCache.get(dkey);
    if (!dist) {
      const m = env.newCanvas(w, h), mg = m.getContext("2d");
      mg.translate(-x0, -y0); mg.lineWidth = 1.2; mg.strokeStyle = "#000"; strokeEdges(mg, gen.edges);
      const md = mg.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) on[i] = md[i * 4 + 3] > 40 ? 1 : 0;
      dist = distField(on, w, h, 43); distCache.set(dkey, dist); if (distCache.size > 3) distCache.delete(distCache.keys().next().value);
    }
    const rgba = reliefRGBA(dist, w, h, stone ? Object.assign({}, o, { inset: o.mortar / 2, groove: 0.28 }) : o);   // 3.332.0: 🧱 the stone faces above the sunk mortar
    const c = env.newCanvas(w, h), cg = c.getContext("2d"), id = cg.createImageData(w, h); id.data.set(rgba); cg.putImageData(id, 0, 0);
    let lead = null;
    if (glass) {                                                             // 3.331.0: 🪟 the raised lead cames over the panes (3.339.0: kept apart - it stays round a pane taken out)
      const l = env.newCanvas(w, h), lg = l.getContext("2d"), li = lg.createImageData(w, h); li.data.set(leadRGBA(dist, w, h, o)); lg.putImageData(li, 0, 0); lead = l;
    } else if (o.seam > 0 && !stone) { cg.translate(-x0, -y0); cg.globalAlpha = 0.75; cg.lineWidth = o.seam; cg.strokeStyle = o.seamColor; strokeEdges(cg, gen.edges.filter((e) => !e.border)); }
    const out = { c, x0, y0, lead };
    reliefCache.set(key, out); if (reliefCache.size > 6) reliefCache.delete(reliefCache.keys().next().value);
    return out;
  }
  /** over the layer (content = its pixels with the holes cut): each piece shaded as a real piece, the seams between them */
  function drawRelief(env, L, content, pz, W, H, g, src) {
    const o = norm(pz); if (!o.on || (!(o.depth > 0) && !(o.seam > 0) && o.look === "pieces")) return;
    if (SHAT(o.look) || o.look === "bullets") return;                 // 3.339.0: 💥 / 🔫 draw their own cracks
    const gen = genFor(pz, null, W, H); if (!gen) return;
    const r = reliefOf(env, gen, o, W, H); if (!r) return;
    // 3.331.0: over the puzzle's box only (not a whole-page canvas each redraw)
    const t = env.newCanvas(r.c.width, r.c.height), tg = t.getContext("2d"); tg.drawImage(r.c, 0, 0);
    // 🪟 the lead keeps to the layer's own shape (src = before the cut: a pane taken out leaves its lead frame), the pieces' shading to the cut
    tg.globalCompositeOperation = "destination-in"; tg.drawImage(o.look === "glass" && src ? src : content, -r.x0, -r.y0);
    // 3.339.0: no light and shade over a hole that shows the picture (a clean hole); the lead stays round it
    if (o.look !== "pieces" && o.removed.length) { tg.globalCompositeOperation = "destination-out"; tg.translate(-r.x0, -r.y0); tg.fillStyle = "#000"; gapless(tg, holePath(removedOf(gen, o))); tg.setTransform(1, 0, 0, 1, 0, 0); }
    tg.globalCompositeOperation = "source-over";
    if (r.lead) { const l = env.newCanvas(r.c.width, r.c.height), lg = l.getContext("2d"); lg.drawImage(r.lead, 0, 0); lg.globalCompositeOperation = "destination-in"; lg.drawImage(src || content, -r.x0, -r.y0);
      // 3.345.0: no lead INSIDE a hole (between two panes both taken out) - the frame round the hole stays (its outer half)
      if (o.removed.length > 1) { lg.globalCompositeOperation = "destination-out"; lg.translate(-r.x0, -r.y0); lg.fillStyle = "#000"; lg.fill(holePath(removedOf(gen, o))); lg.setTransform(1, 0, 0, 1, 0, 0); }
      tg.drawImage(l, 0, 0); }
    g.drawImage(t, r.x0, r.y0);
  }
  /** 3.330.0: ONE piece's light and shade on a canvas of its own box (x0, y0, w x h) - from its own outline, so a huge picture (a
   *  photo mosaic up to 12000 px) never needs one distance field for the whole of it. newCanvas(w, h); o = {depth, fillet, light} */
  function pieceRelief(newCanvas, segs, x0, y0, w, h, o) {
    const m = newCanvas(w, h), mg = m.getContext("2d");
    mg.translate(-x0, -y0); mg.lineWidth = 1.2; mg.strokeStyle = "#000"; mg.stroke(path2d(segs));
    const md = mg.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) on[i] = md[i * 4 + 3] > 40 ? 1 : 0;
    const oo = norm(o), rgba = reliefRGBA(distField(on, w, h, oo.fillet + 3), w, h, oo);
    const c = newCanvas(w, h), cg = c.getContext("2d"), id = cg.createImageData(w, h); id.data.set(rgba); cg.putImageData(id, 0, 0);
    return c;
  }
  Object.assign(api, { cutContent, drawRelief, genFor, boxOfCanvas, holesOf, path2d, pieceRelief });
  api.fromSource = fromSource;                                               // 3.347.0

  /* ================================ the page: the 🧩 Puzzle tool ================================ */
  function install(E) {
    if (!E || !E.tools || E.puzzle) return;
    const S = E.S, D = () => root.PCDoc, doc = root.document, say = (t) => (E.say ? E.say(t) : null);
    const env = { newCanvas: (w, h) => { const c = doc.createElement("canvas"); c.width = w; c.height = h; return c; } };
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("pc.pz." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("pc.pz." + k, JSON.stringify(v)); } catch (e) { /* fine */ } } };
    let impactArmed = false;                                                 // 3.339.0: 💥 the next click sets the impact
    let pendingCount = 0, lastPreset = "";                                    // 3.346.0: 🎛 a preset's piece count waits for the layer it goes on (its width : height)
    const PR = () => root.PCPuzzlePresets || null;
    // 3.352.0 (Tim: "the puzzle tools are not making new layers ... all of the fx need to go on a separate layer (adjustment layer) that will
    // keep them editable and non destructive"): EVERY effect goes on its own FX layer over the layer clicked - no more "on the layer itself"
    // (E.puzzle.apply stays for scripts); a layer that still carries an effect from before is moved onto an FX layer when it is clicked
    const newLayer = true;
    /** 3.352.0: an FX layer's SOURCE stays visible under it when what is behind / in a hole is "the picture" (🪟 the glass over the landscape:
        it shows through the panes and completely where a pane is out) - otherwise it is hidden and the layers below it show (a 🧩 jigsaw's holes) */
    const keepSrc = (p) => { const o = norm(p); return !!o.src && o.look !== "pieces" && o.look !== "bullets" && o.hole === "picture"; };
    const srcOf = (N) => { const o = pzOf(N) ? norm(pzOf(N)) : null; if (!o || !o.src) return null; return S.layers.find((x) => x.id === o.src && x !== N) || (o.srcName ? S.layers.find((x) => x.name === o.srcName && x !== N) : null) || null; };
    function syncSrc(N) { const L = srcOf(N); if (L) L.visible = keepSrc(pzOf(N)); }
    const strip = (o) => { const x = Object.assign({}, o); delete x.removed; delete x.box; delete x.on; delete x.holes; delete x.impact; delete x.src; delete x.srcName; return x; };   // 3.339.0: + the bullet holes / impact (per layer)
    let opt = strip(norm(store.get("opt", {}))), nRandom = clamp(+store.get("nrandom", 3) || 3, 1, 999);
    const pzOf = (L) => { const p = L && L.styles && L.styles.puzzle; return p && p.on ? p : null; };
    const okLayer = (L) => !!(L && L.type !== "group" && L.type !== "adjust" && !L.control && !L.locked && L.canvas);
    /** 3.332.0: 🧱 a picture layer as the wall's texture - by its id, else its name (ids are new each session) - cropped to its pixels */
    const texMemo = new WeakMap();
    /** 3.333.0: a layer's own canvas (the page's size, where it lies) - the 🪟 glass's picture, the 🧱 stones' picture in place */
    api.layerCanvas = (id, name) => { const T = S.layers.find((x) => x.id === id && x.canvas) || (name ? S.layers.find((x) => x.name === name && x.canvas) : null); return T ? T.canvas : null; };
    api.texSource = (id, name) => {
      const T = S.layers.find((x) => x.id === id && x.canvas) || (name ? S.layers.find((x) => x.name === name && x.canvas) : null); if (!T) return null;
      const m = texMemo.get(T); if (m && m.src === T.canvas && m.ver === T.ver) return m.c;
      const b = boxOfCanvas(T.canvas, T.canvas.width, T.canvas.height); if (!b) return null;
      const c = env.newCanvas(b[2], b[3]); c.getContext("2d").drawImage(T.canvas, -b[0], -b[1]); c._pic = true;
      texMemo.set(T, { src: T.canvas, ver: T.ver, c }); return c;
    };
    const genOf = (L) => { const p = pzOf(L); return p && L.canvas ? genFor(p, L.canvas, L.canvas.width, L.canvas.height) : null; };
    const ev = (n, v) => { try { if (root.H3TestEvent) root.H3TestEvent(n, String(v)); } catch (e) { /* fine */ } };
    /** 3.346.0 🎛 a preset's piece count fitted to the box it goes on (then forgotten) -> {rows, cols} | {} */
    function counted(box) {
      if (!pendingCount || !PR()) return {};
      const rc = PR().fitCount(pendingCount, box[2], box[3]); pendingCount = 0; Object.assign(opt, rc); store.set("opt", opt); return rc;
    }
    /** 3.346.0 🎛 a preset: the bar takes its settings; on a layer that is already a puzzle / glass / FX it is redone at once (a jigsaw's
        piece count fitted to that layer), else the next click on a layer uses it. Bullet holes already made stay (only the next ones change) */
    function preset(id) {
      const P = PR(); if (!P) return false;
      const pr = P.find(id, P.userList(store)); if (!pr) { say("🎛 no preset \"" + id + "\""); return false; }
      const L = E.layer(), cur = pzOf(L), g = cur ? genOf(L) : null, box = g ? g.o.box : null, patch = P.patchOf(pr, box);
      lastPreset = id; impactArmed = false; pendingCount = !cur && pr.count ? pr.count : 0;
      opt = strip(norm(Object.assign({}, opt, patch))); store.set("opt", opt); ev("ie_puzzle_preset", id);
      if (!cur) { say(`🎛 ${pr.name} - now click a layer${pr.count ? " (the pieces are fitted to its shape)" : ""}`); E.renderOptions(); E.drawOverlay(); return true; }
      const was = norm(cur), p2 = Object.assign({}, patch);
      if (!(was.look === "bullets" && opt.look === "bullets")) p2.removed = [];
      if (was.look !== opt.look && (FXLOOKS.includes(was.look) || FXLOOKS.includes(opt.look)) && !("hole" in p2)) p2.hole = "";
      busy("Setting up " + pr.name.replace(/^\S+ /, ""), () => { const T = was.src ? L : toFx(L); if (T) put(T, p2, false, "🎛 " + pr.name); });   // 3.353.0: an effect ON a layer moves to its FX layer first
      say(`🎛 ${pr.name} on "${L.name}"${was.look === "bullets" && opt.look === "bullets" ? " - the next holes use it" : ""}`);
      return true;
    }
    /** 💾 the bar's settings as your own preset (name asked when not given) */
    function savePreset(name) {
      const P = PR(); if (!P) return null;
      // 3.410.0: no name given = asked in the app's own dialog (H3Ask), saved when it comes back
      if (name == null) return root.H3Ask.text("💾 Puzzle preset", "Name this puzzle preset", ({ shatter: "My glass break", cobweb: "My web", bullets: "My bullet holes", glass: "My window", stone: "My wall" }[opt.look]) || "My puzzle").then((v) => (v ? savePreset(v) : null));
      const nm = name;
      if (!nm || !String(nm).trim()) return null;
      const list = P.saveUser(store, nm, opt); lastPreset = "u:" + String(nm).trim().slice(0, 40); ev("ie_puzzle_preset_save", list.length);
      say(`💾 preset "${String(nm).trim()}" saved (★ Yours in Preset ▾)`); E.renderOptions(); return list;
    }
    function deletePreset(id) {
      const P = PR(); if (!P || !P.deleteUser(store, id)) return false;
      if (lastPreset === id) lastPreset = ""; say(`🗑 preset "${String(id).replace(/^u:/, "")}" deleted`); E.renderOptions(); return true;
    }
    const LOOKWORD = { pieces: "🧩 puzzle", glass: "🪟 stained glass", stone: "🧱 stone wall", shatter: "💥 shattered glass", cobweb: "🕸 cobweb", bullets: "🔫 bullet holes" };
    /** 3.347.0 ➕ an FX LAYER: a new layer right over L with the effect (the bar's settings) on L's pixels - L is hidden under it and stays as
        it is (paint on it, and the effect follows); what is visible below shows through the glass and the holes. The effect stays live: pick
        the FX layer with the 🧩 tool and change anything on the bar. One undo step */
    function asNewLayer(L0, patch) {
      const L = L0 || E.layer(); if (!okLayer(L)) { say("🧩 pick a layer with something on it (a picture, a shape, a text)"); return false; }
      const box = boxOfCanvas(L.canvas, L.canvas.width, L.canvas.height); if (!box) { say("🧩 \"" + L.name + "\" is empty - nothing to work on"); return false; }
      const W = L.canvas.width, H = L.canvas.height, look = (patch && patch.look) || opt.look, word = LOOKWORD[look] || "🧩 puzzle";
      const N = E.makeLayer(L.name + " - " + word.replace(/^\S+ /, ""), W, H, "pixel"); N.canvas.getContext("2d").drawImage(L.canvas, 0, 0);
      if (L.parent != null) N.parent = L.parent;
      const p = norm(Object.assign({}, opt, counted(box), patch || {}, { on: true, removed: [], holes: [], box, src: L.id, srcName: L.name }));
      const keep = keepSrc(p), rest = Object.assign({}, L.styles); delete rest.puzzle;
      N.styles = keep ? { puzzle: p } : Object.assign(JSON.parse(JSON.stringify(rest)), { puzzle: p });   // 3.352.0: hidden under it -> its drop shadow / styles drawn by the FX layer (a copy)
      const idx = S.layers.indexOf(L), ok = E.structOp(word + " on a new layer", () => { L.visible = keep; S.layers.splice(idx + 1, 0, N); S.active = idx + 1; });
      if (!ok) return false;
      ev("ie_puzzle_newlayer", generate(p).pieces.length);
      say(keep ? `➕ ${word} on its own FX layer "${N.name}" over "${L.name}" - "${L.name}" shows ${look === "glass" ? "through the glass" : "behind it"} and completely where a ${look === "glass" ? "pane" : "piece"} is taken out; nothing of it is changed - change anything on the bar`
        : `➕ ${word} on its own FX layer "${N.name}" over "${L.name}" (hidden under it - the effect uses its pixels, live; nothing of it is changed); the layers below show where pieces are taken out - change anything on the bar`);
      return N;
    }
    /** 3.352.0: a layer with an effect ON IT (made before FX layers) -> the same effect on an FX layer over it, the layer left as it is (one undo step) */
    function toFx(L) {
      const p0 = pzOf(L); if (!p0 || norm(p0).src || !L.canvas) return false;
      const W = L.canvas.width, H = L.canvas.height, o = norm(p0), word = LOOKWORD[o.look] || "🧩 puzzle";
      const N = E.makeLayer(L.name + " - " + word.replace(/^\S+ /, ""), W, H, "pixel"); N.canvas.getContext("2d").drawImage(L.canvas, 0, 0);
      if (L.parent != null) N.parent = L.parent;
      const p = norm(Object.assign({}, p0, { src: L.id, srcName: L.name })), keep = keepSrc(p), rest = Object.assign({}, L.styles); delete rest.puzzle;
      N.styles = keep ? { puzzle: p } : Object.assign({}, rest, { puzzle: p });     // its drop shadow goes with the effect when the layer is hidden under it
      const idx = S.layers.indexOf(L), ok = E.structOp(word + " moved to an FX layer", () => { L.styles = keep ? rest : {}; L.visible = keep; S.layers.splice(idx + 1, 0, N); S.active = idx + 1; });
      if (!ok) return false;
      ev("ie_puzzle_tofx", 1);
      say(`➕ the ${word.replace(/^\S+ /, "")} on "${L.name}" is on its own FX layer now ("${N.name}") - "${L.name}" is back as it was${keep ? " and shows through it" : " (hidden under it)"}; click a piece again to take it out, change anything on the bar`);
      return N;
    }
    /** a click / a Filter command: always on an FX layer over the layer (3.352.0) */
    const make = (L, patch) => !!asNewLayer(L, patch);
    /** the FX layer's picture: its source layer's pixels (3.347.0), else its own */
    function picOf(L) { const p = pzOf(L); if (!p || !L.canvas) return L && L.canvas; return fromSource(env, norm(p), L.canvas, L.canvas.width, L.canvas.height); }
    /** the layer becomes a puzzle over its own pixels (the bar's style / rows / cols …) - one undo step */
    function apply(L0, patch) {
      const L = L0 || E.layer(); if (!okLayer(L)) { say("🧩 pick a layer with something on it (a picture, a shape, a text)"); return false; }
      const box = boxOfCanvas(L.canvas, L.canvas.width, L.canvas.height); if (!box) { say("🧩 \"" + L.name + "\" is empty - nothing to cut into pieces"); return false; }
      const p = norm(Object.assign({}, opt, counted(box), patch || {}, { on: true, removed: [], box }));
      E.setLayer(L, "🧩 puzzle pieces", (x) => { x.styles = Object.assign({}, x.styles); x.styles.puzzle = p; });
      const n = generate(p).pieces.length; ev("ie_puzzle", n);
      if (p.look === "bullets") say(`🔫 "${L.name}" is ready - click it to put a bullet hole there (Size on the bar), click a hole to take it away`);
      else if (p.look === "cobweb") say(`🕸 "${L.name}" has a cobweb over it - Rings / Cracks on the bar, ◎ Impact point moves its centre`);
      else if (p.look === "shatter") say(`💥 "${L.name}" is shattered - ${n - 1} shards round a hole; click a shard to knock it out, ◎ Impact point to move the hit, Hole for its size`);
      else if (p.look === "stone") say(`🧱 "${L.name}" is a stone wall - ${n} stones; Texture / Mortar / Colour on the bar, Depth / Fillet round each stone (a drop shadow gives relief)`); else say(p.look === "glass" ? `🪟 "${L.name}" is stained glass - ${n} panes, raised lead lines; Lead / Glass / Tint on the bar, click a pane to take it out` : `🧩 "${L.name}" is a ${STYLES[p.style].replace(/^\S+ /, "").toLowerCase()} puzzle of ${n} pieces - click a piece to take it out (a clean hole; give the layer a drop shadow for depth), Depth / Fillet on the bar`);
      return true;
    }
    /** 3.331.0 (Tim: "we could put it in a shape or selection"): the layer's pixels inside the selection become a new layer above it,
        and that one gets the puzzle / stained glass (a shape layer is already only its shape) - one undo step for the pair */
    function inSelection(L, sc) {
      const W = L.canvas.width, H = L.canvas.height, N = E.makeLayer(L.name + ({ glass: " (stained glass)", stone: " (stone wall)" }[opt.look] || " (puzzle)"), W, H, "pixel"), g = N.canvas.getContext("2d");
      g.drawImage(L.canvas, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(sc, 0, 0); g.globalCompositeOperation = "source-over";
      const box = boxOfCanvas(N.canvas, W, H); if (!box) { say("🧩 nothing of \"" + L.name + "\" is inside the selection"); return false; }
      const p = norm(Object.assign({}, opt, counted(box), { on: true, removed: [], box })); N.styles = { puzzle: p };
      const idx = S.layers.indexOf(L), ok = E.structOp({ glass: "🪟 stained glass in the selection", stone: "🧱 stone wall in the selection" }[opt.look] || "🧩 puzzle in the selection", () => { S.layers.splice(idx + 1, 0, N); S.active = idx + 1; });
      if (ok) { ev("ie_puzzle_sel", generate(p).pieces.length); say(`${{ glass: "🪟 stained glass", stone: "🧱 a stone wall" }[opt.look] || "🧩 a puzzle"} inside the selection - a new layer "${N.name}" over "${L.name}" (${generate(p).pieces.length} ${{ glass: "panes", stone: "stones" }[opt.look] || "pieces"})`); }
      return ok;
    }
    /** 3.332.0: 📂 a picture file as the stone texture: it comes in as a HIDDEN layer at the bottom (kept with the document), named
        "Stone texture - <file>", and the wall uses it */
    function textureFromImage(img, name) {
      const L = E.layer(), w = Math.min(S.w, img.naturalWidth || img.width), h = Math.min(S.h, img.naturalHeight || img.height);
      const T = E.makeLayer("Stone texture - " + String(name || "picture").slice(0, 60), S.w, S.h, "pixel"); T.visible = false;
      T.canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      const ok = E.structOp("🧱 stone texture picture", () => { S.layers.unshift(T); if (L) S.active = S.layers.indexOf(L); });
      if (!ok) return false;
      Object.assign(opt, { texture: "layer", texLayer: T.id, texName: T.name, texMap: "shuffle" }); store.set("opt", opt);   // a file: each stone its own patch of it
      if (pzOf(L)) put(L, { texture: "layer", texLayer: T.id, texName: T.name, texMap: "shuffle" }, false, "🧱 stone texture");
      say(`🧱 "${name}" is the stone texture (a hidden layer "${T.name}" at the bottom - show it to edit it)`); return true;
    }
    function pickTexture() {
      const inp = doc.createElement("input"); inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif,image/bmp";
      inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const url = root.URL.createObjectURL(f), img = new root.Image();
        img.onload = () => { busy("Cutting the stones", () => textureFromImage(img, f.name)); root.URL.revokeObjectURL(url); }; img.onerror = () => say("🧱 that file is not a picture this browser reads"); img.src = url; };
      inp.click();
    }
    /** 3.339.0 🪟 the mosaic picture (Tim: "a button to input image or vector to stained glass properties"): a hidden layer at the bottom
        like the stone texture; every pane its average colour of it. An .svg is drawn at the page's size (vectors have no pixels of their own) */
    function mosaicFromImage(img, name) {
      const L = E.layer(), iw = img.naturalWidth || img.width || S.w, ih = img.naturalHeight || img.height || S.h, k = Math.min(S.w / iw, S.h / ih, /\.svg$/i.test(name || "") ? 99 : 1);
      const T = E.makeLayer("Mosaic picture - " + String(name || "picture").slice(0, 60), S.w, S.h, "pixel"); T.visible = false;
      T.canvas.getContext("2d").drawImage(img, 0, 0, Math.max(1, Math.round(iw * k)), Math.max(1, Math.round(ih * k)));
      const ok = E.structOp("🪟 mosaic picture", () => { S.layers.unshift(T); if (L) S.active = S.layers.indexOf(L); });
      if (!ok) return false;
      Object.assign(opt, { mosaicLayer: T.id, mosaicName: T.name }); store.set("opt", opt);
      if (pzOf(L)) put(L, { mosaicLayer: T.id, mosaicName: T.name }, false, "🪟 mosaic picture");
      say(`🪟 the glass is a mosaic of "${name}" - each pane its colour (a hidden layer "${T.name}" at the bottom - show it to edit it); Glass % = how much of the layer under it shows through`); return true;
    }
    function pickMosaic() {
      const inp = doc.createElement("input"); inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,.svg";
      inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const url = root.URL.createObjectURL(f), img = new root.Image();
        img.onload = () => { busy("Leading the glass", () => mosaicFromImage(img, f.name)); root.URL.revokeObjectURL(url); }; img.onerror = () => say("🪟 that file is not a picture or a vector this browser reads"); img.src = url; };
      inp.click();
    }
    /** 3.339.0 🔫 a bullet hole where it is clicked (a click on a hole takes it away); 💥 the impact point */
    function bulletAt(L, x, y) {
      const p = norm(pzOf(L)), i = p.holes.findIndex((h) => Math.hypot(h[0] - x, h[1] - y) <= h[2] * 0.6 + 2);
      if (i >= 0) { put(L, { holes: p.holes.filter((_, k) => k !== i) }, false, "🔫 take a hole away"); say(`🔫 hole taken away (${p.holes.length - 1} left)`); return -1; }
      // 3.346.0 (Tim: "for bulletholes every hole clicked to be random"): its size within Vary % of Size, its own seed (its turn, its petals /
      // cracks / chips), and what it went through (🔩 / 🪟 / 🧱 - the bar's Kind)
      const vary = (Math.random() * 2 - 1) * (opt.bulletVary / 100), r = Math.max(1.5, Math.round((opt.bullet / 2) * (1 + vary) * 10) / 10);
      const h = [Math.round(x * 10) / 10, Math.round(y * 10) / 10, r, 1 + Math.floor(Math.random() * 99998), Math.max(0, BKI.indexOf(opt.bulletKind))];
      put(L, { holes: p.holes.concat([h]) }, false, "🔫 a bullet hole"); ev("ie_puzzle_bullet", p.holes.length + 1);
      say(`🔫 ${p.holes.length + 1} bullet hole(s) - click one to take it away`); return 1;
    }
    function impactAt(L, x, y) {
      const p = norm(pzOf(L)), [bx, by, bw, bh] = p.box; impactArmed = false;
      put(L, { impact: [clamp((x - bx) / bw, 0, 1), clamp((y - by) / bh, 0, 1)], removed: [] }, false, "💥 the impact point");
      say("💥 the glass is hit there - the cracks run out from it");
    }
    /** change the layer's puzzle (live = while a slider moves; one undo step when it is let go) */
    function put(L, patch, live, label) {
      const f = (x) => { x.styles = Object.assign({}, x.styles); x.styles.puzzle = norm(Object.assign({}, pzOf(x), patch, { on: true })); syncSrc(x); };   // 3.352.0: its source shown / hidden by Behind
      if (live) E.liveSet(L, f); else E.setLayer(L, label || "🧩 puzzle", f);
    }
    /** a new cut (style / rows / cols / knob / seed): the pieces change, so all are put back */
    const recut = (L, patch, label) => put(L, Object.assign({}, patch, { removed: [] }), false, label);
    function toggle(L, id) {
      const p = norm(pzOf(L)), out = p.removed.includes(id), removed = out ? p.removed.filter((v) => v !== id) : p.removed.concat([id]);
      put(L, { removed }, false, out ? "🧩 put a piece back" : "🧩 take a piece out"); ev("ie_puzzle_piece", (out ? "+" : "-") + id);
      say(out ? `🧩 piece ${id + 1} back in` : `🧩 piece ${id + 1} out - a clean hole (${removed.length} out); click it again to put it back`);
    }
    function removeRandom(L0, n) {
      const L = L0 || E.layer(), g = genOf(L); if (!g) return 0;
      const p = norm(pzOf(L)), left = g.pieces.map((pc) => pc.id).filter((id) => !p.removed.includes(id)), take = [];
      for (let k = 0; k < Math.min(n, left.length); k++) take.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
      if (!take.length) { say("🧩 every piece is out already"); return 0; }
      put(L, { removed: p.removed.concat(take) }, false, "🧩 take " + take.length + " pieces out"); ev("ie_puzzle_random", take.length);
      say(`🧩 ${take.length} pieces out at random - ↺ Put all back, or click a hole to put that one back`); return take.length;
    }
    /** 3.334.0: ⟲ REFIT - the puzzle measured again from the layer's own pixels (after the layer was moved, scaled or painted on): the
        same cut laid over where it is now, the pieces taken out stay out */
    function refit(L0) {
      const L = L0 || E.layer(); if (!pzOf(L)) { say("🧩 the layer is not a puzzle"); return false; }
      const box = boxOfCanvas(L.canvas, L.canvas.width, L.canvas.height); if (!box) { say("🧩 \"" + L.name + "\" is empty"); return false; }
      if (JSON.stringify(box) === JSON.stringify(norm(pzOf(L)).box)) { say("🧩 the pieces already fit \"" + L.name + "\""); return false; }
      put(L, { box }, false, "🧩 refit the pieces"); ev("ie_puzzle_refit", box.join(","));
      say(`🧩 the pieces fit "${L.name}" again (${box[2]} x ${box[3]} px at ${box[0]}, ${box[1]}) - Ctrl+Z takes it back`); return true;
    }
    function putBack(L0) { const L = L0 || E.layer(); if (!pzOf(L) || !norm(pzOf(L)).removed.length) return false; put(L, { removed: [] }, false, "🧩 put all pieces back"); say("🧩 every piece back in"); return true; }
    function off(L0) { const L = L0 || E.layer(); if (!pzOf(L)) return false; E.setLayer(L, "🧩 remove the puzzle", (x) => { x.styles = Object.assign({}, x.styles); x.styles.puzzle = Object.assign({}, x.styles.puzzle, { on: false }); }); say("🧩 the puzzle is off \"" + L.name + "\" (Ctrl+Z brings it back)"); return true; }
    /** 3.352.0: the name things made from an FX layer go by - its source's ("Photo piece 3", "Photo cut lines"), else the layer's own */
    const nameOf = (L) => { const o = pzOf(L) ? norm(pzOf(L)) : null; return (o && o.src && o.srcName) || L.name; };
    /** ⧉ each piece (not taken out) its own layer - its pixels with its shading baked in, the layer's other effects (its drop shadow) kept */
    function toLayers(L0) {
      const L = L0 || E.layer(), g = genOf(L); if (!g) { say("🧩 the layer is not a puzzle"); return false; }
      if (L.locked) { say("🧩 the layer is locked"); return false; }
      const p = norm(pzOf(L)), keep = g.pieces.filter((pc) => !p.removed.includes(pc.id)), idx = S.layers.indexOf(L), W = L.canvas.width, H = L.canvas.height;
      const whole = env.newCanvas(W, H), wg = whole.getContext("2d"); const pic = picOf(L); wg.drawImage(pic, 0, 0); drawRelief(env, L, pic, Object.assign({}, p, { box: g.o.box }), W, H, wg);   // 3.347.0: an FX layer: its source's pixels
      const made = [];
      const ok = E.structOp("🧩 pieces to layers", () => {
        keep.forEach((pc, k) => {
          const N = E.makeLayer(nameOf(L) + " piece " + (pc.id + 1), W, H, "pixel"), ng = N.canvas.getContext("2d");
          ng.save(); ng.clip(path2d(pc.segs)); ng.drawImage(whole, 0, 0); ng.restore();
          for (const key of ["opacity", "fillOpacity", "blend", "visible", "label"]) if (L[key] != null) N[key] = L[key];
          if (L.styles) { N.styles = JSON.parse(JSON.stringify(L.styles)); delete N.styles.puzzle; }
          made.push(N);
        });
        S.layers.splice(idx, 1, ...made.slice().reverse());
        S.active = S.layers.indexOf(made[0]);
      });
      if (ok) { ev("ie_puzzle_layers", made.length); say(`🧩 "${nameOf(L)}" is now ${made.length} piece layers - move them about with the Move tool; Ctrl+Z puts the puzzle back${nameOf(L) !== L.name ? ` ("${nameOf(L)}" itself is kept, hidden)` : ""}`); }
      return ok;
    }
    /** ✂ the cut lines as a stroke-only shape layer over the layer (each edge once; the border too unless border === false) */
    function cutLayer(L0, border) {
      const L = L0 || E.layer(), g = genOf(L); if (!g) { say("🧩 the layer is not a puzzle"); return false; }
      const subs = edgesOf(g, border !== false).map((e) => subOf(e.segs, false)), idx = S.layers.indexOf(L);
      const N = E.makeLayer(nameOf(L) + " cut lines", S.w, S.h, "shape");
      N.shape = Object.assign({}, D().SHAPE_DEFAULT, { kind: "path", path: { subs }, fillOn: false, strokeOn: true, stroke: "#ff0000", strokeW: 1 });
      if (D().rasterize) D().rasterize(N);
      const ok = E.structOp("✂ puzzle cut lines", () => { S.layers.splice(idx + 1, 0, N); S.active = idx + 1; });
      if (ok) { ev("ie_puzzle_cut", subs.length); say(`✂ "${N.name}": ${subs.length} cut lines (each edge once) - Window ▸ Laser ▸ Line cuts it, or ⤓ .svg + .dxf on the 🧩 bar for vinyl / CNC`); }
      return ok;
    }
    const dpi = () => { const pg = E.pages && E.pages.current ? E.pages.current() : null; return (pg && pg.dpi) || 150; };
    /** ⤓ the cut lines as .svg + .dxf in mm (the page's dpi) - a zip in the project's dtp folder, downloaded */
    async function exportCut(L0, border) {
      const L = L0 || E.layer(), g = genOf(L); if (!g) { say("🧩 the layer is not a puzzle"); return null; }
      const edges = edgesOf(g, border !== false), mmpp = 25.4 / dpi(), W = L.canvas.width, H = L.canvas.height;
      const stem = String(nameOf(L) || "puzzle").replace(/[^A-Za-z0-9 ._()-]+/g, "_").trim() || "puzzle";
      const files = [{ name: stem + " - cut lines.svg", data: svgOf(edges, W, H, mmpp, L.name + " - cut lines"), deflate: true }, { name: stem + " - cut lines.dxf", data: dxfOf(edges, H, mmpp), deflate: true },
        { name: "README.txt", data: `The puzzle's cut lines, each edge once, in mm at ${dpi()} dpi (the page is ${(W * mmpp).toFixed(1)} x ${(H * mmpp).toFixed(1)} mm): the .svg (red hairlines) for vinyl cutters and laser software, the .dxf (layer CUT, polylines) for CNC.\n`, deflate: true }];
      const work = async () => {
        const Z = await new Promise((ok, no) => { if (root.BgZip) return ok(root.BgZip); const sc = doc.createElement("script"); sc.src = "/static/bgzip.js"; sc.onload = () => ok(root.BgZip); sc.onerror = () => no(new Error("bgzip.js is missing")); doc.head.appendChild(sc); });
        const bytes = await Z.zipAsync(files);
        const res = await root.fetch("/api/dtp/save?name=" + encodeURIComponent(stem + " (cut lines).zip"), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: bytes });
        const j = await res.json(); if (!res.ok) throw new Error(j.error || "the save was refused");
        const a = doc.createElement("a"); a.href = root.URL.createObjectURL(new root.Blob([bytes], { type: "application/zip" })); a.download = j.name; doc.body.appendChild(a); a.click(); setTimeout(() => { root.URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        return Object.assign({ files: files.map((f) => f.name), edges: edges.length }, j);
      };
      try {
        const r = await (root.H3Busy && root.H3Busy.task ? root.H3Busy.task("Saving the cut lines", work) : work());
        say(`⤓ saved ${r.name} (.svg + .dxf, ${edges.length} cut lines in mm) in the project's dtp folder and downloaded`); ev("ie_puzzle_export", edges.length);
        return r;
      } catch (e) { say("⤓ the cut lines were not saved: " + e.message); return null; }
    }
    /** 3.331.0 (Tim: "it needs to show working while it is doing its work - at first it looked like it didn't work but it was just
        slow"): every puzzle action from the tool runs under the busy pill - painted FIRST, then the work and the redraw */
    function busy(words, fn) {
      const done = () => { E.renderOptions(); E.drawOverlay(); };
      const H = root.H3Busy;
      if (!H || !H.heavy) { try { fn(); } finally { done(); } return Promise.resolve(); }
      return H.heavy("🧩 " + words, () => { fn(); done(); }).catch((e) => say("🧩 " + (e && e.message ? e.message : e)));
    }
    /* ---------------- the tool ---------------- */
    const rng = (k, label, v, min, max, title, unit) => `<label title="${title}">${label} <input type="range" data-pz="${k}" min="${min}" max="${max}" value="${v}" style="width:70px"> <span data-pzv="${k}">${v}${unit || ""}</span></label>`;
    const num = (k, label, v, min, max, title) => `<label title="${title}">${label} <input type="number" data-pz="${k}" min="${min}" max="${max}" value="${v}" style="width:46px"></label>`;
    const btn = (k, label, title) => `<button class="ghost" type="button" data-pzb="${k}" title="${title}">${label}</button>`;
    E.tools.puzzle = {
      id: "puzzle", name: "Puzzle", cursor: "pointer",
      options() {
        const p = pzOf(E.layer()); if (p) opt = strip(norm(Object.assign({}, opt, p)));
        const gl = opt.look === "glass";
        const fx = FXLOOKS.includes(opt.look), sh = SHAT(opt.look), bu = opt.look === "bullets";
        const fxL = !!(p && norm(p).src), srcN = fxL ? String(norm(p).srcName || "its source").replace(/[<&>"]/g, "_").slice(0, 40) : "";   // 3.347.0: an FX layer
        const PRS = PR(), mine = PRS ? PRS.userList(store) : [], esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        // 3.346.0 🎛 (Tim: "add these puzzle shapes, bulletholes and presets to our puzzle tool")
        const pre = PRS ? `<label title="Ready-made settings: jigsaws by piece count (fitted to the layer's shape), kids' tray puzzles, glass breaks, bullet holes, a church window, a stone wall - and your own (💾)">🎛 <select data-pzpre="1"><option value="">Preset…</option>${PRS.GROUPS.concat(mine.length ? ["★ Yours"] : []).map((gr) => `<optgroup label="${esc(gr)}">${PRS.BUILTIN.concat(mine).filter((x) => x.group === gr).map((x) => `<option value="${esc(x.id)}"${lastPreset === x.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>`).join("")}</select></label>`
          + btn("presetsave", "💾", "Save these settings as your own preset (★ Yours)") + (/^u:/.test(lastPreset) && mine.some((x) => x.id === lastPreset) ? btn("presetdel", "🗑", "Delete your preset \"" + esc(lastPreset.slice(2)) + "\"") : "") + `<span class="sep"></span>` : "";
        let h = Object.entries(LOOKS).map(([id, lab]) => `<button class="ghost kxsm${opt.look === id ? " on" : ""}" type="button" data-pzl="${id}" title="${{ glass: "Stained glass: raised lead lines on every cut, see-through panes tinted jewel colours", stone: "A stone wall: each piece a stone cut from a texture (granite, sandstone, slate or a picture), mortar between them" }[id] || "Jigsaw pieces: rounded edges and seams"}">${lab}</button>`).join("")
          // 3.339.0 (Tim: "we add them to a dropdown in puzzles"): 💥 / 🔫 movie FX
          + (fxL ? `<span style="color:var(--pc-dim)" title="This is an FX layer: the effect is drawn from &quot;${srcN}&quot;, which is never changed - paint on that layer and the effect follows; delete the FX layer and it is gone"> ➕ FX layer of "${srcN}"</span>`
            : p ? btn("tofx", "➕ Make it an FX layer", "This layer has the effect ON it (made before 3.352): move the effect onto its own FX layer over it - the same settings, this layer back as it was (3.353.0)")
            : `<span style="color:var(--pc-dim)" title="Every effect goes on its own FX layer over the layer you click - that layer is never changed; pick the FX layer later and change anything here (3.352.0)"> ➕ on its own FX layer</span>`)
          + `<label title="Movie FX: 💥 shattered glass with a hole (click a shard to knock it out) or 🔫 bullet holes (click to place each)">FX <select data-pzfx="1"><option value="">—</option>${FXLOOKS.map((id) => `<option value="${id}"${opt.look === id ? " selected" : ""}>${FX[id]}</option>`).join("")}</select></label>`
          + (opt.look !== "pieces" ? `<label title="${gl ? "What is behind the glass: this layer's own picture (the glass sits on it - see-through panes show it, a pane taken out shows it; it saves solid), or the layers under it (the panes and holes see-through to them)" : `What a hole shows: the layer's own picture (as if the ${opt.look === "stone" ? "stones sit" : "glass sits"} over it - it saves as that, not white), see-through to the layers under it${bu ? ", or a dark hole" : ""}`}">${gl ? "Behind" : "Hole"} <select data-pzh="1">${Object.keys(HOLES).filter((k) => (bu ? k !== "picture" : k !== "dark")).map((k) => `<option value="${k}"${opt.hole === k ? " selected" : ""}>${fxL && k === "picture" ? `🖼 "${srcN}" (shown under it)` : fxL && k === "clear" ? "🏞 the layers below it" : HOLES[k]}</option>`).join("")}</select></label>` : "")
          + `<span class="sep"></span>`;   // 3.331.0
        h = pre + h;                                                           // 3.346.0: 🎛 the presets first
        if (opt.look === "pieces") h += Object.entries(STYLES).map(([id, lab]) => `<button class="ghost kxsm${opt.style === id ? " on" : ""}" type="button" data-pzs="${id}" title="${{ classic: "Classic jigsaw pieces with round knobs", square: "Pieces with square knobs", wonky: "Hand-cut: the knobs and corners wander", broken: "Broken tiles: irregular cracked pieces, no knobs - a broken-tile mosaic", unique: "Unique: curvy rows, every piece its own size and shape - a piece can meet two or three above or below it (like a 260-piece Unique puzzle)" }[id]}">${lab}</button>`).join("") + `<span class="sep"></span>`;
        if (bu) h += `<label title="What the next bullets go through: torn metal (bare metal petals pushed out round the hole), glass (cracks and broken rings) or a wall (a crater of plaster, chips and dust)">Kind <select data-pzk="1">${Object.keys(BKINDS).map((k) => `<option value="${k}"${opt.bulletKind === k ? " selected" : ""}>${BKINDS[k]}</option>`).join("")}</select></label>`
          + rng("bullet", "Size", opt.bullet, 3, 120, "The next bullet hole's size (px across the hole) - click the layer to place it, click a hole to take it away", "px")
          + rng("bulletVary", "Vary", opt.bulletVary, 0, 80, "How much each hole differs from Size (every click is its own hole: its size, its turn, its petals / cracks / chips)", "%")
          + rng("depth", "Cracks", opt.depth, 0, 100, "How strong the cracks and the scorch round each hole are", "%");
        else if (sh) h += num("rows", "Rings", opt.rows, 2, 30, "How many rings of cracks round the impact") + num("cols", "Cracks", opt.cols, 5, 40, "How many cracks run out from the impact")
          + rng("holeSize", "Hole", opt.holeSize, 0, 80, "How big the hole at the impact is (% of the layer's smaller side, 0 = no hole - only cracks)", "%")
          + rng("knob", "Jagged", opt.knob, 5, 40, "How jagged the rings of cracks are", "%") + btn("seed", "🎲", "Another break (a new seed)")
          + btn("impact", impactArmed ? "◎ click the impact…" : "◎ Impact point", "Then click the layer where the glass was hit - the cracks run out from there")
          + rng("depth", "Shards", opt.depth, 0, 100, "How much each shard is shifted and catches the light", "%");
        else h += num("rows", "Rows", opt.rows, 1, 60, "How many rows of pieces") + num("cols", "Cols", opt.cols, 1, 60, "How many columns of pieces")
          + rng("knob", opt.style === "broken" || opt.look !== "pieces" ? "Jagged" : "Knob", opt.knob, 5, 40, opt.style === "broken" || opt.look !== "pieces" ? "How jagged the cracks are" : "How big the knobs are (% of a piece's side)", "%")
          + btn("seed", "🎲", "A new cut (another seed) - the pieces change, all are put back") + `<span class="sep"></span>`
          + rng("depth", "Depth", opt.depth, 0, 100, "How strong the light and shade on each piece's rounded edges are - so it looks like a real piece", "%")
          + rng("fillet", "Fillet", opt.fillet, 0, 40, "How wide the rounding of each piece's edges is (px)", "px")
          + rng("light", "Light°", opt.light, 0, 360, "Where the light comes from (135 = the top left)", "°")
          + (opt.look === "pieces" && opt.style !== "broken" ? rng("corner", "Corners", opt.corner, 0, 50, "How round the frame's four corners are (0 = square) - a kids' tray puzzle", "%") : "");   // 3.346.0: 🧸
        if (!fx) h += (opt.look === "stone" ? `<label title="What the stones are cut from - each stone its own patch of it (a random spot, turn and size)">Texture <select data-pzt="1">${Object.keys(TEXTURES).filter((k) => k !== "layer").map((k) => `<option value="${k}"${opt.texture === k ? " selected" : ""}>${TEXTURES[k]}</option>`).join("")}${S.layers.filter((x) => x.canvas && x !== E.layer() && x.type !== "group" && x.type !== "adjust").map((x) => `<option value="L:${x.id}"${opt.texture === "layer" && opt.texLayer === x.id ? " selected" : ""}>🖼 ${String(x.name).replace(/[<&>"]/g, "_").slice(0, 40)}</option>`).join("")}</select></label>`
            + btn("texfile", "📂 Picture…", "Use a picture file as the stone texture (it comes in as a hidden layer)")
            + rng("mortar", "Mortar", opt.mortar, 0, 40, "How wide the mortar joints between the stones are (px) - sunk below them", "px") + `<input type="color" data-pz="mortarColor" value="${opt.mortarColor}" title="The mortar's colour">`
            + rng("stoneTint", "Colour", opt.stoneTint, 0, 100, "How much of the layer's own colours tint the stones (0 = the texture's own)", "%")
            + (opt.texture === "layer" ? `<label title="Picture as it is: the stones show the picture where it lies (a real stone photo behind); each its own patch: every stone cut from a different part of it">Stones <select data-pzm="1"><option value="place"${opt.texMap === "place" ? " selected" : ""}>▦ the picture as it is</option><option value="shuffle"${opt.texMap !== "place" ? " selected" : ""}>⤮ each its own patch</option></select></label>` : "")
            : gl ? `<label title="What the glass shows: the layer itself, or a picture layer where it lies - each pane tints it its colour, like a church window">Picture <select data-pzp="1"><option value="0">${fxL ? "🖼 " + srcN + " (the source)" : "the layer itself"}</option>${S.layers.filter((x) => x.canvas && x !== E.layer() && x.type !== "group" && x.type !== "adjust").map((x) => `<option value="${x.id}"${opt.picLayer === x.id ? " selected" : ""}>🖼 ${String(x.name).replace(/[<&>"]/g, "_").slice(0, 40)}</option>`).join("")}</select></label>`
            + rng("lead", "Lead", opt.lead, 1, 40, "How wide the raised lead lines are (px)", "px") + `<input type="color" data-pz="leadColor" value="${opt.leadColor}" title="The lead's colour">`
            + rng("glass", "Glass", opt.glass, 5, 100, "How solid the glass is - less = more see-through", "%")
            // 3.347.0: the glass in the picture's own colours unless 🎨 Tint is ticked; Reflection
            + `<label title="Tint the glass: each pane a jewel colour, or all one colour of your own, laid over the picture (its detail kept) - off = the glass in the picture's own colours"><input type="checkbox" data-pztint="1"${opt.tintOn ? " checked" : ""}> 🎨 Tint</label>`
            + (opt.tintOn ? `<select data-pztm="1" title="What the glass is tinted"><option value="jewel"${opt.tintMode !== "color" ? " selected" : ""}>💎 jewel colours</option><option value="color"${opt.tintMode === "color" ? " selected" : ""}>one colour</option></select>`
              + (opt.tintMode === "color" ? `<input type="color" data-pz="tintColor" value="${opt.tintColor}" title="The tint's colour">` : "")
              + rng("tint", "Tint", opt.tint, 0, 100, "How strongly the glass is tinted", "%") : "")
            + rng("reflect", "Reflection", opt.reflect, 0, 100, "Light glancing off the glass - bright bands from the Light° side, each pane its own sheen (0 = none)", "%")
            // 3.339.0 (Tim: "a button to input image or vector ... the stained glass will become a mosaic of that picture")
            + btn("mosaic", opt.mosaicLayer ? "🎨 " + String(opt.mosaicName || "Mosaic").replace(/^Mosaic picture - /, "").replace(/[<&>"]/g, "_").slice(0, 18) : "🎨 Mosaic picture…", "A picture or a vector (.png .jpg .webp .svg): every pane takes its colour - the glass is a mosaic of it, still see-through (Glass %) to the layer under it")
            + (opt.mosaicLayer ? btn("mosaicoff", "✕", "No mosaic picture - the panes tinted again") : "")
            : rng("seam", "Seam", opt.seam, 0, 10, "The cut line between pieces (px, 0 = none)", "px") + `<input type="color" data-pz="seamColor" value="${opt.seamColor}" title="The seam's colour">`);
        if (p && bu) h += `<span class="sep"></span>` + btn("clearholes", "↺ Clear holes", "Take every bullet hole away") + btn("off", "✕ Remove", "Take the FX off this layer")
          + `<span style="color:var(--pc-dim)"> ${norm(p).holes.length} hole(s) - click to place one, click a hole to take it away</span>`;
        else if (p) {
          h += `<span class="sep"></span>` + `<input type="number" data-pzn="1" min="1" max="999" value="${nRandom}" style="width:42px" title="How many pieces to take out at random">` + btn("random", "✕ Remove N", "Take that many pieces out at random")
            + btn("back", "↺ Put all back", "Every piece back in") + btn("refit", "⟲ Refit", "Lay the pieces over the layer again where it is now - after moving or scaling it") + btn("layers", "⧉ Pieces to layers", "Each piece its own layer (shading kept, the layer's drop shadow on each) - move them about")
            + btn("cut", "✂ Cut-line layer", "A stroke-only layer of the cut lines over this one (each edge once, the border too) - the Laser panel's Line job cuts it")
            + btn("export", "⤓ .svg + .dxf", "The cut lines in mm (the page's dpi) for vinyl cutters, lasers and CNC - saved in the project's dtp folder and downloaded")
            + btn("off", "✕ Remove", "Take the puzzle off this layer");
        } else if (fx) h += `<span style="color:var(--pc-dim)"> click a layer (a picture, a shape, a text) to ${sh ? "shatter it - then click a shard to knock it out" : "shoot it - each click a bullet hole"}</span>`;
        else h += `<span style="color:var(--pc-dim)"> click a layer (a picture, a shape, a text) to cut it into ${gl ? "stained glass" : opt.look === "stone" ? "a stone wall" : "pieces"} - with a selection: only inside it; then click a ${gl ? "pane" : "piece"} to take it out</span>`;
        return h;
      },
      bindOptions(o) {
        const L = () => E.layer();
        const SLOW = { corner: ["Rounding the corners", "🧸 round corners"], bulletVary: ["Working", "🔫 vary"], bullet: ["Working", "🔫 size"] };   // 3.346.0: the next holes / a new outline - no live redraw
        o.querySelectorAll("[data-pzs]").forEach((b) => { b.onclick = () => { opt.style = b.dataset.pzs; store.set("opt", opt); if (pzOf(L())) busy("Cutting the pieces", () => recut(L(), { style: opt.style }, "🧩 " + opt.style + " pieces")); else { E.renderOptions(); E.drawOverlay(); } }; });
        o.querySelectorAll("[data-pz]").forEach((el) => {
          const k = el.dataset.pz, cut = ["rows", "cols", "knob"].includes(k) || (k === "holeSize" && SHAT(opt.look));   // 3.339.0: 💥 a new hole = new shards
          el.onkeydown = (e) => e.stopPropagation();
          const val = () => (k === "seamColor" || k === "leadColor" || k === "mortarColor" || k === "tintColor" ? el.value : +el.value);
          el.oninput = () => {
            opt[k] = val(); const s = o.querySelector(`[data-pzv="${k}"]`); if (s) s.textContent = el.value + ({ knob: "%", depth: "%", fillet: "px", light: "°", seam: "px", lead: "px", glass: "%", tint: "%", mortar: "px", stoneTint: "%", holeSize: "%", bullet: "px", bulletVary: "%", corner: "%", reflect: "%" }[k] || "");
            if (pzOf(L()) && !cut && el.type !== "number" && !SLOW[k]) { put(L(), { [k]: opt[k] }, true); }   // live: fast now (the distance field is kept per cut)
          };
          el.onchange = () => {
            opt[k] = val(); opt = strip(norm(opt)); store.set("opt", opt); if (!pzOf(L())) return;
            if (cut) { busy("Cutting the pieces", () => recut(L(), { [k]: opt[k] }, "🧩 puzzle " + k)); return; }
            if (SLOW[k]) { busy(SLOW[k][0], () => put(L(), { [k]: opt[k] }, false, SLOW[k][1])); return; }   // 3.346.0
            if (E.commitLive) E.commitLive("🧩 puzzle " + k);
            if (el.type === "number") E.renderOptions(); E.drawOverlay();
          };
        });
        const setLook = (look) => {                                          // 3.339.0: the buttons and the FX dropdown
          const was = opt.look; opt.look = look; impactArmed = false;
          if (was === "pieces" && look !== "pieces") opt.hole = "";               // 3.352.0: a jigsaw's holes are always see-through - the glass / stones get their own default (🖼 the picture behind)
          store.set("opt", opt);
          const cur = pzOf(L()), patch = { look: opt.look };
          if (cur && was === "pieces" && look !== "pieces") patch.hole = "";
          if (cur && opt.look !== "pieces" && cur.style !== "broken") Object.assign(patch, { style: "broken", removed: [] });   // 3.333.0: glass / stone = broken tiles only (new shapes: all back in)
          // 3.339.0: 💥 has its own shards and 🔫 no pieces - into / out of either, all back in and the hole its default for the look
          if (cur && cur.look !== opt.look && (FXLOOKS.includes(cur.look) || FXLOOKS.includes(opt.look))) Object.assign(patch, { removed: [], hole: "" });
          if (cur) busy({ glass: "Leading the glass", stone: "Cutting the stones", shatter: "Shattering the glass", bullets: "Making the bullet holes" }[opt.look] || "Shading the pieces", () => put(L(), patch, false, { glass: "🪟 stained glass", stone: "🧱 stone wall", shatter: "💥 shattered glass", bullets: "🔫 bullet holes" }[opt.look] || "🧩 puzzle pieces")); else { E.renderOptions(); E.drawOverlay(); }
        };
        o.querySelectorAll("[data-pzl]").forEach((b) => { b.onclick = () => setLook(b.dataset.pzl); });   // 3.331.0: 🧩 Pieces | 🪟 Stained glass | 🧱 Stone wall
        const fs = o.querySelector("[data-pzfx]"); if (fs) fs.onchange = () => setLook(fs.value || "pieces");   // 3.339.0: 💥 / 🔫
        const ti = o.querySelector("[data-pztint]"); if (ti) ti.onchange = () => { opt.tintOn = ti.checked; store.set("opt", opt); if (pzOf(L())) busy("Tinting the glass", () => put(L(), { tintOn: opt.tintOn }, false, ti.checked ? "🎨 tint the glass" : "🎨 the picture's colours")); else E.renderOptions(); };   // 3.347.0
        const tm2 = o.querySelector("[data-pztm]"); if (tm2) tm2.onchange = () => { opt.tintMode = tm2.value; store.set("opt", opt); if (pzOf(L())) busy("Tinting the glass", () => put(L(), { tintMode: opt.tintMode }, false, "🎨 tint")); else E.renderOptions(); };
        const ps = o.querySelector("[data-pzpre]"); if (ps) { ps.onkeydown = (e) => e.stopPropagation(); ps.onchange = () => { if (ps.value) preset(ps.value); }; }   // 3.346.0 🎛
        const ks = o.querySelector("[data-pzk]"); if (ks) ks.onchange = () => { opt.bulletKind = ks.value; store.set("opt", opt); say(`🔫 the next holes: ${BKINDS[opt.bulletKind]}`); if (pzOf(L())) put(L(), { bulletKind: opt.bulletKind }, false, "🔫 " + BKINDS[opt.bulletKind]); };
        const hs = o.querySelector("[data-pzh]");                            // 3.339.0: what a hole shows
        if (hs) hs.onchange = () => { opt.hole = hs.value; store.set("opt", opt); if (pzOf(L())) busy("Redrawing the holes", () => put(L(), { hole: opt.hole }, false, "🧩 the holes show " + HOLES[opt.hole])); };
        const ts = o.querySelector("[data-pzt]");                            // 3.332.0: 🧱 the texture (procedural, or a layer)
        if (ts) ts.onchange = () => {
          const v = ts.value, T = /^L:/.test(v) ? S.layers.find((x) => x.id === +v.slice(2)) : null;
          Object.assign(opt, T ? { texture: "layer", texLayer: T.id, texName: T.name, texMap: "place" } : { texture: v, texLayer: 0, texName: "" }); store.set("opt", opt);   // 3.333.0: a layer = as it is
          if (pzOf(L())) busy("Cutting the stones", () => put(L(), { texture: opt.texture, texLayer: opt.texLayer, texName: opt.texName, texMap: opt.texMap }, false, "🧱 stone texture"));
        };
        const tm = o.querySelector("[data-pzm]");                            // 3.333.0: 🧱 the picture as it is | each its own patch
        if (tm) tm.onchange = () => { opt.texMap = tm.value; store.set("opt", opt); if (pzOf(L())) busy("Cutting the stones", () => put(L(), { texMap: opt.texMap }, false, "🧱 stones from the picture")); };
        const pp = o.querySelector("[data-pzp]");                            // 3.333.0: 🪟 the glass's picture
        if (pp) pp.onchange = () => {
          const T = S.layers.find((x) => x.id === +pp.value); Object.assign(opt, { picLayer: T ? T.id : 0, picName: T ? T.name : "" }); store.set("opt", opt);
          if (pzOf(L())) busy("Leading the glass", () => put(L(), { picLayer: opt.picLayer, picName: opt.picName }, false, "🪟 the glass's picture"));
        };
        const n = o.querySelector("[data-pzn]"); if (n) { n.onkeydown = (e) => e.stopPropagation(); n.onchange = () => { nRandom = clamp(Math.round(+n.value) || 1, 1, 999); store.set("nrandom", nRandom); }; }
        o.querySelectorAll("[data-pzb]").forEach((b) => {
          b.onclick = () => {
            const k = b.dataset.pzb;
            if (k === "export") { exportCut(L()); return; }                 // its own busy pill (H3Busy.task)
            if (k === "texfile") { pickTexture(); return; }
            if (k === "presetsave") { savePreset(); return; }                 // 3.346.0 🎛
            if (k === "presetdel") { deletePreset(lastPreset); return; }
            if (k === "tofx") { busy("Moving the effect to its own FX layer", () => toFx(L())); return; }   // 3.353.0
            if (k === "mosaic") { pickMosaic(); return; }                     // 3.339.0
            if (k === "mosaicoff") { opt.mosaicLayer = 0; opt.mosaicName = ""; store.set("opt", opt); if (pzOf(L())) busy("Leading the glass", () => put(L(), { mosaicLayer: 0, mosaicName: "" }, false, "🪟 no mosaic picture")); else E.renderOptions(); return; }
            if (k === "impact") { impactArmed = !impactArmed; E.renderOptions(); if (impactArmed) say("💥 click the layer where the glass was hit"); return; }
            if (k === "clearholes") { busy("Clearing the bullet holes", () => put(L(), { holes: [] }, false, "🔫 clear the holes")); return; }
            if (k === "seed") { opt.seed = 1 + Math.floor(Math.random() * 999998); store.set("opt", opt); if (!pzOf(L())) return; }
            busy({ seed: "Cutting the pieces", random: "Taking pieces out", back: "Putting the pieces back", refit: "Fitting the pieces to the layer", layers: "Making a layer per piece", cut: "Drawing the cut lines", off: "Taking the puzzle off" }[k] || "Working",
              () => { if (k === "seed") recut(L(), { seed: opt.seed }, "🧩 a new cut"); else if (k === "random") removeRandom(L(), nRandom); else if (k === "back") putBack(L()); else if (k === "refit") refit(L()); else if (k === "layers") toLayers(L()); else if (k === "cut") cutLayer(L()); else if (k === "off") off(L()); });
          };
        });
      },
      down(e, fx, fy) {
        const cur = E.layer(), gc = genOf(cur), cp = pzOf(cur) ? norm(pzOf(cur)) : null;
        if (cp && !cp.src) { busy("Moving the effect to its own FX layer", () => toFx(cur)); return false; }   // 3.352.0: an effect from before, on the layer itself
        if (cp && cp.look === "bullets") { busy("Making a bullet hole", () => bulletAt(cur, fx, fy)); return false; }   // 3.339.0: 🔫
        if (cp && SHAT(cp.look) && impactArmed) { busy("Shattering the glass", () => impactAt(cur, fx, fy)); return false; }   // 3.339.0: 💥
        if (gc && cp && SHAT(cp.look)) { const id = pieceAt(gc, fx, fy); if (id === 0 && cp.holeSize > 0) { say("💥 that is the hole - Hole on the bar sets its size"); return false; } }
        if (gc) { const id = pieceAt(gc, fx, fy); if (id >= 0) { busy(norm(pzOf(cur)).removed.includes(id) ? "Putting the piece back" : "Taking the piece out", () => toggle(cur, id)); return false; } }
        const i = E.reflect && E.reflect.pickAt ? E.reflect.pickAt(fx, fy) : S.active, L = i >= 0 ? S.layers[i] : null;
        const g = genOf(L);
        if (g && !norm(pzOf(L)).src) { if (S.active !== i) E.setActive(i); busy("Moving the effect to its own FX layer", () => toFx(L)); return false; }   // 3.352.0
        if (g) { if (S.active !== i) E.setActive(i); const id = pieceAt(g, fx, fy); if (id >= 0) busy("Taking the piece out", () => toggle(L, id)); else { E.renderOptions(); E.drawOverlay(); } return false; }
        if (!okLayer(L)) { say("🧩 click a layer - a picture, a shape, a text - to cut it into puzzle pieces"); return false; }
        if (S.active !== i) E.setActive(i);
        const sc = S.sel && E.selCanvas ? E.selCanvas() : null;                 // 3.331.0: a selection = only inside it (a new layer cut to it)
        if (sc) { busy("Cutting the selection into " + ({ glass: "stained glass", stone: "stones", shatter: "shattered glass", bullets: "a layer to shoot" }[opt.look] || "pieces"), () => inSelection(L, sc)); return false; }
        busy("Making a new FX layer over \"" + L.name + "\"", () => asNewLayer(L)); return false;   // 3.347.0 ➕ (3.352.0: always)
      },
      move() { /* clicks only */ },
      up() { /* clicks only */ },
    };
    // the overlay: the active puzzle's pieces outlined, the ones taken out dashed red (click one to put it back)
    E.overlayHooks.push((g, px) => {
      if (S.tool !== "puzzle") return;
      const L = E.layer(), gn = genOf(L); if (!gn) return;
      const p = norm(pzOf(L));
      g.save(); g.lineWidth = 1 * px; g.strokeStyle = "rgba(120,200,255,0.55)"; strokeEdges(g, gn.edges);
      if (p.removed.length) { g.setLineDash([4 * px, 3 * px]); g.lineWidth = 1.5 * px; g.strokeStyle = "rgba(255,80,80,0.95)"; for (const id of p.removed) { const pc = gn.pieces[id]; if (pc) g.stroke(path2d(pc.segs)); } }
      g.restore();
    });
    // 3.353.0: the Layers panel's chips - 🧩 FX on an FX layer (click: the 🧩 tool on it), ⤴ under FX on the layer it is drawn from
    if (E.ui) (E.ui.rowBadges = E.ui.rowBadges || []).push((Ly) => {
      const p = pzOf(Ly), o = p ? norm(p) : null, word = (look) => (LOOKWORD[look] || "🧩 puzzle");
      if (o && o.src) {
        const b = doc.createElement("span"); b.className = "pzfx"; b.dataset.pzfx = "fx"; b.textContent = word(o.look).split(" ")[0] + " FX";
        b.title = `An FX layer: ${word(o.look).replace(/^\S+ /, "")} drawn from "${o.srcName || "its layer"}", which it never changes - click to change it with the 🧩 tool; delete it and the effect is gone`;
        b.onclick = (e) => { e.stopPropagation(); const i = S.layers.indexOf(Ly); if (i >= 0) E.setActive(i); E.setTool("puzzle"); E.renderOptions(); };
        return b;
      }
      const fx = S.layers.find((x) => x !== Ly && pzOf(x) && norm(pzOf(x)).src === Ly.id);
      if (!fx) return null;
      const b = doc.createElement("span"); b.className = "pzfx src"; b.dataset.pzfx = "src"; b.textContent = "⤴ FX";
      b.title = `"${fx.name}" draws its effect from this layer (${Ly.visible ? "shown under it" : "hidden under it"}) - paint here and the effect follows; click to go to the FX layer`;
      b.onclick = (e) => { e.stopPropagation(); const i = S.layers.indexOf(fx); if (i >= 0) E.setActive(i); E.setTool("puzzle"); E.renderOptions(); };
      return b;
    });
    if (E.ui && E.ui.addCmd) {
      E.ui.addCmd("flt.glass", "🪟 Stained Glass…", "", () => {          // 3.331.0: the puzzle tool set to stained glass (broken tiles = glass shapes)
        opt.look = "glass"; if (opt.style === "classic" || opt.style === "square") opt.style = "broken"; store.set("opt", opt); E.setTool("puzzle");
        const L = E.layer(), sc = S.sel && E.selCanvas ? E.selCanvas() : null;
        if (okLayer(L) && sc) busy("Cutting the selection into stained glass", () => inSelection(L, sc));
        else if (okLayer(L) && !pzOf(L)) busy("Leading the glass", () => make(L));
        else if (pzOf(L) && !norm(pzOf(L)).src) busy("Moving the effect to its own FX layer", () => { const N = toFx(L); if (N) put(N, { look: "glass" }, false, "🪟 stained glass"); });   // 3.352.0
        else if (pzOf(L)) busy("Leading the glass", () => put(L, { look: "glass" }, false, "🪟 stained glass"));
      }, { enabled: () => okLayer(E.layer()) }, ["Filter", "flt.lenscorrection"]);
      E.ui.addCmd("flt.stone", "🧱 Stone Wall…", "", () => {          // 3.332.0: the puzzle tool set to a stone wall (broken tiles = stones)
        opt.look = "stone"; opt.style = "broken"; store.set("opt", opt); E.setTool("puzzle");
        const L = E.layer(), sc = S.sel && E.selCanvas ? E.selCanvas() : null;
        if (okLayer(L) && sc) busy("Cutting the selection into stones", () => inSelection(L, sc));
        else if (okLayer(L) && !pzOf(L)) busy("Cutting the stones", () => make(L));
        else if (pzOf(L) && !norm(pzOf(L)).src) busy("Moving the effect to its own FX layer", () => { const N = toFx(L); if (N) put(N, { look: "stone", style: opt.style }, false, "🧱 stone wall"); });   // 3.352.0
        else if (pzOf(L)) busy("Cutting the stones", () => put(L, { look: "stone", style: opt.style }, false, "🧱 stone wall"));
      }, { enabled: () => okLayer(E.layer()) }, ["Filter", "flt.lenscorrection"]);
      E.ui.addCmd("flt.puzzle", "🧩 Puzzle Pieces…", "", () => { E.setTool("puzzle"); if (!pzOf(E.layer())) busy("Cutting the layer into pieces", () => make(E.layer())); }, { enabled: () => okLayer(E.layer()) }, ["Filter", "flt.lenscorrection"]);
    }
    E.puzzle = { busy, refit, inSelection, textureFromImage, mosaicFromImage, bulletAt, impactAt, apply, put, toggle, removeRandom, putBack, off, toLayers, cutLayer, exportCut, of: pzOf, genOf, pieceAt, opt: () => Object.assign({}, opt), preset, savePreset, deletePreset, asNewLayer, toFx, keepSrc, newLayer: () => newLayer };   // 3.352.0: always a new FX layer   // 3.347.0: + ➕   // 3.346.0: + 🎛
  }
  api.install = install;
  root.PCPuzzle = api;
})(typeof window !== "undefined" ? window : globalThis);
