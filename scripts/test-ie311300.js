#!/usr/bin/env node
/* bitGen Studio 3.113.0: Shape Builder (pcshapebuild.js) - the regions overlapping shapes make, merged by a drag or deleted
 * by an Alt-drag. Tim: "yes please" (docs/ILLUSTRATOR-GAP.md Round E item 1). */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcshapebuild.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
/* two overlapping squares on a 30 x 20 grid: A = x 2..15, B = x 10..25 (y 5..14) */
const W = 30, H = 20, sq = (x0, x1) => { const m = new Uint8Array(W * H); for (let y = 5; y < 15; y++) for (let x = x0; x < x1; x++) m[y * W + x] = 255; return m; };
const a = sq(2, 16), b = sq(10, 26), K = B.keysOf([a, b], W * H);
check("keysOf: a pixel's key = which shapes cover it (1 = A, 2 = B, 3 = both, 0 = none)", K[7 * W + 4] === 1 && K[7 * W + 20] === 2 && K[7 * W + 12] === 3 && K[0] === 0);
const R = B.regionsOf(K, W, H, 1), keys = R.list.map((r) => r.key).sort();
check("regionsOf: three regions - A only, both, B only - with their areas (80, 60, 100)", R.list.length === 3 && keys.join() === "1,2,3" && R.list.find((r) => r.key === 1).area === 80 && R.list.find((r) => r.key === 3).area === 60 && R.list.find((r) => r.key === 2).area === 100, R.list);
const c3 = sq(2, 6), d3 = sq(20, 24), K2 = B.keysOf([Uint8Array.from(c3.map((v, i) => v || d3[i]))], W * H), R2 = B.regionsOf(K2, W, H, 1);
check("regionsOf: the same key in two places = two regions (connected only)", R2.list.length === 2 && R2.list.every((r) => r.key === 1));
const sp = B.regionsOf(B.keysOf([(() => { const m = sq(2, 16); m[0] = 255; return m; })()], W * H), W, H, 6);
check("regionsOf: a speck smaller than the minimum is marked (not a region anyone means)", sp.list.some((r) => r.speck && r.area === 1) && sp.list.some((r) => !r.speck));
const idA = R.list.find((r) => r.key === 1).id, idAB = R.list.find((r) => r.key === 3).id, mm = B.regionMask(R.lab, [idA, idAB]);
check("regionMask: the pixels of the picked regions (A only + both = A's square)", B.area(mm) === 140 && mm[7 * W + 4] === 255 && mm[7 * W + 12] === 255 && mm[7 * W + 20] === 0);
check("maskAndNot / maskOr: B minus the merged part = B only (100); A or B = 240", B.area(B.maskAndNot(b, mm)) === 100 && B.area(B.maskOr(a, b)) === 240);
check("topOf: the top shape of a key (the highest bit)", B.topOf(1) === 0 && B.topOf(3) === 1 && B.topOf(4) === 2 && B.topOf(6) === 2);
const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcshapebuild.js"), "utf8");
check("editor: Layer ▸ ⬢ Shape Builder (Shift+M); merge / Alt-delete in one undo step each; outlines from PCPath.fromMask", /"layer\.shapebuilder", "⬢ Shape Builder", "Shift\+M"/.test(src) && /E\.structOp\(del \? "shape builder: delete" : "shape builder: merge"/.test(src) && /Q\.fromMask\(m, A\.W, A\.H/.test(src) && /del: !!\(e && e\.altKey\)/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
