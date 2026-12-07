/* pcblend.js — BLEND AND CONTOUR (3.97.0), window.PCBlend.
 *
 * Tim (verbatim): "next please" - docs/CORELDRAW-GAP.md Round B item 1 (vector effects: Blend + Contour).
 *
 *   BLEND TOOL (the Gradient group, G): press on one vector shape and drag to another - the shapes in between appear:
 *     outline and colours morph from the first to the second in Steps (the bar), Acceleration bunches them toward one
 *     end. The blend is a layer of its own (between the two) and it FOLLOWS them: move, reshape or recolour either end
 *     and it is drawn again. The bar: Steps, Acceleration, ⤓ Separate (each step a shape layer of its own), ✕ Remove.
 *     L.vblend = {a, b (the end layers' ids), steps, accel, A, B (their outlines + colours, kept up to date)}.
 *   CONTOUR TOOL (the Gradient group): press in a shape / text / picture and drag out of it = rings round it OUTSIDE,
 *     drag in = rings INSIDE; the bar: Outside / Inside / To centre, Steps, Offset (px between the rings), the End
 *     colour (the rings go from the object's colour to it), ✕ Remove. styles.contour {on, dir, steps, offset, color} -
 *     pcdoc.styled draws it (from a distance field of the layer's own shape - exact rings, any shape).
 * 3.109.0 (Tim: "finish up the corel gap please") BLEND ALONG A PATH: the bar's Path picks a line / curve / shape - the
 *   steps are spread along it (by length; Acceleration still bunches them), ⟳ Rotate turns each with the path, ⤒ Ends
 *   puts the two ends on the path's start and end. The blend follows the path too. vblend.path = its id, .rot, .P (its
 *   outline, kept up to date).
 * 3.225.0 (Tim: "are u able to fix the blend in image-editor tools, allow the blend layers to be picked , moved or rotated,allow
 *   user to drag contour center in contour tool"):
 *   - a BLEND is one object: a click on its steps picks it (the Move tool's frame / handles round the steps AND the two ends -
 *     boxOf), a drag moves it, the handles turn / scale / skew it - the two ends (and its path) are what moves
 *     (E.linkedLayers -> the core's withLinked, pcdockers' xformLayer, pchandles' preview) and the steps are drawn again
 *     from them (one undo step). A click on an end still picks that end alone (it can be edited as before).
 *   - the CONTOUR's centre: with the Contour tool on a layer with a contour, a ⌖ handle sits on its centre (the middle of the
 *     content; the inner ring with Inside / To centre, the outer ring with Outside); dragging it slides the rings toward it -
 *     ring k by k/n of the way, so the last ring is centred on the handle (a tunnel / an extruded look); live, one undo step;
 *     the bar's ⌖ Re-centre puts it back. styles.contour.dx / dy (px; 0 = as before).
 * 3.231.0 (Tim: "can u fix the blend tool in image-editor so it works like the coreldraw one please") - the Blend tool the
 *   usual vector-suite way:
 *   - the steps appear WHILE you drag (over the second shape); Alt + drag = draw the path the steps follow (freehand, kept
 *     as a hidden path layer of the blend's own); a click on a blend's steps picks it for editing.
 *   - ON-CANVAS CONTROLS (the Blend tool on a blend): a □ start and ■ end handle (drag = move that end, live, one step), the
 *     control line between them, and two acceleration markers on it - ▲ objects, ▼ colours (drag along the line; 🔗 locked =
 *     both move together).
 *   - the bar: ⇶ Steps / ⟷ Spacing (a fixed distance between the steps), ∠ Direction (each step turned by its share of the
 *     angle) + ➰ Loop (they travel round an arc too), the colours ➝ Direct / ↻ Clockwise / ↺ Counter-clockwise round the
 *     colour wheel, Objects / Colours acceleration (🔗 locked), ⤡ Sizes (acceleration changes the sizes too), the path,
 *     ⤧ Map nodes (click a point on the start's outline, then the end's - they meet), ✂ Split (click / double-click a step:
 *     it becomes a shape of its own, two blends through it), ⨝ Fuse (the split joined again), ⧉ Copy from another blend,
 *     ⤓ Separate, ✕ Clear. The ends' opacity blends too.
 *   - Ctrl+D of a blend copies its ends with it (the copy was a dead layer: its vblend was not copied).
 *   vblend += {caccel (null = locked to accel), sizes, dir (degrees), loop, cdir ("direct" | "cw" | "ccw"), mode ("steps" |
 *   "space"), space (px), map {fa, fb} (fractions round the two outlines), ownPath (the path layer is the blend's own)}.
 * 3.233.0 (Tim: "in image-editor can we make the contour path always start from the first shape selected to the last shape, can we
 *   add nodes to the path and convert to curves?"): a blend along a path ALWAYS runs from its start shape to its end shape - an
 *   open path drawn or picked the other way round is read backwards (orient); the path's nodes are edited on the canvas with the
 *   Blend tool (pcblendpath.js: drag a node / a handle, double-click the line = a node, right-click = add / to curve / to line /
 *   smooth / cusp / delete) - a straight blend's control line becomes a path of its own the first time (glued: its two ends
 *   stay on the start and end shapes' middles, vblend.glue).
 * 3.234.0 (Tim: "can i remove the outlines after a blend?"): a blend's outline / fill are its two ENDS' - the steps follow them.
 *   With a blend picked: the bar's ⊘ Outline (off / on for both ends and so every step), the palette (right-click ⊠ = no
 *   outline, right-click a colour = the outline colour, a click = the fill) and ⚙ Properties' Fill / Stroke rows act on both
 *   ends, one undo step (E.blend.ends / styleEnds - pcpalette.js, pcui.js).
 * 3.237.0 (Tim: "could you add steps for blend and when the blend layer is selected show it's path"): a picked blend shows its
 *   path (the dashed control line / the path it runs along, its □ start and ■ end) with ANY tool, and "N steps" on the line;
 *   ⚙ Properties has a Blend row (Steps, Acceleration - pcui.js).
 * Pure (Node: scripts/test-ie39700.js): resample, align, lerpPoly, lerpHex, accelT, polyOf, edt, contourPixels;
 *   (scripts/test-ie310900.js) pointAt, along; (scripts/test-ie322500.js) stepsBox, linkedIds, contourPixels' dx / dy;
 *   (scripts/test-ie323100.js) lerpColor, arcAt, accelFor, countOf, ctrlLine, nearestT, stepAt, inPoly, steps' options, align's map.
 */
