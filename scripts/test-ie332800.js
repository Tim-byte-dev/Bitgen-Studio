#!/usr/bin/env node
/* bitGen Studio 3.328.0: ✂ EXPLODE A SHAPE INTO ITS SEPARATE PIECES (ext/imageeditdock/pcexplode.js piecesOf, on pcbool's exact result) -
 * Tim: "when a shape has had boolean operations done on it add explode in the right click context menu to explode into separate shapes".
 * A square cut through by a bar = 2 pieces; a frame (a square minus a square) = 1 piece with its hole; a frame + an island inside = 2; two
 * apart squares combined = 2; a plain square = 1 (nothing to explode); the pieces in reading order; the wiring. The real run:
 * scripts/test-ie332800-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
global.PCPath = require(path.join(IE, "pcpath.js")); global.PCBool = require(path.join(IE, "pcbool.js"));
const X = require(path.join(IE, "pcexplode.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const sq = (x0, y0, x1, y1, op) => ({ closed: true, op: op || "add", pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) });
const box = (subs) => subs.map((s) => { const ys = s.pts.map((p) => p.y), xs = s.pts.map((p) => p.x); return [Math.round(Math.min(...xs)), Math.round(Math.min(...ys)), Math.round(Math.max(...xs)), Math.round(Math.max(...ys))]; });
const a = X.piecesOf({ subs: [sq(0, 0, 100, 100), sq(-10, 40, 110, 60, "subtract")] });
check("a square cut through by a bar (subtract): 2 pieces - the top half, then the bottom (reading order)", a.length === 2 && JSON.stringify(box(a[0].subs)) === "[[0,0,100,40]]" && JSON.stringify(box(a[1].subs)) === "[[0,60,100,100]]", a.map((p) => box(p.subs)));
const f = X.piecesOf({ subs: [sq(0, 0, 100, 100), sq(20, 20, 80, 80, "subtract")] });
check("a frame (a square minus a square): ONE piece - its outline and its hole", f.length === 1 && f[0].subs.length === 2, f.map((p) => box(p.subs)));
const i = X.piecesOf({ subs: [sq(0, 0, 100, 100), sq(20, 20, 80, 80, "subtract"), sq(40, 40, 60, 60, "add")] });
check("a frame + an island in its hole: 2 pieces - the frame (with its hole) and the island", i.length === 2 && i.some((p) => p.subs.length === 2) && i.some((p) => p.subs.length === 1 && JSON.stringify(box(p.subs)) === "[[40,40,60,60]]"), i.map((p) => box(p.subs)));
const t = X.piecesOf({ subs: [sq(0, 0, 30, 30), sq(50, 0, 80, 30, "add")] });
check("two squares apart, combined: 2 pieces, left first", t.length === 2 && box(t[0].subs)[0][0] === 0 && box(t[1].subs)[0][0] === 50, t.map((p) => box(p.subs)));
const u = X.piecesOf({ subs: [sq(0, 0, 60, 60), sq(30, 30, 90, 90, "add")] });
check("two overlapping squares added (a union): ONE piece - nothing to explode", u.length === 1 && u[0].subs.length === 1, u.map((p) => box(p.subs)));
check("every piece's components are plain outlines (op add) - each a shape of its own", [a, f, i, t].every((P) => P.every((p) => p.subs.every((s) => s.op === "add" && s.closed))));
const SRC = fs.readFileSync(path.join(IE, "pcexplode.js"), "utf8"), IEJ = fs.readFileSync(path.join(IE, "imageedit.js"), "utf8"), EX = JSON.parse(fs.readFileSync(path.join(IE, "ext.json"), "utf8"));
check("the page: ✂ Explode in the layer's and the canvas's right-click menus (+ Layer menu), hidden unless the shape has 2+ pieces; one undo (structOp); installed; loads after pcpano.js",
  /layerCtxItems[\s\S]*"shape\.explode"/.test(SRC) && /stageCtxItems[\s\S]*"shape\.explode"/.test(SRC) && /get: \(\) => !canExplode\(E\.layer\(\)\)/.test(SRC) && /E\.structOp\("✂ explode "/.test(SRC) &&
  /win\.PCExplode\.install\(E\)/.test(IEJ) && EX.scripts.indexOf("pcexplode.js") === EX.scripts.indexOf("pcpano.js") + 1);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
