#!/usr/bin/env node
/* bitGen Studio 3.232.0 - smart duplicate (Ctrl+D repeats the last copy's move / turn) and several picked layers transformed
 * together. Tim (7 Dec): "when using ctrl+d can u make it like coreldraw, move or rotate the next part by the same
 * distance/amount as the last ctrl D object. selecting a group of objects will allow the group to be rotated/moved or skewed
 * all together." Pure: mulM, isId, smartStep (a shift, a turn round its own middle, turn + shift, scale, repeated = a row /
 * a fan); the wiring (E.xformDone from the move / nudge / handles / Transform docker, the handles round every picked layer). */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const M = require(path.join(root, "ext/imageeditdock/pcmultisel.js")), H = require(path.join(root, "ext/imageeditdock/pchandles.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const nearM = (a, b) => a.every((v, i) => near(v, b[i], 1e-6));
const ap = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

check("mulM = a after b (same as pchandles' mul); isId", nearM(M.mulM(H.turnAbout(30, 5, 7), [1, 0, 0, 1, 3, 4]), H.mul(H.turnAbout(30, 5, 7), [1, 0, 0, 1, 3, 4])) && M.isId([1, 0, 0, 1, 0, 0]) && !M.isId([1, 0, 0, 1, 2, 0]) && M.isId(null));
// a shift: the next copy shifts the same
const s1 = M.smartStep([1, 0, 0, 1, 60, 0], [100, 100]);
check("a copy moved 60 px right -> the next one 60 px further (its middle 160 -> 220)", nearM(s1.m, [1, 0, 0, 1, 60, 0]) && near(s1.c[0], 160) && nearM(ap(s1.m, s1.c), [220, 100]), s1);
// a turn round its own middle: the next copy turns the same round ITS middle (it does not wander)
const r = H.turnAbout(30, 100, 100), s2 = M.smartStep(r, [100, 100]);
check("a copy turned 30° in place -> the next one turned 30° more in place (its middle stays)", nearM(s2.m, r) && nearM(s2.c, [100, 100]), s2);
// turn + shift: the same turn round the NEW middle and the same shift (a row of turned copies, not an orbit)
const ts = M.mulM([1, 0, 0, 1, 50, 0], H.turnAbout(20, 100, 100)), s3 = M.smartStep(ts, [100, 100]);
check("turned 20° and moved 50 px -> the next: its middle 50 px on (150 -> 200) and 20° more round it",
  nearM(s3.c, [150, 100]) && nearM(ap(s3.m, s3.c), [200, 100]) && near(Math.atan2(s3.m[1], s3.m[0]) * 180 / Math.PI, 20), s3);
// repeated: each step the same
let c = [100, 100], m = ts; const mids = [];
for (let k = 0; k < 3; k++) { const s = M.smartStep(m, c); c = s.c; m = s.m; mids.push(Math.round(c[0])); }
check("Ctrl+D again and again repeats it: the middles 150, 200, 250", JSON.stringify(mids) === "[150,200,250]", mids);
// turned round somewhere else (a fan round a point): the step = the same turn + the same move of the middle
const fan = H.turnAbout(45, 0, 0), s4 = M.smartStep(fan, [100, 0]);
check("turned 45° round another point -> the next copy: the same 45° and its middle moved the same way", near(Math.hypot(s4.c[0], s4.c[1]), 100) && near(Math.atan2(s4.m[1], s4.m[0]) * 180 / Math.PI, 45) && near(Math.hypot(...ap(s4.m, s4.c)), Math.hypot(100 * Math.cos(Math.PI / 4) * 2 - 100, 100 * Math.sin(Math.PI / 4) * 2), 1e-6), s4);
const sc = M.smartStep(H.scaleAbout(0.8, 0.8, 100, 100), [100, 100]);
check("scaled to 80 % in place -> the next 80 % of that, in place", nearM(sc.m, H.scaleAbout(0.8, 0.8, 100, 100)) && nearM(sc.c, [100, 100]));

const ms = fs.readFileSync(path.join(root, "ext/imageeditdock/pcmultisel.js"), "utf8"), hd = fs.readFileSync(path.join(root, "ext/imageeditdock/pchandles.js"), "utf8");
const ie = fs.readFileSync(path.join(root, "ext/imageeditdock/imageedit.js"), "utf8"), dk = fs.readFileSync(path.join(root, "ext/imageeditdock/pcdockers.js"), "utf8");
check("pcmultisel: Ctrl+D (duplicateAll) repeats the step when the copy is still picked; copy + step = ONE undo step; E.xformDone gathers the transforms",
  /const step = sameSet\(src\.map\(\(L\) => L\.id\)\) && !isId\(sd\.m\) \? smartStep\(sd\.m, sd\.c\)/.test(ms) && /E\.xformDone = \(Ls, m\) =>/.test(ms) && /sd\.m = mulM\(m, sd\.m\)/.test(ms) && /\{ t: "multi", list: added, label \}/.test(ms));
check("the transforms reach E.xformDone: the Move tool's drag (shapes and pixels), the arrow keys, the handles / options bar, the Transform docker",
  /xformed\(d\.multi \|\| \[layer\(\)\], \[1, 0, 0, 1, d\.last\[0\], d\.last\[1\]\]\)/.test(ie) && /if \(d\.whole && \(dx \|\| dy\)\) xformed\(\[L\]/.test(ie) && /xformed\(tops, \[1, 0, 0, 1, dx, dy\]\)/.test(ie)
  && /E\.xformDone\(Ls, m\)/.test(hd) && /E\.xformDone\) E\.xformDone\(Ls, m\)/.test(dk));
check("several picked: the arrow keys move them all (a picked group's layers too); the handles go round all of them and act on all (one step)",
  /const tops = many\.length > 1 \? many : \[L\]/.test(ie) && /withLinked\(d\.multi \? spread\(d\.multi\)/.test(ie) && /function targets\(\)/.test(hd) && /function boxSet\(Ls\)/.test(hd) && /for \(const x of Ls\) E\.dockers\.xformLayer\(x, m, list\)/.test(hd) && /apply\(d\.Ls, d\.m/.test(hd));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
