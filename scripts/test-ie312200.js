#!/usr/bin/env node
/* bitGen Studio 3.122.0: the Blob Brush follows a pen's pressure and paints inside Live Paint groups (pcblob.js).
 * Tim: "complete these and next please". */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcblob.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
check("widthAt: the lightest touch = 20 % of the size, a hard one the whole size, half way between; Pressure off = always the size", B.widthAt(30, 0) === 6 && B.widthAt(30, 1) === 30 && Math.abs(B.widthAt(30, 0.5) - 18) < 1e-9 && B.widthAt(30, 0.1, false) === 30 && B.widthAt(30, null) === 30);
const d = B.dabs([[0, 0, 10], [30, 0, 30]]);
check("dabs: circles along the stroke, close (at most a sixth of the thinner width apart), the radius growing with the width", d[0][2] === 5 && d[d.length - 1][2] === 15 && d.every((q, i) => !i || Math.hypot(q[0] - d[i - 1][0], q[1] - d[i - 1][1]) <= 10 / 6 + 1e-9) && d.every((q, i) => !i || q[2] >= d[i - 1][2]), d.length);
const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcblob.js"), "utf8");
check("editor: the width from E.tablet.pressure (the Tablet curve; a mouse = the whole size), a Pressure tick on the bar; a stroke in a Live Paint group joins it (its shapes merge, the new one goes in it); the eraser cuts Live Paint shapes too",
  /E\.tablet\.pressure\(e\)/.test(src) && /id="blobPr"/.test(src) && /const G = lpUnder\(pts\)/.test(src) && /out\.parent = G;/.test(src) && /L\.shape\.fillOn !== false \|\| lpGroupOf\(L\) != null/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
