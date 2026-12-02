/* pcshaper.js — THE SHAPER AND THE JOIN TOOL (3.120.0), window.PCShaper.
 *
 * Tim (verbatim): "please fix these and go next" - docs/ILLUSTRATOR-GAP.md Round F item 1 (Shaper + Join; Blob Brush next).
 *
 *   LAYER ▸ ✎ SHAPER (Shift+N): draw a shape roughly and it becomes a clean one - a line, a triangle, a rectangle (or a
 *     turned four-sided shape), a regular polygon (5 - 8 sides), an ellipse - in the foreground colour, one undo step.
 *     SCRIBBLE (a zig-zag) over shapes: across the areas where they overlap = those areas MERGE into one shape; inside one
 *     area only = that area is CUT away (Shape Builder's regions - pcshapebuild.js).
 *   LAYER ▸ ⟗ JOIN TOOL: scrub across the place where two open ends meet - they join; ends that CROSS are trimmed back to
 *     where they cross, ends that stop short are joined straight. The two ends of one open path = it closes. Ends in two
 *     layers = one path (the first one's look). One undo step.
 *   Both are modes (no tool-column button: the pinned tool counts stay); Esc / Enter / ✔ Done = back to the tool before.
 * Pure (Node: scripts/test-ie312000.js): rdp, classify, crossings, joinSubs, closeSub.
 */
