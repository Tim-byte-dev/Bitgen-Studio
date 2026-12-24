#!/usr/bin/env node
/* bitGen Studio 3.542.0 - 📏 CALIBRATE a reference picture in the Sketcher, the pure part (Tim, 24 Dec: "can you check if the reference images
 * calibrate in sketcher?"): ext/pushpulldock/ppcanvas.js realOf (what is typed) and onPicture. With the mouse: test-calibrate542-ui.js. */
"use strict";
const C = require("../ext/pushpulldock/ppcanvas.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const all = (n, L) => { const bad = L.filter(([t, u, want]) => { const v = C.realOf(t, u); return want == null ? !Number.isNaN(v) : !(Math.abs(v - want) < 1e-9); }); check(n, !bad.length, bad.map((b) => b.concat(C.realOf(b[0], b[1])))); };
all("a plain number is in the unit picked, metres without one", [["500", "mm", 0.5], ["500", "m", 500], ["50", "cm", 0.5], ["12", "in", 0.3048], ["500", undefined, 500], [".5", "m", 0.5]]);
all("a unit that is typed wins", [["30mm", "m", 0.03], ["30 mm", "in", 0.03], ["1.5 M", "mm", 1.5], ["2ft", "mm", 0.6096]]);
all("a decimal comma (1,5 was read as 1), a thousands comma", [["1,5", "m", 1.5], ["0,5m", "mm", 0.5], ["1,500", "mm", 1.5], ["1,500mm", "m", 1.5], ["12,500,000mm", "m", 12500]]);
all("feet and inches, fractions", [["5'6\"", "m", 1.6764], ["5' 6", "m", 1.6764], ["5ft 6in", "m", 1.6764], ["5’6”", "m", 1.6764], ["1/2\"", "m", 0.0127], ["1 1/2 in", "m", 0.0381], ["5' 6 1/2\"", "m", 1.6891]]);
all("not a length: refused", [["", "m"], ["abc", "m"], ["-3", "m"], ["0", "m"], ["1.2.3", "m"], ["5'3mm", "m"], ["1/0\"", "m"], [null, "m"]]);
const c = { w: 4, h: 2, cx: 10, cy: 5, rot: 90, plane: C.planeOf("front") };
check("on the picture: its own turn counts, a little over the edge does, beside it does not", C.onPicture(c, [10.9, 6.9]) && C.onPicture(c, [11.05, 5]) && !C.onPicture(c, [11.9, 5]) && !C.onPicture(c, [0, 0]));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
