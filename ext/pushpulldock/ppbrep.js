/* bitGen Studio — ext/pushpulldock/ppbrep.js (3.165.0): ◇ PICK A SOLID'S FACES, EDGES AND CORNERS in the 📏 Sketcher
 * (window.PPBrep / require()) - Round I item 2 (docs/FUSION-GAP.md).
 *
 * A solid picked, its panel's ◇ Pick row: ▢ Faces · ╱ Edges · • Corners. Then the pointer over the solid lights up the real
 * face / edge / corner under it (OpenCascade's own - a curved face is one face, not its triangles); a click picks it, Shift or
 * Ctrl+click adds / takes out, a click off the solid clears; Esc or ✕ ends picking. What the picks can do:
 *   edges    ◜ Fillet / ◺ Chamfer only those edges (edges "picked")
 *   a face   ⇧ Push/Pull it (out = a boss, a minus = a pocket) · ⧈ Offset it (a new outline inside it, pushed in or out)
 *   corners  ✥ Move them by X / Y / Z (the faces round them follow)
 * Each opens the solid's usual panel (live preview, ✓ OK) and goes in at the timeline's marker. The faces / edges are found
 * again by their place when the solid is rebuilt. What the ✂ section cuts away cannot be picked.
 *
 * The geometry comes from the solid's last OpenCascade mesh (PPSolid.meshCached: faceGroups / edgeGroups, the solid's own
 * space, mm), built again when its features changed. Pure (Node: scripts/test-pp316500.js): rayTri, localRay, hitMesh,
 * faceRef, edgeRef, edgePolys, faceOfTri, hitAt (3.176.0).
 */