(function (root) {
  "use strict";
  const Q = (typeof module !== "undefined" && module.exports) ? require("./pcpath.js") : root.PCPath;
  const r2 = (v) => Math.round(v * 100) / 100;
  /** Ramer-Douglas-Peucker: the polyline's corners within eps */
  function rdp(pts, eps) {
    if (pts.length < 3) return pts.slice();
    const [a, b] = [pts[0], pts[pts.length - 1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);   // L = 0: a loop - distances from the point
    let at = -1, best = -1;
    for (let i = 1; i < pts.length - 1; i++) { const d = L > 1e-9 ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L : Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]); if (d > best) { best = d; at = i; } }
    if (best <= eps) return [a, b];
    return rdp(pts.slice(0, at + 1), eps).slice(0, -1).concat(rdp(pts.slice(at), eps));
  }
  const lenOf = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
  function boxOf(pts) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
  /** how often the stroke turns back along its main direction (a scribble turns back a lot) */
  function reversals(pts) {   // along x and along y - the more of the two (a zig-zag turns back across its own direction)
    const along = (ax) => { let n = 0, last = 0; for (let i = 1; i < pts.length; i++) { const d = pts[i][ax] - pts[i - 1][ax]; if (Math.abs(d) < 0.5) continue; const s = Math.sign(d); if (last && s !== last) n++; last = s; } return n; };
    return Math.max(along(0), along(1));
  }
  /** a rough stroke -> what was meant: {kind: line | triangle | rect | quad | polygon | ellipse | scribble, ...} or null */
  function classify(pts0) {
    const pts = pts0.filter((p, i) => !i || Math.hypot(p[0] - pts0[i - 1][0], p[1] - pts0[i - 1][1]) > 0.5);
    if (pts.length < 4) return null;
    const b = boxOf(pts), diag = Math.hypot(b.w, b.h), len = lenOf(pts); if (diag < 6) return null;
    if (len > 3.2 * diag && reversals(pts) >= 4) return { kind: "scribble", pts };
    const a = pts[0], z = pts[pts.length - 1], closed = Math.hypot(z[0] - a[0], z[1] - a[1]) < Math.max(12, 0.22 * diag);
    if (!closed) {
      const c = rdp(pts, 0.06 * diag);
      return c.length === 2 ? { kind: "line", x0: r2(a[0]), y0: r2(a[1]), x1: r2(z[0]), y1: r2(z[1]) } : null;   // a curve that is not a line: nothing meant
    }
    // closed: smoothed a little (a shaky hand is not a corner), then the corners (RDP on the loop, started at its far
    // point so a corner is never lost at the seam)
    const raw = pts.slice(), n0 = raw.length, sm = raw.map((p, i) => { let sx = 0, sy = 0, c = 0; for (let d = -2; d <= 2; d++) { const q = raw[(i + d + n0) % n0]; sx += q[0]; sy += q[1]; c++; } return [sx / c, sy / c]; });
    pts.splice(0, pts.length, ...sm);
    let far = 0, fd = -1; pts.forEach((p, i) => { const d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > fd) { fd = d; far = i; } });
    const loop = pts.slice(far).concat(pts.slice(0, far + 1)), cs = rdp(loop, 0.07 * diag).slice(0, -1);
    // merge corners closer than 12 % of the size (a wobble is not a corner)
    const corners = []; for (const p of cs) if (!corners.length || Math.hypot(p[0] - corners[corners.length - 1][0], p[1] - corners[corners.length - 1][1]) > 0.12 * diag) corners.push(p);
    if (corners.length > 2 && Math.hypot(corners[0][0] - corners[corners.length - 1][0], corners[0][1] - corners[corners.length - 1][1]) < 0.12 * diag) corners.pop();
    // a "corner" where the outline hardly turns (under 24°) is part of a straight side
    for (let changed = true; changed && corners.length > 3;) {
      changed = false;
      for (let i = 0; i < corners.length; i++) {
        const p = corners[(i - 1 + corners.length) % corners.length], c = corners[i], q = corners[(i + 1) % corners.length];
        const a1 = Math.atan2(c[1] - p[1], c[0] - p[0]), a2 = Math.atan2(q[1] - c[1], q[0] - c[0]); let t = Math.abs(a2 - a1) * 180 / Math.PI; if (t > 180) t = 360 - t;
        if (t < 24) { corners.splice(i, 1); changed = true; break; }
      }
    }
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = Math.max(1, b.w / 2), ry = Math.max(1, b.h / 2);
    const ellDev = pts.reduce((s, p) => s + Math.abs(Math.hypot((p[0] - cx) / rx, (p[1] - cy) / ry) - 1), 0) / pts.length;
    const box = { x: r2(b.x), y: r2(b.y), w: r2(b.w), h: r2(b.h) }, n = corners.length;
    // straight sides? (the points lie on the corners' outline - a polygon; a rounded stroke bulges off it - an ellipse)
    // each corner back on the drawn stroke (smoothing pulls corners in): the drawn point near it farthest from the middle
    { const cx0 = raw.reduce((s, p) => s + p[0], 0) / n0, cy0 = raw.reduce((s, p) => s + p[1], 0) / n0;
      for (let i = 0; i < corners.length; i++) { const k = sm.indexOf(corners[i]); if (k < 0) continue; let best = raw[k], bd = -1; for (let d = -4; d <= 4; d++) { const q = raw[(k + d + n0) % n0], dd = Math.hypot(q[0] - cx0, q[1] - cy0); if (dd > bd) { bd = dd; best = q; } } corners[i] = best; } }
    pts.splice(0, pts.length, ...raw);
    // a rounded stroke BULGES outward from its corners' outline on every side (jitter evens out): mean outward bulge / size
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const bulgeOf = (p) => { let best = Infinity, out = 0; corners.forEach((q, i) => { const r = corners[(i + 1) % n], dx = r[0] - q[0], dy = r[1] - q[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / L2)), px = q[0] + t * dx, py = q[1] + t * dy, d = Math.hypot(px - p[0], py - p[1]); if (d < best) { best = d; out = Math.hypot(p[0] - mx, p[1] - my) - Math.hypot(px - mx, py - my); } }); return out; };
    const bulge = n >= 3 ? pts.reduce((s, p) => s + bulgeOf(p), 0) / pts.length / diag : 1;
    if (n > 8 || n < 3 || (bulge > 0.0045 && ellDev < 0.12)) return Object.assign({ kind: "ellipse" }, box);
    if (n === 3) return { kind: "triangle", pts: corners.map(([x, y]) => [r2(x), r2(y)]) };
    if (n === 4) {
      const ang = corners.map((p, i) => { const q = corners[(i + 1) % 4], t = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI) % 90; return Math.min(t, 90 - t); });
      return ang.every((t) => t < 14) ? Object.assign({ kind: "rect" }, box) : { kind: "quad", pts: corners.map(([x, y]) => [r2(x), r2(y)]) };
    }
    return Object.assign({ kind: "polygon", sides: n }, box);
  }
  /* ---- the Join tool */
  const flat = (c, n) => { const o = []; for (let k = 0; k <= n; k++) o.push(Q.cubicAt(c, k / n)); return o; };
  /** where two cubic segments cross: [{ta, tb, x, y}] (flattened, 32 steps) */
  function crossings(ca, cb) {
    const N = 32, A = flat(ca, N), B = flat(cb, N), out = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const [x1, y1] = A[i], [x2, y2] = A[i + 1], [x3, y3] = B[j], [x4, y4] = B[j + 1], d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
      if (Math.abs(d) < 1e-12) continue;
      const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d, s = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
      if (t >= 0 && t <= 1 && (t < 1 || i === N - 1) && s >= 0 && s <= 1 && (s < 1 || j === N - 1)) {   // a crossing on a step's end is counted once
        const c = { ta: (i + t) / N, tb: (j + s) / N, x: x1 + t * (x2 - x1), y: y1 + t * (y2 - y1) };
        if (!out.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 1e-6)) out.push(c);
      }
    }
    return out;
  }
  const segOf = (p, q) => [p.x, p.y, p.ox, p.oy, q.ix, q.iy, q.x, q.y];
  /** sub A's END joined to sub B's START (orient them first): ends that cross near the join are trimmed back to the crossing
   *  (looking at up to 3 segments from each end); ends that do not cross are joined straight (one node, if they touch) */
  function joinSubs(A0, B0, touch) {
    const A = JSON.parse(JSON.stringify(A0)), B = JSON.parse(JSON.stringify(B0)), na = A.pts.length, nb = B.pts.length;
    for (let i = na - 2; i >= Math.max(0, na - 4); i--) for (let j = 0; j <= Math.min(nb - 2, 2); j++) {
      const X = crossings(segOf(A.pts[i], A.pts[i + 1]), segOf(B.pts[j], B.pts[j + 1]));
      if (!X.length) continue;
      const x = X[0], la = Q.splitCubic(segOf(A.pts[i], A.pts[i + 1]), x.ta)[0], rb = Q.splitCubic(segOf(B.pts[j], B.pts[j + 1]), x.tb)[1];
      const head = A.pts.slice(0, i + 1), tail = B.pts.slice(j + 1);
      head[i] = Object.assign({}, head[i], { ox: la[2], oy: la[3] });
      const mid = Q.anchor(x.x, x.y, la[4], la[5], rb[2], rb[3], false);
      tail[0] = Object.assign({}, tail[0], { ix: rb[4], iy: rb[5] });
      return { closed: false, op: A.op || "add", pts: head.concat([mid], tail), trimmed: true };
    }
    const a = A.pts[na - 1], b = B.pts[0];
    if (Math.hypot(a.x - b.x, a.y - b.y) <= (touch == null ? 1.5 : touch)) {   // they touch: one node, half way
      const m = Q.anchor((a.x + b.x) / 2, (a.y + b.y) / 2, a.ix, a.iy, b.ox, b.oy, false);
      return { closed: false, op: A.op || "add", pts: A.pts.slice(0, -1).concat([m], B.pts.slice(1)), trimmed: false };
    }
    return { closed: false, op: A.op || "add", pts: A.pts.concat(B.pts), trimmed: false };   // a straight join
  }
  /** an open sub's two ends joined: trimmed back to where its end crosses its start (the loop between), else closed - one
   *  node when they touch, a straight side when they don't */
  function closeSub(S0, touch) {
    const n = S0.pts.length; if (n < 2) return null;
    const X = n >= 3 ? crossingOfEnds(S0) : null;
    if (X) return { closed: true, op: S0.op || "add", pts: X };
    const a = S0.pts[0], z = S0.pts[n - 1];
    if (Math.hypot(a.x - z.x, a.y - z.y) <= (touch == null ? 1.5 : touch)) { const m = Q.anchor((a.x + z.x) / 2, (a.y + z.y) / 2, z.ix, z.iy, a.ox, a.oy, false); return { closed: true, op: S0.op || "add", pts: [m].concat(S0.pts.slice(1, -1)) }; }
    return { closed: true, op: S0.op || "add", pts: S0.pts.slice() };
  }
  /** the loop an open sub makes where its last segments cross its first ones: the anchors from the crossing round to it */
  function crossingOfEnds(S0) {
    const P = S0.pts, n = P.length;
    for (let i = n - 2; i >= Math.max(1, n - 4); i--) for (let j = 0; j <= Math.min(i - 2, 2); j++) {
      const ci = segOf(P[i], P[i + 1]), cj = segOf(P[j], P[j + 1]), X = crossings(ci, cj); if (!X.length) continue;
      const x = X[0], left = Q.splitCubic(ci, x.ta)[0], right = Q.splitCubic(cj, x.tb)[1];
      const body = P.slice(j + 1, i + 1).map((p) => Object.assign({}, p));
      body[0] = Object.assign({}, body[0], { ix: right[4], iy: right[5] });
      body[body.length - 1] = Object.assign({}, body[body.length - 1], { ox: left[2], oy: left[3] });
      return [Q.anchor(x.x, x.y, left[4], left[5], right[2], right[3], false)].concat(body);
    }
    return null;
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say;
    if (!E.tools || !Q || !D || !E.ui || !E.ui.addCmd) return;
    let prev = null, stroke = null;
    const back = (id) => { stroke = null; E.setTool(prev && prev !== id ? prev : "move"); E.drawOverlay(); };
    const enter = (id) => { prev = S.tool !== id ? S.tool : prev; E.setTool(id); };
    const bar = (text, id) => `<span style="color:var(--pc-dim)">${text}</span><span class="sep"></span><button type="button" class="ghost" id="${id}">✔ Done</button>`;
    const toolOf = (id, cursor, text, done) => ({
      id, name: id === "shaper" ? "Shaper" : "Join tool", cursor,
      options() { return bar(text, id + "Done"); },
      bindOptions(o) { const b = o.querySelector("#" + id + "Done"); if (b) b.onclick = () => back(id); },
      down(e, fx, fy) { stroke = [[fx, fy]]; E.drawOverlay(); },
      move(e, fx, fy) { if (!stroke) return; const l = stroke[stroke.length - 1]; if (Math.hypot(fx - l[0], fy - l[1]) > 1.2) { stroke.push([fx, fy]); E.drawOverlay(); } },
      up() { const s = stroke; stroke = null; E.drawOverlay(); if (s && s.length > 2) done(s); },
      key(ev) { if (ev.key === "Escape" || ev.key === "Enter") { back(id); return true; } return false; },
      leave() { stroke = null; },
    });
    /* ---- the Shaper */
    const vecOk = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.lpaint && !L.locked && L.visible !== false && L.shape.fillOn !== false && L.shape.kind !== "line" && !L.shape.line);
    function shapeFrom(c) {
      const fg = S.fg || "#000000", base = Object.assign({}, D.SHAPE_DEFAULT, { fill: fg, fillOn: true, stroke: "#000000", strokeW: 2, strokeOn: false, radius: 0, radii: null });
      if (c.kind === "line") return Object.assign(base, { kind: "line", x: c.x0, y: c.y0, w: r2(c.x1 - c.x0), h: r2(c.y1 - c.y0), stroke: fg, strokeW: 3, strokeOn: true });
      if (c.kind === "rect" || c.kind === "ellipse") return Object.assign(base, { kind: c.kind, x: c.x, y: c.y, w: c.w, h: c.h });
      if (c.kind === "polygon") return Object.assign(base, { kind: "polygon", sides: c.sides, x: c.x, y: c.y, w: c.w, h: c.h });
      const p = { subs: [{ closed: true, op: "add", pts: c.pts.map(([x, y]) => Q.anchor(x, y)) }] };   // a triangle / a turned four-sided shape: its corners
      const o = Object.assign(base, { kind: "path", path: p }); Q.syncShape(o); return o;
    }
    const NAMES = { line: "Line", triangle: "Triangle", rect: "Rectangle", quad: "Four-sided shape", polygon: "Polygon", ellipse: "Ellipse" };
    function shaped(pts) {
      const c = classify(pts);
      if (!c) return say("Shaper: that was not a shape - draw a line, a triangle, a rectangle, a polygon or an ellipse (roughly), or scribble over shapes to cut / merge");
      if (c.kind === "scribble") return scribble(c.pts);
      let L = null;
      E.structOp("shaper: " + c.kind, () => {
        L = E.makeLayer(NAMES[c.kind] + (c.kind === "polygon" ? " " + c.sides : ""), S.w, S.h, "shape"); L.shape = shapeFrom(c); D.rasterize(L);
        const A = E.layer(), at = A ? S.layers.indexOf(A) + 1 : S.layers.length; L.parent = A && A.type !== "group" ? A.parent : null;
        S.layers.splice(at, 0, L); S.active = S.layers.indexOf(L);
      });
      say(`Shaper: a clean ${NAMES[c.kind].toLowerCase()}${c.kind === "polygon" ? " (" + c.sides + " sides)" : ""} - scribble over shapes to cut or merge them`);
      return L;
    }
    /** a scribble over shapes: the areas it crosses merged (2 or more) or cut away (one) - Shape Builder's regions */
    function scribble(pts) {
      const SB = E.shapeBuilder; if (!SB) return say("Shaper: Shape Builder is not loaded");
      const hit = (L) => pts.some(([x, y]) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || yi < 0 || xi >= S.w || yi >= S.h) return false; const g = L.canvas.getContext("2d"); return g.getImageData(xi, yi, 1, 1).data[3] > 100; });
      const Ls = S.layers.filter((L) => vecOk(L) && hit(L));
      if (!Ls.length) return say("Shaper: scribble over a shape (or where shapes overlap) to cut or merge");
      SB.build(Ls);
      const ids = []; for (const [x, y] of pts) { const r = SB.regionAt(x, y); if (r >= 0 && !ids.includes(r)) ids.push(r); }
      if (!ids.length) return say("Shaper: the scribble did not cross any part of the shapes");
      SB.commit(ids, ids.length === 1);
      say(ids.length === 1 ? "Shaper: that part cut away" : `Shaper: ${ids.length} parts merged into one shape`);
      return ids.length;
    }
    E.tools.shaper = toolOf("shaper", "crosshair", "Draw a shape roughly - it becomes a clean one. Scribble over shapes: across the overlaps = merge, inside one part = cut. Esc = done", shaped);
    /* ---- the Join tool */
    /** the open ends near a scrub: [{L, si (sub), end: "start" | "end", x, y, d}] nearest first */
    function endsNear(pts, tol) {
      const out = [], near = (x, y) => { let best = Infinity; for (let i = 0; i + 1 < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)); best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y)); } return best; };
      for (const L of S.layers) {
        if (!(L.type === "shape" && L.shape && !L.locked && L.visible !== false && !L.vblend && !L.lpaint && (L.shape.kind === "path" || L.shape.kind === "line"))) continue;
        if (L.shape.kind === "path") Q.fitShape(L.shape);
        const p = L.shape.kind === "path" ? L.shape.path : Q.fromShape(L.shape);
        (p.subs || []).forEach((q, si) => {
          if (q.closed || q.pts.length < 2) return;
          for (const end of ["start", "end"]) { const a = end === "start" ? q.pts[0] : q.pts[q.pts.length - 1], d = near(a.x, a.y); if (d <= tol) out.push({ L, si, end, x: a.x, y: a.y, d }); }
        });
      }
      return out.sort((a, b) => a.d - b.d);
    }
    function joined(pts) {
      const tol = 14 / Math.max(0.05, S.zoom || 1) + 4, ends = endsNear(pts, tol);   // ends within ~14 screen px of the scrub
      const a = ends[0], b = ends.find((e) => e !== a && !(e.L === a.L && e.si === a.si && e.end === a.end));
      if (!a || !b) return say("Join: scrub across the place where two open ends meet (or the two ends of one open path)");
      let res = null;
      E.structOp("join", () => {
        const toPath = (L) => { if (L.shape.kind !== "path") L.shape = Q.toPathShape(L.shape); };
        toPath(a.L); if (b.L !== a.L) toPath(b.L);
        const PA = a.L.shape.path, subA = PA.subs[a.si];
        if (b.L === a.L && b.si === a.si) {   // its own two ends: closed
          const c = closeSub(subA); PA.subs[a.si] = c; res = "closed";
        } else {
          const A = a.end === "end" ? subA : Q.reverseSub(subA), subB = b.L.shape.path.subs[b.si], B = b.end === "start" ? subB : Q.reverseSub(subB);
          const j = joinSubs(A, B, 1.5); delete j.trimmed; PA.subs[a.si] = j;
          if (b.L === a.L) PA.subs.splice(b.si, 1);
          else { b.L.shape.path.subs.splice(b.si, 1); if (!b.L.shape.path.subs.length) S.layers.splice(S.layers.indexOf(b.L), 1); else { Q.syncShape(b.L.shape); D.rasterize(b.L); } }
          res = "joined";
        }
        Q.syncShape(a.L.shape); D.rasterize(a.L); S.active = S.layers.indexOf(a.L);
      });
      say(res === "closed" ? `Join: “${a.L.name}” closed` : `Join: the two ends joined into “${a.L.name}”`);
      return res;
    }
    E.tools.join = toolOf("join", "crosshair", "Scrub across where two open ends meet - joined (crossing ends trimmed). The two ends of one path = it closes. Esc = done", joined);
    // the stroke being drawn
    (E.overlayHooks = E.overlayHooks || []).push((g) => {
      if (!stroke || (S.tool !== "shaper" && S.tool !== "join")) return;
      g.lineWidth = 2 / Math.max(0.05, S.zoom || 1); g.strokeStyle = S.tool === "join" ? "rgba(255,140,0,0.9)" : "rgba(38,128,235,0.9)"; g.lineJoin = "round"; g.lineCap = "round";
      g.beginPath(); stroke.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    });
    E.ui.addCmd("layer.shaper", "✎ Shaper", "Shift+N", () => { if (!S.w) return say("open a picture first"); enter("shaper"); say("Shaper: draw a shape roughly; scribble over shapes to cut / merge; Esc = done"); });
    E.ui.addCmd("layer.jointool", "⟗ Join Tool", "", () => { if (!S.w) return say("open a picture first"); enter("join"); say("Join: scrub across two open ends; Esc = done"); });
    const M = E.ui.MENUS.find(([x]) => x === "Layer"); if (M) M[1].push("layer.shaper", "layer.jointool");
    E.shaper = { shaped, scribble, joined, endsNear, classify };
  }

  const api = { rdp, classify, reversals, crossings, joinSubs, closeSub, crossingOfEnds, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCShaper = api;
})(typeof window !== "undefined" ? window : globalThis);
