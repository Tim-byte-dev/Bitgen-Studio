#!/usr/bin/env node
/* bitGen Studio 3.132.0: LOFT and SWEEP (Fusion's) for vector shapes in the image editor's 3D layers - Round H.
 * Tim: "extrude /revolve/fillet/camfer/loft/sweep will work like fusion 360".
 * Pure: the loft / sweep features and their plan (each loft profile where it is on the canvas, lifted to its height; the
 * sweep profile centred on the path's start), shiftSegs, a shape's spine (an open line keeps no closing piece); the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const B3 = require("../static/body3d.js"), BS = require("../ext/imageeditdock/pcbodyshape.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const sq = (w, h) => [{ k: "L", a: [0, 0], b: [w, 0] }, { k: "L", a: [w, 0], b: [w, h] }, { k: "L", a: [w, h], b: [0, h] }, { k: "L", a: [0, h], b: [0, 0] }];
const shape = (x, y, w, h, extra) => Object.assign({ from: "shape", shapeProfiles: [{ outer: sq(w, h), holes: [], area: w * h }], box: { x, y, w, h }, shapePath: sq(w, h) }, extra || {});
const SK = { A: shape(100, 200, 100, 100), B: shape(125, 225, 50, 50), C: shape(400, 100, 20, 20), P: { from: "shape", shapeProfiles: [], box: { x: 50, y: 300, w: 100, h: 0 }, shapePath: [{ k: "L", a: [0, 0], b: [100, 0] }] } };
const sk = (id) => SK[id] || null;

const lb = B3.newBody(); lb.features.push(B3.normFeature({ type: "loft", sketches: ["A", "B"], zs: ["0", "h"] })); lb.params = [{ name: "h", expr: "60" }];
const lp = B3.plan(lb, sk, null), lo = lp.job.ops[0];
check("plan: a loft = a NEW body's first op; the second profile where it is on the canvas against the first (moved 25, 25), lifted to its height (a parameter: 60)",
  lp.errors.length === 0 && lo.op === "loft" && lo.mode === "new" && lo.sections.length === 2 && lo.sections[1].z === 60 && JSON.stringify(lo.sections[1].outer[0].a) === "[25,25]" && JSON.stringify(lo.sections[0].outer[0].a) === "[0,0]", lp);
const l1 = B3.newBody(); l1.features.push(B3.normFeature({ type: "loft", sketches: ["A"] }));
const l2 = B3.newBody(); l2.features.push(B3.normFeature({ type: "loft", sketches: ["A", "gone"] }));
check("...one profile = an error; a profile gone = an error (nothing built)", B3.plan(l1, sk, null).errors.length === 1 && B3.plan(l2, sk, null).errors.length === 1 && !B3.plan(l2, sk, null).job.ops.length);
const sb = B3.newBody(); sb.features.push(B3.normFeature({ type: "sweep", sketch: "C", path: "P" }));
const sp = B3.plan(sb, sk, null), so = sp.job.ops[0];
check("plan: a sweep = the profile CENTRED (a 20 x 20 square: -10..10) and the path's pieces (its own box: 0..100)",
  sp.errors.length === 0 && so.op === "sweep" && so.mode === "new" && JSON.stringify(so.profile.outer[0].a) === "[-10,-10]" && JSON.stringify(so.profile.outer[1].b) === "[10,10]" && so.path.length === 1 && JSON.stringify(so.path[0].b) === "[100,0]", sp);
const sb2 = B3.newBody(); sb2.features.push(B3.normFeature({ type: "extrude", sketch: "A", dist: "10" }), B3.normFeature({ type: "sweep", sketch: "C", path: "nope", mode: "cut" }));
check("...a sweep after a body = its mode (cut); its path gone = an error on it only", (() => { const p2 = B3.plan(sb2, sk, null); return p2.errors.length === 1 && /path is gone/.test(p2.errors[0].msg) && p2.job.ops.length === 1; })());
check("normFeature: loft (sketches, zs as text, ruled) and sweep (path) kept; their modes the usual four", (() => {
  const a = B3.normFeature({ type: "loft", sketches: [1, 2], zs: [0, 50], ruled: 1, mode: "cut" }), b = B3.normFeature({ type: "sweep", path: 7 });
  return JSON.stringify(a.zs) === '["0","50"]' && a.ruled === true && a.mode === "cut" && b.path === 7 && b.mode === "join"; })());
check("shiftSegs moves every point of every piece (lines, curves' handles, arcs' middles, circles' centres)",
  JSON.stringify(B3.shiftSegs([{ k: "B", a: [0, 0], c1: [1, 1], c2: [2, 2], b: [3, 3] }, { k: "A", a: [0, 0], m: [1, 0], b: [2, 0] }, { k: "C", c: [5, 5], r: 2 }], 10, -1)) === '[{"k":"B","a":[10,-1],"c1":[11,0],"c2":[12,1],"b":[13,2]},{"k":"A","a":[10,-1],"m":[11,-1],"b":[12,-1]},{"k":"C","c":[15,4],"r":2}]');
const PS = { subs: [{ closed: false, pts: [[0, 0], [100, 0], [100, 50]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) }] };
const sp1 = BS.spineOf(PS, { x: 0, y: 0, w: 100, h: 50 }), PC = { subs: [Object.assign({}, PS.subs[0], { closed: true })] }, sp2 = BS.spineOf(PC, { x: 0, y: 0, w: 100, h: 50 });
check("spineOf: an OPEN path = its pieces only (2, no closing piece), a closed one keeps it (3); model space (Y up from the box bottom)",
  sp1.length === 2 && sp2.length === 3 && JSON.stringify(sp1[0].a) === "[0,50]" && JSON.stringify(sp1[1].b) === "[100,0]", { sp1, sp2 });
const rd = (...p) => fs.readFileSync(path.join(__dirname, "..", ...p), "utf8");
const occ = rd("static", "body3docc.js"), bs = rd("ext", "imageeditdock", "pcbodyshape.js"), pb = rd("ext", "imageeditdock", "pcbody.js"), b3 = rd("static", "body3d.js");
check("OpenCascade: loftWith between the profiles at their heights, sweepSketch of the profile along the path (frenet); both new / join / cut / intersect like an extrude; Blender hands them over",
  /sk\[0\]\.loftWith\(sk\.slice\(1\), \{ ruled: !!op\.ruled \}\)/.test(occ) && /\.sweepSketch\(\(plane, origin\) => drawProfile\(R, op\.profile\)\.sketchOnPlane\(plane, origin\), \{ frenet: true \}\)/.test(occ)
  && /op\.op === "extrude" \|\| op\.op === "revolve" \|\| op\.op === "loft" \|\| op\.op === "sweep"/.test(occ) && /(o\.op === "loft" \|\| o\.op === "sweep"\)|\["combine", "loft", "sweep"[^\]]*\]\.includes\(o\.op\)\))\) e = "occ"/.test(b3));
check("Layer ▸ 🧊 Loft Shapes… / 🧊 Sweep Shape… (+ right-click); ✎ edits them; a body follows ALL its layers (a loft's profiles, a sweep's path)",
  /"solid\.shapeloft", "🧊 Loft Shapes…"/.test(bs) && /"solid\.shapesweep", "🧊 Sweep Shape…"/.test(bs) && /"solid\.shapeloft", "solid\.shapesweep"\]/.test(bs)
  && /E\.bodyShape\.formDialog\(f\.type, L, f\)/.test(pb) && /const idsOf = \(f\) => \[f\.sketch\]\.concat\(f\.sketches \|\| \[\], f\.path != null \? \[f\.path\] : \[\]\)/.test(pb));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
