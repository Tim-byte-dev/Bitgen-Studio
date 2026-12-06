#!/usr/bin/env node
/* bitGen Studio 3.202.0 - 🔍 INSPECT a solid (claude/PROPOSAL-FORMA-IDEAS.md 3 / FUSION-GAP 5; forma's idea only - GPL-3.0, none
 * of its code). ppinspect.js pure, against shapes with known answers: a 100 × 60 × 20 mm box (volume, area, centre, size, the
 * thinnest wall = 20 mm); a 2 mm-walled open box (walls 2 mm); two boxes apart (gap), side by side (touch), crossing (overlap),
 * one inside the other (overlap); MATS densities. The wiring by source. (The page: scripts/test-pp320200-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const IN = require(path.join(ROOT, "ext/pushpulldock/ppinspect.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
/** a closed box mesh (outward triangles), mm */
function box(x0, y0, z0, x1, y1, z1, inward) {
  const C = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], V = [].concat(...C), T = [];
  [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach(([a, b, c, d]) => { if (inward) T.push(a, c, b, a, d, c); else T.push(a, b, c, a, c, d); });
  return { V, T };
}
const join = (...ms) => { const V = [], T = []; ms.forEach((m) => { const o = V.length / 3; V.push(...m.V); T.push(...m.T.map((i) => i + o)); }); return { V, T }; };
const close = (a, b, e) => Math.abs(a - b) <= e;
const B = box(0, 0, 0, 100, 60, 20), s = IN.stats(B);
check("stats: a 100×60×20 box = 120000 mm³, area 2·(6000 + 2000 + 1200) = 18400 mm², centre (50, 30, 10), size 100×60×20", close(s.volume, 120000, 1e-6) && close(s.area, 18400, 1e-6) && s.centre.map((x) => +x.toFixed(6)).join() === "50,30,10" && s.size.join() === "100,60,20", s);
const w = IN.wall(B);
check("wall: the box's thinnest way through = 20 mm (its height); typical ≤ 60", w && close(w.min, 20, 1e-6) && w.typical <= 60 + 1e-6, w);
const shell = join(box(0, 0, 0, 100, 60, 20), box(2, 2, 2, 98, 58, 18, true));
const ws = IN.wall(shell), ss = IN.stats(shell);
check("a hollow box with 2 mm walls: volume 120000 − 96·56·16, the thinnest wall 2 mm", close(ss.volume, 120000 - 96 * 56 * 16, 1e-6) && ws && close(ws.min, 2, 1e-6), { ss, ws });
const A = box(0, 0, 0, 10, 10, 10);
const g = IN.relation(A, box(15, 0, 0, 25, 10, 10)), t = IN.relation(A, box(10, 0, 0, 20, 10, 10)), o = IN.relation(A, box(5, 2, 2, 15, 8, 8)), i = IN.relation(A, box(3, 3, 3, 6, 6, 6));
const bar = IN.relation(A, box(-5, 4, 4, 15, 6, 6));
check("relation: 5 mm apart = gap 5; side by side = touch; crossing = overlap; inside = overlap; a bar right through = overlap", g.kind === "gap" && close(g.gap, 5, 1e-9) && t.kind === "touch" && o.kind === "overlap" && i.kind === "overlap" && bar.kind === "overlap", { g, t, o, i, bar });
const diag = IN.relation(A, box(13, 14, 0, 20, 20, 10));
check("nearest: corner to corner (3, 4, 0 apart) = 5 mm", diag.kind === "gap" && close(diag.gap, 5, 1e-9), diag);
check("MATS: PLA 1.24, steel 7.85, aluminium 2.70 g/cm³", IN.MATS.find((m) => m[0] === "pla")[2] === 1.24 && IN.MATS.find((m) => m[0] === "steel")[2] === 7.85 && IN.MATS.find((m) => m[0] === "alu")[2] === 2.7);
const EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts, SO = read("ext/pushpulldock/ppsolid.js");
check("ppinspect.js right after ppaibuild.js; the solid panel asks PPInspect.panel", EJ.indexOf("ppinspect.js") === EJ.indexOf("ppaibuild.js") + 1 && /root\.PPInspect\.panel\(b, so\)/.test(SO));
check("nothing in misc/server.js", !/PPInspect|ppinspect/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
