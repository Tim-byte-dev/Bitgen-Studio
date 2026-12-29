/* bitGen Studio — static/body3d.js (2.471.0): PARAMETRIC 3D BODIES - the shared core, window.Body3D.
 *
 * Tim (verbatim): "can we add fusion 360 style extrude, revolve, fillet, split to create new bodies 3d layers and make it
 * parametric like fusion 360?" - and for the engine: "in settings give user option for 1 and 3, use the option the user
 * selects but add both 1 and 3" (1 = OpenCascade in the browser, static/body3docc.js; 3 = Blender on this computer,
 * lib/body3d.js + scripts/blend_body3d.py). Both take the same JOB and give back the same MESH.
 *
 * A body = {params: [{name, expr}], features: [feature…], view, look} - every number of a feature is an EXPRESSION
 * ("20", "width / 2 + 3", "d1 * 2", "45 deg", "1 in") over the parameters; changing a parameter or the sketch a feature
 * uses rebuilds the body (the timeline of features, top to bottom, like a parametric CAD program):
 *   extrude  {sketch, profiles ("all" | [i…]), dist, dist2, dir: one | sym | two, mode: new | join | cut | intersect, z}
 *   revolve  {sketch, profiles, axis: "x" | "y" | <a sketch line id>, angle, mode, z}
 *   fillet   {radius, edges: all | top | bottom | vertical | horizontal}
 *   chamfer  {dist, edges}
 *   split    {plane: XY | XZ | YZ, offset, keep: pos | neg}       (Split Body: the other half becomes a new body layer)
 *            {plane: "any", n [x, y, z], c, keep}                  (3.169.0: any slant - n · q + c ≥ 0 = pos; the Sketcher's ⌿ cut)
 *   shell    {thick, face: top | bottom | none}                    (hollow it - the open face)
 *   stepbase {file, part, span}                                    (3.307.0: a STEP file's solid - a base with no history; OpenCascade)
 *   each with {id, name, off (suppressed)}.
 * Model space: the sketch's origin = (0, 0, 0), X right, Y up (the picture's y turned over), Z toward you; units = the
 * sketch's pixels (as its dimensions).
 *
 *   expr(src, vars)            a number (throws {message} on a bad one) - + - * / ^ ( ), pi, sin cos tan asin acos atan
 *                              sqrt abs min max round floor ceil, units mm cm m in deg rad
 *   resolveParams(params)      {values: {name: n}, errors: {name: msg}, order} - in dependency order, cycles caught
 *   loopSegs(K, s, loop)       a sketch profile's loop -> segments in model space: {k: L, a, b} | {k: A, a, m, b} (3-point
 *                              arc) | {k: C, c, r} | {k: B, a, c1, c2, b}
 *   profilesOf(K, s, which)    [{outer: segs, holes: [segs…], area}]
 *   axisOf(K, s, ref)          {o: [x, y], d: [dx, dy]} in model space
 *   plan(body, sketchOf, K)    -> {job, errors}: the job for an engine (every number worked out, the profiles as segments)
 *   segPoly(segs, step)        a loop as a polygon (arcs / curves in steps)
 *   featureEdges(mesh, deg)    the edges to draw (a face crease over `deg`, the open edges) -> Float32Array of lines
 *   meshInfo(mesh)             {tris, bbox: [min, max], area, volume}
 *   toSTL(mesh, name)          binary STL bytes;  toGLB(mesh, {color, metal, rough, name}) -> a .glb (bytes)
 *   render(T, mesh, o)         three.js (static/vendor/three-m3d.min.js) -> a canvas: o = {w, h, view {yaw, pitch, roll},
 *                              place {x, y, scale}, color, metal, rough, edges, edgeColor, edgeLines}
 *   engine() / setEngine(e)    the user's choice (Settings ▸ 3D: "occ" | "blender"), from /api/body3d/settings
 *   build(job, engine?)        -> Promise mesh {vertices, normals?, triangles, engine, ms} through the chosen engine
 */