(function (root) {
  "use strict";
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => Math.round((x / l) * 1e6) / 1e6); };
  const r4 = (v) => v.map((x) => Math.round(x * 1e4) / 1e4);

  /** Möller–Trumbore: the distance along the ray to the triangle, or null */
  function rayTri(o, d, a, b, c) {
    const e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), det = dot(e1, p);
    if (Math.abs(det) < 1e-14) return null;
    const inv = 1 / det, s = sub(o, a), u = dot(s, p) * inv; if (u < -1e-9 || u > 1 + 1e-9) return null;
    const q = cross(s, e1), v = dot(d, q) * inv; if (v < -1e-9 || u + v > 1 + 1e-9) return null;
    const t = dot(e2, q) * inv; return t > 1e-9 ? t : null;
  }
  /** a world ray into the solid's own space (fr: o, R rows, s = metres per unit) - t is the same along both */
  function localRay(fr, o, d) {
    const R = fr.R, s = fr.s || 1, w = sub(o, fr.o);
    return { o: [0, 1, 2].map((k) => dot(w, R[k]) / s), d: [0, 1, 2].map((k) => dot(d, R[k]) / s) };
  }
  const vtx = (m, i) => [m.vertices[3 * i], m.vertices[3 * i + 1], m.vertices[3 * i + 2]];
  /** every triangle the ray goes through, nearest first: [{t, tri}] (tri = the index of its first corner in triangles) */
  function hitMesh(m, o, d) {
    const T = m.triangles, out = [];
    for (let i = 0; i + 2 < T.length; i += 3) { const t = rayTri(o, d, vtx(m, T[i]), vtx(m, T[i + 1]), vtx(m, T[i + 2])); if (t != null) out.push({ t, tri: i }); }
    return out.sort((a, b) => a.t - b.t);
  }
  /** the face group a triangle belongs to -> [start, count, faceId] | null */
  const faceOfTri = (m, tri) => (m.faceGroups || []).find((g) => tri >= g[0] && tri < g[0] + g[1]) || null;
  /** a face's reference (how the engine finds it again): a point on it + its outward normal - the clicked triangle's middle */
  function faceRef(m, tri) {
    const T = m.triangles, ids = [T[tri], T[tri + 1], T[tri + 2]], P = ids.map((i) => vtx(m, i));
    const p = [0, 1, 2].map((k) => (P[0][k] + P[1][k] + P[2][k]) / 3);
    let n = [0, 0, 0]; if (m.normals && m.normals.length) ids.forEach((i) => { n = [n[0] + m.normals[3 * i], n[1] + m.normals[3 * i + 1], n[2] + m.normals[3 * i + 2]]; });
    if (!(Math.hypot(...n) > 1e-9)) n = cross(sub(P[1], P[0]), sub(P[2], P[0]));
    return { p: r4(p), n: unit(n) };
  }
  /** the point of segment a-b nearest the line o + d·s */
  function segToRay(a, b, o, d) {
    const u = sub(b, a), w = sub(a, o), A = dot(u, u), B = dot(u, d), C = dot(d, d), D = dot(u, w), E = dot(d, w), den = A * C - B * B;
    let t = den > 1e-12 ? (B * E - C * D) / den : 0; t = Math.max(0, Math.min(1, t));
    return [a[0] + u[0] * t, a[1] + u[1] * t, a[2] + u[2] * t];
  }
  /** the edges as polylines in the solid's space: [{id, pts}] */
  function edgePolys(m) {
    const EL = m.edgeLines || [];
    return (m.edgeGroups || []).map((g) => { const pts = []; for (let k = g[0]; k < g[0] + g[1]; k++) pts.push([EL[3 * k], EL[3 * k + 1], EL[3 * k + 2]]); return { id: g[2], pts }; });
  }
  /** an edge's reference: the point halfway along it (+ its ends) */
  function edgeRef(pts) {
    const segs = []; let tot = 0;
    for (let k = 0; k + 1 < pts.length; k += 2) { const l = Math.hypot(...sub(pts[k + 1], pts[k])); segs.push([pts[k], pts[k + 1], l]); tot += l; }
    let acc = 0, p = pts[0];
    for (const [a, b, l] of segs) { if (acc + l >= tot / 2) { const t = l ? (tot / 2 - acc) / l : 0; p = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t); break; } acc += l; }
    return { p: r4(p), a: r4(pts[0]), b: r4(pts[pts.length - 1]) };
  }

  /** 3.176.0: the exact point a ray hits a triangle at + the normal there (the corners' normals blended) - the tangent plane of
      ✏ Draw on it */
  function hitAt(m, tri, o, d, t) {
    const T = m.triangles, ids = [T[tri], T[tri + 1], T[tri + 2]], P = ids.map((i) => vtx(m, i)), p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const e1 = sub(P[1], P[0]), e2 = sub(P[2], P[0]), q = sub(p, P[0]), d00 = dot(e1, e1), d01 = dot(e1, e2), d11 = dot(e2, e2), d20 = dot(q, e1), d21 = dot(q, e2), den = d00 * d11 - d01 * d01 || 1e-30;
    const v = (d11 * d20 - d01 * d21) / den, w = (d00 * d21 - d01 * d20) / den, u = 1 - v - w, B = [u, v, w];
    let n = [0, 0, 0]; if (m.normals && m.normals.length) ids.forEach((i, k) => { n = [n[0] + m.normals[3 * i] * B[k], n[1] + m.normals[3 * i + 1] * B[k], n[2] + m.normals[3 * i + 2] * B[k]]; });
    if (!(Math.hypot(...n) > 1e-9)) n = cross(e1, e2);                 // no normals: the triangle's own (its winding faces out)
    if (dot(n, d) > 0) n = n.map((x) => -x);                            // toward where the ray came from (the outside)
    return { p: r4(p), n: unit(n) };
  }
  /** 3.201.0 (named picks - an idea from forma): a solid's edges by name, judged in the WORLD (toW: the solid's mm -> world m):
      "vertical" = straight and upright; "top" / "bottom" = every point at the solid's highest / lowest level; "all" */
  function namedEdges(edges, toW, set) {
    const W = edges.map((e) => ({ e, w: e.pts.map(toW) })), zs = [].concat(...W.map((x) => x.w.map((q) => q[2]))), z1 = Math.max(...zs), z0 = Math.min(...zs), tol = Math.max(1e-6, (z1 - z0) * 1e-4);
    return W.filter(({ w }) => {
      if (set === "all") return true;
      if (set === "top") return w.every((q) => Math.abs(q[2] - z1) <= tol);
      if (set === "bottom") return w.every((q) => Math.abs(q[2] - z0) <= tol);
      if (set === "vertical") { const a = w[0], b = w[w.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return L > tol && Math.abs(b[2] - a[2]) / L > 0.9999 && w.every((q) => Math.hypot(q[0] - a[0], q[1] - a[1]) <= tol + Math.abs(q[2] - a[2]) * 1e-4); }
      return false;
    }).map((x) => x.e);
  }
  const pure = { rayTri, localRay, hitMesh, faceOfTri, faceRef, segToRay, edgePolys, edgeRef, hitAt, namedEdges };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ picking in the view (the browser) ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), S = () => root.PPSolid;
  const PB = { on: false, kind: "edge", sid: null, picks: [], hover: null, group: null, raf: 0, waiting: false, then: null, auto: false };   // 3.197.0: auto = picked by ➤ Select (no ◇ mode)   // 3.176.0: then "draw" = the first face clicked starts ✏
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const KIND = { face: "▢ Faces", edge: "╱ Edges", vertex: "• Corners" };

  function solid() { const st = ST(); return st && st.M && PB.sid != null ? S().solidOf(st.M, PB.sid) : null; }
  /** the solid's mesh - the cached one, or built (async; picking waits) */
  function meshOf(so) {
    const m = S().meshCached(so); if (m) return m;
    if (S().heavy && S().heavy(so)) return null;                        // 3.559.0: minutes to build - only when asked for
    if (!PB.waiting) { PB.waiting = true; S().buildMesh(so).then((r) => { S().cacheMesh(so, r.mesh); }).catch(() => {}).finally(() => { PB.waiting = false; draw(); if (S()) S().paint(); }); }
    return null;
  }
  function css() {
    if (doc.getElementById("ppBrepCss")) return;
    const s = doc.createElement("style"); s.id = "ppBrepCss"; s.textContent = "#ppSolid button.on{background:var(--tiger,#f59e2c);color:#111;border-color:var(--tiger,#f59e2c)}#ppSolid .sb span{margin-right:4px}";
    doc.head.appendChild(s);
  }
  function start(sid, kind, then) {
    PB.on = true; PB.sid = sid; PB.kind = kind; PB.picks = []; PB.hover = null; PB.then = then || null;
    const so = solid(); if (so) { if (S().read) S().read(so); meshOf(so); }
    say("◇ " + KIND[kind] + ": click one on the solid - Shift / Ctrl+click adds more, Esc ends");
    draw(); if (S()) S().paint();
  }
  function stop() { PB.on = false; PB.auto = false; PB.picks = []; PB.hover = null; PB.then = null; draw(); if (S()) S().paint(); }

  /** what is under the pointer (a page event) -> {kind, g, ref, pts | tris} | null - kind0 "any" (3.197.0, ➤ Select): a corner
      within 10 px, else an edge within 7 px, else the face */
  function under(ev, so0, kind0) {
    const st = ST(), V = st && st.V, so = so0 || solid(), kind = kind0 || PB.kind; if (!V || !so) return null;
    const m = meshOf(so); if (!m) return null;
    const r = V.ray(ev), L = localRay(so.fr, r.o, r.d), toW = (q) => S().toWorld(so.fr, q);
    let face = null;
    for (const h of hitMesh(m, L.o, L.d)) { const w = toW([L.o[0] + L.d[0] * h.t, L.o[1] + L.d[1] * h.t, L.o[2] + L.d[2] * h.t]); if (V.kept(w)) { face = { t: h.t, tri: h.tri }; break; } }
    const faceHit = () => { if (!face) return null; const g = faceOfTri(m, face.tri); return g ? { kind: "face", sid: so.id, g: g[2], ref: faceRef(m, face.tri), gr: [g[0], g[1]], hit: hitAt(m, face.tri, L.o, L.d, face.t) } : null; };   // 3.176.0: + the exact hit (✏)
    if (kind === "face") return faceHit();
    const rect = V.canvas.getBoundingClientRect(), mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
    const frontT = face ? face.t : Infinity, slack = 0.002;           // t runs in metres (the world's ray): 2 mm of slack
    const tAlong = (q) => dot(sub(q, L.o), L.d) / dot(L.d, L.d);
    let best = null;
    const corners = kind === "vertex" || kind === "any", lines = kind === "edge" || kind === "any";
    for (const e of edgePolys(m)) {
      if (corners) {
        for (const q of [e.pts[0], e.pts[e.pts.length - 1]]) {
          const w = toW(q), sp = V.screen(w); if (sp[2] > 1 || !V.kept(w)) continue;
          const dd = Math.hypot(sp[0] - mx, sp[1] - my); if (dd < 10 && tAlong(q) <= frontT + slack && (!best || dd < best.d)) best = { d: dd, kind: "vertex", sid: so.id, g: e.id + ":" + q.join(), ref: { p: r4(q) }, pts: [q] };
        }
      }
      if (!lines || (best && best.kind === "vertex")) continue;
      for (let k = 0; k + 1 < e.pts.length; k += 2) {
        const a = e.pts[k], b = e.pts[k + 1], A = V.screen(toW(a)), B = V.screen(toW(b)); if (A[2] > 1 || B[2] > 1) continue;
        const ab = [B[0] - A[0], B[1] - A[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1] || 1e-12, t = Math.max(0, Math.min(1, ((mx - A[0]) * ab[0] + (my - A[1]) * ab[1]) / L2));
        const dd = Math.hypot(A[0] + ab[0] * t - mx, A[1] + ab[1] * t - my); if (dd >= 7 || (best && dd >= best.d)) continue;
        const q = segToRay(a, b, L.o, L.d); if (!V.kept(toW(q)) || tAlong(q) > frontT + slack) continue;   // the 3D point (perspective: not the screen's t)
        best = { d: dd, kind: "edge", sid: so.id, g: e.id, ref: edgeRef(e.pts), pts: e.pts };
      }
    }
    return best || (kind === "any" ? faceHit() : null);
  }
  const same = (a, b) => a && b && a.kind === b.kind && String(a.g) === String(b.g) && (a.sid == null || b.sid == null || a.sid === b.sid);
  function click(ev) {
    const h = under(ev), add = ev.shiftKey || ev.ctrlKey || ev.metaKey;
    if (PB.then === "draw" && h && h.kind === "face" && h.hit && root.PPSurf) { const so = solid(); stop(); root.PPSurf.start(so, h.hit); return; }   // 3.176.0: ✏ Draw on it - where clicked
    if (!h) { if (!add) PB.picks = []; }
    else if (add) { const i = PB.picks.findIndex((x) => same(x, h)); if (i >= 0) PB.picks.splice(i, 1); else PB.picks.push(h); }
    else PB.picks = [h];
    draw(); S().paint();
  }

  /* ---------------- the highlight in the view (world space, cut by the section like the model) */
  /** 3.371.0: the highlight's materials made once (ppmatcache.js - a disposed one took its shader program along: a compile per hover);
      the section's planes set on it each time (not part of its key) */
  function hmat(T, kind, params, clip) {
    if (!PB.mc && root.PPMatCache) PB.mc = root.PPMatCache.create(T);
    const m = PB.mc ? PB.mc.get(kind, params) : new T[kind](params); m.clippingPlanes = clip; return m;
  }
  function draw() {
    const st = ST(), V = st && st.V; if (!V) return;
    if (PB.group) { PB.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.cached) o.material.dispose(); }); V.scene.remove(PB.group); PB.group = null; }
    const so = solid(), m = so && (PB.on || PB.auto) ? S().meshCached(so) : null;
    const hso = PB.hover ? (PB.hover.sid != null && st.M ? S().solidOf(st.M, PB.hover.sid) : so) : null, hm = hso ? S().meshCached(hso) : null;   // 3.197.0: the hover of ➤ Select - any solid
    if (m || hm) {
      const T = V.T, g = new T.Group(); g.name = "pp-brep"; PB.group = g;
      const clip = V.clip || null;
      const put = (x, col, hover, so = PB.hover === x && hso ? hso : solid(), m = so === hso && hm ? hm : S().meshCached(so)) => {
        if (!so || !m) return; const toW = (q) => S().toWorld(so.fr, q);
        if (x.kind === "face") {
          const g0 = (m.faceGroups || []).find((f) => String(f[2]) === String(x.g)); if (!g0) return;
          const pos = []; for (let i = g0[0]; i < g0[0] + g0[1]; i += 3) [0, 1, 2].forEach((k) => pos.push(...toW(vtx(m, m.triangles[i + k]))));
          const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
          g.add(new T.Mesh(geo, hmat(T, "MeshBasicMaterial", { color: col, transparent: true, opacity: hover ? 0.35 : 0.55, side: T.DoubleSide, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, clip)));
        } else if (x.kind === "edge") {
          const pos = []; x.pts.forEach((q) => pos.push(...toW(q)));
          const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
          g.add(new T.LineSegments(geo, hmat(T, "LineBasicMaterial", { color: col, depthTest: false }, clip)));
          // 3.199.0 (Tim: "too many nodes are being drawn on the edges"): the line + ONE node at each end (it was 25 dots a piece)
          const dots = [...toW(x.pts[0]), ...toW(x.pts[x.pts.length - 1])];
          const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.Float32BufferAttribute(dots, 3));
          g.add(new T.Points(pg, hmat(T, "PointsMaterial", { color: col, size: hover ? 7 : 8, sizeAttenuation: false, depthTest: false }, clip)));
        } else {
          const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(toW(x.pts[0]), 3));
          g.add(new T.Points(geo, hmat(T, "PointsMaterial", { color: col, size: hover ? 10 : 12, sizeAttenuation: false, depthTest: false }, clip)));
        }
      };
      if (m) PB.picks.forEach((x) => put(x, 0x2680eb, false, so, m));
      if (PB.hover && hm && !PB.picks.some((x) => same(x, PB.hover))) put(PB.hover, new T.Color(V.theme && V.theme.accent ? V.theme.accent : "#f59e2c").getHex(), true, hso, hm);
      V.scene.add(g);
    }
    V.draw();
  }

  /* ---------------- the ◇ row in the solid's panel (ppsolid paint) */
  function panel(b, so) {
    css();
    if ((PB.on || PB.auto) && PB.sid !== so.id) { PB.on = false; PB.auto = false; PB.picks = []; PB.hover = null; draw(); }
    const r = el("div", "sb"); r.appendChild(el("span", "", "◇ Pick:"));
    Object.keys(KIND).forEach((k) => {
      const x = el("button", "ghost" + (PB.on && PB.kind === k ? " on" : ""), KIND[k]); x.type = "button"; x.dataset.pick = k;
      x.title = { face: "Pick its faces - then ⇧ Push/Pull or ⧈ Offset one", edge: "Pick its edges - then ◜ Fillet or ◺ Chamfer just those", vertex: "Pick its corners - then ✥ Move them" }[k];
      x.onclick = () => (PB.on && PB.kind === k ? stop() : start(so.id, k)); r.appendChild(x);
    });
    b.appendChild(r);
    const r2 = el("div", "sb"); r2.appendChild(el("span", "", "▤ Edges:"));                    // 3.201.0: named picks
    [["vertical", "Vertical", "every upright straight edge"], ["top", "Top rim", "every edge at its top"], ["bottom", "Bottom rim", "every edge at its bottom"], ["all", "All", "every edge"]].forEach(([k, t, why]) => {
      const x = el("button", "ghost", t); x.type = "button"; x.dataset.named = k; x.title = "Pick " + why + " - then ◜ Fillet / ◺ Chamfer picked, or ✥ drag them";
      x.onclick = () => { if (S().read) S().read(so); const m = meshOf(so); if (!m) return; const es = namedEdges(edgePolys(m), (q) => S().toWorld(so.fr, q), k); if (!es.length) { if (P() && P().msg) P().msg("▤ " + so.name + " has no " + t.toLowerCase() + " edges"); return; } es.forEach((e, i) => pickAuto(so, { kind: "edge", sid: so.id, g: e.id, ref: edgeRef(e.pts), pts: e.pts }, i > 0)); if (P() && P().msg) P().msg("▤ " + es.length + " " + t.toLowerCase() + " edge" + (es.length === 1 ? "" : "s") + " of " + so.name + " picked"); };
      r2.appendChild(x);
    });
    b.appendChild(r2);
    if (!PB.on && !(PB.auto && PB.picks.length)) return;
    const n = PB.picks.length, span = S().spanOf ? S().spanOf(so) : 100, nice = S().nice || ((x) => x), act = el("div", "sb");
    act.appendChild(el("span", "", n ? n + " picked" : (PB.waiting ? "⏳ reading the solid…" : "click on the solid")));
    const go = (txt, title, fn, dis) => { const x = el("button", "ghost", txt); x.type = "button"; x.title = title; x.disabled = !!dis; x.onclick = () => { const p = PB.picks.slice(); stop(); fn(p); }; act.appendChild(x); };
    const L = S().state.last || {};
    if (PB.kind === "edge") {
      go("◜ Fillet picked", "Round just the picked edges", (p) => S().startPick(so.id, "fillet", { radius: L.radius || String(nice(span * 0.05)), edges: "picked", refs: p.map((x) => ({ p: x.ref.p })) }), !n);
      go("◺ Chamfer picked", "Bevel just the picked edges", (p) => S().startPick(so.id, "chamfer", { dist: L.chamfer || String(nice(span * 0.05)), edges: "picked", refs: p.map((x) => ({ p: x.ref.p })) }), !n);
    }
    if (PB.kind === "face") {
      const shm = root.PPSheet && root.PPSheet.rulesOf(so);   // 3.325.0: ⌐ a sheet metal flange on the picked thin side(s)
      go("⌐ Flange", shm ? "A sheet metal flange on the picked thin side(s) of the sheet: bent up / down by an angle, then a straight wall (3.325.0)" : "Sheet metal only - ▤ Sheet metal ▸ Make it sheet metal in the solid's panel first", (p) => root.PPSheet.start(so, p), !n || !shm);
      go("🧴 Glue tab", shm ? "A GLUE TAB on the picked thin side(s): a flap with its own fold, its ends cut in (45°, 12 mm to start) so it tucks inside a box - glue it to the panel it meets (3.356.0)" : "Sheet metal / card only - ▤ Sheet metal ▸ Make it sheet metal in the solid's panel first", (p) => root.PPSheet.start(so, p, { tab: true }), !n || !shm);
      go("⇧ Push/Pull", "Push the picked face out (a boss) or in (a minus - a pocket)" + (n > 1 ? " - the last one picked" : ""), (p) => S().startPick(so.id, "pushface", { dist: String(nice(span * 0.1)), ref: p[p.length - 1].ref }), !n);
      go("⬍ Offset face", "Move the picked face(s) out (or in - a minus) along their normals - the faces round them stretch to follow; a round face (a hole, a post) changes its radius (3.215.0)", (p) => S().startPick(so.id, "faceoffset", { dist: String(nice(span * 0.05)), refs: p.map((x) => x.ref) }), !n);
      go("⧈ Offset", "A new outline inside the picked face, pushed in or out" + (n > 1 ? " - the last one picked" : ""), (p) => S().startPick(so.id, "offsetface", { inset: String(nice(span * 0.05)), depth: "0", ref: p[p.length - 1].ref }), !n);
      go("⊙ Hole", "Holes at the picked points - simple / counterbore / countersink, a depth or right through (3.175.0)", (p) => root.PPFeat && root.PPFeat.start(so, "hole", p), !n);
      go("⇋ Mirror", "The solid mirrored across the picked face (the last one picked)", (p) => root.PPFeat && root.PPFeat.start(so, "mirror", p.slice(-1)), !n);
      go("▱ Plane", "A construction plane: offset from the picked face or at an angle to it - two parallel faces: midway between them; a step of the solid, in Construction ▸ Planes (3.299.0)", (p) => root.PPPlanes && root.PPPlanes.start(so, "face", p), !n);
      go("↔ Distance", "A DRIVING distance between the two picked parallel faces - type it (or drag its arrow): the faces move to it and stay so; ✎ in the timeline changes it later (3.300.0)", (p) => root.PPDrive && root.PPDrive.start(so, p), n !== 2);
      go("✏ Draw on it", "Draw on the surface at the point picked (the last one) - a plane touching it there takes ▭ ◯ ⬠ ╱ and T Text, laid onto the curve (3.176.0)", (p) => root.PPSurf && root.PPSurf.start(so, p[p.length - 1].hit), !n);
      go("⤳ Sweep", "Sweep the picked face out (or in - a minus): a distance, bent toward a side, its end bigger / smaller (3.170.0)" + (n > 1 ? " - the last one picked" : ""), (p) => S().startPick(so.id, "facesweep", { dist: String(nice(span * 0.3)), angle: "0", bend: "none", bv: null, scaleX: "100", scaleY: "100", ref: p[p.length - 1].ref }), !n);
    }
    if (PB.kind === "vertex") go("▱ Plane", "A construction plane through the 3 picked corners - a step of the solid, in Construction ▸ Planes (3.299.0)", (p) => root.PPPlanes && root.PPPlanes.start(so, "vertex", p), n !== 3);
    if (PB.kind === "vertex") go("✥ Move", "Move the picked corners by X / Y / Z - the faces round them follow", (p) => S().startPick(so.id, "vmove", { dx: "0", dy: "0", dz: String(nice(span * 0.1)), pts: p.map((x) => x.ref.p) }), !n);
    const x = el("button", "ghost", "✕"); x.type = "button"; x.title = "Stop picking (Esc)"; x.onclick = stop; act.appendChild(x);
    b.appendChild(act);
  }

  /* ---------------- the pointer (before the Sketcher's own tools: the window's capture phase) */
  const onCanvas = (ev) => { const st = ST(); return PB.on && st && st.V && ev.target === st.V.canvas && !(S().sess && S().sess()); };
  root.addEventListener("pointerdown", (ev) => {
    if (!onCanvas(ev) || ev.button !== 0) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); click(ev);
  }, true);
  ["pointerup", "click", "dblclick"].forEach((t) => root.addEventListener(t, (ev) => { if (onCanvas(ev) && ev.button === 0) ev.stopImmediatePropagation(); }, true));
  root.addEventListener("pointermove", (ev) => {
    if (!onCanvas(ev) || ev.buttons) return;
    if (PB.raf) return; const e = { clientX: ev.clientX, clientY: ev.clientY };
    PB.raf = root.requestAnimationFrame(() => { PB.raf = 0; const h = under(e); if (!same(h, PB.hover) || (!h) !== (!PB.hover)) { PB.hover = h; draw(); } });
  }, true);
  root.addEventListener("keydown", (ev) => { if (PB.on && ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); stop(); } }, true);   // 3.199.0: Select's picks are cleared by the tools' Esc (pptools escape) - Esc in ⟳ Rotate / 🔄 Orbit keeps them (back to ✥ Move)

  /* ---------------- 3.197.0: ➤ Select picks a solid's face / edge / corner straight away (Tim: "selection is awkward" - no ◇ mode first) */
  /** what a click on this solid would pick: a corner (10 px), an edge (7 px), else the face | null (its mesh not read yet) */
  function at(ev, so) { const m = so ? meshOf(so) : null; return m ? under(ev, so, "any") : null; }
  /** a pick made by ➤ Select: add = Shift / Ctrl (toggle; another kind starts again) */
  function pickAuto(so, h, add) {
    if (PB.on) { PB.on = false; PB.then = null; }
    if (!PB.auto || PB.sid !== so.id || !add || (PB.picks[0] && PB.picks[0].kind !== h.kind)) PB.picks = [];
    PB.auto = true; PB.sid = so.id; PB.kind = h.kind;
    const i = PB.picks.findIndex((x) => same(x, h)); if (i >= 0 && add) PB.picks.splice(i, 1); else if (i < 0) PB.picks.push(h);
    if (!PB.picks.length) PB.auto = false;
    draw(); if (S()) S().paint();
  }
  function clearAuto() { if (!PB.auto && !PB.hover) return; if (PB.auto) { PB.auto = false; PB.picks = []; } PB.hover = null; draw(); }
  /** the pointer over a solid with ➤ Select: light up what a click picks (null = over nothing - the light goes) */
  function hoverAt(ev, so) {
    if (PB.on) return PB.hover;
    const h = so ? at(ev, so) : null;
    if (!same(h, PB.hover) || (!h) !== (!PB.hover)) { PB.hover = h; draw(); }
    return h;
  }
  const picked = () => { const st = ST(); return (PB.auto || PB.on) && PB.picks.length && st && st.M && S() && S().solidOf(st.M, PB.sid) ? PB.picks.slice() : []; };   // 3.199.0: never picks of a solid that is gone (another model opened, the solid erased)

  root.PPBrep = Object.assign({}, pure, { state: PB, meshOf, start, stop, panel, under, click, draw, at, pickAuto, clearAuto, hoverAt, picked });
})(typeof window !== "undefined" ? window : globalThis);
