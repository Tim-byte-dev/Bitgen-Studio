/* bitGen Studio — ext/pushpulldock/ppsolid.js (3.136.0): 🧊 SOLIDS IN THE SKETCHER - Fusion-style parametric solid tools
 * (window.PPSolid / require()).
 *
 * Tim (verbatim, 3.133 session): "continue next. the tools go in sketcher and image-editor" - and before: "hopefully we can
 * build sketcher to be comparable" (to SolidCraft, taken out in 3.131) and "extrude /revolve/fillet/camfer/loft/sweep will
 * work like fusion 360". The image editor has them on its 3D layers (pcbody.js / pcbodyshape.js); this is the same engine in
 * the 📏 Sketcher: static/body3d.js plans the features, OpenCascade (static/body3docc.js) builds a real B-rep solid, and its
 * triangles come into the model as a group ("soft" + crease: only the solid's real edges are drawn).
 *
 * THE TOOLS (the tool column's "Solid" section):
 *   ⬆ Extrude   the picked flat face(s) (one plane; holes kept; a 16+ sided even circle = a true round circle) - Distance,
 *               One side / Symmetric / Two sides
 *   ↻ Revolve   round the profile's left / right / bottom / top edge, or a picked line in its plane - Angle
 *   ⧖ Loft      two or more parallel faces (a square on the ground, a circle above it …) - smooth or Ruled
 *   ➰ Sweep     a face along a path = picked lines joined end to end (the face centred on the path's start, square to it)
 *   ◜ Fillet / ◺ Chamfer / ▢ Shell   on a picked solid - all / top / bottom / vertical / horizontal edges ("top" = the
 *               profile's side the solid grew toward)
 *   ⊕ Combine   two picked solids (Ctrl+click): Join / Cut / Intersect - the tool solid kept or not
 *   Into: a new solid, or Join / Cut / Intersect into a solid that is there (picked by itself when the profile sits on one).
 *   Every tool opens the 🧊 panel (top-right of the view) with a LIVE preview; ✓ OK = one undo step, ✕ Cancel puts it back.
 *   A solid picked = its panel: its features (✎ change, 👁 suppress, ✕ remove), colour, name, ⤓ STEP, ⧉ plain faces.
 *   Moved / turned / scaled with the Sketcher's own tools, a solid keeps its place when it is rebuilt (its anchor triangle).
 *
 * THE MODEL: M.solids = [{id, gid, name, col, body {params, features}, sk {id: sketch stand-in}, fr {o, R: [u, w, n], s},
 *   an {f, p}}] (ppgeo.js toJson / fromJson keep it). A solid's own space = its first profile's plane, in MILLIMETRES (the
 *   units body3d's expressions use): world = o + s · (x·u + y·w + z·n), s = 0.001 m a mm until it is scaled.
 * Pure (Node: scripts/test-pp313600.js): frameOf, toLocal, toWorld, loopSegs, profilesFrom, loftFrom, sweepFrom, axesOf,
 *   stepsOf, refit, placeMesh, labelOf, touching.
 */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const G = () => root.PPGeo || req("./ppgeo.js");
  const B3 = () => root.Body3D || req("../../static/body3d.js");
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const r9 = (x) => Math.round(x * 1e9) / 1e9;
  const MM = 1000;                                                    // a solid's units: millimetres (the model's: metres)
  const ZTOL = 0.5;                                                   // mm off the plane still counts as in it
  let kseq = 0;
  const kid = () => "k" + Date.now().toString(36) + (++kseq).toString(36);

  /* ================================ frames ================================ */
  /** a plane's frame: n = its normal (local Z), u / w in it (a level face: u = X, w = Y; an upright one: w = up) */
  function frameOf(n, o) {
    const N = norm(n);
    let u = Math.abs(N[2]) > 0.9 ? [1, 0, 0] : norm(cross([0, 0, 1], N));
    u = norm(sub(u, mul(N, dot(u, N))));
    return { o: o.slice(), R: [u, cross(N, u), N], s: 1 / MM };
  }
  const toLocal = (fr, p) => { const d = sub(p, fr.o); return [dot(d, fr.R[0]) / fr.s, dot(d, fr.R[1]) / fr.s, dot(d, fr.R[2]) / fr.s]; };
  const toWorld = (fr, q) => [0, 1, 2].map((i) => fr.o[i] + fr.s * (q[0] * fr.R[0][i] + q[1] * fr.R[1][i] + q[2] * fr.R[2][i]));

  /* ================================ profiles ================================ */
  function area2(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
  /** 2D points (mm) -> body3d segments; an EVEN polygon of 16+ sides (the Circle tool's) = a true circle */
  function loopSegs(P) {
    const n = P.length;
    if (n >= 16) {
      const c = [P.reduce((a, p) => a + p[0], 0) / n, P.reduce((a, p) => a + p[1], 0) / n];
      const r = P.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])), rm = r.reduce((a, b) => a + b, 0) / n, ch = 2 * rm * Math.sin(Math.PI / n);
      const even = rm > 1e-6 && r.every((x) => Math.abs(x - rm) < rm * 0.002) && P.every((p, i) => { const q = P[(i + 1) % n]; return Math.abs(Math.hypot(q[0] - p[0], q[1] - p[1]) - ch) < rm * 0.01; });
      if (even) return [{ k: "C", c: [r6(c[0]), r6(c[1])], r: r6(rm) }];
    }
    return P.map((a, i) => ({ k: "L", a: a.slice(), b: P[(i + 1) % n].slice() }));
  }
  function boxOf(pts) { const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; pts.forEach((p) => { b.x0 = Math.min(b.x0, p[0]); b.y0 = Math.min(b.y0, p[1]); b.x1 = Math.max(b.x1, p[0]); b.y1 = Math.max(b.y1, p[1]); }); return b; }
  /** the profile box's edges as revolve axes (local 2D, mm) */
  function axesOf(b) {
    return { left: { o: [b.x0, b.y0], d: [0, 1] }, right: { o: [b.x1, b.y0], d: [0, 1] }, bottom: { o: [b.x0, b.y0], d: [1, 0] }, top: { o: [b.x0, b.y1], d: [1, 0] } };
  }
  /** faces a tool may use: loose ones, or the group being edited inside */
  const usable = (M, fids, open) => [...new Set(fids || [])].map((id) => G().face(M, id)).filter((F) => F && (!F.grp || F.grp === open));
  const locLoops = (M, F, fr) => F.loops.map((l) => l.map((i) => toLocal(fr, M.v[i])));
  /** 3.211.0: a loop's segments - its ⌒ curved edges (ppcurves.js) as ONE true Bézier each, else loopSegs of the points.
   *  P = the loop's 2D points (mm), loc2 = a world point -> the same 2D (mm, r6) */
  const segsFor = (M, loop, P, loc2) => {
    const C = root.PPCurves || (typeof module !== "undefined" && module.exports ? (() => { try { return require("./ppcurves.js"); } catch (e) { return null; } })() : null);
    return (C && M.cv && M.cv.length && C.segsOf(M, loop, loc2)) || loopSegs(P);
  };
  /** the picked faces of one plane -> {fr, profiles [{outer, holes, area}], box, faces} | {why} */
  function profilesFrom(M, fids, open, lineIds) {
    const Fs = usable(M, fids, open);
    if (!Fs.length) return { why: "pick a flat face first (Select) - a rectangle, circle or shape you drew; Ctrl+click picks more of the same plane" };
    const F0 = Fs[0], fr = frameOf(G().faceNormal(M, F0), M.v[F0.loops[0][0]]), profiles = [], all = [];
    for (const F of Fs) {
      const L = locLoops(M, F, fr);
      if (L.some((l) => l.some((p) => Math.abs(p[2]) > ZTOL))) return { why: "the picked faces are not in one plane - pick faces of one flat drawing" };
      const P = L.map((l) => l.map((p) => [r6(p[0]), r6(p[1])]));
      P[0].forEach((p) => all.push(p));
      const loc2 = (w) => { const q = toLocal(fr, w); return [r6(q[0]), r6(q[1])]; };
      profiles.push({ outer: segsFor(M, F.loops[0], P[0], loc2), holes: P.slice(1).map((h, k) => segsFor(M, F.loops[k + 1], h, loc2)), area: area2(P[0]) - P.slice(1).reduce((a, h) => a + area2(h), 0) });
    }
    const box = boxOf(all), axes = axesOf(box);
    // a picked line lying in the plane = a revolve axis too
    const E = (lineIds || []).map((id) => M.e.find((x) => x.id === id)).find(Boolean);
    if (E) { const a = toLocal(fr, M.v[E.a]), b = toLocal(fr, M.v[E.b]), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]); if (Math.abs(a[2]) < ZTOL && Math.abs(b[2]) < ZTOL && l > 1e-6) axes.line = { o: [r6(a[0]), r6(a[1])], d: [d[0] / l, d[1] / l] }; }
    return { fr, profiles, box, axes, faces: Fs.map((F) => F.id) };
  }
  /** ⧖ two or more parallel faces -> {fr, secs [{prof, z}] (bottom first), faces} | {why} */
  function loftFrom(M, fids, open) {
    const Fs = usable(M, fids, open);
    if (Fs.length < 2) return { why: "⧖ Loft: pick two or more flat faces facing the same way (Ctrl+click) - e.g. a square on the ground and a smaller one above it" };
    const n0 = G().faceNormal(M, Fs[0]);
    if (Fs.some((F) => Math.abs(dot(G().faceNormal(M, F), n0)) < 0.999)) return { why: "⧖ Loft: the faces must be parallel (one above the other)" };
    const fr = frameOf(n0, M.v[Fs[0].loops[0][0]]);
    const secs = Fs.map((F) => {
      const L = locLoops(M, F, fr)[0], z = L.reduce((a, p) => a + p[2], 0) / L.length, P = L.map((p) => [r6(p[0]), r6(p[1])]);
      return { prof: { outer: segsFor(M, F.loops[0], P, (w) => { const q = toLocal(fr, w); return [r6(q[0]), r6(q[1])]; }), holes: [], area: area2(P) }, z: r6(z), flat: L.every((p) => Math.abs(p[2] - z) < ZTOL) };
    }).sort((a, b) => a.z - b.z);
    if (secs.some((s) => !s.flat)) return { why: "⧖ Loft: a face is not flat" };
    const z0 = secs[0].z; fr.o = toWorld(fr, [0, 0, z0]).map(r9); secs.forEach((s) => { s.z = r6(s.z - z0); });   // the lowest at 0
    for (let i = 1; i < secs.length; i++) if (secs[i].z - secs[i - 1].z < ZTOL) return { why: "⧖ Loft: two of the faces are in the same plane - each one needs its own height" };
    return { fr, secs, faces: Fs.map((F) => F.id) };
  }
  /** lines (ids) joined end to end -> [vertex index …] (one chain; closed = first === last) | null */
  /** 3.216.0 (C3): the chain's path nodes - a ⌒ curve in it (ppcurves) as ONE Bézier span (its handles), else a node a point */
  const weldMod = () => root.PPWeld || (typeof module !== "undefined" && module.exports ? (() => { try { return require("./ppweld.js"); } catch (e) { return null; } })() : null);   // 3.222.0
  const curvesMod = () => root.PPCurves || (typeof module !== "undefined" && module.exports ? (() => { try { return require("./ppcurves.js"); } catch (e) { return null; } })() : null);
  function nodesOf(M, ch, fr) {
    const C = curvesMod(), W = C && Array.isArray(M.cv) && M.cv.length ? C.chainNodes(M, ch) : ch.map((i) => ({ p: M.v[i] }));
    return W.map((n) => { const o = { p: toLocal(fr, n.p).map(r6) }; if (n.i) o.i = toLocal(fr, n.i).map(r6); if (n.o) o.o = toLocal(fr, n.o).map(r6); return o; });
  }
  function chainOf(M, lineIds) {
    const E = (lineIds || []).map((id) => M.e.find((x) => x.id === id)).filter(Boolean); if (!E.length) return null;
    const adj = new Map(), link = (a, b, i) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push([b, i]); };
    E.forEach((x, i) => { link(x.a, x.b, i); link(x.b, x.a, i); });
    if ([...adj.values()].some((l) => l.length > 2)) return null;
    let start = [...adj.keys()].find((k) => adj.get(k).length === 1); if (start == null) start = E[0].a;
    const used = new Set(), out = [start]; let at = start;
    for (;;) { const nx = (adj.get(at) || []).find(([, i]) => !used.has(i)); if (!nx) break; used.add(nx[1]); at = nx[0]; out.push(at); }
    return used.size === E.length ? out : null;
  }
  /** ➰ a face + a path of lines -> {fr (the path's plane, o = its start), prof (centred), path [segs], faces} | {why} */
  function sweepFrom(M, fids, lineIds, open) {
    const Fs = usable(M, fids, open);
    if (Fs.length !== 1) return { why: "➰ Sweep: pick ONE flat face (the profile) and Ctrl+click the lines of its path" };
    const ch = chainOf(M, lineIds);
    if (!ch) return { why: "➰ Sweep: Ctrl+click the path's lines too - they must join end to end in one chain" };
    const F = Fs[0], frP = frameOf(G().faceNormal(M, F), M.v[F.loops[0][0]]);
    const L = locLoops(M, F, frP).map((l) => l.map((p) => [p[0], p[1]])), bx = boxOf(L[0]), cx = (bx.x0 + bx.x1) / 2, cy = (bx.y0 + bx.y1) / 2;
    const C = L.map((l) => l.map((p) => [r6(p[0] - cx), r6(p[1] - cy)]));
    const loc2 = (w) => { const q = toLocal(frP, w); return [r6(q[0] - cx), r6(q[1] - cy)]; };
    const prof = { outer: segsFor(M, F.loops[0], C[0], loc2), holes: C.slice(1).map((h, k) => segsFor(M, F.loops[k + 1], h, loc2)), area: area2(C[0]) };
    let chv = ch.slice(), pts = chv.map((i) => M.v[i]);
    const closed = ch.length > 2 && ch[0] === ch[ch.length - 1];
    const fc = toWorld(frP, [cx, cy, 0]);
    if (!closed && len(sub(pts[pts.length - 1], fc)) < len(sub(pts[0], fc))) { chv = chv.reverse(); pts = pts.slice().reverse(); }   // the profile's end = the start
    // 3.166.0: ANY path in 3D (it no longer has to lie in one plane) - the solid's own space = the face's (its X = the profile's
    // X), from the path's start; the path = Bézier nodes (straight lines: no handles), its corners rounded (auto: the profile's
    // width - a profile cannot turn tighter than about half its width)
    const fr = frameOf(G().faceNormal(M, F), pts[0]);
    const nodes = nodesOf(M, chv, fr); if (closed) { const z = nodes.pop(); if (z.i) nodes[0].i = z.i; }   // 3.216.0: a ⌒ curve in the path = its true Bézier
    const half = Math.max(bx.x1 - bx.x0, bx.y1 - bx.y0) / 2;
    return { fr, prof, path3: { nodes, closed }, px: [1, 0, 0], faces: [F.id], round: nodes.length > 2 ? Math.ceil((half * 1.5) / 5) * 5 : 0 };   // above half the width: the inside of a bend never folds
  }

  /** 3.171.0: ⊚ a pipe's path from picked lines -> {fr (from its start, local Z = the way it sets off), path3, len (mm), faces: []} | {why} */
  function pipeFrom(M, lineIds) {
    const ch = chainOf(M, lineIds);
    if (!ch) return { why: "⊚ Pipe: Ctrl+click the path's lines - they must join end to end in one chain (draw them with the Line tool, any way in 3D)" };
    const closed = ch.length > 2 && ch[0] === ch[ch.length - 1], pts = ch.map((i) => M.v[i]);
    const d0 = sub(pts[1], pts[0]); if (len(d0) < 1e-9) return { why: "⊚ Pipe: the path's first line has no length" };
    const fr = frameOf(d0, pts[0]);
    const nodes = nodesOf(M, ch, fr); if (closed) { const z = nodes.pop(); if (z.i) nodes[0].i = z.i; }   // 3.216.0: a ⌒ curve in the path = its true Bézier
    let L = 0; for (let i = 0; i + 1 < pts.length; i++) L += len(sub(pts[i + 1], pts[i])) * MM;
    return { fr, path3: { nodes, closed }, len: L, faces: [] };
  }
  /** 3.171.0: ⊚ a corner radius that a pipe can turn (1.5 × its half width, in 5 mm steps) */
  const pipeRound = (d) => { const half = (d.pshape === "rect" ? Math.max(+d.pw || 0, +d.ph || 0) : +d.dia || 0) / 2; return String(Math.max(5, Math.ceil((half * 1.5) / 5) * 5)); };

  /* ================================ solids ================================ */
  const solids = (M) => (M && Array.isArray(M.solids) ? M.solids : []);
  const solidOf = (M, id) => solids(M).find((s) => s.id === id) || null;
  const solidByGroup = (M, gid) => solids(M).find((s) => s.gid === gid) || null;
  /** the move from a tool solid's space into a target solid's (body3docc combine steps: ["s", k], ["r", x|y|z, deg], ["t", v]) */
  function stepsOf(frT, frG) {
    const k = frT.s / frG.s;
    const Rm = [0, 1, 2].map((i) => [0, 1, 2].map((j) => dot(frG.R[i], frT.R[j])));
    const t = [0, 1, 2].map((i) => dot(frG.R[i], sub(frT.o, frG.o)) / frG.s);
    const b = Math.asin(Math.max(-1, Math.min(1, -Rm[2][0]))), cb = Math.cos(b);
    let a, c;
    if (Math.abs(cb) > 1e-6) { a = Math.atan2(Rm[2][1], Rm[2][2]); c = Math.atan2(Rm[1][0], Rm[0][0]); } else { a = 0; c = Math.atan2(-Rm[0][1], Rm[1][1]); }
    const deg = (x) => r9((x * 180) / Math.PI), out = [];
    if (Math.abs(k - 1) > 1e-9) out.push(["s", k]);
    if (Math.abs(a) > 1e-9) out.push(["r", "x", deg(a)]);
    if (Math.abs(b) > 1e-9) out.push(["r", "y", deg(b)]);
    if (Math.abs(c) > 1e-9) out.push(["r", "z", deg(c)]);
    if (t.some((x) => Math.abs(x) > 1e-7)) out.push(["t", t.map(r6)]);
    return out;
  }
  /** a point through combine steps (as body3docc does them - for tests) */
  function applySteps(steps, p) {
    let q = p.slice();
    for (const st of steps) {
      if (st[0] === "t") q = add(q, st[1]);
      else if (st[0] === "s") q = mul(q, st[1]);
      else { const a = (st[2] * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
        q = st[1] === "x" ? [q[0], c * q[1] - s * q[2], s * q[1] + c * q[2]] : st[1] === "y" ? [c * q[0] + s * q[2], q[1], -s * q[0] + c * q[2]] : [c * q[0] - s * q[1], s * q[0] + c * q[1], q[2]]; }
    }
    return q;
  }
  function basis3(a, b) { const c = cross(a, b); if (len(a) < 1e-12 || len(c) < 1e-18) return null; const e1 = norm(a), e3 = norm(c); return [e1, cross(e3, e1), e3]; }
  /** the solid's frame from where its anchor triangle is NOW (the Sketcher's Move / Rotate / Scale moved its group) */
  function refit(M, so) {
    const A = so.an; if (!A || !Array.isArray(A.p) || A.p.length !== 3) return false;
    const F = G().face(M, A.f); if (!F || F.grp !== so.gid || F.loops[0].length !== 3) return false;
    const q = F.loops[0].map((i) => M.v[i]), p = A.p;
    const E = basis3(sub(p[1], p[0]), sub(p[2], p[0])), W = basis3(sub(q[1], q[0]), sub(q[2], q[0])); if (!E || !W) return false;
    const s = len(sub(q[1], q[0])) / len(sub(p[1], p[0]));
    const R = [0, 1, 2].map((k) => norm([0, 1, 2].map((i) => W[0][i] * E[0][k] + W[1][i] * E[1][k] + W[2][i] * E[2][k])));
    const o = sub(q[0], mul([0, 1, 2].map((i) => p[0][0] * R[0][i] + p[0][1] * R[1][i] + p[0][2] * R[2][i]), s));
    const moved = len(sub(o, so.fr.o)) > 1e-9 || Math.abs(s - so.fr.s) > 1e-12 || R.some((v, k) => len(sub(v, so.fr.R[k])) > 1e-9);
    so.fr = { o: o.map(r9), R, s };
    return moved;
  }
  /** the solid's group record (made if missing) */
  function groupRec(M, so) {
    let g = M.g.find((x) => x.id === so.gid);
    if (!g) { g = { id: so.gid, name: so.name }; M.g.push(g); }
    Object.assign(g, { name: String(so.name || "Solid").slice(0, 60), soft: true, crease: 25, solid: so.id });
    return g;
  }
  /** a built mesh (mm, the solid's space) -> its group's faces (the old ones go); the biggest triangle = the anchor */
  const WARN = new Map();                                             // 3.163.0: a solid's id -> the steps its last build could not do [{id, msg}]
  const MESH = new Map();                                             // 3.165.0: a solid's id -> {key (its body), mesh (OpenCascade's, with faceGroups / edgeGroups)} - picking on it
  const warnsOf = (id) => WARN.get(id) || [];
  function placeMesh(M, so, mesh) {
    const V = mesh.vertices, T = mesh.triangles;
    WARN.set(so.id, Array.isArray(mesh.warnings) ? mesh.warnings : []);
    MESH.set(so.id, { key: JSON.stringify(so.body), mesh });
    if (T.length / 3 > MAXTRI) throw new Error("the solid has " + (T.length / 3) + " triangles - 60 000 at most here (even drawn coarser)");
    M.f = M.f.filter((F) => F.grp !== so.gid); M.e = M.e.filter((E) => E.grp !== so.gid);
    groupRec(M, so);
    const map = new Map(), byPos = new Map(), loc = (i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]];
    const vid = (i) => {
      if (map.has(i)) return map.get(i);
      const w = toWorld(so.fr, loc(i)).map(r9), k = Math.round(w[0] * 1e6) + "," + Math.round(w[1] * 1e6) + "," + Math.round(w[2] * 1e6);
      let j = byPos.get(k); if (j == null) { M.v.push(w); j = M.v.length - 1; byPos.set(k, j); }
      map.set(i, j); return j;
    };
    let best = null, ba = 0, n = 0; const FG = mesh.faceGroups || [], own = new Int32Array(T.length / 3).fill(-1); FG.forEach((q, i) => { for (let t = q[0]; t < q[0] + q[1]; t += 3) own[t / 3] = i; });   // 3.556.0: which face each triangle is of
    const FM = root.PPMaterials ? root.PPMaterials.triMats(so, mesh) : null;   // 3.321.0: ◈ each triangle's material (the solid's or its picked face's)
    for (let t = 0; t + 2 < T.length; t += 3) {
      const L = [vid(T[t]), vid(T[t + 1]), vid(T[t + 2])]; if (L[0] === L[1] || L[1] === L[2] || L[0] === L[2]) continue;
      const P = L.map((i) => M.v[i]), ar = len(cross(sub(P[1], P[0]), sub(P[2], P[0]))); if (ar < 1e-14) continue;
      const F = { id: M.n++, loops: [L], mat: FM ? FM[t / 3] : so.col || null, grp: so.gid, t: t / 3 }; if (own[t / 3] >= 0) F.s = own[t / 3]; M.f.push(F); n++;
      if (ar > ba) { ba = ar; best = { f: F.id, p: [T[t], T[t + 1], T[t + 2]].map(loc).map((q) => q.map(r6)) }; }
    }
    so.an = best;
    const vn = root.PPNormals && !isFine(so) ? root.PPNormals.encode(mesh) : null; if (vn) so.vn = vn; else delete so.vn;   // 3.559.0: the real surface's directions (ppnormals.js)
    return n;
  }
  /** a solid touching a plane (fr) inside a box (mm) - for "Into: Join" picked by itself */
  function touching(M, fr, box) {
    const c = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2], inBox = (p) => p[0] > box.x0 - ZTOL && p[0] < box.x1 + ZTOL && p[1] > box.y0 - ZTOL && p[1] < box.y1 + ZTOL;
    const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const inTri = (p, q) => { const s1 = side(p, q[0], q[1]), s2 = side(p, q[1], q[2]), s3 = side(p, q[2], q[0]); return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0); };
    for (const so of solids(M)) {
      for (const F of M.f) {                                          // a triangle of it in the plane, under the profile
        if (F.grp !== so.gid) continue;
        const q = F.loops[0].map((i) => toLocal(fr, M.v[i]));
        if (q.length === 3 && q.every((p) => Math.abs(p[2]) < ZTOL) && (inTri(c, q) || q.some(inBox))) return so;
      }
    }
    return null;
  }
  const fmt = (mm) => (mm != null && mm !== "" && !Number.isFinite(Number(mm)) && root.PPParams ? root.PPParams.show(mm) : G() ? G().fmtLen((+mm || 0) / MM) : (+mm / MM) + " m");   // 3.303.0: a ƒx formula shows as "width (40 mm)"
  const fmtIn = (x) => (x != null && x !== "" && !Number.isFinite(Number(x)) ? String(x) : fmt(x));   // 3.303.0: a length box shows a formula as typed
  const ICON = { extrude: "⬆", revolve: "↻", loft: "⧖", sweep: "➰", fillet: "◜", chamfer: "◺", shell: "▢", combine: "⊕", pattern: "⊞", mirror: "⇋", hole: "⊙", plane: "▱", dimface: "↔", split: "⌿", facesweep: "⤳", pushface: "⇧", edgeface: "▱", vertline: "╱", vmove: "✥", offsetface: "⧈", wrap: "◍", surfsketch: "✏", edgecurve: "⌒", faceoffset: "⬍", spine: "🧵", displace: "🗺", stepbase: "⤒" };   // 3.307.0: + ⤒ a STEP file's solid   // 3.215.0: + ⬍   // 3.214.0: + ⌒   // 3.176.0: + ✏
  ICON.flange = "⌐";                                                  // 3.325.0: ⌐ sheet metal (ppsheet.js)
  const MODEW = { join: "Join", cut: "Cut", intersect: "Intersect", new: "New" };
  function labelOf(f0) {
    if (!f0) return "";
    const f = Object.assign({}, f0, { name: f0.name || f0.type });
    if (f.type === "extrude") return ICON.extrude + " " + f.name + " - " + fmt(f.dist) + (f.dir === "sym" ? " ⇕" : f.dir === "two" ? " / " + fmt(f.dist2) : "") + (+f.twist ? ", twist " + f.twist + "°" : "") + (f.scale != null && f.scale !== "" && +f.scale !== 100 ? ", end " + f.scale + " %" : "");   // 3.372.0
    if (f.type === "revolve") return ICON.revolve + " " + f.name + " - " + f.angle + "° round " + (f.axis === "line" ? "the picked line" : f.axis === "ax" ? "its axis" : "the " + f.axis + " edge");   // 3.220.0: "ax" (⬚ Shapes, ↻ canvases) = its axis
    if (f.type === "loft") return ICON.loft + " " + f.name + " - " + (f.sketches || []).length + " profiles" + (f.ruled ? ", ruled" : "");
    if (f.type === "sweep" && f.pshape) return "⊚ " + f.name + " - " + (f.pshape === "round" ? "⌀ " + fmt(f.dia) : fmt(f.pw) + " × " + fmt(f.ph)) + (+f.wall ? ", wall " + fmt(f.wall) : "");   // 3.171.0
    if (f.type === "sweep") return ICON.sweep + " " + f.name + " - along its path" + (+f.twist ? ", twist " + f.twist + "°" : "") + ((f.scaleX && +f.scaleX !== 100) || (f.scaleY && +f.scaleY !== 100) ? ", end " + (f.scaleX === f.scaleY ? f.scaleX : f.scaleX + "×" + f.scaleY) + " %" : "");
    const eds = (x) => (x.edges === "picked" ? (x.refs || []).length + " picked edge" + ((x.refs || []).length === 1 ? "" : "s") : x.edges);   // 3.165.0
    if (f.type === "fillet") return ICON.fillet + " " + f.name + " - r " + fmt(f.radius) + " (" + eds(f) + ")";
    if (f.type === "chamfer") return ICON.chamfer + " " + f.name + " - " + fmt(f.dist) + (f.dist2 != null ? " × " + fmt(f.dist2) : "") + " (" + eds(f) + ")";   // 3.488.0: two distances
    if (f.type === "pushface") return ICON.pushface + " " + f.name + " - " + fmt(f.dist);
    if (f.type === "facesweep") return ICON.facesweep + " " + f.name + " - " + fmt(f.dist) + (+f.angle ? ", bent " + f.angle + "°" : "") + (+f.scaleX !== 100 || +f.scaleY !== 100 ? ", end " + f.scaleX + " × " + f.scaleY + " %" : "");   // 3.170.0
    if (f.type === "offsetface") return ICON.offsetface + " " + f.name + " - inset " + fmt(f.inset) + (+f.depth ? ", " + fmt(f.depth) + " deep" : "");
    if (f.type === "displace") return ICON.displace + " " + f.name + " - " + fmt(f.strength) + ((f.refs || []).length > 1 ? " (" + f.refs.length + " faces" + (f.spread === "each" ? ", each" : "") + ")" : "") + (f.rim === "move" ? " ↕ edges move" : "") + (f.detail === "pixel" ? " ▦ every pixel" : "") + (f.map && f.map.name ? " · " + f.map.name : "");   // 3.242.0   // 3.290.0: + ↕ (D2)   // 3.291.0: + ▦ (D3)
    if (f.type === "faceoffset") return ICON.faceoffset + " " + f.name + " - " + fmt(f.dist) + ((f.refs || []).length > 1 ? " (" + f.refs.length + " faces)" : "");   // 3.215.0
    if (f.type === "edgecurve") return ICON.edgecurve + " " + f.name + " - " + (f.how === "plane" ? "flat in " + (f.fname || "its face") : "free 3D");   // 3.214.0 (ppcurves.js)
    if (f.type === "vmove") return ICON.vmove + " " + f.name + " - " + (f.moves || []).length + " corner" + ((f.moves || []).length === 1 ? "" : "s");
    if (f.type === "spine") return ICON.spine + " " + f.name + " - a node " + (root.PPSpine ? root.PPSpine.spineText(f) : (f.carry ? "carried" : "bent"));   // 3.226.0 (ppspine.js)
    if (f.type === "shell") return ICON.shell + " " + f.name + " - " + fmt(f.thick) + " (open " + f.face + ")";
    if (f.type === "pattern") return "⊞ " + f.name + " - " + (f.kind === "circ" ? f.count + " round" : f.count + (+f.count2 > 1 ? " × " + f.count2 : "") + " in a row");
    if (f.type === "mirror") return "⇋ " + f.name;
    if (f.type === "hole") return "⊙ " + f.name + " - ⌀ " + fmt(f.dia) + " × " + ((f.pts || []).length || 1);
    if (f.type === "plane") return root.PPPlanes ? root.PPPlanes.label(f, fmt) : "▱ " + f.name;   // 3.299.0 (ppplanes.js)
    if (f.type === "dimface") return root.PPDrive ? root.PPDrive.label(f, fmt) : "↔ " + f.name + " - " + fmt(f.value);   // 3.300.0 (ppdrive.js)
    if (f.type === "split") return "⌿ " + f.name;
    if (f.type === "flange") return root.PPSheet ? root.PPSheet.label(f, fmt) : "⌐ " + f.name;   // 3.325.0 (ppsheet.js)
    if (f.type === "surfsketch" && f.use === "fold") return root.PPSheet ? root.PPSheet.foldLabel(f, fmt) : "⌐ " + f.name;   // 3.326.0
    if (f.type === "surfsketch" && f.use === "seam") return root.PPSheet ? root.PPSheet.seamLabel(f, fmt) : "✂ " + f.name;   // 3.355.0
    if (f.type === "stepbase") return ICON.stepbase + " " + f.name + " - " + f.file + (+f.part >= 0 ? " · part " + (+f.part + 1) : "");   // 3.307.0 (ppstep.js)
    if (f.type === "surfsketch") return ({ emboss: "⧈ ", deboss: "▣ ", boss: "⬆ ", pocket: "⬇ ", cut: "⌧ ", path: "〰 " }[f.use] || "✏ ") + f.name + " - " + (f.how === "wrap" ? "wrapped" : "projected") + (+f.turn ? ", turned " + f.turn + "°" : "") + (f.size && +f.size !== 100 ? ", " + f.size + " %" : "")
      + (f.use === "emboss" || f.use === "deboss" ? ", " + (f.use === "emboss" ? "embossed " : "debossed ") + fmt(f.height) + (f.flat ? (f.use === "emboss" ? " flat top" : " flat floor") : "") : "")
      + (f.use === "boss" ? ", a boss " + fmt(f.height) : f.use === "pocket" ? ", a pocket " + fmt(f.height) : f.use === "cut" ? ", cut through" : "")
      + (f.use === "path" ? (f.place === "groove" ? ", a groove ⌀ " : ", a pipe ⌀ ") + fmt(f.dia) + (f.place === "half" ? " half sunk" : f.place === "groove" ? "" : " on it") : "");   // 3.179.0: 〰   // 3.176.0 (ppsurf.js)   // 3.177.0: + ⧈ / ▣   // 3.178.0: + ⬆ ⬇ ⌧
    if (f.type === "combine" && f.remove) return "✂ " + f.name + " - " + (+f.depth > 0 ? fmt(f.depth) + " deep" : "through all");   // 3.206.0 (ppfacemenu.js): ✂ Remove outside / inside
    if (f.type === "combine" && f.cover) return "▣ " + f.name;            // 3.221.0: ▣ a cover's slot / the cover - its own words (the gap)
    if (f.type === "combine") { const one = f.tool && f.tool.features && f.tool.features.length === 1 ? f.tool.features[0] : null, wt = f.weld && weldMod() ? weldMod().weldText(f, fmt) : ""; return (one ? labelOf(one) + " · " + MODEW[f.mode] : ICON.combine + " " + f.name + " - " + MODEW[f.mode]) + wt; }   // 3.222.0: + " · 🔗 its top face"
    return f.type;
  }
  /** a nice round default: about frac of span (mm) */
  function nice(x) { if (!(x > 0)) return 10; const p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return r6((m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p); }
  function spanOf(so) {
    let x0 = Infinity, x1 = -Infinity; const see = (p) => { if (Array.isArray(p)) { x0 = Math.min(x0, p[0], p[1]); x1 = Math.max(x1, p[0], p[1]); } };
    const walk = (sk) => Object.values(sk || {}).forEach((s) => { (s.shapeProfiles || []).forEach((pr) => [pr.outer].concat(pr.holes || []).forEach((l) => (l || []).forEach((g) => { see(g.a); see(g.b); if (g.c) { see([g.c[0] - g.r, g.c[1] - g.r]); see([g.c[0] + g.r, g.c[1] + g.r]); } }))); (s.shapePath || []).forEach((g) => { see(g.a); see(g.b); }); });
    walk(so.sk); (so.body.features || []).forEach((f) => { if (f.tool) walk(f.tool.snap); if (f.dist) { x1 = Math.max(x1, Math.abs(+f.dist) || 0); } if (f.type === "stepbase" && +f.span > 0) { x0 = Math.min(x0, 0); x1 = Math.max(x1, +f.span); } });   // 3.307.0: + a STEP solid's size
    return Number.isFinite(x1 - x0) ? Math.max(1, x1 - x0) : 100;
  }
  /** 3.557.0: the size a new ◜ / ◺ starts with (mm): 5 % of the solid, but no more than an eighth of its thinnest piece - 19 knobs 22 mm wide spread over
   *  a panel started at 5 cm, "too big". last = the size used last time, when it can fit */
  function edgeSize(so, last) {
    const a = ((so.body || {}).features || []).find((f) => !f.off), P = a && a.type === "extrude" ? ((so.sk || {})[a.sketch] || {}).shapeProfiles || [] : [];
    let small = a && a.type === "extrude" && Math.abs(+a.dist) > 0 ? Math.abs(+a.dist) + (a.dir === "two" ? Math.abs(+a.dist2) || 0 : 0) : Infinity;
    P.forEach((p) => { const x = [], y = []; (p.outer || []).forEach((s) => { if (s.k === "C") { x.push(s.c[0] - s.r, s.c[0] + s.r); y.push(s.c[1] - s.r, s.c[1] + s.r); } else ["a", "b", "p", "q"].forEach((k) => { if (Array.isArray(s[k]) && s[k].length === 2) { x.push(s[k][0]); y.push(s[k][1]); } }); }); if (x.length > 1) small = Math.min(small, Math.max(...x) - Math.min(...x) || Infinity, Math.max(...y) - Math.min(...y) || Infinity); });
    if (+last > 0 && +last < small * 0.45) return String(last);
    return String(nice(Math.min(spanOf(so) * 0.05, small * 0.125)));
  }
  const tolOf = (so) => Math.max(0.02, Math.min(10, spanOf(so) / 1000));
  const MAXTRI = 60000;                                               // 3.171.0: a solid's triangles at most (body3docc draws it coarser first)
  const ATOL = 0.1;                                                   // radians: ~63 sides a full circle (smooth enough flat-shaded)
  /** 3.557.0: thin markings - lettering, the lines on a screen, a dial's ticks, buttons' words: four or more pieces, 1.5 mm thick at most - are
   *  drawn without the black outline (from a step away they were only outline). A sheet of card or metal is one piece: it keeps its own */
  function isFine(so) {
    if (so.atol > 0) return true;
    const F = ((so.body || {}).features || []).filter((f) => !f.off), a = F[0]; if (!a || a.type !== "extrude" || (so.body || {}).sheet) return false;
    if (!(Math.abs(+a.dist) <= 1.5) || (a.dir === "two" && !(Math.abs(+a.dist2) <= 1.5)) || F.some((f, i) => i && f.type !== "pattern" && f.type !== "mirror")) return false;
    const P = ((so.sk || {})[a.sketch] || {}).shapeProfiles || []; let n = P.length;
    F.slice(1).forEach((f) => { n *= f.type === "mirror" ? 2 : Math.max(1, +f.count || 1) * (f.kind === "circ" ? 1 : Math.max(1, +f.count2 || 1)); });
    return n >= 4;
  }
  /** 3.557.0: many small pieces in one solid (20 knobs, a keypad) are drawn with ~45 sides a circle: 500 triangles a knob add up fast -> radians */
  function atolOf(so, job) {
    if (so.atol > 0) return Math.min(1, so.atol);
    if (so.lite) return 0.35;                                         // 3.559.0: "Light drawing" - ~18 sides a full circle
    const n = ((job && job.ops) || []).reduce((s, o) => (o.op === "pattern" ? Math.max(s, 1) * ((o.xforms || []).length + 1) : s + (Array.isArray(o.profiles) ? o.profiles.length : 0)), 0);
    return n >= 6 ? 0.28 : ATOL;
  }
  function planOf(so) { const sk = so.sk || {}; return B3().plan(root.PPParams ? root.PPParams.bodyNow(so) : so.body, (id) => sk[id] || null); }   // 3.303.0: + the model's ƒx table (ppparams.js)
  /** -> Promise {mesh, errors, warnings} */
  function buildMesh(so) {
    const pl = planOf(so);
    if (!pl.job.ops.length) return Promise.reject(new Error(pl.errors.map((e) => e.msg).join("; ") || "nothing to build"));
    pl.job.tol = tolOf(so) * (so.lite ? 3 : 1); pl.job.atol = atolOf(so, pl.job); pl.job.maxTris = MAXTRI;   // 3.171.0: past it the drawing is made coarser, not refused
    const t0 = Date.now(); return B3().build(pl.job).then((m) => { const ms = Date.now() - t0; if (ms > 2500) so.took = ms; else delete so.took; return { mesh: m, errors: pl.errors, warnings: m.warnings || [] }; });
  }
  /* 3.559.0: a solid that is long to build (the A310's hull: a skin with 48 windows cut in it - minutes, and the app waits with it) is not built only
   * because the mouse is over it or it was clicked: its faces and edges are read when they are asked for (◇ Pick, ✏ Draw on it, "Read them") */
  const HEAVY = 4000, READ = new Set(), heavy = (so) => !!so && so.took > HEAVY && !meshCached(so) && !READ.has(so.id), long = (so) => { const s = Math.round(so.took / 1000); return s < 100 ? "about " + Math.max(5, Math.round(s / 5) * 5) + " s" : "about " + Math.round(s / 60) + " min"; };
  const read = (so) => { if (so) READ.add(so.id); };

  /** 3.163.0: OpenCascade's errors come as "[object WebAssembly.Exception]" - say what went wrong in words */
  const WHY = {
    fillet: "the radius is too big for these edges - try a smaller one (or fewer edges)",
    chamfer: "the distance is too big for these edges - try a smaller one (or fewer edges)",
    shell: "the wall is too thick for this solid (or a rounded part is thinner than the wall) - try a thinner wall",
    extrude: "the profile could not be extruded - does its outline cross itself?",
    revolve: "the profile could not be turned - it must not cross its axis",
    loft: "the profiles could not be lofted - try Ruled, or profiles that face the same way",
    sweep: "the profile could not follow the path - a tighter bend than the profile is wide?",
    combine: "the two solids could not be combined - do they touch or overlap?",
  };
  function errText(e, type) {
    const m = e && (e.message || (typeof e === "string" ? e : "")), raw = String(m || "");
    if (raw && !/^\[object |^\d+$|^undefined$|WebAssembly|RuntimeError|unreachable|memory access/i.test(raw)) return raw;
    const t = String(type || "").replace(/^solid /, "").split(" ")[0];
    return WHY[t] || "OpenCascade could not build it - undo the last change (Ctrl+Z) or try other values";
  }
  /** 3.163.0: a feature added at the timeline's marker (after it: the marker moves on with it) */
  function insertFeat(so, f) {
    const L = so.body.features, r = so.body.roll;
    if (r == null || r >= L.length) { L.push(f); delete so.body.roll; return; }
    L.splice(Math.max(1, r), 0, f); so.body.roll = Math.max(1, r) + 1;
  }
  /** 3.165.0: ✥ the picked corners moved by X / Y / Z (the world's axes, mm) -> the feature's moves (the solid's own space) */
  function movesOf(so, d) {
    const R = so && so.fr ? so.fr.R : [[1, 0, 0], [0, 1, 0], [0, 0, 1]], w = [+d.dx || 0, +d.dy || 0, +d.dz || 0];
    const dl = [0, 1, 2].map((k) => +(w[0] * R[k][0] + w[1] * R[k][1] + w[2] * R[k][2]).toFixed(6));
    return (d.pts || []).map((p) => ({ p, d: dl }));
  }
  const meshCached = (so) => { const c = MESH.get(so.id); return c && c.key === JSON.stringify(so.body) ? c.mesh : null; };
  const cacheMesh = (so, mesh) => { MESH.set(so.id, { key: JSON.stringify(so.body), mesh }); };
  const pure = { edgeSize, atolOf, isFine, pipeFrom, pipeRound, movesOf, meshCached, cacheMesh, warnsOf, errText, insertFeat, MM, frameOf, toLocal, toWorld, loopSegs, axesOf, profilesFrom, loftFrom, sweepFrom, chainOf, stepsOf, applySteps, refit, placeMesh, touching, labelOf, nice, spanOf, tolOf, planOf, solids, solidOf, solidByGroup, ICON };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the panel (the browser) ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null);
  const $ = (id) => doc.getElementById(id);
  const TOOLS = [["sx_extrude", "⬆", "Extrude"], ["sx_revolve", "↻", "Revolve"], ["sx_loft", "⧖", "Loft"], ["sx_sweep", "➰", "Sweep"], ["sx_pipe", "⊚", "Pipe"],
    ["sx_fillet", "◜", "Fillet"], ["sx_chamfer", "◺", "Chamfer"], ["sx_shell", "▢", "Shell"], ["sx_combine", "⊕", "Combine"]];
  const HINT = {
    sx_extrude: "🧊 a solid from the picked flat face(s) - a distance, one side / both / two; a new solid or Join / Cut / Intersect into one (Fusion-style, rebuilt when you change it)",
    sx_revolve: "🧊 turn the picked face round its left / right / bottom / top edge or a picked line (Ctrl+click it) - an angle",
    sx_loft: "🧊 a smooth solid through two or more parallel faces (Ctrl+click them - e.g. a square on the ground and a circle above it)",
    sx_sweep: "🧊 the picked face swept along a path - Ctrl+click the path's lines (joined end to end; any way in 3D - up, round corners …); it can twist and grow along it",
    sx_pipe: "🧊 a pipe along the picked lines (Ctrl+click them - joined end to end, any way in 3D): round ⌀ or a rectangle, hollow (a wall) or solid, the path straight-cornered or smooth - no profile face needed",
    sx_fillet: "🧊 round the picked solid's edges (all / top / bottom / vertical / horizontal)",
    sx_chamfer: "🧊 bevel the picked solid's edges",
    sx_shell: "🧊 hollow the picked solid - a wall thickness, open at the top / bottom or closed",
    sx_combine: "🧊 two picked solids (Ctrl+click the second): Join / Cut / Intersect",
  };
  const U = { sess: null, seq: 0, busy: false, last: {}, err: "" };
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const snap = () => P().snapshot();
  const fresh = (json) => G().fromJson(JSON.parse(json));
  const pickedSolids = (st) => { const ids = []; (st.sel.f || []).forEach((id) => { const F = G().face(st.M, id); const so = F && F.grp ? solidByGroup(st.M, F.grp) : null; if (so && !ids.includes(so.id) && F.grp !== st.group) ids.push(so.id); }); return ids; };
  const nameFor = (M, base) => { let n = 1; while (solids(M).some((s) => s.name === base + " " + n)) n++; return base + " " + n; };
  const NAMES = { stepbase: "STEP", displace: "Depth map", faceoffset: "Offset face", edgecurve: "Curve edge", pushface: "Push/Pull", offsetface: "Offset", vmove: "Move corners", facesweep: "Sweep face", surfsketch: "Surface sketch", spine: "Spine", dimface: "Distance" };   // 3.300.0: + ↔   // 3.226.0: + 🧵   // 3.176.0: + ✏   // 3.170.0: + ⤳   // 3.165.0
  NAMES.flange = "Flange";                                            // 3.325.0
  const featName = (so, type) => { const n = (so ? so.body.features.filter((f) => f.type === type).length : 0) + 1; return (NAMES[type] || type[0].toUpperCase() + type.slice(1)) + " " + n; };
  const lenVal = (text) => { const v = G().parseVcb(String(text).replace(/\s+/g, "")); return v && v.vals.length ? String(r6(v.vals[0] * MM)) : null; };

  function css() {
    if ($("ppSolidCss")) return;
    const s = doc.createElement("style"); s.id = "ppSolidCss";
    s.textContent = "#ppSolid{position:absolute;right:calc(8px + var(--ppSecW,0px));top:8px;z-index:6;width:236px;max-height:calc(100% - 16px);overflow:auto;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:6px 8px;font-size:11px;box-shadow:0 6px 20px #0008;display:none}"
      + "#ppSolid .sh{font-weight:600;color:var(--tiger,#f59e2c);margin:0 0 6px;display:flex;gap:4px;align-items:center}#ppSolid .sh input{flex:1;min-width:0;font-size:11px}"
      + "#ppSolid .sr{display:grid;grid-template-columns:1fr 112px;gap:4px;align-items:center;margin:3px 0}#ppSolid .sr input[type=text],#ppSolid .sr input[type=number],#ppSolid .sr select{width:112px;font-size:11px;padding:1px 3px}"
      + "#ppSolid .sb{display:flex;flex-wrap:wrap;gap:3px;margin:6px 0 2px}#ppSolid .sb button{font-size:11px;padding:2px 6px}#ppSolid .sf{display:flex;gap:2px;align-items:center;padding:2px 0;border-bottom:1px solid #ffffff10}"
      + "#ppSolid .sf span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ppSolid .sf span.off{opacity:.45;text-decoration:line-through}#ppSolid .sf.past{opacity:.4}#ppSolid .sf button{padding:0 4px;font-size:11px}"
      + "#ppSolid .se{color:#ff8a7a;margin:4px 0;white-space:normal}#ppSolid .sw{color:var(--dim,#999);margin:4px 0}#ppSolid .ok{background:var(--tiger,#f59e2c);color:#14120f;border-color:var(--tiger,#f59e2c)}"
      + "#ppTools .ppsolidsep{color:var(--tiger,#f59e2c)}";
    doc.head.appendChild(s);
  }
  function box() {
    let b = $("ppSolid");
    if (!b) {
      const v = $("ppView"); if (!v) return null; css();
      b = doc.createElement("div"); b.id = "ppSolid"; v.appendChild(b);
      ["pointerdown", "pointerup", "pointermove", "dblclick", "wheel", "contextmenu"].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation()));
      b.addEventListener("keydown", (e) => { e.stopPropagation(); if (!U.sess) return; if (e.key === "Enter" && e.target.tagName !== "BUTTON") { e.preventDefault(); if (e.target.onchange) e.target.onchange(); ok(); } if (e.key === "Escape") { e.preventDefault(); cancel(); } });
    }
    return b;
  }
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  /* ---------------- a session: a tool's options with a live preview; OK = one undo step */
  function start(sess) {
    const st = ST();
    sess.before = snap(); sess.M = st.M; sess.d = sess.d || {}; sess.mesh = null; sess.key = "";
    U.sess = sess; U.err = ""; paint(); preview();
    const lb = $("ppVcbL"), m = MAIN[sess.type]; if (lb && m) lb.textContent = m[1];   // typed + Enter = this value
  }
  /** 3.171.0: the session's sketches - a tool may make them from its values (⊚ Pipe's Smooth path) */
  const skOf = (s) => (s.skOf ? s.skOf(s.d) : s.sk);
  /** the session's draft applied to a fresh copy of the model (before) -> {M, so} */
  function applyDraft(s, final) {
    const M = fresh(s.before), d = s.d;
    if (s.mode === "new") {
      const f = Object.assign({ id: s.fid || (s.fid = "f" + Date.now().toString(36) + (++kseq).toString(36)) }, s.feat(d));
      const fname = f.pshape ? "Pipe 1" : null;                       // 3.171.0: ⊚ a pipe is named so
      const into = d.into || "new";
      let so;
      if (into === "new") {
        const sid = M.n++, gid = M.n++;
        so = { id: sid, gid, name: s.name || (s.name = nameFor(M, "Solid")), col: s.col || null, body: { params: [], features: [B3().normFeature(Object.assign(f, { name: fname || featName(null, f.type) }))] }, sk: JSON.parse(JSON.stringify(skOf(s))), fr: JSON.parse(JSON.stringify(s.fr)) };
        (M.solids = M.solids || []).push(so); groupRec(M, so);
      } else {
        const [mode, sid] = into.split(":"); so = solidOf(M, +sid); if (!so) throw new Error("that solid is gone");
        refit(M, so);
        const inner = B3().normFeature(Object.assign(f, { name: fname || featName(null, f.type), mode: "new" }));
        const cf = B3().normFeature({ type: "combine", id: s.cid || (s.cid = "f" + Date.now().toString(36) + (++kseq).toString(36)), name: (f.pshape ? "Pipe " + (so.body.features.length + 1) : featName(so, f.type)) + " (" + MODEW[mode] + ")", mode, tool: { params: [], features: [inner], snap: JSON.parse(JSON.stringify(skOf(s))) }, steps: stepsOf(s.fr, so.fr) });
        const Wm = weldMod(), wd = Wm && (mode === "join" || mode === "cut") ? Wm.mark(M, so, s.fr, skOf(s), inner, toLocal) : null; if (wd) cf.weld = wd;   // 3.222.0 (🔗 ppweld.js): drawn ON its face = welded to it (it slides on it)
        insertFeat(so, cf);
      }
      if (final && !d.keep) {                                         // the profile used up: drawn faces that border nothing else
        const ids = (s.faces || []).filter((id) => { const F = G().face(M, id); return F && G().neighbours(M, F).every((N) => s.faces.includes(N.id) || (N.grp && !F.grp && solidByGroup(M, N.grp))); });   // 3.557.0: one ending right on a solid's edge is used up too (it stayed behind and went into the next Extrude)
        if (ids.length) G().remove(M, { f: ids });
      }
      return { M, so };
    }
    const so = solidOf(M, s.sid); if (!so) throw new Error("the solid is gone");
    refit(M, so);
    if (s.mode === "edit") {
      const f = so.body.features.find((x) => x.id === s.fid); if (!f) throw new Error("that feature is gone");
      const fi = so.body.features.indexOf(f);                          // 3.163.0: past the timeline's marker - the preview shows it (rolled forward), OK keeps the marker
      if (so.body.roll != null && fi >= so.body.roll) { s.rolled = true; if (!final) so.body.roll = fi + 1; }
      if (f.type === "combine") { if (d.cmode) f.mode = d.cmode; const one = f.tool.features.length === 1 ? f.tool.features[0] : null; if (one) assign(one, d); }
      else assign(f, d);
    } else if (s.mode === "add") {
      insertFeat(so, B3().normFeature(Object.assign({ id: s.fid || (s.fid = "f" + Date.now().toString(36) + (++kseq).toString(36)), type: s.type, name: featName(so, s.type) }, pickKeys(d))));
    } else if (s.mode === "combine") {
      const tool = solidOf(M, s.tool); if (!tool) throw new Error("the other solid is gone");
      refit(M, tool);
      insertFeat(so, B3().normFeature({ type: "combine", id: s.fid || (s.fid = "f" + Date.now().toString(36) + (++kseq).toString(36)), name: "Combine " + tool.name, mode: d.cmode || "join", tool: { params: [], features: JSON.parse(JSON.stringify(tool.body.features)), snap: JSON.parse(JSON.stringify(tool.sk || {})) }, steps: stepsOf(tool.fr, so.fr) }));
      if (!d.keep) { M.f = M.f.filter((F) => F.grp !== tool.gid); M.e = M.e.filter((E) => E.grp !== tool.gid); M.g = M.g.filter((g) => g.id !== tool.gid); M.solids = M.solids.filter((x) => x !== tool); }
    }
    return { M, so };
  }
  const KEYS = ["dist", "dist2", "dir", "angle", "axis", "ruled", "radius", "edges", "thick", "face", "refs", "ref", "inset", "depth", "moves", "scale", "twist", "scaleX", "scaleY", "round", "c", "keep", "bend", "bv", "pshape", "dia", "pw", "ph", "wall", "fpts", "pts", "kind", "thru", "cbDia", "cbDepth", "csDia", "csAngle", "tip", "of", "count", "spacing", "dir2", "count2", "spacing2", "center", "n", "o", "how", "turn", "size", "ox", "oy", "use", "height", "flat", "place", "map", "strength", "mid", "invert", "smooth", "grid", "fade", "spread", "rim", "detail", "planeId", "ref2", "hinge", "value", "move", "a", "b"];   // 3.300.0: + ↔ a driving distance's (ppdrive.js)   // 3.299.0: + ▱ a plane's (ppplanes.js) and ⇋ across it   // 3.242.0: + 🗺 a depth map's   // 3.179.0: + 〰 a pipe's place (dia is the pipe's)   // 3.177.0: + ⧈ emboss / ▣ deboss   // 3.176.0: + ✏ a surface sketch's   // 3.175.0: + ⊙ ⊞ ⇋   // 3.173.0: + ⤳ the face's points (its handles)   // 3.171.0: + a ◯ pipe's   // 3.170.0: + a ⤳ face sweep's bend   // 3.169.0: + a ⌿ cut's   // 3.166.0: + a 3D sweep's   // 3.165.0: + what a pick carries
  KEYS.push("length", "side", "flip");
  KEYS.push("seam", "kerf", "lenRef", "taper");                        // 3.356.0: + a glue tab's taper                                 // 3.355.0: + a seam's kind / slit width, a flange's Length measure (ppsheet.js)                                 // 3.326.0: + a fold's flip                                         // 3.325.0: + ⌐ a flange's (ppsheet.js)
  KEYS.push("hem", "extent", "off1", "off2", "relief", "rw", "rd");       // 3.367.0: a hem, a partial flange's offsets and its bend reliefs
  const pickKeys = (d) => { const o = {}; KEYS.forEach((k) => { if (d[k] != null) o[k] = d[k]; }); return o; };
  const assign = (f, d) => Object.assign(f, pickKeys(d));
  /** build the draft (debounced) and show it */
  /* 3.488.0 (Tim: "fillet works in sketcher, but it doesn't show the changes in realtime"): the preview was only rebuilt 220 ms after the
     LAST change - while a handle was dragged or a size typed, nothing showed until it stopped. Now it rebuilds as it goes: one build
     at a time, the newest value next as soon as one is done (a build that is not the newest any more is not waited for). */
  function preview() {
    const s = U.sess; if (!s) return;
    clearTimeout(s.t);
    if (s.mesh && U.busy) { s.again = true; return; }                   // one building: the newest goes next
    const wait = s.mesh ? Math.max(0, 60 - (Date.now() - (s.lastRun || 0))) : 0;
    s.t = setTimeout(() => {
      s.lastRun = Date.now(); s.again = false;
      const seq = ++U.seq, key = JSON.stringify(s.d);
      let a; try { a = applyDraft(s, false); } catch (e) { U.err = errText(e, s.type); paint(); return; }
      U.busy = true; U.err = ""; paint();
      buildMesh(a.so).then((r) => {
        if (seq !== U.seq || U.sess !== s) return;
        placeMesh(a.M, a.so, r.mesh);
        s.mesh = r.mesh; s.key = key; s.warn = r.errors.map((e) => e.msg).concat(r.warnings.map((w) => w.msg));
        const own = r.warnings.find((w) => w.id && (w.id === s.fid || w.id === s.cid));   // 3.163.0: the tool's OWN step failed - said in words, ✓ OK off
        if (own) { U.err = own.msg; s.warn = s.warn.filter((x) => x !== own.msg); }
        const st = ST(); st.M = a.M; s.M = a.M; s.sid0 = a.so.id;
        P().commit("solid preview", null);
        selectSolid(a.so);
      }).catch((e) => { if (seq === U.seq) U.err = errText(e, s.type); }).finally(() => { if (seq === U.seq) { U.busy = false; paint(); if (s.again && U.sess === s) preview(); } });
    }, wait);
  }
  function selectSolid(so) { const st = ST(); if (!st || !so) return; P().setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); }
  /** ✓ OK: the last preview made final (rebuilt only if the draft changed since) - one undo step */
  function ok() {
    const s = U.sess; if (!s || U.busy) return;
    const key = JSON.stringify(s.d);
    if (U.err && s.key === key) return;                                // 3.163.0: this draft cannot be built - change it first
    let a; try { a = applyDraft(s, true); } catch (e) { U.err = errText(e, s.type); paint(); return; }
    const done = (mesh) => {
      placeMesh(a.M, a.so, mesh);
      const st = ST(); st.M = a.M; U.sess = null; U.err = "";
      if (s.mode === "new" && s.type === "extrude" && s.d.dist) U.last.dist = s.d.dist;
      if (s.type === "fillet" && s.d.radius) U.last.radius = s.d.radius;
      if (s.type === "chamfer" && s.d.dist) U.last.chamfer = s.d.dist;
      P().commit("solid " + (s.type || s.mode), s.before);
      selectSolid(a.so); paint();
      say("🧊 " + a.so.name + " - " + labelOf(a.so.body.features[a.so.body.features.length - 1]) + " · ↶ Ctrl+Z takes it back");
      try { if (root.H3TestEvent) root.H3TestEvent("pp_solid", a.so.name); } catch (e) { /* fine */ }
    };
    if (s.mesh && s.key === key && !s.rolled) return done(s.mesh);   // 3.163.0: a preview built rolled forward (an edit past the marker) is built again
    U.busy = true; paint();
    buildMesh(a.so).then((r) => done(r.mesh)).catch((e) => { U.err = errText(e, s.type); }).finally(() => { U.busy = false; paint(); });
  }
  function cancel(quiet) {
    const s = U.sess; if (!s) return;
    U.sess = null; U.seq++; U.busy = false; U.err = "";
    const st = ST(); if (st && st.M === s.M) { st.M = fresh(s.before); P().commit("solid cancel", null); }
    paint(); if (!quiet) say("🧊 cancelled");
  }

  /* ---------------- the tools */
  function run(id) {
    const st = ST(); if (!st || !st.M) return;
    if (U.sess) cancel(true);
    const t = String(id).replace(/^sx_/, ""), sel = st.sel || { f: [], e: [] };
    if (!B3() || !B3().plan) { say("🧊 the solid engine (static/body3d.js) is not loaded"); return; }
    if (t === "extrude" || t === "revolve") {
      const r = profilesFrom(st.M, sel.f, st.group, sel.e); if (r.why) { say("🧊 " + r.why); return; }
      const k = kid(), sk = { [k]: { shapeProfiles: r.profiles, shapeAxes: r.axes } }, span = Math.max(r.box.x1 - r.box.x0, r.box.y1 - r.box.y0);
      const F0 = G().face(st.M, r.faces[0]), tch = touching(st.M, r.fr, r.box);
      const d = t === "extrude" ? { dist: U.last.dist || String(nice(span * 0.5)), dir: "one", dist2: String(nice(span * 0.25)), into: tch ? "join:" + tch.id : "new" }
        : { angle: "360", axis: r.axes.line ? "line" : "left", into: tch ? "join:" + tch.id : "new" };
      return start({ mode: "new", type: t, sk, fr: r.fr, faces: r.faces, axes: Object.keys(r.axes), col: F0 && /^#/.test(F0.mat || "") ? F0.mat : st.color && /^#/.test(st.color) ? st.color : null, d, auto: !!tch,
        feat: (dd) => (t === "extrude" ? { type: "extrude", sketch: k, profiles: "all", dist: dd.dist, dir: dd.dir, dist2: dd.dist2, z: "0", mode: "new" } : { type: "revolve", sketch: k, profiles: "all", angle: dd.angle, axis: dd.axis, z: "0", mode: "new" }) });
    }
    if (t === "loft") {
      const r = loftFrom(st.M, sel.f, st.group); if (r.why) { say(r.why); return; }
      const sk = {}, ids = r.secs.map((sec) => { const k = kid(); sk[k] = { shapeProfiles: [sec.prof] }; return k; }), zs = r.secs.map((sec) => String(sec.z));
      const F0 = G().face(st.M, r.faces[0]);
      return start({ mode: "new", type: "loft", sk, fr: r.fr, faces: r.faces, col: F0 && /^#/.test(F0.mat || "") ? F0.mat : null, d: { ruled: false, into: "new" },
        feat: (dd) => ({ type: "loft", sketches: ids, zs, ruled: !!dd.ruled, mode: "new" }) });
    }
    if (t === "pipe") {                                                 // 3.171.0: ⊚ a pipe along picked lines (no face)
      const r = pipeFrom(st.M, sel.e); if (r.why) { say(r.why); return; }
      const kp = kid(), sk0 = { [kp]: { shapePath3: r.path3, px: [1, 0, 0] } }, dia = String(Math.max(5, nice(r.len * 0.04)));
      const d = { into: "new", p3: true, pshape: "round", dia, pw: dia, ph: dia, wall: "0", smooth: false, twist: "0", scaleX: "100", scaleY: "100" };
      d.round = r.path3.nodes.length > 2 ? pipeRound(d) : "0";
      return start({ mode: "new", type: "sweep", pipe: true, sk: sk0, fr: r.fr, faces: [], col: st.color && /^#/.test(st.color) ? st.color : null, d,
        skOf: (dd) => (dd.smooth ? { [kp]: { shapePath3: { nodes: B3().smoothPath(r.path3.nodes, r.path3.closed), closed: r.path3.closed }, px: [1, 0, 0] } } : sk0),
        feat: (dd) => ({ type: "sweep", path: kp, mode: "new", pshape: dd.pshape, dia: dd.dia, pw: dd.pw, ph: dd.ph, wall: dd.wall, twist: dd.twist, scaleX: dd.scaleX, scaleY: dd.scaleY, round: dd.round }) });
    }
    if (t === "sweep") {
      const r = sweepFrom(st.M, sel.f, sel.e, st.group); if (r.why) { say(r.why); return; }
      const k = kid(), kp = kid(), sk = { [k]: { shapeProfiles: [r.prof] }, [kp]: { shapePath3: r.path3, px: r.px } };
      const F0 = G().face(st.M, r.faces[0]);
      return start({ mode: "new", type: "sweep", sk, fr: r.fr, faces: r.faces, col: F0 && /^#/.test(F0.mat || "") ? F0.mat : null, d: { into: "new", p3: true, twist: "0", scaleX: "100", scaleY: "100", round: String(r.round) },
        feat: (d) => ({ type: "sweep", sketch: k, path: kp, mode: "new", twist: d.twist, scaleX: d.scaleX, scaleY: d.scaleY, round: d.round }) });
    }
    const ps = pickedSolids(st);
    if (t === "combine") {
      if (ps.length !== 2) { say("🧊 ⊕ Combine: pick two solids - click one, Ctrl+click the other (the first is kept, the second is the tool)"); return; }
      return start({ mode: "combine", type: "combine", sid: ps[0], tool: ps[1], d: { cmode: "join", keep: false } });
    }
    if (ps.length !== 1) { say("🧊 " + { fillet: "◜ Fillet", chamfer: "◺ Chamfer", shell: "▢ Shell" }[t] + ": pick one solid first (click it with Select)"); return; }
    const so = solidOf(st.M, ps[0]), span = spanOf(so);
    const d = t === "fillet" ? { radius: edgeSize(so, U.last.radius), edges: "all" } : t === "chamfer" ? { dist: edgeSize(so, U.last.chamfer), edges: "all" } : { thick: String(nice(span * 0.04)), face: "top" };
    return start({ mode: "add", type: t, sid: so.id, d });
  }
  /** ✎ a feature of a solid */
  function edit(sid, fid) {
    const st = ST(), so = solidOf(st.M, sid), f = so && so.body.features.find((x) => x.id === fid); if (!f) return;
    if (U.sess) cancel(true);
    if (f.type === "edgecurve" && root.PPCurves && root.PPCurves.showSolid) { root.PPCurves.showSolid(sid, fid); return; }
    if (f.type === "stepbase") { if (root.PPStep) root.PPStep.edit(sid, fid); return; }   // 3.307.0: ⤒ a STEP base has no settings (ppstep.js says so)   // 3.214.0: ✎ = its round handles on the solid
    const one = f.type === "combine" && f.tool.features.length === 1 ? f.tool.features[0] : null, base = one || f, d = pickKeys(base);
    if (f.type === "combine") d.cmode = f.mode;
    if (base.type === "sweep") { const ps = (one ? f.tool.snap : so.sk)[base.path] || so.sk[base.path]; if (ps && ps.shapePath3) d.p3 = true; }   // 3.166.0
    if (base.type === "vmove" && base.moves && base.moves.length) {        // 3.165.0: the move in the world's axes again
      const R = so.fr.R, m = base.moves[0].d; ["dx", "dy", "dz"].forEach((k, i) => { d[k] = String(+(m[0] * R[0][i] + m[1] * R[1][i] + m[2] * R[2][i]).toFixed(4)); }); d.pts = base.moves.map((x) => x.p);
      if (base.moves.some((x) => x.d.some((v, i) => Math.abs(v - m[i]) > 1e-6))) d.turned = true;   // 3.198.0: corners TURNED (each its own way) - X / Y / Z would flatten that: kept as it is
    }
    const sk = Object.assign({}, so.sk, one ? f.tool.snap : {}), skx = base.sketch && sk[base.sketch];
    start({ mode: "edit", type: base.type === "combine" ? "combine" : base.type, sid, fid, d, axes: skx && skx.shapeAxes ? Object.keys(skx.shapeAxes) : null, comb: f.type === "combine" });
  }
  /** a change made at once (👁 / ✕ / colour / name) - rebuilt if the features changed - one undo step */
  function now(sid, fn, label, rebuild, opts) {
    const st = ST(), before = snap(), M = fresh(before), so = solidOf(M, sid); if (!so) return Promise.resolve(false);
    refit(M, so);
    const got = fn(so, M); if (got === false) return Promise.resolve(false);
    const more = Array.isArray(got) ? got.filter((x) => x && x !== so) : [];   // 3.169.0: solids the change made too (⌿ keep both sides) - built in the same step
    const done = () => { st.M = M; U.err = ""; P().commit(label, before); selectSolid(solidOf(M, sid) || so); paint(); return true; };
    if (!rebuild) { const mc = MESH.get(so.id), FM = mc && mc.mesh && root.PPMaterials ? root.PPMaterials.triMats(so, mc.mesh) : null; M.f.forEach((F) => { if (F.grp === so.gid) F.mat = FM && F.t != null && F.t < FM.length ? FM[F.t] : so.col || null; }); groupRec(M, so); return Promise.resolve(done()); }   // 3.321.0: + ◈ materials
    U.busy = true; paint();
    // 3.163.0: a change that cannot be built is not made (the model stays as it was) - and says why
    // 3.169.0: opts.own = [feature ids] - one of THOSE steps failing (a warning, the rest built) = not made either
    const own = opts && Array.isArray(opts.own) ? opts.own : null;
    return Promise.all([so].concat(more).map((x) => buildMesh(x).then((r) => {
      const bad = own && r.warnings.find((w) => own.includes(w.id)); if (bad) throw new Error(bad.msg);
      return [x, r];
    }))).then((L) => { L.forEach(([x, r]) => placeMesh(M, x, r.mesh)); return done(); }).catch((e) => { U.err = errText(e, label); say("🧊 not changed - " + U.err); return false; }).finally(() => { U.busy = false; paint(); });
  }
  /** 3.196.0 (ppsolface.js): a solid's face pushed / pulled by dragging it - a Push/Pull feature at the marker, ONE step.
   *  ref = {p, n} in the solid's space (mm), dist mm (> 0 out = a boss, < 0 in = a pocket) -> Promise<the feature's id | null> */
  function pushFace(sid, ref, dist) {
    const fid = "f" + Date.now().toString(36) + (++kseq).toString(36);
    return now(sid, (so) => { insertFeat(so, B3().normFeature({ id: fid, type: "pushface", name: featName(so, "pushface"), dist: String(r6(dist)), ref })); }, "solid pushface", true, { own: [fid] }).then((ok) => (ok ? fid : null));
  }
  /** 3.198.0 (ppmoveparts.js): picked corners moved live by the ✥ Move / ⟳ Rotate tools - ONE ✥ Move corners feature at the
   *  marker. moves = [{p, d}] in the solid's space (mm) -> Promise<the feature's id | null> */
  function moveCorners(sid, moves, label) {
    const fid = "f" + Date.now().toString(36) + (++kseq).toString(36);
    return now(sid, (so) => { insertFeat(so, B3().normFeature({ id: fid, type: "vmove", name: featName(so, "vmove"), moves })); }, label || "solid move", true, { own: [fid] }).then((ok) => (ok ? fid : null));
  }
  /** 3.214.0 (ppcurves.js): ⌒ a solid's edge curved - an edgecurve feature at the marker, ONE step -> Promise<the feature's id | null> */
  function curveEdge(sid, feat) {
    const fid = "f" + Date.now().toString(36) + (++kseq).toString(36);
    return now(sid, (so) => { insertFeat(so, B3().normFeature(Object.assign({}, feat, { id: fid, type: "edgecurve", name: featName(so, "edgecurve") }))); }, "solid curve edge", true, { own: [fid] }).then((ok) => (ok ? fid : null));
  }
  /** 3.216.0 (ppcurves.js C3): several edges curved - their edgecurve features in ONE step -> Promise<[ids] | null> */
  function curveEdges(sid, feats) {
    const ids = feats.map(() => "f" + Date.now().toString(36) + (++kseq).toString(36));
    return now(sid, (so) => { feats.forEach((ft, i) => insertFeat(so, B3().normFeature(Object.assign({}, ft, { id: ids[i], type: "edgecurve", name: featName(so, "edgecurve") })))); }, "solid curve edges", true, { own: ids }).then((ok) => (ok ? ids : null));
  }
  /** 3.221.0 ▣ COVER + SLOT (Tim, 7 Dec: "if i draw another solid and put it over an existing solid, can we have a tool that cuts the
   *  existing solid to where the 2 solids intersect so i can create a cap or cover and slot, like a battery cover in a keyboard so we
   *  can make practical models for 3d print"; claude/PROPOSAL-COVER.md). The cutter (bid) drawn over the body (aid), ONE step:
   *  the cover = a NEW solid "<body> cover" (a copy of the body + a combine Intersect with the cutter - the body's own outside where
   *  the cutter was, flush when fitted); the body = a combine Cut with the cutter GROWN by gap (mm - the print clearance, the slot
   *  only); the cutter used up. -> Promise<the cover's id | null> */
  function cover(bid, aid, gap) {
    const ids = [], out = { id: null, name: "" }, g = Math.max(0, +gap || 0);
    return now(aid, (A, M) => {
      const B = solidOf(M, bid); if (!B || B === A) return false;
      refit(M, B);
      const tool = () => ({ params: [], features: JSON.parse(JSON.stringify(B.body.features)), snap: JSON.parse(JSON.stringify(B.sk || {})) });
      const cp = JSON.parse(JSON.stringify(A)); cp.id = M.n++; cp.gid = M.n++; delete cp.an;
      cp.name = out.name = String(A.name || "Solid").slice(0, 48) + " cover"; out.id = cp.id;
      const f1 = "f" + Date.now().toString(36) + (++kseq).toString(36), f2 = "f" + Date.now().toString(36) + (++kseq).toString(36); ids.push(f1, f2);
      insertFeat(A, B3().normFeature({ type: "combine", id: f1, name: "Slot for " + cp.name + (g ? " (gap " + r6(g) + " mm)" : ""), mode: "cut", tool: tool(), steps: stepsOf(B.fr, A.fr), grow: String(r6(g)), cover: true }));
      insertFeat(cp, B3().normFeature({ type: "combine", id: f2, name: "Cover from " + B.name, mode: "intersect", tool: tool(), steps: stepsOf(B.fr, cp.fr), cover: true }));
      M.f = M.f.filter((F) => F.grp !== B.gid); M.e = M.e.filter((E) => E.grp !== B.gid); M.g = M.g.filter((x) => x.id !== B.gid); M.solids = M.solids.filter((x) => x !== B);
      (M.solids = M.solids || []).push(cp); groupRec(M, cp);
      return [cp];
    }, "solid cover + slot", true, { own: ids }).then((ok) => {
      if (!ok) return null;
      say("▣ " + out.name + " made - the part of the body inside the cutter; the body has its slot" + (g ? " " + r6(g) + " mm bigger all round (the print clearance)" : " (gap 0: they touch)") + " · each is one step in its timeline");
      return out.id;
    });
  }
  /** ▣ the panel's form: the other solids, the ones whose box overlaps this one's first (biggest overlap first) */
  function coverTargets(M, so) {
    const boxOf = (x) => { const b = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]; M.f.forEach((F) => { if (F.grp !== x.gid) return; F.loops[0].forEach((i) => { const q = M.v[i]; if (!q) return; for (let k = 0; k < 3; k++) { b[0][k] = Math.min(b[0][k], q[k]); b[1][k] = Math.max(b[1][k], q[k]); } }); }); return b; };
    const me = boxOf(so), ov = (b) => [0, 1, 2].reduce((a, k) => a * Math.max(0, Math.min(me[1][k], b[1][k]) - Math.max(me[0][k], b[0][k])), 1);
    return (M.solids || []).filter((x) => x !== so).map((x) => ({ so: x, ov: ov(boxOf(x)) })).sort((a, b) => b.ov - a.ov);
  }
  /** 3.201.0 (ppaibuild.js - the chat builds): one feature added at the marker, ONE step -> Promise<boolean> (false = it failed,
   *  the change refused - PPSolid.state.err says why) */
  function addFeat(sid, feat) {
    const fid = "f" + Date.now().toString(36) + (++kseq).toString(36);
    return now(sid, (so) => { insertFeat(so, B3().normFeature(Object.assign({ id: fid, name: featName(so, feat.type) }, feat))); }, "solid " + feat.type, true, { own: [fid] });
  }
  /** 3.201.0: solid tid merged into sid (join / cut / intersect), the way ⊕ Combine does it (tid goes) - one step */
  function combineNow(sid, tid, mode) {
    const fid = "f" + Date.now().toString(36) + (++kseq).toString(36);
    return now(sid, (so, M) => {
      const tool = solidOf(M, tid); if (!tool || tool === so) return false;
      refit(M, tool);
      insertFeat(so, B3().normFeature({ type: "combine", id: fid, name: "Combine " + tool.name, mode: ["join", "cut", "intersect"].includes(mode) ? mode : "join", tool: { params: [], features: JSON.parse(JSON.stringify(tool.body.features)), snap: JSON.parse(JSON.stringify(tool.sk || {})) }, steps: stepsOf(tool.fr, so.fr) }));
      M.f = M.f.filter((F) => F.grp !== tool.gid); M.e = M.e.filter((E) => E.grp !== tool.gid); M.g = M.g.filter((g) => g.id !== tool.gid); M.solids = M.solids.filter((x) => x !== tool);
    }, "solid combine", true, { own: [fid] });
  }
  /** 3.196.0: one feature's values changed (a typed distance after a drag) -> Promise<boolean> - one step, built again */
  function featSet(sid, fid, patch, label) {
    return now(sid, (so) => { const f = so.body.features.find((x) => x.id === fid); if (!f) return false; Object.assign(f, patch); }, label || "solid change", true, { own: [fid] });
  }
  /** 3.180.0: a new solid straight from a sketch + its first feature (⬚ Shapes - ppprim.js): {name, col, sk, fr, feat, prim}
   *  -> Promise<solid id | null> (built, committed as one step, picked) */
  function create(spec) {
    const st = ST(); if (!st || !st.M || !B3()) return Promise.resolve(null);
    if (U.sess) cancel(true);
    const before = snap(), M = fresh(before), sid = M.n++, gid = M.n++;
    const f = B3().normFeature(Object.assign({ id: "f" + Date.now().toString(36) + (++kseq).toString(36) }, spec.feat, { name: featName(null, spec.feat.type) }));
    const so = { id: sid, gid, name: spec.own && spec.name && !solids(M).some((s) => s.name === spec.name) ? spec.name : nameFor(M, spec.name || "Solid"), col: spec.col || null, body: { params: [], features: [f] }, sk: JSON.parse(JSON.stringify(spec.sk)), fr: JSON.parse(JSON.stringify(spec.fr)) };
    if (spec.atol > 0) so.atol = spec.atol;                                                // 3.557.0: how coarse its curves may be drawn (small lettering)
    if (spec.prim) so.prim = JSON.parse(JSON.stringify(spec.prim));
    if (spec.boxgen) so.boxgen = JSON.parse(JSON.stringify(spec.boxgen));                 // 3.358.0: 📐 a generated box (ppboxgen.js)
    if (spec.sheet) so.body.sheet = JSON.parse(JSON.stringify(spec.sheet));               // 3.358.0: born sheet metal (its stock)
    if (Array.isArray(spec.gone) && spec.gone.length) G().remove(M, { f: spec.gone.filter((id) => G().face(M, id)) });   // 3.557.0: the drawn shapes it was made of
    (M.solids = M.solids || []).push(so); groupRec(M, so);
    U.busy = true; paint();
    return buildMesh(so).then((r) => {
      placeMesh(M, so, r.mesh); st.M = M; U.err = ""; P().commit("shape " + so.name, before); selectSolid(so);
      say("🧊 " + so.name + " - its sizes: ⬚ in the solid panel · ↶ Ctrl+Z takes it back");
      return so.id;
    }).catch((e) => { U.err = errText(e, spec.feat.type); say("🧊 not made - " + U.err); return null; }).finally(() => { U.busy = false; paint(); });
  }
  /** 3.307.0: several new solids in ONE step (⤒ a STEP file's parts - ppstep.js): specs as create's -> Promise<[solid ids] | null> */
  function createMany(specs, label) {
    const st = ST(); if (!st || !st.M || !B3() || !Array.isArray(specs) || !specs.length) return Promise.resolve(null);
    if (U.sess) cancel(true);
    const before = snap(), M = fresh(before), made = [];
    specs.forEach((spec) => {
      const sid = M.n++, gid = M.n++;
      const f = B3().normFeature(Object.assign({ id: "f" + Date.now().toString(36) + (++kseq).toString(36) }, spec.feat, { name: featName(null, spec.feat.type) }));
      const so = { id: sid, gid, name: spec.own && spec.name && !solids(M).some((x) => x.name === spec.name) ? spec.name : nameFor(M, spec.name || "Solid"), col: spec.col || null, body: { params: [], features: [f] }, sk: JSON.parse(JSON.stringify(spec.sk || {})), fr: JSON.parse(JSON.stringify(spec.fr)) };
      if (Array.isArray(spec.more)) spec.more.forEach((q) => so.body.features.push(B3().normFeature(Object.assign({ id: "f" + Date.now().toString(36) + (++kseq).toString(36), name: featName(so, q.type) }, q))));   // 3.599.0: its further steps, built with the first one (one build a part, one redraw for all of them)
      if (spec.atol > 0) so.atol = spec.atol; if (spec.lite) so.lite = true; if (spec.pm) so.pm = JSON.parse(JSON.stringify(spec.pm));
      (M.solids = M.solids || []).push(so); groupRec(M, so); made.push(so);
    });
    U.busy = true; paint();
    return made.reduce((pr, so) => pr.then(() => buildMesh(so).then((r) => {
      const own = r.warnings.find((w) => w.id === so.body.features[0].id || (w.op && so.body.features.some((f) => f.id === w.id))); if (own) throw new Error((so.body.features.length > 1 ? so.name + ": " : "") + own.msg);
      placeMesh(M, so, r.mesh);
    })), Promise.resolve()).then(() => {
      st.M = M; U.err = ""; P().commit(label || "solids", before); selectSolid(made[0]);
      return made.map((so) => so.id);
    }).catch((e) => { U.err = errText(e, specs[0].feat.type); say("🧊 not made - " + U.err); return null; }).finally(() => { U.busy = false; paint(); });
  }
  function stepOut(so) {
    const B = B3(); if (!root.Body3DOCC || !root.Body3DOCC.step) { say("⤓ STEP needs OpenCascade (static/body3docc.js)"); return; }
    const pl = planOf(so); if (!pl.job.ops.length) return;
    root.Body3DOCC.step(pl.job).then((blob) => { const a = doc.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (so.name || "solid").replace(/[^\w .-]+/g, "_") + ".step"; doc.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); say("⤓ " + a.download + " (millimetres, the solid's own position)"); }).catch((e) => say("⤓ STEP: " + (e.message || e)));
    void B;
  }

  /* ---------------- the panel */
  function paint() {
    try { if (root.PPTimeline) root.PPTimeline.paint(); } catch (e) { console.warn("Sketcher timeline:", e); }   // 3.163.0
    const b = box(), st = ST(); if (!b || !st || !st.M) return;
    hudOn();                                                          // 3.143.0: the session's handles in the view
    if (U.sess && st.M !== U.sess.M) { U.sess = null; U.seq++; U.busy = false; }   // undone / opened another model meanwhile
    // a solid whose triangles were erased / separated / exploded: its record goes too
    if (solids(st.M).length) st.M.solids = st.M.solids.filter((so) => st.M.f.some((F) => F.grp === so.gid) || (U.sess && U.sess.sid0 === so.id));
    // 3.557.0: a box you are typing in stays yours - the panel drawn again when a preview came back (typing 1.5mm, the first "1" = 1 m, too
    // big: an error, drawn again) threw the rest of the keys away and left 1 m
    const act = doc.activeElement, hold = U.sess && act && b.contains(act) && act.tagName === "INPUT" && act.dataset.k && act.type !== "checkbox" ? { k: act.dataset.k, sess: U.sess, v: act.value, a: null, z: null } : null;
    if (hold) { try { hold.a = act.selectionStart; hold.z = act.selectionEnd; } catch (e) { /* a number box */ } act.onchange = act.oninput = null; }
    b.innerHTML = "";
    const s = U.sess;
    if (s) {
      const r = paintSess(b, s, st), n = hold && hold.sess === s ? [...b.querySelectorAll("input[data-k]")].find((x) => x.dataset.k === hold.k) : null;
      if (n) { const was = n.value; n.focus({ preventScroll: true }); n.value = hold.v; if (hold.a != null) try { n.setSelectionRange(hold.a, hold.z); } catch (e) { /* a number box */ } n.addEventListener("blur", () => { if (n.isConnected && n.value === hold.v && hold.v !== was && n.onchange) n.onchange(); }, { once: true }); }
      return r;
    }
    const ps = pickedSolids(st);
    if (ps.length !== 1 || (st.sel.f || []).some((id) => { const F = G().face(st.M, id); return !F || !F.grp || !solidByGroup(st.M, F.grp); })) { b.style.display = "none"; return; }
    const so = solidOf(st.M, ps[0]); b.style.display = "block";
    const h = el("div", "sh", "🧊"); const nm = el("input"); nm.type = "text"; nm.value = so.name; nm.title = "The solid's name"; nm.onchange = () => { const v = nm.value.trim(); if (v && v !== so.name) now(so.id, (x) => { x.name = v.slice(0, 60); }, "solid name"); };
    const pmat = root.PPMaterials && root.PPMaterials.get(so.pm);   // 3.321.0: with a ◈ material the colour box TINTS it
    const col = el("input"); col.type = "color"; col.value = /^#[0-9a-f]{6}$/i.test(so.col || "") ? so.col : pmat ? pmat.color : "#c8a882"; col.title = pmat ? "A tint over its material (" + pmat.name + ") - pick the material again for its own colour" : "Its colour"; col.style.cssText = "width:28px;height:20px;padding:0;border:0";
    col.onchange = () => now(so.id, (x) => { x.col = col.value; }, "solid colour");
    h.appendChild(nm); h.appendChild(col); b.appendChild(h);
    if (root.PPSheet) root.PPSheet.panelRow(b, so, { now });   // 3.325.0: ▤ Sheet metal - its rules
    if (root.PPMaterials) root.PPMaterials.panelRow(b, so, { now, picked: root.PPBrep && root.PPBrep.picked ? root.PPBrep.picked() : [] });   // 3.321.0: ◈ Material - the solid, or its ◇ picked faces
    if (so.took > HEAVY) { const w = el("div", "sw ppslow", "⏳ Long to build: " + long(so) + " - each change to its steps waits that long. "); if (heavy(so)) { const x = el("button", "ghost", "◇ Read its faces and edges"); x.type = "button"; x.title = "To pick single faces, edges and corners of it. Until then a click takes the whole solid"; x.onclick = () => { say("◇ reading " + so.name + " - " + long(so) + ", bitGen waits with it…"); read(so); setTimeout(() => { if (root.PPBrep && root.PPBrep.meshOf) root.PPBrep.meshOf(so); }, 80); }; w.appendChild(x); } b.appendChild(w); }
    { const n = st.M.f.reduce((a, F) => a + (F.grp === so.gid ? 1 : 0), 0), r = el("label", "sr pplite"), c = el("input"); c.type = "checkbox"; c.checked = !!so.lite; c.style.width = "auto"; r.title = "Its round faces drawn with fewer triangles - a big model turns, saves and opens faster. The solid itself stays exact: ⤓ STEP and every later step use the true shape"; c.onchange = () => now(so.id, (x) => { if (c.checked) x.lite = true; else delete x.lite; }, "solid light", true); r.appendChild(c); r.appendChild(el("span", "", "Light drawing · " + n.toLocaleString("en") + " triangles now")); if (n > 1500 || so.lite) b.appendChild(r); }   // 3.559.0
    const roll = B3().rollOf ? B3().rollOf(so.body) : so.body.features.length;
    so.body.features.forEach((f, i) => {
      const r = el("div", "sf" + (i >= roll ? " past" : "")), t = el("span", f.off ? "off" : "", labelOf(B3().normFeature(f) || f)); t.title = t.textContent + (i >= roll ? " - after the timeline's marker (not built)" : ""); r.appendChild(t);
      const btn = (txt, title, fn) => { const x = el("button", "ghost", txt); x.type = "button"; x.title = title; x.onclick = fn; r.appendChild(x); };
      btn("✎", "Change it (live preview, ✓ OK)", () => edit(so.id, f.id));
      if (i > 0) btn(f.off ? "👁‍🗨" : "👁", f.off ? "Use it again" : "Suppress it (left out, kept)", () => now(so.id, (x) => { const g = x.body.features.find((q) => q.id === f.id); g.off = !g.off; }, "solid suppress", true));
      if (i > 0) btn("✕", "Remove it", () => now(so.id, (x) => { x.body.features = x.body.features.filter((q) => q.id !== f.id); }, "solid remove feature", true));
      if (f.weld && root.PPWeld) { btn(f.weld.off ? "⛓" : "🔗", f.weld.off ? "Unwelded - ⛓ Weld again: it slides on its " + f.weld.face + " again" : "Welded to its " + f.weld.face + " (it slides on it) - click: 🔗 Unweld (the free move)", () => root.PPWeld.toggle(so.id, f.id)); r.lastChild.dataset.act = "weld"; }   // 3.222.0 (W2)
      b.appendChild(r);
    });
    if (roll < so.body.features.length) {                             // 3.163.0: rolled back on the timeline
      const rb = el("div", "sw", "⏸ Rolled back: " + roll + " of " + so.body.features.length + " features built - a new feature goes in at the marker. ");
      const eb = el("button", "ghost", "⏭ To the end"); eb.type = "button"; eb.onclick = () => now(so.id, (x) => { delete x.body.roll; }, "timeline roll", true); rb.appendChild(eb); b.appendChild(rb);
    }
    try { if (root.PPBrep) root.PPBrep.panel(b, so); } catch (e) { console.warn("Sketcher picks:", e); }   // 3.165.0: ◇ pick faces / edges / corners
    try { if (root.PPWeld) root.PPWeld.panel(b, so); } catch (e) { console.warn("Sketcher weld:", e); }
    try { if (root.PPSpine && root.PPSpine.panel) root.PPSpine.panel(b, so); } catch (e) { console.warn("Sketcher spine:", e); }   // 3.226.0: 🧵 👁 Spine - drag its nodes   // 3.222.0: 🔗 a welded boss picked - X / Y / ⟳, Unweld
    try { if (root.PPPath) root.PPPath.panel(b, so); } catch (e) { console.warn("Sketcher path:", e); }   // 3.167.0: ✎ Path / 👁 Isolate
    try { if (root.PPFlex) root.PPFlex.panel(b, so); } catch (e) { console.warn("Sketcher flex:", e); }   // 3.169.0: ⇔ Make flexible
    try { if (root.PPPrim) root.PPPrim.panel(b, so); } catch (e) { console.warn("Sketcher shapes:", e); }
    try { if (root.PPBoxGen) root.PPBoxGen.panel(b, so); } catch (e) { console.warn("Sketcher box:", e); }   // 3.358.0: 📐 a generated box's size   // 3.180.0: ⬚ a shape's sizes
    try { if (root.PPInspect) root.PPInspect.panel(b, so); } catch (e) { console.warn("Sketcher inspect:", e); }   // 3.202.0: 🔍 Inspect
    try { if (root.PPSection && root.PPSection.capsRow) root.PPSection.capsRow(b); } catch (e) { /* fine */ }   // 3.180.0: ✂ Caps while the section cuts
    const bb = el("div", "sb");
    const ab = (txt, title, fn) => { const x = el("button", "ghost", txt); x.type = "button"; x.title = title; x.onclick = fn; bb.appendChild(x); };
    ab("◜ Fillet", HINT.sx_fillet, () => run("sx_fillet")); ab("◺ Chamfer", HINT.sx_chamfer, () => run("sx_chamfer")); ab("▢ Shell", HINT.sx_shell, () => run("sx_shell"));
    if (root.PPFeat) root.PPFeat.panel(bb, so);
    if (root.PPParams) root.PPParams.button(bb);                        // 3.303.0: ƒx Parameters (ppparams.js)                         // 3.175.0: ⊞ Pattern / ⇋ Mirror (ppfeat.js)
    if (root.PPSurf) root.PPSurf.panel(bb, so);                         // 3.176.0: ✏ Draw on it (ppsurf.js)
    if (root.PPDrawing) ab("📐 Drawing", "A drawing of the solid - front / top / right + iso (or SECTION A-A) on an A3 sheet, its sizes, ⌀ and hole positions dimensioned, hidden lines dashed - as .svg, .pdf or .dxf (3.207.0 / 3.315.0)", (e) => (root.PPDrawing.menu ? root.PPDrawing.menu(e && e.currentTarget, [so]) : root.PPDrawing.save([so])));
    if ((ST().M.solids || []).length > 1) { ab("▣ Cover + slot", "Use THIS solid (drawn over another) as a cutter: the part of the other solid inside it becomes a separate cover, the other solid gets the slot - a little bigger by the Gap so the printed cover fits (a battery cover, a lid, a hatch)", () => { U.cover = U.cover && U.cover.b === so.id ? null : { b: so.id }; paint(); }); bb.lastChild.dataset.act = "cover"; }   // 3.221.0
    ab("⤓ STEP", "Save the solid as a STEP file (CAD programs - exact curves, millimetres)", () => stepOut(so));
    ab("⧉ Plain", "Keep its faces but drop its features (no longer a solid - Push/Pull them like any faces)", () => now(so.id, (x, M) => { M.solids = M.solids.filter((q) => q.id !== x.id); const g = M.g.find((q) => q.id === x.gid); if (g) { delete g.solid; delete g.crease; } if (root.PPSolFace && root.PPSolFace.tidy) root.PPSolFace.tidy(M, x.gid); }, "solid plain"));   // 3.200.0: its triangles merged into real faces (a cube = 6 squares)
    b.appendChild(bb);
    if (U.cover && U.cover.b === so.id) coverForm(b, so);               // 3.221.0: ▣ the body to cut + the Gap
    if (U.busy) b.appendChild(el("div", "sw", "⏳ building…"));
    if (U.err) b.appendChild(el("div", "se", "⚠ " + U.err));
    b.appendChild(el("div", "sw", "A solid is rebuilt from these features. ➤ Click a face, edge or corner of it to pick that (Shift / Ctrl+click: more); double-click = the whole solid - Move / Rotate / Scale it like a group; Alt+double-click edits its triangles (they come back on a rebuild)."));
  }
  /** 3.221.0: ▣ Cover + slot's form under the action row - Cut from (overlapping solids first), Gap, ✓ Make */
  function coverForm(b, so) {
    const M = ST().M, T = coverTargets(M, so), f = el("div", "sb"); f.dataset.k = "cover";
    if (!T.length) { f.appendChild(el("div", "sw", "▣ draw another solid first - then put this one over it")); b.appendChild(f); return; }
    const C = U.cover; if (C.a == null || !T.some((t) => t.so.id === C.a)) C.a = T[0].so.id; if (C.gap == null) C.gap = 0.2;
    const r1 = el("label", "sr"), sel = el("select"); sel.dataset.k = "coverof";
    T.forEach((t) => { const o = el("option", "", t.so.name + (t.ov > 0 ? "" : " (not under it)")); o.value = String(t.so.id); if (t.so.id === C.a) o.selected = true; sel.appendChild(o); });
    sel.onchange = () => { C.a = +sel.value; }; r1.appendChild(el("span", "", "Cut from")); r1.appendChild(sel); f.appendChild(r1);
    const r2 = el("label", "sr"), gi = el("input"); gi.type = "text"; gi.dataset.k = "covergap"; gi.value = r6(C.gap) + " mm"; gi.title = "the clearance round the cover (the slot is this much bigger all round): 0.2 mm suits most filament printers, 0.1 resin; 0 = an exact split";
    gi.onchange = () => { const v = G().parseVcb(String(gi.value).replace(/\s+/g, "")), mm = v && v.vals.length ? v.vals[0] * MM : NaN; if (Number.isFinite(mm) && mm >= 0 && mm <= 20) C.gap = r6(mm); gi.value = r6(C.gap) + " mm"; };
    r2.appendChild(el("span", "", "Gap")); r2.appendChild(gi); f.appendChild(r2);
    const row = el("div", "sb"), ok = el("button", "", "✓ Make cover + slot"); ok.type = "button"; ok.dataset.act = "covermake";
    ok.onclick = () => { if (U.busy) return; const a = C.a, g = C.gap; U.cover = null; cover(so.id, a, g); };
    const no = el("button", "ghost", "✕"); no.type = "button"; no.onclick = () => { U.cover = null; paint(); };
    row.appendChild(ok); row.appendChild(no); f.appendChild(row);
    f.appendChild(el("div", "sw", "The cover is the part of " + (T.find((t) => t.so.id === C.a) || T[0]).so.name + " inside this solid; this solid is used up."));
    b.appendChild(f);
  }
  function paintSess(b, s, st) {
    b.style.display = "block";
    const d = s.d, T = s.type;
    const isPipe = T === "sweep" && !!d.pshape;                         // 3.171.0: ⊚ a pipe says so
    b.appendChild(el("div", "sh", (isPipe ? "⊚" : ICON[T] || "🧊") + " " + (s.mode === "edit" ? "Change " : "") + (isPipe ? "Pipe" : NAMES[T] || T[0].toUpperCase() + T.slice(1)) + (s.mode === "add" || s.mode === "combine" || s.mode === "edit" ? " · " + ((solidOf(st.M, s.sid) || {}).name || "") : "")));
    const row = (label, input, title) => { const r = el("label", "sr"); r.appendChild(el("span", "", label)); r.appendChild(input); if (title) r.title = title; b.appendChild(r); return input; };
    const set = (k, v) => { setD(s, k, v); preview(); };
    const lenIn = (label, k, title) => { const i = el("input"); i.type = "text"; i.value = fmtIn(d[k]); i.dataset.k = k;
      if (/^(fillet|chamfer)$/.test(T)) i.oninput = () => { const v = lenVal(i.value); if (v != null && +v > 0 && v !== d[k]) { setD(s, k, v); preview(); } };   // 3.488.0: as you type - no Enter needed
      i.onchange = () => { let v = lenVal(i.value); if (v == null && root.PPParams) v = root.PPParams.exprNow(i.value);   // 3.303.0: or a ƒx name / formula, kept as typed
      if (v == null || (!/^(dist|dist2|depth|dx|dy|dz|c|spacing|spacing2|ox|oy|strength|off1|off2)$/.test(k) && +v <= 0 && !(k === "wall" && +v === 0))) { i.value = fmtIn(d[k]); return; } if (v !== d[k]) set(k, v); i.value = fmtIn(v); }; return row(label, i, title || "metres - or 250mm, 30cm, 2ft … - or a ƒx name / formula (width / 2)"); };
    const numIn = (label, k, title) => { const i = el("input"); i.type = "number"; i.step = "1"; i.value = d[k]; i.dataset.k = k; i.onchange = () => { const v = parseFloat(i.value); if (!Number.isFinite(v) || v === 0) { i.value = d[k]; return; } if (String(v) !== d[k]) set(k, String(v)); }; return row(label, i, title); };
    const selIn = (label, k, opts, title) => { const x = el("select"); x.dataset.k = k; opts.forEach(([v, t]) => { const o = el("option", "", t); o.value = v; x.appendChild(o); }); x.value = d[k]; x.onchange = () => { set(k, x.value); paint(); }; return row(label, x, title); };
    const chkIn = (label, k, title) => { const x = el("input"); x.type = "checkbox"; x.checked = !!d[k]; x.dataset.k = k; x.onchange = () => set(k, x.checked); return row(label, x, title); };
    const EDGES = [["all", "All"], ["top", "Top"], ["bottom", "Bottom"], ["vertical", "Vertical"], ["horizontal", "Horizontal"]];
    if (T === "extrude") {
      lenIn("Distance", "dist", "how far, along the face's normal - a minus = the other way (metres - or 250mm, 30cm …)");
      selIn("Direction", "dir", [["one", "One side"], ["sym", "Symmetric"], ["two", "Two sides"]]);
      if (d.dir === "two") lenIn("Other side", "dist2");
      // 3.372.0: the end cap turned / sized - what the 📏 Alt / Ctrl+drag of its top face sets (round the profile's middle)
      if (d.twist != null) numIn("Twist (°)", "twist", "the top end turned this much round the profile's middle - the sides twist (Alt+drag its top face)");
      if (d.scale != null) numIn("End size %", "scale", "the top end's size, % of the start - 100 = straight, 50 = tapers to half (Ctrl+drag its top face)");
    }
    if (T === "revolve") {
      numIn("Angle (°)", "angle", "360 = all the way round; a minus turns the other way");
      const ax = (s.axes || ["left", "right", "bottom", "top"]).map((k) => [k, k === "line" ? "The picked line" : k[0].toUpperCase() + k.slice(1) + " edge"]);
      selIn("Axis", "axis", ax, "round which edge of the profile (Ctrl+click a line in its plane to turn round that)");
    }
    if (T === "loft") chkIn("Ruled", "ruled", "straight sides between the profiles (off = smooth)");
    if (T === "sweep" && d.pshape) {                                   // 3.171.0: ⊚ a pipe's own profile
      selIn("Shape", "pshape", [["round", "◯ Round"], ["rect", "▭ Rectangle"]]);
      if (d.pshape === "round") lenIn("Diameter", "dia", "the pipe's outside diameter"); else { lenIn("Width", "pw", "across (the path's start: the view's level way)"); lenIn("Height", "ph"); }
      lenIn("Wall", "wall", "a hollow pipe's wall thickness - 0 = solid (a rod / bar)");
      if (s.skOf) chkIn("Smooth path", "smooth", "a smooth curve through the path's points (off: straight with rounded corners) - ✎ Path changes it later");
    }
    if (T === "sweep" && d.p3) {                                       // 3.166.0: a 3D path's sweep
      const n0 = el("input"); n0.type = "number"; n0.step = "15"; n0.value = d.twist; n0.dataset.k = "twist"; n0.onchange = () => { const v = parseFloat(n0.value); if (!Number.isFinite(v)) { n0.value = d.twist; return; } set("twist", String(v)); };
      row("Twist (°)", n0, "the profile turns this much from the start to the end (0 = keeps its way up)");
      const pc = (label, k, title) => { const i = el("input"); i.type = "number"; i.step = "5"; i.min = "1"; i.value = d[k]; i.dataset.k = k; i.onchange = () => { const v = parseFloat(i.value); if (!(v > 0)) { i.value = d[k]; return; } set(k, String(v)); }; return row(label, i, title); };
      pc("End width %", "scaleX", "the profile's size at the end, across its X (100 = the same) - it grows / shrinks evenly along the path");
      pc("End height %", "scaleY", "the profile's size at the end, across its Y (100 = the same)");
      const rr = el("input"); rr.type = "text"; rr.value = fmt(d.round); rr.dataset.k = "round"; rr.onchange = () => { const v = lenVal(rr.value); if (v == null || +v < 0) { rr.value = fmt(d.round); return; } set("round", v); rr.value = fmt(v); };
      row("Round corners", rr, "the path's sharp corners rounded by this radius - a profile cannot turn a sharp corner (0 = sharp; at least half the profile's width works best)");
    }
    const EDG = d.edges === "picked" ? [["picked", "Picked (" + (d.refs || []).length + ")"]].concat(EDGES) : EDGES;   // 3.165.0
    if (T === "fillet") { lenIn("Radius", "radius"); selIn("Edges", "edges", EDG, "top = the side the solid grew toward"); }
    if (T === "chamfer" && d.dist2 != null) {                       // 3.488.0: C = two distances (Shift+C / the menu: one, equal)
      lenIn("Distance", "dist", "along the face nearer the top (⇄ swaps) - metres, or 6mm, 1cm …"); lenIn("Distance 2", "dist2", "along the edge's other face");
      chkIn("⇄ Swap sides", "flip", "measure Distance along the other face instead"); selIn("Edges", "edges", EDG);
    } else if (T === "chamfer") { lenIn("Distance", "dist", "the same along both faces (equal distance)"); selIn("Edges", "edges", EDG); }
    if (T === "pushface") lenIn("Distance", "dist", "out of the face (a minus = into it, a pocket) - metres, or 250mm, 30cm …");
    if (T === "faceoffset") { lenIn("Offset", "dist", "how far the face moves out along its normal (a minus = in) - the faces round it stretch to follow; a round face's radius changes"); b.appendChild(el("div", "sh", (d.refs || []).length + " face" + ((d.refs || []).length === 1 ? "" : "s"))); }   // 3.215.0
    if (T === "offsetface") { lenIn("Inset", "inset", "how far the new outline sits inside the face's edge"); lenIn("Depth", "depth", "push the inner face in (a minus) or out - 0 = only split the face"); }
    if (T === "vmove") { lenIn("Move X", "dx"); lenIn("Move Y", "dy"); lenIn("Move Z", "dz", "up (the view's blue axis) - the corners move by X, Y, Z together"); }
    if (T === "facesweep") {                                           // 3.170.0: ⤳ a picked face swept (ppflex.js bendOpts: the ways in its plane)
      lenIn("Distance", "dist", "how far it goes (along the bend when it bends) - a minus = into the solid (a cut)");
      const ang = el("input"); ang.type = "number"; ang.step = "15"; ang.value = d.angle; ang.dataset.k = "angle";
      ang.onchange = () => { const v = parseFloat(ang.value); if (!Number.isFinite(v) || Math.abs(v) >= 180) { ang.value = d.angle; return; } set("angle", String(v)); paint(); };
      row("Bend (°)", ang, "how far it turns along the way (0 = straight out; a minus = the other way)");
      const opts = [["none", "Straight"]].concat(root.PPFlex ? root.PPFlex.bendOpts(solidOf(st.M, s.sid), d.ref).map((o) => [o.key, o.label]) : []);
      selIn("Bend toward", "bend", opts, "which way it bends (a way in the face's plane)");
      const pc = (label, k, title) => { const i = el("input"); i.type = "number"; i.step = "5"; i.min = "1"; i.value = d[k]; i.dataset.k = k; i.onchange = () => { const v = parseFloat(i.value); if (!(v > 0)) { i.value = d[k]; return; } set(k, String(v)); }; row(label, i, title); };
      pc("End width %", "scaleX", "the face's size at the end, across the bend (or its own X) - 100 = the same");
      pc("End height %", "scaleY", "the face's size at the end, the other way - 100 = the same");
    }
    if (root.PPDepth && root.PPDepth.fields(T, { d, so: solidOf(st.M, s.sid), M: st.M, lenIn, selIn, row, b, fid: s.fid, set: (k, v) => set(k, v), paint })) { /* 3.242.0: 🗺 a depth map (ppdepthmap.js) */ }
    if (root.PPSheet && root.PPSheet.fields(T, { d, so: solidOf(st.M, s.sid), lenIn, selIn, row, b, fid: s.fid, set: (k, v) => set(k, v), paint })) { /* 3.325.0: ⌐ a flange (ppsheet.js) */ }
    if (root.PPFeat && root.PPFeat.fields(T, { d, so: solidOf(st.M, s.sid), lenIn, selIn, row, b, fid: s.fid, set: (k, v) => set(k, v), paint })) { /* 3.175.0: ⊙ ⊞ ⇋ (ppfeat.js) */ }
    if (root.PPSurf && root.PPSurf.fields(T, { d, so: solidOf(st.M, s.sid), lenIn, selIn, row, b, fid: s.fid, set: (k, v) => set(k, v), paint })) { /* 3.176.0: ✏ a surface sketch (ppsurf.js) */ }
    if (T === "split" && d.c != null) {                                 // 3.169.0: a ⌿ cut (ppflex.js) - its plane moved along its slant / the other side kept
      lenIn("Plane", "c", "moves the cut along its slant - more = more of the solid kept");
      selIn("Keep", "keep", [["pos", "The side the section showed"], ["neg", "The other side"]]);
    }
    if (T === "shell") { lenIn("Thickness", "thick"); selIn("Open", "face", [["top", "Top"], ["bottom", "Bottom"], ["none", "Closed (hollow)"]]); }
    if (s.mode === "new") {
      const opts = [["new", "A new solid"]];
      solids(fresh(s.before)).forEach((so) => ["join", "cut", "intersect"].forEach((m) => opts.push([m + ":" + so.id, MODEW[m] + " · " + so.name])));
      selIn("Into", "into", opts, "a new solid, or join / cut / intersect it into a solid that is there (picked by itself when the profile sits on a solid: Join, or Cut when the distance goes into it)");
      if (!s.pipe) chkIn("Keep the profile", "keep", "leave the drawn face(s) in the model (off: a face that borders nothing else is used up)");
    }
    if (s.comb || s.mode === "combine") selIn("Operation", "cmode", [["join", "Join"], ["cut", "Cut"], ["intersect", "Intersect"]]);
    if (s.mode === "combine") {
      chkIn("Keep the tool", "keep", "keep the second solid as well (off: it is used up)");
      const sw = el("button", "ghost", "⇄ Swap"); sw.type = "button"; sw.title = "The other solid is kept, this one is the tool"; sw.onclick = () => { const a = s.sid; s.sid = s.tool; s.tool = a; s.fid = null; paint(); preview(); }; b.appendChild(sw);
      b.appendChild(el("div", "sw", "Kept: " + ((solidOf(fresh(s.before), s.sid) || {}).name || "?") + " · tool: " + ((solidOf(fresh(s.before), s.tool) || {}).name || "?")));
    }
    const bb = el("div", "sb");
    const okb = el("button", "ok", "✓ OK"); okb.type = "button"; okb.id = "ppSolidOk"; okb.disabled = U.busy || !!U.err; if (U.err) okb.title = "Change the values first - this one cannot be built"; okb.onclick = () => ok(); bb.appendChild(okb);
    const cb = el("button", "ghost", "✕ Cancel"); cb.type = "button"; cb.id = "ppSolidCancel"; cb.onclick = () => cancel(); bb.appendChild(cb);
    b.appendChild(bb);
    if (U.busy) b.appendChild(el("div", "sw", "⏳ building… (the first time OpenCascade starts - a few seconds)"));
    if (U.err) b.appendChild(el("div", "se", "⚠ " + U.err));
    if (!U.busy && !U.err && s.warn && s.warn.length) b.appendChild(el("div", "se", "⚠ " + s.warn.join("; ")));
  }
  /** 3.165.0: a session for a pick (◇ in the solid panel - ppbrep.js): Fillet / Chamfer the picked edges, Push/Pull / Offset a
      picked face, Move the picked corners - mode "add" (at the timeline's marker), the usual live preview + ✓ OK */
  function startPick(sid, type, d) {
    if (U.sess) cancel(true);
    const st = ST(), so = solidOf(st.M, sid); if (!so) return;
    if (type === "vmove") d.moves = movesOf(so, d);
    if (type === "facesweep" && root.PPFlex) { const mc = MESH.get(so.id); d.fpts = root.PPFlex.facePts(mc && mc.mesh, d.ref); }   // 3.173.0: the face's points (the handles' size) - read before the preview replaces the mesh
    return start({ mode: "add", type, sid, d });
  }
  /** a draft value set; Into picked by itself (the profile on a solid) follows the distance: into it = Cut, out = Join -
      until Into is chosen by hand (Fusion's way) */
  function setD(s, k, v) {
    s.d[k] = v;
    if (/^d[xyz]$/.test(k) && s.type === "vmove" && !s.d.turned) s.d.moves = movesOf(ST() && solidOf(ST().M, s.sid), s.d);   // 3.165.0
    if (k === "into") s.intoHand = true;
    if (k === "round") s.roundHand = true;                              // 3.171.0: ⊚ the corner radius follows the pipe's size until set by hand
    if (s.d.pshape && /^(pshape|dia|pw|ph)$/.test(k) && !s.roundHand && +s.d.round > 0) s.d.round = pipeRound(s.d);
    if (s.type === "facesweep" && root.PPFlex) root.PPFlex.bendSet(ST() && solidOf(ST().M, s.sid), s.d, k);   // 3.170.0: Bend toward -> bv (the solid's space); an angle with no way = the first way
    if (k === "dist" && s.auto && s.d.into && s.d.into !== "new" && !s.intoHand) s.d.into = (+v < 0 ? "cut:" : "join:") + s.d.into.split(":")[1];
  }
  /** the Measurements box (type a number + Enter, as for Push/Pull) -> the open tool's main value */
  const MAIN = { displace: ["strength", "Strength"], surfsketch: ["height", "Height"], extrude: ["dist", "Distance"], revolve: ["angle", "Angle"], fillet: ["radius", "Radius"], chamfer: ["dist", "Distance"], shell: ["thick", "Thickness"], pushface: ["dist", "Distance"], offsetface: ["inset", "Inset"], facesweep: ["dist", "Distance"], faceoffset: ["dist", "Offset"], dimface: ["value", "Distance"] };   // 3.300.0: + ↔   // 3.177.0: + ⧈ a typed height
  function vcb(text) {
    const s = U.sess, m = s && (s.d && s.d.pshape ? (s.d.pshape === "round" ? ["dia", "Diameter"] : ["pw", "Width"]) : MAIN[s.type]); if (!m) return false;   // 3.171.0: ⊚ a typed size
    const v = m[0] === "angle" ? (Number.isFinite(parseFloat(text)) && parseFloat(text) !== 0 ? String(parseFloat(text)) : null) : lenVal(text) || (root.PPParams ? root.PPParams.exprNow(text) : null);   // 3.303.0: + a ƒx formula
    if (v == null || (m[0] !== "dist" && +v <= 0)) { say("🧊 " + m[1] + ": type a " + (m[0] === "angle" ? "number of degrees" : "length - 0.3, 300mm, 30cm …")); return true; }
    setField(m[0], v); return true;
  }
  /** a field of the open session set as typed (tests, the Measurements box) */
  function setField(k, v) { const s = U.sess; if (!s) return false; setD(s, k, v); preview(); paint(); return true; }

  /* ---------------- 3.143.0: ON-CANVAS HANDLES (Tim: "continue next" - the image editor's manipulators, in the Sketcher):
     while a 🧊 tool's panel is open, its main value has a handle in the view - drag it and the live preview follows; ✓ OK
     keeps it (one undo step), ✕ Cancel puts it back:
       ⬆ Extrude   a blue ARROW on the profile's middle, at its end, along the face's normal = Distance (a Two sides
                   extrude: a second arrow down the other way = Other side; Symmetric: the end at half the distance)
       ↻ Revolve   a dashed ARC from the profile's middle round its axis and a round handle at its end = Angle (1°, Shift 15°)
       ◜ ◺         a HANDLE where the round / bevel crosses the middle of a rounded edge (Body3D.sizeRefs on the preview's
                   mesh - the front-most) = Radius / Distance, dragged away from the edge = bigger
     Lengths snap to a round step of about 4 screen px (Shift: a tenth of it); the value shows beside the pointer. Seen
     end-on an arrow hides (turn the view). A 2D canvas over the view (pointer-events: none), redrawn each frame while a
     panel is open; the presses are taken in the capture phase before the tools / the orbit. */
  const V3 = () => { const st = ST(); return st && st.V; };
  const ARROW = 46, HBLUE = "#2680eb";
  let hud = null, hudRaf = 0, drag = null, hudCur = null, hovK = null;   // 3.173.0: hovK = the handle under the pointer (its name shown)
  const sizeMemo = new WeakMap();
  function hudCanvas() {
    const V = V3(), host = $("ppView"); if (!V || !V.canvas || !host) return null;
    if (!hud || !hud.isConnected) { hud = doc.createElement("canvas"); hud.id = "ppSolidHud"; hud.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;z-index:5"; host.appendChild(hud); }
    const r = V.canvas.getBoundingClientRect(), hr = host.getBoundingClientRect(), dpr = root.devicePixelRatio || 1, w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    hud.style.left = (r.left - hr.left - host.clientLeft + host.scrollLeft) + "px"; hud.style.top = (r.top - hr.top - host.clientTop + host.scrollTop) + "px"; hud.style.width = r.width + "px"; hud.style.height = r.height + "px";
    if (hud.width !== w || hud.height !== h) { hud.width = w; hud.height = h; }
    const g = hud.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g;
  }
  /** a sketch stand-in's box (local mm) */
  function skBox(sk) {
    const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, see = (p) => { if (p) { b.x0 = Math.min(b.x0, p[0]); b.y0 = Math.min(b.y0, p[1]); b.x1 = Math.max(b.x1, p[0]); b.y1 = Math.max(b.y1, p[1]); } };
    (sk.shapeProfiles || []).forEach((pr) => [pr.outer].concat(pr.holes || []).forEach((l) => (l || []).forEach((g) => { see(g.a); see(g.b); if (g.k === "C") { see([g.c[0] - g.r, g.c[1] - g.r]); see([g.c[0] + g.r, g.c[1] + g.r]); } })));
    return b.x0 <= b.x1 ? b : null;
  }
  /** the open session's geometry: its frame, sketches, the feature as drafted (and a combine's steps), the preview mesh */
  function sessGeo(s) {
    const st = ST(); if (!st || !st.M) return null;
    if (s.mode === "new") return { fr: s.fr, sk: s.sk, f: s.feat(s.d), steps: null };
    const so = solidOf(st.M, s.sid); if (!so) return null;
    if (s.mode === "add") return { fr: so.fr, sk: so.sk, f: Object.assign({ type: s.type }, s.d), steps: null, mesh: s.mesh, so };
    if (s.mode !== "edit") return null;
    const f = so.body.features.find((x) => x.id === s.fid); if (!f) return null;
    const one = f.type === "combine" && f.tool && f.tool.features && f.tool.features.length === 1 ? f.tool.features[0] : null;
    return { fr: so.fr, sk: one ? f.tool.snap : so.sk, f: Object.assign({}, one || f, pickKeys(s.d)), steps: one ? B3().slideSteps(f.slide).concat(f.steps || []) : null, mesh: s.mesh, so };   // 3.222.0: + 🔗 its slide
  }
  const numOf = (x) => { const v = parseFloat(x); return Number.isFinite(v) ? v : null; };
  /** the session's handles: [{kind: arrow | arc | size, k, v, word, at(v) -> world}] */
  function handles(s) {
    const g = sessGeo(s); if (!g || !g.f) return [];
    const f = g.f, out = [], toW = g.steps ? (q) => toWorld(g.fr, applySteps(g.steps, q)) : (q) => toWorld(g.fr, q);
    if (f.type === "extrude" || f.type === "revolve") {
      const sk = g.sk && g.sk[f.sketch], bx = sk && skBox(sk); if (!bx) return out;
      const c = [(bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2], z = numOf(f.z) || 0;
      if (f.type === "extrude") {
        const d = numOf(f.dist); if (d == null) return out;
        out.push({ kind: "arrow", k: "dist", v: d, word: "Distance", at: (v) => toW([c[0], c[1], z + (f.dir === "sym" ? v / 2 : v)]) });
        const d2 = numOf(f.dist2); if (f.dir === "two" && d2 != null) out.push({ kind: "arrow", k: "dist2", v: d2, word: "Other side", at: (v) => toW([c[0], c[1], z - v]) });
        return out;
      }
      const ax = sk.shapeAxes && sk.shapeAxes[f.axis], ang = numOf(f.angle); if (!ax || ang == null) return out;
      const dl = Math.hypot(ax.d[0], ax.d[1]) || 1, d = [ax.d[0] / dl, ax.d[1] / dl], k = (c[0] - ax.o[0]) * d[0] + (c[1] - ax.o[1]) * d[1];
      const foot = [ax.o[0] + d[0] * k, ax.o[1] + d[1] * k], rv = [c[0] - foot[0], c[1] - foot[1]], r = Math.hypot(rv[0], rv[1]); if (r < 1e-6) return out;
      const rh = [rv[0] / r, rv[1] / r], sz = d[0] * rh[1] - d[1] * rh[0];        // d × r̂ = (0, 0, sz): OpenCascade's right-hand turn
      out.push({ kind: "arc", k: "angle", v: ang, word: "Angle", at: (deg) => { const t = (deg * Math.PI) / 180; return toW([foot[0] + rh[0] * r * Math.cos(t), foot[1] + rh[1] * r * Math.cos(t), z + sz * r * Math.sin(t)]); } });
      return out;
    }
    if (f.type === "plane" && root.PPPlanes) return root.PPPlanes.handles(f, toW) || out;   // 3.299.0: ▱ an offset plane's arrow
    if (f.type === "dimface" && root.PPDrive) return root.PPDrive.handles(f, toW) || out;   // 3.300.0: ↔ the distance's arrow on the 2nd face
    if (f.type === "facesweep" && g.so && root.PPFlex && root.PPFlex.sweepHandles) return root.PPFlex.sweepHandles(f, g.so, setField);   // 3.173.0: ⤳ on the model
    if (f.type === "surfsketch" && ["emboss", "deboss", "boss", "pocket"].includes(f.use) && f.at && Array.isArray(f.at.o)) {   // 3.177.0: ⧈ / ▣ an arrow out of (into) the touch point = Height; 3.178.0: + ⬆ / ⬇
      const hv = numOf(f.height), sg = f.use === "emboss" || f.use === "boss" ? 1 : -1, n = f.at.n, L = Math.hypot(n[0], n[1], n[2]) || 1; if (hv == null) return out;
      out.push({ kind: "arrow", k: "height", v: hv, word: sg > 0 ? "Height" : "Depth", min: 0.01, at: (v) => toW([0, 1, 2].map((i) => f.at.o[i] + (sg * v * n[i]) / L)) });
      return out;
    }
    if ((f.type === "fillet" || f.type === "chamfer") && g.mesh && B3().sizeRefs) {
      const k = f.type === "fillet" ? "radius" : "dist", v = numOf(f[k]); if (v == null) return out;
      let built = null; try { built = JSON.parse(s.key || "null"); } catch (e) { built = null; }
      const bv = built && numOf(built[k]), be = (built && built.edges) || f.edges; if (bv == null) return out;
      const mk = [k, bv, be, f.type].join("|"); let c = sizeMemo.get(g.mesh);
      if (!c || c.key !== mk) { c = { key: mk, refs: B3().sizeRefs(g.mesh, f.type, be, bv) }; sizeMemo.set(g.mesh, c); }
      if (!c.refs.length) return out;
      const K = B3().SIZE_K[f.type], P3 = (R, r) => [0, 1, 2].map((i) => R.C[i] - (R.s[i] + R.t[i]) * r * K), V = V3();
      // the nearest the eye - of those inside the view (3.516.0: zoomed in, the handle sat past its edge, out of reach)
      const cv = V.canvas || {}, W = cv.clientWidth || 0, H = cv.clientHeight || 0, L = c.refs.map((x) => ({ x, q: V.screen(toW(P3(x, bv))) })).sort((a, b2) => a.q[2] - b2.q[2]);
      const R = (L.find((y) => y.q[2] < 1 && y.q[0] > 20 && y.q[1] > 20 && y.q[0] < W - 20 && y.q[1] < H - 20) || L[0]).x;
      out.push({ kind: "size", k, v, word: f.type === "fillet" ? "Radius" : "Distance", chamfer: f.type === "chamfer", at: (r) => toW(P3(R, r)), edge: toW(R.C) });
    }
    return out;
  }
  /** a handle on screen (canvas px): {a (at v), u (growth direction), per (px a mm)} | null (behind the eye / end-on) */
  function onScreen(h, v) {
    const V = V3(); if (!V) return null;
    const a = V.screen(h.at(v)); if (!(a[2] < 1)) return null;
    if (h.kind === "arc") return { a };
    const dd = Math.max(1e-3, Math.abs(v) * 0.02), b = V.screen(h.at(v + dd)), dv = [b[0] - a[0], b[1] - a[1]], per = Math.hypot(dv[0], dv[1]) / dd;
    const p0 = h.at(v), p1 = h.at(v + 1), ref = Math.max(1e-9, Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]));   // a mm in metres
    const sx = V.screen([p0[0] + ref, p0[1], p0[2]]), sy = V.screen([p0[0], p0[1] + ref, p0[2]]), sz = V.screen([p0[0], p0[1], p0[2] + ref]);
    const across = Math.max(Math.hypot(sx[0] - a[0], sx[1] - a[1]), Math.hypot(sy[0] - a[0], sy[1] - a[1]), Math.hypot(sz[0] - a[0], sz[1] - a[1]));
    if (!(per > 0) || per < across * 0.12) return null;                    // looking straight down it
    return { a, u: [dv[0] / (per * dd), dv[1] / (per * dd)], per };
  }
  const segDist = (m, a, b) => { const ab = [b[0] - a[0], b[1] - a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1] || 1e-12, t = Math.max(0, Math.min(1, ((m[0] - a[0]) * ab[0] + (m[1] - a[1]) * ab[1]) / L2)); return { d: Math.hypot(m[0] - a[0] - ab[0] * t, m[1] - a[1] - ab[1] * t), t }; };
  /** what a press at canvas point m grabs */
  function grabAt(m) {
    const s = U.sess; if (!s) return null;
    for (const h of handles(s)) {
      const o = onScreen(h, h.v); if (!o) continue;
      if (h.kind === "arc") { if (Math.hypot(m[0] - o.a[0], m[1] - o.a[1]) < 10) return { h, o }; continue; }
      if (h.kind === "size") { const t = [o.a[0] + o.u[0] * 24, o.a[1] + o.u[1] * 24]; if (Math.hypot(m[0] - o.a[0], m[1] - o.a[1]) < 10 || segDist(m, o.a, t).d < 7) return { h, o }; continue; }
      const sg = h.v < 0 ? -1 : 1, t = [o.a[0] + o.u[0] * sg * ARROW, o.a[1] + o.u[1] * sg * ARROW], r = segDist(m, o.a, t);
      if (r.t > 0.3 && r.d < 9) return { h, o };                           // its outer part: the face under its foot stays clickable
    }
    return null;
  }
  /** a round step of about 4 screen px (mm), Shift a tenth */
  function stepOf(per, fine) { const x = 4 / Math.max(per, 1e-9), p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p, st = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; return fine ? st / 10 : st; }
  const snapTo = (v, st) => r6(Math.round(v / st) * st);
  function dragTo(m, shift) {
    const D = drag, s = U.sess; if (!D || !s) return;
    let v;
    if (D.h.kind === "arc") {
      const V = V3(), from = D.cur == null ? D.h.v : D.cur; let best = from, bd = Infinity;
      const lim = D.h.max || 360;                                       // 3.173.0: a handle's own limit (⤳ Bend: ±179°, 0 = straight allowed)
      for (let a = from - 180; a <= from + 180; a += 1) { if (Math.abs(a) > lim || (a === 0 && !D.h.zero)) continue; const q = V.screen(D.h.at(a)); const dd = Math.hypot(m[0] - q[0], m[1] - q[1]); if (dd < bd) { bd = dd; best = a; } }
      if (shift) { best = Math.round(best / 15) * 15; if (!best && !D.h.zero) best = from > 0 ? 15 : -15; }
      v = Math.max(-lim, Math.min(lim, best));
    } else {
      const along = (m[0] - D.m0[0]) * D.o.u[0] + (m[1] - D.m0[1]) * D.o.u[1], st = stepOf(D.o.per, shift);
      v = snapTo(D.h.v + along / D.o.per, st);
      if (D.h.kind === "size") v = Math.max(st, v); else if (v === 0) v = D.h.v < 0 ? -st : st;
      if (D.h.min != null) v = Math.max(D.h.min, v);                    // 3.173.0: ⤳ End width / height: at least 1 %
    }
    if (v === D.cur) return;
    D.cur = v; if (D.h.set) D.h.set(v); else setField(D.h.k, String(v));   // 3.173.0: a handle may set more than one value (⤳ the corner)
  }
  function drawArrowAt(g, a, u, sg) {
    const t = [a[0] + u[0] * sg * ARROW, a[1] + u[1] * sg * ARROW], ux = u[0] * sg, uy = u[1] * sg, hs = 11;
    g.strokeStyle = HBLUE; g.fillStyle = HBLUE; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(t[0], t[1]); g.stroke();
    g.beginPath(); g.moveTo(t[0] + ux * hs * 0.6, t[1] + uy * hs * 0.6); g.lineTo(t[0] - ux * hs * 0.6 - uy * hs * 0.55, t[1] - uy * hs * 0.6 + ux * hs * 0.55); g.lineTo(t[0] - ux * hs * 0.6 + uy * hs * 0.55, t[1] - uy * hs * 0.6 - ux * hs * 0.55); g.closePath(); g.fill();
    g.beginPath(); g.arc(a[0], a[1], 4, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = HBLUE; g.lineWidth = 1.5; g.stroke();
    return t;
  }
  function label(g, at, txt) { g.font = "600 12px system-ui,sans-serif"; const w = g.measureText(txt).width; g.fillStyle = "rgba(20,20,20,.85)"; g.fillRect(at[0] + 10, at[1] - 18, w + 10, 18); g.fillStyle = "#fff"; g.fillText(txt, at[0] + 15, at[1] - 5); }
  function drawHud() {
    const g = hudCanvas(); if (!g) return;
    g.clearRect(0, 0, hud.width, hud.height);
    const s = U.sess, V = V3(); if (!s || !V) return;
    const list = drag ? [drag.h] : handles(s);
    for (const h of list) {
      const v = drag && drag.h === h && drag.cur != null ? drag.cur : h.v, live = drag && drag.h === h;
      if (h.kind === "arc") {
        const n = Math.max(8, Math.ceil(Math.abs(v) / 4)); let ok2 = true; const pts = [];
        for (let i = 0; i <= n; i++) { const q = V.screen(h.at((v * i) / n)); if (!(q[2] < 1)) { ok2 = false; break; } pts.push(q); }
        if (!ok2) continue;
        g.strokeStyle = "rgba(38,128,235,.8)"; g.lineWidth = 2; g.setLineDash([5, 3]); g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); g.setLineDash([]);
        const e = pts[pts.length - 1]; g.beginPath(); g.arc(e[0], e[1], 6, 0, Math.PI * 2); g.fillStyle = HBLUE; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.stroke();
        if (live || (!drag && hovK === h.k)) label(g, e, (h.word || "Angle") + " " + v + "°");
        continue;
      }
      const o = onScreen(h, v); if (!o) continue;
      if (h.kind === "arrow") {
        if (live) { const o0 = onScreen(h, h.v); if (o0) { g.strokeStyle = "rgba(38,128,235,.55)"; g.setLineDash([4, 3]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(o0.a[0], o0.a[1]); g.lineTo(o.a[0], o.a[1]); g.stroke(); g.setLineDash([]); } }
        const t = drawArrowAt(g, o.a, o.u, v < 0 ? -1 : 1); if (live || (!drag && hovK === h.k)) label(g, t, h.word + " " + (h.fmt ? h.fmt(v) : fmt(v)));
        continue;
      }
      const e = V.screen(h.edge), t = [o.a[0] + o.u[0] * 24, o.a[1] + o.u[1] * 24];       // size: a dashed line from the sharp edge, a short arrow, the handle
      g.save(); if (e[2] < 1) { g.strokeStyle = "rgba(38,128,235,.6)"; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(o.a[0], o.a[1]); g.stroke(); g.setLineDash([]); }
      g.strokeStyle = HBLUE; g.fillStyle = HBLUE; g.lineWidth = 2.5; g.lineCap = "round"; g.beginPath(); g.moveTo(o.a[0], o.a[1]); g.lineTo(t[0], t[1]); g.stroke();
      const ux = o.u[0], uy = o.u[1], hs = 9; g.beginPath(); g.moveTo(t[0] + ux * hs * 0.6, t[1] + uy * hs * 0.6); g.lineTo(t[0] - ux * hs * 0.6 - uy * hs * 0.5, t[1] - uy * hs * 0.6 + ux * hs * 0.5); g.lineTo(t[0] - ux * hs * 0.6 + uy * hs * 0.5, t[1] - uy * hs * 0.6 - ux * hs * 0.5); g.closePath(); g.fill();
      g.beginPath(); if (h.chamfer) { g.moveTo(o.a[0], o.a[1] - 6.5); g.lineTo(o.a[0] + 6.5, o.a[1]); g.lineTo(o.a[0], o.a[1] + 6.5); g.lineTo(o.a[0] - 6.5, o.a[1]); g.closePath(); } else g.arc(o.a[0], o.a[1], 5.5, 0, Math.PI * 2);
      g.fillStyle = HBLUE; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.stroke(); g.restore();
      if (live || (!drag && hovK === h.k)) label(g, t, h.word + " " + fmt(v));
    }
  }
  function hudLoop() { hudRaf = 0; try { drawHud(); } catch (e) { /* a frame missed */ } if (U.sess || drag) hudRaf = root.requestAnimationFrame(hudLoop); }
  function hudOn() {
    const V = V3(); if (!V || !V.canvas) return;
    if (!V.canvas.ppSolidHud) {
      V.canvas.ppSolidHud = true; const cv = V.canvas, mpos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || drag || !U.sess) return;
        const m = mpos(e), hit = grabAt(m); if (!hit) return;
        e.stopImmediatePropagation(); e.preventDefault();
        drag = { h: hit.h, o: hit.o, m0: m, cur: null }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
        cv.style.cursor = "grabbing"; hudOn();
      }, true);
      cv.addEventListener("pointermove", (e) => {
        if (drag) { e.stopImmediatePropagation(); dragTo(mpos(e), e.shiftKey); return; }
        if (!U.sess) { if (hudCur != null) { cv.style.cursor = hudCur; hudCur = null; } return; }
        const hit = grabAt(mpos(e)), on = !!hit; hovK = hit ? hit.h.k : null;
        if (on && hudCur == null) { hudCur = cv.style.cursor || ""; cv.style.cursor = "grab"; } else if (!on && hudCur != null) { cv.style.cursor = hudCur; hudCur = null; }
      }, true);
      const end = (e) => { if (!drag) return; e.stopImmediatePropagation(); drag = null; cv.style.cursor = hudCur != null ? "grab" : ""; try { cv.releasePointerCapture(e.pointerId); } catch (x) { /* fine */ } };
      cv.addEventListener("pointerup", end, true); cv.addEventListener("pointercancel", end, true);
    }
    if (!hudRaf) hudRaf = root.requestAnimationFrame(hudLoop);
  }
  /** 3.143.0: a clicked face of a solid names the sketch plane after it ("a face of Solid 1") */
  function faceLabel(M, fid) { const F = G().face(M, fid), so = F && F.grp ? solidByGroup(M, F.grp) : null; return so ? "a face of " + so.name : null; }

  /** 3.206.0 (ppfacemenu.js - ⧖ Loft to…): a tool's session made elsewhere ({mode "new", type, sk, fr, faces, d, feat}) - the usual panel */
  function startSess(sess) { if (U.sess) cancel(true); start(sess); }

  root.PPSolid = Object.assign({}, pure, { heavy, read, long, TOOLS, HINT, run, startPick, startSess, paint, ok, cancel, edit, now, create, pushFace, featSet, moveCorners, curveEdge, curveEdges, addFeat, combineNow, cover, coverTargets, setField, vcb, buildMesh, state: U, sess: () => U.sess, busy: () => U.busy || !!(U.sess && !U.err && U.sess.key !== JSON.stringify(U.sess.d)),
    MESH,                                                               // 3.175.0: the built meshes (ppfeat: a solid's box)
    handles: () => (U.sess ? handles(U.sess) : []), onScreen, dragging: () => !!drag, faceLabel, stepOf, createMany });   // 3.307.0: + createMany (ppstep.js)
})(typeof window !== "undefined" ? window : globalThis);
