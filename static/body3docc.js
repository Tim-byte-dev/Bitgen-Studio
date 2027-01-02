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
 *   3.307.0 ⤒ STEP files as solids (op "stepbase" - FUSION-GAP 6): putStep(name, text) / stepInfo(name) -> Promise {parts, size,
 *   faces} / need(job) (the files a job reads, fetched from /api/step/file/<name> once); readStep(R, text) -> the file's shape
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
  const fuseOnes = (list) => list.reduce((a, b) => (a ? a.fuse(b) : b), null);
  /** 3.599.0: many shapes joined to (or cut from) one in ONE go - a line of 73 letters was joined letter by letter, each time with
      all the letters before it; one by one still when that fails */
  function boolMany(R, body, tools, mode) {
    const oc = R.getOC(), B = new oc[mode === "cut" ? "BRepAlgoAPI_Cut" : "BRepAlgoAPI_Fuse"](), A = new oc.NCollection_List_TopoDS_Shape(), T = new oc.NCollection_List_TopoDS_Shape();
    try { A.Append(body.wrapped); tools.forEach((t) => T.Append(t.wrapped)); B.SetArguments(A); B.SetTools(T); B.SetNonDestructive(true); B.Build(); B.SimplifyResult(true, true, 0.001); return R.cast(B.Shape()); } finally { B.delete(); A.delete(); T.delete(); }
  }
  function fuseAll(list, R) {
    if (!R || list.length < 3) return fuseOnes(list);
    try { const v = list.map((s) => volA(R, s)), q = boolMany(R, list[0], list.slice(1), "join"), w = volA(R, q); if (w >= Math.max(...v) * (1 - 1e-6) && w <= v.reduce((a, b) => a + b, 0) * (1 + 1e-6)) return q; } catch (e) { /* one by one */ }
    return fuseOnes(list);
  }
  function zRange(shape) { const b = shape.boundingBox; return [b.bounds[0][2], b.bounds[1][2]]; }
  /** 3.572.0: up = which way is up in the solid's own space ("x", "-y" …) when it is not z: a side outline pulled across, a wheel turned over */
  const upOf = (up, shape) => { const m = /^(-?)([xy]|z)$/.exec(up || ""); if (!m || (m[2] === "z" && !m[1])) return null; const k = "xyz".indexOf(m[2]), B = shape.boundingBox.bounds, at = (v) => [0, 1, 2].map((i) => (i === k ? v : 0)), hi = m[1] ? B[0][k] : B[1][k], lo = m[1] ? B[1][k] : B[0][k]; return { pl: ["YZ", "XZ", "XY"][k], dir: "XYZ"[k], hi: at(hi), lo: at(lo) }; };
  function edgeFinder(set, shape, up) {
    const U = upOf(up, shape); if (U) return (e) => (set === "top" ? e.inPlane(U.pl, U.hi) : set === "bottom" ? e.inPlane(U.pl, U.lo) : set === "vertical" ? e.inDirection(U.dir) : set === "horizontal" ? e.not((f) => f.inDirection(U.dir)) : e);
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
  /** 3.166.0: a 3D path's sweep - OpenCascade's pipe shell along the exact path (straight pieces + Bézier curves), the profile
      added at the key stations (the start, the end, and every quarter turn of a twist) scaled / turned there, so the solid
      grows and twists evenly between them; a hole swept the same way and cut out */
  function sweep3Of(R, op) {
    const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null), oc = R.getOC();
    const N = op.path3.nodes, spans = [];
    for (let i = 0; i + 1 < N.length; i++) spans.push([N[i], N[i + 1]]);
    if (op.path3.closed && N.length > 2) spans.push([N[N.length - 1], N[0]]);
    // a span whose handles lie on its own line is straight - a line (a straight Bézier has no curvature and the pipe's frame fails)
    const off = (q, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [q[0] - a[0], q[1] - a[1], q[2] - a[2]], L = Math.hypot(...d) || 1, c = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]]; return Math.hypot(...c) / L; };
    const edges = spans.map(([a, b]) => {
      if (!(a.o || b.i)) return R.makeLine(a.p, b.p);
      const c1 = a.o || a.p, c2 = b.i || b.p, L = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]);
      return off(c1, a.p, b.p) < L * 1e-7 && off(c2, a.p, b.p) < L * 1e-7 ? R.makeLine(a.p, b.p) : R.makeBezierCurve([a.p, c1, c2, b.p]);
    });
    let keys = op.keys && op.keys.length ? op.keys.map((i) => op.stations[i]) : [op.stations[0]];
    // 3.171.0: a CLOSED path (a ring) - its last station sits where the first does: the pipe takes the start's profile only (two
    // sections at one place and it failed - closed sweeps never built before)
    if (op.path3.closed && keys.length > 1) { const a = keys[0].o, z = keys[keys.length - 1].o; if (Math.hypot(a[0] - z[0], a[1] - z[1], a[2] - z[2]) < 1e-6) keys = keys.slice(0, -1); }
    // 3.172.0: segsOf(station) - a ◎ shape-changing sweep gives each station its own section (q.poly / q.hpoly: points on the
    // same rays - straight pieces), else the one profile everywhere
    const polySegs = (P) => P.map((a, i) => ({ k: "L", a, b: P[(i + 1) % P.length] }));
    const pipe = (segsOf) => {
      const spine = R.assembleWire(edges.map((e) => e.clone ? e.clone() : e)), pb = new oc.BRepOffsetAPI_MakePipeShell(spine.wrapped);
      keys.forEach((st) => { const w = drawLoop(R, B3.placeSegs(segsOf(st), st.s[0], st.s[1], st.a)).sketchOnPlane(new R.Plane(st.o, st.x, st.n)).wire; pb.Add(w.wrapped, false, true); });
      pb.Build(); if (!pb.IsDone()) { pb.delete(); throw new Error("the profile could not follow the path - a tighter bend than the profile is wide?"); }
      pb.MakeSolid(); const out = R.cast(pb.Shape()); pb.delete(); return out;
    };
    // 3.172.0: a HOLLOW shape-changing sweep - cutting one faceted pipe out of the other took minutes (≈ 100 × 100 freeform faces to
    // intersect); instead the outer and inner skins (open pipe shells) + two ring caps (the inner loop reversed = a hole) are sewn
    // into one shell -> a solid (≈ 2 s, the same volume)
    if (op.morph && (op.profile.holes || []).length === 1) {
      const skin = (segsOf) => {
        const spine = R.assembleWire(edges.map((e) => e.clone ? e.clone() : e)), pb = new oc.BRepOffsetAPI_MakePipeShell(spine.wrapped);
        keys.forEach((st) => { const w = drawLoop(R, B3.placeSegs(segsOf(st), st.s[0], st.s[1], st.a)).sketchOnPlane(new R.Plane(st.o, st.x, st.n)).wire; pb.Add(w.wrapped, false, true); });
        pb.Build(); if (!pb.IsDone()) { pb.delete(); throw new Error("the profile could not follow the path - a tighter bend than the profile is wide?"); }
        const out = { sh: R.cast(pb.Shape()), first: R.cast(pb.FirstShape()), last: R.cast(pb.LastShape()) }; pb.delete(); return out;
      };
      const A = skin((st) => polySegs(st.poly)), Bk = skin((st) => polySegs(st.hpoly[0])), rv = (w) => R.cast(w.wrapped.Reversed());
      const sw = new oc.BRepBuilderAPI_Sewing(1e-4, true, true, true, false);
      [A.sh, Bk.sh, R.makeFace(A.first, [rv(Bk.first)]), R.makeFace(A.last, [rv(Bk.last)])].forEach((x) => sw.Add(x.wrapped));
      sw.Perform(new oc.Message_ProgressRange());
      const fx = new oc.ShapeFix_Solid(), solid = R.cast(fx.SolidFromShell(oc.TopoDS.Shell(sw.SewedShape()))); sw.delete(); fx.delete();
      return solid;
    }
    let body = pipe((st) => (op.morph && st.poly ? polySegs(st.poly) : op.profile.outer));
    (op.profile.holes || []).forEach((h, i) => { body = body.cut(pipe((st) => (op.morph && st.hpoly && st.hpoly[i] ? polySegs(st.hpoly[i]) : h))); });
    return body;
  }
  /* ---------------- 3.307.0: ⤒ STEP FILES AS SOLIDS (FUSION-GAP 6 - a base feature with no history; the steps after it push /
     fillet / cut its faces as any solid's). The file's text is fetched once (need) and read once (stepFile - kept for the 8 last
     files), every build takes a copy. The file's solids are its PARTS; all of them are moved together so the whole file sits with
     its foot's middle on (0, 0, 0) - a part keeps its place beside the others. A file of surfaces only is sewn into a solid when
     they close; open surfaces are refused in words. OpenCascade reads STEP in millimetres (its own units converted). */
  const STEPTXT = new Map(), STEPS = new Map(), STEPKEEP = 8;
  function putStep(name, text) { STEPTXT.set(String(name), text); STEPS.delete(String(name)); STEPV++; }
  function readStep(R, text) {
    const oc = R.getOC(), fn = "/bg_step_" + Date.now().toString(36) + Math.random().toString(36).slice(2) + ".step";
    oc.FS.writeFile(fn, typeof text === "string" ? new TextEncoder().encode(text) : text);
    const rd = new oc.STEPControl_Reader();
    try {
      if (rd.ReadFile(fn) !== oc.IFSelect_ReturnStatus.IFSelect_RetDone) throw new Error("that is not a STEP file OpenCascade can read (ISO-10303-21, AP203 / AP214 / AP242)");
      rd.TransferRoots(new oc.Message_ProgressRange());
      if (!(rd.NbShapes() > 0)) throw new Error("the STEP file has no shapes in it");
      return R.cast(rd.OneShape());
    } finally { rd.delete(); try { oc.FS.unlink(fn); } catch (e) { /* gone */ } }
  }
  /** free (unshared) edges of a shape's faces - 0 = closed */
  function freeEdges(R, shape) {
    const oc = R.getOC(), sw = new oc.BRepBuilderAPI_Sewing(1e-6, true, true, true, false);
    try { sw.Add(shape.wrapped); sw.Perform(new oc.Message_ProgressRange()); return sw.NbFreeEdges(); } finally { sw.delete(); }
  }
  function stepFile(R, name) {
    if (STEPS.has(name)) { const x = STEPS.get(name); STEPS.delete(name); STEPS.set(name, x); return x; }   // the last used at the end
    const text = STEPTXT.get(name); if (text == null) throw new Error("the STEP file " + name + " is not loaded - is it still in the project's 3D models?");
    const shape = readStep(R, text);
    let parts = shape instanceof R.Solid ? [shape] : (shape.solids || []).slice();
    if (!parts.length) {
      const faces = shape.faces || []; if (!faces.length) throw new Error("the STEP file " + name + " has no faces - nothing to build");
      let sol = null; try { sol = R.makeSolid(faces.map((f) => R.cast(f.wrapped))); } catch (e) { sol = null; }
      const open = sol ? freeEdges(R, sol) : 1;
      if (!sol || open > 0 || !(R.measureVolume(sol) > 0)) throw new Error("the STEP file " + name + " holds open surfaces (" + faces.length + " faces" + (sol ? ", " + open + " edges not joined" : "") + "), not a closed solid - save it as a solid in the program it came from");
      parts = [sol];
    }
    const b = shape.boundingBox.bounds, shift = [-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2, -b[0][2]];
    const x = { parts: parts.map((p) => p.clone().translate(shift)), size: [b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]], faces: (shape.faces || []).length };
    STEPTXT.delete(name); STEPS.set(name, x);
    while (STEPS.size > STEPKEEP) { const k = STEPS.keys().next().value; STEPS.delete(k); }   // read again (fetched again) when it comes back
    return x;
  }
  function stepPart(R, op) {
    const S = stepFile(R, op.file);
    if (op.part >= 0 && !S.parts[op.part]) throw new Error("the STEP file " + op.file + " has no part " + (op.part + 1) + " (it has " + S.parts.length + ")");
    return op.part >= 0 ? S.parts[op.part].clone() : fuseAll(S.parts.map((p) => p.clone()), R);
  }
  /** the STEP files a job reads (a ⊕ combine's job too) that are not loaded -> fetched (the page) */
  function stepNames(job, out) { (job && job.ops || []).forEach((o) => { if (o.op === "stepbase" && o.file) out.add(o.file); if (o.op === "combine" && o.job) stepNames(o.job, out); }); return out; }
  function need(job) {
    const miss = [...stepNames(job, new Set())].filter((n) => !STEPS.has(n) && !STEPTXT.has(n));
    if (!miss.length || typeof root.fetch !== "function") return Promise.resolve();
    return Promise.all(miss.map((n) => root.fetch("/api/step/file/" + encodeURIComponent(n)).then((r) => {
      if (!r.ok) throw new Error("the STEP file " + n + " is not in the project's 3D models (" + r.status + ")");
      return r.text();
    }).then((t) => { if (!STEPTXT.has(n) && !STEPS.has(n)) STEPTXT.set(n, t); }))).then(() => undefined);
  }
  /** -> Promise {parts, size [x, y, z] mm, faces} - the file read (the import dialog's question: one solid or one each) */
  function stepInfo(name) { return load().then((R) => need({ ops: [{ op: "stepbase", file: name }] }).then(() => { const S = stepFile(R, name); return { parts: S.parts.length, size: S.size.slice(), faces: S.faces }; })); }
  /** 3.372.0: the middle of profiles' points (their box's centre) [x, y] */
  function profilesMiddle(profiles) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const see = (q) => { if (q && isFinite(q[0]) && isFinite(q[1])) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } };
    const walk = (v) => { if (Array.isArray(v)) { if (v.length >= 2 && typeof v[0] === "number" && typeof v[1] === "number") see(v); else v.forEach(walk); } else if (v && typeof v === "object") Object.keys(v).forEach((k) => walk(v[k])); };
    walk(profiles);
    return isFinite(x0) ? [(x0 + x1) / 2, (y0 + y1) / 2] : [0, 0];
  }
  function solidOf(R, op) {
    if (op.op === "stepbase") return stepPart(R, op);
    if (op.op === "loft") return loftOf(R, op);
    if (op.op === "sweep3") return sweep3Of(R, op);
    if (op.op === "sweep") return sweepOf(R, op);
    // 3.372.0: a twisted / scaled extrusion turns and grows round the middle of ALL its profiles (the face's middle)
    const tw = op.op === "extrude" ? +op.twist || 0 : 0, sc = op.op === "extrude" && op.scale != null ? +op.scale : 1, shaped = Math.abs(tw) > 1e-9 || Math.abs(sc - 1) > 1e-9;
    const mid = shaped ? profilesMiddle(op.profiles) : null;
    const parts = op.profiles.map((p) => {
      const d = drawProfile(R, p);
      if (op.op === "extrude") {
        let z = op.z, len = op.dist;
        if (op.dir === "sym") { z = op.z - op.dist / 2; }
        if (op.dir === "two") { z = op.z - op.dist2; len = op.dist + op.dist2; }
        if (len < 0) { z += len; len = -len; }
        if (shaped) {   // the TOP cap (z + len) twisted / scaled - replicad's twistAngle / extrusionProfile, round the profiles' middle
          const o = { origin: [mid[0], mid[1], z] };
          if (Math.abs(tw) > 1e-9) o.twistAngle = tw;
          if (Math.abs(sc - 1) > 1e-9) o.extrusionProfile = { profile: "linear", endFactor: sc };
          return d.sketchOnPlane("XY", z).extrude(len, o);
        }
        return d.sketchOnPlane("XY", z).extrude(len);
      }
      const ax = op.axis;
      return d.sketchOnPlane("XY", op.z).revolve([ax.d[0], ax.d[1], 0], { origin: [ax.o[0], ax.o[1], op.z], angle: op.angle });
    });
    return fuseAll(parts, R);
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
  /* 3.325.0: ⌐ a SHEET METAL FLANGE (FUSION-GAP 12, ppsheet.js): on each picked thin side face of the sheet (a flat rectangle as thick as
     the sheet), the cross-section - the bend (inner radius r, outer r + t, turned angle° toward "up") then a straight wall of length -
     drawn on the plane at the side's corner (x = out of the side, y = up) and run along the side's length; fused on.
     "Up" = the side's thickness direction that points most along the solid's +Z (+Y, +X when it lies flat). -> the body */
  function flangeGeom(corners, n, t) {
    const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (v) => Math.hypot(v[0], v[1], v[2]);
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = len(v); return v.map((x) => x / l); };
    let best = null; corners.forEach((c, i) => { const e = sub(corners[(i + 1) % corners.length], c); if (!best || len(e) > len(best)) best = e; });
    const u = unit(best), tv0 = unit(cr(n, u)), dots = [[0, 0, 1], [0, 1, 0], [1, 0, 0]].map((z) => d3(tv0, z)), k = dots.findIndex((x) => Math.abs(x) > 1e-6), up = k >= 0 && dots[k] < 0 ? tv0.map((x) => -x) : tv0;
    const us = corners.map((c) => d3(c, u)), ts = corners.map((c) => d3(c, up)), u0 = Math.min(...us), u1 = Math.max(...us), t0 = Math.min(...ts), t1 = Math.max(...ts);
    const p0 = corners[0], at = (uu, tt) => { const b = sub(p0, [u[0] * d3(p0, u) + up[0] * d3(p0, up), u[1] * d3(p0, u) + up[1] * d3(p0, up), u[2] * d3(p0, u) + up[2] * d3(p0, up)]); return [0, 1, 2].map((i) => b[i] + u[i] * uu + up[i] * tt); };
    return { u, up, n, u0, u1, t0, t1, thick: t1 - t0, width: u1 - u0, at, cr, ok: Math.abs((t1 - t0) - t) <= Math.max(0.02, t * 0.02) };
  }
  /** the flange's cross-section (x out of the side, y up; the side's corner at 0, 0): -> [[x, y] …] the key points (for tests) + a Drawing */
  function flangeSection(t, r, angleDeg, L) {
    const a = angleDeg * Math.PI / 180, ro = r + t, cy = t + r, P = (rr, f) => [rr * Math.sin(f), cy - rr * Math.cos(f)], d = [Math.cos(a), Math.sin(a)];
    const A1 = P(ro, a), B1 = P(r, a), A2 = [A1[0] + d[0] * L, A1[1] + d[1] * L], B2 = [B1[0] + d[0] * L, B1[1] + d[1] * L];
    return { A0: [0, 0], Am: P(ro, a / 2), A1, A2, B2, B1, Bm: P(r, a / 2), B0: [0, t] };
  }
  /* 3.367.0: a PARTIAL flange (Fusion's Extent ▸ Partial): along the side (u0 .. u1, its length) it covers u0 + off1 .. u1 - off2;
     -> {ua, ub, w} (w = its width) - a full flange is the whole side. Pure. */
  function flangeSpan(u0, u1, op) {
    const a = op.partial ? Math.max(0, +op.off1 || 0) : 0, b = op.partial ? Math.max(0, +op.off2 || 0) : 0;
    return { ua: u0 + a, ub: u1 - b, w: (u1 - u0) - a - b, a, b };
  }
  /** 3.367.0: where a partial flange's BEND RELIEFS go (pure): at each end that stops short of the side's end, a notch into the sheet
      beside the bend - [{u0, u1}] along the side (rw wide, just outside the flange), none for relief "none" (a tear relief) */
  function reliefSpans(u0, u1, sp, op) {
    if (!op.partial || op.relief === "none") return [];
    const rw = Math.max(0.01, +op.rw || 0), out = [], e = 1e-6;
    if (sp.a > e) out.push({ u0: Math.max(u0, sp.ua - rw), u1: sp.ua });
    if (sp.b > e) out.push({ u0: sp.ub, u1: Math.min(u1, sp.ub + rw) });
    return out.filter((x) => x.u1 - x.u0 > e);
  }
  /** 3.367.0: cut the bend reliefs into the sheet: each notch from the side face (plane of g, normal n out of the sheet) rd deep into the
      sheet, through its thickness; "round" ends the notch in a half circle. -> the solid */
  function reliefCut(R, solid, g, n, op, spans) {
    if (!spans.length) return solid;
    const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null), e = Math.max(0.01, op.thick * 0.02), H = (g.t1 - g.t0) + 2 * e, rd = Math.max(0.01, +op.rd || 0);
    let out = solid;
    for (const sp of spans) {
      const w = sp.u1 - sp.u0, F = B3.layFrame({ o: g.at(sp.u0, g.t0 - e), n: g.up, x: g.u });
      const sy = F.Y[0] * n[0] + F.Y[1] * n[1] + F.Y[2] * n[2] > 0 ? -1 : 1;          // local +y = into the sheet (against n)
      const seg = (pts) => pts.map((a, i) => ({ k: "L", a: [a[0], a[1] * sy], b: [pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1] * sy] }));
      const round = op.relief === "round", deep = round ? Math.max(0.01, rd - w / 2) : rd;
      let T = prism(R, R.makeFace(planeWire(R, seg([[0, -e], [w, -e], [w, deep], [0, deep]]), F, 0)), F.n.map((x) => x * H));
      if (round) T = T.fuse(prism(R, R.makeFace(planeWire(R, [{ k: "C", r: w / 2, c: [w / 2, deep * sy] }], F, 0)), F.n.map((x) => x * H)));
      out = out.cut(T);
    }
    return out;
  }
  function flangeOn(R, body, op) {
    let out = body;
    (op.refs || []).forEach((ref, i) => {
      const F = pickedFace(R, out, ref); if (!F) throw new Error("flange " + (i + 1) + ": the picked side is gone");
      if (F.geomType !== "PLANE") throw new Error("a flange goes on a flat side of the sheet - this face is curved");
      let n = ref.n || [1, 0, 0]; try { const q = F.normalAt(); const m = [q.x, q.y, q.z]; n = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? m.map((x) => -x) : m; } catch (e) { /* as picked */ }
      let corners; try { corners = loopPts(F.clone().outerWire()); } catch (e) { throw new Error("a flange goes on a straight side of the sheet"); }
      const g = flangeGeom(corners, n, op.thick);
      if (!g.ok) throw new Error("that side is " + (Math.round(g.thick * 100) / 100) + " mm across - the sheet is " + op.thick + " mm thick: pick the sheet's thin side (its edge face)");
      const up = op.up ? g.up : g.up.map((x) => -x), O0 = op.up ? g.at(g.u0, g.t0) : g.at(g.u0, g.t1), N = g.cr(n, up), back = N[0] * g.u[0] + N[1] * g.u[1] + N[2] * g.u[2] < 0;
      const sp = flangeSpan(g.u0, g.u1, op);                               // 3.367.0: a partial flange's span along the side
      if (!(sp.w > 0.01)) throw new Error("flange " + (i + 1) + ": the offsets (" + sp.a + " + " + sp.b + " mm) leave no flange - that side is " + (Math.round(g.width * 100) / 100) + " mm long");
      const O = O0.map((x, j) => x + g.u[j] * (back ? g.width - sp.b : sp.a)), S = flangeSection(op.thick, op.radius, op.angle, op.length);
      const draw = R.draw(S.A0).threePointsArcTo(S.A1, S.Am).lineTo(S.A2).lineTo(S.B2).lineTo(S.B1).threePointsArcTo(S.B0, S.Bm).close();
      let fl = draw.sketchOnPlane(new R.Plane(O, n, N)).extrude(sp.w);
      if (op.taper > 0) {                                                 // 3.356.0: 🧴 a glue tab - the wall's two ends cut in at taper°
        const W2 = (q) => [0, 1, 2].map((j) => O[j] + n[j] * q[0] + up[j] * q[1]), dd = [Math.cos(op.angle * Math.PI / 180), Math.sin(op.angle * Math.PI / 180)];
        const w = [0, 1, 2].map((j) => n[j] * dd[0] + up[j] * dd[1]), M1 = W2([(S.A1[0] + S.B1[0]) / 2, (S.A1[1] + S.B1[1]) / 2]);
        fl = taperCut(R, fl, M1, w, N, op.length, sp.w, op.taper, op.thick);
      }
      out = reliefCut(R, out.fuse(fl), g, n, op, reliefSpans(g.u0, g.u1, sp, op));   // 3.367.0: bend reliefs beside a partial flange
    });
    return out;
  }
  /* 3.326.0: ⌐ FOLD THE SHEET ALONG A DRAWN LINE (a ✏ surface sketch's ╱ line, use "fold" - Tim: "fold along a seam interactively or to a
     specified angle" ... "this can be used for cardboard too to make boxes"). The flat strip the bend uses up (BA = angle × (r + K t)) is
     centred on the line; the sheet is cut at the strip's two edges: the side it was not told to move stays, the strip becomes the bend
     (a ring section r … r + t on each piece of the cut face, like a flange's), the other side is moved back by BA and turned round the
     bend's axis by angle° - up = out of the face it was drawn on. -> the body */
  function foldFrame(op) {
    const at = op.at, d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-12 ? v.map((x) => x / l) : null; }, n = unit(at.n), X = unit(at.x), Y = cr(n, X);
    const pl = (op.paths || [])[0]; if (!pl || pl.length < 2) throw new Error("draw a ╱ line on the sheet - the fold goes along it");
    const P = (q) => [0, 1, 2].map((i) => at.o[i] + X[i] * q[0] + Y[i] * q[1]), P0 = P(pl[0]), P1 = P(pl[pl.length - 1]);
    let d = unit([0, 1, 2].map((i) => P1[i] - P0[i])); if (!d) throw new Error("the fold's line has no length");
    let m = cr(n, d); if (op.fold.flip) m = m.map((x) => -x);           // the side that moves: +m
    const a = op.fold.angle * Math.PI / 180, ba = a * (op.fold.radius + op.fold.k * op.fold.thick);
    const dA = d3(P0, d), dB = d3(P1, d);                                 // the drawn line's own run along itself (the crease is that long)
    return { n, d, m, P0, P1, ba, a, top: d3(at.o, n), dl: [Math.min(dA, dB), Math.max(dA, dB)], d3, cr };
  }
  /** 3.355.0: ✂ a SLIT along a seam's line: its thin strip (op.profiles - body3d.js slitProfiles) as a prism right through the sheet along
      the sketch plane's normal - like ⌧ Cut through, but not laid on the surface first (a slit drawn across the sheet runs past its edges) */
  function slitOn(R, body, op) {
    const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null), F = B3.layFrame(op.at);
    let bb = 1000; try { const b = body.boundingBox; bb = Math.max(b.width, b.height, b.depth, 1) * 2 + 10; } catch (e) { /* a big prism */ }
    const T = (op.profiles || []).map((pr) => prism(R, R.makeFace(planeWire(R, pr.outer, F, -bb)), F.n.map((x) => x * 2 * bb))).reduce((a, b) => (a ? a.fuse(b) : b), null);
    if (!T) throw new Error("the slit has no line");
    return body.cut(T);
  }
  function foldOn(R, body, op) {
    const F0 = foldFrame(op), { n, d, m, P0, ba, d3, top, dl } = F0, t = op.fold.thick, r = op.fold.radius, up = op.fold.up !== false;
    const s0 = d3(P0, m) - ba / 2, s1 = d3(P0, m) + ba / 2, e = Math.max(1e-3, t * 0.02);
    const vol = (x) => { try { return x ? R.measureVolume(x) : 0; } catch (er) { return 0; } };
    // the sheet's own LAYER where the line is drawn (its face down by t): only that part of the strip bends - a flap already standing
    // up where the strip passes (a box's side) keeps its end; everything past the strip moves (all the layers - as paper folds)
    const layer = halfSpace(R, n, -(top - t - e)).intersect(halfSpace(R, n.map((x) => -x), top + e));
    // … and only as long as the line drawn: a box net's crease between the base and a flap leaves the next flap's edge alone
    const strip = body.clone().intersect(halfSpace(R, m, -s0)).intersect(halfSpace(R, m.map((x) => -x), s1)).intersect(layer).intersect(halfSpace(R, d, -(dl[0] - e))).intersect(halfSpace(R, d.map((x) => -x), dl[1] + e));
    const moving = body.clone().intersect(halfSpace(R, m, -s1)), fixed = body.clone().intersect(halfSpace(R, m.map((x) => -x), s1)).cut(strip.clone());
    if (!(vol(moving) > 1e-9) || !(vol(fixed) > 1e-9) || !(vol(strip) > 1e-9)) throw new Error("the fold's line does not cross the sheet (both sides need some sheet)");
    // the strip's piece(s) - each a straight run of the sheet across the line: their extent along the line (d) and through the sheet (n)
    const pieces = [];
    for (const f of strip.faces) {
      if (f.geomType !== "PLANE") continue;
      let q = null; try { const v = f.normalAt(); q = [v.x, v.y, v.z]; } catch (er) { continue; }
      if (Math.abs(d3(q, m)) < 0.999) continue;
      let pts = []; try { f.clone().outerWire().edges.forEach((ed) => { pts.push(ed.startPoint.toTuple(), ed.endPoint.toTuple()); }); } catch (er) { continue; }   // (its edges' ends - an arc where a standing flap's bend meets the strip at a box's corner is fine)
      if (!pts.length || pts.some((p) => Math.abs(d3(p, m) - s0) > 1e-4)) continue;
      const ds = pts.map((p) => d3(p, d)), ns = pts.map((p) => d3(p, n));
      pieces.push({ d0: Math.max(Math.min(...ds), dl[0]), d1: Math.min(Math.max(...ds), dl[1]), n0: Math.max(Math.min(...ns), top - t), n1: Math.min(Math.max(...ns), top) });   // (held to the layer: its face and t below)
    }
    if (!pieces.length) throw new Error("the sheet could not be cut along the fold's line");
    const thick = pieces[0].n1 - pieces[0].n0; if (Math.abs(thick - t) > Math.max(0.02, t * 0.02)) throw new Error("the sheet is " + (Math.round(thick * 100) / 100) + " mm thick there, its rule says " + t + " mm - draw the fold's line on the sheet's flat face");
    const yv = up ? n : n.map((x) => -x), N = F0.cr(m, yv), back = d3(N, d) < 0;
    const S = flangeSection(t, r, op.fold.angle, 0);
    let bend = null;
    pieces.forEach((pc) => {
      const O = [0, 1, 2].map((i) => m[i] * s0 + n[i] * (up ? pc.n0 : pc.n1) + d[i] * (back ? pc.d1 : pc.d0));
      const drawn = R.draw(S.A0).threePointsArcTo(S.A1, S.Am).lineTo(S.B1).threePointsArcTo(S.B0, S.Bm).close();
      const b = drawn.sketchOnPlane(new R.Plane(O, m, N)).extrude(pc.d1 - pc.d0); bend = bend ? bend.fuse(b) : b;
    });
    // the moving side: back by the strip, then round the bend's axis (through s0, r beyond the face it bends toward, along m × up)
    const axisN = up ? pieces[0].n1 + r : pieces[0].n0 - r, axP = [0, 1, 2].map((i) => m[i] * s0 + n[i] * axisN);
    const moved = moving.translate(m.map((x) => -x * ba)).rotate(op.fold.angle, axP, N);   // round m × up: the moving side turns toward up
    return fixed.fuse(bend).fuse(moved);
  }
  /* 3.327.0: ▭ THE FLAT PATTERN (FUSION-GAP 13, ppflat.js): a flange laid flat = its side pushed out by BA + length (BA = angle × (r + K t),
     the material the bend takes), its bend line BA / 2 out from the side; flatOf builds the flat job and reads the sheet's TOP face (z =
     top, facing +Z) as 2D loops (x, y) + the bend lines met on the way */
  let FLAT = null;
  function flatFlange(R, body, op) {
    let out = body;
    (op.refs || []).forEach((ref, i) => {
      const F = pickedFace(R, out, ref); if (!F || F.geomType !== "PLANE") throw new Error("flange " + (i + 1) + ": its side is not there in the flat sheet");
      let n = ref.n || [1, 0, 0]; try { const q = F.normalAt(); const m = [q.x, q.y, q.z]; n = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? m.map((x) => -x) : m; } catch (e) { /* as picked */ }
      const g = flangeGeom(loopPts(F.clone().outerWire()), n, op.thick), mid = (g.t0 + g.t1) / 2, half = op.ba / 2, sp = flangeSpan(g.u0, g.u1, op);   // 3.367.0: + a partial span
      if (FLAT) FLAT.bends.push({ a: g.at(sp.ua, mid).map((x, k) => x + n[k] * half), b: g.at(sp.ub, mid).map((x, k) => x + n[k] * half), up: op.up, angle: op.angle, radius: op.radius, kind: op.hem ? "hem" : "flange", id: op.id, tab: op.taper > 0 });   // 3.356.0: + id, tab
      let ext;
      if (op.partial) {                                                   // 3.367.0: only the partial span pushed out (the side's face, cropped)
        const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null), Fr = B3.layFrame({ o: g.at(sp.ua, g.t0), n, x: g.u });
        const sy = Fr.Y[0] * g.up[0] + Fr.Y[1] * g.up[1] + Fr.Y[2] * g.up[2] < 0 ? -1 : 1, T = g.t1 - g.t0, pts = [[0, 0], [sp.w, 0], [sp.w, T], [0, T]];
        const seg = pts.map((a, k) => ({ k: "L", a: [a[0], a[1] * sy], b: [pts[(k + 1) % 4][0], pts[(k + 1) % 4][1] * sy] }));
        ext = prism(R, R.makeFace(planeWire(R, seg, Fr, 0)), n.map((x) => x * (op.ba + op.length)));
      } else ext = prism(R, F, n.map((x) => x * (op.ba + op.length)));
      if (op.taper > 0) {                                                 // 3.356.0: 🧴 the glue tab laid flat - the same ends cut in, beyond the bend's strip
        const M1 = g.at(sp.ua, mid).map((x, k) => x + n[k] * op.ba);
        ext = taperCut(R, ext, M1, n, g.u, op.length, sp.w, op.taper, op.thick);
      }
      out = reliefCut(R, out.fuse(ext), g, n, op, reliefSpans(g.u0, g.u1, sp, op));   // 3.367.0: the reliefs as notches in the flat sheet
    });
    return out;
  }
  /** 3.356.0: 🧴 a GLUE TAB's tapered ends - from M1 (the wall's start, mid-thickness, at width 0) the wall runs along w for L, across
      along v for W: each end loses a triangle running from the wall's start to taper° in at its tip (c = L·tan taper, kept under half the
      width), cut right through the thickness. -> the solid */
  function taperCut(R, solid, M1, w, v, L, W, taperDeg, t) {
    const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null);
    const c = Math.min(L * Math.tan(taperDeg * Math.PI / 180), W / 2 - Math.min(0.5, W * 0.1)); if (!(c > 1e-6)) return solid;
    const nn = [w[1] * v[2] - w[2] * v[1], w[2] * v[0] - w[0] * v[2], w[0] * v[1] - w[1] * v[0]], F = B3.layFrame({ o: M1, n: nn, x: w });
    const sy = F.Y[0] * v[0] + F.Y[1] * v[1] + F.Y[2] * v[2] < 0 ? -1 : 1, e = 1, k = c * (L + e) / L, z = t + 1;   // F.Y is ±v
    const seg = (pts) => pts.map((a, i) => ({ k: "L", a: [a[0], a[1] * sy], b: [pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1] * sy] }));
    const cut = (pts) => prism(R, R.makeFace(planeWire(R, seg(pts), F, -z)), F.n.map((x) => x * 2 * z));
    const A = cut([[0, 0], [0, -e], [L + e, -e], [L + e, k]]), Bc = cut([[0, W], [L + e, W - k], [L + e, W + e], [0, W + e]]);
    return solid.cut(A).cut(Bc);
  }
  function flatOf(R, job, top) {
    FLAT = { bends: [] };
    try {
      const r = buildWith(R, job); if (!r.body) throw new Error((r.warnings && r.warnings[0] && (r.warnings[0].msg || r.warnings[0])) || "the flat sheet could not be built");
      let body = r.body; try { body = body.simplify(); } catch (e) { /* as it is */ }
      const loops = [];
      for (const f of body.faces) {
        if (f.geomType !== "PLANE") continue;
        let q = null; try { const v = f.normalAt(); q = [v.x, v.y, v.z]; } catch (e) { continue; }
        if (q[2] < 0.999) continue;
        const bb = f.boundingBox.bounds; if (Math.abs(bb[0][2] - top) > 1e-3 || Math.abs(bb[1][2] - top) > 1e-3) continue;
        const L = faceLoops2D(R, f, [0, 0, top], [1, 0, 0], [0, 1, 0]); loops.push(L);
      }
      return { loops, bends: FLAT.bends.slice(), warnings: r.warnings || [] };
    } finally { FLAT = null; }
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
  /** 3.200.0: one face between the corners O (4, in order) - the straight lines from side 0-1 to side 3-2 (a ruled loft) */
  function ruledQuad(R, O) {
    const oc = R.getOC(), ts = new oc.BRepOffsetAPI_ThruSections(false, true, 1e-6);
    const w1 = R.assembleWire([R.makeLine(O[0], O[1])]), w2 = R.assembleWire([R.makeLine(O[3], O[2])]);
    try { ts.AddWire(w1.wrapped); ts.AddWire(w2.wrapped); ts.Build(); const fs = R.cast(ts.Shape()).faces; if (fs.length !== 1) throw new Error("a bent face did not build"); return fs[0]; }
    finally { ts.delete(); }
  }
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
      if (all.every((p) => Math.abs(n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d0) < 1e-6)) {
        if (!Hs.length) { out.push(R.makePolygon(O)); continue; }
        try { const poly = (P) => chainWire(R, P.map((p, i) => R.makeLine(p, P[(i + 1) % P.length]))); out.push(R.makeFace(poly(O), Hs.map(poly))); continue; } catch (e) { /* the triangles below */ }   // 3.215.0: a flat face with holes stays ONE face
      }
      // 3.200.0 (Tim: "each face on a cube is split into 2 triangles instead of 1 square, use rectangular topology like blender"):
      // a four-cornered face bent by the move stays ONE face - the ruled (bilinear) patch between two opposite sides, as a
      // non-flat quad in Blender (its volume = the mean of the two triangle splits)
      if (!Hs.length && O.length === 4) { try { out.push(ruledQuad(R, O)); continue; } catch (e) { /* the triangles below */ }   }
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
  /** 3.488.0: a chamfer with two distances - Distance along the face nearest "up" (the side the solid grew toward; ⇄ flip = the other
   *  face), the second distance along the other face of each edge (OpenCascade's two-distance chamfer - each edge measured from one face) */
  /* ---- 3.607.0: IS IT STILL A SOLID? Found by an independent check of a drawing (Tim, 2 Jan 2027): three tyres had open edges. A radius wider than the part has room for is
     sometimes not refused by OpenCascade: it hands back a body whose faces cross and do not close (46 mm round a ring 79 mm wide), now and then one that closes and holds MORE than
     before (70 mm). Only "the volume has changed" was asked, so it was taken. The same with bevels and with walls. */
  /** closed, no face missing or crossing (OpenCascade's own check); a check that cannot be made says yes */
  function sound(R, s) { const oc = R.getOC(); let an = null; try { an = new oc.BRepCheck_Analyzer(s.wrapped, true, false); return !!an.IsValid(); } catch (e) { return true; } finally { if (an) an.delete(); } }
  /** edges rounded or bevelled: make(k) does it at k times the size that was asked. -> {out, k}: k = 1 as asked, less = the most there is room for, null = nothing came of it.
      A body that was not closed before is not held to it (a STEP file with faults of its own). */
  function rounded(R, body, make) {
    const v0 = R.measureVolume(body), was = sound(R, body), one = (k) => { let s = null; try { s = make(k); } catch (e) { return null; } return s && (!was || sound(R, s)) ? s : null; }, grown = (s) => R.measureVolume(s) > v0 * (1 + 1e-6);
    const out = make(1); if (!out) return { out: null, k: null }; let good = !was || sound(R, out); if (good && was && grown(out)) good = [0.85, 0.7, 0.55].every((k) => one(k));   // more than before is right in an inner corner; where a smaller radius already breaks, it is not
    if (good) return { out, k: 1 }; let a = 0, b = 1, best = null; for (let i = 0; i < 9; i++) { const k = (a + b) / 2, s = one(k); if (s && !(grown(s) && !one(k * 0.7))) { a = k; best = s; } else b = k; }
    if (!best) return { out: null, k: null }; return { out: best, k: a };
  }
  /** a size in three figures, rounded down: what is said and what is made are the same number */
  const figure = (v) => { if (!(v > 0)) return 0; const p = Math.pow(10, Math.floor(Math.log10(v)) - 2); return +(Math.floor(v / p + 1e-9) * p).toPrecision(6); };
  const tooBig = (what, asked, most) => (what === "fillet" ? "a radius of " : "a bevel of ") + asked + " mm has no room here: the most that fits is " + most + " mm";
  function twoDistChamfer(R, body, op, sel) {
    const ef = sel(new R.EdgeFinder()), faces = body.faces;
    const nz = (f) => { try { const n = f.normalAt(); return Array.isArray(n) ? n[2] : n.z; } catch (e) { return 0; } };
    return body.chamfer((edge) => {
      if (!ef.shouldKeep(edge)) return null;
      const adj = faces.filter((f) => f.edges.some((x) => x.isSame(edge))); if (adj.length < 2) return op.dist;   // an edge with one face: equal
      const s = adj.slice(0, 2).sort((a, b) => nz(b) - nz(a)), face = op.flip ? s[1] : s[0];
      return { distances: [op.dist, op.dist2], selectedFace: (ff) => ff.inList([face]) };
    });
  }
  function pickedEdges(R, body, refs) {
    const bb = body.boundingBox.bounds, tol = Math.max(1e-3, Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) * 2e-3), list = [];
    for (const r of refs || []) { const hit = nearest(R, body.edges, r.p); if (hit.shape && hit.d < tol && !list.some((e) => e.isSame(hit.shape))) list.push(hit.shape); }
    if (!list.length) throw new Error("the picked edges are gone (an earlier feature changed them)");
    return (e) => e.inList(list);
  }
  /** 3.148.0: one copy (a tool moved / turned / mirrored) added to or cut from the body */
  /* ---- 3.150.0 WRAP (Tim: "a shrink wrap - a layer with a pattern wrapped around a body and extruded along each individual
     part in the pattern's normal - a golf ball, a knurled handle, a textured surface"): each closed outline of the pattern layer
     is placed on the body by a ray from outside (round an axis / round its middle / straight on / all over evenly), and pushed
     in (depth < 0) or out along the surface normal THERE - flat (its outline) or round (a spherical cap: a dimple / a dome).
     All the pieces go in ONE boolean (a compound); pieces whose footprints overlap are fused first (a compound of overlapping
     solids confuses the boolean). */
  const v3s = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v3a = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], v3m = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const v3d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], v3x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const v3u = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** the first hit of the ray o + t·d on a mesh -> {t, p, n (from the vertex normals)} | null */
  function rayHit(M, o, d) {
    const V = M.vertices, N = M.normals, T = M.triangles; let best = null;
    for (let i = 0; i + 2 < T.length; i += 3) {
      const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, A = [V[a], V[a + 1], V[a + 2]], e1 = [V[b] - A[0], V[b + 1] - A[1], V[b + 2] - A[2]], e2 = [V[c] - A[0], V[c + 1] - A[1], V[c + 2] - A[2]];
      const pv = v3x(d, e2), det = v3d(e1, pv); if (Math.abs(det) < 1e-12) continue;
      const iv = 1 / det, tv = v3s(o, A), u = v3d(tv, pv) * iv; if (u < -1e-9 || u > 1 + 1e-9) continue;
      const qv = v3x(tv, e1), v = v3d(d, qv) * iv; if (v < -1e-9 || u + v > 1 + 1e-9) continue;
      const t = v3d(e2, qv) * iv; if (t <= 1e-9 || (best && t >= best.t)) continue;
      const w = 1 - u - v; best = { t, n: [0, 1, 2].map((k) => N[a + k] * w + N[b + k] * u + N[c + k] * v), g: v3x(e1, e2) };
    }
    if (!best) return null; best.p = v3a(o, v3m(d, best.t)); best.n = v3u(Math.hypot(...best.n) > 1e-9 ? best.n : best.g); if (v3d(best.n, d) > 0) best.n = v3m(best.n, -1); return best;
  }
  function segsBox(segs) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const put = (p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
    for (const g of segs) { if (g.k === "C") { put([g.c[0] - g.r, g.c[1] - g.r]); put([g.c[0] + g.r, g.c[1] + g.r]); continue; } put(g.a); put(g.b); if (g.m) put(g.m); if (g.c1) { put(g.c1); put(g.c2); } }
    return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  }
  /** a profile (sketch px) -> a drawing centred on (cx, cy), scaled by sx, sy */
  function elemDrawing(R, pr, cx, cy, sx, sy) {
    const f = (p) => [(p[0] - cx) * sx, (p[1] - cy) * sy];
    const loop = (segs) => {
      if (segs.length === 1 && segs[0].k === "C") { const q = f(segs[0].c); return (Math.abs(sx - sy) < 1e-9 ? R.drawCircle(segs[0].r * sx) : R.drawEllipse(segs[0].r * sx, segs[0].r * sy)).translate(q[0], q[1]); }
      return drawLoop(R, segs.map((g) => { const o = Object.assign({}, g); for (const k of ["a", "b", "m", "c1", "c2"]) if (g[k]) o[k] = f(g[k]); return o; }));
    };
    let d = loop(pr.outer); for (const h of pr.holes || []) d = d.cut(loop(h)); return d;
  }
  /** a round piece: the spherical cap w wide, |d| deep (a dimple) / high (a dome), cut off at its footprint, revolved round n */
  function capTool(R, p, n, X, w, d) {
    const ad = Math.abs(d), r = w / 2, Rs = (r * r + ad * ad) / (2 * ad), s = d < 0 ? 1 : -1, ex = Math.max(ad, r * 0.3);
    const cy = s * (Rs - ad), a0 = -s * Math.PI / 2, a1 = Math.atan2(-cy, r), am = (a0 + a1) / 2, mid = [Rs * Math.cos(am), cy + Rs * Math.sin(am)];
    return R.draw([0, -s * ad]).threePointsArcTo([r, 0], mid).lineTo([r, s * ex]).lineTo([0, s * ex]).close().sketchOnPlane(new R.Plane(p, X, v3x(X, n))).revolve(n, { origin: p });
  }
  const fibDirs = (n) => { const out = [], ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const z = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - z * z), th = ga * i; out.push([r * Math.cos(th), r * Math.sin(th), z]); } return out; };
  // round an axis / its middle: θ = 0 faces the front (−Y; for Y: the top), e1 × e2 = the axis (the pattern reads right way round from outside)
  const WRAP_B = { z: { A: [0, 0, 1], e1: [0, -1, 0], e2: [1, 0, 0] }, x: { A: [1, 0, 0], e1: [0, -1, 0], e2: [0, 0, -1] }, y: { A: [0, 1, 0], e1: [0, 0, 1], e2: [1, 0, 0] } };
  // straight on: from the top (+Z), the front (−Y) or the right (+X) - the layer's X / Y on the body
  const WRAP_P = { z: { from: [0, 0, 1], U: [1, 0, 0], V: [0, 1, 0] }, y: { from: [0, -1, 0], U: [1, 0, 0], V: [0, 0, 1] }, x: { from: [1, 0, 0], U: [0, 1, 0], V: [0, 0, 1] } };
  /** op {profiles, W, H, map cyl | sphere | plane | even, axis, fit around | own, depth, rep, rep2, count, size, prof flat | round}
      -> {tools (solids, overlapping ones fused), miss, n} */
  function wrapTools(R, body, op) {
    const bb = body.boundingBox.bounds, lo = bb[0], hi = bb[1], c = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), big = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 2 + 10, d = op.depth, ad = Math.abs(d);
    const M = body.mesh({ tolerance: Math.min(0.05, Math.max(0.003, ad * 0.04)), angularTolerance: 0.15 });
    const ax = WRAP_B[op.axis] ? op.axis : "z", B = WRAP_B[ax], A = B.A, ai = ax === "x" ? 0 : ax === "y" ? 1 : 2, PL = WRAP_P[ax];
    const half = [0, 1, 2].map((i) => (hi[i] - lo[i]) / 2), rCyl = (half[0] + half[1] + half[2] - half[ai]) / 2 || 1, rSph = (half[0] + half[1] + half[2]) / 3 || 1;
    const g = 1 + Math.max(0, op.gap || 0) / 100, W0 = op.W || 1, H0 = op.H || 1, W = W0 * g, H = H0 * g, rep = Math.max(1, op.rep || 1), rep2 = Math.max(1, op.rep2 || 1), own = op.fit === "own", el = [];   // a cell = the layer's box + the gap round it
    const prs = op.profiles.map((pr) => ({ pr, b: segsBox(pr.outer) })).filter((x) => x.b.w > 0 && x.b.h > 0);
    if (op.map === "even") { const st = prs.slice().sort((a, b2) => b2.b.w * b2.b.h - a.b.w * a.b.h)[0]; if (st) { const s = op.size / Math.max(st.b.w, st.b.h); for (const dir of fibDirs(op.count)) el.push({ st, dir, s }); } }
    else for (let i = 0; i < rep; i++) for (let j = 0; j < rep2; j++) for (const st of prs) {
      const gx = (W - W0) / 2, gy = (H - H0) / 2, lx = i * W + gx + st.b.cx - (rep * W) / 2, ly = j * H + gy + st.b.cy - (rep2 * H) / 2;   // from the pattern's middle (px)
      el.push({ st, lx, ly, u: (lx + (rep * W) / 2) / (rep * W), v: (ly + (rep2 * H) / 2) / (rep2 * H), fp: [(i * W + gx + st.b.x0) / (rep * W), (j * H + gy + st.b.y0) / (rep2 * H), (i * W + gx + st.b.x1) / (rep * W), (j * H + gy + st.b.y1) / (rep2 * H)] });
    }
    const out = [], hits = []; let miss = 0;
    for (const E of el) {
      let o, dir, t = null, sx = 1, sy = 1, P0 = null;
      if (op.map === "even") { dir = E.dir; o = v3a(c, v3m(dir, big)); }
      else if (op.map === "cyl") {
        const th = own ? E.lx / rCyl : 2 * Math.PI * E.u, hh = own ? E.ly : (E.v - 0.5) * (hi[ai] - lo[ai]);
        dir = v3a(v3m(B.e1, Math.cos(th)), v3m(B.e2, Math.sin(th))); P0 = v3a(c, v3m(A, hh)); o = v3a(P0, v3m(dir, big)); t = v3s(v3m(B.e2, Math.cos(th)), v3m(B.e1, Math.sin(th)));
      } else if (op.map === "sphere") {
        const th = own ? E.lx / rSph : 2 * Math.PI * E.u, z = own ? Math.sin(Math.max(-1.5, Math.min(1.5, E.ly / rSph))) : 2 * E.v - 1, rr = Math.sqrt(Math.max(0, 1 - z * z));
        dir = v3a(v3m(A, z), v3m(v3a(v3m(B.e1, Math.cos(th)), v3m(B.e2, Math.sin(th))), rr)); o = v3a(c, v3m(dir, big)); t = v3s(v3m(B.e2, Math.cos(th)), v3m(B.e1, Math.sin(th)));
      } else {
        const iu = PL.U.findIndex((x) => x), iv = PL.V.findIndex((x) => x), Q = c.slice();
        if (own) { Q[iu] += E.lx; Q[iv] += E.ly; } else { Q[iu] = lo[iu] + E.u * (hi[iu] - lo[iu]); Q[iv] = lo[iv] + E.v * (hi[iv] - lo[iv]); }
        dir = PL.from; o = v3a(Q, v3m(dir, big)); t = PL.U;
      }
      const h = rayHit(M, o, v3m(dir, -1)); if (!h) { miss++; continue; }
      const n = h.n;
      if (op.map === "even") sx = sy = E.s;
      else if (!own && op.map === "cyl") { const q = v3s(h.p, P0), r = Math.hypot(...v3s(q, v3m(A, v3d(q, A)))); sx = (2 * Math.PI * r) / (W * rep); sy = (hi[ai] - lo[ai]) / (H * rep2); }
      else if (!own && op.map === "sphere") { const r = Math.hypot(...v3s(h.p, c)); sx = sy = Math.sqrt((4 * Math.PI * r * r) / (W * H * rep * rep2)); }
      else if (!own) { const iu = PL.U.findIndex((x) => x), iv = PL.V.findIndex((x) => x); sx = (hi[iu] - lo[iu]) / (W * rep); sy = (hi[iv] - lo[iv]) / (H * rep2); }
      if (!t || Math.abs(v3d(t, n)) > 0.99) t = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      const X = v3u(v3s(t, v3m(n, v3d(t, n)))), ew = E.st.b.w * sx, eh = E.st.b.h * sy;
      let tool;
      if (op.prof === "round") tool = capTool(R, h.p, n, X, Math.max(ew, eh), d);
      else { const ex = Math.max(ew, eh) * 0.15 + ad * 0.05; tool = elemDrawing(R, E.st.pr, E.st.b.cx, E.st.b.cy, sx, sy).sketchOnPlane(new R.Plane(v3a(h.p, v3m(n, d < 0 ? ex : -ex)), X, n)).extrude(d < 0 ? -(ad + ex) : ad + ex); }
      out.push(tool); hits.push({ E, p: h.p, w: Math.max(ew, eh) });
    }
    // pieces whose footprints overlap or touch (the layer's boxes / all over: nearer than their sizes) are fused first
    const par = out.map((_, i) => i), root = (i) => (par[i] === i ? i : (par[i] = root(par[i])));
    for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) {
      const a = hits[i], b2 = hits[j]; let ov;
      if (a.E.fp && b2.E.fp) ov = a.E.fp[0] <= b2.E.fp[2] + 1e-9 && b2.E.fp[0] <= a.E.fp[2] + 1e-9 && a.E.fp[1] <= b2.E.fp[3] + 1e-9 && b2.E.fp[1] <= a.E.fp[3] + 1e-9;   // touching counts (touching solids in one compound break the boolean)
      else ov = Math.hypot(...v3s(a.p, b2.p)) < (a.w + b2.w) / 2;
      if (ov) par[root(i)] = root(j);
    }
    const groups = new Map(); out.forEach((t, i) => { const r = root(i); groups.set(r, (groups.get(r) || []).concat([t])); });
    return { tools: [...groups.values()].map((g) => g.reduce((a, b2) => a.fuse(b2))), miss, n: el.length };
  }
  /* ---- 3.151.0 HOLE (Fusion's): one revolved profile a point - x = the radius, y along the face's outward normal (minus =
     into the body): a margin above the face, the counterbore / countersink, the hole, a flat or 118° drill-point bottom */
  function holeTool(R, p, n, op, big) {
    const r = op.r, D = op.thru ? big : op.depth, rTop = op.kind === "cbore" ? op.cbR : op.kind === "csink" ? op.csR : r, top = Math.max(0.5, rTop), P = [[0, top], [rTop, top]];
    if (op.kind === "cbore") P.push([op.cbR, -op.cbDepth], [r, -op.cbDepth]);
    else if (op.kind === "csink") { const h = (op.csR - r) / Math.tan((op.csAngle * Math.PI) / 360); if (!op.thru && h >= D) throw new Error("the countersink is deeper than the hole"); P.push([op.csR, 0], [r, -h]); }
    P.push([r, -D], [0, op.tip === "drill" && !op.thru ? -D - r / Math.tan((59 * Math.PI) / 180) : -D]);
    let d = R.draw(P[0]); for (const q of P.slice(1)) d = d.lineTo(q);
    const X = v3u(v3x(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
    return { t: d.close().sketchOnPlane(new R.Plane(p, X, v3x(X, n))).revolve(n, { origin: p }), rOut: Math.max(rTop, r) };
  }
  /* ---- 3.153.0 a DRIVING DIMENSION between two parallel faces (direct edit - no sketch): both found again on the body as it is
     at this point of the history (pickedFace), the signed gap s = (B − A)·nA measured, and the face(s) pushed (prisms - out =
     join, in = cut) so the gap is the value: move b | a | sym (half each). Value 0 with faces facing the same way = flush. */
  function dimFaces(R, body, op) {
    const FA = pickedFace(R, body, op.a), FB = pickedFace(R, body, op.b); if (!FA || !FB) throw new Error("a face of the dimension is gone");
    if (FA === FB || (FA.isSame && FA.isSame(FB))) throw new Error("pick two different faces");
    const nrm = (F, ref) => { let n = ref.n; try { const q = F.normalAt(); const m = [q.x, q.y, q.z]; n = v3d(m, ref.n) < 0 ? v3m(m, -1) : m; } catch (e) { /* as picked */ } return v3u(n); };
    const nA = nrm(FA, op.a), nB = nrm(FB, op.b), ab = v3d(nA, nB); if (Math.abs(ab) < 0.9999) throw new Error("the two faces are not parallel");
    const cA = FA.center, cB = FB.center, s = v3d(v3s([cB.x, cB.y, cB.z], [cA.x, cA.y, cA.z]), nA);
    const sg = Math.abs(s) > 1e-9 ? Math.sign(s) : Math.sign(ab), dA = op.value * sg - s;   // how far B must go along nA (A the other way)
    if (Math.abs(dA) < 1e-9) return body;
    const da = op.move === "a" ? -dA : op.move === "sym" ? -dA / 2 : 0, db = (op.move === "b" ? dA : op.move === "sym" ? dA / 2 : 0) * Math.sign(ab);
    const pr = [[FA, nA, da], [FB, nB, db]].filter((x) => Math.abs(x[2]) > 1e-9).map(([F, n, d]) => [prism(R, F, v3m(n, d)), d]);
    for (const [t, d] of pr) body = d > 0 ? body.fuse(t) : body.cut(t);
    return body;
  }
  /* 3.556.0: A CUT / INTERSECT THAT IS CHECKED. OpenCascade misses where a flat face meets a lofted / swept surface exactly along one of
     its own lines (every upright side of a window bar across a lofted fuselage) - and answers "nothing in common" as if that were so:
     26 of 49 cabin windows were left out. So each separate piece of the body is done by itself, an answer of "nothing" is held against
     a few dozen points that lie in both, and when they disagree it is done again with the tool turned a hair about that piece (0.003° ..
     0.05° - a hundredth of a millimetre to a millimetre), until it is right. */
  const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vcrs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vdt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** 3.556.0: the triangles OpenCascade keeps inside a shape it has meshed are never given back by themselves (4 MB a build of a big solid: an
   *  hour of modelling took gigabytes) - taken out once they are read */
  const unmesh = (R, s) => { try { R.getOC().BRepTools.Clean(s.wrapped, true); } catch (e) { /* they stay */ } return s; };
  /** a shape's rough mesh -> is a point inside it (a ray through it crosses its skin an odd number of times) */
  function insideOf(R, shape, span) {
    const m = shape.mesh({ tolerance: Math.max(0.02, span / 800), angularTolerance: 0.35 }), V = m.vertices, T = m.triangles, _ = unmesh(R, shape), D = [0.5257311, 0.8506508, 0.0123457];
    return (q) => {
      let n = 0;
      for (let t = 0; t + 2 < T.length; t += 3) {
        const a = 3 * T[t], b = 3 * T[t + 1], c = 3 * T[t + 2], A = [V[a], V[a + 1], V[a + 2]], e1 = vsub([V[b], V[b + 1], V[b + 2]], A), e2 = vsub([V[c], V[c + 1], V[c + 2]], A), h = vcrs(D, e2), k = vdt(e1, h);
        if (Math.abs(k) < 1e-12) continue; const s = vsub(q, A), u = vdt(s, h) / k; if (u < 0 || u > 1) continue; const z = vcrs(s, e1), v = vdt(D, z) / k; if (v < 0 || u + v > 1) continue; if (vdt(e2, z) / k > 1e-9) n++;
      }
      return n % 2 === 1;
    };
  }
  /** how much of piece lies in tool, 0 .. 1, by points spread evenly in the piece (a fixed list: the same answer every time) */
  function shareIn(R, piece, inTool) {
    const b = piece.boundingBox.bounds, sp = Math.hypot(...vsub(b[1], b[0])), inP = insideOf(R, piece, sp), hal = (i, r) => { let f = 1, x = 0; while (i > 0) { f /= r; x += f * (i % r); i = Math.floor(i / r); } return x; };
    let n = 0, k = 0; for (let i = 1; i < 600 && n < 40; i++) { const q = [0, 1, 2].map((d) => b[0][d] + (b[1][d] - b[0][d]) * hal(i, [2, 3, 5][d])); if (!inP(q)) continue; n++; if (inTool(q)) k++; }
    return n ? k / n : 0;
  }
  const lumpsOf = (s) => (s.constructor && s.constructor.name === "Solid" ? [s] : s.solids && s.solids.length ? s.solids : [s]);
  const volA = (R, s) => { try { return s ? Math.abs(R.measureVolume(s)) : 0; } catch (e) { return 0; } };
  /** 3.599.0: a box the shape is certainly in, in a few ms (the exact one took half a second of a 90 face hull, for every cut) - for
      "are they apart", not for measuring */
  function nearBox(R, s) { const oc = R.getOC(), b = new oc.Bnd_Box(); try { oc.BRepBndLib.Add(s.wrapped, b, false); const a = b.CornerMin(), c = b.CornerMax(), out = [[a.X(), a.Y(), a.Z()], [c.X(), c.Y(), c.Z()]]; a.delete(); c.delete(); return out; } catch (e) { return s.boundingBox.bounds; } finally { b.delete(); } }
  const VOLS = new WeakMap(), volOnce = (R, s) => { if (!s) return 0; if (!VOLS.has(s)) VOLS.set(s, volA(R, s)); return VOLS.get(s); };   // a body's volume is asked for by every step: measured once
  function sureBool(R, body, tool, mode) {
    const op1 = (p, t) => (mode === "cut" ? p.clone().cut(t.clone()) : p.clone().intersect(t.clone()));
    const L = lumpsOf(body), tb = nearBox(R, tool); let inT = null, fixed = 0, hint = null; const out = [];   // hint: the turn that helped the piece before (49 bars: tried first, half the time)
    for (const p of L) {
      const pb = nearBox(R, p), apart = [0, 1, 2].some((k) => pb[1][k] < tb[0][k] - 1e-6 || pb[0][k] > tb[1][k] + 1e-6);
      if (apart) { if (mode === "cut") out.push(p); continue; }
      const v0 = volOnce(R, p), turned = (h) => op1(p, tool.clone().rotate(h[0], [0, 1, 2].map((k) => (pb[0][k] + pb[1][k]) / 2), h[1])), empty = (x) => (mode === "cut" ? x >= v0 * (1 - 1e-6) : x <= v0 * 1e-6);
      if (hint) { let q = null; try { q = turned(hint); } catch (e) { q = null; } const x = volA(R, q); if (q && !empty(x)) { if (x > v0 * 1e-9) out.push(q); fixed++; continue; } }
      let r = null, err = null; try { r = op1(p, tool); } catch (e) { err = e; }
      const v = volOnce(R, r), none = empty(v);
      if (err || none) {                                              // nothing taken off / nothing in common - is that so?
        inT = inT || insideOf(R, tool, Math.hypot(...vsub(tb[1], tb[0]))); const s = shareIn(R, p, inT), want = mode === "cut" ? 1 - s : s;
        if (s > 0.02) {
          let best = r, off = Math.abs((v0 ? v / v0 : 0) - want);
          for (const [deg, ax] of [[0.003, [0.36, 0.48, 0.8]], [0.01, [0.6, -0.48, 0.64]], [0.05, [0, 0, 1]], [0.05, [0.36, 0.48, 0.8]], [0.05, [0, 1, 0]], [0.05, [1, 0, 0]]]) {
            let q = null; try { q = turned([deg, ax]); } catch (e) { continue; }
            const d = Math.abs(volA(R, q) / (v0 || 1) - want); if (d < off) { best = q; off = d; hint = [deg, ax]; }
            if (d < 0.2) break;
          }
          if (best !== r) { r = best; fixed++; err = null; }
        } else if (err) { r = mode === "cut" ? p : null; err = null; }
        if (err) throw err;
      }
      if (r && volOnce(R, r) > v0 * 1e-9) out.push(r);
    }
    if (!out.length) return L.length === 1 ? op1(body, tool) : R.makeCompound([]);
    return Object.assign(out.length === 1 ? out[0] : R.makeCompound(out), fixed ? { fixedBool: fixed } : {});
  }
  /** 3.599.0: two round bars of the same thickness meeting at a bend could not be joined (their seams fall exactly on each other) -
      tried again with the other one turned a few thousandths of a degree about its own middle, and a join is never less than its parts */
  function sureJoin(R, body, tool) {
    const va = volOnce(R, body), vb = volOnce(R, tool), lo = Math.max(va, vb) * (1 - 1e-6), hi = (va + vb) * (1 + 1e-6), good = (q) => { const v = volOnce(R, q); return v >= lo && v <= hi; };
    let r = null, err = null; try { r = body.fuse(tool); if (good(r)) return r; } catch (e) { err = e; }
    const b = nearBox(R, tool), c = [0, 1, 2].map((k) => (b[0][k] + b[1][k]) / 2);
    for (const [deg, ax] of [[0.003, [0.36, 0.48, 0.8]], [0.003, [0.6, -0.48, 0.64]], [0.01, [0.6, -0.48, 0.64]], [0.05, [0.36, 0.48, 0.8]]]) { let q = null; try { q = body.fuse(tool.clone().rotate(deg, c, ax)); } catch (e) { continue; } if (good(q)) return Object.assign(q, { fixedBool: 1 }); }
    if (err) throw err; return r;
  }
  const applyTool = (body, c, mode) => (mode === "cut" ? body.cut(c) : body.fuse(c));
  /** 3.163.0: a step that failed, in words - OpenCascade's own errors arrive as "[object WebAssembly.Exception]" */
  const WHYNOT = {
    fillet: "the radius is too big for these edges - try a smaller one (or fewer edges)",
    chamfer: "the distance is too big for these edges - try a smaller one (or fewer edges)",
    shell: "the wall is too thick for this solid (or a rounded part is thinner than the wall) - try a thinner wall",
    hole: "the hole could not be drilled there - is the point on the body?",
    pattern: "the copies could not be made - do they leave the body?", mirror: "the mirror could not be made",
    combine: "the two bodies could not be combined - do they touch or overlap?", split: "the body could not be split there",
    splitnone: "nothing of the solid is on the side kept - the cut is past it", splitall: "the cut does not cross the solid - nothing was taken off",
    faceoffset: "the face could not be offset that far - try less", displace: "the face could not follow the depth map - less Strength, more Smooth or fewer Points", edgecurve: "the edge could not be curved that way - pull its handles in, or keep it flat in a face (📐)", pushface: "the face could not be pushed that far", offsetface: "the face could not be offset that much", vmove: "the corners could not be moved there",
    dimface: "the faces could not be moved to that distance", facesweep: "the face could not be swept that way - a tighter bend than the face is wide, or it runs into itself?", wrap: "the pattern could not be wrapped round the body",
    surfsketch: "the sketch could not be laid on the surface there (or raised / sunk) - try it smaller, a smaller height, or Project instead of Wrap",
  };
  function whyNot(kind, e) {
    const raw = String((e && e.message) || (typeof e === "string" ? e : "") || "");
    if (raw && !/^\[object |^\d+$|^undefined$|WebAssembly|RuntimeError|unreachable|memory access/i.test(raw)) return raw;
    return WHYNOT[kind] || "OpenCascade could not do this step - try other values";
  }
  /** 3.170.0: a planar face's loops as 2D pieces in a frame (o, X, Y) -> {outer, holes} (L / A / C pieces, other curves in 24
      straight steps) - chained end to end (OpenCascade gives a wire's edges each its own way round) */
  function faceLoops2D(R, F, o, X, Y) {
    const P2 = (p) => { const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; return [d[0] * X[0] + d[1] * X[1] + d[2] * X[2], d[0] * Y[0] + d[1] * Y[1] + d[2] * Y[2]]; };
    const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
    const loopOf = (wire) => {
      const segs = [];
      for (const e of wire.edges) {
        const a = P2(e.startPoint.toTuple()), b = P2(e.endPoint.toTuple()), t = e.geomType;
        if (t === "LINE") segs.push({ k: "L", a, b });
        else if (t === "CIRCLE") {
          const m = P2(e.pointAt(0.5).toTuple());
          if (same(a, b)) { const c = [(a[0] + m[0]) / 2, (a[1] + m[1]) / 2]; segs.push({ k: "C", c, r: Math.hypot(a[0] - c[0], a[1] - c[1]) }); }
          else segs.push({ k: "A", a, m, b });
        } else { let q = a; for (let i = 1; i <= 24; i++) { const w = i === 24 ? b : P2(e.pointAt(i / 24).toTuple()); segs.push({ k: "L", a: q, b: w }); q = w; } }
      }
      if (segs.length === 1 && segs[0].k === "C") return segs;
      const out = [segs.shift()];                                        // chained: each piece starts where the last ended
      while (segs.length) {
        const end = out[out.length - 1].b, i = segs.findIndex((g) => same(g.a, end) || same(g.b, end)); if (i < 0) throw new Error("the face's outline does not join up");
        const g = segs.splice(i, 1)[0]; out.push(Object.assign({}, g, same(g.a, end) ? { a: end.slice() } : { a: end.slice(), b: g.a }));
      }
      out[out.length - 1].b = out[0].a.slice();                        // closed exactly (the outline's own corners, no float gap)
      return out;
    };
    const outer = loopOf(F.clone().outerWire()), holes = F.clone().innerWires().map(loopOf);
    return { outer, holes };
  }
  /** 3.170.0: ⤳ a picked face swept out along its normal (into the solid for a minus), bent by angle° toward bv, its end scaled -
      the face's outline read here (after the steps before it), the path built ON the solid from the face's middle, then the
      same exact pipe as a 3D sweep (sweep3Of) -> {solid, mode} */
  function faceSweep(R, body, op) {
    const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null);
    const F = pickedFace(R, body, op.ref); if (!F) throw new Error("the picked face is gone");
    if (F.geomType !== "PLANE") throw new Error("⤳ sweeps a flat face - this one is curved");
    let n = op.ref.n || [0, 0, 1]; try { const q = F.normalAt(); const m = [q.x, q.y, q.z]; n = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? m.map((x) => -x) : m; } catch (e) { /* as picked */ }
    const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-12 ? v.map((x) => x / l) : null; }, dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const Z = op.dist < 0 ? n.map((x) => -x) : n.slice(), L = Math.abs(op.dist), th = (Math.abs(op.angle) * Math.PI) / 180;
    const inPlane = (v) => (v ? unit(v.map((x, i) => x - dt(v, Z) * Z[i])) : null);
    let X = th > 1e-9 ? inPlane(op.bv) : null; if (th > 1e-9 && !X) throw new Error("the bend's direction lies along the face's normal - pick another");
    if (!X) X = inPlane(Math.abs(Z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
    if (op.angle < 0) X = X.map((x) => -x);                              // a minus angle bends the other way
    const Y = crs(Z, X), o = op.ref.p;
    const lp = faceLoops2D(R, F, o, X, Y), xs = [], ys = [];
    const take = (g) => { if (g.k === "C") { xs.push(g.c[0] - g.r, g.c[0] + g.r); ys.push(g.c[1] - g.r, g.c[1] + g.r); } else ["a", "b", "m"].forEach((k) => { if (g[k]) { xs.push(g[k][0]); ys.push(g[k][1]); } }); };
    lp.outer.forEach(take);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, half = (Math.max(...xs) - Math.min(...xs)) / 2;
    const sh = (segs) => segs.map((g) => { const q = Object.assign({}, g); ["a", "b", "m", "c"].forEach((k) => { if (q[k]) q[k] = [q[k][0] - cx, q[k][1] - cy]; }); return q; });
    const c = [0, 1, 2].map((i) => o[i] + X[i] * cx + Y[i] * cy), at = (u, v) => [0, 1, 2].map((i) => c[i] + X[i] * u + Z[i] * v);
    let nodes;
    if (th <= 1e-9) nodes = [{ p: c }, { p: at(0, L) }];
    else {                                                              // an arc of length L turning th toward +X: radius L / th, round a line through c + X·r
      const r = L / th;
      if (r <= half * (op.sx > 1 ? op.sx : 1) + 1e-6) throw new Error("the bend is too tight for this face - more distance or less angle (its radius " + r.toFixed(1) + " mm is inside the face)");
      const k = Math.max(1, Math.ceil(th / (Math.PI / 2))), ph = th / k, h = (4 / 3) * Math.tan(ph / 4) * r;
      const P = (f) => at(r - r * Math.cos(f), r * Math.sin(f)), T = (f) => [0, 1, 2].map((i) => X[i] * Math.sin(f) + Z[i] * Math.cos(f));
      nodes = [];
      for (let j = 0; j <= k; j++) { const f = j * ph, p = P(f), t = T(f), nd = { p }; if (j > 0) nd.i = p.map((x, i) => x - t[i] * h); if (j < k) nd.o = p.map((x, i) => x + t[i] * h); nodes.push(nd); }
    }
    const path3 = { nodes, closed: false }, st = B3.sweepStations(path3, X, { sx: op.sx, sy: op.sy });
    if (st.length < 2) throw new Error("the sweep is too short");
    const solid = sweep3Of(R, { path3, stations: st, keys: B3.sweepKeys(st, 0), profile: { outer: sh(lp.outer), holes: lp.holes.map(sh) } });
    return { solid, mode: op.dist > 0 ? "join" : "cut" };
  }
  /* ---- 3.176.0 ✏ A SKETCH ON A CURVED SURFACE (body3d layMap / layBounds do the maths): the outline drawn on the tangent plane
     at op.at, laid onto the solid - Project (straight down the plane's normal) or Wrap (a decal on a sphere / cylinder / cone) -
     as a FENCE per loop (a sheet standing across the surface: the loop moved up and down its normals by the band that holds the
     surface under it and nothing else of the solid), then the fences' section with the solid = the curves on the surface. */
  /** 3.177.0: a loop on a plane (frame F, z along its normal) as a wire - a lone circle as ONE edge: drawCircle's two half
      circles made a prism (two half-cylinder faces) that a revolved ball's booleans got wrong (its whole volume back) */
  function planeWire(R, segs, F, z) {
    const at = (p) => [0, 1, 2].map((k) => F.o[k] + F.n[k] * z + F.X[k] * p[0] + F.Y[k] * p[1]);
    if (segs.length === 1 && segs[0].k === "C") return R.assembleWire([R.makeCircle(segs[0].r, at(segs[0].c), F.n)]);
    return drawLoop(R, segs).sketchOnPlane(new R.Plane(at([0, 0]), F.X, F.n)).wire;
  }
  /** 3.179.0: where the line through p along n (± e) crosses the solid's surface, as a height along n nearest 0 (0 = none found):
      the part of the line inside the solid, its ends but the line's own two (BRepAlgoAPI_Section of a solid with a line is empty) */
  function crossing(R, body, p, n, e) {
    const a = [0, 1, 2].map((k) => p[k] + n[k] * e), b = [0, 1, 2].map((k) => p[k] - n[k] * e);
    try { const inside = body.clone().intersect(R.makeLine(a, b)); let best = 0, bd = Infinity; for (const ed of (inside.edges || [])) for (const pt of [ed.startPoint, ed.endPoint]) { const hv = (pt.x - p[0]) * n[0] + (pt.y - p[1]) * n[1] + (pt.z - p[2]) * n[2]; if (Math.abs(Math.abs(hv) - e) < e * 1e-6) continue; if (Math.abs(hv) < bd) { bd = Math.abs(hv); best = hv; } } return best; } catch (err) { return 0; }
  }
  /* ---- 3.214.0: ⌒ EDGECURVE - a solid's straight (or curved) edge made ONE Bézier curve (C2 of claude/PROPOSAL-CURVE-EDGES.md).
     op = {ref {p (its middle), a, b (its ends)}, h [d1 (handle 1 - from end a), d2 (handle 2 - from end b)], how "plane" | "free",
     fn (the outward normal of the face it stays flat in)} - the body's own space (mm). The two faces on the edge are rebuilt
     with the curve in their outline: a face whose new outline is flat = a flat face (📐: the handles are kept in fn's plane, so
     that face stays flat); one that is not = the RULED face between the curve and its far side when it has four sides with
     straight ones on the curve's ends (3.200.0's bent quad), else a filling surface. Sewn into a solid again and checked
     (BRepCheck_Analyzer): a curve that runs into the solid is refused in words. Prototyped in Node against analytic volumes
     (a 100 × 60 × 40 box's top front edge bent out k in the top plane = 240000 + 1000·k exactly) - scripts/test-pp321400.js. */
  const tup3 = (p) => (p && p.toTuple ? p.toTuple() : p), nearP = (a, b, e) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= e;
  /** the deepest a polyline's points leave their best plane (Newell's normal through their middle) */
  function offPlane(pts) {
    const c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length); let n = [0, 0, 0];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(n[0], n[1], n[2]); if (!(l > 1e-18)) return Infinity; n = n.map((x) => x / l);
    return Math.max(...pts.map((p) => Math.abs((p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1] + (p[2] - c[2]) * n[2])));
  }
  /** an edge as straight as a line (a LINE, or a B-spline that is one) */
  function straightEdge(e) {
    if (e.geomType === "LINE") return true;
    const a = tup3(e.startPoint), b = tup3(e.endPoint), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (!(L > 1e-9)) return false;
    return [0.25, 0.5, 0.75].every((u) => { const q = tup3(e.pointAt(u)), m = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * u); return nearP(q, m, L * 1e-7); });
  }
  /** the edge the feature curves: ends at ref.a / ref.b (either way round), else the nearest to its middle -> {e, pa, pb} */
  function curvedEdgeOf(R, body, ref0) {
    let ref = ref0;
    const bb = body.boundingBox.bounds, tol = Math.max(1e-3, Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) * 2e-3), v = R.makeVertex(ref.p);
    let best = null, bd = Infinity, any = null, ad = Infinity;   // eslint: ref may be shifted below
    for (const e of body.edges) {
      let d = Infinity; try { d = R.measureDistanceBetween(e, v); } catch (x) { continue; }
      const s = tup3(e.startPoint), t = tup3(e.endPoint), ends = (nearP(s, ref.a, tol) && nearP(t, ref.b, tol)) || (nearP(s, ref.b, tol) && nearP(t, ref.a, tol));
      if (ends && d < bd) { bd = d; best = e; }
      if (d < ad) { ad = d; any = e; }
    }
    let e = best || (ad < tol ? any : null);
    if (!e) {                                                         // moved by an earlier step changed later (a push/pull typed again): the same edge - as long, the same way - nearest within its length
      const u = v3s(ref.b, ref.a), L = Math.hypot(...u); let cd = Infinity;
      for (const x of body.edges) {
        const s = tup3(x.startPoint), t = tup3(x.endPoint), w = v3s(t, s), l = Math.hypot(...w); if (!(L > 1e-9) || Math.abs(l - L) > L * 0.01 || Math.abs(v3d(u, w)) < 0.9999 * L * l) continue;
        let d = Infinity; try { d = R.measureDistanceBetween(x, v); } catch (y) { continue; }
        if (d < cd && d <= L) { cd = d; e = x; }
      }
      if (e) { const s = tup3(e.startPoint), t = tup3(e.endPoint), sh = v3d(v3s(t, s), u) > 0 ? v3s(s, ref.a) : v3s(t, ref.a); ref = { p: v3a(ref.p, sh), a: v3a(ref.a, sh), b: v3a(ref.b, sh) }; }
    }
    if (!e) throw new Error("the curved edge is gone (an earlier feature changed it)");
    const s = tup3(e.startPoint), t = tup3(e.endPoint), fwd = Math.hypot(...[0, 1, 2].map((k) => s[k] - ref.a[k])) <= Math.hypot(...[0, 1, 2].map((k) => t[k] - ref.a[k]));
    return { e, pa: fwd ? s : t, pb: fwd ? t : s };
  }
  /** the handles where they go: the ends + the feature's offsets; 📐 = into the plane through end a across fn */
  function curveHandles(op, pa, pb) {
    let h1 = [0, 1, 2].map((k) => pa[k] + (+op.h[0][k] || 0)), h2 = [0, 1, 2].map((k) => pb[k] + (+op.h[1][k] || 0));
    const n = op.how === "plane" && Array.isArray(op.fn) ? v3u(op.fn) : null;
    if (n) { const fl = (q) => { const d = v3d(v3s(q, pa), n); return v3s(q, v3m(n, d)); }; h1 = fl(h1); h2 = fl(h2); }
    return [h1, h2];
  }
  /** edges into one closed wire, end to end (OpenCascade lists a face's edges in no order - MakeWire DROPS one that does not join on) */
  function chainWire(R, list) {
    const ends = (x) => [tup3(x.startPoint), tup3(x.endPoint)], left = list.slice(), out = [left.shift()];
    let tip = ends(out[0]), head = tip[0], cur = tip[1];
    while (left.length) {
      const i = left.findIndex((x) => { const [s, t] = ends(x); return nearP(s, cur, 1e-6) || nearP(t, cur, 1e-6); });
      if (i < 0) throw new Error("a face's edges do not join up");
      const [x] = left.splice(i, 1), [s, t] = ends(x); out.push(x); cur = nearP(s, cur, 1e-6) ? t : s;
    }
    if (!nearP(head, cur, 1e-6)) throw new Error("a face's edges do not close");
    const w = R.assembleWire(out); if (w.edges.length !== list.length) throw new Error("a face's outline did not join up");
    return w;
  }
  function edgeCurve(R, body, op) {
    const { e: E, pa, pb } = curvedEdgeOf(R, body, op.ref), [h1, h2] = curveHandles(op, pa, pb);
    if (nearP(pa, pb, 1e-9)) throw new Error("a closed edge (a circle) cannot be curved - pick a straight one");
    const cur = R.makeBezierCurve([pa, h1, h2, pb]), out = []; let n = 0;
    for (const f of body.faces) {
      const ow = f.clone().outerWire(), es = ow.edges, inner = f.clone().innerWires();
      const inOuter = es.some((x) => x.isSame(E)), inHole = inner.some((w) => w.edges.some((x) => x.isSame(E)));
      if (!inOuter && !inHole) { out.push(f); continue; }
      n++;
      const swap = (list) => list.map((x) => (x.isSame(E) ? cur.clone() : x.clone()));
      const wire = chainWire(R, swap(es)), holes = inner.map((w) => (inHole && w.edges.some((x) => x.isSame(E)) ? chainWire(R, swap(w.edges)) : w));
      const pts = []; swap(es).concat(...holes.map((w) => w.edges)).forEach((x) => { for (let i = 0; i < 8; i++) pts.push(tup3(x.pointAt(i / 8))); });
      if (offPlane(pts) < 1e-6) { out.push(R.makeFace(wire, holes)); continue; }
      if (inHole || holes.length) throw new Error("a face with a hole cannot bend to the curve - keep the curve flat in that face (📐)");
      const touches = (x, p) => nearP(tup3(x.startPoint), p, 1e-6) || nearP(tup3(x.endPoint), p, 1e-6);
      const rest = es.filter((x) => !x.isSame(E)), sa = rest.find((x) => touches(x, pa)), sb = rest.find((x) => x !== sa && touches(x, pb)), far = rest.find((x) => x !== sa && x !== sb);
      if (es.length === 4 && sa && sb && far && straightEdge(sa) && straightEdge(sb)) {        // a bent quad: the straight lines from the curve to its far side
        const other = (x, p) => (nearP(tup3(x.startPoint), p, 1e-6) ? tup3(x.endPoint) : tup3(x.startPoint)), oa = other(sa, pa), ob = other(sb, pb);
        const farE = straightEdge(far) ? R.makeLine(oa, ob) : far.clone();
        const oc = R.getOC(), ts = new oc.BRepOffsetAPI_ThruSections(false, true, 1e-6);
        try { ts.AddWire(R.assembleWire([cur.clone()]).wrapped); ts.AddWire(R.assembleWire([farE]).wrapped); ts.Build(); const fs = R.cast(ts.Shape()).faces; if (fs.length === 1) { out.push(fs[0]); continue; } }
        catch (x) { /* a filling below */ } finally { ts.delete(); }
      }
      try { out.push(R.makeNonPlanarFace(wire)); } catch (x) { throw new Error("the face beside the edge could not follow the curve - try 📐 flat in a face, or a smaller bend"); }
    }
    if (n !== 2) throw new Error(n < 2 ? "that edge is not between two faces of the solid" : "that edge is shared by more than two faces");
    let sol; try { sol = R.makeSolid(out); } catch (x) { throw new Error("the curved faces did not close into a solid - a smaller bend?"); }
    const oc = R.getOC(), an = new oc.BRepCheck_Analyzer(sol.wrapped, true, false), ok = an.IsValid(); an.delete();
    if (!ok || !(R.measureVolume(sol) > 0)) throw new Error("the curve runs into the solid - pull its handles in (or the other way)");
    return sol;
  }
  /* ---- 3.215.0: ⬍ FACEOFFSET - picked faces moved out / in along their normals by dist, the faces round them following (Tim: "add
     a tool to offset the selected face"). op = {refs [{p, n}], dist} (the body's space, mm). A FLAT face: each of its corners
     slides along its own side edge (the one edge there that is not the face's) until it reaches the offset plane - so a slanted
     neighbour stays in its plane and is extended / shortened (not a straight-walled block like ⇧ Push/Pull) - then moveCorners.
     A ROUND face (a cylinder - a hole's wall, a post): its radius changes by dist (out of the material = bigger post / smaller
     hole) - the ring between the two radii over the face's height and turn is added (out) or cut (in). Anything else, or a
     corner without one straight side edge, is refused in words. Checked: BRepCheck_Analyzer, the volume > 0. */
  function flatOffsetMoves(R, body, F, n, d) {
    const fe = []; const ow = F.clone().outerWire(); fe.push(...ow.edges); F.clone().innerWires().forEach((w) => fe.push(...w.edges));
    if (fe.some((e) => !straightEdge(e))) throw Object.assign(new Error("only a face with straight edges (or a round one - a cylinder) can be offset"), { round: true });
    const pts = []; fe.forEach((e) => [tup3(e.startPoint), tup3(e.endPoint)].forEach((q) => { if (!pts.some((x) => nearP(x, q, 1e-6))) pts.push(q); }));
    const side = body.edges.filter((e) => !fe.some((x) => x.isSame(e))).map((e) => ({ a: tup3(e.startPoint), b: tup3(e.endPoint), e }));
    return pts.map((q) => {
      const at = side.filter((x) => nearP(x.a, q, 1e-6) || nearP(x.b, q, 1e-6));
      if (!at.length) throw new Error("a corner of the face has no side edge to slide along");
      const dirs = at.map((x) => { if (!straightEdge(x.e)) throw new Error("a side edge of the face is round - use ⇧ Push/Pull"); return v3u(v3s(nearP(x.a, q, 1e-6) ? x.b : x.a, q)); });
      if (dirs.some((u) => Math.abs(v3d(u, dirs[0])) < 1 - 1e-6)) throw new Error("a corner of the face meets more than one side edge - use ⇧ Push/Pull there");
      const c = v3d(dirs[0], n); if (Math.abs(c) < 0.05) throw new Error("a side edge runs almost along the face - it cannot reach the offset");
      const t = d / c, x = at[0], len = Math.hypot(...v3s(x.b, x.a));
      if (t > len - 1e-6) throw new Error("the offset runs past the end of a side edge - offset it less than " + (+Math.abs(len * c).toFixed(3)));
      return { p: q, d: v3m(dirs[0], t) };
    });
  }
  /** a cylinder face: {c0, c1 (its axis' ends), dir, r, u0, u1, P(u, w)} (BRepAdaptor_Surface - delete A after) */
  function cylOf(R, F) {
    const oc = R.getOC(), A = new oc.BRepAdaptor_Surface(F.wrapped, true);
    const P = (u, w) => { const q = A.Value(u, w), o = [q.X(), q.Y(), q.Z()]; q.delete(); return o; };
    const u0 = A.FirstUParameter(), u1 = A.LastUParameter(), w0 = A.FirstVParameter(), w1 = A.LastVParameter();
    const ax = (w) => v3m(v3a(P(u0, w), P(u0 + Math.PI, w)), 0.5), c0 = ax(w0), c1 = ax(w1), h = Math.hypot(...v3s(c1, c0));
    const out = { A, P, u0, u1, w0, w1, c0, c1, h, dir: h > 1e-12 ? v3u(v3s(c1, c0)) : [0, 0, 1], r: Math.hypot(...v3s(P(u0, w0), c0)) };
    return out;
  }
  /** the ring between radius r and r + d over a cylinder face's height and turn */
  function ringOf(R, F, C, d) {
    if (!(C.h > 1e-9)) throw new Error("the round face has no height");
    const um = (C.u0 + C.u1) / 2, X0 = v3u(v3s(C.P(C.u0, C.w0), C.c0));
    let nOut = null; try { const q = F.normalAt(C.P(um, (C.w0 + C.w1) / 2)); nOut = [q.x, q.y, q.z]; } catch (e) { nOut = null; }
    const radial = v3u(v3s(C.P(um, C.w0), C.c0)), away = nOut ? v3d(nOut, radial) > 0 : true;
    const r2 = C.r + (away ? d : -d); if (!(r2 > 1e-6)) throw new Error("the round face would close up - offset it less");
    const rA = Math.min(C.r, r2), rB = Math.max(C.r, r2), span = C.u1 - C.u0;
    const sk = R.draw([rA, 0]).lineTo([rB, 0]).lineTo([rB, C.h]).lineTo([rA, C.h]).close().sketchOnPlane(new R.Plane(C.c0, X0, v3x(X0, C.dir)));
    if (span >= 2 * Math.PI - 1e-6) return sk.revolve(C.dir, { origin: C.c0 });
    const q = v3u(v3s(C.P(C.u0 + 1e-3, C.w0), C.c0)), sg = v3d(q, v3x(C.dir, X0)) >= 0 ? 1 : -1;   // which way u runs round the axis
    return sk.revolve(v3m(C.dir, sg), { origin: C.c0, angle: span * 180 / Math.PI });
  }
  /** a round face offset: its radius changed by d (out of the material = d > 0) - with every face of the same cylinder (an
      extruded circle comes as two half faces) - the rings added (out) / cut (in) */
  function roundOffset(R, body, F, d) {
    const C = cylOf(R, F), rings = [];
    try {
      const same = (G) => { if (G.geomType !== "CYLINDRE") return false; const K = cylOf(R, G); try { const w = v3s(K.c0, C.c0), off = Math.hypot(...v3s(w, v3m(C.dir, v3d(w, C.dir))));
        return Math.abs(K.r - C.r) < 1e-6 && Math.abs(Math.abs(v3d(K.dir, C.dir)) - 1) < 1e-9 && off < 1e-6; } finally { K.A.delete(); } };
      for (const G of body.faces) { if (G.isSame(F) || same(G)) { const K = G.isSame(F) ? C : cylOf(R, G); try { rings.push(ringOf(R, G, K, d)); } finally { if (K !== C) K.A.delete(); } } }
    } finally { C.A.delete(); }
    const tool = rings.reduce((a, x) => a.fuse(x));
    return d > 0 ? body.fuse(tool) : body.cut(tool);
  }
  /** every face beside F stands square to it (a plane across it, a cylinder along it) - then pushing F's own shape is its offset */
  function squareSides(R, body, F, n) {
    const fe = []; fe.push(...F.clone().outerWire().edges); F.clone().innerWires().forEach((w) => fe.push(...w.edges));
    for (const G of body.faces) {
      if (G.isSame(F)) continue;
      const ge = []; ge.push(...G.clone().outerWire().edges); G.clone().innerWires().forEach((w) => ge.push(...w.edges));
      if (!ge.some((e) => fe.some((x) => x.isSame(e)))) continue;
      if (G.geomType === "PLANE") { const q = G.normalAt(); if (Math.abs(v3d([q.x, q.y, q.z], n)) > 1e-6) return false; }
      else if (G.geomType === "CYLINDRE") { const K = cylOf(R, G); try { if (Math.abs(Math.abs(v3d(K.dir, n)) - 1) > 1e-9) return false; } finally { K.A.delete(); } }
      else return false;
    }
    return true;
  }
  /** the face a ref points at: the one the point lies on (a round face's middle normal is not the picked one), else pickedFace */
  function faceAt(R, body, ref) {
    const v = R.makeVertex(ref.p), on = [];
    for (const f of body.faces) { let d = Infinity; try { d = R.measureDistanceBetween(f, v); } catch (e) { continue; } if (d < 1e-4) on.push(f); }
    if (on.length === 1 || (on.length > 1 && on.every((f) => f.geomType !== "PLANE"))) return on[0];   // a round face split in halves: either (the offset takes its siblings)
    return pickedFace(R, body, ref);
  }
  /* ---- 3.242.0: 🗺 A DEPTH MAP ON FACES (Blender's Displace on a solid - claude/PROPOSAL-DEPTHMAP.md D1). op = {refs [{p, n}],
     map {w, h, g: base64 grey bytes (row 0 = the top)}, strength (mm, grey 1 = +strength), mid (0..1, no change), invert, smooth (px blur),
     grid (points across, 4..48), fade (the border band where the map eases to 0, a share of the face's size), spread one | each}.
     Each face is SAMPLED through its own triangle mesh (no face classifier in this build): a grid over the map's frame (the faces'
     average normal for one map across, the face's own for each), a point kept where it falls in a triangle (barycentric = on the
     face, its normal interpolated), moved along that normal by strength x (grey - mid) x the border fade; then the face is REFILLED
     (BRepOffsetAPI_MakeFilling - its own edges pinned C0, its surface as the start, the points) and the solid SEWN back. Edges stay. */
  function depthMap(m) {
    const w = Math.max(1, Math.round(+m.w || 0)), h = Math.max(1, Math.round(+m.h || 0));
    const bin = typeof atob === "function" ? atob(String(m.g || "")) : Buffer.from(String(m.g || ""), "base64").toString("binary");
    if (bin.length < w * h) throw new Error("the depth map is not readable - load it again");
    const g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = bin.charCodeAt(i) / 255;
    return { w, h, g };
  }
  function blurMap(M, r) {
    r = Math.round(+r || 0); if (r < 1) return M;
    const { w, h } = M; let a = M.g, b = new Float32Array(w * h);
    for (let pass = 0; pass < 2; pass++) {                      // a box blur twice each way ≈ a gaussian
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += a[y * w + xx]; n++; } } b[y * w + x] = s / n; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += b[yy * w + x]; n++; } } a = a === M.g ? new Float32Array(w * h) : a; a[y * w + x] = s / n; }
    }
    return { w, h, g: a };
  }
  /** the map's grey at (s, t) in 0..1 (t = 0 the bottom of the picture) - bilinear */
  function mapAt(M, s, t) {
    const x = Math.max(0, Math.min(M.w - 1, s * (M.w - 1))), y = Math.max(0, Math.min(M.h - 1, (1 - t) * (M.h - 1))), x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(M.w - 1, x0 + 1), y1 = Math.min(M.h - 1, y0 + 1), fx = x - x0, fy = y - y0, G = M.g;
    return (G[y0 * M.w + x0] * (1 - fx) + G[y0 * M.w + x1] * fx) * (1 - fy) + (G[y1 * M.w + x0] * (1 - fx) + G[y1 * M.w + x1] * fx) * fy;
  }
  /** a face as triangles {P: [[x,y,z]], N: [[nx,ny,nz]], T: [[i,j,k]]} with its normals turned out (as the picked normal) */
  function faceTris(F, ref, tol) {
    const m = F.mesh({ tolerance: tol, angularTolerance: 0.12 }), P = [], N = [], T = [];
    for (let i = 0; i < m.vertices.length; i += 3) P.push([m.vertices[i], m.vertices[i + 1], m.vertices[i + 2]]);
    for (let i = 0; i < (m.normals || []).length; i += 3) N.push([m.normals[i], m.normals[i + 1], m.normals[i + 2]]);
    for (let i = 0; i < m.triangles.length; i += 3) T.push([m.triangles[i], m.triangles[i + 1], m.triangles[i + 2]]);
    if (N.length !== P.length) { for (let i = 0; i < P.length; i++) N[i] = [0, 0, 0]; for (const [a, b, c] of T) { const n = v3x(v3s(P[b], P[a]), v3s(P[c], P[a])); for (const k of [a, b, c]) N[k] = v3a(N[k], n); } }
    let avg = [0, 0, 0]; for (const [a, b, c] of T) avg = v3a(avg, v3x(v3s(P[b], P[a]), v3s(P[c], P[a])));
    if (ref && ref.n && v3d(avg, ref.n) < 0) { for (let i = 0; i < N.length; i++) N[i] = v3m(N[i], -1); avg = v3m(avg, -1); }
    return { P, N: N.map((n) => (Math.hypot(...n) > 1e-12 ? v3u(n) : n)), T, avg };
  }
  function frameOf(n) { const z = v3u(n), a = Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], x = v3u(v3x(a, z)), y = v3x(z, x); return { x, y, z }; }
  /* ---- 3.290.0 D2: EDGES THAT MOVE (claude/PROPOSAL-DEPTHMAP.md). Every corner of a molded face moves by the map there (along the
     face's normal; a corner / an edge of two molded faces: the mean of both), every edge of a molded face is rebuilt through its
     displaced points (a B-spline), an edge of another face that ends at a moved corner follows it (a straight one stays straight,
     the move eased along it), and every face that lost an edge is REBUILT through its new edges: on its own surface when they still
     lie on it (a plane's side beside a raised top stays a plane), else re-filled (MakeFilling through all its edges - its old
     surface as the start). -> {edge(e) (the new edge or e), face(f) (the new face or null)} */
  /** a filled face that BRepCheck finds fault with, mended (ShapeFix_Face) - else as it is */
  function fixFace(R, f) {
    const oc = R.getOC(), ok = (g) => { const c = new oc.BRepCheck_Analyzer(g.wrapped, true, false), v = c.IsValid(); c.delete(); return v; };
    if (ok(f)) return f;
    const fx = new oc.ShapeFix_Face(f.wrapped); try { fx.Perform(new oc.Message_ProgressRange()); const g = R.cast(fx.Face()); return ok(g) ? g : f; } catch (e) { return f; } finally { fx.delete(); }
  }
  function rimMoves(R, body, faces, heightAt, n, span, fine) {
    const oc = R.getOC(), tolA = Math.max(1e-5, span * 2e-6);
    const normalOn = (x, p) => {                                   // the face's outward normal at p (as its picked one)
      let q = null; try { const v = x.F.normalAt(p); q = [v.x, v.y, v.z]; } catch (e) { q = null; }
      let best = 0, bd = Infinity; x.m.P.forEach((m, i) => { const d = Math.hypot(...v3s(m, p)); if (d < bd) { bd = d; best = i; } });
      const near = x.m.N[best]; if (!q || !(Math.hypot(...q) > 1e-9)) return near; q = v3u(q); return v3d(q, near) < 0 ? v3m(q, -1) : q;
    };
    const dispOf = (x, p) => v3m(normalOn(x, p), heightAt(x, p));
    const has = (F, e) => F.edges.some((g) => g.isSame(e));
    const mean = (L) => (L.length ? v3m(L.reduce((a, b) => v3a(a, b), [0, 0, 0]), 1 / L.length) : [0, 0, 0]);
    // the corners: each moved by the mean of its molded faces' moves
    const corner = new Map();
    for (const x of faces) for (const e of x.F.edges) for (const p of [tup3(e.startPoint), tup3(e.endPoint)]) { const k = pkey(p); if (!corner.has(k)) corner.set(k, { p, by: new Set() }); corner.get(k).by.add(x); }
    for (const c of corner.values()) c.d = mean([...c.by].map((x) => dispOf(x, c.p)));
    const dAt = (p) => { const c = corner.get(pkey(p)); return c ? c.d : [0, 0, 0]; };
    const fit = (pts) => { try { return R.makeBSplineApproximation(pts, { tolerance: tolA, degMax: 5, degMin: 2 }); } catch (e) { return R.makeBSplineApproximation(pts, { tolerance: tolA * 20, degMax: 8, degMin: 1 }); } };
    const edges = [];                                              // [old, new]
    for (const e of body.edges) {
      const on = faces.filter((x) => has(x.F, e)), a = tup3(e.pointAt(0)), b = tup3(e.pointAt(1)), dA = dAt(a), dB = dAt(b);   // the curve's own ends (startPoint follows a reversed edge)
      if (!on.length) {
        if (Math.hypot(...dA) < 1e-9 && Math.hypot(...dB) < 1e-9) continue;
        if (straightEdge(e)) { edges.push([e, R.makeLine(v3a(a, dA), v3a(b, dB))]); continue; }
        const k = 24, pts = []; for (let i = 0; i <= k; i++) { const u = i / k; pts.push(v3a(tup3(e.pointAt(u)), v3a(v3m(dA, 1 - u), v3m(dB, u)))); }
        edges.push([e, fit(pts)]); continue;
      }
      let k = Math.max(12, Math.min(64, 2 * n));
      if (fine > 0) { let L = 0, q = a; for (let i = 1; i <= 16; i++) { const r = tup3(e.pointAt(i / 16)); L += Math.hypot(...v3s(r, q)); q = r; } k = Math.max(12, Math.min(400, Math.ceil(L / fine))); }   // every pixel: a sample a pixel
      const pts = [], d0 = mean(on.map((x) => dispOf(x, a))), d1 = mean(on.map((x) => dispOf(x, b)));
      let any = false;
      for (let i = 0; i <= k; i++) {
        const u = i / k, p = tup3(e.pointAt(u));
        const d = v3a(mean(on.map((x) => dispOf(x, p))), v3a(v3m(v3s(dA, d0), 1 - u), v3m(v3s(dB, d1), u)));   // the corners' own moves at the ends
        if (Math.hypot(...d) > 1e-9) any = true; pts.push(v3a(p, d));
      }
      if (any) edges.push([e, fit(pts)]);
    }
    const edge = (e) => { for (const [o, nw] of edges) if (o.isSame(e)) return nw; return e; };
    const face = (f) => {
      const ow = f.clone().outerWire(), outer = ow.edges, holes = f.clone().innerWires().map((w) => w.edges);
      if (!outer.concat(...holes).some((e) => edge(e) !== e)) return null;
      const nOut = outer.map(edge), nHoles = holes.map((h) => h.map(edge));
      if (f.geomType === "PLANE") {                                // still flat in its plane? - the same plane, a real flat face
        let q = null; try { const v = f.normalAt(); q = v3u([v.x, v.y, v.z]); } catch (e) { q = null; }
        const o = tup3(outer[0].startPoint), flat = q && nOut.concat(...nHoles).every((e) => [0, 0.25, 0.5, 0.75, 1].every((u) => Math.abs(v3d(v3s(tup3(e.pointAt(u)), o), q)) < Math.max(1e-4, tolA * 5)));
        if (flat) {
          try {
            const W = (L) => { const w = chainWire(R, L); if (w.edges.length !== L.length) throw new Error("open"); return w; }, wo = W(nOut), hw = nHoles.map(W);
            if (!hw.length) return fixFace(R, R.makeFace(wo));
            const a0 = R.measureArea(R.makeFace(wo.clone()));   // each hole the other way round from the outline (its area comes off, not on)
            const ws = hw.map((w) => { const a = R.measureArea(R.makeFace(wo.clone(), [w.clone()])); return a > a0 + 1e-9 ? R.cast(w.wrapped.Reversed()) : w; });
            return fixFace(R, R.makeFace(wo, ws));
          } catch (e) { /* re-filled below */ }
        }
      }
      if (holes.length) throw new Error("a face beside it has a hole - its edges cannot follow the map there (Edges: Stay put)");
      const fill = new oc.BRepOffsetAPI_MakeFilling(3, 15, 2, false, 1e-5, 1e-4, 1e-2, 1e-1, 8, 9);
      try {
        if (f.geomType !== "PLANE") { try { fill.LoadInitSurface(f.wrapped); } catch (e) { /* from its edges */ } }
        for (const e of nOut) fill.Add(e.wrapped, oc.GeomAbs_Shape.GeomAbs_C0, true);
        fill.Build(new oc.Message_ProgressRange());
        if (!fill.IsDone()) throw new Error("a face beside it could not follow its moved edge - less Strength, or Edges: Stay put");
        return fixFace(R, R.cast(fill.Shape()));
      } finally { fill.delete(); }
    };
    return { edge, face, moved: edges.length };
  }
  /* ---- 3.291.0 D3: EVERY PIXEL (claude/PROPOSAL-DEPTHMAP.md). A flat face's new surface is a HEIGHT FIELD over its plane: one
     height per pixel of the map (the map's pixel size on the face; at most 400 x 400), interpolated exactly by a B-spline
     (GeomAPI_PointsToBSplineSurface.Interpolate(Z, X0, dX, Y0, dY) - u = X, v = Y in the face's own frame), the face then CUT OUT of
     it by its own outline and holes (BRepBuilderAPI_MakeFace(surface, wire) + ShapeFix_Face for the pcurves) and sewn back - so it
     STAYS A SOLID (booleans, fillets, STEP), only heavier. Edges stay put: the heights ease out over the Edge fade band and are 0
     within 1.5 pixels of the edges (the old edges lie on it exactly). Edges move: no fade - the moved edges are sampled ON this
     surface (rimMoves' heightAt = h). -> {S (the world surface), h(p) (the height at a point of the plane), d (the pixel size)} */
  function pixelSurface(R, x, M, heightAt, o) {
    const oc = R.getOC();
    let n0 = x.m.avg; try { const q = x.F.normalAt(); const m = [q.x, q.y, q.z]; n0 = v3d(m, n0) < 0 ? v3m(m, -1) : m; } catch (e) { /* the mesh's */ }
    n0 = v3u(n0);
    let Lx = v3s(x.fr.x, v3m(n0, v3d(x.fr.x, n0))); Lx = Math.hypot(...Lx) > 1e-6 ? v3u(Lx) : frameOf(n0).x; const Ly = v3x(n0, Lx), O = x.m.P[0];
    const loc = (p) => { const q = v3s(p, O); return [v3d(q, Lx), v3d(q, Ly)]; };
    const L2 = x.m.P.map(loc); let X0 = Infinity, X1 = -Infinity, Y0 = Infinity, Y1 = -Infinity; for (const [u, v] of L2) { X0 = Math.min(X0, u); X1 = Math.max(X1, u); Y0 = Math.min(Y0, v); Y1 = Math.max(Y1, v); }
    const [s0, s1, t0, t1] = x.box, ws = (s1 - s0) / Math.max(1, M.w - 1), wt = (t1 - t0) / Math.max(1, M.h - 1);
    let d = Math.min(ws, wt); d = Math.max(d, (X1 - X0) / 127, (Y1 - Y0) / 127, 1e-6); d = Math.min(d, Math.max(X1 - X0, Y1 - Y0) / 8);   // ≤ 128 pixels across a face: a 256² surface took 30 s+ to DRAW (BRepMesh) on a smooth map
    const mg = 2 * d; X0 -= mg; Y0 -= mg; X1 += mg; Y1 += mg;
    const NX = Math.max(4, Math.ceil((X1 - X0) / d) + 1), NY = Math.max(4, Math.ceil((Y1 - Y0) / d) + 1);
    // the border (mesh edges used by one triangle) in the plane's frame, for the fade / the still edges
    const cnt = new Map(); for (const [a, b, c] of x.m.T) for (const [i, j] of [[a, b], [b, c], [c, a]]) { const k = i < j ? i + "," + j : j + "," + i; cnt.set(k, (cnt.get(k) || 0) + 1); }
    const rim = [...cnt].filter(([, c]) => c === 1).map(([k]) => k.split(",").map((i) => L2[+i]));
    const band = o.fadeK * Math.min(X1 - X0 - 2 * mg, Y1 - Y0 - 2 * mg);   // the face's smaller size (the margins off)
    const segD = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-18, u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)); return Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy); };
    const Z = new oc.NCollection_Array2_double(1, NX, 1, NY);
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const X = X0 + i * d, Y = Y0 + j * d, p = v3a(O, v3a(v3m(Lx, X), v3m(Ly, Y)));
      let h = heightAt(x, p);
      if (!o.move) { let dm = Infinity; for (const [a, b] of rim) { const v = segD([X, Y], a, b); if (v < dm) dm = v; } if (dm < 1.5 * d) h = 0; else if (band > 1e-12) { const f = Math.min(1, dm / band); h *= f * f * (3 - 2 * f); } }
      Z.SetValue(i + 1, j + 1, h);
    }
    const bs = new oc.GeomAPI_PointsToBSplineSurface();
    try { bs.Interpolate(Z, X0, d, Y0, d); } catch (e) { Z.delete(); bs.delete(); throw new Error("the depth map's surface did not build - a smaller map or Detail ▸ Smooth solid"); }
    if (!bs.IsDone()) { Z.delete(); bs.delete(); throw new Error("the depth map's surface did not build - a smaller map or Detail ▸ Smooth solid"); }
    const SL = bs.Surface(); Z.delete();
    // the surface laid on the face: its own frame (O, n0, Lx) -> the world
    const ax = new oc.gp_Ax3(new oc.gp_Pnt(O[0], O[1], O[2]), new oc.gp_Dir(n0[0], n0[1], n0[2]), new oc.gp_Dir(Lx[0], Lx[1], Lx[2])), tr = new oc.gp_Trsf(); tr.SetTransformation(ax); tr.Invert();
    const mf = new oc.BRepBuilderAPI_MakeFace(SL, 1e-6), xf = new oc.BRepBuilderAPI_Transform(mf.Face(), tr, true), FW = R.cast(xf.Shape());
    const S = oc.BRep_Tool.Surface(FW.wrapped); mf.delete(); xf.delete(); ax.delete(); tr.delete();
    const SLv = SL.get ? SL.get() : SL;
    const h = (p) => { const [u, v] = loc(p), q = SLv.Value(u, v), z = q.Z(); q.delete(); return z; };
    return { S, h, d, bs, n0 };
  }
  /** an every-pixel face: the height field cut out by the face's outline and holes (moved ones when its edges move) */
  function pixelFace(R, x, rimMap) {
    const oc = R.getOC();
    const outerE = x.F.clone().outerWire().edges, holesE = x.F.clone().innerWires().map((w) => w.edges);
    const W = (L) => { const w = chainWire(R, rimMap ? L.map((e) => rimMap.edge(e)) : L); if (w.edges.length !== L.length) throw new Error("the face's outline did not join up"); return w; };
    const make = (wo, hs) => {
      const mf = new oc.BRepBuilderAPI_MakeFace(x.det.S, wo.wrapped, true); for (const h of hs) mf.Add(h.wrapped);
      if (!mf.IsDone()) { mf.delete(); throw new Error("the depth map's surface could not be cut to the face"); }
      const f = mf.Face(); mf.delete(); const fx = new oc.ShapeFix_Face(f); try { fx.Perform(new oc.Message_ProgressRange()); return R.cast(fx.Face()); } finally { fx.delete(); }
    };
    const rev = (w) => R.cast(w.wrapped.Reversed());
    let wo = W(outerE), f = make(wo, []), a0 = R.measureArea(f);
    if (a0 < 0) { wo = rev(wo); f = make(wo, []); a0 = R.measureArea(f); }   // the outline the surface's way round
    const hs = holesE.map((L) => { const w = W(L), a = R.measureArea(make(wo, [w])); return a > a0 + 1e-9 ? rev(w) : w; });   // holes the other way
    if (hs.length) f = make(wo, hs);
    const c = new oc.BRepCheck_Analyzer(f.wrapped, true, false), ok = c.IsValid(); c.delete();
    if (!ok) throw new Error("the depth map's surface could not be cut to the face - more Smooth, or Detail ▸ Smooth solid");
    return f;
  }
  function displaceFaces(R, body, op) {
    const oc = R.getOC();
    if (!(Math.abs(+op.strength) > 1e-9)) throw new Error("the strength is 0");
    if (!op.refs || !op.refs.length) throw new Error("no faces picked");
    let M = depthMap(op.map || {}); M = blurMap(M, op.smooth);
    const n = Math.max(4, Math.min(48, Math.round(+op.grid || 20))), mid = Number.isFinite(+op.mid) ? +op.mid : 0.5, fadeK = Math.max(0, Math.min(0.5, op.fade == null ? 0.08 : +op.fade));
    const bb = body.boundingBox.bounds, span = Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) || 1;
    const faces = op.refs.map((ref) => { const F = faceAt(R, body, ref); if (!F) throw new Error("a picked face is gone (an earlier feature changed it)"); return { F, ref }; });
    const pixel = op.detail === "pixel";                                // 3.291.0 D3: every pixel - a height-field surface (pixelSurface)
    for (const x of faces) {
      const outer = x.F.clone().outerWire().edges.length, all = x.F.edges.length;   // outerWire() deletes its face (3.170 lesson) - a clone's
      if (pixel && x.F.geomType !== "PLANE") throw new Error("Detail: Every pixel works on flat faces - a curved face: Detail ▸ Smooth solid");
      if (outer !== all && !pixel) throw new Error("a face with holes in it is molded with Detail ▸ Every pixel (Smooth solid fills one outline)");
      if (op.rim === "move" && x.F.geomType !== "PLANE") throw new Error("Edges: Move too works on flat faces - a curved face keeps its edges (Edges: Stay put)");   // 3.290.0
      x.m = faceTris(x.F, x.ref, Math.min(0.05 * span, Math.max(0.002 * span, 0.01)));
    }
    // the map's frame(s)
    const groups = op.spread === "each" ? faces.map((x) => [x]) : [faces];
    for (const gp of groups) {
      let nz = [0, 0, 0]; for (const x of gp) nz = v3a(nz, x.m.avg); const fr = frameOf(Math.hypot(...nz) > 1e-12 ? nz : (gp[0].ref.n || [0, 0, 1]));
      let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
      for (const x of gp) { x.st = x.m.P.map((p) => [v3d(p, fr.x), v3d(p, fr.y)]); for (const [s, t] of x.st) { s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); } }
      for (const x of gp) Object.assign(x, { box: [s0, s1, t0, t1], fr });
    }
    const made = new Map(), move = op.rim === "move";
    /** the map's height at a point of face x (its grey under the point in the face's frame) */
    const heightAt = (x, p) => { const [s0, s1, t0, t1] = x.box; let gv = mapAt(M, (v3d(p, x.fr.x) - s0) / Math.max(1e-9, s1 - s0), (v3d(p, x.fr.y) - t0) / Math.max(1e-9, t1 - t0)); if (op.invert) gv = 1 - gv; return (+op.strength) * (gv - mid); };
    if (pixel) for (const x of faces) x.det = pixelSurface(R, x, M, heightAt, { move, fadeK });
    const hAt = pixel ? (x, p) => x.det.h(p) : heightAt;                 // every pixel: the moved edges sampled ON its surface
    const rimMap = move ? rimMoves(R, body, faces, hAt, n, span, pixel ? Math.min(...faces.map((x) => x.det.d)) : 0) : null;   // 3.290.0 D2: the edges move with the map
    for (const x of faces) {
      if (pixel) { made.set(x.F, pixelFace(R, x, rimMap)); continue; }
      const { P, N, T } = x.m, st = x.st, [s0, s1, t0, t1] = x.box, ws = Math.max(1e-9, s1 - s0), wt = Math.max(1e-9, t1 - t0);
      // the face's own size in the frame + its border (edges used by one triangle), for the fade
      let fs0 = Infinity, fs1 = -Infinity, ft0 = Infinity, ft1 = -Infinity; for (const [s, t] of st) { fs0 = Math.min(fs0, s); fs1 = Math.max(fs1, s); ft0 = Math.min(ft0, t); ft1 = Math.max(ft1, t); }
      const cnt = new Map(); for (const [a, b, c] of T) for (const [i, j] of [[a, b], [b, c], [c, a]]) { const k = i < j ? i + "," + j : j + "," + i; cnt.set(k, (cnt.get(k) || 0) + 1); }
      const rim = [...cnt].filter(([, c]) => c === 1).map(([k]) => k.split(",").map(Number));
      const band = fadeK * Math.min(fs1 - fs0, ft1 - ft0);
      const segD = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-18, u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)); return Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy); };
      const fill = new oc.BRepOffsetAPI_MakeFilling(3, 15, 2, false, 1e-5, 1e-4, 1e-2, 1e-1, 8, 9);
      try { if (x.F.geomType !== "PLANE") fill.LoadInitSurface(x.F.wrapped); } catch (e) { /* a plane needs none */ }
      for (const e of x.F.edges) fill.Add((rimMap ? rimMap.edge(e) : e).wrapped, oc.GeomAbs_Shape.GeomAbs_C0, true);
      let pts = 0, moved = 0;
      const gs = Math.max(2, Math.round(n * (fs1 - fs0) / Math.max(fs1 - fs0, ft1 - ft0))), gt = Math.max(2, Math.round(n * (ft1 - ft0) / Math.max(fs1 - fs0, ft1 - ft0)));
      for (let i = 0; i < gs; i++) for (let j = 0; j < gt; j++) {
        const q = [fs0 + (fs1 - fs0) * (i + 0.5) / gs, ft0 + (ft1 - ft0) * (j + 0.5) / gt];
        let hit = null;
        for (const [a, b, c] of T) {
          const A = st[a], B = st[b], C = st[c], d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(d) < 1e-18) continue;
          const l1 = ((B[1] - C[1]) * (q[0] - C[0]) + (C[0] - B[0]) * (q[1] - C[1])) / d, l2 = ((C[1] - A[1]) * (q[0] - C[0]) + (A[0] - C[0]) * (q[1] - C[1])) / d, l3 = 1 - l1 - l2;
          if (l1 >= -1e-9 && l2 >= -1e-9 && l3 >= -1e-9) { hit = { p: v3a(v3a(v3m(P[a], l1), v3m(P[b], l2)), v3m(P[c], l3)), nn: v3u(v3a(v3a(v3m(N[a], l1), v3m(N[b], l2)), v3m(N[c], l3))) }; break; }
        }
        if (!hit) continue;
        let dmin = Infinity; for (const [a, b] of rim) dmin = Math.min(dmin, segD(q, st[a], st[b]));
        if (dmin < 1e-6 * span) continue;                                  // on the border: the edges hold it
        const f = band > 1e-12 && !move ? Math.min(1, dmin / band) : 1, ease = f * f * (3 - 2 * f);   // edges that move: no fade
        let gv = mapAt(M, (q[0] - s0) / ws, (q[1] - t0) / wt); if (op.invert) gv = 1 - gv;
        const hgt = (+op.strength) * (gv - mid) * ease;
        const p = v3a(hit.p, v3m(hit.nn, hgt));
        fill.Add(new oc.gp_Pnt(p[0], p[1], p[2])); pts++; if (Math.abs(hgt) > 1e-6) moved++;
      }
      if (!pts) { fill.delete(); throw new Error("the face is too small for the depth map's points - more Points, or a bigger face"); }
      fill.Build(new oc.Message_ProgressRange());
      if (!fill.IsDone()) { fill.delete(); throw new Error("the face could not follow the depth map - less Strength, more Smooth, or fewer Points"); }
      let nf = R.cast(fill.Shape()); fill.delete();
      if (rimMap) nf = fixFace(R, nf);
      made.set(x.F, nf);
    }
    if (rimMap) for (const f of body.faces) { if ([...made.keys()].some((F) => f.wrapped.IsSame(F.wrapped))) continue; const nf = rimMap.face(f); if (nf) made.set(f, nf); }   // the faces beside it, re-filled
    const sw = new oc.BRepBuilderAPI_Sewing(Math.max(rimMap ? 2e-3 : pixel ? 5e-4 : 1e-4, span * 1e-5), true, true, true, false);
    for (const f of body.faces) { let rep = null; for (const [F, nf] of made) if (f.wrapped.IsSame(F.wrapped)) rep = nf; sw.Add((rep || f).wrapped); }
    sw.Perform(new oc.Message_ProgressRange());
    const fx = new oc.ShapeFix_Solid(); let out;
    try { out = R.cast(fx.SolidFromShell(oc.TopoDS.Shell(sw.SewedShape()))); } catch (e) { sw.delete(); fx.delete(); throw new Error("the molded face did not close up with the rest - more Smooth or less Strength"); }
    sw.delete(); fx.delete();
    const chk = new oc.BRepCheck_Analyzer(out.wrapped, true, false), ok = chk.IsValid(); chk.delete();
    if (!ok || !(R.measureVolume(out) > 0)) throw new Error("the molded solid is not closed - more Smooth or less Strength");
    return out;
  }
  function faceOffset(R, body, op) {
    if (!(Math.abs(op.dist) > 1e-9)) throw new Error("the offset is 0");
    for (const ref of op.refs || []) {
      const F = faceAt(R, body, ref); if (!F) throw new Error("a picked face is gone (an earlier feature changed it)");
      const t = F.geomType;
      if (t === "PLANE") {
        let n = ref.n || [0, 0, 1]; try { const q = F.normalAt(); const m = [q.x, q.y, q.z]; n = v3d(m, n) < 0 ? v3m(m, -1) : m; } catch (e) { /* as picked */ }
        n = v3u(n);
        let mv = null, why = null; try { mv = flatOffsetMoves(R, body, F, n, op.dist); } catch (e) { why = e; }
        if (mv) body = moveCorners(R, body, mv);
        else if (why && why.round && squareSides(R, body, F, n)) { const s0 = prism(R, F, v3m(n, op.dist)); body = op.dist > 0 ? body.fuse(s0) : body.cut(s0); }   // round edges (a hole in it), but square sides: its own shape pushed = the offset
        else throw why;
      } else if (t === "CYLINDRE") body = roundOffset(R, body, F, op.dist);
      else throw new Error("only flat faces and round (cylinder) faces can be offset - this one is " + String(t).toLowerCase().replace(/_/g, " "));
    }
    const oc = R.getOC(), an = new oc.BRepCheck_Analyzer(body.wrapped, true, false), ok = an.IsValid(); an.delete();
    if (!ok || !(R.measureVolume(body) > 0)) throw new Error("the offset makes the solid cross itself - offset it less");
    return body;
  }
  /** the analytic surface of the face nearest p: {kind: sphere | cylinder | cone | plane | other, prm, type} (read off
      the face's own parameters: two circles of it at u 0 / π) */
  function surfaceAt(R, body, p, reach) {
    // the face nearest p - or, within reach of it, the BIGGEST face: a decal follows the main surface (a golf ball's, not the
    // dimple under the click)
    const v = R.makeVertex(p), near = [];
    for (const f of body.faces) { let d = Infinity; try { d = R.measureDistanceBetween(f, v); } catch (e) { continue; } near.push({ f, d }); }
    if (!near.length) return { kind: "other", type: "none" };
    near.sort((a, b) => a.d - b.d);
    let best = near[0].f;
    if (reach > 0) { let ba = -1; for (const x of near) { if (x.d > near[0].d + reach) break; let a = 0; try { a = R.measureArea(x.f); } catch (e) { a = 0; } if (a > ba) { ba = a; best = x.f; } } }
    return faceKind(R, best);
  }
  /** a face's analytic surface: {kind, type, prm} - sphere {c, r} / cylinder {o, a, r} / cone {v (apex), a (toward the wide end), al} */
  function faceKind(R, face) {
    const t = face.geomType, oc = R.getOC();
    if (t === "PLANE") return { kind: "plane", type: t };
    if (t !== "SPHERE" && t !== "CYLINDRE" && t !== "CONE") return { kind: "other", type: t };
    const A = new oc.BRepAdaptor_Surface(face.wrapped, true);
    try {
      const P = (u, w) => { const q = A.Value(u, w), o = [q.X(), q.Y(), q.Z()]; q.delete(); return o; };
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (t === "SPHERE") { const a = P(0, 0), b = P(Math.PI, 0); return { kind: "sphere", type: t, prm: { c: mid(a, b), r: dist(a, b) / 2 } }; }
      let w0 = A.FirstVParameter(), w1 = A.LastVParameter(); if (!Number.isFinite(w0) || !Number.isFinite(w1) || Math.abs(w1 - w0) < 1e-9) { w0 = 0; w1 = 1; }
      const ca = mid(P(0, w0), P(Math.PI, w0)), cb = mid(P(0, w1), P(Math.PI, w1)), ra = dist(P(0, w0), P(Math.PI, w0)) / 2, rb = dist(P(0, w1), P(Math.PI, w1)) / 2, L = dist(ca, cb);
      if (!(L > 1e-9)) return { kind: "other", type: t };
      const ax = [0, 1, 2].map((i) => (cb[i] - ca[i]) / L);
      if (t === "CYLINDRE" || Math.abs(rb - ra) < L * 1e-9) return { kind: "cylinder", type: t, prm: { o: ca, a: ax, r: ra } };
      const aw = rb > ra ? ax : ax.map((x) => -x), tn = Math.abs(rb - ra) / L, apex = [0, 1, 2].map((i) => ca[i] - aw[i] * (ra / tn));
      return { kind: "cone", type: t, prm: { v: apex, a: aw, al: Math.atan(tn) } };
    } finally { A.delete(); }
  }
  /** op {profiles (the plane's mm), at {o, x, n}, how project | wrap} -> {edges (the curves), fences [one sheet a loop], kind,
      note, lo, hi} */
  function surfSketch(R, body, op) {
    const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null), oc = R.getOC();
    const loops = []; (op.profiles || []).forEach((pr) => [pr.outer].concat(pr.holes || []).forEach((l) => { if (l && l.length) loops.push(l); }));
    // 3.179.0: + its OPEN lines (polylines) - laid the same way, their curves shown, a 〰 pipe's path
    const nClosed = loops.length; (op.paths || []).forEach((pl) => { if (pl.length > 1) loops.push(pl.slice(1).map((b, i) => ({ k: "L", a: pl[i], b }))); });
    if (!loops.length) throw new Error("the sketch has no shape or line");
    const bb = body.boundingBox.bounds, diag = Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) || 1;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; loops.forEach((l) => B3.segPoly(l).concat(l.filter((g) => g.b).map((g) => g.b)).forEach((q) => {   // + each piece's end: an open line's segPoly lists only starts (its size was 0)
      x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }));
    const span = Math.max(x1 - x0, y1 - y0, 1e-3), F = B3.layFrame(op.at);
    let kind = "plane", prm = null, note = null;
    const straightUse = op.use === "boss" || op.use === "pocket" || op.use === "cut";   // 3.178.0: these go straight along the plane's normal - laid by Project
    if (op.how === "wrap" && straightUse) note = "a boss / pocket / cut goes straight along the sketch plane's normal, so the drawing is projected";
    else if (op.how === "wrap") {
      const sa = surfaceAt(R, body, op.at.o, span * 0.25);
      if (sa.kind === "sphere" || sa.kind === "cylinder" || sa.kind === "cone") { kind = sa.kind; prm = sa.prm; }
      else if (sa.kind !== "plane") note = "Wrap is exact on spheres, cylinders and cones - this face is free-form, so the sketch was projected";
    }
    const map = B3.layMap(kind, prm, op.at), step = Math.max(span / 160, 1e-3);
    // the band is found on a coarse drawing of the solid (a ray index: 400 points × 90 000 triangles took 1.3 s one by one)
    const tol = Math.min(0.05, Math.max(0.002, span * 0.002)), M = body.mesh({ tolerance: Math.max(tol, span * 0.004), angularTolerance: 0.2 });
    const samp = loops.map((l) => l.map((g) => B3.segPts(g, step).map((q) => map(q[0], q[1]))));   // each piece on its own: a wrapped corner stays sharp
    // 3.177.0: an emboss / deboss - the band reaches its height above / its depth below the surface (refused when the solid is
    // thinner than the depth there, or something of it is nearer above than the height)
    const up = op.use === "emboss" || op.use === "boss", dn = op.use === "deboss" || op.use === "pocket";   // 3.178.0: + ⬆ boss / ⬇ pocket
    const hh = up || dn ? +op.height || 0 : 0, ext = { up: up ? hh : 0, down: dn ? hh : 0 };
    // + points INSIDE the drawing (a grid of 10 across): the surface under its middle counts too (a flat floor / top, a deboss
    // deeper than the solid is thick there)
    const inner = [], gs = span / 10; for (let x = x0 + gs / 2; x < x1; x += gs) for (let y = y0 + gs / 2; y < y1; y += gs) if (B3.inProfiles(op.profiles, [x, y])) inner.push(map(x, y));
    if (straightUse) inner.push(map(0, 0));                            // the touch point too (a dome's top)
    const allPts = [].concat(...samp.map((L) => [].concat(...L))).concat(inner);
    const bnd = B3.layBounds(B3.rayIndex(M), allPts, diag * 2 + 10, Math.max(span * 0.05, tol * 20, hh * 0.25), ext);
    // 3.178.0: a boss's top / a pocket's floor hang off the HIGHEST / LOWEST point under the drawing - found on the coarse mesh, then
    // exactly on the solid: a line down that point's normal cut with it (the mesh sat ~0.15 mm low: 3 % of a boss)
    if (straightUse && bnd.hF && bnd.hF.length === allPts.length) {
      const exact = (i) => {
        const q = allPts[i], h0 = bnd.hF[i], e = Math.max(tol * 40, span * 0.02), a = [0, 1, 2].map((k) => q.p[k] + q.n[k] * (h0 + e)), b = [0, 1, 2].map((k) => q.p[k] + q.n[k] * (h0 - e));
        // the part of the line inside the solid: its ends (but the line's own two) are where it crosses the surface
        try { const inside = body.clone().intersect(R.makeLine(a, b)); let best = h0, bd = Infinity; for (const ed of (inside.edges || [])) for (const pt of [ed.startPoint, ed.endPoint]) { const hv = (pt.x - q.p[0]) * q.n[0] + (pt.y - q.p[1]) * q.n[1] + (pt.z - q.p[2]) * q.n[2]; if (Math.abs(Math.abs(hv - h0) - e) < e * 1e-6) continue; if (Math.abs(hv - h0) < bd) { bd = Math.abs(hv - h0); best = hv; } } return best; } catch (err) { return h0; }
      };
      let iMax = 0, iMin = 0; bnd.hF.forEach((v, i) => { if (v > bnd.hF[iMax]) iMax = i; if (v < bnd.hF[iMin]) iMin = i; });
      bnd.maxF = exact(iMax); bnd.minF = exact(iMin);
    }
    const fences = loops.map((l, i) => {
      if (kind === "plane") {
        const at3 = (p) => [0, 1, 2].map((k) => F.o[k] + F.n[k] * bnd.hi + F.X[k] * p[0] + F.Y[k] * p[1]);
        const w = i >= nClosed ? R.assembleWire(l.map((g) => R.makeLine(at3(g.a), at3(g.b)))) : planeWire(R, l, F, bnd.hi);   // an open line: its own wire
        return prism(R, w, F.n.map((x) => -x * (bnd.hi - bnd.lo)));
      }
      const ring = (h) => R.assembleWire(samp[i].map((S) => { const P = S.map((q) => [0, 1, 2].map((k) => q.p[k] + q.n[k] * h)); return P.length < 3 ? R.makeLine(P[0], P[P.length - 1]) : R.makeBSplineApproximation(P, { tolerance: tol / 4, degMax: 3, degMin: 1 }); }));
      return R.loft([ring(bnd.hi), ring(bnd.lo)], { ruled: true }, true);
    });
    const fence = R.makeCompound(fences.map((f) => f.clone())), sec = new oc.BRepAlgoAPI_Section(body.wrapped, fence.wrapped, true);
    let edges; try { edges = R.cast(sec.Shape()); } finally { sec.delete(); }
    if (!edges || !edges.edges || !edges.edges.length) throw new Error("the sketch did not reach the surface");
    // the closed loops' fences (an emboss / boss … splits by them) apart from the open lines' (a pipe's path)
    return { edges, fences: fences.slice(0, nClosed), openFences: fences.slice(nClosed), kind, prm, map, note, lo: bnd.lo, hi: bnd.hi, minF: bnd.minF, maxF: bnd.maxF, span, tol, diag, step };
  }
  /** 3.177.0: ⧈ EMBOSS / ▣ DEBOSS a surface sketch (op.use, op.height, op.flat) -> {body, t (its material), mode}:
      conformal (the golf-ball case - its top is the surface moved out by the height, so it keeps the dimples; its sides are the
      fences): the solid near the sketch (clipped by a box round the fences) offset by ±height, the layer between the two split by
      the fences, the pieces whose points map INSIDE the drawing (layInv + the band) kept - fused on / cut out.
      flat: the drawing on the tangent plane, a prism from below the surface up to the plane at the height (or from the plane at
      the depth up past the surface). */
  function surfMaterial(R, body, op, sk) {
    const B3 = root.Body3D || (typeof require === "function" ? require("./body3d.js") : null), oc = R.getOC(), h = +op.height || 0, emb = op.use === "emboss" || op.use === "boss" || (op.use === "path" && op.place !== "groove"), F = B3.layFrame(op.at);
    const r2 = (x) => Math.round(x * 100) / 100;
    let T = null;
    // 3.178.0: STRAIGHT ones - the drawing's prism along the sketch plane's normal: ⬆ boss - from below the surface to a flat top
    // the height above its HIGHEST point under the drawing (that tall everywhere); ⬇ pocket - from above the surface to a flat floor
    // the depth below its LOWEST point; ⌧ cut through - right through the solid both ways
    // 3.179.0: 〰 a PIPE along each open line laid on the surface - its points found on the solid (a fine mesh, down each point's
    // normal, the surface nearest it), the centre on the surface (half / groove) or a radius out along its normal (on); the
    // engine's own 3D sweep (sweep3Of) round it; fused (on / half) or cut (groove)
    if (op.use === "path") {
      const r = (+op.dia || 0) / 2; if (!(r > 0)) throw new Error("the diameter must be more than 0");
      if (!(op.paths || []).length) throw new Error("draw an open line (╱) on it for the pipe's path");
      const fine = B3.rayIndex(body.mesh({ tolerance: Math.min(sk.tol, r * 0.05), angularTolerance: 0.1 })), big = (sk.diag || 1000) * 2 + 10, off = op.place === "on" ? r * 0.8 : 0;   // on = sitting on it, a fifth sunk (a pipe that only TOUCHES the surface is a line contact - booleans fail)
      const pipes = op.paths.map((pl, pi) => {
        const pts = [];
        for (let i = 0; i + 1 < pl.length; i++) for (const q of B3.segPts({ k: "L", a: pl[i], b: pl[i + 1] }, Math.max(r * 0.5, sk.step))) {
          const m = sk.map(q[0], q[1]), H = fine.hits([0, 1, 2].map((k) => m.p[k] + m.n[k] * big), m.n.map((x) => -x));
          let best = null; for (const hh of H) { const ht = big - hh.t; if (hh.s < 0 && (!best || Math.abs(ht) < Math.abs(best.ht))) best = { ht, n: hh.n }; }
          if (!best) throw new Error("line " + (pi + 1) + " runs off the solid - draw it on the surface");
          const sp = [0, 1, 2].map((k) => m.p[k] + m.n[k] * best.ht);
          if (!pts.length || Math.hypot(...sp.map((x, k) => x - pts[pts.length - 1].sp[k])) > r * 0.25) pts.push({ sp, n: best.n });
        }
        if (pts.length < 2) throw new Error("line " + (pi + 1) + " is too short for a pipe ⌀ " + r2(2 * r) + " mm");
        // a node about every diameter (a smooth curve through them - smoothPath), the ends kept - each moved onto the TRUE surface (the
        // mesh's chords sat inside a curve: 2 % of a half-sunk pipe), then out by off along the surface's normal
        let sel = [pts[0]], acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(...pts[i].sp.map((x, k) => x - pts[i - 1].sp[k])); if (acc >= 2 * r || i === pts.length - 1) { sel.push(pts[i]); acc = 0; } }
        const keep = sel.map((q) => { const dh = crossing(R, body, q.sp, q.n, Math.max(sk.tol * 40, r)); return [0, 1, 2].map((k) => q.sp[k] + q.n[k] * (dh + off)); });
        const path3 = { nodes: keep.length > 2 ? B3.smoothPath(keep.map((p) => ({ p })), false) : keep.map((p) => ({ p })), closed: false }, st = B3.sweepStations(path3, F.X, {});
        if (st.length < 2) throw new Error("line " + (pi + 1) + " is too short");
        return sweep3Of(R, { path3, stations: st, keys: B3.sweepKeys(st, 0), profile: { outer: [{ k: "C", c: [0, 0], r }], holes: [] } });
      });
      T = pipes.reduce((a, b) => (a ? a.fuse(b) : b), null);
    }
    const straight = op.use === "boss" || op.use === "pocket" || op.use === "cut";
    const prismZ = (z0, z1) => (op.profiles || []).map((pr) => prism(R, R.makeFace(planeWire(R, pr.outer, F, z0), (pr.holes || []).map((hl) => planeWire(R, hl, F, z0))), F.n.map((x) => x * (z1 - z0)))).reduce((a, b) => (a ? a.fuse(b) : b), null);
    if (op.use === "path") { /* T made above */ }
    else if (straight) {
      const big = (sk.diag || 1000) * 2 + 10;
      T = op.use === "boss" ? prismZ(sk.lo, sk.maxF + h) : op.use === "pocket" ? prismZ(sk.minF - h, sk.hi) : prismZ(-big, big);
    } else if (op.flat) {
      const z0 = emb ? sk.lo : -h, z1 = emb ? h : sk.hi;
      if (!(z1 - z0 > 1e-6)) throw new Error(emb ? "the surface under the sketch is higher than the flat top - raise it more" : "the flat floor is above the surface - sink it more");
      T = (op.profiles || []).map((pr) => prism(R, R.makeFace(planeWire(R, pr.outer, F, z0), (pr.holes || []).map((hl) => planeWire(R, hl, F, z0))), F.n.map((x) => x * (z1 - z0)))).reduce((a, b) => (a ? a.fuse(b) : b), null);
    } else {
      // the hollows / bumps an offset of h folds over: a concave (emboss) / convex (deboss) sphere or cylinder of radius ≤ h near
      // the sketch is refused with its radius ("a dimple of radius 2 mm can take 1.5 mm, not 3 mm")
      const fence = R.makeCompound(sk.fences.map((f) => f.clone())), near = h * 2 + sk.span * 0.05;
      for (const f of body.faces) {
        const k = faceKind(R, f); if (k.kind !== "sphere" && k.kind !== "cylinder" || k.prm.r > h + 1e-9) continue;
        let d = Infinity; try { d = R.measureDistanceBetween(f, fence); } catch (e) { continue; } if (d > near) continue;
        let q, n; try { q = f.pointOnSurface(0.5, 0.5); n = f.normalAt(q); } catch (e) { continue; }
        const c = k.kind === "sphere" ? k.prm.c : (() => { const w = [q.x - k.prm.o[0], q.y - k.prm.o[1], q.z - k.prm.o[2]], t = w[0] * k.prm.a[0] + w[1] * k.prm.a[1] + w[2] * k.prm.a[2]; return k.prm.o.map((x, i) => x + k.prm.a[i] * t); })();
        const out = (q.x - c[0]) * n.x + (q.y - c[1]) * n.y + (q.z - c[2]) * n.z > 0;   // the normal away from the centre = a bump
        if (emb ? !out : out) throw new Error((emb ? "a hollow" : "a bump") + " of radius " + r2(k.prm.r) + " mm is under the sketch - " + (emb ? "raise it" : "sink it") + " less than " + r2(k.prm.r) + " mm (the moved surface would fold over itself)");
      }
      // the whole solid moved out / in by h (a compound's solids one by one - an offset refuses a compound)
      const B = body.constructor && body.constructor.name === "Solid" ? body.clone() : (body.solids || []).map((x) => x.clone()).reduce((a, b) => (a ? a.fuse(b) : b), null);
      if (!B) throw new Error("no solid to raise / sink");
      const parts0 = B.constructor.name === "Solid" ? [B] : (B.solids || []);
      // the layer overlaps the solid by a hair (ε): a piece whose face lies exactly ON the solid's surface fused / cut badly (a
      // projected emboss on a ball came out a million mm³)
      const eps = Math.max(h * 0.05, sk.tol * 5), offs = (d) => parts0.map((x) => R.makeOffset(x.clone(), d, 1e-5)).reduce((a, b) => (a ? a.fuse(b) : b), null);
      // (an INWARD offset fails at sharp convex edges - a golf ball's dimple rims: the emboss then takes the layer from the solid
      // itself; a deboss cannot - said so)
      // both clipped to a box round the fences AFTER the offset (offsetting a clipped solid failed at the box's edges; the layer of a
      // whole golf ball took 2 s to cut, the whole step 15 s)
      const fb = fence.boundingBox.bounds, pad = 2 * h + Math.max(sk.span * 0.05, 0.5), clip = (x) => x.intersect(R.makeBox(fb[0].map((q) => q - pad), fb[1].map((q) => q + pad)));
      let layer;
      if (emb) { let up; try { up = offs(h); } catch (e) { throw new Error("the solid could not be moved out by " + r2(h) + " mm - try less"); } let base = null; try { base = offs(-eps); } catch (e) { base = null; } layer = clip(up).cut(clip(base || B.clone())); }
      else { let dn; try { dn = offs(-h); } catch (e) { throw new Error("the solid could not be moved in by " + r2(h) + " mm here - its sharp edges (a dimple's rim …) cannot be followed inward yet: try ✓ Flat floor, or less depth"); } let top = null; try { top = offs(eps); } catch (e) { top = null; } layer = clip(top || B.clone()).cut(clip(dn)); }
      const L = (arr) => { const x = new oc.NCollection_List_TopoDS_Shape(); arr.forEach((a) => x.Append(a.wrapped)); return x; };
      const sp = new oc.BRepAlgoAPI_Splitter(); let parts;
      try { sp.SetArguments(L([layer])); sp.SetTools(L(sk.fences.map((f) => f.clone()))); sp.Build(); if (sp.HasErrors()) throw new Error("the layer could not be cut by the outline"); parts = R.cast(sp.Shape()); } finally { sp.delete(); }
      const sols = parts && parts.constructor && parts.constructor.name === "Solid" ? [parts] : (parts && parts.solids) || [];
      const inv = B3.layInv(sk.kind, sk.prm, op.at), lo = sk.lo - eps - sk.tol * 10, hi = sk.hi + eps + sk.tol * 10;
      const keep = sols.filter((x) => {
        const m = x.mesh({ tolerance: Math.max(sk.tol, h * 0.05), angularTolerance: 0.3 }), V = m.vertices, Tr = m.triangles, n = Tr.length / 3, k = Math.max(1, Math.floor(n / 24));
        // 3.516.0: a point on the outline itself (the piece's cut sides) has no say - rounding put it in or out, and at one place in five round
        // a cylinder the right piece was thrown away ("nothing was raised"); its four neighbours a hair away disagree = on the outline
        const e = Math.max(sk.tol * 4, sk.span * 1e-3), near4 = (x, y) => [[e, e], [-e, e], [e, -e], [-e, -e]].filter((q) => B3.inProfiles(op.profiles, [x + q[0], y + q[1]])).length;
        const vote = (step) => { let yes = 0, all = 0; for (let t = 0; t < n; t += step) { const c = [0, 1, 2].map((j) => (V[Tr[3 * t] * 3 + j] + V[Tr[3 * t + 1] * 3 + j] + V[Tr[3 * t + 2] * 3 + j]) / 3), w = inv(c), m = near4(w.x, w.y); if (m === 1 || m === 2 || m === 3) continue; all++; if (w.h >= lo && w.h <= hi && m === 4) yes++; } return [yes, all]; };
        let [yes, all] = vote(k); if (all < 4 && k > 1) [yes, all] = vote(1);
        return all && yes * 2 > all;
      });
      if (!keep.length) throw new Error("nothing was " + (emb ? "raised" : "sunk") + " - is the sketch on the solid?");
      T = keep.reduce((a, b) => (a ? a.fuse(b) : b), null);
    }
    // the result checked by its drawing's volume (OpenCascade's own integral misreads the swept pieces): the change must be the
    // piece's volume (the part inside / outside the solid) - else a boolean went wrong and the step says so instead of a wrong solid
    const mt = { tolerance: Math.max(sk.tol, h * 0.1), angularTolerance: 0.25 }, mvol = (x) => B3.meshInfo(x.mesh(mt)).volume;
    const tb = T.boundingBox.bounds, near2 = (x) => x.intersect(R.makeBox(tb[0].map((q) => q - 1), tb[1].map((q) => q + 1)));
    const v0 = mvol(body), vt = mvol(T), inBody = mvol(emb ? near2(body.clone()).intersect(T.clone()) : T.clone().cut(near2(body.clone())));
    const out = emb ? body.fuse(T.clone()) : body.cut(T.clone()), dv = mvol(out) - v0, want = emb ? vt - inBody : -(vt - inBody);
    const word = { emboss: "the emboss", deboss: "the deboss", boss: "the boss", pocket: "the pocket", cut: "the cut", path: op.place === "groove" ? "the groove" : "the pipe" }[op.use] || "it";
    if (!(Math.abs(want) > 1e-9)) throw new Error(emb ? word + " added nothing" : word + " took nothing away");
    if (Math.abs(dv - want) > Math.abs(want) * 0.25 + Math.abs(v0) * 1e-6) throw new Error("OpenCascade could not " + (emb ? "join" : "cut") + " it cleanly here - try another height, or Wrap / Project");
    return { body: out, t: T, mode: emb ? "join" : "cut" };
  }
  /** 3.169.0: the half space n · q + c ≥ 0 as a big box (z ≥ 0 turned so +Z = n, moved onto the plane) - a ⌿ cut of any slant */
  function halfSpace(R, n0, c0) {
    const B = 1e5, l = Math.hypot(n0[0], n0[1], n0[2]), n = n0.map((x) => x / l), c = c0 / l;
    let h = R.makeBox([-B, -B, 0], [B, B, B]);
    const ax = [-n[1], n[0], 0], s = Math.hypot(ax[0], ax[1]), a = (Math.atan2(s, n[2]) * 180) / Math.PI;
    if (s > 1e-12) h = h.rotate(a, [0, 0, 0], ax); else if (n[2] < 0) h = h.rotate(180, [0, 0, 0], [1, 0, 0]);
    return h.translate(n.map((x) => -c * x));
  }
  /** 3.226.0: 🧵 SPINEMOVE (ppspine.js) - the solid cut at section planes (op.planes in order along the spine, n toward its far end)
      into pieces (before the first, between each two, after the last; empty ones left out); each piece: keep | move (op.d) | lo / hi
      (its section on the plane before / after it moved by op.d - the piece re-shaped between: a bend); fused again.
      3.227.0 (Tim: "round sections and irregular shapes should bend too … yes the branch should bend along"): a bent piece's
      BRANCHES (op.branches [{p (the base on the parent's face), n (out of it)}]) are taken off first and put back moved as far as the
      bend moves the parent there (sunk into it a little so they stay joined); the piece itself: its corners moved (straight sides -
      every feature on it kept) or, when its section is round / curved, re-lofted (ruled) between its two end sections. */
  const dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const volOf = (R, q) => { try { return R.measureVolume(q); } catch (e) { return 0; } };
  /** the piece's flat faces lying on the plane pl (every edge's ends on it) */
  function capFaces(R, q, pl) {
    const c = dt3(pl.n, pl.p), on = (pt) => Math.abs(dt3(pl.n, pt) - c) < 1e-4;
    return q.faces.filter((f) => { if (f.geomType !== "PLANE") return false; const E = f.edges; return E.length && E.every((e) => on(e.startPoint.toTuple()) && on(e.endPoint.toTuple())); });
  }
  /** a ruled solid between two wires */
  function ruled(R, wa, wb) {
    const oc = R.getOC(), ts = new oc.BRepOffsetAPI_ThruSections(true, true, 1e-6);
    try { ts.AddWire(wa.wrapped); ts.AddWire(wb.wrapped); ts.Build(); return R.cast(ts.Shape()); } finally { ts.delete(); }
  }
  /** a piece re-lofted between its section on A (moved by da) and on B (moved by db) - round / curved sections */
  function reloft(R, q, A, B, da, db) {
    const fa = capFaces(R, q, A), fb = capFaces(R, q, B);
    if (fa.length !== 1 || fb.length !== 1) throw new Error("the solid's section is not one face there - it cannot be bent at that node");
    const wa = fa[0].clone().outerWire().translate(da), wb = fb[0].clone().outerWire().translate(db);
    let out = ruled(R, wa, wb);
    const ha = fa[0].clone().innerWires(), hb = fb[0].clone().innerWires();
    if (ha.length !== hb.length) throw new Error("the section's holes do not match at both ends - it cannot be bent there");
    ha.forEach((h, k) => { const c = (w) => { const b = w.boundingBox.center; return b; }, ca = c(h), j = hb.map((x, m) => [m, Math.hypot(...c(x).map((v, z) => v - ca[z]))]).sort((u, w) => u[1] - w[1])[0][0]; out = out.cut(ruled(R, h.translate(da), hb[j].translate(db))); });
    return out;
  }
  function bendPiece(R, q, A, B, act, d, branches) {
    const L = dt3(A.n, B.p) - dt3(A.n, A.p), tOf = (p) => { const u = (dt3(A.n, p) - dt3(A.n, A.p)) / L; return act === "hi" ? u : 1 - u; };
    let trunk = q; const parts = [];
    for (const b of branches || []) {
      const u = (dt3(A.n, b.p) - dt3(A.n, A.p)) / L; if (!(u > 1e-6 && u < 1 - 1e-6)) continue;
      const part = trunk.clone().intersect(halfSpace(R, b.n, -dt3(b.n, b.p))); if (!(volOf(R, part) > 1e-6)) continue;
      trunk = trunk.intersect(halfSpace(R, b.n.map((x) => -x), dt3(b.n, b.p)));
      parts.push({ part, b, t: tOf(b.p) });
    }
    const pl = act === "hi" ? B : A, seen = new Set(), moves = [];
    for (const f of trunk.faces) for (const e of f.edges) for (const pt of [e.startPoint.toTuple(), e.endPoint.toTuple()]) {
      const k = pkey(pt); if (seen.has(k) || Math.abs(dt3(pl.n, pt) - dt3(pl.n, pl.p)) > 1e-4) continue; seen.add(k); moves.push({ p: pt, d });
    }
    try { if (moves.length) trunk = moveCorners(R, trunk, moves); }
    catch (e) { if (!/straight edges|edges do not join/.test(e.message)) throw e; trunk = reloft(R, trunk, A, B, act === "lo" ? d : [0, 0, 0], act === "hi" ? d : [0, 0, 0]); }
    for (const x of parts) {                                       // a branch carried along: as far as the parent moves there
      let part = x.part;
      const bb = part.boundingBox, size = Math.max(...[0, 1, 2].map((k) => bb.bounds[1][k] - bb.bounds[0][k])), dn = Math.hypot(...d) * size / Math.abs(L) + 0.5;
      const base = capFaces(R, part, { p: x.b.p, n: x.b.n });
      for (const f of base) { try { part = part.fuse(prism(R, f, x.b.n.map((v) => -v * dn))); } catch (e) { /* not sunk */ } }
      trunk = trunk.fuse(part.translate(d.map((v) => v * x.t)));
    }
    return trunk;
  }
  function spineMove(R, body, op) {
    const P = op.planes || [], d = (op.d || [0, 0, 0]).map(Number), out = [];
    if (!P.length) throw new Error("that node is not on the spine any more");
    for (let i = 0; i <= P.length; i++) {
      let q = body.clone();
      if (i > 0) q = q.intersect(halfSpace(R, P[i - 1].n, -dt3(P[i - 1].n, P[i - 1].p)));
      if (i < P.length) q = q.intersect(halfSpace(R, P[i].n.map((x) => -x), dt3(P[i].n, P[i].p)));
      if (!(volOf(R, q) > 1e-6)) continue;
      const act = (op.acts || [])[i] || "keep";
      if (act === "move") q = q.translate(d);
      else if ((act === "hi" || act === "lo") && P[i - 1] && P[i]) q = bendPiece(R, q, P[i - 1], P[i], act, d, op.branches);
      else if (act === "hi" || act === "lo") throw new Error("the piece to bend has no section at its other end");
      out.push(q);
    }
    if (!out.length) throw new Error("nothing of the solid at that node");
    return out.reduce((a, x) => (a ? a.fuse(x) : x), null);
  }
  /* 3.599.0: steps that were built before are not built again. A solid is its list of steps, so the same list gives the same
     solid: what a list of steps made (the body, and what the steps after it may ask for) is kept under the steps themselves -
     changing the last step of a part, adding one, a second part that starts the same way or the same tool cutting five windows
     take only what is new. Feature ids (random) are numbered first, so two parts with the same steps share them. Only steps that
     took time are kept, the oldest go first, and only a few are kept once OpenCascade's memory has grown large. */
  const KEPT = new Map(), KEEP = { n: 64, faces: 6000, ms: 40, bytes: 1.6e9, on: true }, KS = { hit: 0, steps: 0, faces: 0 }; let KEPTR = null, STEPV = 0;
  const hash53 = (t, seed) => { let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  function stepKeys(ops) {                                // -> a key for every first n steps, or null (no ids / the same id twice)
    const top = new Set(), ids = new Map(); for (const o of ops) { if (!o || typeof o.id !== "string" || !o.id || top.has(o.id)) return null; top.add(o.id); }
    const num = (o) => { if (o && typeof o.id === "string" && o.id && !ids.has(o.id)) ids.set(o.id, "#" + ids.size); if (o && o.job && Array.isArray(o.job.ops)) o.job.ops.forEach(num); }; ops.forEach(num);   // op by op: the first steps are numbered the same whatever comes after them
    let k = "v" + STEPV; return ops.map((o) => { const t = JSON.stringify(o, (n, v) => (typeof v === "string" && ids.has(v) ? ids.get(v) : v)); return (k = hash53(k + t, 1) + "." + hash53(k + t, 77) + "." + t.length); });
  }
  const twin = (s) => { const c = s.clone(); if (s.fixedBool) c.fixedBool = s.fixedBool; if (VOLS.has(s)) VOLS.set(c, VOLS.get(s)); return c; };
  function forget(k) { const list = k ? [k] : [...KEPT.keys()]; for (const q of list) { const x = KEPT.get(q); KEPT.delete(q); KS.faces -= x.faces; try { x.body.delete(); } catch (e) { /* gone already */ } } }
  function keepStep(R, key, ops, n, st) {
    if (KEPT.has(key) || !st.body) return; const most = R.getOC().wasmMemory.buffer.byteLength > KEEP.bytes ? KEEP.n / 8 : KEEP.n;
    const at = {}; ops.slice(0, n).forEach((o, i) => { at[o.id] = i; }); const num = (m) => Object.keys(m).map((id) => [at[id], m[id]]), faces = st.body.faces.length;
    if (faces > KEEP.faces / 2) return;
    KEPT.set(key, { body: twin(st.body), faces, tools: num(st.tools), sketches: num(st.sketches), extras: st.extras.slice(), warnings: st.warnings.map((w) => [at[w.id], w]) }); KS.faces += faces;
    while (KEPT.size > most || KS.faces > KEEP.faces) forget(KEPT.keys().next().value);
  }
  function buildWith(R, job) {
    let body = null; const warnings = [], extras = [], tools = {}, sketches = {};   // 3.176.0: sketches[feature id] = a ✏ surface sketch (its curves / fences - shown, and used by the steps after it)   // 3.148.0: tools[feature id] = {t (its material, the body's space), mode} - what a Pattern / Mirror repeats   // 3.139.0: extras = the new faces / edges (sheets and lines beside the solid)
    const ops = job.ops || [], keys = KEEP.on ? stepKeys(ops) : null; let done = 0, since = 0;
    if (KEPTR !== R) { KEPT.clear(); KS.faces = 0; KEPTR = R; }
    if (keys) for (let i = keys.length; i > 0; i--) {
      const x = KEPT.get(keys[i - 1]); if (!x) continue;
      KEPT.delete(keys[i - 1]); KEPT.set(keys[i - 1], x); const id = (n) => ops[n].id;   // the last used at the end
      body = twin(x.body); x.tools.forEach(([n, t]) => { tools[id(n)] = t; }); x.sketches.forEach(([n, q]) => { sketches[id(n)] = q; }); extras.push(...x.extras); x.warnings.forEach(([n, w]) => warnings.push(Object.assign({}, w, { id: id(n) })));
      done = i; KS.hit++; KS.steps += i; break;
    }
    for (let at = done; at < ops.length; at++) { const op = ops[at], t0 = keys ? performance.now() : 0;
      try {
        if (op.op === "extrude" || op.op === "revolve" || op.op === "loft" || op.op === "sweep" || op.op === "sweep3" || op.op === "stepbase") {   // 3.307.0: + ⤒ a STEP file's solid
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
          if (+op.grow > 0) {                             // 3.221.0: ▣ a cover's slot - the tool grown outward by the gap (each solid: an offset refuses a compound)
            const parts = t.constructor && t.constructor.name === "Solid" ? [t] : (t.solids && t.solids.length ? t.solids : [t]);
            try { t = parts.map((x) => R.makeOffset(x.clone(), +op.grow, 1e-5)).reduce((a, b) => (a ? a.fuse(b) : b), null); } catch (e) { throw new Error("the other body could not be grown by the gap " + (+op.grow) + " mm - try a smaller gap"); }
          }
          tools[op.id] = { t: t.clone(), mode: op.mode === "cut" ? "cut" : op.mode === "intersect" ? "intersect" : "join" };
          body = op.mode === "cut" || op.mode === "intersect" ? sureBool(R, body, t, op.mode) : sureJoin(R, body, t);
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
        else if (op.op === "facesweep") {                                  // 3.170.0: ⤳ a picked face swept (straight / bent, scaled)
          const fs = faceSweep(R, body, op), v0 = R.measureVolume(body);
          const out = fs.mode === "join" ? body.fuse(fs.solid.clone()) : body.cut(fs.solid.clone());
          if (Math.abs(R.measureVolume(out) - v0) <= Math.abs(v0) * 1e-9) throw new Error(fs.mode === "join" ? "the swept face added nothing" : "the swept face cut nothing");
          tools[op.id] = { t: fs.solid, mode: fs.mode }; body = out;
        }
        else if (op.op === "spinemove") body = spineMove(R, body, op);                   // 3.226.0: 🧵 a spine node moved (ppspine.js)
        else if (op.op === "vmove") body = moveCorners(R, body, op.moves);
        else if (op.op === "flange") body = flangeOn(R, body, op);                     // 3.325.0: ⌐ sheet metal
        else if (op.op === "flatflange") body = flatFlange(R, body, op);               // 3.327.0: ▭ a flange laid flat (ppflat.js)              // 3.145.0
        else if (op.op === "edgecurve") body = edgeCurve(R, body, op);
        else if (op.op === "displace") body = displaceFaces(R, body, op);            // 3.242.0: 🗺 a depth map on faces (Blender's Displace)
        else if (op.op === "faceoffset") body = faceOffset(R, body, op);               // 3.215.0: ⬍ faces offset (the faces round them follow)                 // 3.214.0: ⌒ a solid's edge curved
        else if (op.op === "offsetface") body = offsetFace(R, body, op, tools);        // 3.145.0
        else if (op.op === "pattern" || op.op === "mirror") {             // 3.148.0
          const src = op.of ? tools[op.of] : { t: body.clone(), mode: "join" };
          if (!src) throw new Error("that feature has no material of its own to " + (op.op === "pattern" ? "pattern" : "mirror") + " (a fillet / chamfer / shell / move changes the body instead) - pick an extrude, a face pushed, a combine, an offset with a depth …");
          if (src.mode === "intersect") throw new Error("an Intersect cannot be repeated");
          const copies = op.op === "mirror" ? [src.t.clone().mirror(op.n, op.o)] : op.xforms.map((x) => (x.k === "t" ? src.t.clone().translate(x.v) : src.t.clone().rotate(x.deg, x.c, x.ax)));
          let many = null; if (copies.length > 1) try { const v0 = volOnce(R, body), vt = copies.length * volOnce(R, src.t) * (1 + 1e-6), q = boolMany(R, body, copies, src.mode), v = volOnce(R, q); if (src.mode === "cut" ? v <= v0 * (1 + 1e-9) && v >= v0 - vt : v >= v0 * (1 - 1e-6) && v <= v0 + vt) many = q; } catch (e) { /* one by one */ }   // 3.599.0: all of them at once
          if (many) body = many; else for (const c of copies) body = applyTool(body, c, src.mode);
          const own = src.t, lot = { mode: src.mode }; let all = null; Object.defineProperty(lot, "t", { enumerable: true, get: () => all || (all = fuseAll([own.clone()].concat(copies.map((c) => c.clone())), R)) }); tools[op.id] = lot;   // joined when a later step asks for it   // a pattern of a pattern / a mirrored pattern
        }
        else if (op.op === "dimface") body = dimFaces(R, body, op);      // 3.153.0
        else if (op.op === "surfsketch" && op.use === "fold") body = foldOn(R, body, op);   // 3.326.0: ⌐ fold along the drawn line
        else if (op.op === "surfsketch" && op.seam === "slit") body = slitOn(R, body, op);   // 3.355.0: ✂ a slit - straight through (it may run past the sheet's edges)
        else if (op.op === "surfsketch") {                              // 3.176.0: its curves; 3.177.0: + ⧈ emboss / ▣ deboss
          const sk = surfSketch(R, body, op); sketches[op.id] = sk;
          if (op.use && op.use !== "sketch") { const m = surfMaterial(R, body, op, sk); tools[op.id] = { t: m.t, mode: m.mode }; body = m.body; }   // 3.178.0: + boss / pocket / cut
        }
        else if (op.op === "hole") {                                      // 3.151.0: all the points in ONE cut (holes that overlap fused first); its tool = them (⊞ Pattern / ⇋ Mirror of a hole)
          const bb = body.boundingBox.bounds, big = Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) * 2 + 10;
          const hs = op.pts.map((q) => Object.assign(holeTool(R, q.p, v3u(q.n), op, big), { p: q.p })), par = hs.map((_, i) => i), rt = (i) => (par[i] === i ? i : (par[i] = rt(par[i])));
          for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) if (Math.hypot(...v3s(hs[i].p, hs[j].p)) <= hs[i].rOut + hs[j].rOut + 1e-6) par[rt(i)] = rt(j);
          const gs = new Map(); hs.forEach((h, i) => gs.set(rt(i), (gs.get(rt(i)) || []).concat([h.t])));
          const T = R.makeCompound([...gs.values()].map((g) => g.reduce((a, c) => a.fuse(c))));
          tools[op.id] = { t: T.clone(), mode: "cut" }; body = body.cut(T);
        }
        else if (op.op === "wrap") {                                      // 3.150.0
          const w = wrapTools(R, body, op); if (!w.tools.length) throw new Error(w.n ? "none of the pattern landed on the body" : "the pattern layer has no closed outline");
          const T = R.makeCompound(w.tools); body = op.depth < 0 ? body.cut(T) : body.fuse(T);
          if (w.miss) warnings.push({ id: op.id, msg: w.miss + " of the " + w.n + " pattern pieces missed the body" });
        }
        else if (op.op === "fillet" || op.op === "chamfer") {
          // 3.163.0: a round / bevel that changed nothing (no edges of that kind, or OpenCascade gave the solid back) - said so
          const v0 = R.measureVolume(body), sel = op.edges === "picked" ? pickedEdges(R, body, op.refs) : edgeFinder(op.edges, body, op.up);
          const make = (k) => (op.op === "fillet" ? body.fillet(op.radius * k, sel) : op.dist2 != null ? twoDistChamfer(R, body, Object.assign({}, op, { dist: op.dist * k, dist2: op.dist2 * k }), sel) : body.chamfer(op.dist * k, sel));   // 3.488.0
          const ask = op.op === "fillet" ? op.radius : op.dist; let { out, k } = rounded(R, body, make); if (k == null && out === null) { if (make(1)) throw new Error(WHYNOT[op.op]); }
          if (out && k < 1) { const most = figure(ask * k), s = make(most / ask); if (s && sound(R, s)) out = s; warnings.push({ id: op.id, op: op.op, msg: tooBig(op.op, ask, most) + (op.op === "fillet" ? ", so it is rounded by that" : ", so it is bevelled by that") }); }   // 3.607.0: an older drawing keeps its round edge, and stays a solid
          if (!out || Math.abs(R.measureVolume(out) - v0) <= Math.abs(v0) * 1e-9) throw new Error("no " + (op.edges === "all" ? "" : op.edges + " ") + "edges were " + (op.op === "fillet" ? "rounded" : "bevelled") + " - pick other edges");
          body = out;
        }
        else if (op.op === "split" && op.plane === "any") {         // 3.169.0: any slant - the half space n · q + c ≥ 0 (or ≤ 0)
          const v0 = R.measureVolume(body), out = body.intersect(halfSpace(R, op.keep === "neg" ? op.n.map((x) => -x) : op.n, op.keep === "neg" ? -op.c : op.c));
          const v1 = out ? R.measureVolume(out) : 0;
          if (!(v1 > Math.abs(v0) * 1e-9)) throw new Error(WHYNOT.splitnone);
          if (Math.abs(v1 - v0) <= Math.abs(v0) * 1e-9) throw new Error(WHYNOT.splitall);
          body = out;
        }
        else if (op.op === "split") {
          const B = 1e5, o = op.offset, pos = op.keep !== "neg";
          const box = op.plane === "XY" ? R.makeBox(pos ? [-B, -B, o] : [-B, -B, -B], pos ? [B, B, B] : [B, B, o])
            : op.plane === "XZ" ? R.makeBox(pos ? [-B, o, -B] : [-B, -B, -B], pos ? [B, B, B] : [B, o, B])
            : R.makeBox(pos ? [o, -B, -B] : [-B, -B, -B], pos ? [B, B, B] : [o, B, B]);
          body = body.intersect(box);
        } else if (op.op === "shell") {
          const [z0, z1] = zRange(body), v0 = R.measureVolume(body), U = upOf(op.up, body);
          const out = body.shell(op.thick, (f) => (U ? f.inPlane(U.pl, op.face === "bottom" ? U.lo : U.hi) : f.inPlane("XY", op.face === "bottom" ? z0 : z1)));
          // 3.163.0: OpenCascade can hand the solid back UNCHANGED instead of failing (a chamfer round the open face …) - said so
          if (!out || Math.abs(R.measureVolume(out) - v0) <= Math.abs(v0) * 1e-7 || (sound(R, body) && !sound(R, out))) throw new Error(WHYNOT.shell);   // 3.607.0: + still a solid
          body = out;
        }
      } catch (e) { warnings.push({ id: op.id, op: op.op, msg: whyNot(op.op, e) }); }
      if (keys && (since += performance.now() - t0) > KEEP.ms) { since = 0; try { keepStep(R, keys[at], ops, at + 1, { body, tools, sketches, extras, warnings }); } catch (e) { /* built again next time */ } }
    }
    let solidVol = null;                                  // the volume is the solid's (a sheet in a compound confuses it) - taken before
    if (body && extras.length) { try { solidVol = R.measureVolume(body); } catch (e) { solidVol = null; } }
    if (body && extras.length) { try { body = R.makeCompound([body].concat(extras)); } catch (e) { warnings.push({ id: "extras", msg: "the new faces / edges: " + (e.message || e) }); } }
    return { body, warnings, solidVol, sketches };
  }
  /** 3.599.0: the edges as lines, face by face - asked for the whole solid at once, OpenCascade could mesh it all over again and stay
      at it: two bent rods took 40 seconds for their eleven edges. The same lines, in the same order. */
  function edgeLinesOf(body, o) {
    const lines = [], edgeGroups = [], seen = new Set(); let n = 0;
    const take = (x) => { const r = x.meshEdges(o); for (const g of r.edgeGroups || []) { if (seen.has(g.edgeId)) continue; seen.add(g.edgeId); for (let i = g.start * 3; i < (g.start + g.count) * 3; i++) lines.push(r.lines[i]); edgeGroups.push({ start: n, count: g.count, edgeId: g.edgeId }); n += g.count; } };
    for (const f of body.faces) take(f);
    const oc = body.oc, X = new oc.TopExp_Explorer(body.wrapped, oc.TopAbs_ShapeEnum.TopAbs_EDGE, oc.TopAbs_ShapeEnum.TopAbs_FACE);   // a line beside the solid (no face has it)
    try { for (; X.More(); X.Next()) take(root.replicad.cast(X.Current())); } finally { X.delete(); }
    return { lines, edgeGroups };
  }
  function meshOf(body, tol, atol, solidVol) {   // 3.136.0: atol = replicad's angular tolerance in RADIANS (the Sketcher's solids: 0.1 - ~63 sides a circle); 12 = none
    const at = atol > 0 ? atol : 12, m = body.mesh({ tolerance: tol || 0.05, angularTolerance: at }), e = edgeLinesOf(body, { tolerance: tol || 0.05, angularTolerance: at });
    let vol = 0; try { vol = root.replicad && root.replicad.measureVolume ? (solidVol != null ? solidVol : root.replicad.measureVolume(body)) : 0; } catch (x) { vol = 0; }
    // 3.139.0: + faceGroups / edgeGroups (which triangles / lines make which face / edge - picking them on the canvas)
    return { vertices: Float32Array.from(m.vertices), normals: Float32Array.from(m.normals), triangles: Uint32Array.from(m.triangles), edgeLines: Float32Array.from(e.lines), smooth: true, volume: vol,
      faceGroups: (m.faceGroups || []).map((g) => [g.start, g.count, g.faceId]), edgeGroups: (e.edgeGroups || []).map((g) => [g.start, g.count, g.edgeId]) };
  }
  function build(job) {
    return load().then((R) => need(job).then(() => R)).then((R) => {   // 3.307.0: the STEP files it reads, fetched first
      const { body, warnings, solidVol, sketches } = buildWith(R, job);
      if (!body) throw new Error(warnings.length ? warnings.map((w) => w.msg).join("; ") : "nothing to build");
      // 3.171.0: job.maxTris - a mesh past it is made again coarser (the tolerance × 2, the angle × 1.5, up to 4 times) instead
      // of being refused: a pipe along a smooth path made 40 000 - 80 000 triangles (the swept surface's many knots); the solid
      // itself (its volume, STEP) is exact either way - only the drawing is coarser (coarse = how many times)
      let tol = job.tol || 0.05, at = job.atol || 0, k = 0;
      // 3.291.0: an every-pixel face (a 128² B-spline) is drawn at about half a pixel and a looser angle - BRepMesh made 280 000+
      // triangles of a smooth map at the usual 1 / 1000 (the solid itself stays exact)
      if ((job.ops || []).some((o) => o.op === "displace" && o.detail === "pixel")) { const b = body.boundingBox.bounds, sp = Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]); tol = Math.max(tol, sp / 256); at = Math.max(at, 0.35); }
      // 3.556.0: a big solid (a 46 m fuselage) is not drawn to its small profile's 5 mm - 1 / 2000 of its own size is as fine as the eye
      // sees; the angle still keeps every round part round (it took seconds longer and three times the triangles)
      let big = 0; if (job.atol > 0) try { const b = body.boundingBox.bounds; big = Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]); tol = Math.max(tol, big / 2000); } catch (e) { /* as it was */ }
      // ... and how many pieces go round its bends is chosen by a quick rough mesh first: eight filleted tyres made 133 000 triangles
      // (a rough one 11 000) - the shading is smooth now, so half or a third of them look the same
      if (job.atol > 0 && at < 0.2 && big > 0) try { const n = body.mesh({ tolerance: Math.max(tol, big / 1000), angularTolerance: 0.35 }).triangles.length / 3; if (n > 6000) { at = n > 9000 ? 0.28 : 0.2; tol = Math.max(tol, big / 1000); } } catch (e) { /* as it was */ }
      let m = meshOf(body, tol, at, solidVol);
      while (job.maxTris && m.triangles.length / 3 > job.maxTris && k < 4) { tol *= 2; at = Math.min(0.5, (at > 0 ? at : 0.1) * 1.5); m = meshOf(body, tol, at, solidVol); k++; }
      // 3.176.0: each ✏ surface sketch's curves as lines (the body's space) - {id, lines, kind (what it was laid on), note}
      const sk = Object.keys(sketches || {}).map((id) => { const x = sketches[id]; let lines = new Float32Array(0); try { lines = Float32Array.from(x.edges.meshEdges({ tolerance: tol, angularTolerance: at > 0 ? at : 0.1 }).lines); } catch (e) { /* none */ } return { id, lines, kind: x.kind, note: x.note }; });
      // 3.176.0: each face's surface (id = the mesh's faceId) - the Sketcher's live Wrap preview lays a sketch the same way
      let fk = []; try { fk = body.faces.map((f) => { let x = { kind: "other" }; try { x = faceKind(R, f); } catch (e) { /* other */ } return [f.hashCode, x.kind, x.prm || null]; }); } catch (e) { fk = []; }
      unmesh(R, body); Object.keys(sketches || {}).forEach((id) => { if (sketches[id].edges) unmesh(R, sketches[id].edges); });
      return Object.assign(m, { warnings, coarse: k, sketches: sk, faceKinds: fk });
    });
  }
  function step(job) { return load().then((R) => need(job).then(() => R)).then((R) => { const { body } = buildWith(R, job); if (!body) throw new Error("nothing to export"); return body.blobSTEP(); }); }
  const Body3DOCC = { sound, rounded, figure, tooBig, kept: { KEEP, KS, KEPT, forget, stepKeys }, edgeLinesOf, sureJoin, sureBool, unmesh, flatOf, flatFlange, foldFrame, foldOn, flangeGeom, flangeSection, flangeSpan, reliefSpans, flangeOn, load, build, step, buildWith, halfSpace, spineMove, bendPiece, reloft, capFaces, faceLoops2D, faceSweep, meshOf, drawLoop, drawPath, edgeFinder, nearest, prism, pickedFace, loopPts, triangulate, moveCorners, ruledQuad, offsetFace, pickedEdges, wrapTools, rayHit, capTool, holeTool, dimFaces, surfaceAt, faceKind, surfSketch, surfMaterial, crossing, edgeCurve, curvedEdgeOf, curveHandles, offPlane, faceOffset, flatOffsetMoves, displaceFaces, rimMoves, fixFace, pixelSurface, pixelFace, putStep, readStep, stepInfo, need, freeEdges };
  if (typeof module !== "undefined" && module.exports) module.exports = Body3DOCC;
  else root.Body3DOCC = Body3DOCC;
})(typeof window !== "undefined" ? window : globalThis);
