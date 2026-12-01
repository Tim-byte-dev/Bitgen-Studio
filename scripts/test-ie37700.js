#!/usr/bin/env node
/* bitGen Studio 3.77.0: Vanishing Point round corners and curves (pcvanish.js sharedEdge, foldT, tearQuad, curveStrips,
 * planeOf with a size of its own) + right-click a layer ▸ Filters ▸ Vanishing Point… (that layer is the one it works on).
 * Tim: "when user clicks selects a layer and right clicks, add filters->vanishing point to the context menu, that will be
 * the layer the vanishing point applies to. multiple vanishing points can be added. how do i take the vanishing point
 * around corners or curves." */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../ext/imageeditdock/pcvanish.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 0.5 : e);
const A = { q: [[0, 0], [100, 0], [100, 100], [0, 100]] }, B = { q: [[100, 0], [200, 10], [200, 90], [100, 100]] };
const e = V.sharedEdge(A, B);
check("sharedEdge: A's right edge = B's left edge (A's corners 1, 2 are B's 0, 3)", e && e.a.join() === "1,2" && e.b.join() === "0,3", e);
check("sharedEdge: planes that only touch at a corner share no edge", V.sharedEdge(A, { q: [[100, 100], [200, 100], [200, 200], [100, 200]] }) === null);
const plA = V.planeOf(A.q), plB = V.planeOf(B.q), f = V.foldT(plA, plB, e);
check("foldT: the shared edge matches (A's (100, 50) = B's left edge, at the same share of its height)", near(f([100, 50])[0], 0, 1e-6) && near(f([100, 50])[1] / plB.H, 0.5, 1e-6), f([100, 50]));
check("foldT: beyond A's edge = INSIDE B (unfolded flat, not folded back), scaled to B's size there", f([150, 50])[0] > 0 && near(f([150, 50])[0], 50 * plB.H / 100, 1e-6), f([150, 50]));
check("foldT: A's own inside lands outside B (behind the fold)", f([50, 50])[0] < 0);
const f2 = V.foldT(plB, plA, V.sharedEdge(B, A));
check("foldT both ways: B -> A undoes A -> B", near(f2(f([150, 30]))[0], 150, 1e-6) && near(f2(f([150, 30]))[1], 30, 1e-6));
const t = V.tearQuad(A.q, 1, [80, 5]);
check("tearQuad: a plane on the far side of the edge, sharing it, wound the same way", t && V.quadOk(t) && V.sharedEdge(A, { q: t }) && t.every((p) => p[0] >= 100 - 1e-9), t);
check("tearQuad: pulled back over the plane itself -> null", V.tearQuad(A.q, 1, [-0.0001, 0]) === null || V.quadOk(V.tearQuad(A.q, 1, [-0.0001, 0])) === false);
const cs = V.curveStrips([[0, 0], [200, 0], [200, 100], [0, 100]], 8, 20, true);
check("curveStrips: 8 joined strips (each shares an edge with the next), every one a plane", cs && cs.length === 8 && cs.every((x) => V.quadOk(x.q)) && cs.slice(1).every((x, i) => V.sharedEdge({ q: cs[i].q }, x)), cs && cs.length);
check("...Round: narrower towards the sides in the picture, each as wide as the surface (π/2 × 200 / 8 ≈ 39.3)", cs[0].q[1][0] - cs[0].q[0][0] < cs[4].q[1][0] - cs[4].q[0][0] && near(cs[0].W, Math.PI / 2 * 200 / 8, 1e-6) && cs[0].H === 100);
check("...Bend 20 %: the top edge bows towards the bottom in the middle (20 px at the centre)", near(cs[4].q[0][1], 20, 0.01) && near(cs[0].q[0][1], 0, 1e-9));
check("curveStrips: strips too thin to be planes (48 round strips of a low plane) -> null", V.curveStrips([[0, 0], [200, 0], [200, 30], [0, 30]], 48, 0, true) === null);
const own = V.planeOf(cs[0].q, cs[0].W, cs[0].H);
check("planeOf with a size of its own: W / H as given, the corners still map to the picture", near(own.W, cs[0].W, 1e-9) && near(V.toPic(own, own.W, 0)[0], cs[0].q[1][0], 1e-6));
const read = (fn) => fs.readFileSync(path.join(__dirname, "..", fn), "utf8");
const src = read("ext/imageeditdock/pcvanish.js"), ui = read("ext/imageeditdock/pcui.js");
check("right-click a layer (and the canvas) ▸ Filters ▸ Vanishing Point… - the layer menu takes submenus now", /label: "Filters", items: \["flt\.vanishlayer"\]/.test(src) && /layerCtxItems = \(E\.ui\.layerCtxItems \|\| \[\]\)\.concat\(\[sub\]\)/.test(src) && /stageCtxItems = \(E\.ui\.stageCtxItems \|\| \[\]\)\.concat\(\[sub\]\)/.test(src) && /Array\.isArray\(x\.items\)/.test(ui));
check("✔ Apply onto that layer (one pixel undo step) when it can be painted; the stamp copies from it", /E\.pxOp\("Vanishing Point"/.test(src) && /targetL\(\) \|\| E\.layer\(\)/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
