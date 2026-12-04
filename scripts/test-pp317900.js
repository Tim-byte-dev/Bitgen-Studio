#!/usr/bin/env node
/* bitGen Studio 3.179.0 - 〰 A PIPE ALONG LINES DRAWN ON A CURVED SURFACE (S4): open ╱ lines drawn on the surface sketch's plane are
 * laid on the solid too (their curves exact - the open fences cut with it) and Use 〰 runs a round pipe along them: sitting on it (a
 * fifth sunk so it joins), half sunk, or cut in as a groove - the path's nodes snapped onto the TRUE surface (crossing: a line cut with
 * the solid). OpenCascade in Node on a REVOLVED ball r 50 against Pappus (a line across its top laid on it = a great-circle arc, the
 * pipe a torus segment); refusals; ppsurf drawnPaths; ray hits carry the triangle's normal; the wiring.
 * (The page: scripts/test-pp317900-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js")), SO = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js"));
const SF = require(path.join(ROOT, "ext/pushpulldock/ppsurf.js")), G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  const f = B3.normFeature({ type: "surfsketch", sketch: "k", use: "path" });
  check("normFeature: use path, ⌀ 5, sits on it", f.use === "path" && f.dia === "5" && f.place === "on");
  const sk = { shapeProfiles: [], shapePaths: [[[0, 0], [10, 0]]] }, at = { o: [0, 0, 10], x: [1, 0, 0], n: [0, 0, 1] };
  const pl = (feat, s2) => B3.plan({ params: [], features: [{ type: "extrude", id: "e", sketch: "a", dist: "10" }, Object.assign({ type: "surfsketch", id: "s", sketch: "b", at }, feat)] }, (id) => (id === "a" ? { shapeProfiles: [{ outer: [{ k: "C", c: [0, 0], r: 30 }], holes: [] }] } : s2 || sk));
  const p1 = pl({ use: "path", dia: "4", size: "200", turn: "90", ox: "1" }), op = p1.job.ops[1];
  check("plan: the open lines turned (90°) / sized (200 %) / moved (1 mm) like the profiles; dia / place on the op", op && op.paths.length === 1 && Math.abs(op.paths[0][1][0] - 1) < 1e-9 && Math.abs(op.paths[0][1][1] - 20) < 1e-9 && op.dia === 4 && op.place === "on" && !p1.errors.length, { op: op && { paths: op.paths, dia: op.dia }, e: p1.errors });
  const p2 = pl({ use: "path" }, { shapeProfiles: [{ outer: [{ k: "C", c: [0, 0], r: 2 }], holes: [] }] }), p3 = pl({ use: "path", dia: "0" });
  check("plan: a pipe with no line refused ('draw an open line (╱) on it …'); ⌀ 0 refused", /draw an open line/.test((p2.errors[0] || {}).msg || "") && /diameter must be more than 0/.test((p3.errors[0] || {}).msg || ""), [p2.errors, p3.errors]);
  check("labelOf: 〰 … a pipe ⌀ 4 mm on it / half sunk / a groove ⌀ 4 mm", /^〰 S - projected, a pipe ⌀ 4 mm on it$/.test(SO.labelOf({ type: "surfsketch", name: "S", use: "path", dia: "4", place: "on" })) && /a pipe ⌀ 4 mm half sunk$/.test(SO.labelOf({ type: "surfsketch", name: "S", use: "path", dia: "4", place: "half" })) && /a groove ⌀ 4 mm$/.test(SO.labelOf({ type: "surfsketch", name: "S", use: "path", dia: "4", place: "groove" })));
  const box = { vertices: [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0, 0, 0, 5, 10, 0, 5, 10, 10, 5, 0, 10, 5], triangles: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] };
  const hh = B3.rayIndex(box).hits([3, 3, 20], [0, 0, -1]);
  check("ray hits carry the triangle's normal (outward): the box's top +Z, its bottom −Z", hh.length === 2 && hh[0].n[2] > 0.99 && hh[1].n[2] < -0.99, hh);
  const M = { v: [], f: [], e: [], g: [], n: 1 }, W = { o: [0, 0, 1], n: [0, 0, 1], X: [1, 0, 0], Y: [0, 1, 0] };
  G.addEdge(M, [0.05, 0.05, 1], [0.06, 0.05, 1]); const n0 = M.n;
  G.addEdge(M, [0, 0, 1], [0.01, 0, 1]); G.addEdge(M, [0.01, 0, 1], [0.01, 0.01, 1]); G.addEdge(M, [0.01, 0.01, 1], [0.02, 0.01, 1]); G.addEdge(M, [0, 0.03, 1], [0.01, 0.03, 1]); G.addEdge(M, [0, 0, 2], [0.01, 0, 2]);
  const dp = SF.drawnPaths(M, n0, W), lens = dp.paths.map((x) => x.length).sort();
  check("drawnPaths: the lines drawn since the start, in the plane, chained - a 3-piece line (4 points) and a single one; not the older line, not the one off the plane", dp.paths.length === 2 && lens.join() === "2,4" && dp.ids.length === 4, dp);

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) check("static/vendor/replicad/ is there", false);
  else {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const mv = (b) => B3.meshInfo(b.mesh({ tolerance: 0.003, angularTolerance: 0.03 })).volume;
    const ballJob = (r) => ({ op: "revolve", id: "r", profiles: [{ outer: [{ k: "A", a: [0, -r], m: [r, 0], b: [0, r] }, { k: "L", a: [0, r], b: [0, -r] }], holes: [] }], z: 0, axis: { o: [0, 0], d: [0, 1] }, angle: 360, mode: "new" });
    const bat = { o: [0, 0, 50], x: [1, 0, 0], n: [0, 0, 1] }, v0 = mv(O.buildWith(R, { ops: [ballJob(50)] }).body), r = 2, phi = 2 * Math.asin(0.3);
    // Pappus: the pipe's cross-section (a disc r 2 round ρ = c) turned φ round the ball's centre; the part outside / inside the ball
    const pappus = (c, outside) => { let V = 0; const n = 300, d = (2 * r) / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const rho = c - r + d * (i + 0.5), y = -r + d * (j + 0.5); if ((rho - c) ** 2 + y * y > r * r || (rho * rho + y * y > 2500) !== outside) continue; V += rho * d * d; } return V * phi; };
    const got = {};
    for (const place of ["on", "half", "groove"]) { const res = O.buildWith(R, { ops: [ballJob(50), { op: "surfsketch", id: "s", profiles: [], paths: [[[-15, 0], [15, 0]]], at: bat, how: "project", use: "path", dia: 4, place }] }); got[place] = { dv: +(mv(res.body) - v0).toFixed(2), warn: res.warnings.map((w) => w.msg), curve: res.sketches.s ? +res.sketches.s.edges.edges.reduce((a, e) => a + e.length, 0).toFixed(4) : null }; }
    const want = { on: pappus(51.6, true), half: pappus(50, true), groove: -pappus(50, false) }, ok = (k) => !got[k].warn.length && Math.abs(got[k].dv / want[k] - 1) < 0.01;
    check("a line across the ball's top laid on it: its curve the great-circle arc 50 · 2 asin(0.3) = 30.47 mm (exact)", Math.abs(got.half.curve - 50 * phi) < 1e-3, { curve: got.half.curve, want: 50 * phi });
    check("〰 a pipe ⌀ 4 half sunk = the half of a torus segment outside the ball (Pappus, within 1 %)", ok("half"), { got, want });
    check("… sitting on it (a fifth sunk) and as a groove (cut in) - within 1 %", ok("on") && ok("groove"), { got, want });
    let why = ""; try { O.surfSketch(R, O.buildWith(R, { ops: [ballJob(50)] }).body, { profiles: [], paths: [[[-15, 0], [80, 0]]], at: bat, how: "project", use: "path", dia: 4 }); } catch (e) { why = e.message; }
    check("a line running off the ball: refused in words", /hangs past the solid's edge/.test(why), why);
  }

  const SFs = read("ext/pushpulldock/ppsurf.js"), OC = read("static/body3docc.js");
  check("ppsurf: the open lines join the sketch (current -> paths, finish -> shapePaths, the lines used up); a lines-only sketch opens the chooser at 〰; Use 〰 with Diameter / Sits",
    /paths: dp\.paths, eids: dp\.ids/.test(SFs) && /shapePaths: paths/.test(SFs) && /G\(\)\.remove\(M, \{ f: gone, e: goneE \}\)/.test(SFs) && /S\(\)\.setField\("use", "path"\)/.test(SFs) && /\["path", "〰 Pipe along its lines"\]/.test(SFs) && /selIn\("Sits", "place"/.test(SFs));
  check("the engine: open lines get their own fences (curves), the pipe = sweep3Of along nodes snapped by crossing()", /openFences: fences\.slice\(nClosed\)/.test(OC) && /const dh = crossing\(R, body, q\.sp, q\.n/.test(OC) && /return sweep3Of\(R, \{ path3, stations: st, keys: B3\.sweepKeys\(st, 0\), profile: \{ outer: \[\{ k: "C", c: \[0, 0\], r \}\]/.test(OC));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
