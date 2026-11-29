#!/usr/bin/env node
/* bitGen Studio — 3.19.0: Type on a Path ▸ Effect (ext/imageeditdock/pctext.js) - Illustrator's Type on a Path Options:
 * Rainbow (as before), Skew (the wavy-ribbon look), 3D Ribbon, Stair Step, Gravity; and Align to path. The pure part.
 * Tim: "can we add a text to follow a path like this?" (Illustrator's 3D skewed text: Type on a Path Options ▸ Effect: Skew) */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const T = require(path.join(ROOT, "ext/imageeditdock/pctext.js"));
const M = T.effectMatrix, r = (a) => a.map((v) => Math.round(v * 1000) / 1000 + 0);
const eq = (a, b) => JSON.stringify(r(a)) === JSON.stringify(r(b).map((v) => (Object.is(v, -0) ? 0 : v))) || r(a).every((v, i) => Math.abs(v - b[i]) < 1e-6);
const A = Math.PI / 6;
check("the five effects (Illustrator's names) and four alignments", T.PATH_EFFECTS.map((e) => e[1]).join() === "Rainbow,Skew,3D Ribbon,Stair Step,Gravity" && T.PATH_ALIGNS.map((e) => e[0]).join() === "baseline,ascender,descender,center");
check("Rainbow (the default, as before): the letter turned with the path", eq(M("rainbow", A), [Math.cos(A), Math.sin(A), -Math.sin(A), Math.cos(A)]) && T.effectOf({}) === "rainbow" && T.effectOf({ effect: "nope" }) === "rainbow");
check("Skew: its bottom edge along the path, its sides kept upright (straight up and down)", eq(M("skew", A), [Math.cos(A), Math.sin(A), 0, 1]));
check("…where the path runs straight up the letter is a thin sliver; where it runs back the letter is mirrored (the ribbon's back) - the picture's look",
  Math.abs(M("skew", Math.PI / 2)[0]) < 1e-9 && M("skew", Math.PI / 2)[3] === 1 && eq(M("skew", Math.PI), [-1, 0, 0, 1]));
check("3D Ribbon: tops and bottoms level, the sides square to the path", eq(M("ribbon", A), [Math.cos(A), 0, -Math.sin(A), Math.cos(A)]));
check("Stair Step: upright, not turned, wherever it is on the path", eq(M("stair", 1.2), [1, 0, 0, 1]));
check("Gravity: leaning out from the path's middle (above the middle = upright, right of it = turned a quarter)", eq(M("gravity", 0.3, 0, -10, 0, 0), [1, 0, 0, 1]) && eq(M("gravity", 0.3, 10, 0, 0, 0), [0, 1, -1, 0]));
check("Align to path: baseline 0, ascender = the letters hang under the path, descender = their tails on it, centre between", T.alignShift("baseline", 100) === 0 && T.alignShift("ascender", 100) > 60 && T.alignShift("descender", 100) < 0 && T.alignShift("center", 100) > 0 && T.alignShift("center", 100) < T.alignShift("ascender", 100));
const src = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pctext.js"), "utf8");
check("the letters are drawn through the effect's transform (box, hit and the drawing alike)", /g\.transform\(M\[0\], M\[1\], M\[2\], M\[3\], 0, 0\); g\.fillText\(pp\.chars\[p\.i\], 0, pp\.dy \|\| 0\)/.test(src) && /const M = p\.m \|\| \[/.test(src) && /const M = p\.m, ly = /.test(src));
check("Type on a Path's options bar: Effect + Align; the ⌒ Shape / 3D dialog too (a drawn path and a circle)", /id="ptpEff"/.test(src) && /id="ptpAl"/.test(src) && /id="tsPE"/.test(src) && /id="tsPA"/.test(src) && /kind: "circle", r, start: .*effect: q\("tsPE"\)\.value/.test(src));
console.log("\n" + pass + " passed, " + fail + " failed");
console.log("RESULT: " + fail + " failed");
process.exit(fail ? 1 : 0);
