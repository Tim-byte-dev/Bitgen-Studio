#!/usr/bin/env node
/* bitGen Studio — 3.70.0: A 3D PATH FOR TEXT (pcpath3d.js), the pure parts: clean, curve3d (a flat path / round a
 * cylinder / round a ball / a spiral; a straight path resampled so it wraps, not a chord), rotate, project, places (the
 * letters smaller further away, the back faded / hidden, standing letters on a ring read the right way at the front);
 * pctext.js using it (pathPlaces d3, the box). Tim (verbatim): "is it possible to create a 3d path?" ... "lets do next
 * first then the path" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const P = require(path.join(X, "pcpath3d.js")), T = require(path.join(X, "pctext.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);

const c0 = P.clean({});
check("clean: off, a flat path turned in space, tilted 60°, lens 35°, the back faded, Turns 0 (as many as the words need)", !c0.on && c0.shape === "tilt" && c0.tilt === 60 && c0.lens === 35 && c0.back === "fade" && c0.turns === 0 && !c0.stand, c0);
check("clean: a spiral's default tilt 15°; out-of-range values held", P.clean({ shape: "helix" }).tilt === 15 && P.clean({ wrap: 500, lens: -5, back: "x" }).wrap === 100 && P.clean({ lens: -5 }).lens === 0 && P.clean({ back: "x" }).back === "fade");
const line = [[100, 300], [500, 300]];
const flat = P.curve3d(line, { shape: "tilt" });
check("curve3d flat: the path round its middle, z 0, facing the viewer", flat.length === 2 && near(flat[0].p[0], -200) && near(flat[1].p[0], 200) && flat.every((c) => c.p[2] === 0 && c.nrm[2] === 1));
const cyl = P.curve3d(line, { shape: "cylinder", wrap: 50 });
const R = 400 / Math.PI;
check("curve3d cylinder: a straight path resampled (not a chord) - every point on the cylinder (radius = width / (wrap × 2π))", cyl.length > 100 && cyl.every((c) => near(Math.hypot(c.p[0], c.p[2]), R, 1e-6)), { n: cyl.length });
check("...half way round: the ends at the sides (z 0), the middle nearest", near(cyl[0].p[2], 0, 1e-6) && near(cyl[cyl.length - 1].p[2], 0, 1e-6) && Math.max(...cyl.map((c) => c.p[2])) > R - 1);
const sph = P.curve3d([[100, 250], [500, 250]], { shape: "sphere", wrap: 50 }, { x: 300, y: 300 });
check("curve3d sphere: every point on the ball (a line above the middle = above its equator)", sph.every((c) => near(Math.hypot(...c.p), R, 1e-6)) && sph.every((c) => c.p[1] < 0));
const hx = P.curve3d(line, { shape: "helix", radius: 100, height: 200, turns: 2 });
check("curve3d helix: round the upright axis at the radius, climbing from the bottom (y +100) to the top (y -100)", hx.every((c) => near(Math.hypot(c.p[0], c.p[2]), 100, 1e-6)) && near(hx[0].p[1], 100) && near(hx[hx.length - 1].p[1], -100));
const hxa = P.curve3d(line, { shape: "helix", radius: 100 }, null, 2 * Math.PI * 100 * 3);
const turnsA = Math.atan2(hxa[hxa.length - 1].p[0], hxa[hxa.length - 1].p[2]);
check("curve3d helix, Turns 0: as many turns as the words need (3 circumferences of words -> about 3.1 turns)", hxa.length > 280, { n: hxa.length, end: turnsA });
check("rotate: Tilt 90° takes the top away (y -> z negative), Turn 90° takes the right side away", (() => { const a = P.rotate([0, -1, 0], { tilt: 90 }), b = P.rotate([1, 0, 0], { turn: 90 }); return near(a[2], -1) && near(a[1], 0) && near(b[2], -1); })());
check("project: nearer = bigger, further = smaller, no lens = as it is", P.project([10, 0, 50], 500)[2] > 1 && P.project([10, 0, -50], 500)[2] < 1 && P.project([10, 5, 9], 0).join() === "10,5,1");

/* places: a ring tilted 70° */
const ring = []; for (let i = 0; i <= 240; i++) { const a = -Math.PI / 2 + i / 240 * 2 * Math.PI; ring.push([300 + 200 * Math.cos(a), 300 + 200 * Math.sin(a)]); }
const r1 = P.places({ path: { d3: { on: true, shape: "tilt", tilt: 70, lens: 40, fade: 50 } } }, ring, Array(60).fill(18), { offset: 0, align: "center", closed: true, size: 30 });
const front = r1.places.filter((p) => p.y > 320), back = r1.places.filter((p) => p.y < 280), sc = (p) => Math.hypot(p.m[0], p.m[1]);
check("places on a tilted ring: squashed into an ellipse (its height much less than its width)", (Math.max(...r1.places.map((p) => p.y)) - Math.min(...r1.places.map((p) => p.y))) < 0.6 * (Math.max(...r1.places.map((p) => p.x)) - Math.min(...r1.places.map((p) => p.x))));
check("...the near side's letters bigger than the far side's (perspective), the far side faded", Math.max(...front.map(sc)) > 1.15 * Math.max(...back.map(sc)) && Math.min(...front.map((p) => p.alpha)) > Math.max(...back.map((p) => p.alpha)));
const r2 = P.places({ path: { d3: { on: true, shape: "tilt", tilt: 75, stand: true, back: "hide" } } }, ring, Array(60).fill(18), { offset: 0, align: "center", closed: true, size: 30 });
const fr2 = r2.places.filter((p) => p.y > 340), bk2 = r2.places.filter((p) => p.y < 290);
check("Letters stand up: the front reads left to right (facing you), the back hidden", fr2.length > 3 && fr2.every((p) => p.facing && p.m[0] > 0 && p.on) && bk2.every((p) => !p.facing && !p.on), { front: fr2.length, back: bk2.length });
const cy3 = P.places({ path: { d3: { on: true, shape: "cylinder", wrap: 60, tilt: 0, back: "hide", fade: 0, lens: 0 } } }, line, Array(20).fill(25), { offset: 0, align: "left", closed: false, size: 30 });
check("on a cylinder (no lens): the middle letters full width, the ones round the side squeezed; the back hidden", Math.max(...cy3.places.filter((p) => p.on).map(sc)) > 0.99 && Math.min(...cy3.places.filter((p) => p.on).map(sc)) < 0.6 && cy3.places.some((p) => !p.on));