(function (root) {
  "use strict";
  const Q = (typeof module !== "undefined" && module.exports) ? require("./pcpath.js") : root.PCPath;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r2 = (v) => Math.round(v * 100) / 100;

  /* ================================ blend - pure ================================ */
  /** a polygon resampled to n points evenly along its length (closed: round the loop) */
  function resample(pts, n, closed) {
    const P = closed ? pts.concat([pts[0]]) : pts.slice(), cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1] || 1, out = [], N = closed ? n : n - 1;
    let j = 1;
    for (let k = 0; k < n; k++) {
      const s = (k / N) * L; while (j < P.length - 1 && cum[j] < s) j++;
      const a = P[j - 1], b = P[j], u = (s - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1]);
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
    return out;
  }
  const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  /** b turned to a's direction and start (closed: the rotation with the least travel) */
  function align(a, b, closed, map) {
    if (!closed) return Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) + Math.hypot(a[a.length - 1][0] - b[b.length - 1][0], a[a.length - 1][1] - b[b.length - 1][1]) > Math.hypot(a[0][0] - b[b.length - 1][0], a[0][1] - b[b.length - 1][1]) + Math.hypot(a[a.length - 1][0] - b[0][0], a[a.length - 1][1] - b[0][1]) ? b.slice().reverse() : b;
    const rev = Math.sign(area(a)) !== Math.sign(area(b));
    let B = rev ? b.slice().reverse() : b.slice();
    if (map && map.fa != null && map.fb != null && B.length === a.length) {   // 3.231.0: the mapped points meet
      const n = a.length, ia = Math.round(map.fa * n) % n, ib0 = Math.round(map.fb * n) % n, jb = rev ? n - 1 - ib0 : ib0, k = ((jb - ia) % n + n) % n;
      return B.slice(k).concat(B.slice(0, k));
    }
    const ca = a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), cb = B.reduce((s, p) => [s[0] + p[0] / B.length, s[1] + p[1] / B.length], [0, 0]);
    let best = 0, bd = Infinity; const n = a.length;
    for (let k = 0; k < n; k++) { let d = 0; for (let i = 0; i < n; i += 4) { const p = a[i], q = B[(i + k) % n]; d += Math.hypot((p[0] - ca[0]) - (q[0] - cb[0]), (p[1] - ca[1]) - (q[1] - cb[1])); } if (d < bd) { bd = d; best = k; } }
    return B.slice(best).concat(B.slice(0, best));
  }
  const lerpPoly = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
  function lerpHex(a, b, t) { const pa = parseInt(String(a || "#000000").slice(1), 16) || 0, pb = parseInt(String(b || "#000000").slice(1), 16) || 0; const ch = (n, s) => (n >> s) & 255; return "#" + [16, 8, 0].map((s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t).toString(16).padStart(2, "0")).join(""); }
  /** 3.231.0: a colour between two - straight (RGB), or round the colour wheel clockwise (hue up) / counter-clockwise */
  const rgbHsv = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) { h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, M ? d / M : 0, M]; };
  const hsvHex = (h, s, v) => { h = ((h % 360) + 360) % 360; const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const q = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return "#" + q.map((u) => Math.round(clamp(u + m, 0, 1) * 255).toString(16).padStart(2, "0")).join(""); };
  function lerpColor(a, b, t, dir) {
    if (dir !== "cw" && dir !== "ccw") return lerpHex(a, b, t);
    const A = rgbHsv(hexRgb(a)), B = rgbHsv(hexRgb(b));
    if (A[1] < 1e-6) A[0] = B[0]; if (B[1] < 1e-6) B[0] = A[0];              // a grey has no hue - take the other's
    let dh = B[0] - A[0]; if (dir === "cw") { if (dh < 0) dh += 360; } else if (dh > 0) dh -= 360;
    return hsvHex(A[0] + dh * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  /** 3.231.0: the Loop - a point t of the way along the arc from a to b that turns by deg (0 = the straight line) */
  function arcAt(a, b, t, deg) {
    const th = clamp(+deg || 0, -359, 359) * Math.PI / 180, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (Math.abs(th) < 1e-6 || L < 1e-9) return [a[0] + dx * t, a[1] + dy * t];
    const h = (L / 2) / Math.tan(th / 2), ox = (a[0] + b[0]) / 2 - (dy / L) * h, oy = (a[1] + b[1]) / 2 + (dx / L) * h;
    const an = th * t, c = Math.cos(an), sn = Math.sin(an), px = a[0] - ox, py = a[1] - oy;
    return [ox + px * c - py * sn, oy + px * sn + py * c];
  }
  /** acceleration -100..100 bunches the steps toward the start (+) or the end (-) */
  function accelT(t, accel) { const a = clamp(+accel || 0, -100, 100) / 100; return a >= 0 ? Math.pow(t, 1 + a * 2) : 1 - Math.pow(1 - t, 1 - a * 2); }
  /** a vector shape's outline for blending: {pts (resampled), closed, fill, fillOn, stroke, strokeW, strokeOn} */
  function polyOf(s, n) {
    if (!s || !Q) return null;
    const p = s.kind === "path" ? s.path : Q.fromShape(s); if (!p || !p.subs) return null;
    let best = null, ba = -1;
    for (const q of p.subs) { if (!q.pts || q.pts.length < 2) continue; const f = Q.flatten(q, 0.5); const a = Math.abs(area(f)) + (q.closed ? 1e6 : 0); if (a > ba) { ba = a; best = { f, closed: !!q.closed }; } }
    if (!best || best.f.length < 2) return null;
    return { pts: resample(best.f, n || 160, best.closed).map(([x, y]) => [r2(x), r2(y)]), closed: best.closed, fill: s.fill || "#000000", fillOn: s.fillOn !== false && best.closed, stroke: s.stroke || "#000000", strokeW: s.strokeOn ? +s.strokeW || 0 : 0 };
  }
  /** the steps: [{t, pts, fill, stroke, strokeW, fillOn, alpha?}] between A and B. 3.231.0 o = {caccel (the colours' own
   *  acceleration), sizes (false = the acceleration spaces them but not their sizes), rot (degrees, each step turned by t of it),
   *  loop (the middles travel an arc turning rot), cdir ("cw" / "ccw" round the colour wheel), map {fa, fb}}; A.op / B.op = opacity */
  function steps(A, B, n, accel, o) {
    if (!A || !B) return [];
    o = o || {};
    const closed = A.closed && B.closed, b = align(A.pts, B.pts, closed, o.map), out = [], N = Math.max(1, Math.min(500, Math.round(n)));
    const rot = +o.rot || 0, plain = !rot && o.sizes !== false;
    let cA, cB, Ac, Bc;
    if (!plain) { cA = centroid(A.pts); cB = centroid(b); Ac = A.pts.map(([x, y]) => [x - cA[0], y - cA[1]]); Bc = b.map(([x, y]) => [x - cB[0], y - cB[1]]); }
    const opA = A.op == null ? 1 : +A.op, opB = B.op == null ? 1 : +B.op;
    for (let k = 1; k <= N; k++) {
      const u = k / (N + 1), t = accelT(u, accel), tc = o.caccel == null ? t : accelT(u, o.caccel);
      let pts;
      if (plain) pts = lerpPoly(A.pts, b, t);
      else {
        const sh = lerpPoly(Ac, Bc, o.sizes === false ? u : t), c = o.loop && rot ? arcAt(cA, cB, t, rot) : [cA[0] + (cB[0] - cA[0]) * t, cA[1] + (cB[1] - cA[1]) * t];
        const an = rot * t * Math.PI / 180, cs = Math.cos(an), sn = Math.sin(an);
        pts = sh.map(([x, y]) => [r2(c[0] + x * cs - y * sn), r2(c[1] + x * sn + y * cs)]);
      }
      const s = { t, pts, closed, fill: lerpColor(A.fill, B.fill, tc, o.cdir), fillOn: A.fillOn || B.fillOn, stroke: lerpColor(A.stroke, B.stroke, tc, o.cdir), strokeW: A.strokeW + (B.strokeW - A.strokeW) * t };
      if (opA !== 1 || opB !== 1) s.alpha = r2(opA + (opB - opA) * tc);
      out.push(s);
    }
    return out;
  }
  /** a point on a polyline at fraction t of its length -> {x, y, a (the tangent's angle)} */
  function pointAt(P, t) {
    const pts = P.closed ? P.pts.concat([P.pts[0]]) : P.pts, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1] || 1, s = clamp(t, 0, 1) * L; let i = 1; while (i < pts.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i], seg = (cum[i] - cum[i - 1]) || 1, u = clamp((s - cum[i - 1]) / seg, 0, 1);
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  const centroid = (pts) => { let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; };
  /** the steps moved onto a path: each step's middle at its t along the path; rot = turned with the path (from its start) */
  function along(list, P, rot) {
    if (!P || !P.pts || P.pts.length < 2) return list;
    const a0 = pointAt(P, 0).a;
    return list.map((s) => {
      const q = pointAt(P, s.t), [cx, cy] = centroid(s.pts), da = rot ? q.a - a0 : 0, c = Math.cos(da), sn = Math.sin(da);
      return Object.assign({}, s, { pts: s.pts.map(([x, y]) => { const dx = x - cx, dy = y - cy; return [r2(q.x + dx * c - dy * sn), r2(q.y + dx * sn + dy * c)]; }) });
    });
  }
  const polyLen = (pts, closed) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (closed && pts.length > 1) s += Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]); return s; };
  /** 3.231.0: how many steps - Steps, or ⟷ Spacing (the length of the path / between the ends' middles over the spacing) */
  function countOf(v) {
    if (!v || v.mode !== "space" || !(+v.space > 0) || !v.A || !v.B) return v ? v.steps : 0;
    const len = v.path && v.P ? polyLen(v.P.pts, v.P.closed) : (() => { const a = centroid(v.A.pts), b = centroid(v.B.pts); return Math.hypot(b[0] - a[0], b[1] - a[1]); })();
    return clamp(Math.round(len / +v.space) - 1, 1, 500);
  }
  const optsOf = (v) => ({ caccel: v.caccel, sizes: v.sizes, rot: v.dir, loop: v.loop && !v.path, cdir: v.cdir, map: v.map });
  /** 3.233.0: an open path read from the start shape's end to the end shape's (reversed when it was drawn / picked the other way) */
  function orient(P, a, b) {
    if (!P || P.closed || !P.pts || P.pts.length < 2 || !a || !b) return P;
    const p0 = P.pts[0], p1 = P.pts[P.pts.length - 1], d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    return d(p0, a) + d(p1, b) > d(p0, b) + d(p1, a) + 1e-9 ? Object.assign({}, P, { pts: P.pts.slice().reverse() }) : P;
  }
  const pathOf = (v) => (v.path && v.P ? orient(v.P, centroid(v.A.pts), centroid(v.B.pts)) : null);
  /** the blend's steps as drawn (along its path when it has one - from the start shape to the end shape) */
  const laid = (v) => { const l = steps(v.A, v.B, countOf(v), v.accel, optsOf(v)), P = pathOf(v); return P ? along(l, P, v.rot) : l; };
  /** 3.231.0: the acceleration that puts the middle step at fraction m of the way (the on-canvas markers) */
  function accelFor(m) {
    let lo = -100, hi = 100; m = clamp(+m, accelT(0.5, 100), accelT(0.5, -100));
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (accelT(0.5, mid) > m) lo = mid; else hi = mid; }
    return Math.round((lo + hi) / 2);
  }
  /** 3.231.0: the control line - start middle to end middle (round the arc with a Loop, the path when it has one) */
  function ctrlLine(v) {
    if (!v || !v.A || !v.B) return null;
    const a = centroid(v.A.pts), b = centroid(v.B.pts);
    if (v.path && v.P && v.P.pts && v.P.pts.length > 1) { const P = orient(v.P, a, b); return P.closed ? P.pts.concat([P.pts[0]]) : P.pts; }
    if (v.loop && +v.dir) { const out = []; for (let k = 0; k <= 48; k++) out.push(arcAt(a, b, k / 48, v.dir)); return out; }
    return [a, b];
  }
  /** the fraction of a polyline's length nearest (x, y) -> {t, d} */
  function nearestT(pts, x, y) {
    let best = { t: 0, d: Infinity }, run = 0; const L = polyLen(pts, false) || 1;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, seg = Math.sqrt(l2);
      const u = l2 ? clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1) : 0, d = Math.hypot(ax + dx * u - x, ay + dy * u - y);
      if (d < best.d) best = { t: (run + seg * u) / L, d };
      run += seg;
    }
    return best;
  }
  function inPoly(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }
  /** 3.231.0: which step is at (x, y) - 1..N (the top one), 0 = none; open steps within tol */
  function stepAt(v, x, y, tol) {
    const l = v && v.A && v.B ? laid(v) : [];
    for (let k = l.length - 1; k >= 0; k--) if (l[k].closed && inPoly(l[k].pts, x, y)) return k + 1;
    let best = 0, bd = tol == null ? 6 : tol;
    for (let k = l.length - 1; k >= 0; k--) { const d = nearestT(l[k].closed ? l[k].pts.concat([l[k].pts[0]]) : l[k].pts, x, y).d; if (d < bd) { bd = d; best = k + 1; } }
    return best;
  }
  /** 3.225.0: the box round the drawn steps (stroke included) -> {x, y, w, h} | null */
  function stepsBox(v) {
    if (!v || !v.A || !v.B) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of laid(v)) { const h = (s.strokeW || 0) / 2; for (const [x, y] of s.pts) { if (x - h < x0) x0 = x - h; if (y - h < y0) y0 = y - h; if (x + h > x1) x1 = x + h; if (y + h > y1) y1 = y + h; } }
    return x1 >= x0 ? { x: r2(x0), y: r2(y0), w: r2(x1 - x0), h: r2(y1 - y0) } : null;
  }
  /** 3.225.0: the ids that move with a blend layer - its two ends and its path (when it has one) */
  const linkedIds = (L) => (L && L.vblend ? [L.vblend.a, L.vblend.b, L.vblend.path].filter((x) => x != null && x !== "") : []);
  function draw(g, L) {
    const v = L && L.vblend; if (!v || !v.A || !v.B) return;
    for (const s of laid(v)) {
      g.globalAlpha = s.alpha == null ? 1 : clamp(s.alpha, 0, 1);       // 3.231.0: the ends' opacity blends too
      g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (s.closed) g.closePath();
      if (s.fillOn && s.closed) { g.fillStyle = s.fill; g.fill(); }
      if (s.strokeW > 0.05 || !s.closed) { g.lineWidth = Math.max(0.5, s.strokeW); g.strokeStyle = s.strokeW > 0.05 ? s.stroke : s.fill; g.lineJoin = "round"; g.stroke(); }
    }
    g.globalAlpha = 1;
  }

  /* ================================ contour - pure ================================ */
  /** exact Euclidean distance transform (Felzenszwalb): f = 0 where inside, Infinity elsewhere -> distances (W x H) */
  function edt(f, W, H) {
    const INF = 1e20, d = new Float64Array(W * H), row = new Float64Array(Math.max(W, H)), out = new Float64Array(Math.max(W, H)), v = new Int32Array(Math.max(W, H)), z = new Float64Array(Math.max(W, H) + 1);
    const one = (n) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = ((row[q] + q * q) - (row[p] + p * p)) / (2 * q - 2 * p); if (s <= z[k]) k--; else break; } while (k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; out[q] = (q - v[k]) * (q - v[k]) + row[v[k]]; } };
    for (let i = 0; i < W * H; i++) d[i] = f[i] ? 0 : INF;
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) row[y] = d[y * W + x]; one(H); for (let y = 0; y < H; y++) d[y * W + x] = out[y]; }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) row[x] = d[y * W + x]; one(W); for (let x = 0; x < W; x++) d[y * W + x] = Math.sqrt(out[x]); }
    return d;
  }
  const hexRgb = (h) => { const n = parseInt(String(h || "#000000").slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** the contour's pixels (RGBA, W x H) from the shape's alpha (Uint8 W x H, > 127 = inside): outside rings / inside rings */
  function contourPixels(alpha, W, H, c) {
    const dir = c.dir === "inside" || c.dir === "center" ? "in" : "out", off = Math.max(0.5, +c.offset || 6), out = new Uint8ClampedArray(W * H * 4);
    const inside = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) inside[i] = alpha[i] > 127 ? 1 : 0;
    const d = edt(dir === "out" ? inside : inside.map((x) => 1 - x), W, H);
    let n = Math.max(1, Math.round(+c.steps || 5));
    if (c.dir === "center") { let m = 0; for (let i = 0; i < W * H; i++) if (inside[i] && d[i] > m) m = d[i]; n = Math.max(1, Math.ceil(m / off)); }
    const A = hexRgb(c.from || "#000000"), B = hexRgb(c.color || "#ffffff");
    const sx = +c.dx || 0, sy = +c.dy || 0;
    if (sx || sy) {
      // 3.225.0: the centre dragged - ring k is the offset outline moved k/n of (dx, dy): painted outermost first, each over the
      // last (inside: clipped to the shape; outside: the shape's own pixels left to the content above it)
      const at = (x, y) => { const X = Math.round(x), Y = Math.round(y); return X < 0 || Y < 0 || X >= W || Y >= H ? -1 : d[Y * W + X]; };
      const order = []; for (let k = 1; k <= n; k++) order.push(k); if (dir === "out") order.reverse();
      for (const k of order) {
        const t = k / n, ox = sx * t, oy = sy * t, r = A[0] + (B[0] - A[0]) * t, gg = A[1] + (B[1] - A[1]) * t, bb = A[2] + (B[2] - A[2]) * t;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (dir === "out" ? inside[i] : !inside[i]) continue;
          const ds = at(x - ox, y - oy);
          if (dir === "out" ? !(ds >= 0 && ds <= k * off + 0.5) : !(ds >= k * off - 0.5)) continue;
          const o = i * 4; out[o] = r; out[o + 1] = gg; out[o + 2] = bb; out[o + 3] = 255;
        }
      }
      return { data: out, rings: n };
    }
    for (let i = 0; i < W * H; i++) {
      const di = d[i];
      if (dir === "out") { if (inside[i] || di > n * off + 0.5) continue; }
      else if (!inside[i] || di < off - 0.5) continue;
      const k = dir === "out" ? Math.min(n, Math.max(1, Math.ceil(di / off - 1e-9))) : Math.min(n, Math.floor(di / off + 1e-9));
      const t = n > 0 ? k / n : 1, o = i * 4;
      out[o] = A[0] + (B[0] - A[0]) * t; out[o + 1] = A[1] + (B[1] - A[1]) * t; out[o + 2] = A[2] + (B[2] - A[2]) * t;
      out[o + 3] = dir === "out" && di > n * off - 0.5 ? Math.round(255 * clamp(n * off + 0.5 - di, 0, 1)) : 255;
    }
    return { data: out, rings: n };
  }
  /** pcdoc.styled: the contour drawn round (behind) or inside (over) the layer's content */
  function contourCanvas(env, content, c, W, H) {
    const g0 = content.getContext("2d"), src = g0.getImageData(0, 0, W, H).data;
    // the work area: the content's box + the rings' reach (outside)
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (src[(y * W + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const reach = c.dir === "outside" || !c.dir ? Math.ceil((+c.steps || 5) * (+c.offset || 6) + Math.hypot(+c.dx || 0, +c.dy || 0)) + 3 : 2;   // 3.225.0: + the centre's shift
    const bx = Math.max(0, x0 - reach), by = Math.max(0, y0 - reach), bw = Math.min(W, x1 + 2 + reach) - bx, bh = Math.min(H, y1 + 2 + reach) - by;
    const a = new Uint8Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) a[y * bw + x] = src[((y + by) * W + x + bx) * 4 + 3];
    const r = contourPixels(a, bw, bh, c), cv = env.newCanvas(W, H), cg = cv.getContext("2d"), id = cg.createImageData(bw, bh);
    id.data.set(r.data); cg.putImageData(id, bx, by);
    return cv;
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, T = E.tools;
    if (!T || !D || !Q) return;
    const isVec = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend);
    const byId = (id) => S.layers.find((x) => x.id === id);
    /** the blend's ends kept up to date (their outlines / colours) - a changed end redraws the blend */
    function refresh(L, force) {
      const v = L.vblend, A = byId(v.a), B = byId(v.b); if (!A || !B) return false;
      if (force) v.key = "";                                           // 3.225.0: its ends were moved / turned in place
      const Pa = v.path ? byId(v.path) : null;   // 3.109.0: the path it runs along (gone = straight again)
      const keyOf = () => (A.ver || 0) + ":" + (B.ver || 0) + ":" + (Pa ? Pa.ver || 0 : "-") + ":" + JSON.stringify([A.shape && [A.shape.x, A.shape.y, A.shape.w, A.shape.h], B.shape && [B.shape.x, B.shape.y, B.shape.w, B.shape.h], Pa && Pa.shape && [Pa.shape.x, Pa.shape.y, Pa.shape.w, Pa.shape.h], A.opacity, B.opacity, [A, B].map((X) => X.shape && [X.shape.fill, X.shape.fillOn, X.shape.stroke, X.shape.strokeOn, X.shape.strokeW])]), key = keyOf();   // 3.234.0: + the ends' colours / outline
      if (v.key === key && v.A && v.B) return false;
      v.A = polyOf(A.shape); v.B = polyOf(B.shape);
      if (v.glue && Pa && v.A && v.B && E.blendPath && E.blendPath.glue) E.blendPath.glue(Pa, centroid(v.A.pts), centroid(v.B.pts));   // 3.233.0: its ends on the shapes' middles
      v.P = Pa && Pa.shape ? polyOf(Pa.shape, 400) : null; v.key = keyOf();
      if (v.A && A.opacity != null && A.opacity !== 1) v.A.op = A.opacity; if (v.B && B.opacity != null && B.opacity !== 1) v.B.op = B.opacity;   // 3.231.0: opacity blends
      D.rasterize(L);
      L.ver = (L.ver || 0) + 1;                                        // 3.225.0: the frames / handles' caches see it moved
      return true;
    }
    /* 3.225.0: a blend is ONE object - its ends (and path) move / turn with it (the core's withLinked, pcdockers, pchandles) */
    E.linkedLayers = (L) => linkedIds(L).map(byId).filter(Boolean);
    function boxOf(L, boxFn) {
      const bs = [stepsBox(L.vblend)].concat(E.linkedLayers(L).filter((x) => x.visible !== false).map((x) => (boxFn ? boxFn(x) : null))).filter((b) => b && b.w >= 0 && b.h >= 0);
      if (!bs.length) return null;
      const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y)), x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h));
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    let busy = false;
    const rf = E.refresh;
    E.refresh = function () { if (!busy) { busy = true; try { for (const L of S.layers) if (L.vblend) refresh(L); } catch (e) { /* fine */ } busy = false; } return rf.apply(this, arguments); };

    /* ---- the Blend tool (3.231.0: the usual vector-suite way - live while dragging, on-canvas controls, the full bar) */
    let bd = null, ctl = null, mode = "";                              // bd = a new blend being dragged, ctl = a control dragged, mode = "map" | "split"
    let mapA = null;                                                   // Map nodes: the start's point picked, waiting for the end's
    const blendOf = () => { const L = E.layer(); return L && L.vblend ? L : null; };
    const tolPx = (n) => n / (S.zoom || 1);
    const fuseOf = (L) => {                                            // the blend this one was split from / into (its split shape between)
      const v = L.vblend, X = byId(v.b), Y = byId(v.a);
      const nx = X && X.blendSplit ? S.layers.find((q) => q !== L && q.vblend && q.vblend.a === v.b) : null;
      const pv = Y && Y.blendSplit ? S.layers.find((q) => q !== L && q.vblend && q.vblend.b === v.a) : null;
      return nx ? { first: L, second: nx, mid: X } : pv ? { first: pv, second: L, mid: Y } : null;
    };
    const esc = (t) => String(t).replace(/[<>&"]/g, "");
    /** 3.234.0: a blend's two ends (its look is theirs - the steps follow them) */
    const ends = (L) => (L && L.vblend ? [byId(L.vblend.a), byId(L.vblend.b)].filter((x) => x && x.type === "shape" && x.shape) : []);
    const endsOutlined = (L) => ends(L).some((x) => x.shape.strokeOn && +x.shape.strokeW > 0);
    /** f(shape) on both ends' shapes - ONE undo step; the steps are drawn again from them */
    function styleEnds(L, label, f) {
      const E2 = ends(L); if (!E2.length) return false;
      E.structOp(label, () => { for (const X of E2) { f(X.shape); D.rasterize(X); X.ver = (X.ver || 0) + 1; } refresh(L, true); });
      E.renderOptions(); E.renderLayersPanel(); E.drawOverlay();
      return true;
    }
    T.blend = {
      id: "blend", name: "Blend", cursor: "crosshair",
      options() {
        const L = blendOf();
        if (!L) return `<span style="color:var(--pc-dim)">Press on one vector shape and drag to another - the steps appear as you drag (Alt + drag: draw the path they follow); click a blend to edit it</span>`;
        const v = L.vblend, sp = v.mode === "space", lock = v.caccel == null, others = S.layers.filter((x) => x !== L && x.vblend), on = (c) => (c ? " on" : "");
        return `<button type="button" class="ghost${on(!sp)}" data-blm="steps" title="A fixed number of steps">⇶ Steps</button><button type="button" class="ghost${on(sp)}" data-blm="space" title="A fixed distance between the steps (along the path, or between the two ends)">⟷ Spacing</button>`
          + (sp ? `<label title="The distance between the steps (px)"><input type="number" id="blSp" min="1" max="4000" value="${+v.space || 40}" style="width:56px"> px</label>`
                : `<label title="How many shapes in between">Steps <input type="number" id="blN" min="1" max="500" value="${v.steps}" style="width:52px"></label>`)
          + `<label title="Blend direction - each step is turned by its share of this angle">∠ <input type="number" id="blDir" min="-3600" max="3600" step="5" value="${+v.dir || 0}" style="width:56px">°</label>`
          + `<button type="button" class="ghost${on(v.loop)}" id="blLoop" title="Loop - with a direction, the steps also travel round an arc"${+v.dir && !v.path ? "" : " disabled"}>➰ Loop</button>`
          + `<span class="sep"></span>` + [["direct", "➝", "Direct - the colours blend in a straight line"], ["cw", "↻", "Clockwise round the colour wheel"], ["ccw", "↺", "Counter-clockwise round the colour wheel"]].map(([k, i, t]) => `<button type="button" class="ghost${on((v.cdir || "direct") === k)}" data-blc="${k}" title="${t}">${i}</button>`).join("")
          + `<span class="sep"></span><label title="Object acceleration - bunches the steps toward the start (+) or the end (-); ▲ on the canvas">Objects <input type="range" id="blAc" min="-100" max="100" value="${v.accel || 0}" style="width:80px"> <span id="blAcV">${v.accel || 0}</span></label>`
          + `<button type="button" class="ghost${on(lock)}" id="blLock" title="Objects and colours accelerate together">🔗</button>`
          + `<label title="Colour acceleration - the colours change faster toward the start (+) or the end (-); ▼ on the canvas">Colours <input type="range" id="blCa" min="-100" max="100" value="${lock ? v.accel || 0 : v.caccel}" style="width:80px"${lock ? " disabled" : ""}> <span id="blCaV">${lock ? v.accel || 0 : v.caccel}</span></label>`
          + `<button type="button" class="ghost${on(v.sizes !== false)}" id="blSz" title="The acceleration changes the sizes too (off: only the spacing)">⤡ Sizes</button>`
          + `<span class="sep"></span><label title="Spread the steps along a line, curve or shape">Path <select id="blPath" style="max-width:130px"><option value="">(straight)</option>${S.layers.filter((x) => x !== L && x.id !== v.a && x.id !== v.b && isVec(x) && (x.visible !== false || x.id === v.path)).map((x) => `<option value="${x.id}"${x.id === v.path ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`
          + (v.path ? `<button type="button" class="ghost${on(v.rot)}" id="blRot" title="Rotate all - each step turns with the path">⟳ Rotate</button><button type="button" class="ghost" id="blEnds" title="Full path - the two ends moved onto the path's start and end">⤒ Ends</button>` : "")
          + `<span class="sep"></span><button type="button" class="ghost${on(mode === "map")}" id="blMap" title="Map nodes - click a point on the start shape's outline, then the point on the end shape that should meet it">⤧ Map nodes</button>`
          + (v.map ? `<button type="button" class="ghost" id="blMapX" title="Forget the mapped points">✕ Map</button>` : "")
          + `<button type="button" class="ghost${on(mode === "split")}" id="blSplit" title="Split - click a step: it becomes a shape of its own and the blend runs through it (double-click a step away from the dashed line does the same - on the line it adds a path node)"${v.path ? " disabled" : ""}>✂ Split</button>`
          + (fuseOf(L) ? `<button type="button" class="ghost" id="blFuse" title="Fuse - join the split blend again (the split shape goes)">⨝ Fuse</button>` : "")
          + (() => { const on = endsOutlined(L); return `<span class="sep"></span><button type="button" class="ghost${on ? " on" : ""}" id="blStroke" title="${on ? "Outline on - click: no outline on both ends and every step" : "No outline - click: an outline on both ends and every step"}">${on ? "▭ Outline" : "⊘ No outline"}</button>`; })()
          + `<span class="sep"></span>` + (others.length ? `<select id="blCopy" title="Copy the steps, direction, colours and acceleration from another blend" style="max-width:120px"><option value="">⧉ Copy from…</option>${others.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select>` : "")
          + `<button type="button" class="ghost" id="blSep" title="Each step a vector shape layer of its own (the blend goes)">⤓ Separate</button><button type="button" class="ghost" id="blOff" title="Clear the blend (the two ends stay)">✕ Clear</button>`;
      },
      bindOptions(o) {
        const L = blendOf(); if (!L) return;
        const q = (id) => o.querySelector("#" + id), set = (label, patch) => { E.setLayer(L, label, (x) => { x.vblend = Object.assign({}, x.vblend, patch); D.rasterize(x); }); E.renderOptions(); E.drawOverlay(); };
        o.querySelectorAll("input[type=number]").forEach((x) => x.addEventListener("keydown", (e) => e.stopPropagation()));
        if (q("blN")) q("blN").onchange = () => set("blend steps", { steps: clamp(Math.round(+q("blN").value || 1), 1, 500) });
        if (q("blSp")) q("blSp").onchange = () => set("blend spacing", { space: clamp(+q("blSp").value || 40, 1, 4000) });
        const gap = () => { const v = L.vblend, a = centroid(v.A.pts), c = centroid(v.B.pts), len = v.path && v.P ? polyLen(v.P.pts, v.P.closed) : Math.hypot(c[0] - a[0], c[1] - a[1]); return Math.max(1, Math.round(len / (v.steps + 1))); };
        o.querySelectorAll("[data-blm]").forEach((b) => { b.onclick = () => { if ((b.dataset.blm === "space") === (L.vblend.mode === "space")) return; set(b.dataset.blm === "space" ? "blend spacing" : "blend steps", b.dataset.blm === "space" ? { mode: "space", space: +L.vblend.space || gap() } : { mode: "steps", steps: countOf(L.vblend) }); }; });
        q("blDir").onchange = () => set("blend direction", { dir: clamp(+q("blDir").value || 0, -3600, 3600) });
        q("blLoop").onclick = () => set("blend loop", { loop: !L.vblend.loop });
        o.querySelectorAll("[data-blc]").forEach((b) => { b.onclick = () => set("blend colours", { cdir: b.dataset.blc === "direct" ? undefined : b.dataset.blc }); });
        const live = (patch) => { E.liveSet(L, (x) => { x.vblend = Object.assign({}, x.vblend, patch); D.rasterize(x); }); E.drawOverlay(); };
        q("blAc").oninput = () => { q("blAcV").textContent = q("blAc").value; if (L.vblend.caccel == null) { q("blCa").value = q("blAc").value; q("blCaV").textContent = q("blAc").value; } live({ accel: +q("blAc").value }); };
        q("blAc").onchange = () => { E.commitLive("blend acceleration"); E.renderOptions(); };
        q("blCa").oninput = () => { q("blCaV").textContent = q("blCa").value; live({ caccel: +q("blCa").value }); };
        q("blCa").onchange = () => { E.commitLive("blend colour acceleration"); E.renderOptions(); };
        q("blLock").onclick = () => set("blend acceleration lock", { caccel: L.vblend.caccel == null ? +L.vblend.accel || 0 : undefined });
        q("blSz").onclick = () => set("blend sizes", { sizes: L.vblend.sizes === false ? undefined : false });
        q("blOff").onclick = () => { const own = L.vblend.ownPath ? byId(L.vblend.path) : null; E.structOp("clear blend", () => { S.layers.splice(S.layers.indexOf(L), 1); if (own) S.layers.splice(S.layers.indexOf(own), 1); }); mode = ""; E.renderOptions(); E.renderLayersPanel(); };
        q("blSep").onclick = () => separate(L);
        q("blStroke").onclick = () => { const on = endsOutlined(L); styleEnds(L, on ? "blend: no outline" : "blend: outline", (sh) => { sh.strokeOn = !on; if (!on && !(+sh.strokeW > 0)) sh.strokeW = 2; }); say(on ? "blend: no outline - on both ends and every step (▭ Outline puts it back)" : "blend: an outline on both ends and every step"); };
        q("blPath").onchange = () => setPath(L, q("blPath").value);
        if (q("blRot")) q("blRot").onclick = () => { E.setLayer(L, "blend rotate", (x) => { x.vblend = Object.assign({}, x.vblend, { rot: !x.vblend.rot }); D.rasterize(x); }); E.renderOptions(); };
        if (q("blEnds")) q("blEnds").onclick = () => endsOnPath(L);
        q("blMap").onclick = () => { mode = mode === "map" ? "" : "map"; mapA = null; E.renderOptions(); E.drawOverlay(); if (mode) say("⤧ Map nodes: click a point on the START shape's outline (the dots), then the point on the END shape that should meet it - Esc stops"); };
        if (q("blMapX")) q("blMapX").onclick = () => set("blend map nodes", { map: undefined });
        q("blSplit").onclick = () => { mode = mode === "split" ? "" : "split"; E.renderOptions(); E.drawOverlay(); if (mode) say("✂ Split: click a step - it becomes a shape of its own and two blends run through it; Esc stops"); };
        if (q("blFuse")) q("blFuse").onclick = () => fuse(L);
        if (q("blCopy")) q("blCopy").onchange = () => { const F = S.layers.find((x) => String(x.id) === q("blCopy").value); if (!F) return; const w = F.vblend, keys = ["steps", "accel", "caccel", "sizes", "dir", "loop", "cdir", "mode", "space", "rot"], patch = {}; for (const k of keys) patch[k] = w[k]; set("copy blend properties", patch); say(`blend: the properties of “${F.name}” copied`); };
      },
      down(e, fx, fy) {
        const L = blendOf(), v = L && L.vblend;
        if (L && v && v.A && v.B && mode === "map") { mapClick(L, fx, fy); return false; }
        if (L && v && v.A && v.B && mode === "split") { const k = stepAt(v, fx, fy, tolPx(6)); if (k) split(L, k); else say("✂ Split: click on one of the steps (Esc stops)"); return false; }
        if (L && v && v.A && v.B) {                                     // the on-canvas controls
          const pn = E.blendPath && E.blendPath.down ? E.blendPath.down(e, fx, fy, L) : null;   // 3.233.0: a path node / handle first
          if (pn) { ctl = { L, pathEdit: pn, moved: false }; return; }
          const h = hitCtl(L, fx, fy);
          if (h) { ctl = Object.assign(h, { L, x0: fx, y0: fy, moved: false }); if (h.end) { const X = byId(v[h.end]); if (!X || (X.locks && (X.locks.pos || X.locks.all))) { ctl = null; say("that end is locked"); return false; } ctl.X = X; ctl.s0 = D.clone(X.shape); } return; }
        }
        const i = E.layerAt(Math.round(fx), Math.round(fy)), A = i >= 0 ? S.layers[i] : null;
        if (A && A.vblend) { if (S.active !== i) E.setActive(i); mode = ""; E.renderOptions(); E.drawOverlay(); say("blend picked - drag □ / ■ to move an end, ▲ / ▼ to accelerate, the bar for the rest"); return false; }
        if (!isVec(A)) { say("Blend: press on a vector shape (a shape, a curve, a rectangle …) and drag to another"); return false; }
        bd = { A, pa: polyOf(A.shape), x0: fx, y0: fy, x1: fx, y1: fy, free: e.altKey ? [[fx, fy]] : null, B: null, prev: null };
      },
      move(e, fx, fy) {
        if (ctl && ctl.pathEdit) { ctl.pathEdit.move(e, fx, fy); ctl.moved = true; return; }
        if (ctl) { dragCtl(e, fx, fy); return; }
        if (!bd) return;
        bd.x1 = fx; bd.y1 = fy;
        if (bd.free) { const l = bd.free[bd.free.length - 1]; if (Math.hypot(fx - l[0], fy - l[1]) > tolPx(3)) bd.free.push([fx, fy]); }
        const j = E.layerAt(Math.round(fx), Math.round(fy)), B = j >= 0 ? S.layers[j] : null;
        if (isVec(B) && B !== bd.A && bd.pa) {                         // the steps appear while dragging (over the second shape)
          if (!bd.prev || bd.B !== B) { bd.B = B; bd.pb = polyOf(B.shape); }
          bd.prev = bd.pb ? steps(bd.pa, bd.pb, 10, 0) : null;
          if (bd.prev && bd.free && bd.free.length > 1) bd.prev = along(bd.prev, { pts: resample(bd.free.concat([[fx, fy]]), 200, false), closed: false }, false);
        } else { bd.B = null; bd.prev = null; }
        E.drawOverlay();
      },
      up(e, fx, fy) {
        if (ctl && ctl.pathEdit) { const c = ctl; ctl = null; c.pathEdit.up(e, fx, fy); E.renderOptions(); E.drawOverlay(); return; }
        if (ctl) { endCtl(); return; }
        const d = bd; bd = null; E.drawOverlay(); if (!d) return;
        const j = E.layerAt(Math.round(d.x1), Math.round(d.y1)), B = j >= 0 ? S.layers[j] : null;
        if (!isVec(B) || B === d.A) return say("Blend: let go on another vector shape");
        create(d.A, B, null, d.free && d.free.length > 2 ? d.free.concat([[d.x1, d.y1]]) : null);
      },
      dblclick(e, fx, fy) {                                            // a double-click on a step = ✂ Split there
        const L = blendOf(); if (!L || !L.vblend.A || mode) return;
        if (E.blendPath && E.blendPath.dblclick && E.blendPath.dblclick(e, fx, fy, L)) return;   // 3.233.0: on the line = a node, on a node = delete it
        if (L.vblend.path) return say("✂ Split works on a straight blend - set the Path to (straight) first");
        const k = stepAt(L.vblend, fx, fy, tolPx(6)); if (k) split(L, k);
      },
      key(ev) {
        if (ev.key !== "Escape") return false;
        if (ctl) { if (ctl.pathEdit) { if (ctl.pathEdit.cancel) ctl.pathEdit.cancel(); } else if (ctl.moved) E.cancelLive(); ctl = null; E.drawOverlay(); return true; }
        if (bd) { bd = null; E.drawOverlay(); return true; }
        if (mode) { mode = ""; mapA = null; E.renderOptions(); E.drawOverlay(); return true; }
        return false;
      },
      leave() { bd = null; if (ctl) { if (ctl.pathEdit) { if (ctl.pathEdit.cancel) ctl.pathEdit.cancel(); } else if (ctl.moved) E.cancelLive(); ctl = null; } },
    };
    /** where the controls are: {a: [x, y] start, b: end, line, obj: {x, y, a}, col: {x, y, a}} */
    function ctlsOf(L) {
      const v = L.vblend, line = ctrlLine(v); if (!line) return null;
      const P = { pts: line, closed: false }, mo = pointAt(P, accelT(0.5, v.accel || 0)), mc = pointAt(P, accelT(0.5, v.caccel == null ? v.accel || 0 : v.caccel));
      return { a: centroid(v.A.pts), b: centroid(v.B.pts), line, obj: mo, col: mc };
    }
    const offAt = (m, k) => [m.x - Math.sin(m.a) * k, m.y + Math.cos(m.a) * k];   // a point k px to the left / right of the line
    function hitCtl(L, x, y) {
      const c = ctlsOf(L); if (!c) return null; const r = tolPx(8), o = tolPx(9);
      if (Math.hypot(x - c.b[0], y - c.b[1]) <= r) return { end: "b" };
      if (Math.hypot(x - c.a[0], y - c.a[1]) <= r) return { end: "a" };
      const po = offAt(c.obj, -o), pc = offAt(c.col, o), lock = L.vblend.caccel == null;
      if (Math.hypot(x - po[0], y - po[1]) <= r) return { acc: lock ? "both" : "obj" };
      if (Math.hypot(x - pc[0], y - pc[1]) <= r) return { acc: lock ? "both" : "col" };
      return null;
    }
    function dragCtl(e, fx, fy) {
      const c = ctl; if (!c.moved && Math.hypot(fx - c.x0, fy - c.y0) < tolPx(2)) return;
      c.moved = true;
      if (c.end) {                                                       // move that end - live, the steps follow
        let dx = fx - c.x0, dy = fy - c.y0; if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        E.liveSet(c.X, (x) => { x.shape = D.clone(c.s0); x.shape.x += dx; x.shape.y += dy; D.rasterize(x); });
        refresh(c.L, true); c.dx = dx; c.dy = dy;
      } else {                                                           // ▲ / ▼ along the control line = the acceleration
        const line = ctrlLine(c.L.vblend), a = accelFor(nearestT(line, fx, fy).t);
        const patch = c.acc === "col" ? { caccel: a } : c.acc === "obj" ? { accel: a } : { accel: a, caccel: undefined };
        E.liveSet(c.L, (x) => { x.vblend = Object.assign({}, x.vblend, patch); D.rasterize(x); }); c.a = a;
      }
      E.drawOverlay();
    }
    function endCtl() {
      const c = ctl; ctl = null; if (!c.moved) return;
      if (c.end) { E.commitLive("move blend " + (c.end === "a" ? "start" : "end")); say(`blend ${c.end === "a" ? "start" : "end"} moved ${Math.round(Math.hypot(c.dx, c.dy))} px - the steps follow`); }
      else { E.commitLive(c.acc === "col" ? "blend colour acceleration" : "blend acceleration"); say(`blend ${c.acc === "col" ? "colour" : c.acc === "obj" ? "object" : ""} acceleration ${c.a}`); }
      E.renderOptions(); E.drawOverlay();
    }
    /** ⤧ Map nodes: a click near the start's outline, then the end's */
    function mapClick(L, x, y) {
      const v = L.vblend, near = (P) => { let bi = -1, bd2 = tolPx(12); P.pts.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < bd2) { bd2 = d; bi = i; } }); return bi; };
      if (mapA == null) { const i = near(v.A); if (i < 0) return say("⤧ Map nodes: click on the START shape's outline first"); mapA = i / v.A.pts.length; E.drawOverlay(); return say("⤧ now click the point on the END shape's outline that should meet it"); }
      const j = near(v.B); if (j < 0) return say("⤧ Map nodes: click on the END shape's outline");
      const fa = mapA; mapA = null; mode = "";
      E.setLayer(L, "blend map nodes", (X) => { X.vblend = Object.assign({}, X.vblend, { map: { fa: r2(fa), fb: r2(j / v.B.pts.length) } }); D.rasterize(X); });
      E.renderOptions(); E.drawOverlay(); say("⤧ nodes mapped - the steps turn so those two points meet (✕ Map forgets it)");
    }
    /** a shape layer of a step */
    function stepLayer(s, name) {
      const X = E.makeLayer(name, S.w, S.h, "shape");
      X.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [Q.fromPolygon(s.pts, s.closed, 0.4, 35)] }, fill: s.fill, fillOn: s.fillOn, stroke: s.stroke, strokeW: r2(s.strokeW), strokeOn: s.strokeW > 0.05 });
      if (s.alpha != null) X.opacity = s.alpha;
      Q.syncShape(X.shape); D.rasterize(X); return X;
    }
    /** ✂ Split at step k (1..N): that step becomes a shape layer, L runs start -> it, a new blend it -> end */
    function split(L, k) {
      const v = L.vblend, list = laid(v), N = list.length;
      if (v.path) return say("✂ Split works on a straight blend - set the Path to (straight) first");
      if (k < 2 || k > N - 1) return say("✂ Split: pick a step with at least one step on each side");
      const s = list[k - 1], B = byId(v.b); let X, L2;
      E.structOp("split blend", () => {
        X = stepLayer(s, `${L.name} split ${k}`); X.blendSplit = true;
        L2 = E.makeLayer(`Blend ${X.name} → ${B ? B.name : "?"}`, S.w, S.h, "shape");
        L2.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [] }, fillOn: false, strokeOn: false });
        const rest = { steps: N - k, mode: "steps", dir: v.dir ? r2(v.dir * (1 - s.t)) : v.dir, map: undefined };
        L2.vblend = Object.assign({}, D.clone(v), rest, { a: X.id, b: v.b, A: null, B: null, key: "", path: null, P: null, ownPath: false });
        L.vblend = Object.assign({}, v, { b: X.id, steps: k - 1, mode: "steps", dir: v.dir ? r2(v.dir * s.t) : v.dir, key: "", map: undefined });
        const at = S.layers.indexOf(L); S.layers.splice(at + 1, 0, X, L2);
        refresh(L, true); refresh(L2, true); S.active = S.layers.indexOf(X);
      });
      mode = ""; E.renderOptions(); E.renderLayersPanel(); say(`✂ blend split at step ${k} - it is a shape of its own now; move it and both blends follow (⨝ Fuse on either blend joins them again)`);
    }
    /** ⨝ Fuse: the two halves of a split joined again (the split shape goes) */
    function fuse(L) {
      const f = fuseOf(L); if (!f) return;
      const a = f.first.vblend, b = f.second.vblend;
      E.structOp("fuse blend", () => {
        f.first.vblend = Object.assign({}, a, { b: b.b, steps: (countOf(a) || 1) + (countOf(b) || 1) + 1, mode: "steps", dir: (+a.dir || 0) + (+b.dir || 0) || a.dir, key: "" });
        S.layers.splice(S.layers.indexOf(f.second), 1); S.layers.splice(S.layers.indexOf(f.mid), 1);
        refresh(f.first, true); S.active = S.layers.indexOf(f.first);
      });
      E.renderOptions(); E.renderLayersPanel(); say("⨝ blend fused - one blend again");
    }
    function create(A, B, n, free) {
      const pa = polyOf(A.shape), pb = polyOf(B.shape); if (!pa || !pb) return say("Blend: those shapes have no outline to blend");
      let L;
      E.structOp("blend", () => {
        L = E.makeLayer(`Blend ${A.name} → ${B.name}`, S.w, S.h, "shape");
        L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [] }, fillOn: false, strokeOn: false });
        L.vblend = { a: A.id, b: B.id, steps: n || 10, accel: 0, A: pa, B: pb };
        let Pl = null;
        if (free) {                                                      // 3.231.0: Alt + drag - the drawn path, the blend's own (hidden)
          Pl = E.makeLayer(`${L.name} path`, S.w, S.h, "shape"); Pl.visible = false; Pl.blendPath = true;
          Pl.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: [Q.fromPolygon(resample(free, Math.max(8, Math.min(120, free.length)), false), false, 0.8, 35)] }, fillOn: false, strokeOn: true, strokeW: 1, stroke: "#2680eb" });
          Q.syncShape(Pl.shape); D.rasterize(Pl);
          Object.assign(L.vblend, { path: Pl.id, P: polyOf(Pl.shape, 400), ownPath: true });
        }
        const ia = S.layers.indexOf(A), ib = S.layers.indexOf(B);
        S.layers.splice(Math.min(ia, ib) + 1, 0, L); if (Pl) S.layers.splice(S.layers.indexOf(L), 0, Pl); S.active = S.layers.indexOf(L);
        refresh(L, true);
      });
      E.renderOptions(); E.renderLayersPanel();
      say(`blend: ${A.name} → ${B.name}, ${L.vblend.steps} steps${free ? " along the path you drew" : ""} - drag □ / ■ to move an end, ▲ / ▼ to accelerate; the bar: steps, direction, colours, map nodes, split`);
      return L;
    }
    /** 3.231.0: a blend copied (Duplicate / Ctrl+D) - its ends (and its own path) are copied with it, ONE undo step */
    function copied(L, C) {
      const v = L.vblend; if (!v || !C) return;
      const n0 = S.undo.length - 1, picked = new Set(S.picks || []);
      E.structOp("duplicate blend", () => {
        const map = {}, mk = (X) => {
          const Y = E.makeLayer(X.name + " copy", S.w, S.h, X.type);
          for (const k of ["opacity", "fillOpacity", "blend", "label", "visible", "blendPath", "blendSplit"]) if (X[k] !== undefined) Y[k] = X[k];
          for (const k of ["styles", "transp", "shape", "locks"]) Y[k] = D.clone(X[k]);
          Y.parent = X.parent; D.rasterize(Y); return Y;
        };
        const ends = ["a", "b"].map((k) => ({ k, X: byId(v[k]) })).filter((o) => o.X && !picked.has(o.X.id)).sort((p, q) => S.layers.indexOf(p.X) - S.layers.indexOf(q.X));
        for (const o of ends) { const Y = mk(o.X); map[o.k] = Y.id; const at = S.layers.indexOf(C); S.layers.splice(o === ends[0] && ends.length > 1 ? at : at + 1, 0, Y); }
        if (v.ownPath && byId(v.path)) { const Y = mk(byId(v.path)); map.path = Y.id; S.layers.splice(S.layers.indexOf(C), 0, Y); }
        C.vblend = Object.assign(D.clone(v), { a: map.a != null ? map.a : v.a, b: map.b != null ? map.b : v.b, path: map.path != null ? map.path : v.path, key: "" });
        refresh(C, true); S.active = S.layers.indexOf(C);
      });
      const added = S.undo.splice(Math.max(0, n0));
      if (added.length) S.undo.push({ t: "struct", before: added[0].before, after: added[added.length - 1].after, label: "duplicate blend" });
      if (E.ui && E.ui.history) E.ui.history();
    }
    /** 3.109.0: along a path (id; "" = straight again) */
    function setPath(L, id) {
      const Pa = id ? S.layers.find((x) => String(x.id) === String(id)) : null;   // a <select> value is a string, layer ids may be numbers
      const own = L.vblend.ownPath && L.vblend.path !== (Pa && Pa.id) ? byId(L.vblend.path) : null;   // 3.231.0: a drawn path of its own goes
      E.setLayer(L, id ? "blend along a path" : "blend straight", (x) => { x.vblend = Object.assign({}, x.vblend, { path: Pa ? Pa.id : null, P: Pa ? polyOf(Pa.shape, 400) : null, key: "", ownPath: !!(Pa && Pa.blendPath) }); if (own) S.layers.splice(S.layers.indexOf(own), 1); D.rasterize(x); });
      E.renderOptions(); say(Pa ? `blend along “${Pa.name}” - ⟳ Rotate turns the steps with it, ⤒ Ends puts the two ends on it` : "blend: straight again");
    }
    /** the two ends' middles moved onto the path's start and end (one undo step) */
    function endsOnPath(L) {
      const v = L.vblend, A = byId(v.a), B = byId(v.b), X = E.dockers; if (!v.P || !A || !B || !X || !X.xformLayer) return;
      const Po = orient(v.P, centroid(v.A.pts), centroid(v.B.pts)), s = pointAt(Po, 0), e = pointAt(Po, 1);   // 3.233.0: the start shape to the path's nearer end
      E.structOp("blend ends onto the path", () => {
        for (const [Ly, q] of [[A, s], [B, e]]) { const p = polyOf(Ly.shape); if (!p) continue; const [cx, cy] = centroid(p.pts); X.xformLayer(Ly, [1, 0, 0, 1, q.x - cx, q.y - cy], []); D.rasterize(Ly); }
        L.vblend = Object.assign({}, L.vblend, { key: "" }); refresh(L);
      });
      E.renderOptions(); say("blend: the ends are on the path's start and end");
    }
    function separate(L) {
      const v = L.vblend; if (!v) return;
      const list = laid(v), own = v.ownPath ? byId(v.path) : null;
      E.structOp("separate blend", () => {
        const at = S.layers.indexOf(L), made = list.map((s, k) => stepLayer(s, `${L.name} ${k + 1}`));
        S.layers.splice(at, 1, ...made); S.active = at + made.length - 1;
        if (own) { own.visible = true; own.blendPath = false; }          // 3.231.0: a drawn path stays, shown
      });
      mode = "";
      E.renderOptions(); say(`blend separated: ${list.length} shape layers`);
    }

    /* ---- the Contour tool */
    let cd = null;
    const copt = Object.assign({ dir: "outside", steps: 5, offset: 8, color: "#ffffff" }, E.store.get("contour", {}));
    const keepC = () => E.store.set("contour", copt);
    const cOf = (L) => (L && L.styles && L.styles.contour && L.styles.contour.on ? L.styles.contour : null);
    const fromOf = (L) => (L.type === "shape" && L.shape ? (L.shape.fillOn !== false ? L.shape.fill : L.shape.stroke) : L.type === "text" && L.text ? L.text.color : "#000000") || "#000000";
    function setC(L, patch, label) { E.setLayer(L, label, (x) => { x.styles = Object.assign({}, x.styles || {}); x.styles.contour = Object.assign({ on: true, dir: copt.dir, steps: copt.steps, offset: copt.offset, color: copt.color, from: fromOf(x) }, x.styles.contour || {}, patch, { from: fromOf(x) }); }); }
    T.contour = {
      id: "contour", name: "Contour", cursor: "crosshair",
      options() {
        const c = cOf(E.layer()) || copt;
        return (cOf(E.layer()) ? "" : `<span style="color:var(--pc-dim)">Press in a layer, drag out = rings outside, drag in = inside</span><span class="sep"></span>`)
          + [["outside", "◎ Outside"], ["inside", "◉ Inside"], ["center", "⦿ To centre"]].map(([k, n]) => `<button type="button" class="ghost${c.dir === k ? " on" : ""}" data-ctd="${k}" title="${n}">${n}</button>`).join("")
          + `<label title="How many rings">Steps <input type="number" id="ctN" min="1" max="100" value="${c.steps}" style="width:48px"${c.dir === "center" ? " disabled" : ""}></label>`
          + `<label title="The space between the rings (px)">Offset <input type="number" id="ctO" min="0.5" max="200" step="0.5" value="${c.offset}" style="width:52px"></label>`
          + `<label title="The last ring's colour (they go from the object's colour to it)">End <input type="color" id="ctC" value="${c.color}"></label>`
          + (cOf(E.layer()) && (+c.dx || +c.dy) ? `<button type="button" class="ghost" id="ctMid" title="The rings' centre back in the middle (3.225.0)">⌖ Re-centre</button>` : "")
          + (cOf(E.layer()) ? `<button type="button" class="ghost" id="ctOff" title="Take the contour off">✕ Remove</button>` : "");
      },
      bindOptions(o) {
        const L = E.layer(), on = !!cOf(L), q = (id) => o.querySelector("#" + id);
        o.querySelectorAll("input[type=number]").forEach((x) => x.addEventListener("keydown", (e) => e.stopPropagation()));
        const set = (k, v, label) => { copt[k] = v; keepC(); if (on) setC(L, { [k]: v }, label); E.renderOptions(); };
        o.querySelectorAll("[data-ctd]").forEach((b) => { b.onclick = () => set("dir", b.dataset.ctd, "contour direction"); });
        q("ctN").onchange = () => set("steps", clamp(Math.round(+q("ctN").value || 1), 1, 100), "contour steps");
        q("ctO").onchange = () => set("offset", clamp(+q("ctO").value || 1, 0.5, 200), "contour offset");
        q("ctC").onchange = () => set("color", q("ctC").value, "contour colour");
        if (q("ctMid")) q("ctMid").onclick = () => { E.setLayer(L, "contour centre", (x) => { x.styles = Object.assign({}, x.styles); x.styles.contour = Object.assign({}, x.styles.contour); delete x.styles.contour.dx; delete x.styles.contour.dy; }); E.renderOptions(); };
        if (q("ctOff")) q("ctOff").onclick = () => { E.setLayer(L, "remove contour", (x) => { x.styles = Object.assign({}, x.styles); delete x.styles.contour; }); E.renderOptions(); };
      },
      down(e, fx, fy) {
        const h = centreOf(E.layer());                                  // 3.225.0: the ⌖ handle on the contour's centre
        if (h && Math.hypot(fx - h.x, fy - h.y) <= 9 / (S.zoom || 1)) { cd = { L: E.layer(), centre: true, x0: fx, y0: fy, dx0: h.dx, dy0: h.dy, moved: false }; return; }
        const i = E.layerAt(Math.round(fx), Math.round(fy)), L = i >= 0 ? S.layers[i] : null;
        if (!L || L.type === "adjust" || L.type === "group" || L.locked) { say("Contour: press in a shape, a text or a picture and drag out (or in)"); return false; }
        if (S.active !== i) E.setActive(i);
        cd = { L, x0: fx, y0: fy, moved: false };
      },
      move(e, fx, fy) {
        if (!cd) return; const d = cd, dist = Math.hypot(fx - d.x0, fy - d.y0); if (!d.moved && dist < 3) return;
        d.moved = true;
        if (d.centre) {                                                 // 3.225.0: the centre dragged - live, one step on letting go
          let dx = r2(d.dx0 + fx - d.x0), dy = r2(d.dy0 + fy - d.y0); if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
          E.liveSet(d.L, (x) => { x.styles = Object.assign({}, x.styles || {}); x.styles.contour = Object.assign({}, x.styles.contour, { dx, dy }); });
          d.dx = dx; d.dy = dy; E.drawOverlay(); return;
        }
        const inside = E.layerAt(Math.round(fx), Math.round(fy)) === S.layers.indexOf(d.L), dir = copt.dir === "center" && inside ? "center" : inside ? "inside" : "outside";
        const n = copt.steps, off = clamp(r2(dist / Math.max(1, n)), 0.5, 200);
        E.liveSet(d.L, (x) => { x.styles = Object.assign({}, x.styles || {}); x.styles.contour = { on: true, dir, steps: n, offset: off, color: copt.color, from: fromOf(x) }; });
        d.dir = dir; d.off = off; d.x1 = fx; d.y1 = fy; E.drawOverlay();
      },
      up() {
        const d = cd; cd = null; if (!d || !d.moved) return;
        if (d.centre) { E.commitLive("contour centre"); E.renderOptions(); E.drawOverlay(); return say(`contour centre moved ${Math.round(Math.hypot(d.dx, d.dy))} px - the rings lean toward it; ⌖ Re-centre on the bar puts it back`); }
        E.commitLive("contour"); copt.dir = d.dir; copt.offset = d.off; keepC(); E.renderOptions();
        say(`contour ${d.dir}: ${copt.steps} rings, ${d.off} px apart - Steps, Offset and the End colour on the bar`);
      },
      key(ev) { if (ev.key === "Escape" && cd) { if (cd.moved) E.cancelLive(); cd = null; return true; } return false; },
      leave() { if (cd) { if (cd.moved) E.cancelLive(); cd = null; } },
    };
    /** 3.225.0: where the contour's ⌖ handle is - the content's middle + the shift (dx, dy) -> {x, y, dx, dy} | null */
    let cbox = null;
    function centreOf(L) {
      const c = cOf(L); if (!c || !L.canvas) return null;
      const k = L.id + ":" + (L.ver || 0) + ":" + JSON.stringify(L.shape ? [L.shape.x, L.shape.y, L.shape.w, L.shape.h] : L.text ? [L.text.x, L.text.y] : 0);
      if (!cbox || cbox.k !== k) { let b = null; try { b = E.dockers && E.dockers.boxOf && L.type !== "pixel" ? E.dockers.boxOf(L) : null; if (!b && E.alphaBox) b = E.alphaBox(L.canvas); } catch (e) { b = null; } cbox = { k, b }; }
      const b = cbox.b; if (!b || !(b.w > 0) || !(b.h > 0)) return null;
      const dx = +c.dx || 0, dy = +c.dy || 0;
      return { x: b.x + b.w / 2 + dx, y: b.y + b.h / 2 + dy, dx, dy };
    }
    /** 3.237.0: "N steps" in a little box at the middle of the control line */
    function stepsTag(g, px, L, c) {
      const m = pointAt({ pts: c.line, closed: false }, 0.5), n = countOf(L.vblend), t = n + " step" + (n === 1 ? "" : "s");
      g.save(); g.font = `${11 * px}px sans-serif`; const w = g.measureText(t).width + 8 * px, h = 15 * px, x = m.x - w / 2, y = m.y - 22 * px - h / 2;
      g.fillStyle = "rgba(20,24,32,.85)"; g.fillRect(x, y, w, h); g.strokeStyle = "#2680eb"; g.lineWidth = px; g.strokeRect(x, y, w, h);
      g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, m.x, y + h / 2); g.restore();
    }
    /** 3.237.0: a picked blend (any tool): its path dashed, □ / ■ at its ends, its steps */
    function pathOnly(g, px) {
      const L = blendOf(); if (!L || !L.vblend.A || !L.vblend.B) return;
      const c = ctlsOf(L); if (!c) return;
      g.save(); g.beginPath(); c.line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = "#ffffff"; g.lineWidth = 3 * px; g.stroke(); g.strokeStyle = "#2680eb"; g.lineWidth = 1.2 * px; g.setLineDash([5 * px, 3 * px]); g.stroke(); g.setLineDash([]);
      for (const [p, f] of [[c.a, "#ffffff"], [c.b, "#2680eb"]]) { const r = 4 * px; g.fillStyle = f; g.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); g.strokeStyle = f === "#ffffff" ? "#2680eb" : "#ffffff"; g.lineWidth = px; g.strokeRect(p[0] - r, p[1] - r, 2 * r, 2 * r); }
      g.restore(); stepsTag(g, px, L, c);
    }
    /** 3.231.0: the Blend tool's canvas - the steps while dragging, the controls on a picked blend, Map / Split hints */
    function blendOverlay(g, px, cursor) {
      const path = (pts, closed) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (closed) g.closePath(); };
      if (bd) {
        g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = 1.5 * px; g.setLineDash([5 * px, 4 * px]);
        if (bd.free && bd.free.length > 1) path(bd.free.concat([[bd.x1, bd.y1]]), false); else { g.beginPath(); g.moveTo(bd.x0, bd.y0); g.lineTo(bd.x1, bd.y1); }
        g.stroke(); g.setLineDash([]);
        if (bd.prev) for (const s of bd.prev) { path(s.pts, s.closed); if (s.closed && s.fillOn) { g.globalAlpha = 0.45; g.fillStyle = s.fill; g.fill(); } g.globalAlpha = 0.9; g.lineWidth = px; g.strokeStyle = "#2680eb"; g.stroke(); g.globalAlpha = 1; }
        g.restore(); return;
      }
      const L = blendOf(); if (!L || !L.vblend.A || !L.vblend.B) return;
      const v = L.vblend, c = ctlsOf(L); if (!c) return;
      g.save(); g.lineWidth = px;
      if (mode === "map") {                                              // the outlines' points to click, the picked one orange
        for (const [P, f] of [[v.A, mapA], [v.B, null]]) { P.pts.forEach(([x, y], i) => { if (i % 4) return; g.fillStyle = "#2680eb"; g.fillRect(x - 2 * px, y - 2 * px, 4 * px, 4 * px); }); if (f != null) { const p = P.pts[Math.round(f * P.pts.length) % P.pts.length]; g.fillStyle = "#ff8c1a"; g.beginPath(); g.arc(p[0], p[1], 5 * px, 0, Math.PI * 2); g.fill(); } }
      }
      if (v.map && v.map.fa != null) {                                   // the mapped pair
        const pa = v.A.pts[Math.round(v.map.fa * v.A.pts.length) % v.A.pts.length], pb = v.B.pts[Math.round(v.map.fb * v.B.pts.length) % v.B.pts.length];
        g.strokeStyle = "#ff8c1a"; g.setLineDash([3 * px, 3 * px]); g.beginPath(); g.moveTo(pa[0], pa[1]); g.lineTo(pb[0], pb[1]); g.stroke(); g.setLineDash([]);
        g.fillStyle = "#ff8c1a"; for (const p of [pa, pb]) { g.beginPath(); g.arc(p[0], p[1], 4 * px, 0, Math.PI * 2); g.fill(); }
      }
      if (mode === "split" && cursor) { const k = stepAt(v, cursor[0], cursor[1], 6 * px); if (k) { const s = laid(v)[k - 1]; path(s.pts, s.closed); g.strokeStyle = "#ff8c1a"; g.lineWidth = 2.5 * px; g.stroke(); g.lineWidth = px; } }
      // the control line, □ start / ■ end, ▲ objects / ▼ colours
      g.strokeStyle = "#ffffff"; g.lineWidth = 3 * px; path(c.line, false); g.stroke(); g.strokeStyle = "#2680eb"; g.lineWidth = 1.2 * px; g.setLineDash([5 * px, 3 * px]); path(c.line, false); g.stroke(); g.setLineDash([]);
      const sq = (p, fill) => { const r = 5 * px; g.fillStyle = fill; g.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); g.strokeStyle = fill === "#ffffff" ? "#2680eb" : "#ffffff"; g.lineWidth = 1.5 * px; g.strokeRect(p[0] - r, p[1] - r, 2 * r, 2 * r); };
      if (E.blendPath && E.blendPath.draw) E.blendPath.draw(g, px, L);   // 3.233.0: the path's nodes and handles
      sq(c.a, "#ffffff"); sq(c.b, "#2680eb");
      const tri = (m, side, fill) => { const [x, y] = offAt(m, side * 9 * px), r = 6 * px, a = m.a + (side < 0 ? Math.PI / 2 : -Math.PI / 2); g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + 2.2) * r, y + Math.sin(a + 2.2) * r); g.lineTo(x + Math.cos(a - 2.2) * r, y + Math.sin(a - 2.2) * r); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = px; g.stroke(); };
      tri(c.obj, -1, "#2680eb"); tri(c.col, 1, v.caccel == null ? "#2680eb" : "#e0457b");
      g.restore(); stepsTag(g, px, L, c);                                 // 3.237.0
    }
    (E.overlayHooks = E.overlayHooks || []).push((g, px, cursor) => {
      if (S.tool === "contour" && !(cd && !cd.centre)) {
        const h = centreOf(E.layer());
        if (h) {
          const r = 7 * px; g.save(); g.lineWidth = 2 * px; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(h.x, h.y, r, 0, Math.PI * 2); g.stroke();
          g.lineWidth = px; g.strokeStyle = "#2680eb"; g.beginPath(); g.arc(h.x, h.y, r, 0, Math.PI * 2); g.moveTo(h.x - r * 1.6, h.y); g.lineTo(h.x + r * 1.6, h.y); g.moveTo(h.x, h.y - r * 1.6); g.lineTo(h.x, h.y + r * 1.6); g.stroke(); g.restore();
        }
      }
      if (S.tool === "blend") blendOverlay(g, px, cursor);
      else if (S.objSel !== false) pathOnly(g, px);                     // 3.237.0: a picked blend shows its path with any tool
      if (S.tool === "contour" && cd && cd.moved && !cd.centre) { g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = px; g.setLineDash([4 * px, 3 * px]); g.beginPath(); g.moveTo(cd.x0, cd.y0); g.lineTo(cd.x1, cd.y1); g.stroke(); g.restore(); }
    });
    /* 3.241.0 (Tim: "when a blend layer is clicked show the same tools as when it was first created so user can edit it properly,
       add input to blend properties both in the panel and top properties bar for steps"):
       - a CLICK (not a drag - a drag still moves it) on a blend with the Move tool / no tool, or on its Layers row = the Blend tool
         on it: its bar (steps, spacing, direction, colours, acceleration, path, map, split …) and its handles on the canvas
       - the top bar: Steps (Spacing in px when it is spaced) */
    const PICK_TOOLS = ["move", "none"];
    let press = null;
    const toBlendTool = () => { const L = blendOf(); if (!L || !PICK_TOOLS.includes(S.tool) || S.objSel === false) return false; E.setTool("blend"); say(`${L.name || "the blend"}: the Blend tool - its steps, path and handles (V = the Move tool to drag it)`); return true; };
    if (E.stage) {
      E.stage.addEventListener("pointerdown", (e) => { press = e.button === 0 && PICK_TOOLS.includes(S.tool) && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey ? { x: e.clientX, y: e.clientY } : null; }, true);
      E.stage.addEventListener("pointerup", (e) => { const p = press; press = null; if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) >= 4) return; root.setTimeout(toBlendTool, 0); });
    }
    if (E.doc) E.doc.addEventListener("pointerdown", (e) => {
      const row = e.target && e.target.closest && e.target.closest(".kxlayer");
      if (!row || !E.host || !E.host.contains(row) || (e.target.closest && e.target.closest("button, input, select, .eye, .tw, .fx")) || !PICK_TOOLS.includes(S.tool)) return;
      root.setTimeout(toBlendTool, 30);
    }, true);
    if (E.propbar && E.propbar.extras) E.propbar.extras.push((L, ob) => {
      if (!L || !L.vblend) return;
      const v = L.vblend, sp = v.mode === "space", el = E.doc.createElement("span");
      el.style.cssText = "display:flex;gap:4px;align-items:center";
      el.innerHTML = `<span class="sep"></span>` + (sp ? `<label title="The distance between the blend's steps (px) - ⇶ Steps in the Blend bar counts them instead">⇶ Spacing <input type="number" id="pbBlSp" min="1" max="4000" value="${+v.space || 40}" style="width:56px"> px</label>`
        : `<label title="How many shapes in between">⇶ Steps <input type="number" id="pbBlN" min="1" max="500" value="${v.steps}" style="width:52px"></label>`)
        + `<button type="button" class="ghost" id="pbBlTool" title="The Blend tool on it (G) - direction, colours, acceleration, path …">⚙ Blend</button>`;
      ob.appendChild(el);
      const set = (label, patch) => { E.setLayer(L, label, (x) => { x.vblend = Object.assign({}, x.vblend, patch); D.rasterize(x); }); E.renderOptions(); E.drawOverlay(); if (E.propbar.render) E.propbar.render(); };
      const n = el.querySelector("#pbBlN"), s = el.querySelector("#pbBlSp");
      for (const x of [n, s]) if (x) x.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") x.dispatchEvent(new Event("change")); });
      if (n) n.onchange = () => set("blend steps", { steps: clamp(Math.round(+n.value || 1), 1, 500) });
      if (s) s.onchange = () => set("blend spacing", { space: clamp(+s.value || 40, 1, 4000) });
      el.querySelector("#pbBlTool").onclick = () => { E.setTool("blend"); };
    });
    E.blend = { toBlendTool, create, separate, refresh, steps, boxOf, centreOf, split, fuse, copied, ctlsOf, blendOf, byId, centroid, ctrlLine, polyOf, ends, styleEnds, state: () => ({ drag: bd ? { over: bd.B ? bd.B.id : null, prev: bd.prev ? bd.prev.length : 0, free: bd.free ? bd.free.length : 0 } : null, ctl: ctl ? { end: ctl.end, acc: ctl.acc, moved: ctl.moved } : null, mode, mapA }), mode: (m) => { if (m !== undefined) { mode = m || ""; mapA = null; } return mode; } };
    if (root.PCBlendPath && root.PCBlendPath.install) root.PCBlendPath.install(E);   // 3.233.0: the path's nodes on the canvas (pcblendpath.js)
  }

  const api = { resample, align, lerpPoly, lerpHex, lerpColor, arcAt, accelT, accelFor, polyOf, steps, countOf, laid, ctrlLine, orient, nearestT, inPoly, stepAt, pointAt, along, stepsBox, linkedIds, draw, edt, contourPixels, contourCanvas, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCBlend = api;
})(typeof window !== "undefined" ? window : globalThis);
