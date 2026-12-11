#!/usr/bin/env node
/* bitGen Studio 3.313.0: 📐 SECTION A-A on the drawing (ext/pushpulldock/ppdrawing.js) - FUSION-GAP 9: the ✂ section slider's plane cuts the
 * solid's mesh (sectionOf - pieces of the crossed triangles chained into outlines, seen along the plane's normal); the sheet draws it
 * hatched in the iso view's place, titled SECTION A-A, and the cutting-plane line A-A on the flat view that sees the plane edge-on.
 * Built on the vendored OpenCascade (a 100 × 60 × 40 plate with a ⌀ 20 hole). The real run: scripts/test-pp331300-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), D = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const area = (l) => { let a = 0; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  const solid = R.makeBox([-50, -30, 0], [50, 30, 40]).cut(R.makeCylinder(10, 100, [0, 0, -30])), m0 = solid.mesh({ tolerance: 0.02, angularTolerance: 0.05 });
  const mesh = { vertices: Array.from(m0.vertices), triangles: Array.from(m0.triangles) };
  let S = D.sectionOf(mesh, { n: [0, 0, 1], k: 20 });
  const as = S ? S.loops.map(area).sort((a, b) => b - a) : [];
  check("cut level at z 20: two outlines - the plate's 100 × 60 and the ⌀ 20 hole (6000 - 100π mm² between them)", S && S.loops.length === 2 && Math.abs(as[0] - 6000) < 1 && Math.abs((as[0] - as[1]) - (6000 - Math.PI * 100)) < 3, { n: S && S.loops.length, as });
  S = D.sectionOf(mesh, { n: [0, 1, 0], k: 0 });
  const bs = S ? S.loops.map(area) : [];
  check("cut through the hole's middle (y 0): two 40 × 40 pieces either side of it", S && S.loops.length === 2 && bs.every((a) => Math.abs(a - 1600) < 2), bs);
  check("a plane that misses the solid = nothing", D.sectionOf(mesh, { n: [0, 0, 1], k: 80 }) === null);
  const r1 = D.sheet(mesh, { name: "Plate", section: { n: [0, 1, 0], k: 0 } }), r0 = D.sheet(mesh, { name: "Plate" });
  check("the sheet with a section: SECTION A-A hatched (the hatch pattern, the cut path) in the iso view's place", /SECTION A-A/.test(r1.svg) && /<pattern id="hatch"/.test(r1.svg) && /<path class="cut" d="M/.test(r1.svg) && !/id="v-iso"/.test(r1.svg) && r1.section.loops.length === 2);
  check("…and the cutting-plane line A-A on the view that sees the plane edge-on (the top view for a plane facing green)", /<g class="cutline"><line class="cpc"[^>]+\/>[\s\S]*?<text[^>]*>A<\/text>[\s\S]*?<text[^>]*>A<\/text><\/g>/.test(r1.svg));
  check("without a section: the iso view as before, no hatch", /id="v-iso"/.test(r0.svg) && !/<pattern id="hatch"/.test(r0.svg) && !/class="cut"/.test(r0.svg) && !/SECTION/.test(r0.svg));
  const DR = fs.readFileSync(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js"), "utf8");
  check("the page: the ✂ slider's first plane (kept side n · q + c ≥ 0, metres) = the section (n · q = −1000 c, mm)", /const SP = root\.PPSection && root\.PPSection\.planes \? root\.PPSection\.planes\(\) : \[\], sec = SP\.length \? \{ n: SP\[0\]\.n\.slice\(\), k: -SP\[0\]\.c \* 1000 \} : null;/.test(DR) && /sheet\(m, (Object\.assign\()?\{ name: nm, section: sec \}/.test(DR));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
