/* bitGen Studio — ext/pushpulldock/ppsurf.js (3.176.0): ✏ DRAW ON A CURVED SURFACE in the 📏 Sketcher (window.PPSurf / require()) -
 * release S1 of the surface-sketch plan (claude/PROPOSAL-SURFACE-SKETCH.md, agreed with Tim on 4 Dec 2026).
 *
 * Tim (verbatim): "fusion has difficulties with starting a new shape on a curved or irregular surface, first have to draw a plane
 * then project to the surface which also has issues. can we automate it and make it so we can draw on the surface?"
 *
 * ✏ Draw on it (a solid's panel - then click where; or ◇ Pick ▸ Faces ▸ ✏ Draw on it): a plane touching the solid at that point
 *   becomes the sketch plane (hidden; the view looks straight at it) and ╱ Line / ▭ Rectangle / ◯ Circle / ⬠ Polygon draw on it;
 *   T Text… adds lettering (the font's own outlines). Every closed shape shows at once LAID ON the surface (orange). Lay:
 *   ⤓ Project (straight down the plane's normal) or ◠ Wrap (like a decal - its sizes kept along the surface: exact on spheres,
 *   cylinders and cones, else projected). ✓ Finish = a "✏ Surface sketch" step in the solid's timeline at its marker (the drawn
 *   shapes used up); its curves stay drawn on the solid (blue). ✎ it: Lay / Turn / Size / Move X / Move Y, live.
 *   The curves are OpenCascade's (static/body3docc.js surfSketch: a fence per loop cut with the solid - exact); the live preview
 *   here lays the same points with the same maths (static/body3d.js layMap) on the solid's mesh.
 *   3.177.0 (S2): ✓ Finish opens the step set to ⧈ EMBOSS (the chooser): Use - Sketch only / ⧈ Emboss / ▣ Deboss; Height / Depth
 *   (an arrow on the model too); Flat top / floor. They FOLLOW the surface (the golf-ball case): body3docc surfMaterial.
 *   3.178.0 (S3): + ⬆ Boss / ⬇ Pocket (straight along the sketch plane's normal: a flat top the height above the highest point
 *   under it / a flat floor the depth below the lowest) / ⌧ Cut through.
 *   3.179.0 (S4): open ╱ LINES drawn on the plane are laid on the surface too - Use 〰 Pipe along its lines (⌀, sits on it / half
 *   sunk / a groove); a sketch of lines only opens the chooser at 〰.
 *   3.235.0 (Tim: "could we add references to a face … a cutout for a clock … when the shape is irregular"): 🖼 Picture… in the bar
 *   puts a reference picture on the plane touching the face here (a 🖼 canvas - ppcanvas.js: 📏 Calibrate / move / turn it), and
 *   ✂ Trace (its chip) lays the picture's outline on the surface like a text - ✓ Finish ▸ ⌧ Cut through / ⬇ Pocket / ▣ Deboss.
 *   3.557.0: 📍 each text where you click (all of them landed on the one spot first clicked) and 🧊 Own solid - the lettering / shapes raised as
 *   a solid of their own, in the bar's colour (letters raised on a panel had the panel's colour: nobody could read them).
 * Pure (Node: scripts/test-pp317600.js): subsToProfiles, worldFrame, localFrame, faceProfiles, drawnFaces, kindAt, previewLines,
 *   (the step's words: ppsolid labelOf).
 */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const SO = () => root.PPSolid || req("./ppsolid.js"), B3 = () => root.Body3D || req("../../static/body3d.js"), G = () => root.PPGeo || req("./ppgeo.js");
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; };
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const MM = 1000;

  /* ================================ pure ================================ */
  function area2s(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  function inPoly(p, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1] || 1e-30) + a[0]) c = !c; } return c; }
  /** a font's outlines (pcpath subs - y DOWN, absolute Bézier handles) -> profiles [{outer, holes, area}] (y up, × k, + dx / dy):
      a loop inside an odd number of others is a hole of the smallest one round it ("o", "e", "8" …) */
  function subsToProfiles(subs, k, dx, dy) {
    const K = k || 1, X0 = dx || 0, Y0 = dy || 0, near = (a, b) => Math.abs(a - b) < 1e-9, pt = (x, y) => [r6(x * K + X0), r6(-y * K + Y0)], loops = [];
    for (const sb of subs || []) {
      const P = (sb && sb.pts) || []; if (P.length < 2) continue;
      const segs = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], A = pt(a.x, a.y), Bp = pt(b.x, b.y);
        const ox = a.ox == null ? a.x : a.ox, oy = a.oy == null ? a.y : a.oy, ix = b.ix == null ? b.x : b.ix, iy = b.iy == null ? b.y : b.iy;
        const straight = near(ox, a.x) && near(oy, a.y) && near(ix, b.x) && near(iy, b.y);
        if (straight && Math.hypot(Bp[0] - A[0], Bp[1] - A[1]) < 1e-9) continue;
        segs.push(straight ? { k: "L", a: A, b: Bp } : { k: "B", a: A, c1: pt(ox, oy), c2: pt(ix, iy), b: Bp });
      }
      if (!segs.length || (segs.length < 3 && segs.every((g) => g.k === "L"))) continue;
      segs[segs.length - 1].b = segs[0].a.slice();                     // closed exactly
      const poly = B3().segPoly(segs), ar = area2s(poly); if (Math.abs(ar) < 1e-9) continue;
      loops.push({ segs, poly, area: Math.abs(ar) });
    }
    const probe = (L) => { const a = L.poly[0], b = L.poly[1] || a; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const info = loops.map((L, i) => { const p = probe(L), outs = loops.filter((M, j) => j !== i && M.area > L.area && inPoly(p, M.poly)); return { depth: outs.length, parent: outs.sort((a, b) => a.area - b.area)[0] || null }; });
    const out = new Map();
    loops.forEach((L, i) => { if (info[i].depth % 2 === 0) out.set(L, { outer: L.segs, holes: [], area: L.area }); });
    loops.forEach((L, i) => { if (info[i].depth % 2 === 1 && info[i].parent && out.has(info[i].parent)) { const pr = out.get(info[i].parent); pr.holes.push(L.segs); pr.area -= L.area; } });
    return [...out.values()];
  }
  /** profiles moved so their box's middle is at (cx, cy) - {profiles, w, h} */
  function centred(profiles, cx, cy) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    profiles.forEach((pr) => B3().segPoly(pr.outer).forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }));
    if (!(x0 <= x1)) return { profiles: [], w: 0, h: 0 };
    const dx = (cx || 0) - (x0 + x1) / 2, dy = (cy || 0) - (y0 + y1) / 2, mv = (L) => B3().xformSegs(L, 1, 0, dx, dy);
    return { profiles: profiles.map((pr) => ({ outer: mv(pr.outer), holes: pr.holes.map(mv), area: pr.area })), w: x1 - x0, h: y1 - y0 };
  }
  /** the tangent plane at a picked point (hit {p, n} in the solid's space) in the world: {o, n, X, Y} - X level when it can be
      (as the sketch plane's own: ppplane basis) */
  function worldFrame(so, hit) {
    const R = so.fr.R, o = SO().toWorld(so.fr, hit.p), n = unit([0, 1, 2].map((i) => hit.n[0] * R[0][i] + hit.n[1] * R[1][i] + hit.n[2] * R[2][i]));
    const up = Math.abs(n[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], X = unit(cross(up, n));
    return { o, n, X, Y: cross(n, X) };
  }
  /** that frame in the solid's own space (mm): the step's at {o, x, n} */
  function localFrame(so, W) {
    const R = so.fr.R, dirL = (w) => unit([dot(w, R[0]), dot(w, R[1]), dot(w, R[2])]);
    return { o: SO().toLocal(so.fr, W.o).map(r6), x: dirL(W.X).map(r6), n: dirL(W.n).map(r6) };
  }
  /** the faces drawn since the sketch began (ids from n0 on, no group) that lie in its plane */
  function drawnFaces(M, n0, W, tol) {
    const t = tol || 1e-4;
    return M.f.filter((F) => F.id >= n0 && !F.grp && F.loops.every((l) => l.every((i) => Math.abs(dot(sub(M.v[i], W.o), W.n)) < t))).map((F) => F.id);
  }
  /** 3.179.0: the loose LINES drawn since the sketch began, in its plane, chained into open polylines of the plane's 2D mm
      ({paths, ids}) - a 〰 pipe's path (a closed ring of lines makes a face, not a line) */
  function drawnPaths(M, n0, W, tol) {
    const t = tol || 1e-4, on = (i) => Math.abs(dot(sub(M.v[i], W.o), W.n)) < t;
    const E = (M.e || []).filter((x) => x.id >= n0 && !x.grp && on(x.a) && on(x.b)), adj = new Map(), used = new Set(), paths = [];
    E.forEach((x) => { [x.a, x.b].forEach((v) => { if (!adj.has(v)) adj.set(v, []); adj.get(v).push(x); }); });
    const walk = (v0) => { const pl = [v0]; let v = v0; for (;;) { const nx = (adj.get(v) || []).find((x) => !used.has(x.id)); if (!nx) break; used.add(nx.id); v = nx.a === v ? nx.b : nx.a; pl.push(v); if (v === v0) break; } return pl; };
    [...adj.keys()].filter((v) => adj.get(v).length !== 2).concat([...adj.keys()]).forEach((v) => { if ((adj.get(v) || []).some((x) => !used.has(x.id))) { const pl = walk(v); if (pl.length > 1) paths.push(pl); } });
    const to2 = (i) => { const d = sub(M.v[i], W.o); return [r6(dot(d, W.X) * MM), r6(dot(d, W.Y) * MM)]; };
    return { paths: paths.map((pl) => pl.map(to2)), ids: E.map((x) => x.id) };
  }
  /** faces of the plane -> profiles in its 2D millimetres (a 16+ sided even polygon = a true circle, as Extrude reads them) */
  function faceProfiles(M, fids, W) {
    const out = [];
    for (const id of fids || []) {
      const F = G().face(M, id); if (!F) continue;
      const L = F.loops.map((l) => l.map((i) => { const d = sub(M.v[i], W.o); return [r6(dot(d, W.X) * MM), r6(dot(d, W.Y) * MM)]; }));
      if (L[0].length < 3) continue;
      out.push({ outer: SO().loopSegs(L[0]), holes: L.slice(1).filter((h) => h.length > 2).map((h) => SO().loopSegs(h)), area: Math.abs(area2s(L[0])) - L.slice(1).reduce((a, h) => a + Math.abs(area2s(h)), 0) });
    }
    return out;
  }
  /** the surface Wrap follows at p (the solid's space) on its OpenCascade mesh: the face nearest p - or, within reach of it, the
      biggest (a golf ball's, not the dimple under the click) - as the engine's surfaceAt -> {kind, prm} (plane / other = project) */
  function kindAt(m, p, reach) {
    const K = new Map((m && m.faceKinds || []).map((x) => [String(x[0]), x])), V = m.vertices, T = m.triangles, P = (i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]];
    const faces = (m.faceGroups || []).map((g) => {
      let d = Infinity, a = 0;
      for (let i = g[0]; i + 2 < g[0] + g[1]; i += 3) { const A = P(T[i]), Bp = P(T[i + 1]), C = P(T[i + 2]); d = Math.min(d, B3().triDist(p, A, Bp, C)); a += Math.hypot(...cross(sub(Bp, A), sub(C, A))) / 2; }
      return { id: String(g[2]), d, a };
    }).sort((x, y) => x.d - y.d);
    if (!faces.length) return { kind: "other" };
    let best = faces[0];
    for (const f of faces) { if (f.d > faces[0].d + (reach || 0)) break; if (f.a > best.a) best = f; }
    const k = K.get(best.id); return k ? { kind: k[1], prm: k[2] || null } : { kind: "other" };
  }
  /** the live preview: each loop's points laid by map and found on the mesh (down each point's normal, the surface nearest it -
      as the engine's band) -> polylines in the solid's space (a point that misses breaks the line) */
  function previewLines(X, profiles, map, step, big) {
    const lines = [];
    for (const pr of profiles || []) for (const loop of [pr.outer].concat(pr.holes || [])) {
      let cur = [];
      const put = () => { if (cur.length > 1) lines.push(cur); cur = []; };
      for (const g of loop) for (const q of B3().segPts(g, step)) {
        const s = map(q[0], q[1]), n = unit(s.n), H = X.hits(add(s.p, mul(n, big)), mul(n, -1));
        let best = null; for (const h of H) { const ht = big - h.t; if (h.s < 0 && (!best || Math.abs(ht) < Math.abs(best))) best = ht; }
        if (best == null) { put(); continue; }
        cur.push(add(s.p, mul(n, best)));
      }
      put();
    }
    return lines;
  }
  /** 3.557.0: where a ray (world) meets the sketch's plane, in its millimetres (null: beside it) */
  function planeAt(W, r) { const den = dot(W.n, r.d); if (Math.abs(den) < 1e-9) return null; const t = dot(sub(W.o, r.o), W.n) / den; if (!(t > 0)) return null; const d = sub(add(r.o, mul(r.d, t)), W.o); return [r6(dot(d, W.X) * MM), r6(dot(d, W.Y) * MM)]; }
  const pure = { planeAt, subsToProfiles, centred, worldFrame, localFrame, drawnFaces, drawnPaths, faceProfiles, kindAt, previewLines, inPoly, area2s };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), S = () => root.PPSolid;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const SS = { on: false, sid: null, W: null, at: null, n0: 0, texts: [], how: "project", grp: null, kind: null, note: "", busy: false, tform: false, tseq: 0 };
  const IDX = new WeakMap(), pend = new Set();
  const idxOf = (m) => { if (!IDX.has(m)) IDX.set(m, B3().rayIndex(m)); return IDX.get(m); };
  const solid = () => { const st = ST(); return st && st.M && SS.sid != null ? S().solidOf(st.M, SS.sid) : null; };
  /** a solid's mesh as it is now (built when missing - async; the overlay is drawn again when it is in) */
  function meshNow(so) {
    const m = S().meshCached(so); if (m) return m;
    const key = so.id + "|" + JSON.stringify(so.body);
    if (S().read) S().read(so);
    if (!pend.has(key)) { pend.add(key); S().buildMesh(so).then((r) => { const st = ST(), x = st && st.M && S().solidOf(st.M, so.id); if (x && JSON.stringify(x.body) === JSON.stringify(so.body)) S().cacheMesh(x, r.mesh); }).catch(() => {}).finally(() => { pend.delete(key); overlay(); }); }
    return null;
  }
  const spanMm = (m) => { let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; const V = m.vertices; for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], V[i + k]); hi[k] = Math.max(hi[k], V[i + k]); } return Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1; };

  /** the sketch now: the drawn faces + the texts (the plane's mm) */
  function current() {
    const st = ST(); if (!st || !st.M || !SS.on) return { ids: [], profiles: [], paths: [], eids: [] };
    const ids = drawnFaces(st.M, SS.n0, SS.W), dp = drawnPaths(st.M, SS.n0, SS.W);   // 3.179.0: + the open lines
    return { ids, profiles: faceProfiles(st.M, ids, SS.W).concat(...SS.texts.map((t) => t.profiles)), paths: dp.paths, eids: dp.ids };
  }
  function mapFor(so, m, profiles) {
    let span = 1; profiles.forEach((pr) => B3().segPoly(pr.outer).concat(pr.outer.filter((g) => g.b).map((g) => g.b)).forEach((q) => { span = Math.max(span, Math.abs(q[0]) * 2, Math.abs(q[1]) * 2); }));
    let kind = "plane", prm = null; SS.note = "";
    if (SS.how === "wrap") {
      const k = kindAt(m, SS.at.o, span * 0.25);
      if (k.kind === "sphere" || k.kind === "cylinder" || k.kind === "cone") { kind = k.kind; prm = k.prm; SS.note = "◠ on a " + k.kind + (k.prm && k.prm.r ? " r " + (Math.round(k.prm.r * 100) / 100) + " mm" : "") + " - sizes kept along it"; }
      else SS.note = k.kind === "plane" ? "◠ a flat face - the same as Project" : "◠ Wrap is exact on spheres, cylinders and cones - this face is free-form, so it is projected";
    }
    return { map: B3().layMap(kind, prm, SS.at), span };
  }

  /* ---------------- the overlay: the sketch being drawn (orange) + every finished surface sketch (blue), on the solids */
  function overlay() {
    const st = ST(), V = st && st.V; if (!V || !V.T) return;
    const T = V.T;
    if (SS.grp) { SS.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); V.scene.remove(SS.grp); SS.grp = null; }
    if (!st.M) return;
    const g = new T.Group(); g.name = "pp-surf"; SS.grp = g; V.hideOnShot = (V.hideOnShot || []).filter((x) => x.name !== "pp-surf").concat([g]);
    const clip = V.clip || null;
    const lines = (segPairs, col, top) => {
      if (!segPairs.length) return;
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(segPairs, 3));
      g.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: col, depthTest: !top, clippingPlanes: clip })));   // top: over everything (the drawn shapes sit in front of it on the plane)
      if (top) return;
      const geo2 = new T.BufferGeometry(); geo2.setAttribute("position", new T.Float32BufferAttribute(segPairs, 3));   // faint where the solid hides it
      g.add(new T.LineSegments(geo2, new T.LineBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: 0.3, clippingPlanes: clip })));
    };
    const hidden = V.only || null;
    for (const so of S().solids(st.M)) {
      if (hidden && !hidden.has(so.gid)) continue;
      const roll = B3().rollOf ? B3().rollOf(so.body) : so.body.features.length;
      // 3.355.0: the sheet's seams - ✂ slit (purple, over its cut), 🧴 glue (green), ┄ score (orange) - drawn from the drawing itself in its
      // plane, a hair above the face (a seam may run past the sheet's edges, so it is not laid on the surface)
      const SEAMCOL = { slit: 0x9b30d9, glue: 0x2e9e44, score: 0xe07a10 };
      const seamFs = so.body.features.filter((f, i) => f.type === "surfsketch" && f.use === "seam" && !f.off && i < roll);
      if (seamFs.length) {
        try {
          const pl = B3().plan(root.PPParams ? root.PPParams.bodyNow(so) : so.body, (id) => (so.sk || {})[id] || null), ops = (pl.job && pl.job.ops) || [], byC = new Map();
          seamFs.forEach((f) => { const op = ops.find((o) => o.op === "surfsketch" && o.id === f.id); if (!op || !op.at) return; const c = SEAMCOL[f.seam] || SEAMCOL.score, pos = byC.get(c) || []; byC.set(c, pos);
            const n = op.at.n || [0, 0, 1], e = 0.02, Lw = root.PPFlat && root.PPFlat.seamLines ? root.PPFlat.seamLines(op) : [];
            Lw.forEach((P) => { for (let i = 0; i + 1 < P.length; i++) pos.push(...SO().toWorld(so.fr, P[i].map((v, k) => v + n[k] * e)), ...SO().toWorld(so.fr, P[i + 1].map((v, k) => v + n[k] * e))); }); });
          byC.forEach((pos, c) => lines(pos, c));
        } catch (er) { /* the build shows its own error */ }
      }
      const only = new Set(so.body.features.filter((f, i) => f.type === "surfsketch" && !f.off && i < roll && (!f.use || f.use === "sketch")).map((f) => f.id)); if (!only.size) continue;   // 3.177.0: an emboss / deboss shows itself
      const m = meshNow(so); if (!m || !m.sketches) continue;
      const pos = [];
      m.sketches.filter((sk) => only.has(sk.id)).forEach((sk) => { const L = sk.lines || []; for (let i = 0; i + 2 < L.length; i += 3) pos.push(...SO().toWorld(so.fr, [L[i], L[i + 1], L[i + 2]])); });
      lines(pos, 0x2680eb);
    }
    if (SS.on) {
      const so = solid(), m = so && meshNow(so);
      if (so && m) {
        const cur = current(), lines2 = cur.paths.map((pl) => ({ outer: pl.slice(1).map((b, i) => ({ k: "L", a: pl[i], b })), holes: [] })), both = cur.profiles.concat(lines2);
        if (both.length) {
          const mp = mapFor(so, m, both), big = spanMm(m) * 2 + 10, pos = [];
          previewLines(idxOf(m), both, mp.map, Math.max(mp.span / 160, 0.01), big).forEach((L) => { for (let i = 0; i + 1 < L.length; i++) pos.push(...SO().toWorld(so.fr, L[i]), ...SO().toWorld(so.fr, L[i + 1])); });
          lines(pos, 0xf59e2c, true);
        }
      }
    }
    V.scene.add(g); V.draw();
    bar();
  }

  /* ---------------- the bar (top left of the view) */
  function css() {
    if (doc.getElementById("ppSurfCss")) return;
    const s = doc.createElement("style"); s.id = "ppSurfCss";
    s.textContent = "#ppSurfBar{position:absolute;left:8px;top:8px;z-index:7;display:flex;flex-wrap:wrap;align-items:center;gap:4px;max-width:calc(100% - 330px);background:var(--panel,#1f1c17);border:1px solid var(--tiger,#f59e2c);border-radius:6px;padding:4px 6px;font-size:11px;box-shadow:0 6px 20px #0008}"
      + "#ppSurfBar button{font-size:11px;padding:1px 6px}#ppSurfBar button.on{background:var(--tiger,#f59e2c);color:#111}#ppSurfBar .t{color:var(--tiger,#f59e2c);font-weight:600}#ppSurfBar .d{color:var(--dim,#999)}"
      + "#ppSurfBar .row{display:flex;flex-wrap:wrap;gap:4px;align-items:center;width:100%}#ppSurfBar input,#ppSurfBar select{font-size:11px;padding:1px 3px}#ppSurfBar .chip{border:1px solid var(--line,#555);border-radius:9px;padding:0 4px}";
    doc.head.appendChild(s);
  }
  function bar() {
    const v = doc.getElementById("ppView"); let b = doc.getElementById("ppSurfBar");
    if (!SS.on) { if (b) b.remove(); return; }
    if (!v) return; css();
    if (!b) { b = el("div"); b.id = "ppSurfBar"; b.dataset.ownkeys = "1"; ["pointerdown", "pointerup", "click", "dblclick", "wheel", "contextmenu", "keydown"].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation())); v.appendChild(b); }
    if (b.contains(doc.activeElement) && doc.activeElement.tagName !== "BUTTON") return;   // typing a text: left as it is
    b.style.top = doc.getElementById("ppPathBar") ? "44px" : "8px";
    b.innerHTML = "";
    const btn = (txt, title, fn, on, dis, host) => { const x = el("button", "ghost" + (on ? " on" : ""), txt); x.type = "button"; x.title = title; x.disabled = !!dis; x.onclick = fn; (host || b).appendChild(x); return x; };
    const so = solid(), cur = current(), n = cur.profiles.length + cur.paths.length, pl = root.PPSketchPlane && root.PPSketchPlane.get();
    b.appendChild(el("span", "t", "✏ On " + (so ? so.name : "the solid")));
    b.appendChild(el("span", "d", n ? [cur.profiles.length ? cur.profiles.length + " shape" + (cur.profiles.length === 1 ? "" : "s") : "", cur.paths.length ? cur.paths.length + " line" + (cur.paths.length === 1 ? "" : "s") + " (a 〰 pipe's path)" : ""].filter(Boolean).join(" + ") + " laid on it" : "draw on the plane touching it here: ▭ ◯ ⬠ (shapes), ╱ open lines (a pipe's path) or T Text…"));
    btn("T Text…", "Lettering - the font's own outlines, centred where you clicked", () => { SS.tform = !SS.tform; SS.pform = false; bar(); }, SS.tform);
    btn("🖼 Picture…", "A reference picture on the face here (a clock, a logo …) - 📏 calibrate it to its real size, then ✂ Trace: its outline is laid on the surface (3.235.0)", () => { SS.pform = !SS.pform; SS.tform = false; bar(); }, SS.pform).id = "ppSurfPic";
    btn("⤓ Project", "Lay it straight down onto the surface", () => setHow("project"), SS.how === "project");
    btn("◠ Wrap", "Lay it like a decal - its sizes kept along the surface (exact on spheres, cylinders and cones)", () => setHow("wrap"), SS.how === "wrap");
    if (!pl || pl.label !== SS.label) btn("⊥ Back on the surface", "The sketch plane was ended - set it again (and look straight at it)", () => plane());
    btn("✓ Finish", "Make it a ✏ Surface sketch step of the solid (the drawn shapes are used up)", () => finish(), false, !n || SS.busy).id = "ppSurfOk";
    btn("✕", "Stop drawing on the surface (the shapes you drew stay - Ctrl+Z takes them back)", () => end(true));
    btn("🧊 Own solid", "What is drawn here, raised as a solid of its OWN in the bar's colour (white letters on a grey panel) - ✓ Finish makes it part of this solid", () => ownSolid(), false, !cur.profiles.length || SS.busy).id = "ppSurfOwn";
    if (SS.note) { const r = el("div", "row"); r.appendChild(el("span", "d", SS.note)); b.appendChild(r); }
    if (SS.texts.length) { const r = el("div", "row"); SS.texts.forEach((t, i) => { const c = el("span", "chip", (t.pic != null ? "🖼 " : "T ") + t.text + " "); btn("✕", "Take this text out", () => { SS.texts.splice(i, 1); overlay(); }, false, false, c); r.appendChild(c); }); b.appendChild(r); }
    // 3.235.0: 🖼 the canvases lying on this face (✂ Trace each into the sketch) + the picture form
    const CV = root.PPCanvas, st0 = ST(), faceCv = CV && st0 && st0.M && Array.isArray(st0.M.canvases) ? st0.M.canvases.filter((c) => !c.hidden && Math.abs(dot(c.plane.n, SS.W.n)) > 0.98) : [];
    if (faceCv.length) { const r = el("div", "row"); faceCv.forEach((c) => { const x = btn("✂ Trace " + c.name, "Lay this picture's outline on the surface (the shape the ✓ Finish step cuts / raises) - 📏 calibrate it first", () => CV.traceIntoSurf(c), false, false, r); x.dataset.trace = String(c.id); }); b.appendChild(r); }
    if (SS.pform && CV) {
      const r = el("div", "row"), host = el("div"); host.style.width = "100%"; r.appendChild(host);
      const ok = el("button", "ghost", "✓ Place"); ok.type = "button"; ok.id = "ppSurfPicOk"; ok.onclick = () => { if (!SS.pendPic) { say("🖼 pick a picture first"); return; } const p = SS.pendPic; SS.pendPic = null; SS.pform = false; CV.placeOnFace(p, SS).then(() => bar()); };
      r.appendChild(ok); b.appendChild(r);
      if (root.H3PicPick && root.H3PicPick.mount) root.H3PicPick.mount(host, { title: "The picture", onPick: (p) => { SS.pendPic = p; } }); else host.appendChild(el("span", "d", "the picture picker (pppicpick.js) did not load"));
    }
    if (SS.tform) {
      const r = el("div", "row"), tx = el("input"); tx.type = "text"; tx.id = "ppSurfText"; tx.placeholder = "Text"; tx.value = SS.lastText || ""; tx.style.width = "110px";
      const fs = el("select"); fs.id = "ppSurfFont"; fs.setAttribute("data-h3fonts", "1"); [SS.font || "Arial"].forEach((f) => { const o = el("option", "", f); o.value = f; fs.appendChild(o); }); fs.value = SS.font || "Arial";
      const hs = el("input"); hs.type = "text"; hs.id = "ppSurfSize"; hs.title = "the letters' height (metres - or 10mm, 1cm …)"; hs.value = SS.tsize ? G().fmtLen(SS.tsize / MM) : ""; hs.placeholder = "Height"; hs.style.width = "64px";
      const add2 = el("button", "ghost", "＋ Add"); add2.type = "button"; add2.id = "ppSurfAddText"; add2.onclick = () => addText(tx.value, fs.value, hs.value);
      tx.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); add2.click(); } };
      r.appendChild(tx); r.appendChild(fs); r.appendChild(hs); r.appendChild(add2);
      btn("📍 Where I click", "On: type a text, Enter, then click where its middle goes - and the next one (off: in the middle, where you clicked the solid)", () => { SS.pin = !SS.pin; if (!SS.pin) SS.arm = null; bar(); }, !!SS.pin, false, r).id = "ppSurfPin"; b.appendChild(r);
      if (SS.refocus) { SS.refocus = false; tx.focus({ preventScroll: true }); tx.select(); }
    }
  }
  /** 3.557.0: 📍 a text waiting for its place - the next click on the view is it (the drawing tool does not get that click) */
  function onPlace(e) {
    const st = ST(), V = st && st.V; if (!SS.on || !SS.arm || !V || e.target !== V.canvas || e.button) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.type !== "pointerdown") { if (e.type === "pointerup") SS.eat = false; return; }
    const q = planeAt(SS.W, V.ray(e)); if (!q) return;
    const a = SS.arm; SS.arm = null; SS.eat = true; a.profiles = centred(a.profiles, q[0], q[1]).profiles; SS.texts.push(a); SS.tform = true; SS.refocus = true;
    if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur();
    say("T \"" + a.text + "\" is there · type the next one, or ✓ Finish / 🧊 Own solid"); overlay();
  }
  const eatUp = (e) => { const V = ST() && ST().V; if (SS.eat && V && e.target === V.canvas) { e.stopImmediatePropagation(); if (e.type === "click" || e.type === "pointerup") SS.eat = false; } };
  if (root.addEventListener) { root.addEventListener("pointerdown", onPlace, true); root.addEventListener("pointerup", eatUp, true);
    root.addEventListener("keydown", (e) => { if (e.key === "Escape" && SS.on && SS.arm) { SS.arm = null; e.preventDefault(); e.stopImmediatePropagation(); say("📍 that text was not placed"); } }, true); }
  /** 3.557.0: 🧊 what is drawn here as a solid of its own: raised by embossHeight, in the bar's colour, standing on the surface's plane */
  function ownSolid() {
    const st = ST(), so = solid(); if (!so || SS.busy || !S().create) return Promise.resolve(null);
    const cur = current(); if (!cur.profiles.length) { say("🧊 draw a closed shape or add T Text… first"); return Promise.resolve(null); }
    const W = SS.W, k = "k" + Date.now().toString(36) + "w", ids = cur.ids.slice(), n = SS.texts.length, name = n === 1 && !ids.length ? "Text " + SS.texts[0].text : n ? "Lettering" : "Shapes";
    const spec = { name: name.slice(0, 40), col: st.color && /^#/.test(st.color) ? st.color : null, fr: { o: W.o.slice(), R: [W.X.slice(), W.Y.slice(), W.n.slice()], s: 1 / MM }, sk: { [k]: { shapeProfiles: JSON.parse(JSON.stringify(cur.profiles)) } },
      feat: { type: "extrude", sketch: k, profiles: "all", dist: String(Math.min(embossHeight(cur.profiles), SS.tsize && n ? Math.max(0.2, SS.tsize * 0.1) : Infinity)), dir: "one", dist2: "1", z: "0", mode: "new" }, gone: ids };
    if (n) spec.atol = 0.45;                                             // letters: 430 triangles each with a solid's fineness
    end(); return S().create(spec);
  }
  function setHow(h) { SS.how = h === "wrap" ? "wrap" : "project"; overlay(); }
  /** T a text's outlines (the image editor's OpenType engine, pcotype.js) centred on the touch point */
  async function addText(text, font, sizeTxt) {
    const t = String(text || "").trim(); if (!t) { say("T type the text first"); return; }
    const O = root.PCOType; if (!O) { say("T the OpenType engine (the image editor's pcotype.js) is not loaded"); return; }
    let h = null; if (String(sizeTxt || "").trim()) { const v = G().parseVcb(String(sizeTxt).replace(/\s+/g, "")); if (v && v.vals.length && v.vals[0] > 0) h = v.vals[0] * MM; }
    const so = solid(), m = so && S().meshCached(so);
    if (!(h > 0)) h = SS.tsize || Math.max(1, S().nice(m ? spanMm(m) * 0.08 : 10));
    SS.lastText = t; SS.font = font || "Arial"; SS.tsize = h;
    const seq = ++SS.tseq, F = await O.load({ font: SS.font, weight: 400 });
    if (seq !== SS.tseq || !SS.on) return;
    if (!F) { say("T no font file for \"" + SS.font + "\" on this computer - pick another font"); return; }
    const em = 100, o = O.outline(F, t, { size: em, x: 0, baseline: 0 });   // em-sized, then scaled so the capitals are h high
    const cap = (F.capHeight || (F.unitsPerEm || 1000) * 0.7) / (F.unitsPerEm || 1000) * em;
    const pr = subsToProfiles(o.subs, h / cap, 0, 0), c = centred(pr, 0, 0);
    if (!c.profiles.length) { say("T \"" + t + "\" has no outlines in " + SS.font); return; }
    if (SS.pin) { SS.arm = { text: t, font: SS.font, size: h, profiles: c.profiles }; say("📍 \"" + t + "\" - click where its middle goes (Esc: not this one)"); return; }
    SS.texts.push({ text: t, font: SS.font, size: h, profiles: c.profiles }); SS.tform = false;
    say("T \"" + t + "\" - " + G().fmtLen(h / MM) + " high, laid on the surface · ✓ Finish (✎ the step later: turn / size / move)");
    overlay();
  }

  /* ---------------- start / finish */
  function plane() {
    const so = solid(), PS = root.PPSketchPlane; if (!so || !PS) return;
    const st = ST(), V = st && st.V, m = S().meshCached(so), span = (m ? spanMm(m) : S().spanOf(so)) * (so.fr.s || 1 / MM);   // metres (the solid's mm × its scale)
    PS.set(SS.W.n, SS.W.o, SS.label, Math.max(0.05, span)); SS.span = span;   // 3.235.0: a picture placed here starts at a share of it
    // look straight at the touch point, close: ⊥ Look at keeps 2 m away (a 100 mm solid was a few pixels - every click snapped to it)
    if (V && V.lookAlong) { if (P().leavePlan) try { P().leavePlan(); } catch (e) { /* fine */ } V.lookAlong(SS.W.n, SS.W.o, 0.3); const want = Math.max(0.01, span * 0.45); SS.zf = want < 0.3 ? 0.3 / want : 1; if (V.zoomAt && SS.zf > 1) V.zoomAt(SS.zf); }
    else try { PS.lookAt(); } catch (e) { /* fine */ }
    if (P().tool) P().tool("rect");
  }
  /** ✏ start drawing on so at hit {p, n} (the solid's space - ◇ Pick's face hit) */
  function start(so, hit) {
    const st = ST(); if (!st || !st.M || !so || !hit || !hit.p) return;
    if (S().sess && S().sess()) S().cancel(true);
    if (root.PPBrep && root.PPBrep.state.on) root.PPBrep.stop();
    const W = worldFrame(so, hit);
    Object.assign(SS, { on: true, sid: so.id, W, at: localFrame(so, W), n0: st.M.n, texts: [], how: SS.how || "project", label: "the surface of " + so.name, tform: false, note: "" });
    plane();
    if (root.PPCanvas && root.PPCanvas.onSurfStart) try { root.PPCanvas.onSurfStart(SS); } catch (e) { /* fine */ }   // 3.235.0: a picture waiting for this face
    say("✏ Drawing on " + so.name + " - ▭ ◯ ⬠ ╱ draw on the plane touching it here (each closed shape shows laid on the surface), T Text… adds lettering · ✓ Finish");
    try { if (root.H3TestEvent) root.H3TestEvent("pp_surf", so.name); } catch (e) { /* fine */ }
    overlay();
  }
  function end(say2) {
    if (!SS.on) return;
    SS.on = false; SS.texts = []; SS.tform = false; SS.arm = null;
    if (root.PPSketchPlane && root.PPSketchPlane.get() && root.PPSketchPlane.get().label === SS.label) root.PPSketchPlane.clear();
    if (P().tool) P().tool("select");
    overlay(); bar();
    if (say2) say("✏ stopped drawing on the surface - what you drew stays (Ctrl+Z takes it back)");
  }
  function finish() {
    const st = ST(), so = solid(); if (!so || SS.busy) { if (!so) end(); return Promise.resolve(false); }
    const cur = current();
    if (!cur.profiles.length && !cur.paths.length) { say("✏ draw a closed shape (▭ Rectangle, ◯ Circle, ⬠ Polygon), an open ╱ line (a pipe's path) or add T Text… first"); return Promise.resolve(false); }
    const k = "k" + Date.now().toString(36) + "s", fid = "f" + Date.now().toString(36) + "s" + (++SS.tseq), n = so.body.features.filter((f) => f.type === "surfsketch").length + 1;
    const at = JSON.parse(JSON.stringify(SS.at)), how = SS.how, profiles = JSON.parse(JSON.stringify(cur.profiles)), ids = cur.ids.slice(), paths = JSON.parse(JSON.stringify(cur.paths)), eids = cur.eids.slice();
    SS.busy = true; bar();
    return S().now(so.id, (x, M) => {
      x.sk = x.sk || {}; x.sk[k] = paths.length ? { shapeProfiles: profiles, shapePaths: paths } : { shapeProfiles: profiles };   // 3.179.0: + the open lines
      // 3.326.0: lines only on SHEET METAL = a seam - made a ⌐ fold at once (a seam may run past the sheet's edges; laying it on the surface is not needed)
      const seam = !profiles.length && paths.length && root.PPSheet && root.PPSheet.rulesOf(x);
      S().insertFeat(x, B3().normFeature(Object.assign({ type: "surfsketch", id: fid, name: (seam ? "Fold " : "Surface sketch ") + n, sketch: k, at, how }, seam ? { use: "fold" } : {})));
      const gone = ids.filter((id) => G().face(M, id)), goneE = eids.filter((id) => (M.e || []).some((E) => E.id === id)); if (gone.length || goneE.length) G().remove(M, { f: gone, e: goneE });
    }, "solid surface sketch", true, { own: [fid] }).then((ok) => {
      SS.busy = false;
      if (ok) {
        end(); const x = S().solidOf(ST().M, so.id);
        // 3.177.0: THE CHOOSER - the step's panel opens at once set to ⧈ Emboss (a live preview; ✓ OK keeps it, ✕ Cancel = the sketch only)
        // the view turned to a three-quarter look at the spot - straight on, a raised drawing and its Height arrow are end-on (unseen)
        const V = ST().V; if (V && V.lookAlong && SS.W) { const W = SS.W, d = [0, 1, 2].map((k) => W.n[k] + W.X[k] * 0.55 - W.Y[k] * 0.45); V.lookAlong(d, W.o, 0.3); if (V.zoomAt && SS.zf > 1) V.zoomAt(SS.zf); }
        if (x && SS.choose !== false && !profiles.length && root.PPSheet && root.PPSheet.rulesOf(x)) { S().edit(x.id, fid); say("✏ a seam on " + x.name + " - ⌐ folded along it: Angle (drag the slider - live), Mountain / Valley, which side moves; ✓ OK keeps it · ✕ Cancel keeps just the line"); }   // 3.326.0
        else if (x && SS.choose !== false && !profiles.length) { S().edit(x.id, fid); S().setField("dia", String(embossHeight(paths.map((pl) => ({ outer: pl.slice(1).map((b, i) => ({ k: "L", a: pl[i], b })) }))))); S().setField("use", "path"); say("✏ Surface sketch " + n + " laid on " + x.name + " - 〰 a pipe along its line shown: Diameter / Sits, ✓ OK keeps it · ✕ Cancel keeps just the line"); }   // 3.179.0: only lines - a pipe
        else if (x && SS.choose !== false && root.PPSheet && root.PPSheet.rulesOf(x)) { S().edit(x.id, fid); S().setField("use", "cut"); say("✏ shapes on " + x.name + " - ⌧ cut through the sheet shown (a hole / a slot / a window); ⊞ Pattern repeats it to perforate · ✓ OK keeps it"); }   // 3.326.0: sheet metal / card - cut, not emboss
        else if (x && SS.choose !== false) { S().edit(x.id, fid); S().setField("height", String(embossHeight(profiles))); S().setField("use", "emboss"); say("✏ Surface sketch " + n + " laid on " + x.name + " - ⧈ Emboss shown: Use / Height (or drag the arrow), ✓ OK keeps it · ✕ Cancel keeps just the sketch"); }
        else say("✏ " + (x ? x.name : "") + " - Surface sketch " + n + " " + (how === "wrap" ? "wrapped" : "projected") + " onto it (blue) · ✎ it in the panel / timeline · ↶ Ctrl+Z takes it back");
      }
      else bar();
      return ok;
    });
  }

  /** 3.177.0: an emboss's first height - a twentieth of the drawing's size, a round number (text 12 mm high: 0.5 mm) */
  function embossHeight(profiles) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    (profiles || []).forEach((pr) => B3().segPoly(pr.outer).concat(pr.outer.filter((g) => g.b).map((g) => g.b)).forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }));
    const sp = Number.isFinite(x1 - x0) ? Math.max(x1 - x0, y1 - y0) : 10;
    return Math.max(0.1, S().nice(sp * 0.05));
  }
  /* ---------------- the solid's panel (ppsolid paint) + a step's fields (ppsolid paintSess) */
  function panel(bb, so) {
    const x = el("button", "ghost", "✏ Draw on it"); x.type = "button"; x.dataset.surf = "1";
    x.title = "Draw on the solid's surface - click where: a plane touching it there takes ▭ ◯ ⬠ ╱ and T Text, laid onto the curve (Project / Wrap)";
    x.onclick = () => { if (root.PPBrep) { root.PPBrep.start(so.id, "face", "draw"); say("✏ click the solid where you want to draw"); } };
    bb.appendChild(x);
  }
  function fields(T, f) {
    if (T !== "surfsketch") return false;
    const { d, lenIn, selIn, row, b } = f, set = (k, v) => f.set(k, v);
    selIn("Lay", "how", [["project", "⤓ Project (straight down)"], ["wrap", "◠ Wrap (like a decal)"]], "Wrap keeps its sizes along the surface - exact on spheres, cylinders and cones");
    const num = (label, k, title, ok) => { const i = el("input"); i.type = "number"; i.step = k === "turn" ? "15" : "5"; i.value = d[k]; i.dataset.k = k; i.onchange = () => { const v = parseFloat(i.value); if (!Number.isFinite(v) || !ok(v)) { i.value = d[k]; return; } set(k, String(v)); }; row(label, i, title); };
    // 3.177.0: what it does - the chooser after ✓ Finish opens here set to ⧈ Emboss
    selIn("Use", "use", [["sketch", "✏ Sketch only"], ["emboss", "⧈ Emboss (raise it)"], ["deboss", "▣ Deboss (sink it)"], ["boss", "⬆ Boss (straight out)"], ["pocket", "⬇ Pocket (straight in)"], ["cut", "⌧ Cut through"], ["path", "〰 Pipe along its lines"]].concat(root.PPSheet && root.PPSheet.rulesOf(f.so) ? [["fold", "⌐ Fold along its line"], ["seam", "✂ / 🧴 / ┄ Seam along its line"]] : []),   // 3.355.0: + seams   // 3.326.0: + ⌐ on sheet metal / card / paper
      "Emboss / Deboss follow the surface: the top (floor) is the surface moved out (in) - over dimples it keeps the dimples. Boss / Pocket / Cut through go straight along the sketch plane's normal: a flat top the height above the highest point under it, a flat floor the depth below the lowest, or right through the solid");
    if (d.use === "fold" && root.PPSheet) root.PPSheet.foldFields(f);
    if (d.use === "seam" && root.PPSheet) root.PPSheet.seamFields(f);   // 3.355.0: ✂ slit / 🧴 glue / ┄ score (ppsheet.js)   // 3.326.0: ⌐ the fold's angle / radius / way / side (ppsheet.js)
    if (d.use === "path") {                                             // 3.179.0: 〰 a pipe along the sketch's open lines
      lenIn("Diameter", "dia", "the pipe's diameter");
      selIn("Sits", "place", [["on", "on it (a bead)"], ["half", "half sunk"], ["groove", "a groove (cut in)"]], "on it: sitting on the surface (a fifth sunk, so it joins) · half sunk: its middle on the surface · a groove: cut half its diameter deep");
    }
    if (d.use === "boss" || d.use === "pocket") lenIn(d.use === "boss" ? "Height" : "Depth", "height", d.use === "boss" ? "a flat top this far above the HIGHEST point of the surface under it (straight sides)" : "a flat floor this far below the LOWEST point of the surface under it (straight sides)");
    if (d.use === "emboss" || d.use === "deboss") {
      lenIn(d.use === "emboss" ? "Height" : "Depth", "height", d.use === "emboss" ? "how high it stands off the surface (all over - it follows the surface)" : "how deep it sinks (all over - its floor follows the surface)");
      const fl = el("input"); fl.type = "checkbox"; fl.checked = !!d.flat; fl.dataset.k = "flat"; fl.onchange = () => { set("flat", fl.checked); f.paint(); };
      row(d.use === "emboss" ? "Flat top" : "Flat floor", fl, d.use === "emboss" ? "a flat top at the height above the point drawn at (the outline straight up from the sketch plane) instead of following the surface" : "a flat floor at the depth below the point drawn at instead of following the surface");
    }
    num("Turn (°)", "turn", "turned round the point it was drawn at", () => true);
    num("Size %", "size", "bigger / smaller round that point (100 = as drawn)", (v) => v > 0);
    lenIn("Move X", "ox", "along the sketch plane's X (a minus = the other way)");
    lenIn("Move Y", "oy", "along the sketch plane's Y");
    const so = f.so, m = so && S().meshCached(so), sk = m && (m.sketches || []).find((x) => x.id === f.fid);
    if (sk && sk.note) b.appendChild(el("div", "sw", sk.note)); else if (sk && d.how === "wrap") b.appendChild(el("div", "sw", "◠ wrapped on a " + sk.kind));
    return true;
  }

  /* ---------------- wiring: the view hook (after every rebuild), the model changing under it */
  function boot() {
    const st = ST(); if (!st || !st.booted || !st.V || !st.V.hooks) return false;
    if (!st.V.hooks.includes(hook)) st.V.hooks.push(hook);
    return true;
  }
  function hook() {
    if (SS.on && !solid()) { SS.on = false; bar(); }
    clearTimeout(SS.ht); SS.ht = setTimeout(overlay, 0);              // after the rebuild finished (it may be one of many)
  }
  if (!boot()) { let k = 0; const t = setInterval(() => { if (boot() || ++k > 240) clearInterval(t); }, 500); }

  root.PPSurf = Object.assign({}, pure, { state: SS, start, finish, ownSolid, end, panel, fields, overlay, addText, setHow, current, bar, embossHeight });
})(typeof window !== "undefined" ? window : globalThis);
