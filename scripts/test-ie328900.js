#!/usr/bin/env node
/* bitGen Studio 3.289.0 - 🧊 a shape drawn on a 3D layer's face = a sketch there: ⬆ raise / ⬇ sink / ⌧ cut through (pcfacesketch.js,
 * part 4b of claude/PROPOSAL-IE-3D-TRIM.md): toFace (a canvas point straight down the view onto the face's plane, the body's own space -
 * a turned body and a slanted view too: it lands back on the same canvas point), frameOn (X = the screen's right on the face),
 * mapProfiles (a 20 x 10 px rectangle at k 2 = 10 x 5 units on the face; curves stay curves, arcs go as short lines), the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
global.Body3D = require("../static/body3d.js");
const F = require("../ext/imageeditdock/pcfacesketch.js"), B = require("../ext/imageeditdock/pcbody.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= (t || 1e-6);
const W = 400, H = 300, quad = [[0, 0], [W, 0], [W, H], [0, H]];
const sc = { quad, w: W, h: H, view: { yaw: 0, pitch: 0, roll: 0 }, k: 2, anchor: [200, 150] }, it = {}, plane = { p: [0, 0, 40], n: [0, 0, 1] };
const m = F.toFace(sc, it, plane, [220, 130]);
check("toFace, the front view: canvas (220, 130) -> (10, 10, 40) on the z = 40 face (2 px a unit, y up)", m && near(m[0], 10) && near(m[1], 10) && near(m[2], 40), m);
// back onto the canvas (pcbody pointOnCanvas's sums), any view / a turned body
const onCanvas = (S, I, p) => { const w = B.itemXf(I)(p[0], p[1], p[2]), s3 = B.toScreen(S.view, w); return B.quadFwd(S.quad, S.w, S.h, [S.anchor[0] + s3[0] * S.k, S.anchor[1] - s3[1] * S.k]); };
const sc2 = Object.assign({}, sc, { view: { yaw: -35, pitch: 25, roll: 0 }, quad: [[10, 20], [410, 20], [410, 320], [10, 320]] }), it2 = { pos: [5, -3, 2], rot: [0, 30, 10], piv: [50, 30, 20], scl: 1.5 }, pl2 = { p: [100, 20, 10], n: [1, 0, 0] };
const m2 = F.toFace(sc2, it2, pl2, [250, 160]), back = m2 && onCanvas(sc2, it2, m2);
check("…an iso view, a turned / moved / scaled body, a side face (x = 100): the point is ON that plane and shows at the same canvas point", m2 && near(m2[0], 100, 1e-6) && near(back[0], 250, 1e-6) && near(back[1], 160, 1e-6), { m2, back });
check("…the plane seen edge-on = null", F.toFace(sc, it, { p: [0, 0, 0], n: [1, 0, 0] }, [220, 130]) === null);
const fr = F.frameOn(sc, it, plane, m, [220, 130]);
check("frameOn: the sketch plane at o with X = the screen's right on the face (1, 0, 0), n (0, 0, 1), Y = n x X (0, 1, 0)", near(fr.x[0], 1) && near(fr.n[2], 1) && near(fr.Y[1], 1) && fr.o[2] === 40, fr);
const box = { x: 220, y: 110, w: 20, h: 10 }, prof = [{ outer: [{ k: "L", a: [0, 0], b: [20, 0] }, { k: "L", a: [20, 0], b: [20, 10] }, { k: "B", a: [20, 10], c1: [15, 12], c2: [5, 12], b: [0, 10] }, { k: "L", a: [0, 10], b: [0, 0] }], holes: [[{ k: "C", c: [10, 5], r: 2 }]] }];
const mp = F.mapProfiles(prof, box, (pt) => F.toFace(sc, it, plane, pt), fr), o = mp[0].outer;
check("mapProfiles: 20 x 10 px at k 2 = 10 x 5 units, relative to o on the face (the box's bottom-left 5 units above o); the curve stays a curve, the round hole goes as short lines", near(o[0].a[0], 0) && near(o[0].a[1], 5) && near(o[1].b[0], 10) && near(o[1].b[1], 10) && o[2].k === "B" && near(o[2].c1[0], 7.5) && mp[0].holes[0].length >= 20 && mp[0].holes[0].every((g) => g.k === "L") && near(mp[0].area, 50 - Math.PI, 0.3), { o, area: mp[0].area });
const FS = read("ext", "imageeditdock", "pcfacesketch.js"), IE = read("ext", "imageeditdock", "imageedit.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts;
check("wiring: right-click ▸ 🧊 On the face below ▸ ⬆ / ⬇ / ⌧ (stage menu); one surfsketch step (project, boss / pocket / cut, the outline in body.snap) through E.body.redraw; the shape hidden first; installed after PCFacePush, loaded after pcfacepush.js",
  /label: "🧊 On the face below"/.test(FS) && /BD\.normFeature\(\{ type: "surfsketch"/.test(FS) && /how: "project", use, height/.test(FS) && /bb\.snap = Object\.assign\(\{\}, bb\.snap/.test(FS) && FS.indexOf("x.visible = false") < FS.indexOf("E.body.redraw(L, X2")
  && IE.indexOf("PCFaceSketch.install(E)") > IE.indexOf("PCFacePush.install(E)") && EX.indexOf("pcfacesketch.js") === EX.indexOf("pcfacepush.js") + 1);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
