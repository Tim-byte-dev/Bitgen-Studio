/* bitGen Studio — static/body3docc.js (2.471.0): the OPENCASCADE engine of the parametric 3D bodies, window.Body3DOCC.
 *
 * Settings ▸ 3D ▸ "In the browser (OpenCascade)": a real solid modeller (B-rep - exact fillets, chamfers, booleans,
 * shells) running in the page as WebAssembly - replicad + replicad-opencascadejs in static/vendor/replicad/ (MIT /
 * LGPL-2.1, their licences beside them; never from the internet). Loaded the first time a body is built (about 23 MB,
 * a second or two).
 *
 *   load()           -> Promise replicad (the OpenCascade module set up)
 *   build(job)       -> Promise mesh {vertices, normals, triangles, edgeLines (the solid's real edges), smooth, volume}
 *   step(job)        -> Promise Blob (a STEP file of the body)
 *   buildWith(R, job) the work itself (Node: scripts/test-body3d-occ.js runs it on the same files)
 * The job is Body3D.plan()'s: ops extrude / revolve (profiles of segments L / A / C / B, mode new / join / cut /
 * intersect), fillet / chamfer (edges all / top / bottom / vertical / horizontal), split (a plane, keep a side), shell.
 */
(function (root) {
  "use strict";
  const BASE = "/static/vendor/replicad/";
  let ready = null;
  function load() {
    if (ready) return ready;
    ready = new Promise((ok, no) => {
      const go = () => {
        import(BASE + "replicad_single.js").then((m) => m.default({ locateFile: () => BASE + "replicad_single.wasm" }))
          .then((OC) => { root.replicad.setOC(OC); ok(root.replicad); }).catch((e) => { ready = null; no(new Error("OpenCascade did not start: " + (e.message || e))); });
      };
      if (root.replicad) return go();
      const s = root.document.createElement("script"); s.src = BASE + "replicad.umd.js";
      s.onload = go; s.onerror = () => { ready = null; no(new Error("static/vendor/replicad/replicad.umd.js is missing")); };
      root.document.head.appendChild(s);
    });
    return ready;
  }

  /** one loop of segments -> a closed replicad Drawing */
  function drawLoop(R, segs) {
    if (segs.length === 1 && segs[0].k === "C") return R.drawCircle(segs[0].r).translate(segs[0].c[0], segs[0].c[1]);
    const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-7;
    let pen = R.draw(segs[0].a);
    segs.forEach((g, i) => {
      const last = i === segs.length - 1 && near(g.b, segs[0].a);
      if (last) {                                      // close() draws the last straight piece; a curve has to be drawn first
        if (g.k === "L") return;
        if (g.k === "A") pen = pen.threePointsArcTo(g.b, g.m);
        if (g.k === "B") pen = pen.cubicBezierCurveTo(g.b, g.c1, g.c2);
        return;
      }
      if (g.k === "L") pen = pen.lineTo(g.b);
      else if (g.k === "A") pen = pen.threePointsArcTo(g.b, g.m);
      else if (g.k === "B") pen = pen.cubicBezierCurveTo(g.b, g.c1, g.c2);
    });
    return pen.close();
  }
  function drawProfile(R, p) { let d = drawLoop(R, p.outer); for (const h of p.holes || []) d = d.cut(drawLoop(R, h)); return d; }
  const fuseAll = (list) => list.reduce((a, b) => (a ? a.fuse(b) : b), null);
  function zRange(shape) { const b = shape.boundingBox; return [b.bounds[0][2], b.bounds[1][2]]; }
  function edgeFinder(set, shape) {
    const [z0, z1] = zRange(shape);
    return (e) => {
      if (set === "top") return e.inPlane("XY", z1);
      if (set === "bottom") return e.inPlane("XY", z0);
      if (set === "vertical") return e.inDirection("Z");
      if (set === "horizontal") return e.not((f) => f.inDirection("Z"));
      return e;
    };
  }
  /** 3.132.0: an OPEN path (a sweep's spine): its pieces drawn without closing (closed when it ends where it starts) */
  function drawPath(R, segs) {
    const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-7, closed = segs.length > 1 && near(segs[segs.length - 1].b, segs[0].a);
    let pen = R.draw(segs[0].a);
    segs.forEach((g, i) => {
      if (closed && i === segs.length - 1 && g.k === "L") return;
      if (g.k === "L") pen = pen.lineTo(g.b); else if (g.k === "A") pen = pen.threePointsArcTo(g.b, g.m); else if (g.k === "B") pen = pen.cubicBezierCurveTo(g.b, g.c1, g.c2);
    });
    return closed ? pen.close() : pen.done();
  }
  function loftOf(R, op) {
    const sk = op.sections.map((sec) => drawLoop(R, sec.outer).sketchOnPlane("XY", sec.z));
    return sk[0].loftWith(sk.slice(1), { ruled: !!op.ruled });
  }
  function sweepOf(R, op) {
    return drawPath(R, op.path).sketchOnPlane("XY").sweepSketch((plane, origin) => drawProfile(R, op.profile).sketchOnPlane(plane, origin), { frenet: true });
  }
  function solidOf(R, op) {
    if (op.op === "loft") return loftOf(R, op);
    if (op.op === "sweep") return sweepOf(R, op);
    const parts = op.profiles.map((p) => {
      const d = drawProfile(R, p);
      if (op.op === "extrude") {
        let z = op.z, len = op.dist;
        if (op.dir === "sym") { z = op.z - op.dist / 2; }
        if (op.dir === "two") { z = op.z - op.dist2; len = op.dist + op.dist2; }
        if (len < 0) { z += len; len = -len; }
        return d.sketchOnPlane("XY", z).extrude(len);
      }
      const ax = op.axis;
      return d.sketchOnPlane("XY", op.z).revolve([ax.d[0], ax.d[1], 0], { origin: [ax.o[0], ax.o[1], op.z], angle: op.angle });
    });
    return fuseAll(parts);
  }
  /** 3.139.0: the body's face / edge nearest a point (a picked face / edge found again after a rebuild) */
  function nearest(R, list, p) {
    const v = R.makeVertex(p); let best = null, bd = Infinity;
    for (const x of list) { let d = Infinity; try { d = R.measureDistanceBetween(x, v); } catch (e) { d = Infinity; } if (d < bd) { bd = d; best = x; } }
    return { shape: best, d: bd };
  }
  /** a prism: a face -> a solid, an edge -> a face, a vertex -> an edge (OpenCascade BRepPrimAPI_MakePrism) */
  function prism(R, shape, vec) {
    const oc = R.getOC(), V = new R.Vector(vec), b = new oc.BRepPrimAPI_MakePrism(shape.wrapped, V.wrapped, false, true), out = R.cast(b.Shape()); b.delete(); return out;
  }
  /** the face it was picked as: of the faces facing the same way (planar normal within ~6°), the nearest to the point -
      so a top face pushed further by an earlier feature is still found; else the face the point is on */
  function pickedFace(R, body, ref) {
    const n = ref.n || [0, 0, 1], v = R.makeVertex(ref.p); let best = null, bd = Infinity, any = null, ad = Infinity;
    for (const f of body.faces) {
      let d = Infinity; try { d = R.measureDistanceBetween(f, v); } catch (e) { continue; }
      if (d < ad) { ad = d; any = f; }
      let m = null; try { const q = f.normalAt(); m = [q.x, q.y, q.z]; } catch (e) { m = null; }
      if (m && m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.995 && d < bd) { bd = d; best = f; }
    }
    if (best) return best;
    return any && ad < 1e-3 ? any : null;
  }
  /* 3.145.0: the body's own CORNERS moved (vmove) and a face OFFSET (offsetface) */
  const pkey = (p) => p.map((x) => Math.round(x * 1e3) / 1e3).join(",");
  /** a wire's corners in order (straight edges only - a curved one cannot have its corners moved) */
  function loopPts(wire) {
    const E = wire.edges.map((e) => { if (e.geomType !== "LINE") throw new Error("only faces with straight edges can have their corners moved"); return [e.startPoint.toTuple(), e.endPoint.toTuple()]; });
    if (!E.length) return [];
    const out = [E[0][0], E[0][1]], used = new Set([0]);
    while (used.size < E.length) {
      const last = pkey(out[out.length - 1]); let k = -1, nx = null;
      for (let i = 0; i < E.length && k < 0; i++) if (!used.has(i)) { if (pkey(E[i][0]) === last) { k = i; nx = E[i][1]; } else if (pkey(E[i][1]) === last) { k = i; nx = E[i][0]; } }
      if (k < 0) throw new Error("a face's edges do not join up"); used.add(k); out.push(nx);
    }
    if (pkey(out[0]) === pkey(out[out.length - 1])) out.pop();
    return out;
  }
  const newell = (P) => { const n = [0, 0, 0]; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; n[0] += (a[1] - c[1]) * (a[2] + c[2]); n[1] += (a[2] - c[2]) * (a[0] + c[0]); n[2] += (a[0] - c[0]) * (a[1] + c[1]); } const l = Math.hypot(n[0], n[1], n[2]) || 1; return n.map((x) => x / l); };
  /** polygons (outer + holes, 2D) -> triangles [i, j, k] into the joined point list (outer first, then each hole): holes
      bridged to the outline, then ear clipping */
  function triangulate(outer, holes) {
    const pts = outer.concat(...holes), area = (ix) => { let s = 0; for (let i = 0; i < ix.length; i++) { const a = pts[ix[i]], b = pts[ix[(i + 1) % ix.length]]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
    let ring = outer.map((_, i) => i); if (area(ring) < 0) ring.reverse();
    let off = outer.length;
    const hs = holes.map((h) => { const ix = h.map((_, i) => off + i); off += h.length; if (area(ix) > 0) ix.reverse(); return ix; }).sort((a, b) => Math.max(...b.map((i) => pts[i][0])) - Math.max(...a.map((i) => pts[i][0])));
    const cross = (o, a, b) => (pts[a][0] - pts[o][0]) * (pts[b][1] - pts[o][1]) - (pts[a][1] - pts[o][1]) * (pts[b][0] - pts[o][0]);
    const segX = (a, b, c, d) => { const s = (p, q, r) => Math.sign((pts[q][0] - pts[p][0]) * (pts[r][1] - pts[p][1]) - (pts[q][1] - pts[p][1]) * (pts[r][0] - pts[p][0])); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
    for (const h of hs) {                                                     // bridge: the hole's rightmost corner to an outline corner it sees
      let hi = 0; h.forEach((ix, k) => { if (pts[ix][0] > pts[h[hi]][0]) hi = k; });
      const H = h[hi], all = [ring].concat(hs); let best = -1, bd = Infinity;
      ring.forEach((ix, k) => { const dd = Math.hypot(pts[ix][0] - pts[H][0], pts[ix][1] - pts[H][1]); if (dd >= bd) return;
        const blocked = all.some((L) => L.some((a, j) => { const b = L[(j + 1) % L.length]; return a !== ix && b !== ix && a !== H && b !== H && segX(H, ix, a, b); }));
        if (!blocked) { bd = dd; best = k; } });
      if (best < 0) throw new Error("could not cut a face with a hole into triangles");
      const hr = h.slice(hi).concat(h.slice(0, hi));
      ring = ring.slice(0, best + 1).concat(hr, [H, ring[best]], ring.slice(best + 1));
    }
    const tris = []; let guard = 0;
    while (ring.length > 3 && guard++ < 20000) {
      let cut = false;
      for (let i = 0; i < ring.length && !cut; i++) {
        const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
        if (cross(a, b, c) <= 1e-12) continue;
        const inside = ring.some((q) => { if (q === a || q === b || q === c) return false; const P = pts[q]; if ((P[0] === pts[a][0] && P[1] === pts[a][1]) || (P[0] === pts[b][0] && P[1] === pts[b][1]) || (P[0] === pts[c][0] && P[1] === pts[c][1])) return false; return cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0; });
        if (inside) continue;
        tris.push([a, b, c]); ring.splice(i, 1); cut = true;
      }
      if (!cut) break;
    }
    if (ring.length === 3) tris.push(ring.slice());
    return tris;
  }
  /** vmove: every face touching a moved corner rebuilt from its moved corners (flat = one face, bent = triangles), the rest
      kept; sewn into a solid again */
  function moveCorners(R, body, moves) {
    const mv = new Map(), hit = new Set(); for (const m of moves) mv.set(pkey(m.p), m.d);
    const at = (p) => { const k = pkey(p), d = mv.get(k); if (d) hit.add(k); return d ? [p[0] + d[0], p[1] + d[1], p[2] + d[2]] : p; };
    const out = [];
    for (const f of body.faces) {
      let outer, holes;
      try { outer = loopPts(f.clone().outerWire()); holes = f.clone().innerWires().map(loopPts); }
      catch (e) { const ow = f.clone().outerWire(); const touch = ow.edges.some((ed) => mv.has(pkey(ed.startPoint.toTuple())) || mv.has(pkey(ed.endPoint.toTuple()))); if (touch) throw e; out.push(f); continue; }
      if (!outer.concat(...holes).some((p) => mv.has(pkey(p)))) { out.push(f); continue; }
      const O = outer.map(at), Hs = holes.map((h) => h.map(at)), all = O.concat(...Hs), n = newell(O), d0 = n[0] * O[0][0] + n[1] * O[0][1] + n[2] * O[0][2];
      if (!Hs.length && all.every((p) => Math.abs(n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d0) < 1e-6)) { out.push(R.makePolygon(O)); continue; }
      const n0 = newell(outer), u = Math.abs(n0[2]) < 0.9 ? [n0[1], -n0[0], 0] : [0, n0[2], -n0[1]], ul = Math.hypot(...u) || 1, U = u.map((x) => x / ul), W = [n0[1] * U[2] - n0[2] * U[1], n0[2] * U[0] - n0[0] * U[2], n0[0] * U[1] - n0[1] * U[0]];
      const to2 = (p) => [p[0] * U[0] + p[1] * U[1] + p[2] * U[2], p[0] * W[0] + p[1] * W[1] + p[2] * W[2]];   // the face's own plane before the move
      for (const t of triangulate(outer.map(to2), holes.map((h) => h.map(to2)))) out.push(R.makePolygon(t.map((i) => all[i])));
    }
    if (!hit.size) throw new Error("the corners to move are not on the body any more");
    return R.makeSolid(out);
  }
  /** offsetface: the face's outline offset into it (the smaller loop; a minus inset = outward), the face split by it; depth
      pushes (> 0) / sinks (< 0) the inner face */
  function offsetFace(R, body, op, tools) {
    const F = pickedFace(R, body, op.ref); if (!F) throw new Error("the picked face is gone");
    const ow = F.clone().outerWire(), aW = ow.clone().offset2D(-Math.abs(op.inset)), bW = ow.clone().offset2D(Math.abs(op.inset)); ow.delete();
    const area = (w) => { try { return R.measureArea(R.makeFace(w.clone())); } catch (e) { return NaN; } }, aa = area(aW), ba = area(bW);
    const inner = op.inset > 0 ? (aa < ba ? aW : bW) : (aa < ba ? bW : aW);
    let face; try { face = R.makeFace(inner); } catch (e) { throw new Error("the inset is too big for that face"); }
    let n = op.ref.n || [0, 0, 1]; try { const q = F.normalAt(); const m = [q.x, q.y, q.z]; n = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? m.map((x) => -x) : m; } catch (e) { /* as picked */ }
    if (Math.abs(op.depth || 0) > 1e-9) { const s = prism(R, face, n.map((x) => x * op.depth)); if (tools) tools[op.id] = { t: s.clone(), mode: op.depth > 0 ? "join" : "cut" }; return op.depth > 0 ? body.fuse(s) : body.cut(s); }
    const oc = R.getOC(), args = new oc.NCollection_List_TopoDS_Shape(), tl = new oc.NCollection_List_TopoDS_Shape(), sp = new oc.BRepAlgoAPI_Splitter();
    try { args.Append(body.wrapped); tl.Append(face.wrapped); sp.SetArguments(args); sp.SetTools(tl); sp.Build(); if (sp.HasErrors()) throw new Error("could not split the face"); return R.cast(sp.Shape()); }
    finally { args.delete(); tl.delete(); sp.delete(); }
  }
  /** 3.146.0: the edges picked on the canvas, found again (the nearest edge to each picked middle) -> an EdgeFinder filter */
  function pickedEdges(R, body, refs) {
    const bb = body.boundingBox.bounds, tol = Math.max(1e-3, Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) * 2e-3), list = [];
    for (const r of refs || []) { const hit = nearest(R, body.edges, r.p); if (hit.shape && hit.d < tol && !list.some((e) => e.isSame(hit.shape))) list.push(hit.shape); }
    if (!list.length) throw new Error("the picked edges are gone (an earlier feature changed them)");
    return (e) => e.inList(list);
  }
  /** 3.148.0: one copy (a tool moved / turned / mirrored) added to or cut from the body */
  const applyTool = (body, c, mode) => (mode === "cut" ? body.cut(c) : body.fuse(c));
  function buildWith(R, job) {
    let body = null; const warnings = [], extras = [], tools = {};   // 3.148.0: tools[feature id] = {t (its material, the body's space), mode} - what a Pattern / Mirror repeats   // 3.139.0: extras = the new faces / edges (sheets and lines beside the solid)
    for (const op of job.ops || []) {
      try {
        if (op.op === "extrude" || op.op === "revolve" || op.op === "loft" || op.op === "sweep") {
          const s = solidOf(R, op);
          tools[op.id] = { t: s.clone(), mode: !body || op.mode === "new" || op.mode === "join" ? "join" : op.mode };
          if (!body || op.mode === "new") body = body && op.mode === "new" ? body.fuse(s) : s;
          else if (op.mode === "join") body = body.fuse(s);
          else if (op.mode === "cut") body = body.cut(s);
          else if (op.mode === "intersect") body = body.intersect(s);
        } else if (!body) continue;
        else if (op.op === "combine") {                   // 3.131.0: another body moved into this one's space, then the boolean
          let t = buildWith(R, op.job).body; if (!t) throw new Error("the other body did not build");
          for (const st of op.steps || []) t = st[0] === "t" ? t.translate([+st[1][0] || 0, +st[1][1] || 0, +st[1][2] || 0]) : st[0] === "s" ? t.scale(+st[1] || 1, [0, 0, 0])   // 3.136.0: ["s", k] (the Sketcher's solids)
            : t.rotate(+st[2] || 0, [0, 0, 0], st[1] === "x" ? [1, 0, 0] : st[1] === "y" ? [0, 1, 0] : [0, 0, 1]);
          tools[op.id] = { t: t.clone(), mode: op.mode === "cut" ? "cut" : op.mode === "intersect" ? "intersect" : "join" };
          body = op.mode === "cut" ? body.cut(t) : op.mode === "intersect" ? body.intersect(t) : body.fuse(t);
        }
        else if (op.op === "pushface") {                 // 3.139.0: a picked face pushed / pulled along its normal
          const F = pickedFace(R, body, op.ref); if (!F) throw new Error("the picked face is gone");
          let n = op.ref.n || [0, 0, 1]; try { const q = F.normalAt(); const m = [q.x, q.y, q.z]; n = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? m.map((x) => -x) : m; } catch (e) { /* the normal it was picked with */ }
          const s = prism(R, F, n.map((x) => x * op.dist));
          tools[op.id] = { t: s.clone(), mode: op.dist > 0 ? "join" : "cut" };
          body = op.dist > 0 ? body.fuse(s) : body.cut(s);
        } else if (op.op === "edgeface" || op.op === "vertline") {   // 3.139.0: an edge -> a new face, a vertex -> a new edge
          let src;
          if (op.op === "edgeface") { const hit = nearest(R, body.edges, op.ref.p); if (!hit.shape) throw new Error("the picked edge is gone"); src = hit.shape; }
          else src = R.makeVertex(op.ref.p);
          extras.push(prism(R, src, op.v.map((x) => x * op.dist)));
        }
        else if (op.op === "vmove") body = moveCorners(R, body, op.moves);              // 3.145.0
        else if (op.op === "offsetface") body = offsetFace(R, body, op, tools);        // 3.145.0
        else if (op.op === "pattern" || op.op === "mirror") {             // 3.148.0
          const src = op.of ? tools[op.of] : { t: body.clone(), mode: "join" };
          if (!src) throw new Error("that feature has no material of its own to " + (op.op === "pattern" ? "pattern" : "mirror") + " (a fillet / chamfer / shell / move changes the body instead) - pick an extrude, a face pushed, a combine, an offset with a depth …");
          if (src.mode === "intersect") throw new Error("an Intersect cannot be repeated");
          const copies = op.op === "mirror" ? [src.t.clone().mirror(op.n, op.o)] : op.xforms.map((x) => (x.k === "t" ? src.t.clone().translate(x.v) : src.t.clone().rotate(x.deg, x.c, x.ax)));
          for (const c of copies) body = applyTool(body, c, src.mode);
          tools[op.id] = { t: copies.reduce((a, c) => a.fuse(c.clone()), src.t.clone()), mode: src.mode };   // a pattern of a pattern / a mirrored pattern
        }
        else if (op.op === "fillet") body = body.fillet(op.radius, op.edges === "picked" ? pickedEdges(R, body, op.refs) : edgeFinder(op.edges, body));
        else if (op.op === "chamfer") body = body.chamfer(op.dist, op.edges === "picked" ? pickedEdges(R, body, op.refs) : edgeFinder(op.edges, body));
        else if (op.op === "split") {
          const B = 1e5, o = op.offset, pos = op.keep !== "neg";
          const box = op.plane === "XY" ? R.makeBox(pos ? [-B, -B, o] : [-B, -B, -B], pos ? [B, B, B] : [B, B, o])
            : op.plane === "XZ" ? R.makeBox(pos ? [-B, o, -B] : [-B, -B, -B], pos ? [B, B, B] : [B, o, B])
            : R.makeBox(pos ? [o, -B, -B] : [-B, -B, -B], pos ? [B, B, B] : [o, B, B]);
          body = body.intersect(box);
        } else if (op.op === "shell") {
          const [z0, z1] = zRange(body);
          body = body.shell(op.thick, (f) => f.inPlane("XY", op.face === "bottom" ? z0 : z1));
        }
      } catch (e) { warnings.push({ id: op.id, msg: String((e && e.message) || e || "OpenCascade could not do it") }); }
    }
    let solidVol = null;                                  // the volume is the solid's (a sheet in a compound confuses it) - taken before
    if (body && extras.length) { try { solidVol = R.measureVolume(body); } catch (e) { solidVol = null; } }
    if (body && extras.length) { try { body = R.makeCompound([body].concat(extras)); } catch (e) { warnings.push({ id: "extras", msg: "the new faces / edges: " + (e.message || e) }); } }
    return { body, warnings, solidVol };
  }
  function meshOf(body, tol, atol, solidVol) {   // 3.136.0: atol = replicad's angular tolerance in RADIANS (the Sketcher's solids: 0.1 - ~63 sides a circle); 12 = none
    const at = atol > 0 ? atol : 12, m = body.mesh({ tolerance: tol || 0.05, angularTolerance: at }), e = body.meshEdges({ tolerance: tol || 0.05, angularTolerance: at });
    let vol = 0; try { vol = root.replicad && root.replicad.measureVolume ? (solidVol != null ? solidVol : root.replicad.measureVolume(body)) : 0; } catch (x) { vol = 0; }
    // 3.139.0: + faceGroups / edgeGroups (which triangles / lines make which face / edge - picking them on the canvas)
    return { vertices: Float32Array.from(m.vertices), normals: Float32Array.from(m.normals), triangles: Uint32Array.from(m.triangles), edgeLines: Float32Array.from(e.lines), smooth: true, volume: vol,
      faceGroups: (m.faceGroups || []).map((g) => [g.start, g.count, g.faceId]), edgeGroups: (e.edgeGroups || []).map((g) => [g.start, g.count, g.edgeId]) };
  }
  function build(job) {
    return load().then((R) => {
      const { body, warnings, solidVol } = buildWith(R, job);
      if (!body) throw new Error(warnings.length ? warnings.map((w) => w.msg).join("; ") : "nothing to build");
      return Object.assign(meshOf(body, job.tol, job.atol, solidVol), { warnings });
    });
  }
  function step(job) { return load().then((R) => { const { body } = buildWith(R, job); if (!body) throw new Error("nothing to export"); return body.blobSTEP(); }); }
  const Body3DOCC = { load, build, step, buildWith, meshOf, drawLoop, drawPath, edgeFinder, nearest, prism, pickedFace, loopPts, triangulate, moveCorners, offsetFace, pickedEdges };
  if (typeof module !== "undefined" && module.exports) module.exports = Body3DOCC;
  else root.Body3DOCC = Body3DOCC;
})(typeof window !== "undefined" ? window : globalThis);
