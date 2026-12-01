/* pcpath3d.js — A 3D PATH FOR TEXT (3.70.0), window.PCPath3D.
 *
 * Tim (verbatim): "is it possible to create a 3d path?" ... "lets do next first then the path".
 *
 * A text on a path (pctext.js t.path - a curve or a circle) can have its path lifted into 3D: t.path.d3 =
 * {on, shape, turn °, tilt °, lens °, wrap %, turns, height, radius, back "show" | "fade" | "hide", fade %}.
 *   shape "tilt"      the path as it is, on a flat sheet turned in space (a ring of text round a tilted circle - Turn /
 *                     Tilt - its far side behind)
 *   shape "cylinder"  the path wrapped round an upright cylinder (Wrap % = how much of the way round the path's width goes)
 *   shape "sphere"    the path wrapped round a ball (Wrap % the same; up / down follow the ball too)
 *   shape "helix"     a spiral round an upright axis (Turns - 0 = as many as the words need, Height, Radius), climbing
 *                     as it reads - the path's drawn shape is not used
 * Every letter stands on the 3D curve facing out from it (its up = the curve's direction × the outward normal), turned with
 * the whole and seen through a lens (0° = no perspective): further away = smaller; letters whose face turns away are shown
 * mirrored (Back: Show), faded or hidden; Fade % dims the far side. The far letters are drawn first.
 * pctext.js asks places(t, poly, widths, opts) when t.path.d3.on - {places [{i, x, y, a, w, m, on, z, alpha}], mid} -
 * so drawing, the box, the hit test, the Move tool's slide along the path and the subtext (the other side) all work.
 * stand (shape "tilt"): the letters stand up on the path (a crown / an orbit) instead of lying on it.
 * 3.71.0 (Tim: "finish the 3d path"): z [per control point, px towards you] - a curve with the Flat shape bends into depth
 * (catmull3 / depthPoly); ✋ Shape it on the canvas = the tool "path3d": drag a point's handle up / down (nearer / further),
 * drag anywhere else to turn the view (Turn / Tilt); one undo step per drag (liveSet / commitLive); ⟲ Flat; Enter / Esc.
 * 3.73.0 (Tim: "just have 1 viewport, the rotatable view cube will quickly select a view when clicked, add a checkbox ... so
 * the path can be isolated or shown in the composition ... right click ... with orbit in context menu"): the tool is now an
 * ORBIT view - ed.view {turn, tilt} is the camera only (the text's own d3 pose kept); the layer is hidden and the overlay
 * draws tView(text); the view cube (cubeFaces, top right) - a click on a face = that view, a drag orbits; a point drag
 * moves it in the view plane (unview), Alt = depth; showOthers (localStorage ie.path3d.others) off = a plain ground;
 * 📷 Use this view = d3 turn / tilt; right-click ▸ 🧊 Orbit the Path (path3d.orbit, Layer menu + both context menus).
 * Properties ▸ 🧊 3D path (a text on a path picked): ☐ 3D, Shape, Turn, Tilt, Lens, Wrap / Turns / Height / Radius, Back,
 * Fade far side - one undo step each.
 * 3.75.0: places takes angle / twist and returns T / s0 (the subtext lines up); depthPoly follows a Bézier path (zAt);
 * segHit -> the orbit view's double-click adds a node (pctext insertNode).
 * 3.76.0 (Tim: "move 3d path options to path properties (3d path will be able to take shapes,layers, images,)"): section(A)
 * = the 🧊 3D path settings, put inside ↝ On the path by pconpath.js (a text round a circle: on its own); a LAYER on a path
 * (pcrepeat.js pattern Path / To path) keeps them in L.repeat.o.d3 - vtOfPath = its path's first sub-path as a word-less
 * text, places({fracs}) = each copy's place in 3D (k = its perspective size); the orbit view works on it (vtOf, patDraw: a
 * node drag = depth; the path's own nodes are shared - move them with the Pen).
 * Pure (Node: scripts/test-ie37000.js): clean, curve3d, rotate, project, places, SHAPES, BACKS.
 * 3.84.0 (Tim: "when a layer is added to a path even in 3d mode, show the path unless it is turned off in paths layer, move
 * the path to conform with the settings ... allow user to add nodes and edit the path even in 3d mode. when a path is 3d
 * show the top right cube and double click on the path will go into orbit mode"): seen(t, poly) - the path as the text sees
 * it (3D through its own pose, else flat; segHit is the nearest of it); the overlay draws it for every visible text / layer
 * on a path (pathOff: its 👁 / ☐ Hide paths), pcpen.js leaves out the flat line of a path a 3D object is on (conformed);
 * the Move tool (E.path3dPress, asked first by pconpath.js): a node of the picked text dragged in the plane you see
 * (unposeOf), Alt+click on its path = a node (insertNode), the view cube (cubeFacesOf its own pose; a face = that view);
 * E.path3dDbl (asked first by pctools.js and pcpen.js's E.pathDbl): a double-click on a 3D path = Orbit; E.path3dWants lets
 * pcselhl.js / pchandles.js step aside. Pure (Node: scripts/test-ie38400.js): seen.
 */
