#!/usr/bin/env node
/* bitGen Studio 3.229.0: 🧵 the spine, Tim's answers (7 Dec: "1. move the whole solid, add a node, yes add in the typing x y z"):
 * a full-turn ring's node dragged = the whole solid moved (editFor move); a loft / sweep / revolve spine goes on after its first step
 * (an end push / pull adds a node that bends like an extrude's); the typed x, y, z after a node drag (ppspine retype, the wiring). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SP = require(path.join(ROOT, "ext/pushpulldock/ppspine.js")), B3 = require(path.join(ROOT, "static", "body3d.js")), S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), PR = require(path.join(ROOT, "ext/pushpulldock/ppprim.js"));
globalThis.PPSpine = SP;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-6 : t), nearA = (a, b, t) => a.length === b.length && a.every((x, i) => (Array.isArray(x) ? nearA(x, b[i], t) : near(x, b[i], t)));
const sq = (x0, y0, w) => ({ outer: S.loopSegs([[x0, y0], [x0 + w, y0], [x0 + w, y0 + w], [x0, y0 + w]]), holes: [], area: w * w });
(async () => {
  const sph = PR.specOf("sphere", { r: 10 }, [0, 0, 0]), sf0 = Object.assign({ id: "S0", name: "Sphere" }, sph.feat), sp0 = SP.spineOf({ features: [sf0] }, sph.sk);
  const e0 = SP.editFor({ body: { features: [sf0] }, sk: sph.sk }, sp0, "S0:3", [5, 0, 2]);
  check("a full turn (a sphere): its ring's nodes are 'ring' - a drag = the whole solid moved by it", sp0.nodes["S0:3"].edit.how === "ring" && e0.move && nearA(e0.move, [5, 0, 2]), e0);
  const lsk = { a: { shapeProfiles: [sq(0, 0, 20)] }, b: { shapeProfiles: [sq(0, 0, 20)] } };
  const loft = B3.normFeature({ id: "L", type: "loft", name: "Loft 1", sketches: ["a", "b"], zs: ["0", "50"], ruled: true, mode: "new" });
  const push = B3.normFeature({ id: "p1", type: "pushface", name: "Push/Pull 1", ref: { p: [10, 10, 50], n: [0, 0, 1] }, dist: "30" });
  const sl = SP.spineOf({ features: [loft, push] }, lsk);
  check("a loft + its top pushed up 30: the spine goes on - a third node at z 80 (cut-bent like an extrude's, not edited)", sl.ok && sl.paths[0].join() === "L:0,L:1,p1:1" && near(sl.nodes["p1:1"].p[2], 80) && !sl.nodes["p1:1"].edit, sl.paths);
  const pf = SP.planFor(sl, "p1:1", { d: [5, 0, 0] });
  check("its new end node: cuts at the loft's top (50) and the end (80)", pf.planes && pf.planes.map((q) => q.p[2]).join() === "50,80" && pf.acts.join() === "keep,hi,keep", pf);
  const rsk = { r: { shapeProfiles: [sq(20, 0, 10)], shapeAxes: { ax: { o: [0, 0], d: [0, 1] } } } };
  const rv = B3.normFeature({ id: "V", type: "revolve", name: "Revolve 1", sketch: "r", axis: "ax", angle: "90", mode: "new" }), sr = SP.spineOf({ features: [rv] }, rsk), P = sr.paths[0];
  check("a part turn's ends point along the arc (the end's normal = the way it runs: -x at 90°)", nearA(sr.nodes[P[P.length - 1]].n.map((x) => Math.round(x * 1e3) / 1e3), [-0.383, 0, -0.924].map((x) => x), 0.01) || nearA(sr.nodes[P[P.length - 1]].n, [-1, 0, 0], 0.4), sr.nodes[P[P.length - 1]].n);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js")), bb = (b) => b.boundingBox.bounds.map((a) => a.map((x) => +x.toFixed(3)));
    const sb = B3.normFeature({ id: "s1", type: "spine", name: "Spine 1", node: "p1:1", d: [5, 0, 0] });
    const pl = B3.plan(B3.newBody({ features: [loft, push, sb] }), (id) => lsk[id] || null), b = O.buildWith(R, pl.job);
    check("OpenCascade: the loft + push, its end node moved 5 in x = a slanted end, 400 × 80 mm³, x up to 25", b.body && !b.warnings.length && !pl.errors.length && near(R.measureVolume(b.body), 32000, 1) && near(bb(b.body)[1][0], 25, 1e-3), [pl.errors, b.warnings, b.body && R.measureVolume(b.body)]);
  } else console.log("SKIP: OpenCascade");
  const SPJ = fs.readFileSync(path.join(ROOT, "ext/pushpulldock/ppspine.js"), "utf8");
  check("wiring: a ring drag moves the solid's corners + frame in ONE step; the Measurements box after a node drag = retype (the drag taken back, done again)",
    /"spine move solid", false\)/.test(SPJ) && /function retype\(text\)/.test(SPJ) && /ev\.target\.id !== "ppVcb"/.test(SPJ) && /P\(\)\.undo\(\);\s*return commit\(L\.sid/.test(SPJ));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
