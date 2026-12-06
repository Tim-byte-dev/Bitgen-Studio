#!/usr/bin/env node
/* bitGen Studio 3.203.0 - 🖨 PRINT CHECKS in 🔍 Inspect (claude/PROPOSAL-FORMA-IDEAS.md 4; forma's idea only). ppinspect.js pure:
 * overhang (faces pointing down more than 45° from up, the ones on the bed left out) and bestDown (of the six sides: the least
 * overhang, then the biggest footprint) on a box (nothing to support, -Z best) and a mushroom - a 20 × 20 × 40 stem with a
 * 100 × 100 × 10 cap on top: standing it has the cap's 10000 mm² underside to support; best = cap down (+Z: 400 mm² - only the
 * stem's top). The box in the page: scripts/test-pp320300-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const IN = require(path.join(ROOT, "ext/pushpulldock/ppinspect.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
function box(x0, y0, z0, x1, y1, z1) { const C = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], V = [].concat(...C), T = []; [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach(([a, b, c, d]) => T.push(a, b, c, a, c, d)); return { V, T }; }
const join = (...ms) => { const V = [], T = []; ms.forEach((m) => { const o = V.length / 3; V.push(...m.V); T.push(...m.T.map((i) => i + o)); }); return { V, T }; };
const B = box(0, 0, 0, 100, 60, 20), ob = IN.overhang(B), bb = IN.bestDown(B);
check("a box standing: no overhang (its underside is on the bed); best side down -Z (as it stands - the biggest footprint)", ob.area === 0 && bb.side === "-Z" && bb.area === 0, { ob, bb: { side: bb.side, area: bb.area } });
const Mu = join(box(40, 40, 0, 60, 60, 40), box(0, 0, 40, 100, 100, 50)), om = IN.overhang(Mu), bm = IN.bestDown(Mu);
check("a mushroom standing: the cap's underside (10000 mm²) needs supports", Math.abs(om.area - 10000) < 1e-6, om);
check("…best side down = +Z (the cap on the bed): only the stem's top end, 400 mm², is left", bm.side === "+Z" && Math.abs(bm.area - 400) < 1e-6, { side: bm.side, area: bm.area, all: bm.all.map((x) => x.side + ":" + x.area) });
const tilted = IN.overhang(box(0, 0, 0, 10, 10, 10), [0, 0, -1], 45);
check("a face exactly facing sideways is fine (90° from up is not 'down more than 45°')", tilted.area === 0);
const SRC = read("ext/pushpulldock/ppinspect.js");
check("the Inspect box: 🖨 Print line (min wall select 0.4 / 0.8 / 1.2 / 2 mm, remembered), overhang line, best side down", /pl\.dataset\.print = "1"/.test(SRC) && /ms\.dataset\.minWall = "1"/.test(SRC) && /\[0\.4, 0\.8, 1\.2, 2\]/.test(SRC) && /ol\.dataset\.overhang/.test(SRC) && /bl\.dataset\.bestDown = bd\.side/.test(SRC) && /h3\.ppinspect\.minwall/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
