#!/usr/bin/env node
/* bitGen Studio 3.76.0: the 🧊 3D path as a PATH property (↝ On the path) - for a text and for a layer / shape / picture
 * put on a path (pcpath3d.js vtOfPath + places fracs, pcrepeat.js fracsOf + the 3D render, pconpath.js). Tim: "move 3d
 * path options to path properties (3d path will be able to take shapes,layers, images,)". */
"use strict";
const fs = require("fs"), path = require("path");
const P3 = require("../ext/imageeditdock/pcpath3d.js");
const T = require("../ext/imageeditdock/pctext.js");
const R = require("../ext/imageeditdock/pcrepeat.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 0.5 : e);

const pen = { subs: [{ closed: false, pts: [{ x: 100, y: 300, ix: 100, iy: 300, ox: 100, oy: 150 }, { x: 400, y: 100, ix: 250, iy: 100, ox: 550, oy: 100 }, { x: 700, y: 300 }] }, { closed: false, pts: [{ x: 0, y: 0 }] }] };
const vt = P3.vtOfPath(pen, { on: true, tilt: 0 });
check("vtOfPath: the first sub-path's own nodes as a word-less text - its anchors, handles relative to them (a corner = 0)", vt && vt.str === "" && vt.path.kind === "curve" && vt.path.pts.length === 3 && vt.path.bez[0].oy === -150 && vt.path.bez[1].ix === -150 && vt.path.bez[2].ix === 0 && vt.path.d3.on === true && !vt.path.closed, vt && vt.path);
check("vtOfPath: nothing to use -> null", P3.vtOfPath({ subs: [{ pts: [{ x: 1, y: 1 }] }] }) === null && P3.vtOfPath(null) === null);
check("fracsOf: 5 copies 0..100 % on an open path = 0, .25, .5, .75, 1; a closed one the whole way round = n even steps (the last not on the first)",
  R.fracsOf(R.clean({ count: 5, start: 0, end: 100 }), false).join() === "0,0.25,0.5,0.75,1" && R.fracsOf(R.clean({ count: 4, start: 0, end: 100 }), true).join() === "0,0.25,0.5,0.75" && R.fracsOf(R.clean({ count: 1, start: 30, end: 100 }), false).join() === "0.3");
check("pcrepeat clean keeps the 3D settings (a copy, not the same object)", (() => { const d = { on: true, tilt: 40 }, c = R.clean({ d3: d }); return c.d3 && c.d3.tilt === 40 && c.d3 !== d && R.clean({}).d3 === null; })());
const flat = { on: true, shape: "tilt", tilt: 0, turn: 0, lens: 0, fade: 0 };
const poly = T.polyOf(P3.vtOfPath(pen, flat));
const pl = P3.places(P3.vtOfPath(pen, flat), poly, [10, 10, 10], { fracs: [0, 0.5, 1], size: 10 });
check("places with fracs (seen flat): the copies at the path's start, middle (the arch's top) and end; k = 1 (no perspective)",
  near(pl.places[0].x, 100) && near(pl.places[0].y, 300) && near(pl.places[1].x, 400, 25) && near(pl.places[1].y, 100, 2) && near(pl.places[2].x, 700) && pl.places.every((p) => p.on && near(p.k, 1, 1e-9)), pl.places.map((p) => [p.x, p.y, p.k]));
const tilted = P3.places(P3.vtOfPath(pen, { on: true, shape: "tilt", tilt: 60, turn: 0, lens: 40, fade: 0 }), poly, [10, 10, 10], { fracs: [0, 0.5, 1], size: 10 });
check("...tilted 60° with a lens: the arch's top goes away (smaller: k < 1), the ends come nearer (k > 1) and the copies squash in height", tilted.places[1].k < 1 && tilted.places[0].k > 1 && Math.abs(tilted.places[1].y - 200) < Math.abs(pl.places[1].y - 200), tilted.places.map((p) => [Math.round(p.y), Math.round(p.k * 100) / 100]));
const deep = P3.places(P3.vtOfPath(pen, { on: true, shape: "tilt", tilt: 0, turn: 0, lens: 40, fade: 0, z: [0, 300, 0] }), poly, [10, 10, 10], { fracs: [0, 0.5, 1], size: 10 });
check("...a node brought nearer (depth 300 at the middle node): the middle copy bigger than the ends", deep.places[1].k > deep.places[0].k * 1.3, deep.places.map((p) => p.k));

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const op = read("ext/imageeditdock/pconpath.js"), p3 = read("ext/imageeditdock/pcpath3d.js"), rp = read("ext/imageeditdock/pcrepeat.js");
check("↝ On the path holds the 🧊 3D path section - for a text and for a layer on a path", (op.match(/E\.path3d\.section\(A\)/g) || []).length === 2);
check("pcpath3d puts the section on its own only for a text round a circle (no On the path there)", /A\.text\.path\.kind === "circle"\) \{ const d = section\(A\)/.test(p3));
check("a pattern's 3D: the render draws it (vtOfPath + places fracs, far first), the orbit view handles a layer (vtOf / patDraw), the Pattern dialog keeps it",
  /P3\.vtOfPath\(pathOf\(pathRef\), o\.d3\)/.test(rp) && /sort\(\(a, b\) => a\.z - b\.z\)/.test(rp) && /function vtOf\(A\)/.test(p3) && /function patDraw\(A, o2\)/.test(p3) && /d3: pat && pat\.repeat/.test(rp));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