(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
  const UNITS = { mm: 1, cm: 10, m: 1000, in: 25.4, px: 1, deg: Math.PI / 180, rad: 1 };
  const FUNCS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, abs: Math.abs,
    min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, ceil: Math.ceil };
  const FEATURES = ["extrude", "revolve", "fillet", "chamfer", "split", "shell", "combine", "loft", "sweep", "pushface", "edgeface", "vertline", "vmove", "offsetface", "pattern", "mirror", "plane", "wrap", "hole", "dimface", "facesweep", "surfsketch", "edgecurve", "faceoffset", "spine", "displace", "stepbase"];   // 3.307.0: + ⤒ a STEP file's solid - a base with no history (FUSION-GAP 6)   // 3.226.0: + 🧵 a spine node moved (ppspine.js)   // 3.215.0: + ⬍ faces offset   // 3.214.0: + ⌒ a solid's edge curved   // 3.176.0: + ✏ a sketch laid on a curved surface   // 3.170.0: + ⤳ a picked face swept (straight or bent, scaled)   // 3.148.0: + Pattern (rectangular / circular) + Mirror   // 3.145.0: + the body's own vertices moved, a face offset (inset)   // 3.139.0: + a picked face / edge / vertex extruded   // 3.132.0: + loft, sweep   // 3.131.0: + combine (bodies of a 3D layer)
  FEATURES.push("flange");                                            // 3.325.0: ⌐ sheet metal (FUSION-GAP 12)
  const MODES = ["new", "join", "cut", "intersect"];
  const EDGE_SETS = ["all", "top", "bottom", "vertical", "horizontal"];
  const bad = (m) => { const e = new Error(m); e.bad = true; return e; };

  /* ================================ expressions ================================ */
  function tokens(src) {
    const out = [], s = String(src == null ? "" : src);
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) { const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i)); if (!m) throw bad("a bad number at " + (i + 1)); out.push({ t: "n", v: parseFloat(m[0]) }); i += m[0].length; continue; }
      if (/[A-Za-z_]/.test(c)) { const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i)); out.push({ t: "id", v: m[0] }); i += m[0].length; continue; }
      if ("+-*/^(),".includes(c)) { out.push({ t: c }); i++; continue; }
      throw bad(`"${c}" is not allowed`);
    }
    return out;
  }
  function expr(src, vars) {
    if (typeof src === "number") { if (!Number.isFinite(src)) throw bad("not a number"); return src; }
    const T = tokens(src), V = vars || {};
    let i = 0;
    const peek = () => T[i], eat = (t) => { if (!T[i] || T[i].t !== t) throw bad(`"${t}" expected`); return T[i++]; };
    function prim() {
      const k = T[i];
      if (!k) throw bad("the expression ends too early");
      if (k.t === "n") { i++; return unit(k.v); }
      if (k.t === "(") { i++; const v = add(); eat(")"); return unit(v); }
      if (k.t === "-") { i++; return -pow(); }
      if (k.t === "+") { i++; return pow(); }
      if (k.t === "id") {
        i++;
        const n = k.v;
        if (peek() && peek().t === "(" && FUNCS[n]) { i++; const args = [add()]; while (peek() && peek().t === ",") { i++; args.push(add()); } eat(")"); return FUNCS[n](...args); }
        if (n === "pi" || n === "PI") return Math.PI;
        if (Object.prototype.hasOwnProperty.call(V, n)) { const v = V[n]; if (typeof v !== "number" || !Number.isFinite(v)) throw bad(`"${n}" has no value`); return unit(v); }
        throw bad(`"${n}" is not a parameter`);
      }
      throw bad("unexpected " + k.t);
    }
    function unit(v) { const k = T[i]; if (k && k.t === "id" && UNITS[k.v] != null && !(T[i + 1] && T[i + 1].t === "(")) { i++; return v * UNITS[k.v]; } return v; }
    function pow() { const b = prim(); if (peek() && peek().t === "^") { i++; return Math.pow(b, pow()); } return b; }
    function mul() { let v = pow(); while (peek() && (peek().t === "*" || peek().t === "/")) { const o = T[i++].t, r = pow(); v = o === "*" ? v * r : v / r; } return v; }
    function add() { let v = mul(); while (peek() && (peek().t === "+" || peek().t === "-")) { const o = T[i++].t, r = mul(); v = o === "+" ? v + r : v - r; } return v; }
    if (!T.length) throw bad("empty");
    const v = add();
    if (i < T.length) throw bad("unexpected " + T[i].t + " at the end");
    if (!Number.isFinite(v)) throw bad("not a finite number");
    return v;
  }
  const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
  const RESERVED = new Set(Object.keys(FUNCS).concat(Object.keys(UNITS), ["pi", "PI"]));
  /** the parameters in dependency order: {values, errors, order} */
  function resolveParams(params) {
    const list = (params || []).filter((p) => p && p.name), values = {}, errors = {}, order = [];
    const byName = new Map(); for (const p of list) { if (!NAME.test(p.name) || RESERVED.has(p.name)) errors[p.name] = "not a usable name"; else if (byName.has(p.name)) errors[p.name] = "named twice"; else byName.set(p.name, p); }
    const state = new Map();                // 1 = working on it, 2 = done
    function visit(n, stack) {
      if (state.get(n) === 2) return;
      if (state.get(n) === 1) { for (const m of stack.slice(stack.indexOf(n))) errors[m] = "goes round in a circle (" + stack.slice(stack.indexOf(n)).concat(n).join(" → ") + ")"; return; }
      state.set(n, 1);
      const p = byName.get(n); let ids = [];
      try { ids = tokens(p.expr).filter((t) => t.t === "id" && byName.has(t.v)).map((t) => t.v); } catch (e) { /* the value says why */ }
      for (const d of ids) visit(d, stack.concat(n));
      state.set(n, 2);
      if (errors[n]) return;
      try { values[n] = expr(p.expr, values); order.push(n); } catch (e) { errors[n] = e.message; }
    }
    for (const n of byName.keys()) visit(n, []);
    return { values, errors, order };
  }
  const val = (x, V, what) => { try { return expr(x, V); } catch (e) { throw bad((what ? what + ": " : "") + e.message); } };

  /* ================================ sketch profiles -> model space ================================ */
  const toM = (s, K, x, y) => { const o = K.pt(s, s.origin.pt); return [x - o.x, o.y - y]; };
  function loopSegs(K, s, loop) {
    const out = [];
    for (const { e: id, rev } of loop) {
      const e = typeof id === "string" ? K.ent(s, id) : id; if (!e) continue;
      if (e.t === "line") { const a = K.pt(s, rev ? e.p2 : e.p1), b = K.pt(s, rev ? e.p1 : e.p2); out.push({ k: "L", a: toM(s, K, a.x, a.y), b: toM(s, K, b.x, b.y) }); }
      else if (e.t === "arc") {
        const A = K.arcAngles(s, e), t0 = rev ? A.a1 : A.a0, t1 = rev ? A.a0 : A.a1, tm = (A.a0 + A.a1) / 2;
        const P = (t) => toM(s, K, A.cx + A.r * Math.cos(t), A.cy + A.r * Math.sin(t));
        out.push({ k: "A", a: P(t0), m: P(tm), b: P(t1) });
      } else if (e.t === "circle") { const c = K.pt(s, e.c); out.push({ k: "C", c: toM(s, K, c.x, c.y), r: e.r }); }
      else if (e.t === "spline") {
        let B = K.splineBez(s, e); if (rev) B = B.slice().reverse().map((b) => [b[3], b[2], b[1], b[0]]);
        for (const b of B) out.push({ k: "B", a: toM(s, K, b[0][0], b[0][1]), c1: toM(s, K, b[1][0], b[1][1]), c2: toM(s, K, b[2][0], b[2][1]), b: toM(s, K, b[3][0], b[3][1]) });
      }
    }
    return out;
  }
  function profilesOf(K, s, which) {
    const all = K.profiles(s, { withPaths: false });
    // a hole of a hole is a profile of its own: the outer ones are those that are not a hole of anything
    const holeOf = new Set(); for (const p of all) for (const h of p.holes || []) holeOf.add(h);
    const idx = which === "all" || which == null ? all.map((_, i) => i) : [].concat(which).map((n) => +n).filter((n) => n >= 0 && n < all.length);
    return idx.map((i) => all[i]).filter((p) => which !== "all" && which != null ? true : !holeOf.has(p))
      .map((p) => ({ outer: loopSegs(K, s, p.loop), holes: (p.holes || []).map((h) => loopSegs(K, s, h.loop)), area: p.area }));
  }
  function axisOf(K, s, ref) {
    if (ref === "x" || ref === "X") return { o: [0, 0], d: [1, 0] };
    if (ref === "y" || ref === "Y" || ref == null) return { o: [0, 0], d: [0, 1] };
    const e = K.ent(s, ref);
    if (!e || e.t !== "line") throw bad("the axis is not a line of the sketch");
    const a = K.pt(s, e.p1), b = K.pt(s, e.p2), A = toM(s, K, a.x, a.y), B = toM(s, K, b.x, b.y), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
    return { o: A, d: [(B[0] - A[0]) / L, (B[1] - A[1]) / L] };
  }
  function segPoly(segs, step) {
    const out = [], st = step || 10 * Math.PI / 180;
    for (const g of segs) {
      if (g.k === "L") out.push(g.a);
      else if (g.k === "C") { const n = Math.max(12, Math.ceil(TAU / st)); for (let i = 0; i < n; i++) out.push([g.c[0] + g.r * Math.cos(TAU * i / n), g.c[1] + g.r * Math.sin(TAU * i / n)]); }
      else if (g.k === "A") {
        const c = circ3(g.a, g.m, g.b); if (!c) { out.push(g.a); continue; }
        let t0 = Math.atan2(g.a[1] - c[1], g.a[0] - c[0]), tm = Math.atan2(g.m[1] - c[1], g.m[0] - c[0]), t1 = Math.atan2(g.b[1] - c[1], g.b[0] - c[0]);
        const ccw = ((tm - t0 + TAU) % TAU) < ((t1 - t0 + TAU) % TAU);
        let sweep = ccw ? (t1 - t0 + TAU) % TAU : -((t0 - t1 + TAU) % TAU); if (Math.abs(sweep) < 1e-9) sweep = ccw ? TAU : -TAU;
        const n = Math.max(2, Math.ceil(Math.abs(sweep) / st));
        for (let i = 0; i < n; i++) { const t = t0 + sweep * i / n; out.push([c[0] + c[2] * Math.cos(t), c[1] + c[2] * Math.sin(t)]); }
      } else if (g.k === "B") { const n = 12; for (let i = 0; i < n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * g.a[0] + 3 * u * u * t * g.c1[0] + 3 * u * t * t * g.c2[0] + t * t * t * g.b[0], u * u * u * g.a[1] + 3 * u * u * t * g.c1[1] + 3 * u * t * t * g.c2[1] + t * t * t * g.b[1]]); } }
    }
    return out;
  }
  function circ3(a, b, c) {
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-12) return null;
    const A = a[0] * a[0] + a[1] * a[1], B = b[0] * b[0] + b[1] * b[1], C = c[0] * c[0] + c[1] * c[1];
    const x = (A * (b[1] - c[1]) + B * (c[1] - a[1]) + C * (a[1] - b[1])) / d, y = (A * (c[0] - b[0]) + B * (a[0] - c[0]) + C * (b[0] - a[0])) / d;
    return [x, y, Math.hypot(a[0] - x, a[1] - y)];
  }

  /* ================================ the body -> a job ================================ */
  let fseq = 0;
  const fid = () => "f" + Date.now().toString(36) + (++fseq).toString(36);
  function normFeature(f) {
    const t = FEATURES.includes(f && f.type) ? f.type : null; if (!t) return null;
    const o = Object.assign({ id: f.id || fid(), name: f.name || t[0].toUpperCase() + t.slice(1), off: !!f.off }, f, { type: t });
    if (t === "extrude") Object.assign(o, { dist: o.dist == null ? "20" : String(o.dist), dist2: o.dist2 == null ? "0" : String(o.dist2), dir: ["one", "sym", "two"].includes(o.dir) ? o.dir : "one", mode: MODES.includes(o.mode) ? o.mode : "join", profiles: o.profiles == null ? "all" : o.profiles, z: o.z == null ? "0" : String(o.z), taper: o.taper == null ? "0" : String(o.taper),
      // 3.372.0 (Tim: "when user alt+drag the face should rotate on it's normal"): the end cap TWISTED (degrees over the length,
      // round the profile's middle) and SCALED (% of the start) - the 📏 Sketcher's Alt / Ctrl+drag of an extrusion's end face
      twist: o.twist == null || o.twist === "" ? "0" : String(o.twist), scale: o.scale == null || o.scale === "" ? "100" : String(o.scale) });
    if (t === "revolve") Object.assign(o, { angle: o.angle == null ? "360" : String(o.angle), axis: o.axis == null ? "y" : o.axis, mode: MODES.includes(o.mode) ? o.mode : "join", profiles: o.profiles == null ? "all" : o.profiles, z: o.z == null ? "0" : String(o.z) });
    // 3.146.0: edges "picked" = only the edges picked on the canvas (refs [{p (an edge's middle), n1, n2 (its two faces' outward
    // normals - where the size handle goes)}], found again by the nearest edge to p when the body is rebuilt; Fusion's way)
    const edgesOf = (o) => (EDGE_SETS.includes(o.edges) || (o.edges === "picked" && Array.isArray(o.refs) && o.refs.length) ? o.edges : "all");
    const refsOf = (o) => (o.edges === "picked" && Array.isArray(o.refs) ? o.refs.filter((r) => r && Array.isArray(r.p)).map((r) => Object.assign({ p: r.p.map((x) => +x || 0) }, Array.isArray(r.n1) && Array.isArray(r.n2) ? { n1: r.n1.map((x) => +x || 0), n2: r.n2.map((x) => +x || 0) } : {})) : undefined);
    if (t === "fillet" || t === "chamfer" || t === "shell") { if (!/^(?:-?[xy]|-z)$/.test(o.up || "")) delete o.up; }   // 3.572.0: which way is up in the solid's own space, when it is not z
    if (t === "fillet") { Object.assign(o, { radius: o.radius == null ? "2" : String(o.radius), edges: edgesOf(o) }); if (o.edges === "picked") o.refs = refsOf(o); else delete o.refs; }
    if (t === "chamfer") { Object.assign(o, { dist: o.dist == null ? "2" : String(o.dist), edges: edgesOf(o) }); if (o.edges === "picked") o.refs = refsOf(o); else delete o.refs;
      // 3.488.0: C = two distances (the second along the other face; flip = the sides swapped) - Shift+C / older ones: one distance, equal
      if (o.dist2 != null && o.dist2 !== "") { o.dist2 = String(o.dist2); o.flip = !!o.flip; } else { delete o.dist2; delete o.flip; } }
    if (t === "split") {
      // 3.169.0: ⌿ plane "any" = a plane of any slant in the solid's own space: n (its normal) · q + c ≥ 0 is the "pos" side (the
      // Sketcher's ✂ section cut made real)
      const n = Array.isArray(o.n) && o.n.length === 3 && o.n.every((x) => Number.isFinite(+x)) ? o.n.map(Number) : null, nl = n ? Math.hypot(n[0], n[1], n[2]) : 0;
      Object.assign(o, { plane: nl > 1e-9 && o.plane === "any" ? "any" : ["XY", "XZ", "YZ"].includes(o.plane) ? o.plane : "XY", offset: o.offset == null ? "0" : String(o.offset), keep: o.keep === "neg" ? "neg" : "pos" });
      if (o.plane === "any") { o.n = n.map((x) => Math.round((x / nl) * 1e9) / 1e9); o.c = o.c == null ? "0" : String(o.c); } else { delete o.n; delete o.c; }
    }
    if (t === "shell") Object.assign(o, { thick: o.thick == null ? "2" : String(o.thick), face: ["top", "bottom", "none"].includes(o.face) ? o.face : "top" });
    // 3.325.0: ⌐ a sheet metal FLANGE (FUSION-GAP 12, ppsheet.js) on picked thin side faces of a sheet (refs [{p, n}]): a bend of the sheet's
    // thickness (body.sheet.t) round radius (blank = the sheet's rule, body.sheet.r) by angle°, then a straight wall of length; side up / down
    if (t === "flange") Object.assign(o, { refs: (Array.isArray(o.refs) ? o.refs : []).filter((r) => r && Array.isArray(r.p)).map((r) => ({ p: r.p.map((x) => +x || 0), n: Array.isArray(r.n) ? r.n.map((x) => +x || 0) : [1, 0, 0] })),
      length: o.length == null ? "20" : String(o.length), angle: o.angle == null ? "90" : String(o.angle), radius: o.radius == null ? "" : String(o.radius), side: o.side === "down" ? "down" : "up",
      lenRef: o.lenRef === "wall" || o.lenRef === "outside" ? o.lenRef : "",
      taper: o.taper == null || o.taper === "" ? "" : String(o.taper),
      // 3.367.0: Extent - the whole side ("") or PARTIAL (off1 / off2 = offsets from the side's two ends), its BEND RELIEFS ("" rectangular,
      // "round", "none" = a tear relief; rw / rd = their width / depth, "" = the sheet's thickness / r + t), and a HEM ("" = a flange,
      // "flat" = folded back with a gap of half the thickness, "open" = a gap of the thickness)
      extent: o.extent === "partial" ? "partial" : "", off1: o.off1 == null || o.off1 === "" ? "0" : String(o.off1), off2: o.off2 == null || o.off2 === "" ? "0" : String(o.off2),
      relief: o.relief === "round" || o.relief === "none" ? o.relief : "", rw: o.rw == null ? "" : String(o.rw), rd: o.rd == null ? "" : String(o.rd),
      hem: o.hem === "flat" || o.hem === "open" ? o.hem : "" });   // 3.356.0: 🧴 a GLUE TAB = a flange with its two ends cut in at taper° ("" = square ends)   // 3.355.0: what Length measures ("" = the sheet's rule)
    // 3.131.0: COMBINE (Fusion's Combine) - another body of the 3D layer (a copy: its params / features / snap) joined / cut /
    // intersected; steps = the move from its place into this body's own space ([["t", [x, y, z]] | ["r", "x"|"y"|"z", deg]])
    // 3.132.0: LOFT between profiles (sketches: 2+ ids, zs: their heights) and SWEEP a profile (sketch) along a path (path = a layer id)
    if (t === "loft") Object.assign(o, { sketches: Array.isArray(o.sketches) ? o.sketches : [], zs: (Array.isArray(o.zs) ? o.zs : []).map(String), ruled: !!o.ruled, mode: MODES.includes(o.mode) ? o.mode : "join" });
    // 3.228.0: 🧵 a loft's sections moved by their spine nodes (ppspine.js): offs[i] = [dx, dy, dz] (mm) for section i
    if (t === "loft") { if (Array.isArray(o.offs) && o.offs.some((x) => Array.isArray(x))) o.offs = o.sketches.map((_, i) => (Array.isArray(o.offs[i]) ? o.offs[i].map((x) => +x || 0).slice(0, 3) : [0, 0, 0])); else delete o.offs; }
    if (t === "sweep") Object.assign(o, { path: o.path == null ? null : o.path, mode: MODES.includes(o.mode) ? o.mode : "join",
      // 3.166.0: a 3D path's sweep - twist (degrees over the path), the end's size (% of the start, the profile's X / Y),
      // round (the corners of a path of straight lines rounded by this radius - a profile cannot turn a sharp corner)
      twist: o.twist == null ? "0" : String(o.twist), scaleX: o.scaleX == null ? "100" : String(o.scaleX), scaleY: o.scaleY == null ? "100" : String(o.scaleY), round: o.round == null ? "0" : String(o.round),
      // 3.168.0: ◎ stations - the profile's size (% X / Y) and turn (°) at a place along the path (t 0 … 1), blended in between
      stations: (Array.isArray(o.stations) ? o.stations : []).filter((q) => q && Number.isFinite(+q.t) && +q.t > 0 && +q.t < 1)
        .map((q) => Object.assign({ t: Math.round(+q.t * 1e6) / 1e6, sx: q.sx == null ? "100" : String(q.sx), sy: q.sy == null ? "100" : String(q.sy), a: q.a == null ? "0" : String(q.a) },
          // 3.172.0: a station's own SHAPE (round ⌀ sd / rect sw × sh) - the profile blends into it by the station and keeps it on
          q.shape === "round" || q.shape === "rect" ? { shape: q.shape, sd: q.sd == null ? "50" : String(q.sd), sw: q.sw == null ? "50" : String(q.sw), sh: q.sh == null ? "50" : String(q.sh) } : {})).sort((a, b) => a.t - b.t) });
    // 3.171.0: ⊚ a PIPE - the profile made here instead of a drawn face: pshape round (⌀ dia) | rect (pw × ph), wall = a hollow
    // pipe's wall (0 = solid); no sketch needed
    if (t === "sweep") { if (o.pshape === "round" || o.pshape === "rect") Object.assign(o, { dia: o.dia == null ? "50" : String(o.dia), pw: o.pw == null ? "50" : String(o.pw), ph: o.ph == null ? "50" : String(o.ph), wall: o.wall == null ? "0" : String(o.wall) }); else delete o.pshape; }
    // 3.139.0 (Tim: "allow user to select edge or face or vertex on a body and extrude that face or edge (will create a new
    // face) or vertex (will create a new edge)"): ref = where it was picked, in the body's own space - a face {p (a point
    // inside it), n (its outward normal)}, an edge {p (its middle), a, b}, a vertex {p}; found again by that point when
    // the body is rebuilt (the nearest face / edge), so they follow the features before them.
    //   pushface  the face pushed / pulled along its normal: dist > 0 = joined (a boss), < 0 = cut (a pocket)
    //   edgeface  the edge swept along dir = a NEW FACE (a sheet);  vertline  the vertex along dir = a NEW EDGE (a line)
    //   dir: "out" (vo - away from the body, set when picked) | "x" | "y" | "z" | "-x" | "-y" | "-z" | "free" (3.144.0: vec -
    //        any way at all, the edge / vertex dragged freely like Blender's grab; dist = how far along it)
    // 3.170.0: ⤳ FACESWEEP - a picked face (ref) swept out along its normal by dist (a minus = into the solid, a cut), bent by
    // angle (°) toward bv (a direction in the solid's own space, in the face's plane), its end scaled scaleX / scaleY % (X =
    // the bend's way, else the face's own X); bend = the world-axis word it was picked as (the panel's)
    if (t === "facesweep") Object.assign(o, { ref: o.ref && Array.isArray(o.ref.p) ? o.ref : { p: [0, 0, 0] }, dist: o.dist == null ? "20" : String(o.dist), angle: o.angle == null ? "0" : String(o.angle),
      bv: Array.isArray(o.bv) && o.bv.length === 3 && o.bv.every((x) => Number.isFinite(+x)) && Math.hypot(...o.bv.map(Number)) > 1e-9 ? o.bv.map(Number) : null, bend: typeof o.bend === "string" ? o.bend : "none",
      scaleX: o.scaleX == null ? "100" : String(o.scaleX), scaleY: o.scaleY == null ? "100" : String(o.scaleY) });
    if (t === "pushface" || t === "edgeface" || t === "vertline") Object.assign(o, { ref: o.ref && Array.isArray(o.ref.p) ? o.ref : { p: [0, 0, 0] }, dist: o.dist == null ? "20" : String(o.dist),
      dir: ["out", "x", "y", "z", "-x", "-y", "-z", "free"].includes(o.dir) ? o.dir : "out", vo: Array.isArray(o.vo) ? o.vo : [0, 0, 1] });
    // 3.145.0: vmove  the body's own corners moved: moves [{p (where it is, the body's space), d (by how much)}] - the faces
    //        round them rebuilt flat (or in triangles when they bend); straight-edged faces only
    //        offsetface  a face's outline offset INTO it by inset (Blender's Inset / SketchUp's Offset) - the face split in two
    //        (the inner one can be picked and pushed); depth (not 0) pushes / sinks the inner face at once
    if (t === "vmove") o.moves = (Array.isArray(o.moves) ? o.moves : []).filter((m) => m && Array.isArray(m.p) && Array.isArray(m.d)).map((m) => ({ p: m.p.map((x) => +x || 0), d: m.d.map((x) => +x || 0) }));
    // 3.214.0: ⌒ EDGECURVE - a solid's edge made one Bézier curve: ref {p (its middle), a, b (its ends)}; h [d1, d2] = the handles
    //        as offsets from end a / end b (so they follow the edge when an earlier feature moves it); how "plane" (📐 the handles
    //        kept in the plane of the face fn - it stays flat) | "free" (🌐); fname = that face's name; fns = the flat faces on the
    //        edge when it was curved [{n, name}] (the menu's 📐 choices)
    // 3.215.0: ⬍ FACEOFFSET - picked faces (refs [{p, n}]) moved out (dist > 0) / in along their normals, the faces round them following
    // 3.242.0: 🗺 a depth map on faces (Blender's Displace) - map {w, h, g: base64 grey bytes}, strength / mid / smooth / grid / fade
    if (t === "displace") { const mp = o.map && typeof o.map === "object" ? o.map : {}, num = (v, lo, hi, d) => { const x = parseFloat(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
      Object.assign(o, { refs: (Array.isArray(o.refs) ? o.refs : []).filter((r) => r && Array.isArray(r.p)).map((r) => ({ p: r.p.map((x) => +x || 0), n: Array.isArray(r.n) ? r.n.map((x) => +x || 0) : [0, 0, 1] })),
        map: { w: Math.max(1, Math.min(1024, Math.round(+mp.w || 1))), h: Math.max(1, Math.min(1024, Math.round(+mp.h || 1))), g: typeof mp.g === "string" ? mp.g : "", name: typeof mp.name === "string" ? mp.name.slice(0, 120) : "", src: ["file", "ai", "canvas", "paint"].includes(mp.src) ? mp.src : "file", key: typeof mp.key === "string" ? mp.key.replace(/[^\w-]/g, "").slice(0, 40) : "" },   // 3.291.0: + key (🎨 painted in the image editor - its 💾 finds the step by it)
        strength: o.strength == null ? "5" : String(o.strength), mid: num(o.mid, 0, 1, 0.5), invert: !!o.invert, smooth: num(o.smooth, 0, 40, 1), grid: Math.round(num(o.grid, 4, 48, 20)), fade: num(o.fade, 0, 0.5, 0.08),
        spread: o.spread === "each" ? "each" : "one", rim: o.rim === "move" ? "move" : "fixed", detail: o.detail === "pixel" ? "pixel" : "smooth" }); }
    if (t === "faceoffset") Object.assign(o, { refs: (Array.isArray(o.refs) ? o.refs : []).filter((r) => r && Array.isArray(r.p)).map((r) => ({ p: r.p.map((x) => +x || 0), n: Array.isArray(r.n) ? r.n.map((x) => +x || 0) : [0, 0, 1] })), dist: o.dist == null ? "5" : String(o.dist) });
    if (t === "edgecurve") {
      const v3 = (a, d) => (Array.isArray(a) && a.length === 3 && a.every((x) => Number.isFinite(+x)) ? a.map((x) => +x) : d);
      const rf = o.ref || {};
      Object.assign(o, { ref: { p: v3(rf.p, [0, 0, 0]), a: v3(rf.a, [0, 0, 0]), b: v3(rf.b, [0, 0, 0]) }, h: [0, 1].map((k) => v3(Array.isArray(o.h) ? o.h[k] : null, [0, 0, 0])),
        how: o.how === "free" ? "free" : "plane", fn: v3(o.fn, null), fname: typeof o.fname === "string" ? o.fname : "",
        fns: (Array.isArray(o.fns) ? o.fns : []).filter((x) => x && Array.isArray(x.n)).map((x) => ({ n: v3(x.n, [0, 0, 1]), name: String(x.name || "") })) });
      if (o.how === "plane" && !o.fn) o.how = "free";
    }
    if (t === "offsetface") Object.assign(o, { ref: o.ref && Array.isArray(o.ref.p) ? o.ref : { p: [0, 0, 0], n: [0, 0, 1] }, inset: o.inset == null ? "5" : String(o.inset), depth: o.depth == null ? "0" : String(o.depth) });
    // 3.148.0: pattern  copies of a feature's own material (of = its id - a boss, a pocket, raised text …) or of the whole body so
    //        far (of empty): kind rect = count × spacing along dir (+ count2 × spacing2 along dir2), circ = count round the axis
    //        through center over angle (360 = evenly all the way round); at = where its handle sits (the body's space)
    //        mirror   a feature's material (or the whole body) mirrored across a plane: normal axis x / y / z or n (a picked face),
    //        through o
    const DIRN = ["x", "y", "z", "-x", "-y", "-z"], v3n = (a, d) => (Array.isArray(a) && a.length === 3 ? a.map((x) => +x || 0) : d);
    if (t === "pattern") Object.assign(o, { of: o.of == null || o.of === "" ? null : String(o.of), kind: o.kind === "circ" ? "circ" : "rect", dir: DIRN.includes(o.dir) ? o.dir : "x", count: o.count == null ? "3" : String(o.count), spacing: o.spacing == null ? "20" : String(o.spacing),
      dir2: DIRN.includes(o.dir2) ? o.dir2 : "y", count2: o.count2 == null ? "1" : String(o.count2), spacing2: o.spacing2 == null ? "20" : String(o.spacing2), axis: DIRN.includes(o.axis) ? o.axis : "z", angle: o.angle == null ? "360" : String(o.angle), center: v3n(o.center, [0, 0, 0]), at: v3n(o.at, [0, 0, 0]) });
    if (t === "mirror") Object.assign(o, { of: o.of == null || o.of === "" ? null : String(o.of), axis: ["x", "y", "z", "face", "plane"].includes(o.axis) ? o.axis : "x", planeId: o.planeId == null || o.planeId === "" ? null : String(o.planeId), n: v3n(o.n, [1, 0, 0]), o: v3n(o.o, [0, 0, 0]) });
    if (t === "dimface") {                                               // 3.153.0: a DRIVING distance between two parallel faces (a: {p, n}, b: {p, n}); move b | a | sym
      const r = (x) => ({ p: v3n(x && x.p, [0, 0, 0]), n: v3n(x && x.n, [0, 0, 1]) });
      Object.assign(o, { a: r(o.a), b: r(o.b), value: o.value == null ? "10" : String(o.value), move: ["a", "b", "sym"].includes(o.move) ? o.move : "b" });
    }
    if (t === "hole") Object.assign(o, {                                 // 3.151.0: holes at picked points (the body's space: p on the face, n its outward normal)
      pts: (Array.isArray(o.pts) ? o.pts : []).filter((q) => q && Array.isArray(q.p)).map((q) => ({ p: v3n(q.p, [0, 0, 0]), n: v3n(q.n, [0, 0, 1]) })),
      kind: ["simple", "cbore", "csink"].includes(o.kind) ? o.kind : "simple", dia: o.dia == null ? "6" : String(o.dia), depth: o.depth == null ? "10" : String(o.depth), thru: !!o.thru,
      cbDia: o.cbDia == null ? "11" : String(o.cbDia), cbDepth: o.cbDepth == null ? "4" : String(o.cbDepth), csDia: o.csDia == null ? "12" : String(o.csDia), csAngle: o.csAngle == null ? "90" : String(o.csAngle), tip: o.tip === "drill" ? "drill" : "flat" });
    if (t === "wrap") Object.assign(o, {                                 // 3.150.0: a pattern layer wrapped round the body, each piece pushed in / out along its normal
      sketch: o.sketch == null ? null : o.sketch, map: ["cyl", "sphere", "plane", "even"].includes(o.map) ? o.map : "cyl", axis: ["x", "y", "z"].includes(o.axis) ? o.axis : "z",
      fit: o.fit === "own" ? "own" : "around", depth: o.depth == null ? "-1" : String(o.depth), prof: o.prof === "round" ? "round" : "flat",
      rep: o.rep == null ? "1" : String(o.rep), rep2: o.rep2 == null ? "1" : String(o.rep2), gap: o.gap == null ? "0" : String(o.gap), count: o.count == null ? "300" : String(o.count), size: o.size == null ? "4" : String(o.size) });
    // 3.176.0: ✏ SURFSKETCH - a sketch drawn on the TANGENT PLANE at a point of the body (at: {o (the point), x (the plane's X),
    // n (the outward normal)}, the body's space) and laid onto the surface: how "project" (straight down the plane's normal) |
    // "wrap" (a decal - lengths kept along a sphere / cylinder / cone); its profiles turned (turn °), sized (size %) and moved
    // (ox, oy, the plane's mm) before they are laid. No material - later steps (emboss …) use it; the engine gives its curves.
    if (t === "surfsketch") {
      const v3a = (a, d) => (Array.isArray(a) && a.length === 3 && a.every((x) => Number.isFinite(+x)) ? a.map(Number) : d), at = o.at || {};
      Object.assign(o, { sketch: o.sketch == null ? null : o.sketch, at: { o: v3a(at.o, [0, 0, 0]), x: v3a(at.x, [1, 0, 0]), n: v3a(at.n, [0, 0, 1]) }, how: o.how === "wrap" ? "wrap" : "project",
        turn: o.turn == null ? "0" : String(o.turn), size: o.size == null ? "100" : String(o.size), ox: o.ox == null ? "0" : String(o.ox), oy: o.oy == null ? "0" : String(o.oy),
        // 3.177.0: what it does - sketch (only its curves) | emboss (raised by height, its top the surface moved out: it follows
        // the surface) | deboss (sunk, its floor follows the surface); flat = a flat top / floor at height from the touch point
        use: ["emboss", "deboss", "boss", "pocket", "cut", "path"].includes(o.use) ? o.use : "sketch", height: o.height == null ? "1" : String(o.height), flat: !!o.flat,   // 3.178.0: + boss / pocket / cut (through)
        // 3.179.0: 〰 path - a round pipe ⌀ dia along the sketch's OPEN lines laid on the surface; place on (sitting on it) | half
        // (half sunk) | groove (cut in, half deep)
        dia: o.dia == null ? "5" : String(o.dia), place: ["on", "half", "groove"].includes(o.place) ? o.place : "on" });
    }
    // 3.326.0: ⌐ FOLD the sheet along the sketch's ╱ line (sheet metal / card / paper - ppsheet.js): angle (1 - 180), radius (blank = the
    // sheet's rule), side up | down (mountain / valley), flip = the other side of the line moves
    // 3.355.0 (Tim: "seam lines" - a slit, a glue / join line or a score, each its own colour): a SEAM along the sketch's ╱ line on sheet
    // metal / card / paper - slit = cut right through, kerf wide (it opens when the sheet is folded); glue = where a tab / edge is joined;
    // score = marked, not folded (glue and score change no geometry - they show on the model and in the flat pattern in their colours)
    if (t === "surfsketch" && f.use === "seam") Object.assign(o, { use: "seam", seam: SEAMS.includes(o.seam) ? o.seam : "score", kerf: o.kerf == null || o.kerf === "" ? "0.3" : String(o.kerf) });
    if (t === "surfsketch" && f.use === "fold") Object.assign(o, { use: "fold", angle: o.angle == null ? "90" : String(o.angle), radius: o.radius == null ? "" : String(o.radius), side: o.side === "down" ? "down" : "up", flip: !!o.flip });
    if (t === "plane") {                                                 // 3.149.0: a construction plane - no material; planeOf(f) = {o, n}
      const r = (x) => ({ p: v3n(x && x.p, [0, 0, 0]), n: v3n(x && x.n, [0, 0, 1]) });
      Object.assign(o, { how: ["offset", "angle", "mid", "three"].includes(o.how) ? o.how : "offset", ref: r(o.ref), dist: o.dist == null ? "20" : String(o.dist), angle: o.angle == null ? "45" : String(o.angle) });
      if (o.how === "angle") o.hinge = { p: v3n(o.hinge && o.hinge.p, o.ref.p), d: v3n(o.hinge && o.hinge.d, [1, 0, 0]) }; else delete o.hinge;
      if (o.how === "mid") o.ref2 = r(o.ref2); else delete o.ref2;
      if (o.how === "three") o.pts = [0, 1, 2].map((k) => v3n(Array.isArray(o.pts) ? o.pts[k] : null, [k === 1 ? 1 : 0, k === 2 ? 1 : 0, 0])); else delete o.pts;
    }
    if ((t === "edgeface" || t === "vertline") && Array.isArray(o.vec) && o.vec.length === 3) o.vec = o.vec.map((x) => +x || 0); else if (t === "edgeface" || t === "vertline") delete o.vec;
    // 3.226.0: 🧵 SPINE - a node of the solid's spine (ext/pushpulldock/ppspine.js) moved: node = its key (a feature id + which), d = by how
    //        much (mm, the body's space), carry = everything past it moves too (else it bends there), follow = a shared node's branch
    //        moves with it; planes / acts = the cuts as worked out when it was made (plan() works them out again when PPSpine is there)
    if (t === "spine") {
      const pl = (x) => ({ p: v3n(x && x.p, [0, 0, 0]), n: v3n(x && x.n, [0, 0, 1]) });
      Object.assign(o, { node: String(o.node || ""), d: v3n(o.d, [0, 0, 0]), carry: !!o.carry, follow: o.follow !== false, planes: (Array.isArray(o.planes) ? o.planes : []).map(pl),
        acts: (Array.isArray(o.acts) ? o.acts : []).map((x) => (["keep", "hi", "lo", "move"].includes(x) ? x : "keep")),
        branches: (Array.isArray(o.branches) ? o.branches : []).map(pl) });   // 3.227.0: + the branches that bend along
      if (o.add) { o.add = true; o.at = v3n(o.at, [0, 0, 0]); } else { delete o.add; delete o.at; }   // 3.227.0: a node added (double-click) - no material
    }
    if (t === "combine") Object.assign(o, { mode: ["join", "cut", "intersect"].includes(o.mode) ? o.mode : "join", tool: o.tool || { params: [], features: [] }, steps: Array.isArray(o.steps) ? o.steps : [] });
    // 3.307.0: ⤒ STEPBASE - a STEP file's solid as the start of a body (no history: its faces are pushed / filleted by the steps after
    //        it): file = a .step / .stp in the project's models3d (routes/stepFiles.js), part = which solid of the file (-1 = all of
    //        them as one), span = its size (mm - the drawing's tolerance), mode as an extrude's
    if (t === "stepbase") { const pt = Math.round(+o.part); Object.assign(o, { file: String(o.file || "").replace(/[\\/]+/g, "").slice(0, 160), part: Number.isFinite(pt) && pt >= 0 ? pt : -1, span: +o.span > 0 ? +o.span : 100, mode: MODES.includes(o.mode) ? o.mode : "join" }); }
    return o;
  }
  /** 3.222.0 (🔗 W1 - ppweld.js): a welded boss / pocket's slide in the plane it was drawn on -> combine steps done BEFORE its own:
      {x, y (mm), turn (deg), cx, cy (the turn's centre)} in the tool's own space (its Z = the host face's normal) */
  function slideSteps(sl) {
    if (!sl || typeof sl !== "object") return [];
    const x = +sl.x || 0, y = +sl.y || 0, a = +sl.turn || 0, cx = +sl.cx || 0, cy = +sl.cy || 0;
    if (Math.abs(a) > 1e-9) return [["t", [-cx, -cy, 0]], ["r", "z", a], ["t", [cx + x, cy + y, 0]]];
    return Math.abs(x) > 1e-9 || Math.abs(y) > 1e-9 ? [["t", [x, y, 0]]] : [];
  }
  function newBody(o) {
    return Object.assign({ v: 1, params: [], features: [], view: { yaw: -35, pitch: 25, roll: 0 }, look: { color: "#b8c4d0", metal: 0.1, rough: 0.45, edges: true, edgeColor: "#1b2733" } }, o || {});
  }
  /** body -> {job, errors: [{id, msg}], values}; sketchOf(layerId) -> the sketch data (s) | null; K = PCSketch */
  /** 3.132.0: the biggest profile; segments moved by (dx, dy) */
  const biggest = (prs) => (prs || []).slice().sort((a, b) => (b.area || 0) - (a.area || 0))[0] || null;
  /* ---------------- 3.166.0: THE SWEEP CORE - a 3D path (Bézier nodes) and the profile placed along it ----------------
     path3 = {nodes: [{p: [x, y, z], i?: [x, y, z] (the handle coming in), o?: (going out)}], closed?} in the body's own space;
     a span between two nodes is a cubic (a node without a handle = a straight span's end). */
  const v3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]), unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
  /** the corners of straight spans rounded by r (a node without handles between two straight spans -> two nodes + handles; a
      quarter circle's handle length 0.5523 r … scaled to the corner's angle) */
  function roundCorners(nodes, r, closed) {
    if (!(r > 0) || nodes.length < 3) return nodes.map((n) => Object.assign({}, n));
    const N = nodes.length, out = [];
    nodes.forEach((n, i) => {
      const prev = closed ? nodes[(i - 1 + N) % N] : nodes[i - 1], next = closed ? nodes[(i + 1) % N] : nodes[i + 1];
      if (!prev || !next || n.i || n.o) { out.push(Object.assign({}, n)); return; }
      // 3.167.0: the spans' directions AT the corner - toward a neighbour's handle when its span is curved
      const a = v3.sub(prev.o || prev.p, n.p), b = v3.sub(next.i || next.p, n.p);
      const la = Math.min(v3.len(a), v3.len(v3.sub(prev.p, n.p))), lb = Math.min(v3.len(b), v3.len(v3.sub(next.p, n.p)));
      const ang = Math.acos(Math.max(-1, Math.min(1, v3.dot(a, b) / (la * lb || 1))));   // the angle between the spans (π = straight on)
      if (!(la > 0) || !(lb > 0) || Math.PI - ang < 1e-3) { out.push(Object.assign({}, n)); return; }
      const d = Math.min(r / Math.tan(ang / 2), la / 2, lb / 2), ua = v3.unit(a), ub = v3.unit(b);
      const k = (4 / 3) * Math.tan((Math.PI - ang) / 4) * (d * Math.tan(ang / 2)) / (d || 1);   // the circle's handle along the tangent
      const p1 = v3.add(n.p, v3.mul(ua, d)), p2 = v3.add(n.p, v3.mul(ub, d)), h = Math.min(d, d * k);
      const q = (v) => v.map((x) => Math.round(x * 1e9) / 1e9);
      out.push({ p: q(p1), o: q(v3.add(p1, v3.mul(ua, -h))) }, { p: q(p2), i: q(v3.add(p2, v3.mul(ub, -h))) });
    });
    return out;
  }
  /** a span's four points */
  function spanOf(a, b) {
    const P0 = a.p, P3 = b.p, third = v3.mul(v3.sub(P3, P0), 1 / 3);
    return [P0, a.o || v3.add(P0, third), b.i || v3.sub(P3, third), P3];
  }
  const bez = (S, t) => { const u = 1 - t; return [0, 1, 2].map((k) => u * u * u * S[0][k] + 3 * u * u * t * S[1][k] + 3 * u * t * t * S[2][k] + t * t * t * S[3][k]); };
  const bezD = (S, t) => { const u = 1 - t; return [0, 1, 2].map((k) => 3 * u * u * (S[1][k] - S[0][k]) + 6 * u * t * (S[2][k] - S[1][k]) + 3 * t * t * (S[3][k] - S[2][k])); };
  const curved = (a, b) => !!(a.o || b.i);
  /** points + tangents along the path: a straight span = its ends only (more when the profile twists / grows along it), a curved
      span = `per` steps; t = 0 … 1 along the whole length */
  function samplePath(path3, per, extra) {
    const nodes = path3.nodes || [], closed = !!path3.closed, spans = [];
    for (let i = 0; i + 1 < nodes.length; i++) spans.push(spanOf(nodes[i], nodes[i + 1]));
    if (closed && nodes.length > 2) spans.push(spanOf(nodes[nodes.length - 1], nodes[0]));
    const lenOf = (S) => { let L = 0, q = S[0]; for (let k = 1; k <= 16; k++) { const r = bez(S, k / 16); L += v3.len(v3.sub(r, q)); q = r; } return L; };
    const lens = spans.map(lenOf), total = lens.reduce((a, b) => a + b, 0) || 1, pts = [];
    let acc = 0;
    spans.forEach((S, si) => {
      const isC = curved(closed && si === spans.length - 1 ? nodes[nodes.length - 1] : nodes[si], closed && si === spans.length - 1 ? nodes[0] : nodes[si + 1]);
      const n = Math.max(1, isC ? per : Math.ceil((lens[si] / total) * extra));
      for (let k = si === 0 ? 0 : 1; k <= n; k++) { const t = k / n; pts.push({ p: bez(S, t), d: v3.unit(bezD(S, t)), t: (acc + lens[si] * t) / total }); }
      acc += lens[si];
    });
    return { pts, length: total };
  }
  /** rotation-minimising frames (double reflection - Wang et al. 2008): the profile's X carried along without a sudden flip */
  function rmf(pts, x0) {
    const F = [];
    let r = v3.unit(v3.sub(x0, v3.mul(pts[0].d, v3.dot(x0, pts[0].d))));
    if (!(v3.len(r) > 0.5) || !Number.isFinite(r[0])) r = v3.unit(v3.cross(pts[0].d, Math.abs(pts[0].d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    F.push(r);
    for (let i = 0; i + 1 < pts.length; i++) {
      const v1 = v3.sub(pts[i + 1].p, pts[i].p), c1 = v3.dot(v1, v1);
      if (c1 < 1e-18) { F.push(r); continue; }
      const rL = v3.sub(r, v3.mul(v1, (2 / c1) * v3.dot(v1, r))), tL = v3.sub(pts[i].d, v3.mul(v1, (2 / c1) * v3.dot(v1, pts[i].d)));
      const v2 = v3.sub(pts[i + 1].d, tL), c2 = v3.dot(v2, v2);
      r = c2 < 1e-18 ? rL : v3.sub(rL, v3.mul(v2, (2 / c2) * v3.dot(v2, rL)));
      r = v3.unit(v3.sub(r, v3.mul(pts[i + 1].d, v3.dot(r, pts[i + 1].d))));
      F.push(r);
    }
    return F;
  }
  /** the stations a 3D sweep is lofted through: [{o, x, n, s: [sx, sy], a (radians)}] - the profile centred on the path, its X
      along x0 at the start (turned square to the path), twisted / grown evenly along the length */
  function sweepStations(path3, x0, opt) {
    const o = Object.assign({ twist: 0, sx: 1, sy: 1, per: 10, keys: [] }, opt || {});
    const keys = (o.keys || []).filter((k) => k.t > 0 && k.t < 1).sort((a, b) => a.t - b.t);
    const grows = Math.abs(o.sx - 1) > 1e-9 || Math.abs(o.sy - 1) > 1e-9 || keys.length;
    const extra = Math.ceil(Math.abs(o.twist) / 12) + (keys.length ? 24 : grows ? 6 : 0);
    const S = samplePath(path3, o.per, Math.max(1, extra));
    if (S.pts.length < 2) return [];
    // 3.168.0: a point EXACTLY at each ◎ station's t (between the two samples round it) - the pipe passes through its size / turn
    for (const k of keys) {
      const i = S.pts.findIndex((q) => q.t >= k.t - 1e-9);
      if (i <= 0 || Math.abs(S.pts[i].t - k.t) < 1e-6) continue;
      const A = S.pts[i - 1], B = S.pts[i], u = (k.t - A.t) / (B.t - A.t || 1);
      S.pts.splice(i, 0, { p: v3.add(A.p, v3.mul(v3.sub(B.p, A.p), u)), d: v3.unit(v3.add(A.d, v3.mul(v3.sub(B.d, A.d), u))), t: k.t, key: true });
    }
    S.pts.forEach((q) => { if (keys.some((k) => Math.abs(k.t - q.t) < 1e-6)) q.key = true; });
    // the size / turn along the path: start (1, 1, 0) → each station → the end (sx, sy, twist), straight between them
    const marks = [{ t: 0, sx: 1, sy: 1, a: 0 }].concat(keys.map((k) => ({ t: k.t, sx: k.sx, sy: k.sy, a: k.a }))).concat([{ t: 1, sx: o.sx, sy: o.sy, a: o.twist }]);
    const at = (t) => { let j = 0; while (j + 1 < marks.length - 1 && marks[j + 1].t <= t) j++; const A = marks[j], B = marks[j + 1], u = B.t > A.t ? Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t))) : 0;
      return { sx: A.sx + (B.sx - A.sx) * u, sy: A.sy + (B.sy - A.sy) * u, a: A.a + (B.a - A.a) * u }; };
    const X = rmf(S.pts, x0 || [1, 0, 0]);
    return S.pts.slice(0, 96).map((q, i) => { const m = at(q.t); return { o: q.p.map((v) => Math.round(v * 1e6) / 1e6), x: X[i], n: q.d, s: [m.sx, m.sy], a: m.a * Math.PI / 180, t: q.t, key: !!q.key }; });
  }
  /** the stations the profile is ADDED at (the pipe interpolates between them): the start, the end, and one every quarter turn
      of a twist (a turn of more than 180° between two would go the short way round) */
  function sweepKeys(st, twist) {
    const n = st.length; if (n < 2) return [0];
    const k = Math.max(1, Math.ceil(Math.abs(+twist || 0) / 90)), want = new Set([0, n - 1]);
    for (let j = 1; j < k; j++) { const t = j / k; let bi = 0; st.forEach((q, i) => { if (Math.abs(q.t - t) < Math.abs(st[bi].t - t)) bi = i; }); want.add(bi); }
    // 3.168.0: with ◎ stations the pipe gets the profile at EVERY station - between only a few it blends point by point (a
    // turn cuts the corners, a size dips), the size / turn blended straight from one station to the next
    if (st.some((q) => q.key)) st.forEach((q, i) => want.add(i));
    return [...want].sort((a, b) => a - b);
  }
  /** a profile's pieces scaled (sx, sy) and turned (a) about its centre - the loop at one station (arcs keep 3 points: a slightly
      uneven scale bends them a little, the loft follows) */
  function placeSegs(segs, sx, sy, a) {
    const c = Math.cos(a), s = Math.sin(a), f = (p) => { const x = p[0] * sx, y = p[1] * sy; return [x * c - y * s, x * s + y * c]; };
    const flat = [];                                                     // a full circle ("C": c, r) as two half arcs - they scale / turn like the rest
    segs.forEach((g) => { if (g.k !== "C") { flat.push(g); return; } const c = g.c, r = g.r; flat.push({ k: "A", a: [c[0] + r, c[1]], m: [c[0], c[1] + r], b: [c[0] - r, c[1]] }, { k: "A", a: [c[0] - r, c[1]], m: [c[0], c[1] - r], b: [c[0] + r, c[1]] }); });
    return flat.map((g) => { const o = { k: g.k, a: f(g.a), b: f(g.b) }; if (g.m) o.m = f(g.m); if (g.c1) o.c1 = f(g.c1); if (g.c2) o.c2 = f(g.c2); return o; });
  }
  function shiftSegs(segs, dx, dy) {
    const m = (p) => (p ? [p[0] + dx, p[1] + dy] : p);
    return (segs || []).map((g) => { const o = Object.assign({}, g); for (const k of ["a", "b", "c1", "c2", "m", "c"]) if (Array.isArray(g[k])) o[k] = m(g[k]); return o; });
  }
  /** 3.139.0: an edge / vertex extrusion's direction (a unit vector in the body's space) */
  function dirVec(f) {
    const A = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], "-x": [-1, 0, 0], "-y": [0, -1, 0], "-z": [0, 0, -1] }[f.dir];
    const fv = f.dir === "free" && Array.isArray(f.vec) && Math.hypot(+f.vec[0] || 0, +f.vec[1] || 0, +f.vec[2] || 0) > 1e-9 ? f.vec.map((x) => +x || 0) : null;   // 3.144.0
    const v = A || fv || (Array.isArray(f.vo) ? f.vo.map((x) => +x || 0) : [0, 0, 1]), l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  /** 3.149.0: a construction plane feature -> {o, n} (n a unit vector; the body's own space). offset: the face moved along its
      normal; angle: the face turned round the hinge (an edge's line) - right-hand round its direction; mid: half way between two
      parallel faces; three: through three points (a → b → c counter-clockwise seen from n's side). values = the parameters. */
  function planeOf(f, values) {
    const V = values || {}, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const U = (v, why) => { const l = Math.hypot(v[0], v[1], v[2]); if (!(l > 1e-9)) throw bad(why || "the plane has no direction"); return v.map((x) => x / l); };
    const r6 = (v) => v.map((x) => Math.round(x * 1e6) / 1e6);
    if (f.how === "angle") {
      const d = U(f.hinge.d, "the hinge edge has no length"), n0 = U(f.ref.n), a = (val(f.angle, V, "angle") * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), dn = cross(d, n0), k = dot(d, n0);
      return { o: r6(f.hinge.p), n: r6(U([0, 1, 2].map((i) => n0[i] * c + dn[i] * s + d[i] * k * (1 - c)))) };
    }
    if (f.how === "mid") {
      const n1 = U(f.ref.n), n2 = U(f.ref2.n); if (Math.abs(dot(n1, n2)) < 0.9999) throw bad("the two faces are not parallel");
      const h = dot(sub(f.ref2.p, f.ref.p), n1) / 2; return { o: r6(f.ref.p.map((x, i) => x + n1[i] * h)), n: r6(n1) };
    }
    if (f.how === "three") { const [a, b, c] = f.pts; return { o: r6(a), n: r6(U(cross(sub(b, a), sub(c, a)), "the three points are in a line")) }; }
    const n = U(f.ref.n), d = val(f.dist, V, "offset"); return { o: r6(f.ref.p.map((x, i) => x + n[i] * d)), n: r6(n) };
  }
  const AXV = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], "-x": [-1, 0, 0], "-y": [0, -1, 0], "-z": [0, 0, -1] };
  /** 3.163.0: how many features are built - body.roll (the timeline's marker, 1 … n; missing = all of them) */
  function rollOf(body) {
    const n = ((body && body.features) || []).length, r = body ? body.roll : null;
    return r == null || !Number.isFinite(+r) ? n : Math.max(1, Math.min(n, Math.round(+r)));
  }
  /** 3.171.0: 〰 a path of points made smooth - every inner point gets Bézier handles in line with its neighbours (a third of the
      way to each, as ✎ Path's ● Smooth); the ends stay as they are (a closed path: every point) */
  function smoothPath(nodes, closed) {
    const N = nodes.length, r = (v) => v.map((x) => Math.round(x * 1e6) / 1e6);
    return nodes.map((n, i) => {
      const pv = closed ? nodes[(i - 1 + N) % N] : nodes[i - 1], nx = closed ? nodes[(i + 1) % N] : nodes[i + 1];
      if (!pv || !nx) return { p: n.p.slice() };
      const d = v3.sub(nx.p, pv.p), L = v3.len(d); if (!(L > 1e-9)) return { p: n.p.slice() };
      const u = v3.mul(d, 1 / L);
      return { p: n.p.slice(), i: r(v3.sub(n.p, v3.mul(u, v3.len(v3.sub(n.p, pv.p)) / 3))), o: r(v3.add(n.p, v3.mul(u, v3.len(v3.sub(nx.p, n.p)) / 3))) };
    });
  }
  /* 3.172.0: ◎ SHAPES ALONG A PATH - every profile sampled on the same rays from its middle (96 + every straight piece's corner),
     each section along the path the point-by-point blend of the shape before and the one after (lines between them): a
     square becomes a circle smoothly; the profile must surround its middle (each ray meets it) */
  function loopPoly(segs) {
    const out = [];
    for (const g of placeSegs(segs, 1, 1, 0)) {
      if (g.k === "A" && g.m) {
        const [ax, ay] = g.a, [bx, by] = g.m, [cx, cy] = g.b, d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
        if (Math.abs(d) < 1e-12) { out.push(g.a); continue; }
        const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d, uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
        const r = Math.hypot(ax - ux, ay - uy), t0 = Math.atan2(ay - uy, ax - ux), tm = Math.atan2(by - uy, bx - ux), t1 = Math.atan2(cy - uy, cx - ux);
        const nm = (t) => { while (t < t0) t += 2 * Math.PI; while (t > t0 + 2 * Math.PI) t -= 2 * Math.PI; return t; };
        let e = nm(t1); if (nm(tm) > e) e -= 2 * Math.PI;
        const k = Math.max(8, Math.ceil(Math.abs(e - t0) / (Math.PI / 128)));
        for (let i = 0; i < k; i++) { const t = t0 + (e - t0) * (i / k); out.push([ux + r * Math.cos(t), uy + r * Math.sin(t)]); }
      } else if (g.k === "B" && g.c1) { for (let i = 0; i < 32; i++) { const t = i / 32, u = 1 - t; out.push([0, 1].map((j) => u * u * u * g.a[j] + 3 * u * u * t * g.c1[j] + 3 * u * t * t * g.c2[j] + t * t * t * g.b[j])); } }
      else out.push(g.a);
    }
    return out;
  }
  /** the farthest place a ray from the middle at th meets a polygon (-1 = it misses) */
  function rayDist(P, th) {
    const dx = Math.cos(th), dy = Math.sin(th); let best = -1;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-15) continue;
      const s = (p[0] * ey - p[1] * ex) / den, v = (p[0] * dy - p[1] * dx) / den;
      if (s > 1e-12 && v >= -1e-9 && v <= 1 + 1e-9) best = Math.max(best, s);
    }
    return best;
  }
  /** the rays: 96 even ones + each straight piece's ends (a rectangle's corners stay corners) */
  function morphAngles(loops) {
    const A = []; for (let i = 0; i < 96; i++) A.push((i * 2 * Math.PI) / 96);
    loops.forEach((segs) => segs.forEach((g) => { if (g.k === "L") [g.a, g.b].forEach((p) => { if (Math.hypot(p[0], p[1]) > 1e-9) A.push(((Math.atan2(p[1], p[0]) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)); }); }));
    A.sort((a, b) => a - b);
    return A.filter((a, i) => i === 0 || a - A[i - 1] > 1e-6).filter((a, i, B) => i < B.length - 1 || 2 * Math.PI - a > 1e-6);
  }
  /** a loop on the rays -> its points (refused when a ray misses: the shape does not surround its middle) */
  function radialPoly(segs, angs) {
    const P = loopPoly(segs);
    return angs.map((th) => { const r = rayDist(P, th); if (!(r > 0)) throw bad("a profile that changes shape must surround its middle (a ray from it misses the outline)"); return [Math.round(r * Math.cos(th) * 1e6) / 1e6, Math.round(r * Math.sin(th) * 1e6) / 1e6]; });
  }
  /** ◎ each station's section points: start profile -> the shaped stations (each blended into by the station, kept after) */
  function morphStations(st, prof0, shaped, wall, values) {
    if ((prof0.holes || []).length > 1) throw bad("a profile with more than one hole cannot change shape along the path");
    const profs = [prof0].concat(shaped.map((q, i) => { try { return pipeProfile({ pshape: q.shape, dia: q.sd, pw: q.sw, ph: q.sh, wall: String(wall) }, values); } catch (e) { throw bad("station " + (i + 1) + ": " + e.message); } }));
    if (profs.some((p) => (p.holes || []).length !== (prof0.holes || []).length)) throw bad("a hollow profile and a solid one cannot blend - the stations' shapes take the pipe's wall");
    const angs = morphAngles(profs.map((p) => p.outer).concat(...profs.map((p) => p.holes || [])));
    const rings = profs.map((p) => ({ o: radialPoly(p.outer, angs), h: (p.holes || []).map((h) => radialPoly(h, angs)) }));
    const marks = [{ t: 0, k: 0 }].concat(shaped.map((q, i) => ({ t: +q.t, k: i + 1 })));
    const mix = (A, B, u) => A.map((p, i) => [Math.round((p[0] + (B[i][0] - p[0]) * u) * 1e6) / 1e6, Math.round((p[1] + (B[i][1] - p[1]) * u) * 1e6) / 1e6]);
    st.forEach((q) => {
      let j = 0; while (j + 1 < marks.length && marks[j + 1].t <= q.t + 1e-9) j++;
      const A = rings[marks[j].k], nx = marks[j + 1];
      if (!nx) { q.poly = A.o; q.hpoly = A.h; return; }
      const B = rings[nx.k], u = (q.t - marks[j].t) / (nx.t - marks[j].t || 1);
      q.poly = mix(A.o, B.o, u); q.hpoly = A.h.map((h, i) => mix(h, B.h[i], u));
    });
    return st;
  }
  /** 3.171.0: ⊚ a pipe's profile (centred, mm) from its feature - round ⌀ dia / rect pw × ph, a wall = a hole inside */
  function pipeProfile(f, values) {
    const wall = val(f.wall, values, "wall");
    if (wall < 0) throw bad("the wall must be 0 (solid) or more");
    if (f.pshape === "round") {
      const r = val(f.dia, values, "diameter") / 2; if (!(r > 0)) throw bad("the diameter must be more than 0");
      if (wall > 0 && wall >= r) throw bad("the wall is as thick as the pipe is wide - set Wall 0 for a solid rod");
      return { outer: [{ k: "C", c: [0, 0], r }], holes: wall > 0 ? [[{ k: "C", c: [0, 0], r: r - wall }]] : [] };
    }
    const w = val(f.pw, values, "width"), h = val(f.ph, values, "height"); if (!(w > 0) || !(h > 0)) throw bad("the width and height must be more than 0");
    if (wall > 0 && (2 * wall >= w || 2 * wall >= h)) throw bad("the wall is as thick as the pipe is wide - set Wall 0 for a solid bar");
    const rect = (a, b) => [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]].map((p, i, A) => ({ k: "L", a: p, b: A[(i + 1) % 4] }));
    return { outer: rect(w, h), holes: wall > 0 ? [rect(w - 2 * wall, h - 2 * wall)] : [] };
  }
  /* ---------------- 3.176.0: ✏ A SKETCH ON A CURVED SURFACE (Tim, 4 Dec 2026: "fusion has difficulties with starting a new shape
     on a curved or irregular surface, first have to draw a plane then project to the surface which also has issues. can we
     automate it and make it so we can draw on the surface?") - drawn on the tangent plane at the clicked point, laid onto the
     surface: the maths both the engine (body3docc surfSketch) and the Sketcher's live preview (ppsurf.js) use. */
  const v3k = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; } };
  /** segments scaled by k round (0, 0), turned deg, then moved by (dx, dy) */
  function xformSegs(segs, k, deg, dx, dy) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), f = (p) => [k * (c * p[0] - s * p[1]) + dx, k * (s * p[0] + c * p[1]) + dy];
    return segs.map((g) => { const o = Object.assign({}, g); for (const q of ["a", "b", "m", "c1", "c2"]) if (g[q]) o[q] = f(g[q]); if (g.k === "C") { o.c = f(g.c); o.r = g.r * Math.abs(k); } return o; });
  }
  /** a loop as a closed polygon with no side longer than step (the curves in small turns) */
  function densePoly(segs, step) {
    const P = segPoly(segs, 4 * Math.PI / 180), out = [], st = step > 0 ? step : 1;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / st)); for (let j = 0; j < n; j++) out.push([p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]); });
    return out;
  }
  /** the tangent plane's frame: {o, n, X, Y} (Y = n × X) */
  function layFrame(at) { const n = v3k.unit(at.n), x0 = at.x || [1, 0, 0]; let X = v3k.sub(x0, v3k.mul(n, v3k.dot(x0, n))); if (Math.hypot(...X) < 1e-9) X = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; X = v3k.unit(v3k.sub(X, v3k.mul(n, v3k.dot(X, n)))); return { o: at.o.slice(), n, X, Y: v3k.cross(n, X) }; }
  /** (x, y) on the tangent plane -> {p, n} on the surface (n = the body's outward normal there):
      plane     the plane itself (Project lays it straight down n)
      sphere    {c, r}         a decal: the distance and the way from the touch point kept along great circles
      cylinder  {o, a, r}      unrolled: along the axis = along it, across = round it (an exact isometry)
      cone      {v, a, al}     unrolled into its flat sector (v = the apex, a = its axis toward the wide end, al = the half angle) */
  function layMap(kind, prm, at) {
    const F = layFrame(at), { n: n0, X } = F, P0 = F.o, sgn = (v) => (v3k.dot(v, n0) < 0 ? -1 : 1);
    const tframe = (N) => { const Xc = v3k.unit(v3k.sub(X, v3k.mul(N, v3k.dot(X, N)))); return [Xc, v3k.cross(N, Xc)]; };   // the plane's X / Y on the true surface's tangent plane
    if (kind === "sphere") {
      const c = prm.c, r = prm.r, rad0 = v3k.unit(v3k.sub(P0, c)), s = sgn(rad0), N = v3k.mul(rad0, s), [Xs, Ys] = tframe(N);
      return (x, y) => {
        const d = Math.hypot(x, y); if (d < 1e-12) { const p = v3k.add(c, v3k.mul(rad0, r)); return { p, n: N }; }
        const dir = v3k.unit(v3k.add(v3k.mul(Xs, x / d), v3k.mul(Ys, y / d))), g = d / r, q = v3k.add(v3k.mul(rad0, Math.cos(g)), v3k.mul(dir, Math.sin(g)));
        return { p: v3k.add(c, v3k.mul(q, r)), n: v3k.mul(q, s) };
      };
    }
    if (kind === "cylinder") {
      const a = v3k.unit(prm.a), w = v3k.sub(P0, prm.o), h0 = v3k.dot(w, a), rad0 = v3k.unit(v3k.sub(w, v3k.mul(a, h0))), T = v3k.cross(a, rad0), s = sgn(rad0), r = prm.r, [Xc, Yc] = tframe(v3k.mul(rad0, s));
      return (x, y) => {
        const d = v3k.add(v3k.mul(Xc, x), v3k.mul(Yc, y)), ph = v3k.dot(d, T) / r, q = v3k.add(v3k.mul(rad0, Math.cos(ph)), v3k.mul(T, Math.sin(ph)));
        return { p: v3k.add(v3k.add(prm.o, v3k.mul(a, h0 + v3k.dot(d, a))), v3k.mul(q, r)), n: v3k.mul(q, s) };
      };
    }
    if (kind === "cone") {
      const a = v3k.unit(prm.a), al = prm.al, ca = Math.cos(al), sa = Math.sin(al), w = v3k.sub(P0, prm.v), s0 = Math.hypot(...w);
      const rad0 = v3k.unit(v3k.sub(w, v3k.mul(a, v3k.dot(w, a)))), T = v3k.cross(a, rad0), g0 = v3k.add(v3k.mul(a, ca), v3k.mul(rad0, sa));
      const N0 = v3k.sub(v3k.mul(rad0, ca), v3k.mul(a, sa)), s = sgn(N0), [Xc, Yc] = tframe(v3k.mul(N0, s));
      return (x, y) => {
        const d = v3k.add(v3k.mul(Xc, x), v3k.mul(Yc, y)), gx = s0 + v3k.dot(d, g0), ty = v3k.dot(d, T), S = Math.hypot(gx, ty), ph = Math.atan2(ty, gx) / sa;
        const rho = v3k.add(v3k.mul(rad0, Math.cos(ph)), v3k.mul(T, Math.sin(ph)));
        return { p: v3k.add(prm.v, v3k.mul(v3k.add(v3k.mul(a, ca), v3k.mul(rho, sa)), S)), n: v3k.mul(v3k.sub(v3k.mul(rho, ca), v3k.mul(a, sa)), s) };
      };
    }
    return (x, y) => ({ p: v3k.add(P0, v3k.add(v3k.mul(F.X, x), v3k.mul(F.Y, y))), n: n0 });
  }
  /** 3.177.0: layMap turned round - a point q of the body -> {x, y (on the tangent plane, mm), h (how far out along the surface's
      normal from the laid surface)}: which side of a drawing's outline a piece of the body lies, the same for every kind */
  function layInv(kind, prm, at) {
    const F = layFrame(at), { n: n0, X } = F, P0 = F.o, sgn = (v) => (v3k.dot(v, n0) < 0 ? -1 : 1);
    const tframe = (N) => { const Xc = v3k.unit(v3k.sub(X, v3k.mul(N, v3k.dot(X, N)))); return [Xc, v3k.cross(N, Xc)]; };
    if (kind === "sphere") {
      const c = prm.c, r = prm.r, rad0 = v3k.unit(v3k.sub(P0, c)), s = sgn(rad0), [Xs, Ys] = tframe(v3k.mul(rad0, s));
      return (q) => {
        const w = v3k.sub(q, c), L = Math.hypot(...w), u = L > 1e-12 ? v3k.mul(w, 1 / L) : rad0, g = Math.acos(Math.max(-1, Math.min(1, v3k.dot(u, rad0))));
        const t = v3k.sub(u, v3k.mul(rad0, v3k.dot(u, rad0))), tl = Math.hypot(...t), dir = tl > 1e-12 ? v3k.mul(t, 1 / tl) : Xs;
        return { x: g * r * v3k.dot(dir, Xs), y: g * r * v3k.dot(dir, Ys), h: (L - r) * s };
      };
    }
    if (kind === "cylinder") {
      const a = v3k.unit(prm.a), w0 = v3k.sub(P0, prm.o), h0 = v3k.dot(w0, a), rad0 = v3k.unit(v3k.sub(w0, v3k.mul(a, h0))), T = v3k.cross(a, rad0), s = sgn(rad0), r = prm.r, [Xc, Yc] = tframe(v3k.mul(rad0, s));
      return (q) => {
        const w = v3k.sub(q, prm.o), al = v3k.dot(w, a) - h0, rv = v3k.sub(w, v3k.mul(a, al + h0)), ph = Math.atan2(v3k.dot(rv, T), v3k.dot(rv, rad0));
        const d = v3k.add(v3k.mul(a, al), v3k.mul(T, ph * r));
        return { x: v3k.dot(d, Xc), y: v3k.dot(d, Yc), h: (Math.hypot(...rv) - r) * s };
      };
    }
    if (kind === "cone") {
      const a = v3k.unit(prm.a), al = prm.al, ca = Math.cos(al), sa = Math.sin(al), w0 = v3k.sub(P0, prm.v), s0 = Math.hypot(...w0);
      const rad0 = v3k.unit(v3k.sub(w0, v3k.mul(a, v3k.dot(w0, a)))), T = v3k.cross(a, rad0), g0 = v3k.add(v3k.mul(a, ca), v3k.mul(rad0, sa));
      const N0 = v3k.sub(v3k.mul(rad0, ca), v3k.mul(a, sa)), s = sgn(N0), [Xc, Yc] = tframe(v3k.mul(N0, s));
      return (q) => {
        const w = v3k.sub(q, prm.v), rv = v3k.sub(w, v3k.mul(a, v3k.dot(w, a))), ph = Math.atan2(v3k.dot(rv, T), v3k.dot(rv, rad0));
        const rho = v3k.add(v3k.mul(rad0, Math.cos(ph)), v3k.mul(T, Math.sin(ph))), G = v3k.add(v3k.mul(a, ca), v3k.mul(rho, sa)), N = v3k.sub(v3k.mul(rho, ca), v3k.mul(a, sa));
        const S = v3k.dot(w, G), ps = ph * sa, d = v3k.add(v3k.mul(g0, S * Math.cos(ps) - s0), v3k.mul(T, S * Math.sin(ps)));
        return { x: v3k.dot(d, Xc), y: v3k.dot(d, Yc), h: v3k.dot(w, N) * s };
      };
    }
    return (q) => { const d = v3k.sub(q, P0); return { x: v3k.dot(d, F.X), y: v3k.dot(d, F.Y), h: v3k.dot(d, n0) }; };
  }
  /** a point (2D) inside a drawing's profiles: inside an outer loop and not in one of its holes (curves in small steps) */
  function inProfiles(profiles, p) {
    const inP = (P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1] || 1e-30) + a[0]) c = !c; } return c; };
    return (profiles || []).some((pr) => inP(segPoly(pr.outer, 3 * Math.PI / 180)) && !(pr.holes || []).some((h) => inP(segPoly(h, 3 * Math.PI / 180))));
  }
  /** every crossing of the ray o + t·d with a mesh {vertices, triangles}, nearest first: [{t, s}] (s < 0 = going in, by the
      triangle's winding; the same crossing through a shared edge counted once) */
  function rayHits(m, o, d) {
    const V = m.vertices, T = m.triangles, out = [];
    for (let i = 0; i + 2 < T.length; i += 3) {
      const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
      const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
      const pv = v3k.cross(d, e2), det = v3k.dot(e1, pv); if (Math.abs(det) < 1e-14) continue;
      const iv = 1 / det, tv = [o[0] - V[a], o[1] - V[a + 1], o[2] - V[a + 2]], u = v3k.dot(tv, pv) * iv; if (u < -1e-9 || u > 1 + 1e-9) continue;
      const qv = v3k.cross(tv, e1), v = v3k.dot(d, qv) * iv; if (v < -1e-9 || u + v > 1 + 1e-9) continue;
      const t = v3k.dot(e2, qv) * iv; if (t > 1e-9) { const g = v3k.cross(e1, e2); out.push({ t, s: v3k.dot(g, d) < 0 ? -1 : 1, n: v3k.unit(g) }); }   // 3.179.0: + n (the triangle's, by its winding = outward)
    }
    out.sort((p, q) => p.t - q.t);
    return out.filter((h, i) => !i || h.s !== out[i - 1].s || h.t - out[i - 1].t > 1e-7 * (1 + h.t));
  }
  /** a mesh's triangles in a uniform grid - ray crossings without testing every triangle: {hits(o, d) -> [{t, s}] like rayHits} */
  function rayIndex(m) {
    const V = m.vertices, T = m.triangles, nt = Math.floor(T.length / 3), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], V[i + k]); hi[k] = Math.max(hi[k], V[i + k]); }
    if (!nt) return { hits: () => [] };
    const ext = [0, 1, 2].map((k) => Math.max(hi[k] - lo[k], 1e-9)), pad = Math.max(...ext) * 1e-6;
    for (let k = 0; k < 3; k++) { lo[k] -= pad; hi[k] += pad; ext[k] += 2 * pad; }
    const h = Math.cbrt((ext[0] * ext[1] * ext[2]) / Math.max(1, nt / 2)) || Math.max(...ext), N = ext.map((e) => Math.max(1, Math.min(96, Math.ceil(e / h)))), cs = ext.map((e, k) => e / N[k]);
    const cell = new Map(), key = (i, j, k) => (i * N[1] + j) * N[2] + k, cl = (x, k) => Math.max(0, Math.min(N[k] - 1, Math.floor((x - lo[k]) / cs[k])));
    for (let t = 0; t < nt; t++) {
      const a = T[3 * t] * 3, b = T[3 * t + 1] * 3, c = T[3 * t + 2] * 3, i0 = [0, 1, 2].map((k) => cl(Math.min(V[a + k], V[b + k], V[c + k]), k)), i1 = [0, 1, 2].map((k) => cl(Math.max(V[a + k], V[b + k], V[c + k]), k));
      for (let i = i0[0]; i <= i1[0]; i++) for (let j = i0[1]; j <= i1[1]; j++) for (let k = i0[2]; k <= i1[2]; k++) { const q = key(i, j, k); let L = cell.get(q); if (!L) cell.set(q, (L = [])); L.push(t); }
    }
    const stamp = new Uint32Array(nt); let round = 0;
    function hits(o, d) {
      round++; if (round > 4e9) { stamp.fill(0); round = 1; }
      let t0 = 0, t1 = Infinity;                                        // the ray clipped to the grid's box
      for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-15) { if (o[k] < lo[k] || o[k] > hi[k]) return []; continue; } let a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k]; if (a > b) { const x = a; a = b; b = x; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
      if (!(t0 <= t1)) return [];
      const p = [0, 1, 2].map((k) => o[k] + d[k] * t0), ix = [0, 1, 2].map((k) => cl(p[k], k)), st = [0, 1, 2].map((k) => (d[k] > 0 ? 1 : d[k] < 0 ? -1 : 0));
      const tMax = [0, 1, 2].map((k) => (st[k] ? (lo[k] + (ix[k] + (st[k] > 0 ? 1 : 0)) * cs[k] - o[k]) / d[k] : Infinity)), tD = [0, 1, 2].map((k) => (st[k] ? cs[k] / Math.abs(d[k]) : Infinity));
      const out = [];
      for (let guard = 0; guard < 1000; guard++) {
        const L = cell.get(key(ix[0], ix[1], ix[2]));
        if (L) for (const t of L) {
          if (stamp[t] === round) continue; stamp[t] = round;
          const a = T[3 * t] * 3, b = T[3 * t + 1] * 3, c = T[3 * t + 2] * 3;
          const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
          const pv = v3k.cross(d, e2), det = v3k.dot(e1, pv); if (Math.abs(det) < 1e-14) continue;
          const iv = 1 / det, tv = [o[0] - V[a], o[1] - V[a + 1], o[2] - V[a + 2]], u = v3k.dot(tv, pv) * iv; if (u < -1e-9 || u > 1 + 1e-9) continue;
          const qv = v3k.cross(tv, e1), v = v3k.dot(d, qv) * iv; if (v < -1e-9 || u + v > 1 + 1e-9) continue;
          const tt = v3k.dot(e2, qv) * iv; if (tt > 1e-9) { const g = v3k.cross(e1, e2); out.push({ t: tt, s: v3k.dot(g, d) < 0 ? -1 : 1, n: v3k.unit(g) }); }
        }
        let k = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
        if (tMax[k] > t1) break;
        ix[k] += st[k]; if (ix[k] < 0 || ix[k] >= N[k]) break; tMax[k] += tD[k];
      }
      out.sort((p2, q) => p2.t - q.t);
      return out.filter((x, i) => !i || x.s !== out[i - 1].s || x.t - out[i - 1].t > 1e-7 * (1 + x.t));
    }
    return { hits, cells: N };
  }
  /** one piece of a loop as points from its start to its end (a circle: all the way round, closed) */
  function segPts(g, step) {
    const st = step > 0 ? step : 1;
    if (g.k === "C") { const n = Math.max(24, Math.ceil((TAU * g.r) / st)); const out = []; for (let i = 0; i <= n; i++) out.push([g.c[0] + g.r * Math.cos((TAU * i) / n), g.c[1] + g.r * Math.sin((TAU * i) / n)]); return out; }
    if (g.k === "A") {
      const c = circ3(g.a, g.m, g.b); if (c) {
        const t0 = Math.atan2(g.a[1] - c[1], g.a[0] - c[0]), tm = Math.atan2(g.m[1] - c[1], g.m[0] - c[0]), t1 = Math.atan2(g.b[1] - c[1], g.b[0] - c[0]);
        const ccw = ((tm - t0 + TAU) % TAU) < ((t1 - t0 + TAU) % TAU), sw = ccw ? (t1 - t0 + TAU) % TAU : -((t0 - t1 + TAU) % TAU), n = Math.max(4, Math.ceil((Math.abs(sw) * c[2]) / st)), out = [];
        for (let i = 0; i <= n; i++) out.push(i === n ? g.b.slice() : [c[0] + c[2] * Math.cos(t0 + (sw * i) / n), c[1] + c[2] * Math.sin(t0 + (sw * i) / n)]);
        return out;
      }
    }
    if (g.k === "B") {
      const L = Math.hypot(g.c1[0] - g.a[0], g.c1[1] - g.a[1]) + Math.hypot(g.c2[0] - g.c1[0], g.c2[1] - g.c1[1]) + Math.hypot(g.b[0] - g.c2[0], g.b[1] - g.c2[1]), n = Math.max(4, Math.ceil(L / st)), out = [];
      for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([0, 1].map((k) => u * u * u * g.a[k] + 3 * u * u * t * g.c1[k] + 3 * u * t * t * g.c2[k] + t * t * t * g.b[k])); }
      return out;
    }
    const n = Math.max(1, Math.ceil(Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]) / st)), out = [];   // a line (an arc of three points in a row too)
    for (let i = 0; i <= n; i++) out.push([g.a[0] + ((g.b[0] - g.a[0]) * i) / n, g.a[1] + ((g.b[1] - g.a[1]) * i) / n]);
    return out;
  }
  /** the band [lo, hi] along each point's normal (heights from its point) that holds the surface under every point and nothing
      else of the body: the surface = where the ray down the normal goes IN nearest the point; below it the body's other side,
      above it anything overhanging. pts [{p, n}], big = past the whole body -> {lo, hi, hF [each point's height]} | throws */
  function layBounds(m, pts, big, margin, ext) {
    const hF = [], hE = [], hA = []; let miss = 0;
    const X = m && m.hits ? m : rayIndex(m);                           // a mesh or its rayIndex
    for (const q of pts) {
      const n = v3k.unit(q.n), H = X.hits(v3k.add(q.p, v3k.mul(n, big)), v3k.mul(n, -1)).map((h) => ({ h: big - h.t, s: h.s }));
      let k = -1; H.forEach((h, i) => { if (h.s < 0 && (k < 0 || Math.abs(h.h) < Math.abs(H[k].h))) k = i; });
      if (k < 0) { miss++; continue; }
      hF.push(H[k].h); hE.push(k + 1 < H.length ? H[k + 1].h : -Infinity); hA.push(k > 0 ? H[k - 1].h : Infinity);
    }
    if (miss) throw new Error(miss === pts.length ? "the sketch is not over the solid" : "part of the sketch hangs past the solid's edge (" + miss + " of " + pts.length + " points miss it) - make it smaller or move it in");
    const minF = Math.min(...hF), maxF = Math.max(...hF), below = minF - Math.max(...hE), above = Math.min(...hA) - maxF;
    const up = (ext && ext.up) || 0, dn = (ext && ext.down) || 0, r2 = (x) => Math.round(x * 100) / 100;
    if (!(below > 1e-6)) throw new Error("the sketch reaches further round the solid than the solid is thick there - make it smaller");
    if (!(above > 1e-6)) throw new Error("another part of the solid hangs over the sketch - draw it where nothing is above it");
    if (dn && !(below > dn + 1e-6)) throw new Error("the solid is only " + r2(below) + " mm thick under the sketch - sink it less than that");
    if (up && !(above > up + 1e-6)) throw new Error("another part of the solid is only " + r2(above) + " mm above the sketch - raise it less than that");
    const mg = margin > 0 ? margin : 1, lo = minF - dn - Math.min(mg, (below - dn) / 2), hi = maxF + up + Math.min(mg, (above - up) / 2);
    return { lo, hi, hF, minF, maxF };
  }
  /** 3.179.0: its open lines (polylines of [x, y]) as laid out on its plane, turned / sized / moved like the profiles */
  function surfPaths(f, s, values) {
    const k = val(f.size, values, "size") / 100, a = (val(f.turn, values, "turn") * Math.PI) / 180, dx = val(f.ox, values, "move X"), dy = val(f.oy, values, "move Y"), c = Math.cos(a), sn = Math.sin(a);
    return (s.shapePaths || []).filter((pl) => Array.isArray(pl) && pl.length > 1).map((pl) => pl.map((p) => [k * (c * p[0] - sn * p[1]) + dx, k * (sn * p[0] + c * p[1]) + dy]));
  }
  /** a surface sketch's profiles as laid out on its plane (turned / sized / moved) */
  function surfProfiles(f, s, values) {
    const k = val(f.size, values, "size") / 100, deg = val(f.turn, values, "turn"), dx = val(f.ox, values, "move X"), dy = val(f.oy, values, "move Y");
    if (!(k > 0)) throw bad("the size must be more than 0 %");
    return (s.shapeProfiles || []).map((pr) => ({ outer: xformSegs(pr.outer, k, deg, dx, dy), holes: (pr.holes || []).map((h) => xformSegs(h, k, deg, dx, dy)), area: (pr.area || 0) * k * k }));
  }
  /** 3.355.0: the seam kinds (✂ slit, 🧴 glue / join, ┄ score) */
  const SEAMS = ["slit", "glue", "score"];
  /** 3.355.0: a slit = each open line widened to a thin closed strip kerf wide (mitred at its corners) - profiles for ⌧ cut through */
  function slitProfiles(paths, kerf) {
    const h = kerf / 2, out = [];
    for (const pl of paths || []) {
      const P = pl.filter((p, i) => i === 0 || Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]) > 1e-9); if (P.length < 2) continue;
      const nOf = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
      const off = P.map((p, i) => {
        const n0 = i > 0 ? nOf(P[i - 1], p) : null, n1 = i < P.length - 1 ? nOf(p, P[i + 1]) : null;
        if (!n0 || !n1) { const n = n0 || n1; return [n[0] * h, n[1] * h]; }
        const m = [n0[0] + n1[0], n0[1] + n1[1]], ml = Math.hypot(m[0], m[1]) || 1, c = Math.max(0.3, (m[0] * n0[0] + m[1] * n0[1]) / ml);   // the mitre, capped at sharp corners
        return [(m[0] / ml) * h / c, (m[1] / ml) * h / c];
      });
      const ring = P.map((p, i) => [p[0] + off[i][0], p[1] + off[i][1]]).concat(P.slice().reverse().map((p, j) => { const i = P.length - 1 - j; return [p[0] - off[i][0], p[1] - off[i][1]]; }));
      let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      out.push({ outer: ring.map((a, i) => ({ k: "L", a, b: ring[(i + 1) % ring.length] })), holes: [], area: len * kerf });
    }
    return out;
  }
  /** 3.355.0: a flange's outer setback - from the outer virtual sharp to where its straight wall starts: (r + t)·tan(angle / 2);
      past 170° the sharp runs off to infinity, so a near-flat-back fold measures the wall itself */
  const setbackOf = (a, r, t) => (a >= 170 ? 0 : (r + t) * Math.tan((a * Math.PI) / 360));
  /** 3.367.0: a hem's inside radius - half the gap it leaves over the sheet: flat = a gap of half the thickness, open = the thickness */
  const hemRadius = (kind, t) => (kind === "open" ? t / 2 : t / 4);
  /** 3.355.0: the straight wall a flange builds from its Length - "outside" takes the setback off, "wall" is the wall itself */
  const wallOf = (L, a, r, t, ref) => (ref === "outside" ? L - setbackOf(a, r, t) : L);
  /** 3.325.0: a body's SHEET METAL rules {t (thickness), r (bend radius), k (K-factor)} in mm | null (not sheet metal) */
  function sheetOf(body) {
    const s = body && body.sheet; if (!s || typeof s !== "object") return null;
    const t = +s.t, r = s.r == null || s.r === "" ? t : +s.r, k = s.k == null || s.k === "" ? 0.44 : +s.k;
    return t > 0 && r > 0 && k >= 0 && k <= 1 ? { t, r, k, len: s.len === "outside" ? "outside" : "wall" } : null;   // 3.355.0: + len (what a flange's Length measures)
  }
  function plan(body, sketchOf, K) {
    const { values, errors: perr } = resolveParams(body.params);
    const errors = Object.keys(perr).map((n) => ({ id: "param:" + n, msg: n + ": " + perr[n] }));
    const ops = [], planes = {};
    let first = true;
    const roll = rollOf(body);                                          // 3.163.0: the timeline's rollback marker - features from it on are not built
    for (const [fi, f0] of (body.features || []).entries()) {
      if (fi >= roll) break;
      const f = normFeature(f0); if (!f || f.off) continue;
      try {
        if (f.type === "extrude" || f.type === "revolve") {
          const s = sketchOf(f.sketch); if (!s) throw bad("its sketch is gone");
          // 3.129.0: a VECTOR SHAPE layer stands in for a sketch (ext/imageeditdock/pcbodyshape.js: s.shapeProfiles / s.shapeAxes)
          const profiles = s.shapeProfiles ? JSON.parse(JSON.stringify(s.shapeProfiles)) : profilesOf(K, s, f.profiles); if (!profiles.length) throw bad("the sketch has no closed profile");
          const z = val(f.z, values, "plane offset");
          if (f.type === "extrude") {
            const d = val(f.dist, values, "distance"), d2 = f.dir === "two" ? val(f.dist2, values, "second distance") : 0;
            if (f.dir !== "two" && Math.abs(d) < 1e-6) throw bad("the distance is 0");
            const tw = f.twist == null || f.twist === "" ? 0 : val(f.twist, values, "twist"), sc = f.scale == null || f.scale === "" ? 100 : val(f.scale, values, "end scale");   // 3.372.0
            if (!(Math.abs(tw) <= 720)) throw bad("a twist must be -720° to 720°");
            if (!(sc >= 1 && sc <= 2000)) throw bad("the end's size must be 1 % to 2000 %");
            ops.push({ op: "extrude", id: f.id, profiles, z, dist: d, dist2: d2, dir: f.dir, mode: first ? "new" : f.mode, taper: val(f.taper, values, "taper"), twist: tw, scale: sc / 100 });
          } else {
            const a = val(f.angle, values, "angle"); if (Math.abs(a) < 1e-6) throw bad("the angle is 0");
            ops.push({ op: "revolve", id: f.id, profiles, z, axis: s.shapeAxes && s.shapeAxes[f.axis] ? s.shapeAxes[f.axis] : axisOf(K, s, f.axis), angle: Math.max(-360, Math.min(360, a)), mode: first ? "new" : f.mode });
          }
          first = false;
        } else if (f.type === "loft") {
          if (f.sketches.length < 2) throw bad("a loft needs two profiles or more");
          const S0 = sketchOf(f.sketches[0]), sections = f.sketches.map((id, i) => {
            const s = sketchOf(id); if (!s) throw bad("profile " + (i + 1) + " is gone");
            const pr = biggest(s.shapeProfiles ? s.shapeProfiles : profilesOf(K, s)); if (!pr) throw bad("profile " + (i + 1) + " has no closed outline");
            // shapes: each where it is on the canvas, against the first one's box (bottom-left = 0, 0; Y up)
            const dx = s.box && S0 && S0.box ? s.box.x - S0.box.x : 0, dy = s.box && S0 && S0.box ? (S0.box.y + S0.box.h) - (s.box.y + s.box.h) : 0;
            const of = (f.offs && f.offs[i]) || [0, 0, 0];                // 3.228.0: 🧵 moved by its spine node
            return { outer: shiftSegs(pr.outer, dx + of[0], dy + of[1]), z: val(f.zs[i] == null ? String(i * 50) : f.zs[i], values, "height " + (i + 1)) + of[2] };
          });
          ops.push({ op: "loft", id: f.id, sections, ruled: f.ruled, mode: first ? "new" : f.mode }); first = false;
        } else if (f.type === "sweep") {
          const pipe = f.pshape === "round" || f.pshape === "rect";       // 3.171.0: ⊚ a pipe - no drawn profile
          const s = pipe ? { box: null } : sketchOf(f.sketch); if (!s) throw bad("its profile is gone");
          const P = sketchOf(f.path); if (!P || !((P.shapePath && P.shapePath.length) || (P.shapePath3 && P.shapePath3.nodes && P.shapePath3.nodes.length > 1))) throw bad("its path is gone (a line or a shape layer)");
          const pr = pipe ? pipeProfile(f, values) : biggest(s.shapeProfiles ? s.shapeProfiles : profilesOf(K, s)); if (!pr) throw bad("the profile has no closed outline");
          if (P.shapePath3) {                                                 // 3.166.0: a 3D path - the profile lofted through stations along it
            const sx = val(f.scaleX, values, "end width") / 100, sy = val(f.scaleY, values, "end height") / 100, tw = val(f.twist, values, "twist"), rr = val(f.round, values, "corner radius");
            if (!(sx > 0) || !(sy > 0)) throw bad("the end's size must be more than 0 %");
            const path3 = { nodes: roundCorners(P.shapePath3.nodes, rr, P.shapePath3.closed), closed: !!P.shapePath3.closed };
            const keys = (f.stations || []).map((q, i) => ({ t: q.t, sx: val(q.sx, values, "station " + (i + 1) + " width") / 100, sy: val(q.sy, values, "station " + (i + 1) + " height") / 100, a: val(q.a, values, "station " + (i + 1) + " turn") }));
            if (keys.some((k) => !(k.sx > 0) || !(k.sy > 0))) throw bad("a station's size must be more than 0 %");
            const st = sweepStations(path3, P.px || [1, 0, 0], { twist: tw, sx, sy, keys });
            if (st.length < 2) throw bad("its path is too short");
            const cx = s.box ? s.box.w / 2 : 0, cy = s.box ? s.box.h / 2 : 0;
            const prof0 = { outer: shiftSegs(pr.outer, -cx, -cy), holes: (pr.holes || []).map((h) => shiftSegs(h, -cx, -cy)) };
            const shaped = (f.stations || []).filter((q) => q.shape);          // 3.172.0: ◎ shapes along the path
            if (shaped.length && path3.closed) throw bad("a closed path cannot change shape along it (its end would have to jump back to the start's)");
            if (shaped.length) morphStations(st, prof0, shaped, pipe ? val(f.wall, values, "wall") : 0, values);
            ops.push({ op: "sweep3", id: f.id, profile: prof0, path3, stations: st, keys: sweepKeys(st, tw), morph: shaped.length > 0, mode: first ? "new" : f.mode });
            first = false; continue;
          }
          const cx = s.box ? s.box.w / 2 : 0, cy = s.box ? s.box.h / 2 : 0;           // the profile round the path: centred on it
          ops.push({ op: "sweep", id: f.id, profile: { outer: shiftSegs(pr.outer, -cx, -cy), holes: (pr.holes || []).map((h) => shiftSegs(h, -cx, -cy)) }, path: P.shapePath, mode: first ? "new" : f.mode });
          first = false;
        } else if (f.type === "stepbase") {                                  // 3.307.0: ⤒ a STEP file's solid (the engine reads the file)
          if (!f.file) throw bad("no STEP file");
          ops.push({ op: "stepbase", id: f.id, file: f.file, part: f.part, mode: first ? "new" : f.mode }); first = false;
        } else {
          if (first) throw bad("make a body first (Extrude or Revolve)");
          if (f.type === "fillet") { const r = val(f.radius, values, "radius"); if (r <= 0) throw bad("the radius must be more than 0"); ops.push({ op: "fillet", id: f.id, radius: r, edges: f.edges, refs: f.refs, up: f.up }); }
          if (f.type === "chamfer") { const d = val(f.dist, values, "distance"); if (d <= 0) throw bad("the distance must be more than 0");
            const d2 = f.dist2 != null && f.dist2 !== "" ? val(f.dist2, values, "second distance") : null; if (d2 != null && d2 <= 0) throw bad("the second distance must be more than 0");   // 3.488.0
            ops.push(Object.assign({ op: "chamfer", id: f.id, dist: d, edges: f.edges, refs: f.refs, up: f.up }, d2 != null && Math.abs(d2 - d) > 1e-12 ? { dist2: d2, flip: !!f.flip } : {})); }
          if (f.type === "split") ops.push(f.plane === "any" ? { op: "split", id: f.id, plane: "any", n: f.n, c: val(f.c, values, "plane offset"), keep: f.keep } : { op: "split", id: f.id, plane: f.plane, offset: val(f.offset, values, "offset"), keep: f.keep });
          if (f.type === "shell") { const t = val(f.thick, values, "thickness"); if (t <= 0) throw bad("the thickness must be more than 0"); ops.push({ op: "shell", id: f.id, thick: t, face: f.face, up: f.up }); }
          if (f.type === "flange") {                                        // 3.325.0: ⌐ sheet metal (its rules: body.sheet)
            const sh = sheetOf(body); if (!sh) throw bad("a flange needs a sheet metal solid (▤ Sheet metal in its panel)");
            if (!f.refs.length) throw bad("no side picked - ◇ Pick ▸ Faces, click the sheet's thin side");
            // 3.367.0: a HEM = 180°, inside radius half its gap (flat: the gap half the thickness; open: the thickness), Length = its wall
            const hem = f.hem === "flat" || f.hem === "open" ? f.hem : "";
            const L = val(f.length, values, "length"), a = hem ? 180 : val(f.angle, values, "angle"), r = hem ? hemRadius(hem, sh.t) : String(f.radius).trim() === "" ? sh.r : val(f.radius, values, "bend radius");
            if (!(L > 0)) throw bad("the length must be more than 0"); if (!(a > 0 && a <= 180)) throw bad("the angle must be more than 0° and 180° at most"); if (!(r > 0)) throw bad("the bend radius must be more than 0");
            // 3.355.0 (Tim: flange Length = the wall only, or the outside height - a choice): "outside" = measured from the outer virtual
            // sharp (the outside faces' meeting line), so the wall = Length - (r + t)·tan(angle / 2) (90° -> Length - r - t)
            const W = hem ? L : wallOf(L, a, r, sh.t, f.lenRef || sh.len);
            if (!(W > 0)) throw bad("the outside height must be more than the bend (" + (Math.round(setbackOf(a, r, sh.t) * 100) / 100) + " mm at " + a + "°)");
            const tp = f.taper === "" || f.taper == null ? 0 : val(f.taper, values, "taper");   // 3.356.0: 🧴 glue tab
            if (!(tp >= 0 && tp < 85)) throw bad("a glue tab's taper must be 0° (square) to 84°");
            // 3.367.0: a partial flange's offsets and its bend reliefs
            const part = f.extent === "partial", o1 = part ? val(f.off1 || "0", values, "offset") : 0, o2 = part ? val(f.off2 || "0", values, "offset") : 0;
            if (!(o1 >= 0 && o2 >= 0)) throw bad("a partial flange's offsets must be 0 or more");
            const rw = String(f.rw || "").trim() === "" ? sh.t : val(f.rw, values, "relief width"), rd = String(f.rd || "").trim() === "" ? r + sh.t : val(f.rd, values, "relief depth");
            if (part && f.relief !== "none" && !(rw > 0 && rd > 0)) throw bad("a bend relief's width and depth must be more than 0");
            ops.push({ op: "flange", id: f.id, refs: f.refs, length: W, angle: a, radius: r, thick: sh.t, k: sh.k, up: f.side !== "down", taper: tp,
              partial: part, off1: o1, off2: o2, relief: f.relief || "rect", rw, rd, hem });
          }
          if (f.type === "pattern") {                                       // 3.148.0: the copies as moves / turns (the first stays)
            const n = Math.round(val(f.count, values, "count")), n2 = f.kind === "rect" ? Math.round(val(f.count2, values, "second count")) : 1;
            if (n < 1 || n2 < 1 || n * n2 < 2) throw bad("a pattern needs 2 or more"); if (n * n2 > 400) throw bad("400 copies at most");
            const xf = [];
            if (f.kind === "rect") { const a = AXV[f.dir], b = AXV[f.dir2], s1 = val(f.spacing, values, "spacing"), s2 = n2 > 1 ? val(f.spacing2, values, "second spacing") : 0;
              for (let i = 0; i < n; i++) for (let j = 0; j < n2; j++) if (i || j) xf.push({ k: "t", v: [0, 1, 2].map((q) => a[q] * s1 * i + b[q] * s2 * j) }); }
            else { const ang = val(f.angle, values, "angle"), full = Math.abs(Math.abs(ang) - 360) < 1e-9, step = full ? ang / n : n > 1 ? ang / (n - 1) : 0;
              for (let k = 1; k < n; k++) xf.push({ k: "r", deg: step * k, c: f.center, ax: AXV[f.axis] }); }
            ops.push({ op: "pattern", id: f.id, of: f.of, xforms: xf });
          }
          if (f.type === "plane") planes[f.id] = planeOf(f, values);
          if (f.type === "surfsketch") {                                    // 3.176.0: ✏ laid on the surface - nothing built (the engine gives its curves)
            const s = sketchOf(f.sketch); if (!s || !((s.shapeProfiles || []).length || (s.shapePaths || []).length)) throw bad("its drawing is gone");   // 3.179.0: lines only is fine
            const o2 = { op: "surfsketch", id: f.id, profiles: surfProfiles(f, s, values), paths: surfPaths(f, s, values), at: f.at, how: f.how, use: f.use };   // 3.179.0: + the open lines
            if (f.use === "fold") {                                           // 3.326.0: ⌐ fold along its line (the sheet's rules)
              const sh = sheetOf(body); if (!sh) throw bad("a fold needs a sheet metal solid (▤ Sheet metal in its panel - card and paper too)");
              if (!o2.paths.length) throw bad("draw a ╱ line on the sheet - the fold goes along it");
              const a = val(f.angle, values, "angle"), r = String(f.radius).trim() === "" ? sh.r : val(f.radius, values, "bend radius");
              if (!(a > 0 && a <= 180)) throw bad("the angle must be more than 0° and 180° at most"); if (!(r > 0)) throw bad("the bend radius must be more than 0");
              o2.fold = { angle: a, radius: r, thick: sh.t, k: sh.k, up: f.side !== "down", flip: !!f.flip };
            }
            if (f.use === "seam") {                                           // 3.355.0: ✂ slit / 🧴 glue / ┄ score along its line
              if (!sheetOf(body)) throw bad("a seam is for sheet metal, card or paper (▤ Sheet metal in its panel)");
              if (!o2.paths.length) throw bad("draw a ╱ line on the sheet - the seam goes along it");
              o2.seam = f.seam;
              if (f.seam === "slit") { const kf = val(f.kerf, values, "slit width"); if (!(kf > 0)) throw bad("the slit's width must be more than 0"); o2.profiles = slitProfiles(o2.paths, kf); o2.use = "cut"; }
              else o2.use = "sketch";                                         // marked on the sheet only
            }
            const sink = f.use === "deboss" || f.use === "pocket";
            if (f.use === "path") { if (!o2.paths.length) throw bad("draw an open line (╱) on it for the pipe's path"); o2.dia = val(f.dia, values, "diameter"); o2.place = f.place; if (!(o2.dia > 0)) throw bad("the diameter must be more than 0"); }   // 3.179.0
            else if (f.use !== "sketch" && f.use !== "cut" && f.use !== "seam") { o2.height = val(f.height, values, sink ? "depth" : "height"); o2.flat = f.flat; if (!(o2.height > 0)) throw bad("the " + (sink ? "depth" : "height") + " must be more than 0"); }   // 3.177.0; 3.178.0: cut through has none
            ops.push(o2);
          }
          if (f.type === "dimface") { const v = val(f.value, values, "distance"); if (!(v >= 0)) throw bad("the distance must be 0 or more"); ops.push({ op: "dimface", id: f.id, a: f.a, b: f.b, value: v, move: f.move }); }   // 3.153.0
          if (f.type === "hole") {                                          // 3.151.0
            if (!f.pts.length) throw bad("no point to drill at");
            const dia = val(f.dia, values, "diameter"), depth = f.thru ? 0 : val(f.depth, values, "depth"); if (!(dia > 0)) throw bad("the diameter must be more than 0"); if (!f.thru && !(depth > 0)) throw bad("the depth must be more than 0");
            const o = { op: "hole", id: f.id, pts: f.pts, kind: f.kind, r: dia / 2, depth, thru: f.thru, tip: f.tip };
            if (f.kind === "cbore") { o.cbR = val(f.cbDia, values, "bore diameter") / 2; o.cbDepth = val(f.cbDepth, values, "bore depth"); if (!(o.cbR > o.r)) throw bad("the bore must be wider than the hole"); if (!(o.cbDepth > 0) || (!f.thru && o.cbDepth >= depth)) throw bad("the bore depth must be more than 0 and less than the hole's"); }
            if (f.kind === "csink") { o.csR = val(f.csDia, values, "sink diameter") / 2; o.csAngle = val(f.csAngle, values, "sink angle"); if (!(o.csR > o.r)) throw bad("the countersink must be wider than the hole"); if (!(o.csAngle > 0 && o.csAngle < 180)) throw bad("the countersink angle is between 0 and 180"); }
            ops.push(o);
          }
          if (f.type === "wrap") {                                          // 3.150.0
            const s = sketchOf(f.sketch); if (!s) throw bad("its pattern layer is gone");
            const profiles = s.shapeProfiles ? JSON.parse(JSON.stringify(s.shapeProfiles)) : profilesOf(K, s); if (!profiles.length) throw bad("the pattern layer has no closed outline");
            const depth = val(f.depth, values, "depth"); if (Math.abs(depth) < 1e-6) throw bad("the depth is 0");
            const even = f.map === "even", rep = even ? 1 : Math.round(val(f.rep, values, "repeat")), rep2 = even ? 1 : Math.round(val(f.rep2, values, "rows")), count = even ? Math.round(val(f.count, values, "count")) : 0, size = even ? val(f.size, values, "size") : 0;
            if (rep < 1 || rep2 < 1) throw bad("the repeats must be 1 or more");
            if ((even ? count : rep * rep2 * profiles.length) > 2000) throw bad("2000 pieces at most"); if (even && (count < 1 || !(size > 0))) throw bad("the count and size must be more than 0");
            const gap = even ? 0 : val(f.gap, values, "gap"); if (gap < 0 || gap > 1000) throw bad("the gap is 0 to 1000 %");
            const bx = s.box || { w: 1, h: 1 };
            ops.push({ op: "wrap", id: f.id, profiles, W: bx.w || 1, H: bx.h || 1, map: f.map, axis: f.axis, fit: f.fit, depth, prof: f.prof, rep, rep2, gap, count, size });
          }   // 3.149.0: nothing built - the later features may use it
          if (f.type === "mirror") {
            const P = f.axis === "plane" ? planes[f.planeId] : null; if (f.axis === "plane" && !P) throw bad("its plane is gone, off or after it");
            ops.push({ op: "mirror", id: f.id, of: f.of, n: P ? P.n : f.axis === "face" ? f.n : AXV[f.axis], o: P ? P.o : f.o });
          }
          if (f.type === "displace") { const d = val(f.strength, values, "strength"); if (Math.abs(d) < 1e-9) throw bad("the strength is 0"); if (!f.refs.length) throw bad("no faces picked"); if (!f.map || !f.map.g) throw bad("no depth map - load a picture, ✨ make one from a photo or pick a canvas");
            ops.push({ op: "displace", id: f.id, refs: f.refs, map: f.map, strength: d, mid: f.mid, invert: f.invert, smooth: f.smooth, grid: f.grid, fade: f.fade, spread: f.spread, rim: f.rim, detail: f.detail }); }   // 3.242.0
          if (f.type === "faceoffset") { const d = val(f.dist, values, "offset"); if (Math.abs(d) < 1e-6) throw bad("the offset is 0"); if (!f.refs.length) throw bad("no faces picked"); ops.push({ op: "faceoffset", id: f.id, refs: f.refs, dist: d }); }   // 3.215.0
          if (f.type === "edgecurve") ops.push({ op: "edgecurve", id: f.id, ref: f.ref, h: f.h, how: f.how, fn: f.fn });   // 3.214.0
          if (f.type === "vmove") { if (!f.moves.length) throw bad("no corners to move"); ops.push({ op: "vmove", id: f.id, moves: f.moves }); }
          if (f.type === "spine") {                                     // 3.226.0: 🧵 the cuts from the spine of the steps before it (ppspine.js)
            if (!f.add) {                                               // 3.227.0: an added node builds nothing
              const SP = root.PPSpine, g = SP && SP.planStep ? SP.planStep(body, sketchOf, fi, f) : null, pl = g || { planes: f.planes, acts: f.acts, d: f.d, branches: f.branches };
              if (!pl.planes || !pl.planes.length) throw bad("that node is not on the spine any more");
              ops.push({ op: "spinemove", id: f.id, planes: pl.planes, acts: pl.acts, d: pl.d || f.d, branches: pl.branches || [] });
            }
          }
          if (f.type === "offsetface") { const ins = val(f.inset, values, "inset"); if (Math.abs(ins) < 1e-6) throw bad("the inset is 0"); ops.push({ op: "offsetface", id: f.id, ref: f.ref, inset: ins, depth: val(f.depth, values, "depth") }); }
          if (f.type === "facesweep") {                                   // 3.170.0: ⤳ a picked face swept (ppbrep's ◇ Pick)
            const d = val(f.dist, values, "distance"), a = val(f.angle, values, "angle"), sx = val(f.scaleX, values, "end width") / 100, sy = val(f.scaleY, values, "end height") / 100;
            if (Math.abs(d) < 1e-6) throw bad("the distance is 0");
            if (!(sx > 0) || !(sy > 0)) throw bad("the end's size must be more than 0 %");
            if (Math.abs(a) >= 180) throw bad("the bend must be less than 180°");
            if (Math.abs(a) > 1e-6 && !f.bv) throw bad("pick which way it bends (Bend toward)");
            ops.push({ op: "facesweep", id: f.id, ref: f.ref, dist: d, angle: a, bv: f.bv, sx, sy });
          }
          if (f.type === "pushface" || f.type === "edgeface" || f.type === "vertline") {
            const d = val(f.dist, values, "distance"); if (Math.abs(d) < 1e-6) throw bad("the distance is 0");
            ops.push({ op: f.type, id: f.id, ref: f.ref, dist: d, v: f.type === "pushface" ? null : dirVec(f) });
          }
          if (f.type === "combine") {
            const tool = f.tool, sub = plan(tool, (id) => (tool.snap && tool.snap[id]) || sketchOf(id) || null, K);   // 3.201.0: the tool's OWN sketch first - two ⬚ Shapes both call theirs "prim" (the post was built with the base's box)
            if (!sub.job.ops.length) throw bad("the other body has nothing to build" + (sub.errors.length ? " (" + sub.errors.map((x) => x.msg).join("; ") + ")" : ""));
            ops.push({ op: "combine", id: f.id, mode: f.mode, job: sub.job, steps: f.slide ? slideSteps(f.slide).concat(f.steps) : f.steps, grow: Math.max(0, +f.grow || 0) });   // 3.222.0: + 🔗 a welded boss's slide in its face first   // 3.221.0: grow = the tool offset outward first (mm - ▣ a cover's slot clearance)
          }
        }
      } catch (e) { errors.push({ id: f.id, msg: f.name + ": " + e.message }); }
    }
    return { job: { v: 1, ops, tol: 0.05 }, errors, values, planes };
  }

  /* ================================ meshes ================================ */
  function meshInfo(m) {
    const V = m.vertices, T = m.triangles, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i + k]); mx[k] = Math.max(mx[k], V[i + k]); }
    let area = 0, vol = 0;
    for (let i = 0; i < T.length; i += 3) {
      const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
      const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
      vol += (V[a] * (V[b + 1] * V[c + 2] - V[b + 2] * V[c + 1]) - V[a + 1] * (V[b] * V[c + 2] - V[b + 2] * V[c]) + V[a + 2] * (V[b] * V[c + 1] - V[b + 1] * V[c])) / 6;
    }
    return { tris: T.length / 3, bbox: [mn, mx], area, volume: Math.abs(vol) };
  }
  /** the edges to draw: where two faces meet at more than `deg`, and open edges (vertices merged by position) */
  function featureEdges(m, deg) {
    const V = m.vertices, T = m.triangles, lim = Math.cos(((deg == null ? 30 : deg) * Math.PI) / 180);
    const key = (i) => Math.round(V[i * 3] * 1e4) + "," + Math.round(V[i * 3 + 1] * 1e4) + "," + Math.round(V[i * 3 + 2] * 1e4);
    const id = new Map(), uid = []; for (let i = 0; i < V.length / 3; i++) { const k = key(i); if (!id.has(k)) id.set(k, i); uid.push(id.get(k)); }
    const nrm = []; for (let t = 0; t < T.length; t += 3) {
      const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1; nrm.push([n[0] / l, n[1] / l, n[2] / l]);
    }
    const E = new Map();
    for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = uid[T[t + k]], b = uid[T[t + (k + 1) % 3]]; if (a === b) continue;
      const kk = a < b ? a + "_" + b : b + "_" + a; if (!E.has(kk)) E.set(kk, { a, b, f: [] }); E.get(kk).f.push(t / 3);
    }
    const out = [];
    for (const e of E.values()) {
      let draw = e.f.length !== 2;
      if (!draw) { const p = nrm[e.f[0]], q = nrm[e.f[1]]; draw = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] < lim; }
      if (draw) out.push(V[e.a * 3], V[e.a * 3 + 1], V[e.a * 3 + 2], V[e.b * 3], V[e.b * 3 + 1], V[e.b * 3 + 2]);
    }
    return Float32Array.from(out);
  }
  function toSTL(m, name) {
    const V = m.vertices, T = m.triangles, n = T.length / 3, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
    const head = String(name || "bitGen body").slice(0, 79); for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
    dv.setUint32(80, n, true);
    for (let t = 0; t < n; t++) {
      const o = 84 + t * 50, ia = T[t * 3] * 3, ib = T[t * 3 + 1] * 3, ic = T[t * 3 + 2] * 3;
      const ux = V[ib] - V[ia], uy = V[ib + 1] - V[ia + 1], uz = V[ib + 2] - V[ia + 2], vx = V[ic] - V[ia], vy = V[ic + 1] - V[ia + 1], vz = V[ic + 2] - V[ia + 2];
      const N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...N) || 1;
      for (let k = 0; k < 3; k++) dv.setFloat32(o + k * 4, N[k] / l, true);
      [ia, ib, ic].forEach((p, j) => { for (let k = 0; k < 3; k++) dv.setFloat32(o + 12 + j * 12 + k * 4, V[p + k], true); });
    }
    return new Uint8Array(buf);
  }
  const hexRGB = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "")); const n = m ? parseInt(m[1], 16) : 0xb8c4d0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  /** a .glb: one mesh, positions + normals (flat per triangle) + indices, one PBR material; model units -> metres / 100
   *  so a 200-pixel body is 2 m in a 3D layer (glTF is Y up - as model space) */
  function toGLB(m, o) { const opt = o || {}; return toGLBParts([{ mesh: m, color: opt.color, metal: opt.metal, rough: opt.rough, name: opt.name }], opt); }
  /** 3.130.0: a .glb of SEVERAL bodies (a 3D layer): parts = [{mesh, pos: [x, y, z], color, metal, rough, name}] - one node,
   *  mesh and material each, the part's place baked into its positions */
  function toGLBParts(parts, o) {
    const opt = o || {}, k = opt.scale == null ? 0.01 : opt.scale, chunks = [], nodes = [], meshes = [], materials = [], views = [], accs = [];
    let off = 0;
    parts.filter((pt) => pt && pt.mesh && pt.mesh.triangles && pt.mesh.triangles.length).forEach((pt, pi) => {
      const V = pt.mesh.vertices, T = pt.mesh.triangles, n = T.length, xf = xfOf(pt);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(n);
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let t = 0; t < n; t += 3) {
        const P = [T[t], T[t + 1], T[t + 2]].map((i) => xf(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]).map((v) => v * k));
        const u = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], v = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
        const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1;
        for (let j = 0; j < 3; j++) { for (let q = 0; q < 3; q++) { pos[(t + j) * 3 + q] = P[j][q]; nor[(t + j) * 3 + q] = N[q] / l; mn[q] = Math.min(mn[q], P[j][q]); mx[q] = Math.max(mx[q], P[j][q]); } idx[t + j] = t + j; }
      }
      const b0 = views.length;
      for (const [arr, tgt] of [[pos, 34962], [nor, 34962], [idx, 34963]]) { views.push({ buffer: 0, byteOffset: off, byteLength: arr.byteLength, target: tgt }); chunks.push(new Uint8Array(arr.buffer)); off += arr.byteLength; }
      const a0 = accs.length;
      accs.push({ bufferView: b0, componentType: 5126, count: n, type: "VEC3", min: mn, max: mx }, { bufferView: b0 + 1, componentType: 5126, count: n, type: "VEC3" }, { bufferView: b0 + 2, componentType: 5125, count: n, type: "SCALAR" });
      const [r, g, b] = hexRGB(pt.color), nm = pt.name || (parts.length > 1 ? "body" + (pi + 1) : opt.name || "body");
      materials.push({ name: nm, pbrMetallicRoughness: { baseColorFactor: [r, g, b, 1], metallicFactor: pt.metal == null ? 0.1 : +pt.metal, roughnessFactor: pt.rough == null ? 0.45 : +pt.rough } });
      meshes.push({ name: nm, primitives: [{ attributes: { POSITION: a0, NORMAL: a0 + 1 }, indices: a0 + 2, material: materials.length - 1 }] });
      nodes.push({ mesh: meshes.length - 1, name: nm });
    });
    const bin = new Uint8Array(off); { let o2 = 0; for (const c of chunks) { bin.set(c, o2); o2 += c.byteLength; } }
    const gltf = { asset: { version: "2.0", generator: "bitGen Studio body3d" }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials,
      buffers: [{ byteLength: bin.byteLength }], bufferViews: views, accessors: accs };
    let js = new TextEncoder().encode(JSON.stringify(gltf)); const jpad = (4 - (js.length % 4)) % 4;
    if (jpad) { const t = new Uint8Array(js.length + jpad); t.set(js); t.fill(0x20, js.length); js = t; }
    const total = 12 + 8 + js.length + 8 + bin.length, out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4e4f534a, true); out.set(js, 20);
    const bo = 20 + js.length; dv.setUint32(bo, bin.length, true); dv.setUint32(bo + 4, 0x004e4942, true); out.set(bin, bo + 8);
    return out;
  }
  /** 3.130.0: several bodies -> one mesh (for STL): items = [{mesh, pos}] */
  function mergeMeshes(items) {
    let nv = 0, nt = 0; for (const it of items) if (it && it.mesh) { nv += it.mesh.vertices.length; nt += it.mesh.triangles.length; }
    const V = new Float32Array(nv), T = new Uint32Array(nt); let vo = 0, to = 0;
    for (const it of items) {
      if (!it || !it.mesh) continue; const m = it.mesh, xf = xfOf(it), base = vo / 3;
      for (let i = 0; i < m.vertices.length; i += 3) { const w = xf(m.vertices[i], m.vertices[i + 1], m.vertices[i + 2]); V[vo + i] = w[0]; V[vo + i + 1] = w[1]; V[vo + i + 2] = w[2]; }
      for (let i = 0; i < m.triangles.length; i++) T[to + i] = m.triangles[i] + base;
      vo += m.vertices.length; to += m.triangles.length;
    }
    return { vertices: V, triangles: T };
  }

  /* ================================ drawing it (three.js) ================================ */
  let R = null;
  /** 3.131.0: a body's own turn in a 3D layer: rot = [x, y, z] degrees (the view's order: X then Y then Z, as three.js "XYZ")
   *  round piv; then moved by pos -> (x, y, z) => the scene point */
  function eulerM(r) {
    const d = (v) => ((+v || 0) * Math.PI) / 180, a = d(r && r[0]), b = d(r && r[1]), c = d(r && r[2]);
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    return [[cb * cc, -cb * sc, sb], [ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb], [sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb]];
  }
  function xfOf(it) {
    const P = (it && it.pos) || [0, 0, 0], C = (it && it.piv) || [0, 0, 0], r = it && it.rot, turned = !!(r && (+r[0] || +r[1] || +r[2])), M = turned ? eulerM(r) : null;
    const px = +P[0] || 0, py = +P[1] || 0, pz = +P[2] || 0, cx = +C[0] || 0, cy = +C[1] || 0, cz = +C[2] || 0, k0 = +(it && it.scl), k = k0 > 0 && isFinite(k0) ? k0 : 1;   // 3.245.0: + scl round the pivot
    if (!M && k === 1) return (x, y, z) => [x + px, y + py, z + pz];
    if (!M) return (x, y, z) => [(x - cx) * k + cx + px, (y - cy) * k + cy + py, (z - cz) * k + cz + pz];
    return (x, y, z) => { const a = (x - cx) * k, b = (y - cy) * k, c = (z - cz) * k; return [M[0][0] * a + M[0][1] * b + M[0][2] * c + cx + px, M[1][0] * a + M[1][1] * b + M[1][2] * c + cy + py, M[2][0] * a + M[2][1] * b + M[2][2] * c + cz + pz]; };
  }
  function render(T, m, o) {
    const w = Math.max(1, Math.round(o.w)), h = Math.max(1, Math.round(o.h));
    if (!R) { R = new T.WebGLRenderer({ canvas: root.document.createElement("canvas"), alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false }); R.setClearColor(0x000000, 0); }
    R.setSize(w, h, false);
    // 3.145.0: o.real - the picture the AI sees (✨ Edit with a prompt): no outlines, filmic tone mapping, a softer studio light
    const real = !!o.real; R.toneMapping = real && T.ACESFilmicToneMapping != null ? T.ACESFilmicToneMapping : (T.NoToneMapping != null ? T.NoToneMapping : 0); R.toneMappingExposure = real ? 1.05 : 1;
    // 3.130.0: o.items = [{mesh, pos: [x, y, z], color, metal, rough, edges, edgeColor, edgeLines}] = a 3D LAYER (a group of
    // bodies) drawn as ONE scene - one camera, one view, the bodies hiding each other properly; else the one mesh m
    const items = o.items || [{ mesh: m, color: o.color, metal: o.metal, rough: o.rough, edges: o.edges, edgeColor: o.edgeColor, edgeLines: o.edgeLines }];
    const scene = new T.Scene(), grp = new T.Group(), trash = [];
    for (const it of items) {
      const mm = it.mesh; if (!mm || !mm.vertices) continue;
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(Array.from(mm.vertices), 3));
      geo.setIndex(Array.from(mm.triangles)); geo.computeVertexNormals();
      const mat = new T.MeshStandardMaterial({ color: new T.Color(it.color || "#b8c4d0"), metalness: it.metal == null ? 0.1 : it.metal, roughness: it.rough == null ? 0.45 : it.rough, flatShading: !mm.smooth, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: T.DoubleSide });
      const sub = new T.Group(); sub.add(new T.Mesh(geo, mat)); trash.push(geo, mat);
      if (it.edges !== false && !real) {
        const eg = new T.BufferGeometry(); eg.setAttribute("position", new T.Float32BufferAttribute(Array.from(it.edgeLines || mm.edgeLines || featureEdges(mm, 30)), 3));
        const em = new T.LineBasicMaterial({ color: new T.Color(it.edgeColor || "#1b2733") }); sub.add(new T.LineSegments(eg, em)); trash.push(eg, em);
      }
      // 3.131.0: turned round its pivot: outer at pos + piv, turned; the mesh inside moved by -piv
      const p = it.pos || [0, 0, 0], c = it.piv || [0, 0, 0], r = it.rot || [0, 0, 0], outer = new T.Group(), d2r = Math.PI / 180;
      sub.position.set(-(+c[0] || 0), -(+c[1] || 0), -(+c[2] || 0));
      outer.position.set((+p[0] || 0) + (+c[0] || 0), (+p[1] || 0) + (+c[1] || 0), (+p[2] || 0) + (+c[2] || 0));
      outer.rotation.order = "XYZ"; outer.rotation.set((+r[0] || 0) * d2r, (+r[1] || 0) * d2r, (+r[2] || 0) * d2r);
      const k0 = +it.scl; if (k0 > 0 && isFinite(k0) && k0 !== 1) outer.scale.set(k0, k0, k0);   // 3.245.0: a uniform scale round the pivot
      outer.add(sub); grp.add(outer);
    }
    const v = o.view || {}, rad = (d) => (d || 0) * Math.PI / 180;
    grp.rotation.order = "XYZ"; grp.rotation.set(rad(v.pitch), rad(v.yaw), rad(v.roll));
    scene.add(grp);
    scene.add(new T.HemisphereLight(0xffffff, real ? 0x6a6458 : 0x444450, real ? 1.1 : 1.3));
    const sun = new T.DirectionalLight(0xffffff, real ? 2.2 : 1.6); sun.position.set(0.6, 1, 1.4); scene.add(sun);
    const fill = new T.DirectionalLight(real ? 0xdfe8ff : 0xffffff, real ? 0.7 : 0.5); fill.position.set(-1, -0.3, 0.5); scene.add(fill);
    if (real) { const rim = new T.DirectionalLight(0xffffff, 0.6); rim.position.set(-0.4, 0.8, -1.2); scene.add(rim); }
    // orthographic, 1 model unit = place.scale pixels, the model origin at place.x / place.y of the picture
    const p = o.place || { x: w / 2, y: h / 2, scale: 1 }, k = p.scale || 1;
    const cam = new T.OrthographicCamera(-p.x / k, (w - p.x) / k, p.y / k, -(h - p.y) / k, -1e5, 1e5);
    cam.position.set(0, 0, 1e4); cam.lookAt(0, 0, 0);
    R.render(scene, cam);
    for (const t of trash) t.dispose();
    return R.domElement;
  }

  /* ================================ the engines ================================ */
  let ENGINE = null;
  function engine() {
    if (ENGINE) return Promise.resolve(ENGINE);
    return fetch("/api/body3d/settings").then((r) => r.json()).then((j) => (ENGINE = j.engine === "blender" ? "blender" : "occ")).catch(() => (ENGINE = "occ"));
  }
  function setEngine(e) { ENGINE = e === "blender" ? "blender" : "occ"; return fetch("/api/body3d/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ engine: ENGINE }) }).then((r) => r.json()).catch(() => ({ engine: ENGINE })); }
  function build(job, eng) {
    const t0 = Date.now();
    return (eng ? Promise.resolve(eng) : engine()).then((e0) => { let e = e0;
      if (e === "blender" && (job.ops || []).some((o) => ["combine", "loft", "sweep", "sweep3", "pushface", "edgeface", "vertline", "vmove", "offsetface", "pattern", "mirror", "wrap", "hole", "dimface"].includes(o.op))) e = "occ";   // 3.139.0: + the picked face / edge / vertex extrusions   // 3.131.0 / 3.132.0: Combine, Loft, Sweep are built by OpenCascade
      if (e === "blender" && (job.ops || []).some((o) => (o.op === "split" && o.plane === "any") || o.op === "facesweep")) e = "occ";
      if (e === "blender" && (job.ops || []).some((o) => o.op === "surfsketch" || o.op === "edgecurve" || o.op === "faceoffset")) e = "occ";
      if (e === "blender" && (job.ops || []).some((o) => o.op === "flange")) e = "occ";
      if (e === "blender" && (job.ops || []).some((o) => o.op === "extrude" && (Math.abs(o.twist || 0) > 1e-9 || Math.abs((o.scale == null ? 1 : o.scale) - 1) > 1e-9))) e = "occ";   // 3.372.0: a twisted / scaled extrusion   // 3.325.0: ⌐ sheet metal is OpenCascade's
      if (e === "blender" && (job.ops || []).some((o) => o.op === "displace")) e = "occ";   // 3.242.0: 🗺 a depth map on faces - OpenCascade   // 3.176.0: ✏ a sketch on a surface - OpenCascade   // 3.169.0: a ⌿ cut of any slant - OpenCascade   // 3.170.0: + ⤳ face sweep
      if (e === "blender" && (job.ops || []).some((o) => o.op === "spinemove")) e = "occ";
      if (e === "blender" && JSON.stringify(job.ops || []).includes('"op":"stepbase"')) e = "occ";   // 3.307.0: ⤒ a STEP file's solid - OpenCascade reads it (also inside a ⊕ combine's job)   // 3.226.0: 🧵 a spine node moved - OpenCascade
      if (e === "blender") {
        return fetch("/api/body3d/build", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(job) })
          .then((r) => r.json().then((j) => { if (!r.ok) throw new Error(j.error || "Blender: " + r.status); return j; }))
          .then((j) => Object.assign(j.mesh, { engine: "blender", ms: Date.now() - t0, warnings: j.warnings || [] }));
      }
      if (!root.Body3DOCC) throw new Error("the OpenCascade engine (static/body3docc.js) is not loaded");
      return root.Body3DOCC.build(job).then((m) => Object.assign(m, { engine: "occ", ms: Date.now() - t0 }));
    });
  }

  /* 3.142.0 (the image editor), shared from 3.143.0 (the 📏 Sketcher too): a Fillet / Chamfer's SIZE HANDLE sits where the
     round / bevel crosses the middle of a rounded edge; sizeRefs(mesh, type, edges, v) finds those edges on a body's mesh
     (its own space): candidate sharp edges C from the mesh's box (each side's middle at the top / bottom, the four upright
     corners) with their faces' normals s, t - kept when C - v·SIZE_K[type]·(s + t) lies ON the mesh. */
  const SIZE_K = { fillet: 1 - Math.SQRT1_2, chamfer: 0.5 };
  /** the closest point of triangle abc to p (Ericson's Real-Time Collision Detection 5.1.5) - its distance */
  function triDist(p, a, b, c) {
    const sub = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]], dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], at = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return at(a);
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return at(b);
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return at([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]); }
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return at(c);
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return at([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]); }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return at([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]); }
    const dn = 1 / (va + vb + vc), v = vb * dn, w = vc * dn; return at([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
  }
  /** how far point p is from the mesh's surface (only the triangles near it) */
  function meshDist(m, p, lim) {
    const V = m.vertices, T = m.triangles, P = (i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]]; let best = Infinity;
    for (let t = 0; t + 2 < T.length; t += 3) {
      const i = T[t], j = T[t + 1], k = T[t + 2]; let out = false;
      for (let ax = 0; ax < 3 && !out; ax++) { const lo = Math.min(V[3 * i + ax], V[3 * j + ax], V[3 * k + ax]), hi = Math.max(V[3 * i + ax], V[3 * j + ax], V[3 * k + ax]); out = p[ax] < lo - lim || p[ax] > hi + lim; }
      if (!out) best = Math.min(best, triDist(p, P(i), P(j), P(k)));
    }
    return best;
  }
  /** the rounded / bevelled edges a handle can sit on: [{C, s, t}] (the body's own space), checked on the mesh */
  function sizeRefs(m, type, edges, v) {
    const V = m.vertices, n = Math.floor(V.length / 3); if (!n) return [];
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const x = V[3 * i + a]; if (x < lo[a]) lo[a] = x; if (x > hi[a]) hi[a] = x; }
    const size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, tol = size * 1e-3 + 1e-3;
    const across = (ax, ext, o) => { let a = Infinity, b = -Infinity; for (let i = 0; i < n; i++) if (Math.abs(V[3 * i + ax] - ext) < tol) { const w = V[3 * i + o]; if (w < a) a = w; if (w > b) b = w; } return a <= b ? (a + b) / 2 : null; };
    const cands = [], zs = edges === "top" ? [1] : edges === "bottom" ? [-1] : edges === "vertical" ? [] : [1, -1];
    for (const zz of zs) for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {     // a side's middle, at the top / bottom
      const ext = sg > 0 ? hi[ax] : lo[ax], o = 1 - ax, mid = across(ax, ext, o); if (mid == null) continue;
      const C = [0, 0, 0], s = [0, 0, 0]; C[ax] = ext; C[o] = mid; C[2] = zz > 0 ? hi[2] : lo[2]; s[ax] = sg; cands.push({ C, s, t: [0, 0, zz] });
    }
    if (edges === "vertical" || edges === "all") for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cands.push({ C: [sx > 0 ? hi[0] : lo[0], sy > 0 ? hi[1] : lo[1], (lo[2] + hi[2]) / 2], s: [sx, 0, 0], t: [0, sy, 0] });
    const kf = SIZE_K[type], lim = 0.12 * v + 0.06 + tol;                // a sharp edge's point lies 0.29 r (0.5 d) inside: refused
    return cands.filter(({ C, s, t }) => meshDist(m, [0, 1, 2].map((i) => C[i] - (s[i] + t[i]) * v * kf), lim) < lim);
  }
  const Body3D = { sheetOf, setbackOf, wallOf, hemRadius, SEAMS, slitProfiles, slideSteps, SIZE_K, triDist, meshDist, sizeRefs, TAU, UNITS, FEATURES, MODES, EDGE_SETS, tokens, expr, resolveParams, loopSegs, profilesOf, axisOf, segPoly, circ3, normFeature, newBody, plan, rollOf, roundCorners, samplePath, rmf, sweepStations, sweepKeys, placeSegs, planeOf, dirVec, pipeProfile, xformSegs, densePoly, layFrame, layMap, layInv, inProfiles, rayHits, rayIndex, segPts, layBounds, surfProfiles, surfPaths, smoothPath, loopPoly, rayDist, morphAngles, radialPoly, morphStations,
    meshInfo, featureEdges, toSTL, toGLB, toGLBParts, mergeMeshes, eulerM, xfOf, shiftSegs, hexRGB, render, engine, setEngine, build };
  if (typeof module !== "undefined" && module.exports) module.exports = Body3D;
  else root.Body3D = Body3D;
})(typeof window !== "undefined" ? window : globalThis);
