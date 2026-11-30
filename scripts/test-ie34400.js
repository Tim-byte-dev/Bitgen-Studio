// bitGen Studio 3.44.0 - the image editor's 🦋 paint symmetry (ext/imageeditdock/pcsymmetry.js: the copies of a dab,
// the axes) and ◧ Quick Compare (pccompare.js: the before side), and their wiring (brushes.js, imageedit.js, ext.json).
// The page side (real strokes, the overlay) is scripts/test-ie34400-ui.js. docs/IMAGE-EDITOR-GAP.md Round 1 item 1.
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const Y = require(path.join(ROOT, "ext", "imageeditdock", "pcsymmetry.js"));
const CP = require(path.join(ROOT, "ext", "imageeditdock", "pccompare.js"));
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const near = (a, b) => a.length === b.length && a.every((t, i) => t.every((v, j) => Math.abs(v - b[i][j]) < 1e-9));
const T = (s, x, y, a) => Y.transforms(s, x, y, a || 0, 100, 100).map((t) => [t[0], t[1]]);
check("off: the dab alone", near(T({ mode: "off" }, 10, 20), [[10, 20]]) && near(T(null, 10, 20), [[10, 20]]));
check("vertical / horizontal / both: mirrored across the centre", near(T({ mode: "vertical" }, 10, 20), [[10, 20], [90, 20]]) && near(T({ mode: "horizontal" }, 10, 20), [[10, 20], [10, 80]])
  && near(T({ mode: "both" }, 10, 20), [[10, 20], [90, 20], [10, 80], [90, 80]]));
const r4 = T({ mode: "radial", n: 4 }, 60, 50);
check("radial 4: quarter turns round the centre", near(r4, [[60, 50], [50, 60], [40, 50], [50, 40]]), r4);
check("radial copies 2..12 (out of range clamped); mandala = 2 x the copies", T({ mode: "radial", n: 99 }, 60, 50).length === 12 && T({ mode: "radial", n: 1 }, 60, 50).length === 2 && T({ mode: "mandala", n: 5 }, 60, 40).length === 10);
check("a moved centre (25 %, 50 %)", near(T({ mode: "vertical", cx: 0.25 }, 10, 20), [[10, 20], [40, 20]]));
const a = Y.transforms({ mode: "vertical" }, 10, 20, 0.3, 100, 100);
check("the dab's angle mirrors too (a rotated tip stays mirror-true)", Math.abs(a[1][2] - (Math.PI - 0.3)) < 1e-9);
check("the axes drawn: 1 / 1 / 2 / n spokes", Y.axes({ mode: "vertical" }, 100, 100).length === 1 && Y.axes({ mode: "both" }, 100, 100).length === 2 && Y.axes({ mode: "radial", n: 6 }, 100, 100).length === 6 && !Y.axes({ mode: "off" }, 1, 1).length);
check("Quick Compare's before side: left of a vertical divider, above a horizontal one", JSON.stringify(CP.clip("v", 0.3, 200, 100)) === '{"x":0,"y":0,"w":60,"h":100}' && JSON.stringify(CP.clip("h", 0.5, 200, 100)) === '{"x":0,"y":0,"w":200,"h":50}' && CP.clip("v", 9, 10, 10).w === 10);
const BR = read("ext", "imageeditdock", "brushes.js"), IE = read("ext", "imageeditdock", "imageedit.js"), EJ = JSON.parse(read("ext", "imageeditdock", "ext.json"));
check("the brush engine copies every dab (one stroke, one undo)", /const sym = this\.o\.symmetry;/.test(BR) && /for \(const t of sym\(x, y, angle \|\| 0\)\) this\.dab\(t\[0\], t\[1\], pressure, t\[2\]\)/.test(BR));
check("only the Brush / Pencil / Eraser get it (not clone / heal / smudge - their own dab)", /\["paint", "erase", "pencil"\]\.includes\(S\.tool\) && !\(opts && opts\.stroke && opts\.stroke\.dab\)/.test(IE));
check("installed, and both scripts in the dock", /PCSymmetry\.install\(E\)/.test(IE) && /PCCompare\.install\(E\)/.test(IE) && EJ.scripts.includes("pcsymmetry.js") && EJ.scripts.includes("pccompare.js"));
const CPS = read("ext", "imageeditdock", "pccompare.js");
check("Quick Compare never starts a second History walk while one runs (each undo repaints the overlay - it froze the page)", /if \(!S\.w \|\| computing\) return cache \? cache\.c : null;/.test(CPS) && /if \(!active \|\| !S\.w \|\| computing\) return;/.test(CPS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
