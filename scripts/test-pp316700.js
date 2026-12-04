#!/usr/bin/env node
/* bitGen Studio 3.167.0 - ✎ EDIT A SWEEP'S 3D PATH + 👁 ISOLATE (ext/pushpulldock/pppath.js), the pure part + the wiring: a
 * point on a span, a span split at t keeping its shape (de Casteljau), a node made smooth, a profile loop in points (arcs in
 * steps), the live preview's mesh (rings joined + ends), the place on the path nearest a screen point, a world point into a
 * solid's space; ppview's V.only (isolate) / V.ghost (see-through), the section following isolate, the panel hook. */
"use strict";
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const PP = require("../ext/pushpulldock/pppath.js"), B3 = require("../static/body3d.js");
const near = (a, b, t) => Math.abs(a - b) <= (t || 1e-6), nearV = (a, b, t) => a.every((x, i) => near(x, b[i], t));

const a = { p: [0, 0, 0], o: [0, 0, 50] }, b = { p: [100, 0, 100], i: [50, 0, 100] };
check("bezAt: the span's ends at t 0 / 1, the middle of this symmetric curve at (25, 0, 75)… on the curve", nearV(PP.bezAt(a, b, 0), [0, 0, 0]) && nearV(PP.bezAt(a, b, 1), [100, 0, 100]) && nearV(PP.bezAt(a, b, 0.5), [31.25, 0, 68.75]));
const [a2, m, b2] = PP.splitSpan(a, b, 0.3);
check("splitSpan at 0.3: the new node lies on the curve (= bezAt 0.3) and the two halves trace the same curve (their 0.5 = the old 0.15 / 0.65)",
  nearV(m.p, PP.bezAt(a, b, 0.3), 1e-5) && nearV(PP.bezAt(a2, m, 0.5), PP.bezAt(a, b, 0.15), 1e-4) && nearV(PP.bezAt(m, b2, 0.5), PP.bezAt(a, b, 0.65), 1e-4), { a2, m, b2 });
const s2 = PP.splitSpan({ p: [0, 0, 0] }, { p: [10, 0, 0] }, 0.5);
check("splitSpan on a straight span: a plain node at the middle, no handles anywhere (it stays straight)", s2[1].p.join() === "5,0,0" && !s2[1].i && !s2[1].o && !s2[0].o && !s2[2].i);
const sm = PP.smoothNode([{ p: [0, 0, 0] }, { p: [10, 0, 0] }, { p: [10, 10, 0] }], 1, false);
check("smoothNode: the corner (10,0,0) gets handles in line with its neighbours' direction (1,1,0)/√2, a third of each distance", sm.i && sm.o && nearV(sub3(sm.o, sm.p).map((x) => x / Math.hypot(...sub3(sm.o, sm.p))), [Math.SQRT1_2, Math.SQRT1_2, 0], 1e-6) && near(Math.hypot(...sub3(sm.o, sm.p)), 10 / 3, 1e-5), sm);
function sub3(x, y) { return [x[0] - y[0], x[1] - y[1], x[2] - y[2]]; }
const L = PP.sampleLoop([{ k: "A", a: [5, 0], m: [0, 5], b: [-5, 0] }, { k: "A", a: [-5, 0], m: [0, -5], b: [5, 0] }], 12);
check("sampleLoop: a circle from two half arcs = 24 points, all 5 from the centre, going round counter-clockwise through (0,5)", L.length === 24 && L.every((p) => near(Math.hypot(p[0], p[1]), 5, 1e-9)) && near(L[6][1], 5, 1e-9), L.slice(0, 7));
const sq = PP.sampleLoop([[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p, i, A) => ({ k: "L", a: p, b: A[(i + 1) % 4] })));
const st = B3.sweepStations({ nodes: [{ p: [0, 0, 0] }, { p: [0, 0, 10] }] }, [1, 0, 0], {});
const mesh = PP.ringMesh(st, sq);
let vol = 0; for (let i = 0; i < mesh.length; i += 9) { const A = mesh.slice(i, i + 3), Bq = mesh.slice(i + 3, i + 6), C = mesh.slice(i + 6, i + 9); vol += (A[0] * (Bq[1] * C[2] - Bq[2] * C[1]) - A[1] * (Bq[0] * C[2] - Bq[2] * C[0]) + A[2] * (Bq[0] * C[1] - Bq[1] * C[0])) / 6; }
check("ringMesh: a 2 × 2 square along a 10 straight = 4 sides × 2 triangles + 2 ends × 4 = 16 triangles, enclosing 40 (the preview is a closed solid)", mesh.length === 16 * 9 && near(Math.abs(vol), 40, 1e-6), { tris: mesh.length / 9, vol });
const n3 = [{ p: [0, 0, 0] }, { p: [100, 0, 0] }, { p: [100, 100, 0] }];
const h = PP.nearestOnPath(n3, false, (p) => [p[0], p[1]], 100, 40);
check("nearestOnPath: a screen point beside the second span = span 1 near t 0.4, 0 away", h.span === 1 && near(h.t, 0.40625, 0.04) && h.d < 1, h);
const fr = { o: [1, 2, 3], R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], s: 0.001 };
check("toLocalW: a world point into a turned, mm-scaled solid's space", nearV(PP.toLocalW(fr, [1, 2.5, 3.25]), [500, 0, 250], 1e-6));

const VW = read("ext/pushpulldock/ppview.js"), SE = read("ext/pushpulldock/ppsection.js"), SO = read("ext/pushpulldock/ppsolid.js"), EJ = JSON.parse(read("ext/pushpulldock/ext.json")), PT = read("ext/pushpulldock/pppath.js");
check("ppview: V.only leaves out every other group's faces and lines (👁 isolate); V.ghost draws a group see-through (0.22, no depth write)",
  /const out = \(x\) => !!\(V\.only && !V\.only\.has\(x\.grp\)\);/.test(VW) && /if \(gone\(F\) \|\| out\(F\)\) return;/.test(VW) && /if \(gone\(E\) \|\| out\(E\)\) return;/.test(VW) && /opacity: b\.ghost \? 0\.22/.test(VW));
check("ppsection: an isolated solid alone is cut / measured (V.only in its model, the cache keyed by it)", /!\(V\.only && !V\.only\.has\(F\.grp\)\)/.test(SE) && /SEC\.cache\.only === ok/.test(SE));
check("ppsolid paints PPPath's buttons (✎ Path / 👁 Isolate); ext.json: pppath.js right after ppbrep.js; drags on the window's capture phase; one undo step a drag (commit via PPSolid.now)",
  /root\.PPPath\.panel\(b, so\)/.test(SO) && EJ.scripts.indexOf("pppath.js") === EJ.scripts.indexOf("ppbrep.js") + 1 && /root\.addEventListener\("pointerdown", \(ev\) => \{\n    if \(!onCanvas\(ev\) \|\| ev\.button !== 0\) return;/.test(PT) && /S\(\)\.now\(PE\.sid, \(so\) =>/.test(PT));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
