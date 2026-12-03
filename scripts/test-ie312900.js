#!/usr/bin/env node
/* bitGen Studio 3.129.0: a vector shape through 3D (pcbodyshape.js) - Illustrator gap Round H.
 * Tim: "please go round h, we have all the drawing tools, extrude and revolve , fillet and chamfer would be great . with a
 * uv unwrapper/creator" + "don't put it in the cad solid tab, just make it part of image-editor on a 3d layer with
 * transparent background, layers can go under to be background". */
"use strict";
const fs = require("fs"), path = require("path");
global.PCPath = require("../ext/imageeditdock/pcpath.js");
const P = global.PCPath, BS = require("../ext/imageeditdock/pcbodyshape.js"), B3 = require("../static/body3d.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const rect = (x, y, w, h) => P.fromShape({ kind: "rect", x, y, w, h }).subs[0];
const circ = (cx, cy, r) => P.fromShape({ kind: "ellipse", x: cx - r, y: cy - r, w: 2 * r, h: 2 * r }).subs[0];

const ring = { subs: [rect(100, 50, 200, 100), circ(200, 100, 30)] }, box = P.bbox(ring);
const pr = BS.pathProfiles(ring, box);
check("a rectangle with a round hole: ONE profile with one hole, its area ~ 200 x 100 - π 30²", pr.length === 1 && pr[0].holes.length === 1 && Math.abs(pr[0].area - (20000 - Math.PI * 900)) < 60, pr.map((p) => [p.holes.length, p.area]));
const o = pr[0].outer;
check("the outline in model space: the box's bottom-left = (0, 0), Y up (the top edge at y 100); straight sides as L, the hole's curve as B (3.150.0: a circle - one exact C)",
  o.every((g) => g.k === "L") && o.some((g) => g.a[0] === 0 && g.a[1] === 0) && o.some((g) => g.a[1] === 100) && (pr[0].holes[0].every((g) => g.k === "B") && pr[0].holes[0].length === 4 || (pr[0].holes[0].length === 1 && pr[0].holes[0][0].k === "C" && pr[0].holes[0][0].r === 30)), { o, h: pr[0].holes[0][0] });
const island = { subs: [rect(0, 0, 300, 300), rect(50, 50, 200, 200), rect(100, 100, 100, 100)] };
const pi = BS.pathProfiles(island, P.bbox(island));
check("a square in a hole in a square: two profiles (the frame with its hole, the island on its own)", pi.length === 2 && pi.filter((p) => p.holes.length === 1).length === 1 && pi.some((p) => p.holes.length === 0 && Math.abs(p.area - 10000) < 1), pi.map((p) => [p.holes.length, p.area]));
const two = { subs: [rect(0, 0, 50, 50), rect(100, 0, 50, 50)] };
check("two shapes side by side: two profiles", BS.pathProfiles(two, P.bbox(two)).length === 2);
const open = { subs: [{ closed: false, op: "add", pts: [P.anchor(0, 0), P.anchor(100, 0)] }] };
check("an open line has no inside: no profile", BS.pathProfiles(open, { x: 0, y: 0, w: 100, h: 1 }).length === 0);
const ax = BS.axesOf({ x: 10, y: 20, w: 40, h: 100 });
check("revolve axes: the box's left edge (0,0)↑, right (40,0)↑, bottom (0,0)→, top (0,100)→", JSON.stringify(ax.left) === '{"o":[0,0],"d":[0,1]}' && ax.right.o[0] === 40 && JSON.stringify(ax.bottom.d) === "[1,0]" && ax.top.o[1] === 100);

// body3d.plan with a shape stand-in: the profiles and the axis come from it
const half = { subs: [rect(100, 100, 40, 100)] }, hb = P.bbox(half), sk = { from: "shape", shapeProfiles: BS.pathProfiles(half, hb), shapeAxes: BS.axesOf(hb) };
const body = B3.newBody(); body.features.push(B3.normFeature({ type: "revolve", sketch: 7, fromShape: true, axis: "left", angle: "360" }), B3.normFeature({ type: "fillet", radius: "3" }));
const pl = B3.plan(body, (id) => (id === 7 ? sk : null), null);
check("body3d.plan: a revolve of a shape - its profile, round its LEFT edge, all the way; the fillet after it", pl.errors.length === 0 && pl.job.ops.length === 2 && pl.job.ops[0].op === "revolve"
  && JSON.stringify(pl.job.ops[0].axis) === '{"o":[0,0],"d":[0,1]}' && pl.job.ops[0].angle === 360 && pl.job.ops[0].profiles[0].outer.length === 4 && pl.job.ops[1].op === "fillet", pl);
const b2 = B3.newBody(); b2.features.push(B3.normFeature({ type: "extrude", sketch: 7, fromShape: true, dist: "d * 2", dir: "sym" })); b2.params.push({ name: "d", expr: "15" });
const p2 = B3.plan(b2, () => sk, null);
check("an extrude of a shape uses the body's parameters (d * 2 = 30, symmetric)", p2.errors.length === 0 && p2.job.ops[0].dist === 30 && p2.job.ops[0].dir === "sym", p2.errors);

const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcbodyshape.js"), "utf8"), pb = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcbody.js"), "utf8"), ie = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/imageedit.js"), "utf8");
check("editor: Layer ▸ 🧊 Extrude Shape… / 🧊 Revolve Shape… (+ the layer's right-click); pcbody takes a shape as the sketch, rebuilds when it changes, edits its feature here, and keeps the CAD bar OUT of it; installed after PCBody",
  /"solid\.shapeextrude", "🧊 Extrude Shape…"/.test(src) && /"solid\.shaperevolve", "🧊 Revolve Shape…"/.test(src) && /layerCtxItems/.test(src) && /E\.bodyShape\.sketchOf\(L\)/.test(pb) && /s\.shapeProfiles \? \[s\.shapeProfiles, s\.shapeAxes/.test(pb)
  && /f\.fromShape && E\.bodyShape\) return E\.bodyShape\.dialog/.test(pb) && /const sh = L && \(isScene\(L\) \|\| \(L\.smart\.body\.features \|\| \[\]\)\.some\(\(f\) => f\.fromShape\)\)/.test(pb) && ie.indexOf("PCBody.install(E)") < ie.indexOf("PCBodyShape.install(E)"));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
