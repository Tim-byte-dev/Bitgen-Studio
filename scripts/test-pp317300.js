#!/usr/bin/env node
/* bitGen Studio 3.173.0 - ⤳ HANDLES ON THE MODEL for Sweep face (ext/pushpulldock/ppflex.js facePts / sweepFrame / extentOf / sweepEnd /
 * sweepHandles; ppsolid.js handles / dragTo): the handles sit where the engine builds - the face's points read off the solid's mesh
 * (its face group), the sweep's frame by the engine's rules, the end's middle and turned sides; checked against the solid
 * OpenCascade really builds (its box); the wiring (limits, a corner setting both sizes, % labels). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const FX = require(path.join(ROOT, "ext", "pushpulldock", "ppflex.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => a != null && Math.abs(a - b) <= t;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }

  /* ---- the frame (the engine's rules) */
  const up = { p: [50, 50, 100], n: [0, 0, 1] }, side = { p: [100, 50, 50], n: [1, 0, 0] };
  const f0 = FX.sweepFrame(up, null, 0, 40), f1 = FX.sweepFrame(side, [0, 0, 1], 45, 100), f2 = FX.sweepFrame(side, [0, 0, 1], -45, 100), f3 = FX.sweepFrame(up, null, 0, -40);
  check("sweepFrame: straight on an up face - Z up, X its own X; bent toward +Z on a side face - X = +Z; a minus angle flips X; a minus distance flips Z",
    f0.Z.join() === "0,0,1" && f0.X.join() === "1,0,0" && f1.X.join() === "0,0,1" && f1.Z.join() === "1,0,0" && f2.X.join() === "0,0,-1" && f3.Z.join() === "0,0,-1" && near(f1.Y[1], -1, 1e-12), { f0, f1, f2, f3 });
  const se = FX.sweepEnd([0, 0, 0], { X: [1, 0, 0], Z: [0, 0, 1] }, 100 * Math.PI / 2, 90);
  check("sweepEnd: a quarter turn of radius 100 ends at (100, 0, 100) facing +X, its X turned to −Z", near(se.E[0], 100, 1e-9) && near(se.E[2], 100, 1e-9) && near(se.Ze[0], 1, 1e-12) && near(se.Xe[2], -1, 1e-12), se);

  if (R) {
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const cube = R.makeBox([0, 0, 0], [100, 100, 100]), m = O.meshOf(cube, 0.1, 0.1);
    const pts = FX.facePts(m, side);
    check("facePts: the cube's +X face from its mesh (its face group) - 4 corners, all at x 100", pts.length === 4 && pts.every((p) => near(p[0], 100, 1e-9)), pts);
    const ex = FX.extentOf(pts, side, f1.X, f1.Y);
    check("extentOf: its middle (100, 50, 50), half sizes 50 × 50 in the sweep's frame", ex && near(ex.c[1], 50, 1e-9) && near(ex.c[2], 50, 1e-9) && near(ex.hx, 50, 1e-9) && near(ex.hy, 50, 1e-9), ex);
    // the real solid: the side face bent 45° up over 157 mm (radius 200)
    const L = 200 * Math.PI / 4, sk = { p: { shapeProfiles: [{ outer: [[0, 0], [100, 0], [100, 100], [0, 100]].map((a, i, A) => ({ k: "L", a, b: A[(i + 1) % 4] })), holes: [] }] } };
    const pl = B3.plan({ features: [{ id: "e", type: "extrude", sketch: "p", dist: "100", mode: "new" }, { id: "s", type: "facesweep", ref: side, dist: String(L), angle: "45", bv: [0, 0, 1] }] }, (id) => sk[id]);
    const bb = O.buildWith(R, pl.job).body.boundingBox.bounds, en = FX.sweepEnd(ex.c, f1, L, 45);
    const cornerX = en.E[0] + Math.abs(en.Xe[0]) * ex.hx, cornerZ = en.E[2] + Math.abs(en.Xe[2]) * ex.hx;
    check("… the end the handles use reaches exactly the real solid's box (x " + bb[1][0].toFixed(2) + ", z " + bb[1][2].toFixed(2) + ") - the handles sit where OpenCascade builds",
      near(cornerX, bb[1][0], 1e-4) && near(cornerZ, bb[1][2], 1e-4), { cornerX, cornerZ, bb });
    check("facePts: a point on no face of the mesh -> none", FX.facePts(m, { p: [50, 50, 50], n: [0, 0, 1] }).length === 0);
  }

  /* ---- wiring */
  const PF = read("ext/pushpulldock/ppflex.js"), SS = read("ext/pushpulldock/ppsolid.js");
  check("sweepHandles: a Distance arrow, a Bend arc (±179°, 0 = straight allowed), End width / End height arrows (≥ 1 %, shown in %) and a corner arrow setting both",
    /kind: "arrow", k: "dist"/.test(PF) && /kind: "arc", k: "angle", v: A, word: "Bend", zero: true, max: 179/.test(PF) && /k: "scaleX", v: sx, word: "End width", min: 1, fmt: pct/.test(PF) && /k: "scaleY"/.test(PF) && /k: "scaleXY"/.test(PF) && /setField\("scaleX", String\(v\)\); setField\("scaleY"/.test(PF));
  check("ppsolid: a facesweep session's handles come from PPFlex.sweepHandles; ⤳ Sweep keeps the face's points (fpts, read before the preview replaces the mesh; a KEYS entry)",
    /f\.type === "facesweep" && g\.so && root\.PPFlex && root\.PPFlex\.sweepHandles\) return root\.PPFlex\.sweepHandles\(f, g\.so, setField\)/.test(SS) && /type === "facesweep" && root\.PPFlex\) \{ const mc = MESH\.get\(so\.id\); d\.fpts = root\.PPFlex\.facePts/.test(SS) && /"wall", "fpts"[,\]]/.test(SS));
  check("the handle drag honours a handle's own limits (max / zero / min), its set(), its word and % format",
    /const lim = D\.h\.max \|\| 360/.test(SS) && /a === 0 && !D\.h\.zero/.test(SS) && /if \(D\.h\.min != null\) v = Math\.max\(D\.h\.min, v\)/.test(SS) && /if \(D\.h\.set\) D\.h\.set\(v\)/.test(SS) && /h\.fmt \? h\.fmt\(v\) : fmt\(v\)/.test(SS) && /\(h\.word \|\| "Angle"\)/.test(SS));
  check("a handle under the pointer shows its name + value (hovK) - not only while dragging", /hovK = hit \? hit\.h\.k : null/.test(SS) && /\(live \|\| \(!drag && hovK === h\.k\)\)/.test(SS));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
