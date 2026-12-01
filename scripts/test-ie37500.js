#!/usr/bin/env node
/* bitGen Studio 3.75.0: text on a path - the subtext lined up with the main text (Start / Middle / End; Absolute by a
 * slider), Angle and Twist for the text and the subtext, the original path's NODES (Bézier) and a node added on a
 * double-click (pctext.js, pcsubtext.js, pcpath3d.js, pconpath.js). Tim: "with the text on path, when subtext is assigned
 * middle, left or right alignment, the start point will be the start point of the main text and end point will be the end
 * point of the main text ..." */
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../ext/imageeditdock/pctext.js");
const SUB = require("../ext/imageeditdock/pcsubtext.js");
const P3 = require("../ext/imageeditdock/pcpath3d.js");
global.PCSubText = SUB;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 0.5 : e);

// ---- the subtext lined up with the main text (a straight path 1000 px long; no canvas: 0.55 em a letter)
const line = (extra) => Object.assign({ str: "ABCDEFGHIJ", font: "Arial", size: 20, x: 0, y: 100, align: "left", color: "#000000",
  path: { kind: "curve", pts: [[0, 0], [1000, 0]], offset: 30, flip: false, align: "baseline" } }, extra || {});
const span = (t) => T.pathPlaces(t, null).span;
const sp = span(line());
check("the main text's span: from 30 % for its width (10 × 11 px = 110 px of 1000 -> 0.30 .. 0.41)", near(sp.a, 0.30, 1e-6) && near(sp.b, 0.41, 1e-6), sp);
const firstX = (q) => { const pp = T.pathPlaces(q, null); const on = pp.places.filter((p) => p.on); return [on[0].x - on[0].w / 2, on[on.length - 1].x + on[on.length - 1].w / 2]; };
const subOf = (t) => SUB.subText(t);
const hang = (align) => line({ sub: { str: "abcd", size: 20, mode: "hang", align } });
const L0 = firstX(subOf(hang("left"))), M0 = firstX(subOf(hang("center"))), R0 = firstX(subOf(hang("right")));
check("hanging subtext, Start: begins where the main text begins (300 px)", near(L0[0], 300), L0);
check("...Middle: centred under the main text's middle (355 px)", near((M0[0] + M0[1]) / 2, 355), M0);
check("...End: ends where the main text ends (410 px)", near(R0[1], 410), R0);
const moved = firstX(subOf(Object.assign(hang("left"), { path: Object.assign({}, line().path, { offset: 60 }) })));
check("...it follows the main text: the main text moved to 60 % -> the subtext begins at 600 px", near(moved[0], 600), moved);
const centred = firstX(subOf(Object.assign(hang("left"), { align: "center" })));
check("...a main text centred at 30 %: its start is 245 px - the subtext's too", near(centred[0], 245), centred);
const fpp = T.pathPlaces(subOf(line({ sub: { str: "abcd", size: 20, mode: "flip", align: "left" } })), null).places;
const flipL = [Math.min(...fpp.map((p) => p.x - p.w / 2)), Math.max(...fpp.map((p) => p.x + p.w / 2)), fpp[0].x > fpp[3].x];
check("round the other way (reads back): Start = its own reading start at the main text's far end (410 px), running back", near(flipL[1], 410, 1) && flipL[0] > 300 && flipL[2], flipL);
const absQ = subOf(line({ sub: { str: "abcd", size: 20, mode: "hang", align: "abs", start: 80 } }));
check("Absolute: at its own Start (80 %), not tied to the main text", absQ.path.rel === null && absQ.path.offset === 80 && near(firstX(absQ)[0], 800), firstX(absQ));
const circ = { str: "ROUND THE TOP", font: "Arial", size: 20, x: 300, y: 300, align: "center", path: { kind: "circle", r: 150, start: 0 }, sub: { str: "inside", mode: "hang", align: "center", size: 16 } };
const cs = T.pathPlaces(subOf(circ), null), cm = T.pathPlaces(circ, null);
const avgY = (pp) => pp.places.reduce((s, p) => s + p.y, 0) / pp.places.length;
check("a circle: Middle puts the subtext under the main text (at the top too, on the inside) - not at the bottom", avgY(cs) < 300 && Math.abs(avgY(cs) - avgY(cm)) < 40, [avgY(cs), avgY(cm)]);

