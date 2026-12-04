#!/usr/bin/env node
/* bitGen Studio 3.166.0 - THE SWEEP CORE (static/body3d.js + body3docc.js; the Sketcher's ➰ Sweep): a 3D path as Bézier nodes,
 * straight corners rounded by a radius, rotation-minimising frames, the stations along the path (twist / end size), the key
 * stations the profile is added at; OpenCascade's pipe shell builds them EXACTLY (volumes: an L path with a rounded corner =
 * area × length; a ring; twist keeps the volume; the end at 50 % = the integral of the shrinking area); a path that leaves its
 * plane; the Sketcher's sweepFrom (3D, no plane needed) and its session (twist / end % / round corners) wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
(async () => {
  /* the pure part */
  const L = [{ p: [0, 0, 0] }, { p: [0, 0, 100] }, { p: [100, 0, 100] }];
  const RC = B3.roundCorners(L, 30, false);
  check("roundCorners: the L's corner (0,0,100) → two nodes 30 mm back along each span ((0,0,70) with a handle out, (30,0,100) with one in); the ends kept; r 0 = as it was",
    RC.length === 4 && RC[1].p.join() === "0,0,70" && RC[1].o && RC[2].p.join() === "30,0,100" && RC[2].i && RC[0].p.join() === "0,0,0" && RC[3].p.join() === "100,0,100" && B3.roundCorners(L, 0, false).length === 3, RC);
  const ST = B3.sweepStations({ nodes: RC }, [1, 0, 0], {});
  check("sweepStations: along the rounded L - starts at the origin facing up (n 0,0,1, x 1,0,0), ends at (100,0,100) facing +X with x carried round to (0,0,-1) (no flip); t 0 … 1",
    ST[0].o.join() === "0,0,0" && ST[0].n.join() === "0,0,1" && ST[0].x.join() === "1,0,0" && ST[ST.length - 1].o.join() === "100,0,100" && near(ST[ST.length - 1].n[0], 1, 1e-6) && near(ST[ST.length - 1].x[2], -1, 1e-6) && ST[ST.length - 1].t === 1, ST.map((s) => s.o));
  const T2 = B3.sweepStations({ nodes: RC }, [1, 0, 0], { twist: 180, sx: 0.5, sy: 0.5 });
  check("twist 180° / end 50 %: the last station turned π and half the size, the middle in between; sweepKeys = start, every quarter turn, end (3 keys at least)",
    near(T2[T2.length - 1].a, Math.PI, 1e-9) && T2[T2.length - 1].s.join() === "0.5,0.5" && B3.sweepKeys(T2, 180).length >= 3 && B3.sweepKeys(ST, 0).join() === "0," + (ST.length - 1), B3.sweepKeys(T2, 180));
  const F = B3.rmf([{ p: [0, 0, 0], d: [0, 0, 1] }, { p: [0, 0, 10], d: [0, 0, 1] }, { p: [0, 0, 20], d: [0, 0, 1] }], [0, 1, 0]);
  check("rmf: a straight path keeps its X (0,1,0) all the way", F.every((x) => x.join() === "0,1,0"), F);
  const PSG = B3.placeSegs([{ k: "L", a: [1, 0], b: [0, 2] }], 2, 3, Math.PI / 2);
  check("placeSegs: (1,0) scaled 2 × 3 and turned 90° = (0,2); (0,2) = (−6,0)", PSG[0].a.map((v) => +v.toFixed(9)).join() === "0,2" && PSG[0].b.map((v) => +v.toFixed(9)).join() === "-6,0", PSG);

  /* the plan */
  const sq = (w) => [[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]].map((a, i, A) => ({ k: "L", a, b: A[(i + 1) % 4] }));
  const circ = (r) => [{ k: "A", a: [r, 0], m: [0, r], b: [-r, 0] }, { k: "A", a: [-r, 0], m: [0, -r], b: [r, 0] }];
  const plan = (outer, feat, nodes, holes) => {
    const sk = { p: { shapeProfiles: [{ outer, holes: holes || [] }] }, q: { shapePath3: { nodes: nodes || L }, px: [1, 0, 0] } };
    return B3.plan({ features: [Object.assign({ id: "s", type: "sweep", sketch: "p", path: "q", mode: "new" }, feat)] }, (id) => sk[id]);
  };
  const P1 = plan(sq(20), { round: "30" });
  check("plan: a sweep whose path is 3D = op sweep3 with the rounded path (4 nodes), the stations and the keys; the feature keeps twist / scaleX / scaleY / round (normFeature: 0 / 100 / 100 / 0 when missing)",
    !P1.errors.length && P1.job.ops[0].op === "sweep3" && P1.job.ops[0].path3.nodes.length === 4 && P1.job.ops[0].keys.length === 2 && B3.normFeature({ type: "sweep" }).twist === "0" && B3.normFeature({ type: "sweep" }).scaleX === "100" && B3.normFeature({ type: "sweep" }).round === "0", P1.errors);
  check("plan: an end of 0 % is refused in words", /end's size must be more than 0/.test((plan(sq(20), { scaleX: "0" }).errors[0] || {}).msg || ""));

  /* OpenCascade (Node) */
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }
  if (R) {
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const vol = (pl) => { const r = O.buildWith(R, pl.job); return { v: r.body ? R.measureVolume(r.body) : null, w: r.warnings }; };
    const len = 70 + Math.PI / 2 * 30 + 70;
    const a = vol(P1), b = vol(plan(circ(8), { round: "30" })), c = vol(plan(sq(20), { round: "30", twist: "90" })), d = vol(plan(sq(20), { round: "30", scaleX: "50", scaleY: "50" }));
    const ring = vol(plan(circ(8), { round: "30" }, L, [circ(5)]));
    check("OpenCascade: a 20 mm square along the L (corner r 30) = 400 × its length (" + (400 * len).toFixed(0) + " mm³) - exact", a.v && near(a.v, 400 * len, 400 * len * 1e-4) && !a.w.length, a);
    check("… a ⌀ 16 circle = π·64 × the length; a ring (⌀ 16 / ⌀ 10) = π·39 × the length (the hole swept and cut)", near(b.v, Math.PI * 64 * len, Math.PI * 64 * len * 1e-4) && near(ring.v, Math.PI * 39 * len, Math.PI * 39 * len * 1e-3), { b, ring });
    check("… twisted 90° = the same volume; the end at 50 % = 400 × length × (1 − ½ + ¼⁄3) (the area shrinking evenly)", near(c.v, 400 * len, 400 * len * 1e-4) && near(d.v, 400 * len * (1 - 0.5 + 0.25 / 3), 400 * len * 1e-3), { c, d });
    const H = [{ p: [0, 0, 0] }, { p: [0, 0, 100] }, { p: [100, 0, 100] }, { p: [100, 100, 200] }];
    const e = vol(plan(sq(20), { round: "30" }, H));
    check("a path that LEAVES its plane (up, across, then up and sideways) builds - a solid of about 400 × its length", e.v > 400 * 300 && e.v < 400 * 400 && !e.w.length, e);
  }

  /* the Sketcher */
  const G = require(path.join(ROOT, "ext", "pushpulldock", "ppgeo.js")), PS = require(path.join(ROOT, "ext", "pushpulldock", "ppsolid.js"));
  const W = G.newModel(), prof = G.addFace(W, [[-0.05, -0.05, 0], [0.05, -0.05, 0], [0.05, 0.05, 0], [-0.05, 0.05, 0]]);
  G.addEdge(W, [0, 0, 0], [0, 0, 0.5]); G.addEdge(W, [0, 0, 0.5], [0.5, 0, 0.5]); G.addEdge(W, [0.5, 0, 0.5], [0.5, 0.5, 1]);
  const r = PS.sweepFrom(W, [prof.id], W.e.map((E) => E.id), null);
  check("Sketcher sweepFrom: a path that leaves every plane is taken (before: 'the path must lie in one plane') - 4 nodes from the profile's centre, corners 75 mm (auto: 1.5 × the half width, rounded up to 5 mm)",
    !r.why && r.path3 && r.path3.nodes.length === 4 && Math.hypot(...r.path3.nodes[0].p) < 1e-6 && near(Math.hypot(...r.path3.nodes[3].p), Math.hypot(500, 500, 1000), 1e-3) && r.round === 75, r.why || r.path3);
  const SO = fs.readFileSync(path.join(ROOT, "ext", "pushpulldock", "ppsolid.js"), "utf8");
  check("ppsolid: the sweep's session carries twist / scaleX / scaleY / round (KEYS, the feature), its fields (Twist °, End width / height %, Round corners), the path kept as shapePath3 + px",
    /"twist", "scaleX", "scaleY", "round"(?:, "c", "keep")?\]/.test(SO) && /row\("Twist \(°\)", n0/.test(SO) && /pc\("End width %", "scaleX"/.test(SO) && /row\("Round corners", rr/.test(SO) && /\[kp\]: \{ shapePath3: r\.path3, px: r\.px \}/.test(SO));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
