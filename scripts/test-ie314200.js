#!/usr/bin/env node
/* bitGen Studio 3.142.0 - the image editor's 3D bar (pcbodyshape.js): a FILLET / CHAMFER size handle on the canvas, the
 * OTHER arrow of a "Two sides" extrude, a HOVER highlight for Pick Face / Edge / Vertex. The pure part (where a handle
 * can sit, on a hand-built mesh) + pins; the real run (OpenCascade in the page) is scripts/test-ie314200-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const PS = require("../ext/imageeditdock/pcbodyshape.js");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };

/** a prism: a convex profile in the XZ plane (x, z) pushed along Y from 0 to dy - a mesh like OpenCascade's (vertices / triangles) */
function prism(prof, dy) {
  const V = [], T = [], n = prof.length;
  for (const y of [0, dy]) for (const [x, z] of prof) V.push(x, y, z);
  for (let i = 1; i + 1 < n; i++) { T.push(0, i, i + 1); T.push(n, n + i + 1, n + i); }            // the two end caps (fans)
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push(i, j, n + j, i, n + j, n + i); }      // the sides
  return { vertices: Float32Array.from(V), triangles: Uint32Array.from(T) };
}
const box = prism([[0, 0], [100, 0], [100, 40], [0, 40]], 60);
const cham = prism([[0, 0], [100, 0], [100, 30], [90, 40], [10, 40], [0, 30]], 60);        // the top edges along Y bevelled by 10
const arc = (cx, cz, r, a0, a1, k) => Array.from({ length: k + 1 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / k; return [cx + r * Math.cos(t), cz + r * Math.sin(t)]; });
const fil = prism([[0, 0], [100, 0]].concat(arc(90, 30, 10, 0, Math.PI / 2, 16), arc(10, 30, 10, Math.PI / 2, Math.PI, 16)), 60);   // rounded by 10

check("triDist: a point over a triangle's inside = its height; past a corner = the distance to that corner",
  Math.abs(PS.triDist([1, 1, 5], [0, 0, 0], [10, 0, 0], [0, 10, 0]) - 5) < 1e-9 && Math.abs(PS.triDist([-3, -4, 0], [0, 0, 0], [10, 0, 0], [0, 10, 0]) - 5) < 1e-9);
check("the handle's place: a fillet r passes C - r (1 - 1/√2) (s + t), a chamfer d through C - d/2 (s + t)", Math.abs(PS.KF.fillet - (1 - Math.SQRT1_2)) < 1e-12 && PS.KF.chamfer === 0.5);
const rb = PS.sizeRefs(box, "fillet", "all", 10);
check("a sharp box offers no handle (the point a round would pass lies inside the body)", rb.length === 0, rb);
const rc = PS.sizeRefs(cham, "chamfer", "top", 10);
check("a box bevelled 10 along its top X sides: two handles, at x 100 and x 0 (the middle of each bevel, y 30)",
  rc.length === 2 && rc.some((r) => r.C[0] === 100 && r.s[0] === 1 && r.C[2] === 40 && Math.abs(r.C[1] - 30) < 1e-6) && rc.some((r) => r.C[0] === 0 && r.s[0] === -1), rc);
check("…the wrong size (4, not 10) finds none: the handle follows the body's true bevel", PS.sizeRefs(cham, "chamfer", "top", 4).length === 0);
check("…bottom edges asked: none (they are sharp)", PS.sizeRefs(cham, "chamfer", "bottom", 10).length === 0);
const rf = PS.sizeRefs(fil, "fillet", "top", 10);
check("a box rounded 10 along its top X sides (16 pieces a quarter): both found as fillets", rf.length === 2, rf);
check("…as a chamfer of 10 they are not (the bevel's middle is off the round)", PS.sizeRefs(fil, "chamfer", "top", 10).length === 0);

check("the handle: the Fillet / Chamfer picked in the 3D bar, the Move tool, not suppressed; the front-most edge found; seen end-on it hides",
  /function sizeOf\(\)/.test(BS) && /!KF\[fn\.f\.type\]/.test(BS) && /k = f\.type === "fillet" \? "radius" : "dist"/.test(BS) && /sort\(\(a, b\) => dz\(b\) - dz\(a\)\)\[0\]/.test(BS) && /sizeCache\.get\(m\)/.test(BS));
check("the drag: away from the edge = bigger (0.5 steps, Shift 0.1, never 0); let go = setVal(radius / dist) once",
  /const Z = sizeOf\(\); if \(Z && nearSize\(Z, p, z\)\) return grab\(\{ Z, p0: p, cur: null \}\)/.test(BS) && /niceR\(M\.v \+ along \/ M\.per, e\.shiftKey\)/.test(BS)
  && /const st = fine \? 0\.1 : 0\.5; return Math\.max\(st,/.test(BS) && /if \(m\.Z\) \{ if \(m\.cur != null && m\.cur !== m\.Z\.v\) setVal\(m\.Z\.L, m\.Z\.fid, m\.Z\.k, String\(m\.cur\)\)/.test(BS));
check("drawn: a dashed line from the sharp edge, a short arrow, a round (fillet) / diamond (chamfer) handle; 'Radius n' / 'Size n' while dragging",
  /word: f\.type === "fillet" \? "Radius" : "Size"/.test(BS) && /if \(Z\.kind === "chamfer"\)/.test(BS) && /Z\.word \+ " " \+ man\.cur/.test(BS));
check("a Two sides extrude: a second arrow on the other end (down the extrude) drags 'Other side' (dist2)",
  /if \(two && !\(one\.type === "extrude" && one\.dir === "two"\)\) return null;/.test(BS) && /two \? z - d :/.test(BS) && /dirL = \[0, 0, two \? -1 : 1\]/.test(BS)
  && /k: two \? "dist2" : (ofs \? "depth" : )?(dim \? "value" : )?"dist"/.test(BS) && /const arrows = \(\) => \[arrowOf\(\), arrowOf\(2\)\]\.filter\(Boolean\)/.test(BS) && /setVal\(m\.A\.L, m\.A\.fid, m\.A\.k \|\| "dist"/.test(BS));
check("hover: Pick Face / Edge / Vertex lights up what a click would pick (once a frame, no button held, not the picked one), cleared on leave / press",
  /function hoverNow\(\)/.test(BS) && /requestAnimationFrame/.test(BS) && /if \(man \|\| e\.buttons \|\| !E\.pos\) return;/.test(BS) && /hovSig\(h\) === hovSig\(U3\.pick\)|allPicks\(\)\.some\(\(k\) => hovSig\(k\) === hovSig\(h\)\)/.test(BS)
  && /addEventListener\("pointerleave"/.test(BS) && /rgba\(38,128,235,\.16\)/.test(BS));
check("E.bar3d offers size / arrows / hover", /size: sizeOf, hover: \(\) => U3\.hover/.test(BS) && /arrow: arrowOf, arrows,/.test(BS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