// ---- Angle and Twist
const I = [1, 0, 0, 1];
const r = (m) => m.map((v) => Math.round(v * 1000) / 1000);
check("turnLetter: Angle 90° turns the letter a quarter clockwise; 0 / 0 leaves it", JSON.stringify(r(T.turnLetter(I, 90, 0))) === JSON.stringify([0, 1, -1, 0]) && JSON.stringify(r(T.turnLetter(I, 0, 0))) === JSON.stringify(I));
check("turnLetter: Twist 60° squashes the letter across the path by cos 60° (0.5); 180° turns it over", JSON.stringify(r(T.turnLetter(I, 0, 60))) === JSON.stringify([1, 0, 0, 0.5]) && JSON.stringify(r(T.turnLetter(I, 0, 180))) === JSON.stringify([1, 0, 0, -1]));
const tw = T.pathPlaces(line({ path: Object.assign({}, line().path, { twist: 180 }) }), null).places;
check("Twist on the path: 0 at the first letter, building to 180° at the last (upside down)", near(tw[0].m[3], 1, 1e-6) && near(tw[tw.length - 1].m[3], -1, 1e-6) && Math.abs(tw[4].m[3]) < 0.5, tw.map((p) => Math.round(p.m[3] * 100) / 100));
const an = T.pathPlaces(line({ path: Object.assign({}, line().path, { angle: 30 }) }), null).places;
check("Angle on the path: every letter turned 30°", an.every((p) => near(Math.atan2(p.m[1], p.m[0]) * 180 / Math.PI, 30, 1e-6)));
const sq = subOf(line({ path: Object.assign({}, line().path, { angle: 30, twist: 90 }), sub: { str: "ab", angle: -20, twist: 0, align: "left" } }));
check("the subtext has its own Angle / Twist (not the main text's)", sq.path.angle === -20 && sq.path.twist === 0);
const s3 = T.pathPlaces(line({ path: Object.assign({}, line().path, { angle: 90, d3: { on: true, shape: "tilt", tilt: 0, turn: 0, lens: 0, fade: 0 } }) }), null);
check("...and on a 3D path: Angle 90° turns the letters a quarter there too", s3.d3 && s3.places.every((p) => near(Math.atan2(p.m[1], p.m[0]) * 180 / Math.PI, 90, 0.01)), s3.places.map((p) => Math.atan2(p.m[1], p.m[0]) * 180 / Math.PI));