/* pctext.js with it */
const t = { str: "ROUND AND ROUND", font: "x", x: 300, y: 300, size: 30, color: "#000", path: { kind: "circle", r: 200, start: 0, side: "top", d3: { on: true, shape: "tilt", tilt: 70 } } };
const pp = T.pathPlaces(t), pp0 = T.pathPlaces(Object.assign({}, t, { path: Object.assign({}, t.path, { d3: { on: false } }) }));
check("pctext pathPlaces: a 3D path's places (d3), off = as before", pp.d3 === true && !pp0.d3 && pp.places.length === pp0.places.length);
const b3 = T.box(t), b2 = T.box(Object.assign({}, t, { path: Object.assign({}, t.path, { d3: null }) }));
check("pctext box: the tilted ring's box is flatter than the flat one's", b3.h < b2.h * 0.75, { b3, b2 });
/* 3.71.0: a point's depth */
const pts = [[0, 0], [100, -50], [200, 0], [300, 40]], c2 = T.catmull(pts, 16), c3 = P.catmull3(pts, 16);
check("catmull3: with no depths the same curve as pctext's catmull (z 0)", c2.length === c3.length && c2.every((q, i) => near(q[0], c3[i][0]) && near(q[1], c3[i][1]) && c3[i][2] === 0));
const td = { str: "NEAR AND FAR", font: "x", x: 100, y: 300, size: 30, align: "left", path: { kind: "curve", pts: [[0, 0], [200, 0], [400, 0]], offset: 0, d3: { on: true, shape: "tilt", tilt: 0, lens: 40, fade: 0, z: [0, 0, 300] } } };
const dp = P.depthPoly(td);
check("depthPoly: the curve with its points' depths (0 at the start, 300 at the end); none without depths", dp && dp[0][2] === 0 && dp[dp.length - 1][2] === 300 && P.depthPoly(Object.assign({}, td, { path: Object.assign({}, td.path, { d3: { on: true } }) })) === null);
const hd = P.handles(td, T.polyOf(td));
check("handles: one per point; the deep one seen further out (perspective), the others where they are", hd.length === 3 && near(hd[0].x, 100, 1e-6) && hd[2].x > 520 && hd[2].z === 300, hd);
const tw = Object.assign({}, td, { str: "W".repeat(40) }), pl = T.pathPlaces(tw).places.filter((q) => q.on), scl = (q) => Math.hypot(q.m[2], q.m[3]);   // the letter's height (its width foreshortens where the path turns towards you)
check("pathPlaces with a depth: the letters near the deep end bigger", scl(pl[pl.length - 1]) > scl(pl[0]) * 1.1, [scl(pl[0]), scl(pl[pl.length - 1])]);
check("clean keeps the depths (numbers, held in range)", JSON.stringify(P.clean({ z: [1, "2", 1e9] }).z) === JSON.stringify([1, 2, 20000]));
const tx = read("ext/imageeditdock/pctext.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")), ie = read("ext/imageeditdock/imageedit.js");
check("pctext drawPath: the far letters first, each with its fade", /pp\.d3 \? pp\.places\.slice\(\)\.sort\(\(u, v\) => u\.z - v\.z\)/.test(tx) && /g\.globalAlpha \*= p\.alpha/.test(tx));
check("ext.json: pcpath3d.js after pcrotobj.js; imageedit.js installs it; Properties ▸ 🧊 3D path", ext.scripts.indexOf("pcpath3d.js") === ext.scripts.indexOf("pcrotobj.js") + 1 && /win\.PCPath3D\.install\(E\)/.test(ie) && /<b>🧊 3D path<\/b>/.test(read("ext/imageeditdock/pcpath3d.js")));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
