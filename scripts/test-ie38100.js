#!/usr/bin/env node
/* bitGen Studio 3.81.0: Vanishing Point - ⤓ Extract Contents (pcvanish.js unfoldBox, extractPlanes), a placed picture follows
 * its layer (a text / shape edited while VP is open), Enter applies wherever the focus is, the grid's right-click menu.
 * Tim: "allow me to still edit the text/shapes while in vanishing point grid, including rotation, preset, color,size, font
 * etc.. ... when in a vp grid and user presses enter , apply the vp. and hide the grid, right click on a vp grid will have
 * option to extract contents from vp." */
"use strict";
const fs = require("fs"), path = require("path");
global.PCMesh = require("../ext/imageeditdock/pcmesh.js");
const V = require("../ext/imageeditdock/pcvanish.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 0.5 : e);
const W = 240, H = 160, src = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) src.set(x < 120 ? [255, 0, 0, 255] : [0, 0, 255, 255], (y * W + x) * 4);
const one = (pl) => V.piecesOf([{ pl, f: (x) => x }]);
const flat = V.planeOf([[0, 0], [100, 0], [100, 50], [0, 50]]);
const b0 = V.unfoldBox(one(flat));
check("unfoldBox: one plane straight on = its own rectangle", near(b0.u0, 0, 1e-9) && near(b0.v0, 0, 1e-9) && near(b0.u1, 100, 1e-9) && near(b0.v1, 50, 1e-9), b0);
// a wall in perspective across the red | blue line at x = 120 (the far side, right, shorter)
const per = V.planeOf([[20, 20], [220, 50], [220, 110], [20, 140]]), ex = V.extractPlanes(src, W, H, one(per), 1, 4096);
const at = (d, w, x, y) => Array.from(d.slice((y * w + x) * 4, (y * w + x) * 4 + 4));
const uLine = V.toPlane(per, 120, 80)[0];
check("extractPlanes: the plane's size (W × H plane px), the perspective taken out", ex.W === Math.round(per.W) && ex.H === Math.round(per.H), { W: ex.W, H: ex.H, pw: per.W, ph: per.H });
check("...the left of the wall red, the right blue; the red | blue line straight down (no longer slanted by perspective)", at(ex.data, ex.W, 3, 3)[0] === 255 && at(ex.data, ex.W, ex.W - 3, ex.H - 3)[2] === 255
  && at(ex.data, ex.W, Math.floor(uLine) - 2, 2)[0] === 255 && at(ex.data, ex.W, Math.floor(uLine) - 2, ex.H - 3)[0] === 255 && at(ex.data, ex.W, Math.ceil(uLine) + 2, 2)[2] === 255, uLine);
const ex2 = V.extractPlanes(src, W, H, one(per), 1, 50);
check("...over maxSide: made smaller, the shape kept", Math.max(ex2.W, ex2.H) <= 50 && near(ex2.W / ex2.H, ex.W / ex.H, 0.08), { W: ex2.W, H: ex2.H });
const A = { q: [[0, 0], [100, 0], [100, 100], [0, 100]] }, B = { q: [[100, 0], [190, 15], [190, 85], [100, 100]] };
const plA = V.planeOf(A.q), plB = V.planeOf(B.q), PF = V.piecesOf([{ pl: plA, f: (x) => x }, { pl: plB, f: V.foldT(plA, plB, V.sharedEdge(A, B)) }]);
const bf = V.unfoldBox(PF), exf = V.extractPlanes(src, W, H, PF, 1, 4096);
check("joined planes are unfolded flat: wider than either, A's height", bf.u1 - bf.u0 > 150 && near(bf.v1 - bf.v0, 100, 1) && exf.W > 150, { bf, W: exf.W });
check("...the corner's far side (B) is read from B (blue past x = 120 in the picture)", at(exf.data, exf.W, exf.W - 4, Math.floor(exf.H / 2))[2] === 255);
const s = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcvanish.js"), "utf8"), fr = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcframes.js"), "utf8");
check("a placed picture follows its layer (signature of ver / canvas / text / shape - re-taken in the overlay)", /function sigOf\(L\)/.test(s) && /syncItems\(\);\n      g\.drawImage\((V\.items\.length \? render\(\) : V\.stamp|render\(\)), 0, 0\)/.test(s) && /src: L\.id, sig: sigOf\(L\), cv: L\.canvas/.test(s));
check("the bar's ✎ row: font, size, colour, rotate, the words (a text); fill / stroke (a shape) - each one undo step", ["vpTFont", "vpTSize", "vpTCol", "vpTRot", "vpTStr", "vpSF", "vpSS", "vpSSW"].every((id) => s.includes(`"${id}"`)) && /function editLayer\(label, f\)/.test(s));
check("Enter applies wherever the focus is (not in a box or a dialog)", /doc\.addEventListener\("keydown", \(e\) => \{\n      if \(!V \|\| e\.key !== "Enter"/.test(s) && /leave\(true\);\n    \}, true\)/.test(s));
check("right-click on the grid: its own menu (pcframes asks E.vanishMenu) with ⤓ Extract Contents", /E\.vanishMenu \? E\.vanishMenu\(e\)/.test(fr) && /"vp\.extract", "⤓ Extract Contents from Vanishing Point"/.test(s));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
