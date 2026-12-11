#!/usr/bin/env node
/* bitGen Studio 3.320.0: 📐 SECTION A-A WITH WHAT IS BEYOND THE CUT (ext/pushpulldock/ppdrawing.js) - FUSION-GAP 9's last part: the mesh clipped
 * to the kept side (clipMesh), seen along the plane's normal, its sharp edges and outlines drawn where seen - hidden by the kept part
 * (rays) or by the cut face (inLoops); no hidden lines in a section. Built on the vendored OpenCascade: a 100 × 60 × 20 plate with a
 * raised step at its back (20 more, y 10 - 30) and a ⌀ 12 hole through the step; and the 3.313.0 plate with a ⌀ 20 hole cut through it.
 * The real run: scripts/test-pp332000-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), D = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const pts = (B) => [].concat(...B.vis);
(async () => {
  check("inLoops: inside a ring yes, inside its hole no (evenodd), outside no", (() => { const L = [[[0, 0], [10, 0], [10, 10], [0, 10]], [[4, 4], [6, 4], [6, 6], [4, 6]]]; return D.inLoops([2, 2], L) && !D.inLoops([5, 5], L) && !D.inLoops([12, 5], L); })());
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  const meshOf = (so) => { const m = so.mesh({ tolerance: 0.02, angularTolerance: 0.05 }); return { vertices: Array.from(m.vertices), triangles: Array.from(m.triangles) }; };
  const step = meshOf(R.makeBox([-50, -30, 0], [50, 30, 20]).fuse(R.makeBox([-50, 10, 20], [50, 30, 40])).cut(R.makeCylinder(6, 40, [0, 40, 30], [0, -1, 0])));
  const C = D.clipMesh(step, { n: [0, 1, 0], k: 0 }), ys = []; for (let i = 1; i < C.vertices.length; i += 3) ys.push(C.vertices[i]);
  check("clipMesh: the kept side only (y 0 - 30), the crossed triangles cut at the plane", C.triangles.length > 0 && Math.min(...ys) > -1e-6 && Math.abs(Math.min(...ys)) < 1e-6 && Math.abs(Math.max(...ys) - 30) < 1e-6, { min: Math.min(...ys), max: Math.max(...ys) });
  const pl = { n: [0, 1, 0], k: 0 }, S = D.sectionOf(step, pl), B = D.beyondOf(step, pl, S), P = pts(B);
  const has = (f) => P.some(f), near = (a, b) => Math.abs(a - b) < 0.05;
  check("beyondOf (the step, cut at y 0, seen from the front): the step's top edge (z 40) across the whole width and its sides (x ±50, z 20 - 40)",
    [[-50, 40], [50, 40], [-50, 20], [50, 20]].every(([x, z]) => has((q) => near(q[0], x) && near(q[1], z))) && B.vis.some((l) => l.some((q, i) => i && near(q[0], 50) && near(l[i - 1][0], 50) && Math.abs(q[1] - l[i - 1][1]) > 15)), B.vis.map((l) => l.length));
  check("…the ⌀ 12 hole through the step: a circle round (0, 30)", P.filter((q) => Math.abs(Math.hypot(q[0], q[1] - 30) - 6) < 0.1).length >= 12);
  check("…nothing drawn behind the cut face (the plate's far edges, z 0 - 20, hidden by the cut)", !has((q) => Math.abs(q[0]) < 49 && q[1] > 0.5 && q[1] < 19.5), P.filter((q) => Math.abs(q[0]) < 49 && q[1] > 0.5 && q[1] < 19.5).slice(0, 5));
  const r = D.sheet(step, { name: "Step", section: pl }), r0 = D.sheet(step, { name: "Step", section: pl, beyond: false }), sec = r.svg.slice(r.svg.indexOf('<g id="v-section">'));
  check("the sheet: SECTION A-A draws them (polyline vis bey) under the hatched cut, the view fitted to both (box z 0 - 40); beyond: false = the cut alone",
    /<g id="v-section"><polyline class="vis bey"/.test(r.svg) && sec.indexOf('class="vis bey"') < sec.indexOf('class="cut"') && r.section.beyond && near(r.section.beyond.box.y1, 40) && !/vis bey/.test(r0.svg) && /SECTION A-A/.test(r0.svg));
  // the 3.313.0 plate (100 × 60 × 40, a ⌀ 20 hole), cut through the hole: through the gap the hole's far half - its rims at z 0 and 40
  const plate = meshOf(R.makeBox([-50, -30, 0], [50, 30, 40]).cut(R.makeCylinder(10, 100, [0, 0, -30])));
  const S2 = D.sectionOf(plate, pl), B2 = D.beyondOf(plate, pl, S2), P2 = B2 ? pts(B2) : [];
  check("the plate cut through its hole: in the gap, the far half's rims (z 0 and z 40, |x| < 10); the plate's own far edges hidden by the cut",
    P2.some((q) => Math.abs(q[0]) < 8 && near(q[1], 40)) && P2.some((q) => Math.abs(q[0]) < 8 && near(q[1], 0)) && !P2.some((q) => Math.abs(q[0]) > 11 && Math.abs(q[0]) < 49 && q[1] > 0.5 && q[1] < 39.5), B2 && B2.box);
  const DR = fs.readFileSync(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js"), "utf8");
  check("the page's 📐 Drawing (out) unchanged - sheet(m, {name, section}) draws the beyond by itself", /sheet\(m, (Object\.assign\()?\{ name: nm, section: sec \}/.test(DR) && /const BEY = opt\.beyond === false \? null : beyondOf\(mesh, opt\.section, SEC\)/.test(DR));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
