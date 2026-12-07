#!/usr/bin/env node
/* bitGen Studio 3.228.0: 🧵 every solid has a spine (Tim, 7 Dec: "yes everything should get a spine") - ext/pushpulldock/ppspine.js:
 * a ⧖ loft (its sections' middles - a node dragged = that section moved: the loft's offs), a ➰ sweep (its 3D path's nodes - a node
 * dragged = that path node moved), a ↻ revolve (its profile's middle turned round the axis - the far end dragged = the angle), the
 * round ⬚ shapes; body3d's loft offs; OpenCascade: a loft with its top section moved, a revolve's turn direction = the spine's. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SP = require(path.join(ROOT, "ext/pushpulldock/ppspine.js")), B3 = require(path.join(ROOT, "static", "body3d.js")), S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), PR = require(path.join(ROOT, "ext/pushpulldock/ppprim.js"));
globalThis.PPSpine = SP;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-6 : t), nearA = (a, b, t) => a.length === b.length && a.every((x, i) => (Array.isArray(x) ? nearA(x, b[i], t) : near(x, b[i], t)));
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const sq = (x0, y0, w) => ({ outer: S.loopSegs([[x0, y0], [x0 + w, y0], [x0 + w, y0 + w], [x0, y0 + w]]), holes: [], area: w * w });
(async () => {
  // ⧖ a loft between two 20 × 20 squares, 50 apart
  const lsk = { a: { shapeProfiles: [sq(0, 0, 20)] }, b: { shapeProfiles: [sq(0, 0, 20)] } };
  const loft = B3.normFeature({ id: "L", type: "loft", name: "Loft 1", sketches: ["a", "b"], zs: ["0", "50"], ruled: true, mode: "new" });
  const sl = SP.spineOf({ params: [], features: [loft] }, lsk);
  check("a ⧖ loft: a node at each section's middle (10, 10, 0) and (10, 10, 50), edited (not cut)", sl.ok && sl.kind === "loft" && nearA(sl.nodes["L:0"].p, [10, 10, 0]) && nearA(sl.nodes["L:1"].p, [10, 10, 50]) && SP.planFor(sl, "L:1", { d: [1, 0, 0] }).edit, sl);
  const so = { body: { params: [], features: [loft] }, sk: lsk };
  const e1 = SP.editFor(so, sl, "L:1", [5, 0, 3]);
  check("dragging its top node 5 mm in x, 3 up = the loft's offs for section 2", e1.fid === "L" && JSON.stringify(e1.patch.offs) === JSON.stringify([[0, 0, 0], [5, 0, 3]]), e1);
  const loft2 = B3.normFeature(Object.assign({}, loft, e1.patch));
  check("normFeature keeps offs (one per section); spineOf reads them", loft2.offs && loft2.offs.length === 2 && nearA(SP.spineOf({ features: [loft2] }, lsk).nodes["L:1"].p, [15, 10, 53]));
  const pl = B3.plan(B3.newBody({ features: [loft2] }), (id) => lsk[id] || null), lop = pl.job.ops[0];
  check("body3d plan: the second section moved 5 in x, at z 53", lop && near(lop.sections[1].z, 53) && near(lop.sections[1].outer[0].a[0], 5) && near(lop.sections[0].outer[0].a[0], 0), lop && lop.sections);
  // ➰ a sweep along a 3D path
  const ssk = { p1: { shapeProfiles: [sq(0, 0, 10)] }, P: { shapePath3: { nodes: [{ p: [0, 0, 0] }, { p: [0, 0, 50] }, { p: [30, 0, 80] }], closed: false }, px: [1, 0, 0] } };
  const sw = B3.normFeature({ id: "W", type: "sweep", name: "Sweep 1", sketch: "p1", path: "P", mode: "new" });
  const ss = SP.spineOf({ features: [sw] }, ssk);
  check("a ➰ sweep: its path's 3 nodes are the spine", ss.ok && ss.paths[0].length === 3 && nearA(ss.nodes["W:2"].p, [30, 0, 80]));
  const e2 = SP.editFor({ body: { features: [sw] }, sk: ssk }, ss, "W:1", [10, 0, 0]);
  check("dragging its middle node = that path node moved (the sweep follows)", e2.sk && e2.sk.kp === "P" && nearA(e2.sk.nodes[1].p, [10, 0, 50]) && nearA(e2.sk.nodes[0].p, [0, 0, 0]), e2);
  // ↻ a revolve: a 10 × 10 square at x 20..30 turned 90° round the Y axis
  const rsk = { r: { shapeProfiles: [sq(20, 0, 10)], shapeAxes: { ax: { o: [0, 0], d: [0, 1] } } } };
  const rv = B3.normFeature({ id: "V", type: "revolve", name: "Revolve 1", sketch: "r", axis: "ax", angle: "90", mode: "new" });
  const sr = SP.spineOf({ features: [rv] }, rsk), last = sr.paths[0][sr.paths[0].length - 1];
  check("a ↻ revolve of 90°: an arc of nodes from (25, 5, 0) to (0, 5, -25); only the far end is draggable", sr.ok && nearA(sr.nodes["V:0"].p, [25, 5, 0]) && nearA(sr.nodes[last].p, [0, 5, -25], 1e-5) && sr.nodes[last].edit.how === "angle" && sr.nodes["V:0"].edit.how === "fixed", sr.paths);
  const e3 = SP.editFor({ body: { features: [rv] }, sk: rsk }, sr, last, [-25, 0, 25]);
  check("its far end dragged to the half-way-round point = the angle 180°", e3.patch && near(+e3.patch.angle, 180, 1e-4), e3);
  check("the start node: told to drag the far end", /far end/.test(SP.editFor({ body: { features: [rv] }, sk: rsk }, sr, "V:0", [1, 0, 0]).why || ""));
  const sph = PR.specOf("sphere", { r: 10 }, [0, 0, 0]), ssp = SP.spineOf({ features: [Object.assign({ id: "S0", name: "Sphere" }, sph.feat)] }, sph.sk);
  check("a ⬚ sphere (a full turn): a closed ring of 8 nodes", ssp.ok && ssp.paths[0].length === 9 && ssp.paths[0][0] === ssp.paths[0][8], ssp.why || ssp.paths);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js")), bb = (b) => b.boundingBox.bounds.map((a) => a.map((x) => +x.toFixed(3)));
    const lb = O.buildWith(R, pl.job).body;
    check("OpenCascade: the loft with its top section moved = a sheared prism, 400 × 53 mm³, x up to 25, z up to 53", near(R.measureVolume(lb), 21200, 1) && nearA(bb(lb)[1], [25, 20, 53], 1e-3), [R.measureVolume(lb), bb(lb)]);
    const rb = O.buildWith(R, B3.plan(B3.newBody({ features: [rv] }), (id) => rsk[id] || null).job).body;
    check("OpenCascade turns the revolve the way the spine draws it (into -z)", rb && near(bb(rb)[0][2], -30, 1e-3) && bb(rb)[1][2] < 1e-3, rb && bb(rb));
  } else console.log("SKIP: OpenCascade");
  const SPJ = src("ext/pushpulldock/ppspine.js"), BD = src("static/body3d.js");
  check("wiring: the browser's commit edits the step (featSet / the path's nodes); body3d's loft offs", /if \(pl\.edit\) \{/.test(SPJ) && /S\.featSet\(sid, e\.fid, e\.patch, "spine edit"\)/.test(SPJ) && /const of = \(f\.offs && f\.offs\[i\]\) \|\| \[0, 0, 0\]/.test(BD));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
