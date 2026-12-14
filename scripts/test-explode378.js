#!/usr/bin/env node
/* bitGen Studio 3.378.0: ✂ EXPLODE KEEPS A FRAME'S CONTENTS AND THE GRADIENT (ext/imageeditdock/pcexplode.js absGrad, pieceFor) - Tim:
 * "when a shape is "exploded" keep whats inside it (if it is a frame for contents etc) keep the gradient and fill the same if no other
 * contents inside". A gradient laid across the shape's box gets that box's points (what each piece keeps, so the gradient carries on
 * across the pieces); already-pinned points and plain fills are left alone; a picture goes to the piece its middle is in, else the nearest;
 * the wiring (contents re-parented, frames get their own outline, normalize keeps them below their piece). The real run:
 * scripts/test-explode378-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
global.PCPath = require(path.join(IE, "pcpath.js")); global.PCBool = require(path.join(IE, "pcbool.js"));
const X = require(path.join(IE, "pcexplode.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const sq = (x0, y0, x1, y1, op) => ({ closed: true, op: op || "add", pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) });
const r = (o) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
const path0 = { subs: [sq(150, 80, 450, 320), sq(120, 180, 480, 220, "subtract")] };
const g0 = X.absGrad({ x: 120, y: 80, w: 360, h: 240, path: path0, fillGrad: { type: "linear", angle: 0, c1: "#f00", c2: "#00f" } });
check("a left -> right gradient across the shape's box (120..480): pinned at x 120 -> 480 through its middle", JSON.stringify(r(g0)) === JSON.stringify({ x0: 120, y0: 200, x1: 480, y1: 200 }), r(g0));
const g90 = X.absGrad({ x: 120, y: 80, w: 360, h: 240, path: path0, fillGrad: { angle: 90 } });
check("at 90° it runs bottom -> top over the box's height", JSON.stringify(r(g90)) === JSON.stringify({ x0: 300, y0: 320, x1: 300, y1: 80 }), r(g90));
const gNoBox = X.absGrad({ x: 0, y: 0, w: 0, h: 0, path: path0, fillGrad: { angle: 0 } });
check("no box on the shape -> the path's own box", gNoBox && Math.round(gNoBox.x0) === 120 && Math.round(gNoBox.x1) === 480, r(gNoBox));
check("points already pinned -> left alone (null)", X.absGrad({ x: 0, y: 0, w: 10, h: 10, path: path0, fillGrad: { x0: 1, y0: 2, x1: 3, y1: 4 } }) === null);
check("a plain fill (no gradient) -> null (the colour is copied as it is)", X.absGrad({ x: 0, y: 0, w: 10, h: 10, path: path0, fill: "#f00" }) === null);
const pcs = X.piecesOf(path0);
check("the cut square makes 2 pieces (top, bottom)", pcs.length === 2);
check("a picture in the top half goes to the top piece", X.pieceFor(pcs, { x: 250, y: 100, w: 60, h: 40 }) === 0);
check("…one in the bottom half to the bottom piece", X.pieceFor(pcs, { x: 250, y: 260, w: 60, h: 40 }) === 1);
check("…one whose middle is in the cut bar goes to the nearest piece", [0, 1].includes(X.pieceFor(pcs, { x: 280, y: 190, w: 40, h: 20 })));
check("…one far below everything goes to the bottom piece (nearest)", X.pieceFor(pcs, { x: 280, y: 380, w: 40, h: 10 }) === 1);
const src = fs.readFileSync(path.join(IE, "pcexplode.js"), "utf8");
check("wiring: the gradient is pinned on every piece", /if \(grad\) N\.shape\.fillGrad = Object\.assign\(\{\}, N\.shape\.fillGrad, grad\)/.test(src));
check("wiring: each piece that is a frame gets its own outline (so its contents do not 'follow' a change)", /N\.frame = Object\.assign\(\{\}, N\.frame, \{ geo: root\.PCFrames\.geoOf\(N\.shape\) \}\)/.test(src));
check("wiring: the frame's contents are re-parented to their piece, then kept right below it", /K\.parent = made\[pieceFor\(pieces, b\)\]\.id/.test(src) && /D\(\)\.normalize\(S\.layers\)/.test(src));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
