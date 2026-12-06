#!/usr/bin/env node
/* bitGen Studio — 3.214.0: ⌒ A 🧊 SOLID'S EDGE CURVED (C2 of claude/PROPOSAL-CURVE-EDGES.md) - the `edgecurve` feature (static/body3d.js),
 * its OpenCascade build (static/body3docc.js edgeCurve) checked against EXACT volumes on the vendored OpenCascade, the menu's maths
 * (ext/pushpulldock/ppcurves.js edgeFaces / curveFeat / curveFeatAt / handlesOf) on a real mesh, and the hooks.
 * Tim (6 Dec): "right click should work on edges too, edges cane be converted to bezier curve and edited in 3d or snap to plane
 * (options) the face" + "go with 1 and 2 and name the face". The browser run: scripts/test-pp321400-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const B3 = require(path.join(ROOT, "static", "body3d.js")), C = require(path.join(ROOT, "ext/pushpulldock/ppcurves.js"));
const PS = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), BR = require(path.join(ROOT, "ext/pushpulldock/ppbrep.js"));
let pass = 0, fail = 0;
const show = (g) => JSON.stringify(g, (k, v) => (k === "body" ? undefined : v));
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + show(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-6 : t);

(async () => {
  /* the feature */
  const f0 = B3.normFeature({ type: "edgecurve", ref: { p: [1, "2", 3], a: [0, 0, 0], b: [2, 4, 6] }, h: [[1, 2, 3], ["x"]], how: "plane", fn: [0, 0, 1], fname: "the top face", fns: [{ n: [0, 0, 1], name: "the top face" }, { x: 1 }] });
  check("normFeature edgecurve: ref numbers, h two offsets (a bad one = 0, 0, 0), how / fn / fname kept, fns only good ones",
    B3.FEATURES.includes("edgecurve") && f0.ref.p[1] === 2 && JSON.stringify(f0.h) === "[[1,2,3],[0,0,0]]" && f0.how === "plane" && f0.fn[2] === 1 && f0.fname === "the top face" && f0.fns.length === 1, f0);
  check("normFeature: 📐 without a face to stay flat in = 🌐 free", B3.normFeature({ type: "edgecurve", how: "plane" }).how === "free");
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const skBox = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const skHole = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [sq(40, 20, 60, 40)], area: 5600 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const run = (feats, sk) => {
    const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }), pl = B3.plan(body, () => sk || skBox), r = O.buildWith(R, pl.job);
    return { body: r.body, vol: r.body ? +R.measureVolume(r.body).toFixed(4) : null, faces: r.body ? r.body.faces.length : 0, warn: r.warnings.map((w) => w.msg), ops: pl.job.ops.map((o) => o.op), err: pl.errors };
  };
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" }, k = 25, T = 100 / 3;
  // the top front edge (0,0,40)-(100,0,40) of the 100 × 60 × 40 box: the top face (+Z) and the front face (−Y)
  const ec = (o) => Object.assign({ type: "edgecurve", ref: { p: [50, 0, 40], a: [0, 0, 40], b: [100, 0, 40] }, h: [[T, -k, 0], [-T, -k, 0]], how: "plane", fn: [0, 0, 1] }, o);
  let r = run([ex, ec({})]);
  check("📐 flat in the top face, bent out 25: EXACTLY 240000 + 1000·25 (the top gets the curve's area 50·k, the front face is ruled down to the bottom edge - half of it × 40), still 6 faces",
    r.vol === 265000 && r.faces === 6 && !r.warn.length && r.ops.join() === "extrude,edgecurve", r);
  const top = r.body.faces.filter((f) => f.geomType === "PLANE").length;
  check("… the top face stays FLAT (5 flat faces + 1 ruled)", top === 5, top);
  r = run([ex, ec({ ref: { p: [50, 0, 40], a: [100, 0, 40], b: [0, 0, 40] }, h: [[-T, -k, 0], [T, -k, 0]] })]);
  check("the same curve given from the other end - the same solid (265000)", r.vol === 265000, r);
  r = run([ex, ec({ h: [[T, -k, 7], [-T, -k, 7]] })]);
  check("📐: handles off the top's plane are put back into it (265000 - flat)", r.vol === 265000, r);
  r = run([ex, ec({ h: [[T, k, 0], [-T, k, 0]] })]);
  check("bent INTO the solid: 240000 − 1000·25 = 215000", r.vol === 215000 && !r.warn.length, r);
  r = run([ex, ec({ fn: [0, -1, 0], h: [[T, 0, 20], [-T, 0, 20]] })]);
  check("📐 flat in the FRONT face, bent up 20: the top face ruled back to the back edge = 240000 + 1500·20 = 270000", r.vol === 270000 && r.faces === 6, r);
  r = run([ex, ec({ how: "free", h: [[T, -k, 7], [-T, -k, 7]] })]);
  check("🌐 free 3D (out 25 and up 7): both faces bend = 240000 + 1000·25 + 1500·7 = 275500", r.vol === 275500 && r.faces === 6 && !r.warn.length, r);
  r = run([ex, { type: "pushface", ref: { p: [50, 30, 40], n: [0, 0, 1] }, dist: "10" }, ec({})]);
  check("the edge MOVED by an earlier step (the top pushed up 10 after the curve was made at 40): found again (as long, the same way) - 300000 + 50·25·25 = 331250", r.vol === 331250 && !r.warn.length, r);
  r = run([ex, ec({}), ec({ ref: { p: [50, 60, 40], a: [0, 60, 40], b: [100, 60, 40] }, h: [[T, k, 0], [-T, k, 0]] })]);
  check("two edges curved (front and back of the top): 240000 + 2·25000 = 290000", r.vol === 290000 && r.faces === 6, r);
  r = run([ex, ec({}), ec({ ref: { p: [50, 0, 0], a: [0, 0, 0], b: [100, 0, 0] }, h: [[T, -k, 0], [-T, -k, 0]], fn: [0, 0, -1] })]);
  check("the bottom front edge too: the front face between two curves (ruled, its far side a curve) = 240000 + 50·25·40 = 290000", r.vol === 290000, r);
  r = run([ex, ec({})], skHole);
  check("a top face WITH A HOLE stays flat with its hole: 224000 + 25000", r.vol === 249000 && !r.warn.length, r);
  r = run([ex, ec({ h: [[T, 300, 0], [-T, 300, 0]] })]);
  check("a curve that runs through the solid: refused in words, the solid as it was", r.vol === 240000 && r.warn.length === 1 && /runs into the solid/.test(r.warn[0]), r);
  r = run([ex, ec({ ref: { p: [500, 0, 40], a: [400, 0, 40], b: [600, 0, 40] } })]);
  check("an edge that is not there: 'the curved edge is gone'", r.vol === 240000 && /edge is gone/.test(r.warn[0] || ""), r);
  r = run([ex, ec({}), { type: "fillet", radius: "3", edges: "all" }]);
  check("◜ a fillet of every edge after it (the curved one too)", r.vol > 260000 && r.vol < 265000 && r.faces > 20 && !r.warn.length, { vol: r.vol, faces: r.faces, warn: r.warn });

  /* the menu's maths on a real mesh (the box's own space = the world's axes, mm) */
  const fr = { o: [0, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 0.001 };
  const box = run([ex]).body, m = O.meshOf(box, 0.05, 0.1), edges = BR.edgePolys(m);
  const isE = (e, a, b) => { const p = e.pts[0], q = e.pts[e.pts.length - 1], eq = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 1e-3; return (eq(p, a) && eq(q, b)) || (eq(p, b) && eq(q, a)); };
  const tf = edges.find((e) => isE(e, [0, 0, 40], [100, 0, 40]));
  const fcs = tf ? C.edgeFaces(m, tf.pts) : [];
  const names = fcs.map((F) => C.faceName(C.vecW(fr, F.n))).sort();
  check("edgeFaces: the top front edge lies on two FLAT faces, named by their outward normals: the front face / the top face", fcs.length === 2 && fcs.every((F) => F.flat) && names.join() === "the front face,the top face", { fcs, names });
  check("straightPts: the box's edge is straight", tf && C.straightPts(tf.pts));
  const iTop = fcs.findIndex((F) => F.n[2] > 0.99), feat = C.curveFeat(tf.pts, fcs, fr, false, iTop);
  check("curveFeat 📐 in the top face: how plane, fn +Z, fname 'the top face', both flat faces offered (fns), handles out of the solid (−Y), a third along",
    feat.how === "plane" && feat.fn[2] === 1 && feat.fname === "the top face" && feat.fns.length === 2 && feat.h.every((d) => d[1] < -20 && near(Math.abs(d[0]), T, 1e-6) && near(d[2], 0)), feat);
  r = run([ex, Object.assign({ type: "edgecurve" }, feat)]);
  check("… built: 240000 + 1000·26.7 (the default bulge, 1/5 of the edge at the middle)", near(r.vol, 266700, 1e-3), r);
  const featF = C.curveFeat(tf.pts, fcs, fr, true, -1);
  check("curveFeat 🌐: the handles out between both faces (−Y and +Z) - it builds", featF.how === "free" && featF.h[0][1] < 0 && featF.h[0][2] > 0 && !run([ex, Object.assign({ type: "edgecurve" }, featF)]).warn.length, featF);
  const so = { body: { features: [B3.normFeature(Object.assign({ id: "e1", type: "edgecurve" }, feat))] } };
  const m2 = O.meshOf(r.body, 0.05, 0.1), ce = BR.edgePolys(m2).find((e) => isE(e, [0, 0, 40], [100, 0, 40]));
  check("after it: the curved edge is ONE edge of the mesh, not straight, and curveFeatAt finds its feature (either way round)", ce && !C.straightPts(ce.pts) && C.curveFeatAt(so, ce.pts) === so.body.features[0] && C.curveFeatAt(so, ce.pts.slice().reverse()) === so.body.features[0] && !C.curveFeatAt(so, tf.pts.map((p) => [p[0], p[1] + 1, p[2]])), ce && ce.pts.length);
  const H = C.handlesOf(so.body.features[0]);
  check("handlesOf: the handles in the solid's space (end + offset), in the top's plane", near(H[0][2], 40) && near(H[1][2], 40) && near(H[0][0], T) && near(H[1][0], 100 - T), H);
  const cyl = run([{ type: "extrude", sketch: "s", dist: "40", mode: "new" }], { from: "shape", shapeProfiles: [{ outer: [{ k: "C", c: [0, 0], r: 20 }], holes: [], area: 1256 }], shapeAxes: {}, box: { x: -20, y: -20, w: 40, h: 40 } }).body;
  const ring = cyl ? BR.edgePolys(O.meshOf(cyl, 0.05, 0.1)).find((e) => !C.straightPts(e.pts)) : null;
  check("a cylinder's round rim is not straight (the menu offers no ⌒ Curve there)", !!ring);

  /* the hooks */
  const PC = src("ext/pushpulldock/ppcurves.js"), SOL = src("ext/pushpulldock/ppsolid.js"), FM = src("ext/pushpulldock/ppfacemenu.js"), BD = src("static/body3d.js"), OCC = src("static/body3docc.js");
  check("ppsolid: ⌒ icon, 'Curve edge' name, the label says the face it stays flat in / free 3D", PS.ICON.edgecurve === "⌒" && PS.labelOf({ type: "edgecurve", name: "Curve edge 1", how: "plane", fname: "the top face" }) === "⌒ Curve edge 1 - flat in the top face" && PS.labelOf({ type: "edgecurve", name: "Curve edge 2", how: "free" }) === "⌒ Curve edge 2 - free 3D" && /edgecurve: "Curve edge"/.test(SOL));
  check("ppsolid: curveEdge(sid, feat) = one step at the marker, refused when its own step fails; ✎ on the timeline = its handles (PPCurves.showSolid)",
    /function curveEdge\(sid, feat\)[\s\S]{0,400}"solid curve edge", true, \{ own: \[fid\] \}/.test(SOL) && /f\.type === "edgecurve" && root\.PPCurves && root\.PPCurves\.showSolid\) \{ root\.PPCurves\.showSolid\(sid, fid\); return; \}/.test(SOL) && /moveCorners, curveEdge, (?:curveEdges, )?addFeat/.test(SOL));
  check("ppfacemenu: the menu hooks get where the right-click was (a solid's edge is found under it); a solid's menu leaves the selection", /const r = f\(p, at\)/.test(FM) && /itemsFor\(p, at\)/.test(FM) && /if \(p\.face && !L\.keepSel\) pick\(p\.face\)/.test(FM));
  check("ppcurves: a solid's edge first in menuFor (solidEdgeAt -> solidMenu); its handles dragged = ONE featSet on letting go; a click on a curved solid edge shows them; Esc hides",
    /const se = solidEdgeAt\(p, at\); if \(se\) return se\.none \? null : solidMenu\(se\);/.test(PC) && /SO\(\)\.featSet\(sc\.so\.id, sc\.f\.id, \{ h: d\.h \}, "solid curve handle"\)/.test(PC) && /else if \(sf\) showSolid\(se\.so\.id, sf\.id\)/.test(PC) && /\(U\.active != null \|\| U\.solid\) && !U\.drag/.test(PC));
  check("ppcurves: the menu names the faces ('⌒ Curve - flat in ' + the face) + '⌒ Curve - free 3D'; a curved one: ✥ Handles / 📐 Keep flat in … / 🌐 Free 3D / ╱ Make straight",
    /"⌒ Curve - flat in " \+ nm/.test(PC) && /"⌒ Curve - free 3D", "A Bézier curve whose handles go anywhere - both faces/.test(PC) && /"📐 Keep flat in " \+ F\.name/.test(PC) && /\["╱ Make straight", "A straight edge again \(its ⌒ step/.test(PC));
  check("body3d: an edgecurve goes to OpenCascade (a Blender engine too) - op with ref / h / how / fn", /o\.op === "surfsketch" \|\| o\.op === "edgecurve"(?: \|\| o\.op === "faceoffset")?\)\) e = "occ"/.test(BD) && /ops\.push\(\{ op: "edgecurve", id: f\.id, ref: f\.ref, h: f\.h, how: f\.how, fn: f\.fn \}\)/.test(BD));
  check("body3docc: the step built, checked (BRepCheck_Analyzer) and said in words when it fails", /else if \(op\.op === "edgecurve"\) body = edgeCurve\(R, body, op\);/.test(OCC) && /new oc\.BRepCheck_Analyzer\(sol\.wrapped, true, false\)/.test(OCC) && /edgecurve: "the edge could not be curved that way/.test(OCC));
  check("ext.json unchanged in order (ppcurves after ppnodes)", /"ppnodes\.js",\s*"ppcurves\.js"/.test(src("ext/pushpulldock/ext.json")));
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
