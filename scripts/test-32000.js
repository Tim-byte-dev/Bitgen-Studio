#!/usr/bin/env node
/* bitGen Studio — 3.20.0: 🔁 Pattern (Repeat the Shape) (ext/imageeditdock/pcrepeat.js) - the pure part: the four types
 * (Path, To path, Rectangular, Circular), Number, start / end along the path, a closed path's even steps, the size first ->
 * last; and the wiring (the menus, the Paths panel's right-click, the Pattern Library left alone).
 * Tim: "is it possible to add a pattern to path, the user clicks a shape then a path, right click add pattern to path, create
 * a pattern along the path, in pattern properties, we have path, rectangular, circular or to path, number" */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const R = require(path.join(ROOT, "ext/imageeditdock/pcrepeat.js"));
check("the types: Path, To path, Rectangular, Circular (+ 3.128.0: Scatter brush, Pattern brush)", R.TYPES.map((t) => t[0]).join() === "path,topath,rect,circle,scatter,brush");
const c = R.clean({ type: "x", count: 0, cols: 999, start: -5, end: 500, scale0: 0 });
check("clean: a known type, 1+ copies, at most 200 columns, start / end 0 - 100 %, size >= 1 %", c.type === "path" && c.count === 1 && c.cols === 200 && c.start === 0 && c.end === 100 && c.scale0 === 1, c);
const line = [{ pts: [[0, 0], [100, 0], [100, 100]], closed: false }];   // 200 px: right then down
const a5 = R.along(line, R.clean({ type: "path", count: 5 }));
check("Path, Number 5 on an open path: the first at its start, the last at its end, evenly between (every 50 px)", a5.length === 5 && near(a5[0].x, 0) && near(a5[1].x, 50) && near(a5[2].x, 100) && near(a5[2].y, 0) && near(a5[3].y, 50) && near(a5[4].y, 100), a5);
check("…Path keeps every copy upright; To path turns each with the path (0 going right, 90° going down)", a5.every((p) => p.rot === 0) && (() => { const t = R.along(line, R.clean({ type: "topath", count: 5 })); return near(t[0].rot, 0) && near(t[4].rot, Math.PI / 2); })());
const sq = [{ pts: [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]], closed: true }];
const q4 = R.along(sq, R.clean({ count: 4 }));
check("a closed path all the way round: Number 4 = one at each corner (the last does not land on the first)", q4.length === 4 && JSON.stringify(q4.map((p) => [Math.round(p.x), Math.round(p.y)])) === "[[0,0],[100,0],[100,100],[0,100]]", q4);
const half = R.along(line, R.clean({ count: 3, start: 50, end: 100 }));
check("From 50 % to 100 %: the copies only on that part of the path", near(half[0].x, 100) && near(half[0].y, 0) && near(half[2].y, 100), half);
check("two paths: the copies run on from the first into the second", (() => { const t = R.along([{ pts: [[0, 0], [100, 0]] }, { pts: [[0, 50], [100, 50]] }], R.clean({ count: 3 })); return near(t[1].x, 100) && near(t[1].y, 0) || (near(t[1].y, 50) && near(t[1].x, 0)); })());
const g = R.gridPlaces(R.clean({ type: "rect", cols: 3, rows: 2, gapX: 10, gapY: 5 }), 50, 40, 20, 30);
check("Rectangular 3 x 2: from the shape's place, a step of its width + the gap across and its height + the gap down", g.length === 6 && near(g[1].x, 80) && near(g[2].x, 110) && near(g[3].y, 75) && near(g[3].x, 50), g);
const ci = R.circlePlaces(R.clean({ type: "circle", count: 4, radius: 100 }), 0, 0);
check("Circular 4: the first at the top, then clockwise a quarter at a time; each turned with the circle", near(ci[0].x, 0) && near(ci[0].y, -100) && near(ci[1].x, 100) && near(ci[1].y, 0, 1e-9) && near(ci[2].y, 100) && near(ci[1].rot, Math.PI / 2), ci);
check("…half way round (Round 180°): Number 3 = the top, the right, the bottom (both ends included)", (() => { const h = R.circlePlaces(R.clean({ count: 3, radius: 100, spread: 180 }), 0, 0); return near(h[2].y, 100) && near(h[1].x, 100); })());
check("Size 50 % -> 150 %: the first copy half size, the last one and a half, evenly between", (() => { const s = R.along(line, R.clean({ count: 3, scale0: 50, scale1: 150 })); return near(s[0].s, 0.5) && near(s[1].s, 1) && near(s[2].s, 1.5); })());
const SRC = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcrepeat.js"), "utf8"), PEN = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcpen.js"), "utf8");
const EJ = JSON.parse(fs.readFileSync(path.join(ROOT, "ext/imageeditdock/ext.json"), "utf8")).scripts.join(), IE = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/imageedit.js"), "utf8");
check("right-click: the layer, the picture and the Paths panel's path (its own right-click menu now); Layer ▸ too",
  /layerCtxItems = \(E\.ui\.layerCtxItems \|\| \[\]\)\.concat\(\["layer\.repeatpat"\]\)/.test(SRC) && /stageCtxItems/.test(SRC) && /pathCtxItems/.test(SRC) && /row\.oncontextmenu = \(e\) => \{ e\.preventDefault\(\); e\.stopPropagation\(\); setTarget\(r\.t\)/.test(PEN) && /E\.ui\.pathCtxItems/.test(PEN));
check("loaded and installed (pcrepeat.js); the Pattern LIBRARY (pcpattern.js, window.PCPattern) untouched", EJ.indexOf("pcrepeat.js") > -1 && EJ.indexOf("pcrepeat.js") < EJ.indexOf("imageedit.js") && /win\.PCRepeat\.install\(E\)/.test(IE) && /THE PATTERN LIBRARY/.test(fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcpattern.js"), "utf8")) && !/PCPattern/.test(SRC));
check("the pattern layer keeps its properties (L.repeat) - 🔁 again changes it", /L\.repeat = \{ src: src\.id/.test(SRC) && /if \(A && A\.repeat\) return \{ pat: A/.test(SRC));
console.log("\n" + pass + " passed, " + fail + " failed");
console.log("RESULT: " + fail + " failed");
process.exit(fail ? 1 : 0);
