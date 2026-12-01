#!/usr/bin/env node
/* bitGen Studio 3.84.0: a path shown as the text sees it (pcpath3d.js seen), its nodes edited / added and the view cube on
 * the canvas, a double-click = 🧊 Orbit - the maths and the wiring. Tim: "when a layer is added to a path even in 3d mode,
 * show the path unless it is turned off in paths layer, move the path to conform with the settings for an accurate
 * representation of the text on the path. allow user to add nodes and edit the path even in 3d mode. when a path is 3d show
 * the top right cube and double click on the path will go into orbit mode." */
"use strict";
const fs = require("fs"), path = require("path");
global.PCText = require("../ext/imageeditdock/pctext.js");
const P = require("../ext/imageeditdock/pcpath3d.js"), TX = global.PCText;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const t = { x: 100, y: 200, str: "HELLO", size: 30, path: { kind: "curve", pts: [[0, 0], [100, -60], [200, 0]], d3: {} } }, poly = TX.polyOf(t);
const flat = P.seen(t, poly);
check("seen, 3D off: the path where it is (flat) - its ends on the nodes", flat.length > 10 && Math.abs(flat[0].x - 100) < 0.01 && Math.abs(flat[0].y - 200) < 0.01 && Math.abs(flat[flat.length - 1].x - 300) < 0.5, [flat[0], flat[flat.length - 1]]);
const t3 = Object.assign({}, t, { path: Object.assign({}, t.path, { d3: { on: true, shape: "tilt", turn: 40, tilt: 50 } }) }), s3 = P.seen(t3, TX.polyOf(t3));
const span = (a) => Math.max(...a.map((q) => q.x)) - Math.min(...a.map((q) => q.x)), spanY = (a) => Math.max(...a.map((q) => q.y)) - Math.min(...a.map((q) => q.y));
check("seen, 3D on (turned 40°, tilted 50°): the path drawn foreshortened - narrower and flatter than flat", span(s3) < span(flat) * 0.95 && spanY(s3) < spanY(flat), { flat: [span(flat), spanY(flat)], s3: [span(s3), spanY(s3)] });
const hs = P.handles(t, poly);
check("handles, 3D off: the nodes where they are (no default tilt)", hs.length === 3 && hs[1].x === 200 && hs[1].y === 140, hs[1]);
const hit = P.segHit(t3, TX.polyOf(t3), s3[5].x, s3[5].y);
check("segHit uses seen: a point ON the seen path is found at distance 0", hit && hit.d < 1e-6, hit);
const rd = (f) => fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock", f), "utf8");
const p3 = rd("pcpath3d.js"), on = rd("pconpath.js"), pen = rd("pcpen.js"), tools = rd("pctools.js"), sel = rd("pcselhl.js"), hd = rd("pchandles.js");
check("the path shown for every text / layer on one (unless its 👁 is off or ☐ Hide paths), 3D drawn as seen; the Pen's flat line left out", /const shown = \(\) => S\.layers\.filter\(\(L\) => L\.visible !== false && onPath\(L\) && !pathOff\(refOfL\(L\)\)\)/.test(p3) && /E\.path3d\.conformed\(/.test(pen));
check("the Move tool: a node dragged in the plane you see (unposeOf), Alt+click = a node (insertNode), the cube's face = that pose", /const un = o\.on \? unposeOf\(o\)/.test(p3) && /TX\.insertNode\(L\.text\.path, hit\.seg, hit\.u, hit\.at\)/.test(p3) && /set\(A, "3D path: " \+ v\[1\] \+ " view"/.test(p3) && /E\.path3dPress && E\.path3dPress\(e, fx, fy, A\)/.test(on));
check("a double-click on a 3D path = 🧊 Orbit - before a text's own double-click (edit) and the picked path's node delete", /E\.path3dDbl && E\.path3dDbl\(ev, px0, py0\)/.test(tools) && /return E\.path3dDbl\(e, x, y\) \|\| \(base/.test(p3));
check("pcselhl / pchandles let a press the 3D path wants by (the cube, a node, Alt on the path)", /E\.path3dWants\(wx, wy, e\)/.test(sel) && /E\.path3dWants\(wx, wy, e\)/.test(hd));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