(function (root) {
  "use strict";
  const SHAPES = [["tilt", "Flat, turned in space"], ["cylinder", "Round a cylinder"], ["sphere", "Round a ball"], ["helix", "A spiral (helix)"]];
  const BACKS = [["show", "Show (mirrored)"], ["fade", "Fade"], ["hide", "Hide"]];
  const n = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  /** d3 made safe (shape defaults to "tilt": a ring of text round a circle seen at 60°) */
  function clean(d) {
    const x = d && typeof d === "object" ? d : {};
    return { on: !!x.on, shape: SHAPES.some(([v]) => v === x.shape) ? x.shape : "tilt", turn: n(x.turn, -180, 180, 0), tilt: n(x.tilt, -180, 180, x.shape === "helix" ? 15 : 60),
      lens: n(x.lens, 0, 120, 35), wrap: n(x.wrap, 5, 100, 50), turns: n(x.turns, 0, 20, 0), height: n(x.height, 0, 20000, 0), radius: n(x.radius, 0, 20000, 0),
      back: BACKS.some(([v]) => v === x.back) ? x.back : "fade", fade: n(x.fade, 0, 100, 50), stand: !!x.stand,
      z: Array.isArray(x.z) ? x.z.slice(0, 400).map((v) => n(v, -20000, 20000, 0)) : [] };
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** v turned by ph radians round the unit axis k (Rodrigues) */
  const spin = (v, k, ph) => { const c = Math.cos(ph), sn = Math.sin(ph), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c), x = crossV(k, v); return [v[0] * c + x[0] * sn + k[0] * d, v[1] * c + x[1] * sn + k[1] * d, v[2] * c + x[2] * sn + k[2] * d]; };
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** the path in 3D round its own middle: [{p: [x, y, z], nrm: [x, y, z] (outward / towards the viewer)}] (y down, z towards
   *  the viewer); poly = the 2D path (picture px), mid its middle */
  function curve3d(poly, d, mid, textLen) {
    const o = clean(d), out = [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const W = Math.max(1, x1 - x0), Hh = Math.max(1, y1 - y0), c = mid || { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    if (o.shape === "helix") {
      let L = 0; const acc = [0]; for (let i = 1; i < poly.length; i++) { L += Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); acc.push(L); }
      // the spiral is the shape (the path's own drawing is not used): Radius (0 = half the path's width), Height (0 = 1.2 x
      // the radius), Turns (0 = as many as the words need - textLen from places(), else the path's length)
      const R = o.radius || Math.max(20, W / 2), need = (textLen || L) * 1.04, H = o.height || R * 1.2;
      const turns = o.turns > 0.05 && !o.autoTurns ? o.turns : Math.max(0.25, need / (2 * Math.PI * R)), N = Math.max(48, Math.round(turns * 96));
      for (let k = 0; k <= N; k++) { const u = k / N, th = turns * 2 * Math.PI * u; out.push({ p: [R * Math.sin(th), (0.5 - u) * H, R * Math.cos(th)], nrm: [Math.sin(th), 0, Math.cos(th)] }); }
      return out;
    }
    if (o.shape === "cylinder" || o.shape === "sphere") {
      const ang = o.wrap / 100 * 2 * Math.PI, R = W / ang;
      // a straight path is two points: wrapped as they are, the curve would be a chord through the cylinder - every few px
      for (const q of resample(poly, Math.max(1, W / 240))) {
        const lon = (q[0] - c.x) / R, y = q[1] - c.y;
        if (o.shape === "cylinder") out.push({ p: [R * Math.sin(lon), y, R * Math.cos(lon)], nrm: [Math.sin(lon), 0, Math.cos(lon)] });
        else { const lat = Math.max(-1.55, Math.min(1.55, y / R)); const v = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]; out.push({ p: [R * v[0], R * v[1], R * v[2]], nrm: v }); }
      }
      return out;
    }
    for (const q of poly) out.push({ p: [q[0] - c.x, q[1] - c.y, +q[2] || 0], nrm: [0, 0, 1] });   // 3.71.0: + each point's depth
    return out;
  }
  /** 3.71.0: a Catmull-Rom curve through 3D points (pctext.js's catmull with z) */
  function catmull3(pts, steps) {
    const P = (pts || []).filter((p) => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]));
    const z = (p) => (isFinite(p[2]) ? +p[2] : 0);
    if (P.length < 3) return P.map((p) => [p[0], p[1], z(p)]);
    const nn = Math.max(2, steps || 12), out = [], cr = (a, b, c, d, t, t2, t3) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < nn; k++) { const t = k / nn, t2 = t * t, t3 = t2 * t; out.push([cr(p0[0], p1[0], p2[0], p3[0], t, t2, t3), cr(p0[1], p1[1], p2[1], p3[1], t, t2, t3), cr(z(p0), z(p1), z(p2), z(p3), t, t2, t3)]); }
    }
    const L = P[P.length - 1]; out.push([L[0], L[1], z(L)]);
    return out;
  }
  /** 3.71.0: a curve path's points with their DEPTH (d3.z[i], px towards you) as a 3D polyline in picture px (the same
   *  direction as pctext.js polyOf - flip / mirror reverse it) | null (no depths, not a curve) */
  function depthPoly(t) {
    const p = t && t.path, d = p && p.d3;
    if (!p || p.kind !== "curve" || !d || !Array.isArray(d.z) || !d.z.some((v) => +v) || !Array.isArray(p.pts) || p.pts.length < 2) return null;
    const TX = PT();
    const out = TX && TX.bezOk(p) ? TX.bezSamples(p.pts.map((q) => [t.x + q[0], t.y + q[1]]), p.bez, !!p.closed).map((q) => [q[0], q[1], zAt(d.z, q[2], q[3], p.pts.length, !!p.closed)])
      : catmull3(p.pts.map((q, i) => [t.x + q[0], t.y + q[1], +d.z[i] || 0]), 16);
    return !!p.flip !== !!p.mirror ? out.reverse() : out;
  }
  /** 3.75.0: the depth between nodes: a smooth (Catmull-Rom) run through the nodes' depths - segment seg at u */
  function zAt(z, seg, u, n, closed) {
    const g = (i) => { const k = closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)); return +(z && z[k]) || 0; };
    const a = g(seg - 1), b = g(seg), c = g(seg + 1), d = g(seg + 2), t2 = u * u, t3 = t2 * u;
    return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  }
  const PT = () => root.PCText || (typeof require === "function" ? (() => { try { return require("./pctext.js"); } catch (e) { return null; } })() : null);
  /** the path with a point every `step` px (its own points kept) */
  function resample(poly, step) {
    const out = [poly[0]];
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1], b = poly[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / step));
      for (let j = 1; j <= k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    return out;
  }
  /** turned: Tilt round the X axis (the top goes away for a positive tilt), then Turn round the upright axis */
  function rotate(v, o) {
    const t = (o.tilt || 0) * Math.PI / 180, y = (o.turn || 0) * Math.PI / 180, ct = Math.cos(t), st = Math.sin(t), cy = Math.cos(y), sy = Math.sin(y);
    const a = [v[0], v[1] * ct - v[2] * st, v[1] * st + v[2] * ct];
    return [a[0] * cy + a[2] * sy, a[1], -a[0] * sy + a[2] * cy];
  }
  /** seen through the lens: f = the camera's distance; 0 lens = no perspective. -> [x, y, scale] (round the middle) */
  function project(v, f) { if (!(f > 0)) return [v[0], v[1], 1]; const s = f / Math.max(f * 0.05, f - v[2]); return [v[0] * s, v[1] * s, s]; }
  function lensDist(o, ext) { return o.lens > 0.5 ? (ext / 2) / Math.tan((o.lens * Math.PI / 180) / 2) + ext / 2 : 0; }
  /**
   * the letters' places on the 3D path: widths (px), opts {offset %, align left | center | right, closed, size (the font
   * px, for the up vector's length)} -> {places, mid, f}
   */
  function places(t, poly, widths, opts) {
    const o = clean(t.path && t.path.d3), op = opts || {};
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, dp = o.shape === "tilt" ? depthPoly(t) : null;
    const C = curve3d(dp || poly, o, mid, widths.reduce((a, w) => a + w, 0));
    // STAND UP (a flat path turned in space): the letters stand on it - their up is the sheet's normal - instead of lying
    // on it; a closed path then runs the other way round, so the side nearest you reads the right way
    const stand = o.shape === "tilt" && o.stand;
    if (stand && op.closed) C.reverse();
    // arc length along the 3D curve (before turning - the letters keep their size on it)
    const len = [0]; for (let i = 1; i < C.length; i++) len.push(len[i - 1] + Math.hypot(...sub(C[i].p, C[i - 1].p)));
    const T = len[len.length - 1] || 1, total = widths.reduce((s, w) => s + w, 0), closed = !!op.closed && o.shape !== "helix";   // a spiral has two ends
    const anchor = (op.offset == null ? 0 : +op.offset) / 100 * T;
    let s = anchor - (op.align === "center" ? total / 2 : op.align === "right" ? total : 0);
    const s0 = s, th = (+op.angle || 0) * Math.PI / 180, nL = widths.length;
    let ext = 0; for (const c of C) ext = Math.max(ext, Math.hypot(c.p[0], c.p[1], c.p[2]));
    const f = lensDist(o, Math.max(1, ext * 2));
    const at = (q) => {
      let qq = closed ? ((q % T) + T) % T : Math.max(0, Math.min(T, q)), lo = 0, hi = len.length - 1;
      while (hi - lo > 1) { const mm = (lo + hi) >> 1; if (len[mm] <= qq) lo = mm; else hi = mm; }
      const seg = len[hi] - len[lo] || 1, u = (qq - len[lo]) / seg, A = C[lo], B = C[hi];
      const tan = norm(sub(B.p, A.p)), nr = [A.nrm[0] + (B.nrm[0] - A.nrm[0]) * u, A.nrm[1] + (B.nrm[1] - A.nrm[1]) * u, A.nrm[2] + (B.nrm[2] - A.nrm[2]) * u];
      const dn = nr[0] * tan[0] + nr[1] * tan[1] + nr[2] * tan[2];          // 3.71.0: square to the curve (a path going into depth)
      return { p: [A.p[0] + (B.p[0] - A.p[0]) * u, A.p[1] + (B.p[1] - A.p[1]) * u, A.p[2] + (B.p[2] - A.p[2]) * u], nrm: norm([nr[0] - dn * tan[0], nr[1] - dn * tan[1], nr[2] - dn * tan[2]]), tan };
    };
    const zs = []; for (const c of C) zs.push(rotate(c.p, o)[2]);
    const zmin = Math.min(...zs), zmax = Math.max(...zs), h = Math.max(1, +op.size || 40) * 0.5;
    const out = [];
    widths.forEach((w, i) => {
      const midS = op.fracs ? op.fracs[i] * T : s + w / 2, on = closed || (midS >= -0.01 && midS <= T + 0.01), k = at(midS);   // 3.76.0: fracs = copies at places of their own (pcrepeat.js)
      const up = stand ? k.nrm : norm(crossV(k.tan, k.nrm));          // the letter's up (canvas y is its down)
      let face = stand ? norm(crossV(k.tan, k.nrm)) : k.nrm;           // which way its face looks: standing - out from the middle
      if (stand && face[0] * k.p[0] + face[1] * k.p[1] + face[2] * k.p[2] < 0) face = [-face[0], -face[1], -face[2]];
      // 3.75.0: Angle - the letter turned on its spot (round its face's normal); Twist - round the path's direction, 0 at the
      // first letter -> twist at the last (a ribbon)
      let Xv = k.tan, Dv = [-up[0], -up[1], -up[2]];
      if (th) { const c = Math.cos(th), sn = Math.sin(th); const X2 = [c * Xv[0] + sn * Dv[0], c * Xv[1] + sn * Dv[1], c * Xv[2] + sn * Dv[2]]; Dv = [-sn * Xv[0] + c * Dv[0], -sn * Xv[1] + c * Dv[1], -sn * Xv[2] + c * Dv[2]]; Xv = X2; }
      const ph = (+op.twist || 0) * Math.PI / 180 * (nL > 1 ? i / (nL - 1) : 1);
      if (ph) { Xv = spin(Xv, k.tan, ph); Dv = spin(Dv, k.tan, ph); face = spin(face, k.tan, ph); }
      const P = rotate(k.p, o), Tn = rotate(Xv, o), U = rotate([-Dv[0], -Dv[1], -Dv[2]], o), N = rotate(face, o);
      const p0 = project(P, f), pa = project([P[0] + Tn[0] * h, P[1] + Tn[1] * h, P[2] + Tn[2] * h], f), pd = project([P[0] - U[0] * h, P[1] - U[1] * h, P[2] - U[2] * h], f);
      const m = [(pa[0] - p0[0]) / h, (pa[1] - p0[1]) / h, (pd[0] - p0[0]) / h, (pd[1] - p0[1]) / h];
      const facing = N[2] >= 0, far = zmax > zmin ? (zmax - P[2]) / (zmax - zmin) : 0;
      let alpha = 1 - (o.fade / 100) * far;
      if (!facing) { if (o.back === "hide") alpha = 0; else if (o.back === "fade") alpha *= 0.35; }
      out.push({ i, x: mid.x + p0[0], y: mid.y + p0[1], a: Math.atan2(m[1], m[0]), w, m, k: p0[2], on: on && alpha > 0.01, z: P[2], alpha: Math.max(0, Math.min(1, alpha)), facing });
      s += w;
    });
    return { places: out, mid, f, T, s0 };
  }
  /** 3.71.0: where a curve path's control points are seen (picture px) - the canvas handles. poly = pctext.js polyOf(t) */
  function handles(t, poly) {
    const o = clean(t.path && t.path.d3), p = t.path; if (!p || p.kind !== "curve" || !Array.isArray(p.pts) || !poly || !poly.length) return [];
    if (!o.on) return p.pts.map((q, i) => ({ i, x: t.x + q[0], y: t.y + q[1], bx: t.x + q[0], by: t.y + q[1], z: 0 }));   // 3.84.0: a flat path - its nodes where they are
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, dp = depthPoly(t), C = curve3d(dp || poly, o, mid, 0);
    let ext = 0; for (const c of C) ext = Math.max(ext, Math.hypot(c.p[0], c.p[1], c.p[2]));
    const f = lensDist(o, Math.max(1, ext * 2)), z = Array.isArray(o.z) ? o.z : [];
    return p.pts.map((q, i) => { const P = rotate([t.x + q[0] - mid.x, t.y + q[1] - mid.y, +z[i] || 0], o), s0 = project(P, f), base = project(rotate([t.x + q[0] - mid.x, t.y + q[1] - mid.y, 0], o), f);
      return { i, x: mid.x + s0[0], y: mid.y + s0[1], bx: mid.x + base[0], by: mid.y + base[1], z: +z[i] || 0 }; });
  }
  /** 3.75.0: the place on a curve path nearest (x, y) as it is SEEN (t = the text with the view's turn / tilt; poly =
   *  pctext.js polyOf(t)) -> {seg, u, at: [x, y, z] (relative to the text's x / y), d} | null (a spiral: its drawing is not
   *  the path). For adding a node there (pctext.js insertNode). */
  function segHit(t, poly, x, y) {
    let best = null;
    for (const q of seen(t, poly)) { const d = Math.hypot(q.x - x, q.y - y); if (!best || d < best.d) best = { seg: q.seg, u: q.u, at: q.at, d }; }
    return best;
  }
  /** 3.84.0: a curve path AS IT IS SEEN - in 3D through its own pose (t.path.d3 on: its shape, turn, tilt, lens, depths), else
   *  flat: [{x, y (picture px), seg, u, at: [x, y, z] (relative to t.x / y)}] in order along it | [] (a spiral: its drawing is
   *  not the path). The path drawn where the text really sits on it (Tim: "move the path to conform with the settings") */
  function seen(t, poly) {
    const o = clean(t.path && t.path.d3), p = t.path, TX = PT();
    if (!p || p.kind !== "curve" || !Array.isArray(p.pts) || p.pts.length < 2 || !poly || !poly.length || (o.on && o.shape === "helix")) return [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, dp = o.shape === "tilt" ? depthPoly(t) : null, C = curve3d(dp || poly, o, mid, 0);
    let ext = 0; for (const c of C) ext = Math.max(ext, Math.hypot(c.p[0], c.p[1], c.p[2]));
    const f = lensDist(o, Math.max(1, ext * 2)), n = p.pts.length, abs = p.pts.map((q) => [t.x + q[0], t.y + q[1]]);
    const bz = TX && TX.bezOk(p), closed = bz && !!p.closed;
    const samples = bz ? TX.bezSamples(abs, p.bez, closed) : (() => { const out = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 16; k++) { const c = catmullAt(abs, i, k / 16); out.push([c[0], c[1], i, k / 16]); } out.push([abs[n - 1][0], abs[n - 1][1], n - 1, 0]); return out; })();
    const W = Math.max(1, x1 - x0), R = (o.wrap / 100 * 2 * Math.PI) > 0 ? W / (o.wrap / 100 * 2 * Math.PI) : W;
    const map = (q, z) => {
      if (o.shape === "cylinder") { const lon = (q[0] - mid.x) / R; return [R * Math.sin(lon), q[1] - mid.y, R * Math.cos(lon)]; }
      if (o.shape === "sphere") { const lon = (q[0] - mid.x) / R, lat = Math.max(-1.55, Math.min(1.55, (q[1] - mid.y) / R)); return [R * Math.cos(lat) * Math.sin(lon), R * Math.sin(lat), R * Math.cos(lat) * Math.cos(lon)]; }
      return [q[0] - mid.x, q[1] - mid.y, z];
    };
    const out = [];
    for (const q of samples) {
      const z = o.shape === "tilt" ? zAt(o.z, q[2], q[3], n, closed) : 0, last = closed ? n - 1 : n - 2, sg = Math.min(q[2], last), u = q[2] > last ? 1 : q[3];
      let X = q[0], Y = q[1];
      if (o.on) { const s0 = project(rotate(map(q, z), o), f); X = mid.x + s0[0]; Y = mid.y + s0[1]; }
      out.push({ x: X, y: Y, seg: sg, u, at: [q[0] - t.x, q[1] - t.y, o.on ? z : 0] });
    }
    return out;
  }
  /** a smooth line's point in segment i at u (pctext.js catmull, one point) */
  function catmullAt(P, i, u) {
    const n = P.length, p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[Math.min(n - 1, i + 1)], p3 = P[Math.min(n - 1, i + 2)], t2 = u * u, t3 = t2 * u;
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
  }
  /** 3.76.0: a Pen path / shape outline ({subs: [{pts: [{x, y, ix, iy, ox, oy}], closed}]}) as a "text" of no words whose
   *  path is the first sub-path's own nodes - so a layer pattern on the path (pcrepeat.js) goes into 3D like a text does */
  function vtOfPath(path, d3) {
    const sb = ((path && path.subs) || []).find((x) => x && Array.isArray(x.pts) && x.pts.length >= 2); if (!sb) return null;
    const f = (v, d) => (isFinite(v) ? +v : d);
    return { x: 0, y: 0, str: "", size: 40, path: { kind: "curve", pts: sb.pts.map((q) => [q.x, q.y]), closed: !!sb.closed, d3: d3 || {},
      bez: sb.pts.map((q) => ({ ix: f(q.ix, q.x) - q.x, iy: f(q.iy, q.y) - q.y, ox: f(q.ox, q.x) - q.x, oy: f(q.oy, q.y) - q.y })) } };
  }
  const pure = { seen, vtOfPath, segHit, catmullAt, zAt, SHAPES, BACKS, clean, curve3d, rotate, project, lensDist, places, catmull3, depthPoly, handles };
  if (!root.document) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ Properties ▸ 🧊 3D path ================================ */
  function install(E) {
    const doc = root.document;
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    let openWanted = null;
    const isText = (A) => !!(A && A.type === "text" && A.text && A.text.path && (A.text.path.kind === "curve" || A.text.path.kind === "circle"));
    // 3.76.0: a LAYER (a shape, a picture, a text as a picture …) put on a path is a pattern along it (pcrepeat.js L.repeat,
    // Path / To path) - its 3D settings are L.repeat.o.d3, its path the source path's own nodes (vtOfPath)
    const isPat = (A) => !!(A && A.repeat && A.repeat.o && (A.repeat.o.type === "path" || A.repeat.o.type === "topath") && E.repeat && E.repeat.pathOf);
    const onPath = (A) => isText(A) || (isPat(A) && !!vtOf(A));
    const srcOf = (A) => E.S.layers.find((l) => l.id === A.repeat.src) || null;
    /** the "text" whose path is drawn in 3D: a text's own; a pattern's - its path's nodes, no words */
    function vtOf(A) { if (isText(A)) return A.text; if (!isPat(A)) return null; return vtOfPath(E.repeat.pathOf(A.repeat.path), A.repeat.o.d3); }
    const d3Of = (A) => clean(isText(A) ? A.text.path.d3 : A.repeat.o.d3);
    /** a pattern drawn again with other settings - its layer's pixels and settings (no undo step: inside liveSet / structOp) */
    function patDraw(A, o2) { const src = srcOf(A); if (!src) return false; const res = E.repeat.render(src, A.repeat.path, o2); if (res.error) return false; const g = A.canvas.getContext("2d"); g.clearRect(0, 0, A.canvas.width, A.canvas.height); g.drawImage(res.canvas, 0, 0); A.ver = (A.ver || 0) + 1; A.repeat.o = root.PCRepeat ? root.PCRepeat.clean(o2) : o2; return true; }
    function set(A, label, patch) {
      if (isText(A)) E.setLayer(A, label, (x) => { x.text.path.d3 = Object.assign(clean(x.text.path.d3), patch); });
      else if (isPat(A)) { const src = srcOf(A); if (!src) return say("the pattern's original layer is gone"); E.repeat.make(src, A.repeat.path, Object.assign({}, A.repeat.o, { d3: Object.assign(clean(A.repeat.o.d3), patch) }), A); }
      if (E.ui.props) E.ui.props();
    }
    /** 3.76.0 (Tim: "move 3d path options to path properties (3d path will be able to take shapes, layers, images)"): the
        🧊 3D path settings as a section of the PATH's properties - ↝ On the path (pconpath.js puts it in, for a text and for
        a layer on a path); a text round a circle (no On the path) gets it on its own */
    function section(A) {
      if (!onPath(A)) return null;
      const o = d3Of(A), $ = (id) => doc.getElementById(id), txt = isText(A), what = txt ? "letters" : "copies";
      const num = (id, v, lo, hi, w, tip) => `<input type="number" id="${id}" min="${lo}" max="${hi}" step="any" value="${Math.round((+v || 0) * 100) / 100}" style="width:${w}px" title="${esc(tip)}">`;
      const d = doc.createElement("details"); d.id = "pp3dPath"; d.style.marginTop = "6px"; d.open = openWanted == null ? o.on : openWanted;
      const more = o.shape === "helix" ? `<span>Turns</span>${num("pp3N", o.turns, 0, 20, 46, "How many times round - 0 = as many as the words need")}<span>Height</span>${num("pp3H", o.height, 0, 20000, 56, "The spiral's height (px) - 0 = from the path")}<span>Radius</span>${num("pp3R", o.radius, 0, 20000, 56, "The spiral's radius (px) - 0 = half the path's width")}`
        : o.shape === "tilt" ? "" : `<span title="How much of the way round the path's width goes">Wrap</span>${num("pp3W", o.wrap, 5, 100, 46, "Wrap (%)")}<span>%</span>`;
      d.innerHTML = `<summary style="cursor:pointer" title="The path lifted into 3D - turned, tilted, seen in perspective - and whatever is on it with it"><b>🧊 3D path</b> <span style="color:var(--pc-dim)">${o.on ? esc((SHAPES.find(([v]) => v === o.shape) || SHAPES[0])[1]) : "off"}</span></summary>
        <div class="kxrow"><label><input type="checkbox" id="pp3On"${o.on ? " checked" : ""}> 3D</label><select id="pp3S" title="How the path goes into 3D">${SHAPES.map(([v, l]) => `<option value="${v}"${v === o.shape ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="kxrow"><span>Turn</span>${num("pp3T", o.turn, -180, 180, 50, "Turn round the upright axis (°)")}<span>Tilt</span>${num("pp3I", o.tilt, -180, 180, 50, "Tilt - the top away from you (°)")}<span>Lens</span>${num("pp3L", o.lens, 0, 120, 44, "The lens angle (°): 0 = no perspective, more = stronger")}</div>
        ${more ? `<div class="kxrow">${more}</div>` : ""}
        ${o.shape === "tilt" ? `<div class="kxrow"><label title="The ${what} stand up on the path (a crown, an orbit) instead of lying on it"><input type="checkbox" id="pp3U"${o.stand ? " checked" : ""}> ${txt ? "Letters" : "Copies"} stand up</label></div>` : ""}
        <div class="kxrow"><button class="ghost" id="pp3Edit" title="The picture becomes the path's 3D view: orbit it, a view cube for Front / Top / Left …, move its points (also: right-click ▸ 🧊 Orbit the Path)">🧊 Orbit / shape it</button><label title="While orbiting: the other layers behind the path - off = the path alone"><input type="checkbox" id="pp3Oth"${showOthers ? " checked" : ""}> Show the other layers</label>${o.z.some((v) => v) ? `<span style="color:var(--pc-dim)">${o.z.filter((v) => v).length} point(s) in depth</span>` : ""}</div>
        <div class="kxrow"><span>Back</span><select id="pp3B" title="The ${what} whose face turns away from you">${BACKS.map(([v, l]) => `<option value="${v}"${v === o.back ? " selected" : ""}>${l}</option>`).join("")}</select>
          <span title="The far side dimmer">Fade far side</span>${num("pp3F", o.fade, 0, 100, 44, "Fade (%)")}<span>%</span></div>`;
      d.addEventListener("toggle", () => { openWanted = d.open; });
      const q = (id) => d.querySelector("#" + id);
      q("pp3On").onchange = () => set(A, q("pp3On").checked ? "3D path on" : "3D path off", { on: q("pp3On").checked });
      q("pp3S").onchange = () => set(A, "3D path shape", { shape: q("pp3S").value, on: true });
      for (const [id, k] of [["pp3T", "turn"], ["pp3I", "tilt"], ["pp3L", "lens"], ["pp3W", "wrap"], ["pp3N", "turns"], ["pp3H", "height"], ["pp3R", "radius"], ["pp3F", "fade"]]) if (q(id)) q(id).onchange = () => set(A, "3D path", { [k]: +q(id).value });
      q("pp3B").onchange = () => set(A, "3D path back", { back: q("pp3B").value });
      q("pp3Edit").onclick = () => editStart(A);
      q("pp3Oth").onchange = () => setOthers(q("pp3Oth").checked);
      if (q("pp3U")) q("pp3U").onchange = () => set(A, "3D path: " + what + " stand up", { stand: q("pp3U").checked });
      return d;
    }
    E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
      // a text round a circle has no ↝ On the path section: its 3D path stands on its own (the others are in On the path)
      if (isText(A) && A.text.path.kind === "circle") { const d = section(A); if (d) box.appendChild(d); }
    }]);
    /* ---- 3.71.0 / 3.73.0: 🧊 ORBIT - the picture becomes the path's 3D view (Tim: "just have 1 viewport, the rotatable view
       cube will quickly select a view when clicked, add a checkbox to properties to other visible layers so the path can be
       isolated or shown in the composition. and user can right click when a path is selected with orbit in context menu").
       The VIEW (its own Turn / Tilt) is only a way of looking: the text's pose in the picture changes only with 📷 Use this
       view. Drag a point's handle = move it in the plane you look at (the Sketcher's way; Alt+drag = nearer / further);
       drag elsewhere or on the cube = orbit; click a cube face = that view. Show the other layers (Properties ▸ 🧊 3D path
       and the bar): off = the path alone on a plain ground. */
    const S = E.S, say = (x) => (E.say ? E.say(x) : null);
    let ed = null;                       // {A, prevTool, drag, view {turn, tilt}, vis}
    let showOthers = true;
    try { const v = root.localStorage && root.localStorage.getItem("ie.path3d.others"); if (v === "0") showOthers = false; } catch (e) { /* fine */ }
    const setOthers = (on) => { showOthers = !!on; try { root.localStorage.setItem("ie.path3d.others", on ? "1" : "0"); } catch (e) { /* fine */ } E.drawOverlay(); };
    const curA = () => (ed ? E.S.layers.find((l) => l.id === ed.A) : null);
    const VIEWS = [["front", "Front", 0, 0], ["back", "Back", 180, 0], ["left", "Left", 90, 0], ["right", "Right", -90, 0], ["top", "Top", 0, -90], ["bottom", "Bottom", 0, 90]];
    const viewName = (v) => (VIEWS.find(([, , t, i]) => Math.abs(t - v.turn) < 0.5 && Math.abs(i - v.tilt) < 0.5) || [""])[0];
    /** the text as the view sees it (the view's Turn / Tilt instead of its own pose) */
    const tView = (t) => Object.assign({}, t, { path: Object.assign({}, t.path, { d3: Object.assign(clean(t.path.d3), { on: true, turn: ed.view.turn, tilt: ed.view.tilt }) }) });
    function editStart(A) {
      A = A || E.layer();
      if (!onPath(A)) return say("🧊 pick a text or a layer on a path first");
      if (ed) editStop();
      if (!d3Of(A).on) set(A, "3D path on", { on: true });
      const o = d3Of(A);
      ed = { A: A.id, prevTool: S.tool, drag: null, view: { turn: o.turn, tilt: o.tilt }, vis: A.visible !== false };
      A.visible = false; E.renderSoon();                       // the view draws it (see the overlay) - put back on leaving
      if (E.setTool) E.setTool("path3d");
      say("🧊 orbit: drag to turn the view, click a face of the cube for that view · drag a point to move it in the plane you see (Alt = nearer / further) · Enter / Esc when done");
    }
    function editStop() {
      const e = ed; ed = null; if (!e) return;
      const A = E.S.layers.find((l) => l.id === e.A); if (A) A.visible = e.vis;
      if (E.setTool && S.tool === "path3d") E.setTool(e.prevTool && e.prevTool !== "path3d" ? e.prevTool : "move");
      if (E.ui.props) E.ui.props(); E.renderSoon(); E.drawOverlay();
    }
    const handlesOf = (A) => { const TX = root.PCText, vt = vtOf(A); return vt && TX && TX.polyOf && ed ? handles(tView(vt), TX.polyOf(vt)) : []; };
    /** the view cube: its faces seen through the view, in picture px (top right of the picture) */
    function cubeFaces() { return cubeFacesOf(ed.view); }
    /** 3.84.0: the view cube for any pose (a 3D path's own, on the canvas) */
    function cubeFacesOf(view) {
      const z = S.zoom || 1, size = 46 / z, cx = S.w - 70 / z, cy = 70 / z, o = { turn: view.turn, tilt: view.tilt };
      const F = [["FRONT", [0, 0, 1], "front"], ["BACK", [0, 0, -1], "back"], ["RIGHT", [1, 0, 0], "right"], ["LEFT", [-1, 0, 0], "left"], ["TOP", [0, -1, 0], "top"], ["BOTTOM", [0, 1, 0], "bottom"]];
      return F.map(([label, nrm, id]) => {
        const ax = nrm[0] ? [0, 0, 1] : [1, 0, 0], ay = nrm[1] ? [0, 0, 1] : [0, 1, 0];
        const corner = (a, b) => rotate([nrm[0] + ax[0] * a + ay[0] * b, nrm[1] + ax[1] * a + ay[1] * b, nrm[2] + ax[2] * a + ay[2] * b], o);
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = corner(a, b); return [cx + p[0] * size / 2, cy + p[1] * size / 2]; });
        const n = rotate(nrm, o), c = rotate(nrm, o);
        return { id, label, pts, depth: c[2], facing: n[2] > 0.02, cx: cx + c[0] * size / 2, cy: cy + c[1] * size / 2 };
      }).sort((a, b) => a.depth - b.depth);
    }
    const inPoly = (pts, x, y) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); s += c > 0 ? 1 : c < 0 ? -1 : 0; } return Math.abs(s) === pts.length; };
    function setView(v) { if (!ed) return; ed.view = { turn: Math.max(-180, Math.min(180, v.turn)), tilt: Math.max(-180, Math.min(180, v.tilt)) }; E.renderOptions(); E.drawOverlay(); }
    /** a screen move (picture px) as a move of the path's own 3D frame (the view undone) */
    const unview = (d) => rotate(rotate(d, { turn: -ed.view.turn, tilt: 0 }), { turn: 0, tilt: -ed.view.tilt });
    E.tools.path3d = {
      id: "path3d", name: "Orbit", cursor: "grab",
      options() {
        if (!ed) return "";
        const vn = viewName(ed.view);
        return `<b>🧊 Orbit</b><select id="p3View" title="Look from">${VIEWS.map(([id, l]) => `<option value="${id}"${id === vn ? " selected" : ""}>${l}</option>`).join("")}<option value=""${vn ? "" : " selected"}>Custom</option></select>`
          + `<label title="The other layers behind the path - off: the path alone"><input type="checkbox" id="p3Others"${showOthers ? " checked" : ""}> Show the other layers</label>`
          + `<button class="ghost" id="p3Use" title="Turn the text in the picture to this view (one undo step)">📷 Use this view</button><button class="ghost" id="p3Flat" title="Every point back to depth 0">⟲ Flat</button>`
          + `<span style="color:var(--pc-dim)">drag = orbit · a point = move it (Alt = depth)</span><span style="flex:1"></span><button class="ghost" id="p3Done" title="Enter / Esc">✔ Done</button>`;
      },
      bindOptions(o) {
        const q = (id) => o.querySelector("#" + id); if (!q("p3Done")) return;
        q("p3Done").onclick = () => editStop();
        q("p3View").onchange = () => { const v = VIEWS.find(([id]) => id === q("p3View").value); if (v) setView({ turn: v[2], tilt: v[3] }); };
        q("p3Others").onchange = () => setOthers(q("p3Others").checked);
        q("p3Use").onclick = () => { const A = curA(); if (A) { set(A, "3D path: turned to the view", { turn: ed.view.turn, tilt: ed.view.tilt }); L_hidden(A); say("📷 " + (isText(A) ? "the text" : "the pattern") + " is turned to this view"); } };
        q("p3Flat").onclick = () => { const A = curA(); if (A) { set(A, "3D path: flat", { z: [] }); L_hidden(A); } E.drawOverlay(); };
      },
      down(e, x, y) {
        const A = curA(); if (!A) { editStop(); return false; }
        const hitFace = cubeFaces().reverse().find((f) => f.facing && inPoly(f.pts, x, y));
        if (hitFace) { ed.drag = { kind: "cube", face: hitFace.id, x0: e.clientX, y0: e.clientY, view: Object.assign({}, ed.view), moved: false }; return true; }
        const vt = vtOf(A), r = 10 / (S.zoom || 1), h = vt && vt.path.kind === "curve" ? handlesOf(A).find((k) => Math.hypot(k.x - x, k.y - y) <= r) : null;
        // a layer on a path: its nodes are the path's own (shared) - dragging one sets its DEPTH (move the path with the Pen)
        if (h) { const o = d3Of(A); ed.drag = { kind: e.altKey || !isText(A) ? "z" : "move", i: h.i, x0: e.clientX, y0: e.clientY, z0: h.z, pts0: vt.path.pts.map((p) => p.slice()), zs0: o.z.slice(), n: vt.path.pts.length, flat: o.shape === "tilt" }; return true; }
        ed.drag = { kind: "orbit", x0: e.clientX, y0: e.clientY, view: Object.assign({}, ed.view) };
        return true;
      },
      /** 3.75.0: a DOUBLE-CLICK on the path adds a node there (the shape kept) */
      dblclick(e, x, y) {
        const A = curA(), TX = root.PCText; if (!A || !TX) return;
        if (!isText(A)) { say("🧊 a layer on a path uses the path's own nodes - add one with the Pen (on the path itself)"); return; }
        if (A.text.path.kind !== "curve") return;
        const hit = segHit(tView(A.text), TX.polyOf(tView(A.text)), x, y);
        if (!hit || hit.d > 10 / (S.zoom || 1)) { say("🧊 double-click ON the path to add a node"); return; }
        let k = -1; E.setLayer(A, "3D path: a node added", (L) => { L.text.path.d3 = clean(L.text.path.d3); k = TX.insertNode(L.text.path, hit.seg, hit.u, hit.at); });
        L_hidden(A); E.drawOverlay(); say(`🧊 node ${k + 1} added - ${A.text.path.pts.length} nodes`);
      },
      move(e) {
        const A = curA(), d = ed && ed.drag; if (!A || !d) return;
        const dx = (e.clientX - d.x0) / (S.zoom || 1), dy = (e.clientY - d.y0) / (S.zoom || 1);
        if (d.kind === "orbit" || d.kind === "cube") { if (d.kind === "cube" && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 3) d.moved = true; setView({ turn: d.view.turn + (e.clientX - d.x0) * 0.4, tilt: d.view.tilt + (e.clientY - d.y0) * 0.4 }); return; }
        if (!isText(A)) {                     // a pattern: drawn again with the depth while dragging (one undo step when let go)
          const z = d.zs0.slice(); while (z.length < d.n) z.push(0); z[d.i] = Math.round((d.z0 - dy * 1.5) * 10) / 10;
          E.liveSet(A, (L) => { patDraw(L, Object.assign({}, L.repeat.o, { d3: Object.assign(clean(L.repeat.o.d3), { z }) })); }); L_hidden(A); return;
        }
        E.liveSet(A, (L) => {
          const p = L.text.path, d3 = p.d3 = clean(p.d3), z = d.zs0.slice(); while (z.length < d.n) z.push(0);
          if (d.kind === "z") z[d.i] = Math.round((d.z0 - dy * 1.5) * 10) / 10;
          else { const m = unview([dx, dy, 0]); p.pts = d.pts0.map((q, i) => (i === d.i ? [Math.round((q[0] + m[0]) * 10) / 10, Math.round((q[1] + m[1]) * 10) / 10] : q.slice())); if (d.flat) z[d.i] = Math.round(((+d.zs0[d.i] || 0) + m[2]) * 10) / 10; }
          d3.z = z;
        });
        L_hidden(A);
      },
      up() {
        const d = ed && ed.drag; if (!d) return; ed.drag = null;
        if (d.kind === "cube") { if (!d.moved) { const v = VIEWS.find(([id]) => id === d.face); if (v) setView({ turn: v[2], tilt: v[3] }); } return; }
        if (d.kind === "orbit") { E.renderOptions(); return; }
        const A = curA();
        if (A && !isText(A)) {               // a pattern: the drag's last depths made one whole step (its pixels come back on undo too)
          const z = clean(A.repeat.o.d3).z; if (E.cancelLive) E.cancelLive(); const B = curA(); if (B) patDraw(B, B.repeat.o); set(B || A, "3D path: a point's depth", { z }); L_hidden(curA()); E.drawOverlay(); return;
        }
        E.commitLive(d.kind === "z" ? "3D path: a point's depth" : "3D path: a point moved"); L_hidden(curA()); E.drawOverlay();
      },
      key(e) { if (!ed) return false; if (e.key === "Escape" || e.key === "Enter") { editStop(); return true; } return false; },
      leave() { if (ed) { const e = ed; ed = null; const A = E.S.layers.find((l) => l.id === e.A); if (A) A.visible = e.vis; E.renderSoon(); } },
    };
    const L_hidden = (A) => { if (A && ed && A.id === ed.A && A.visible !== false) { A.visible = false; E.renderSoon(); } };   // liveSet's undo record may show it again
    E.overlayHooks.push((g, px) => {
      if (!ed || S.tool !== "path3d") return;
      const A = curA(); if (!A) return;
      if (!showOthers) { g.fillStyle = "#f2f2f2"; g.fillRect(0, 0, S.w, S.h); }
      const TX = root.PCText;
      if (isText(A)) { if (TX && TX.draw) { g.save(); g.globalAlpha *= A.opacity == null ? 1 : A.opacity; TX.draw(g, tView(A.text)); g.restore(); } }
      else {                               // a pattern: drawn through the view (its own pose kept)
        const src = srcOf(A), res = src ? E.repeat.render(src, A.repeat.path, Object.assign({}, A.repeat.o, { d3: Object.assign(d3Of(A), { on: true, turn: ed.view.turn, tilt: ed.view.tilt }) })) : null;
        if (res && res.canvas) { g.save(); g.globalAlpha *= A.opacity == null ? 1 : A.opacity; g.drawImage(res.canvas, 0, 0); g.restore(); }
      }
      // the points' handles (a dashed line to where each would be flat)
      for (const h of handlesOf(A)) {
        g.strokeStyle = "rgba(38,128,235,.6)"; g.lineWidth = px; g.setLineDash([3 * px, 3 * px]); g.beginPath(); g.moveTo(h.bx, h.by); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]);
        g.fillStyle = h.z > 0 ? "#ff8a00" : h.z < 0 ? "#2680eb" : "#fff"; g.strokeStyle = "#1a1a1a"; g.lineWidth = 1.5 * px;
        g.beginPath(); g.arc(h.x, h.y, 6 * px, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      // the view cube
      for (const f of cubeFaces()) {
        if (!f.facing) continue;
        g.beginPath(); f.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
        g.fillStyle = viewName(ed.view) === f.id ? "rgba(255,138,0,.92)" : "rgba(235,238,245,.92)"; g.fill(); g.strokeStyle = "#555"; g.lineWidth = px; g.stroke();
        g.fillStyle = "#222"; g.font = `bold ${9 * px}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(f.label, f.cx, f.cy);
      }
    });
    /* ---- 3.84.0 (Tim: "when a layer is added to a path even in 3d mode, show the path unless it is turned off in paths layer,
       move the path to conform with the settings for an accurate representation of the text on the path. allow user to add
       nodes and edit the path even in 3d mode. when a path is 3d show the top right cube and double click on the path will
       go into orbit mode"): every text / layer on a path shows its path AS IT SEES IT (seen - in 3D through its own pose),
       unless that path's 👁 is off (Paths tab) or ☐ Hide paths; the picked text's nodes are dragged on the canvas (in the
       plane you see), Alt+click on its path adds one; a 3D path shows the view cube (a face = that pose); a double-click on
       the path = 🧊 Orbit */
    const sameRef = (a, b) => !!a && !!b && a.k === b.k && (a.id || 0) === (b.id || 0);
    const refOfL = (L) => (isText(L) ? L.text.path.src || null : isPat(L) ? L.repeat.path : null);
    function pathOff(ref) {
      if (E.pathsHidden && E.pathsHidden()) return true;
      if (!ref) return false;
      if (ref.k === "work") return !!(S.work && S.work.hidden);
      if (ref.k === "saved") { const e = (S.paths || []).find((x) => x.id === ref.id); return !!(e && e.hidden); }
      return false;
    }
    /** the path of a text / a layer on a path as it sees it -> {pts: [{x, y, seg, u, at}], closed, t, poly} | null */
    function seenOf(L) {
      const TX = root.PCText; if (!TX || !TX.polyOf) return null;
      const t = vtOf(L); if (!t || !t.path || t.path.kind !== "curve") return null;
      const poly = TX.polyOf(t); if (!poly || !poly.length) return null;
      const pts = seen(t, poly); return pts.length ? { pts, closed: !!t.path.closed, t, poly } : null;
    }
    const shown = () => S.layers.filter((L) => L.visible !== false && onPath(L) && !pathOff(refOfL(L)));
    /** a path some VISIBLE 3D object is on (pcpen.js leaves its flat line out - this draws it as it is seen) */
    const conformed = (ref) => S.layers.some((L) => L.visible !== false && onPath(L) && d3Of(L).on && sameRef(refOfL(L), ref));
    const unposeOf = (o) => (d) => rotate(rotate(d, { turn: -o.turn, tilt: 0 }), { turn: 0, tilt: -o.tilt });
    E.overlayHooks.push((g, px) => {
      if (!S.w || ed || S.tool === "path3d" || (E.vanish && E.vanish.state && E.vanish.state())) return;
      const A = E.layer();
      for (const L of shown()) {
        const sv = seenOf(L); if (!sv) continue;
        const act = L === A;
        g.save(); g.lineWidth = (act ? 1.5 : 1) * px; g.strokeStyle = act ? "rgba(38,128,235,.95)" : "rgba(38,128,235,.6)"; g.setLineDash(d3Of(L).on ? [] : [5 * px, 3 * px]);
        g.beginPath(); sv.pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); if (sv.closed) g.closePath(); g.stroke(); g.restore();
        if (act && isText(L) && ["move", "none"].includes(S.tool)) for (const h of handles(L.text, sv.poly)) {
          const r = 3.5 * px; g.fillStyle = "#fff"; g.strokeStyle = "#2680eb"; g.lineWidth = px; g.fillRect(h.x - r, h.y - r, 2 * r, 2 * r); g.strokeRect(h.x - r, h.y - r, 2 * r, 2 * r);
        }
      }
      if (A && onPath(A) && d3Of(A).on && ["move", "none"].includes(S.tool)) {             // a 3D path: the view cube (its own pose)
        const o = d3Of(A), vn = viewName(o);
        for (const f of cubeFacesOf(o)) {
          if (!f.facing) continue;
          g.beginPath(); f.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
          g.fillStyle = vn === f.id ? "rgba(255,138,0,.92)" : "rgba(235,238,245,.88)"; g.fill(); g.strokeStyle = "#555"; g.lineWidth = px; g.stroke();
          g.fillStyle = "#222"; g.font = `bold ${9 * px}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(f.label, f.cx, f.cy);
        }
      }
    });
    /** the Move tool's press on the active layer (pconpath.js asks first): the cube, a node, Alt+click = a node added -> a
     *  drag handler {move, up} | null */
    E.path3dPress = (e, x, y, A) => {
      if (!A || !onPath(A) || ed || pathOff(refOfL(A))) return null;
      const o = d3Of(A);
      if (o.on) {
        const hit = cubeFacesOf(o).reverse().find((f) => f.facing && inPoly(f.pts, x, y));
        if (hit) return { move() { /* a click */ }, up() { const v = VIEWS.find(([id]) => id === hit.id); if (v) { set(A, "3D path: " + v[1] + " view", { turn: v[2], tilt: v[3] }); say(`🧊 ${A.name} seen from the ${v[1].toLowerCase()} - double-click its path to orbit`); } E.drawOverlay(); } };
      }
      if (!isText(A) || A.text.path.kind !== "curve") return null;
      const sv = seenOf(A); if (!sv) return null;
      const r = 8 / (S.zoom || 1), h = handles(A.text, sv.poly).find((k) => Math.hypot(k.x - x, k.y - y) <= r);
      if (h) {
        const d = { x0: e.clientX, y0: e.clientY, pts0: A.text.path.pts.map((q) => q.slice()), zs0: o.z.slice(), n: A.text.path.pts.length, i: h.i, moved: false };
        const un = o.on ? unposeOf(o) : (v) => v;
        say(`node ${h.i + 1} - drag it${o.on ? " (in the plane you see)" : ""}`);
        return {
          move(ev) {
            const dx = (ev.clientX - d.x0) / (S.zoom || 1), dy = (ev.clientY - d.y0) / (S.zoom || 1); if (Math.hypot(dx, dy) < 0.5 && !d.moved) return; d.moved = true;
            const m = un([dx, dy, 0]);
            E.liveSet(A, (L) => {
              const p = L.text.path; p.pts = d.pts0.map((q, i) => (i === d.i ? [Math.round((q[0] + m[0]) * 10) / 10, Math.round((q[1] + m[1]) * 10) / 10] : q.slice()));
              if (o.on && o.shape === "tilt" && Math.abs(m[2]) > 0.01) { const z = d.zs0.slice(); while (z.length < d.n) z.push(0); z[d.i] = Math.round(((+d.zs0[d.i] || 0) + m[2]) * 10) / 10; p.d3 = Object.assign(clean(p.d3), { z }); }
            });
          },
          up() { if (d.moved) E.commitLive("path: a node moved"); E.drawOverlay(); },
        };
      }
      if (e.altKey) {
        const hit = segHit(A.text, sv.poly, x, y);
        if (hit && hit.d <= r) {
          const TX = root.PCText; let k = -1;
          E.setLayer(A, "path: a node added", (L) => { if (o.on) L.text.path.d3 = clean(L.text.path.d3); k = TX.insertNode(L.text.path, hit.seg, hit.u, hit.at); });
          say(`node ${k + 1} added - ${A.text.path.pts.length} nodes`); E.drawOverlay();
          return { move() { /* added */ }, up() { /* done */ } };
        }
      }
      return null;
    };
    /** a double-click on a 3D path (the active layer's, else any shown) = 🧊 Orbit -> true when it went in (pctools.js asks
     *  first - a double-click inside a text would edit it) */
    E.path3dDbl = (e, x, y) => {
      if (ed || !["move", "none"].includes(S.tool)) return false;
      const r = 9 / (S.zoom || 1), A = E.layer(), cand = (A && onPath(A) ? [A] : []).concat(shown().filter((L) => L !== A));
      for (const L of cand) {
        if (!d3Of(L).on || pathOff(refOfL(L))) continue;
        const sv = seenOf(L); if (!sv) continue;
        if (sv.pts.some((q) => Math.hypot(q.x - x, q.y - y) <= r)) { if (L !== A) E.setActive(S.layers.indexOf(L)); editStart(L); return true; }
      }
      return false;
    };
    { const base = E.pathDbl; E.pathDbl = function (e, x, y) { return E.path3dDbl(e, x, y) || (base ? base.apply(this, arguments) : false); }; }
    /** is a press at (x, y) one this module takes (the cube, a node, Alt on the path)? - pcselhl.js / pchandles.js let it by */
    E.path3dWants = (x, y, e) => {
      const A = E.layer(); if (ed || !A || !onPath(A) || pathOff(refOfL(A)) || !["move", "none"].includes(S.tool)) return false;
      const o = d3Of(A);
      if (o.on && cubeFacesOf(o).some((f) => f.facing && inPoly(f.pts, x, y))) return true;
      if (!isText(A) || A.text.path.kind !== "curve") return false;
      const sv = seenOf(A); if (!sv) return false; const r = 8 / (S.zoom || 1);
      if (handles(A.text, sv.poly).some((k) => Math.hypot(k.x - x, k.y - y) <= r)) return true;
      return !!(e && e.altKey && sv.pts.some((q) => Math.hypot(q.x - x, q.y - y) <= r));
    };
    // right-click a text on a path ▸ 🧊 Orbit
    E.ui.addCmd("path3d.orbit", "🧊 Orbit the Path…", "", () => editStart(E.layer()), { enabled: () => onPath(E.layer()) }, ["Layer", null]);
    E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["path3d.orbit"]);
    E.ui.stageCtxItems = (E.ui.stageCtxItems || []).concat(["path3d.orbit"]);
    E.path3d = { section, onPath, clean, set: (A, patch) => set(A, "3D path", patch), edit: editStart, stop: editStop, handles: (A) => handlesOf(A || curA()), editing: () => !!ed,
      view: () => (ed ? Object.assign({}, ed.view) : null), setView, cube: () => (ed ? cubeFaces() : []), showOthers: () => showOthers, setOthers,
      seenOf: (L) => seenOf(L), conformed, shown: () => shown().map((L) => L.id), cubeOf: (L) => (L && onPath(L) && d3Of(L).on ? cubeFacesOf(d3Of(L)) : []) };
  }

  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PCPath3D = api;
})(typeof window !== "undefined" ? window : globalThis);
