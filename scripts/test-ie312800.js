#!/usr/bin/env node
/* bitGen Studio 3.128.0: Scatter and Pattern brushes along a path (pcpathbrush.js + 🔁 Pattern's two new types in
 * pcrepeat.js) - Illustrator gap Round G item 2. Tim: "next please". */
"use strict";
const fs = require("fs"), path = require("path");
global.PCRepeat = require("../ext/imageeditdock/pcrepeat.js");
const B = require("../ext/imageeditdock/pcpathbrush.js"), R = global.PCRepeat;
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const line = (len) => [{ pts: [[0, 100], [len, 100]], closed: false }];

const r1 = B.rng(7), r2 = B.rng(7), r3 = B.rng(8), a = [r1(), r1(), r1()], b = [r2(), r2(), r2()], c = [r3(), r3(), r3()];
check("rng: the same seed = the same numbers, another seed = others, all 0..1", JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a) !== JSON.stringify(c) && a.every((x) => x >= 0 && x < 1));
const o0 = R.clean({ type: "scatter", spacing: 100, sizeLo: 100, sizeHi: 100, scatter: 0, rotRand: 0 });
const p0 = B.scatterPlaces(line(1000), o0, 50, 30);
check("scatter: 50 px copies, spacing 100 %, nothing random, along a 1000 px line - 21 copies every 50 px, on the line, not turned",
  p0.length === 21 && p0.every((p, i) => Math.abs(p.x - i * 50) < 1e-6 && Math.abs(p.y - 100) < 1e-6 && Math.abs(p.rot) < 1e-9 && p.s === 1), p0.slice(0, 3));
const o1 = R.clean({ type: "scatter", spacing: 200, sizeLo: 50, sizeHi: 150, scatter: 50, rotRand: 30, seed: 3 });
const p1 = B.scatterPlaces(line(2000), o1, 40, 40), p1b = B.scatterPlaces(line(2000), o1, 40, 40), p1c = B.scatterPlaces(line(2000), Object.assign({}, o1, { seed: 4 }), 40, 40);
check("scatter: random size 50 - 150 %, off the path up to 50 % of the (sized) height, turned up to 30° - all within those; some off the path",
  p1.every((p) => p.s >= 0.5 && p.s <= 1.5 && Math.abs(p.y - 100) <= 0.5 * 40 * p.s + 1e-6 && Math.abs(p.rot) <= 30 * Math.PI / 180 + 1e-9) && p1.some((p) => Math.abs(p.y - 100) > 2), p1.slice(0, 2));
check("scatter: the same seed strews them the same way; seed 4 another way", JSON.stringify(p1) === JSON.stringify(p1b) && JSON.stringify(p1) !== JSON.stringify(p1c));
const pv = B.scatterPlaces([{ pts: [[0, 0], [0, 500]], closed: false }], R.clean({ type: "scatter", spacing: 100, turned: true }), 50, 50);
check("scatter: ☑ turned with the path - on a line going down every copy is turned 90°", pv.length > 3 && pv.every((p) => Math.abs(p.rot - Math.PI / 2) < 1e-9));

const ob = R.clean({ type: "brush" });
const s1 = B.tileSlices(line(1000), 100, 40, ob);
const per = s1.filter((q) => q.sx === 0).length, sum = s1.reduce((t, q) => t + q.dw - 0.6, 0);
check("pattern brush: a 100 x 40 tile along 1000 px (Stretch to fit) - 10 tiles, each cut in 50 columns of ~2 px, covering the whole line, 40 high",
  per === 10 && s1.length === 500 && Math.abs(sum - 1000) < 1e-6 && Math.abs(s1[0].x - 1) < 1e-6 && s1.every((q) => q.dh === 40 && Math.abs(q.y - 100) < 1e-6), { per, n: s1.length, sum, first: s1[0] });
const s2 = B.tileSlices(line(1050), 100, 40, Object.assign({}, ob, { fit: "space" }));
check("pattern brush, Add space: 1050 px = 10 tiles at their 100 px + 5 px gaps (the first starts 2.5 px in)", s2.filter((q) => q.sx === 0).length === 10 && Math.abs(s2[0].x - (2.5 + 1)) < 1e-6, s2[0]);
const s3 = B.tileSlices(line(1000), 100, 40, Object.assign({}, ob, { scale0: 200 }));
check("pattern brush, Size 200 %: 5 tiles, 80 high", s3.filter((q) => q.sx === 0).length === 5 && s3[0].dh === 80);
const arc = [{ pts: Array.from({ length: 91 }, (_, i) => { const t = i / 90 * Math.PI / 2; return [300 * Math.cos(t), 300 * Math.sin(t)]; }), closed: false }];
const s4 = B.tileSlices(arc, 60, 20, ob);
check("pattern brush on a curve: the columns turn with it (from about 90° at the start to about 180° at the end)", Math.abs(s4[0].a - Math.PI / 2) < 0.05 && Math.abs(s4[s4.length - 1].a - Math.PI) < 0.05, [s4[0].a, s4[s4.length - 1].a]);
const two = B.tileSlices([{ pts: [[0, 0], [300, 0]] }, { pts: [[0, 50], [200, 50]] }], 100, 10, ob);
check("pattern brush: each sub-path on its own (3 tiles + 2 tiles)", two.filter((q) => q.sx === 0).length === 5);

const rp = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcrepeat.js"), "utf8"), ie = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/imageedit.js"), "utf8");
check("🔁 Pattern: the two types in its dialog (spacing / size / scatter / rotation / seed; tile from the shape or the Pattern Library, fit), live on for them; the live hook installed after PCRepeat",
  /\["scatter", "Scatter brush/.test(rp) && /\["brush", "Pattern brush/.test(rp) && /n\("paSeed", o\.seed/.test(rp) && /id="paTile"/.test(rp) && /E\.patterns\.scaled\(o\.tile, 100\)/.test(rp)
  && R.clean({ type: "brush" }).live === true && R.clean({ type: "path" }).live === false && ie.indexOf("PCRepeat.install(E)") < ie.indexOf("PCPathBrush.install(E)"));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