// ---- the original path's nodes (Bézier) and adding one
const k = 0.5523 * 100;           // a half circle from 4 Bézier quarter arcs would need handles of k; one quarter arc here
const bz = { str: "x", size: 10, x: 0, y: 0, path: { kind: "curve", pts: [[0, 0], [100, -100], [200, 0]], bez: [{ ix: 0, iy: 0, ox: 0, oy: -k }, { ix: -k, iy: 0, ox: k, oy: 0 }, { ix: 0, iy: -k, ox: 0, oy: 0 }] } };
const poly = T.polyOf(bz);
const top = poly.reduce((a, q) => (q[1] < a[1] ? q : a), [0, 1e9]);
check("polyOf with nodes: the Bézier through 3 anchors (a half circle of radius 100: its top at (100, -100), a point at 45° on it)", near(top[1], -100, 0.5) && poly.some((q) => near(q[0], 100 - 70.71, 1.5) && near(q[1], -70.71, 1.5)), top);
check("bezSamples: each point knows its segment and where in it (0..1)", T.bezSamples([[0, 0], [10, 0]], [{}, {}], false).every((q) => q.length === 4) && T.bezSamples([[0, 0], [10, 0], [20, 0]], [{}, {}, {}], true).slice(-1)[0][2] === 3);
const before = JSON.stringify(poly.map((q) => q.map((v) => Math.round(v))));
const bz2 = JSON.parse(JSON.stringify(bz)); bz2.path.d3 = { z: [0, 40, 0] };
const ki = T.insertNode(bz2.path, 0, 0.5, null);
const after = T.polyOf(bz2);
check("insertNode: a node in the middle of segment 0 - 4 nodes, the curve's shape kept (the new node on it), its depth in between", ki === 1 && bz2.path.pts.length === 4 && bz2.path.bez.length === 4 && after.some((q) => near(q[0], bz2.path.pts[1][0], 0.6) && near(q[1], bz2.path.pts[1][1], 0.6)) && near(Math.hypot(bz2.path.pts[1][0] - 100, bz2.path.pts[1][1]), 100, 0.5) && bz2.path.d3.z.length === 4 && bz2.path.d3.z[1] === 20, { pts: bz2.path.pts, z: bz2.path.d3.z, before: before.length });
const cm2 = { str: "x", size: 10, x: 0, y: 0, path: { kind: "curve", pts: [[0, 0], [100, 50], [200, 0]] } };
T.insertNode(cm2.path, 1, 0.5, [150, 30]);
check("insertNode on a smooth line (no nodes of its own): the point put where it was clicked", cm2.path.pts.length === 4 && cm2.path.pts[2][0] === 150 && cm2.path.pts[2][1] === 30);
check("scalePath scales the handles too", (() => { const q = JSON.parse(JSON.stringify(bz)); T.scalePath(q, 2, 2); return q.path.bez[1].ox === 2 * k && q.path.pts[1][0] === 200; })());
check("zAt: the depth runs smoothly through the nodes' depths (at the nodes: their own)", P3.zAt([0, 40, 0], 1, 0, 3, false) === 40 && P3.zAt([0, 40, 0], 0, 0, 3, false) === 0 && P3.zAt([0, 40, 0], 0, 0.5, 3, false) > 15);
const dp = P3.depthPoly({ x: 0, y: 0, path: Object.assign({}, bz.path, { d3: { on: true, z: [0, 50, 0] } }) });
check("depthPoly follows the Bézier (its top at y -100) with the depth rising to 50 at the middle node", dp && near(Math.min(...dp.map((q) => q[1])), -100, 0.5) && near(Math.max(...dp.map((q) => q[2])), 50, 0.5));
const front = Object.assign({}, bz, { path: Object.assign({}, bz.path, { d3: { on: true, shape: "tilt", tilt: 0, turn: 0, lens: 0 } }) });
const hit = P3.segHit(front, T.polyOf(front), 100 - 70.71, -70.71);
check("segHit (seen from the front): a click on the curve at 45° = segment 0 near its middle, right on it", hit && hit.seg === 0 && hit.u > 0.3 && hit.u < 0.7 && hit.d < 1.5, hit);
const topView = Object.assign({}, bz, { path: Object.assign({}, bz.path, { d3: { on: true, shape: "tilt", tilt: -90, turn: 0, lens: 0, z: [0, 0, 0] } }) });
check("segHit from the Top: the path is a flat line there - a click on it is found, one off it is not close", (() => { const h = P3.segHit(topView, T.polyOf(topView), 150, 300); return h && h.seg === 1 && h.d > 50; })());

// ---- the wiring
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const op = read("ext/imageeditdock/pconpath.js"), st = read("ext/imageeditdock/pcsubtext.js"), p3 = read("ext/imageeditdock/pcpath3d.js");
check("↝ Add Text to Path keeps the path's own nodes (anchors + handles), not a resampled line", /t\.path\.bez = bez/.test(op) && /sb\.pts\.map\(\(q\) => \[q\.x, q\.y\]\)/.test(op));
check("Properties: Angle / Twist sliders for the text (On the path) and the subtext; Absolute = a Position slider", /slider\("ppOpAn"/.test(op) && /slider\("ppOpTw"/.test(op) && /slider\("ppSubAn"/.test(st) && /slider\("ppSubTw"/.test(st) && /slider\("ppSubA", "Position"/.test(st) && !/n\("ppSubA"/.test(st));
check("🧊 Orbit: a double-click on the path adds a node (insertNode)", /dblclick\(e, x, y\)/.test(p3) && /insertNode\(L\.text\.path, hit\.seg, hit\.u, hit\.at\)/.test(p3));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
