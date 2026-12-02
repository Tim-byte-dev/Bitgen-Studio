#!/usr/bin/env node
/* bitGen Studio 3.109.0: blend along a path (pcblend pointAt / along), a text's envelope applied as curves (pcenvelope),
 * the fill's free-scale / skew handle (pcfillnodes axis2 / lineT / needsPixels). Tim: "finish up the corel gap please". */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcblend.js"), F = require("../ext/imageeditdock/pcfillnodes.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
const L = { pts: [[0, 0], [100, 0], [100, 100]], closed: false };
const m = B.pointAt(L, 0.5), q = B.pointAt(L, 0.75);
check("pointAt: half way along an L-shaped path = its corner; 3/4 = half way down the second leg, heading down", near(m.x, 100) && near(m.y, 0) && near(q.x, 100) && near(q.y, 50) && near(q.a, Math.PI / 2), { m, q });
check("pointAt: t is clamped (0 = the start, 1 = the end)", near(B.pointAt(L, -1).x, 0) && near(B.pointAt(L, 2).y, 100));
const sq = (cx, cy) => [[cx - 5, cy - 5], [cx + 5, cy - 5], [cx + 5, cy + 5], [cx - 5, cy + 5]];
const list = [{ t: 0.25, pts: sq(500, 500) }, { t: 0.75, pts: sq(500, 500) }];
const on = B.along(list, L, false), mid = (p) => [p.reduce((a, b) => a + b[0], 0) / 4, p.reduce((a, b) => a + b[1], 0) / 4];
check("along: each step's middle moved onto the path at its t (50, 0) and (100, 50)", near(mid(on[0].pts)[0], 50, 1e-6) && near(mid(on[0].pts)[1], 0, 1e-6) && near(mid(on[1].pts)[0], 100, 1e-6) && near(mid(on[1].pts)[1], 50, 1e-6), on.map((s) => mid(s.pts)));
const rot = B.along([{ t: 0.75, pts: [[0, 0], [10, 0], [10, 2], [0, 2]] }], L, true)[0].pts;
check("along + rotate: a step on the second leg is turned 90° (its long side runs down)", near(Math.abs(rot[1][0] - rot[0][0]), 0, 1e-6) && near(Math.abs(rot[1][1] - rot[0][1]), 10, 1e-6), rot);
check("along: no path = the steps as they are", B.along(list, null, false) === list);
const A0 = B.polyOf({ kind: "rect", x: 0, y: 0, w: 20, h: 20, fill: "#ff0000", fillOn: true }, 40), B0 = B.polyOf({ kind: "rect", x: 200, y: 0, w: 20, h: 20, fill: "#0000ff", fillOn: true }, 40);
const st = B.steps(A0, B0, 3, 0);
check("steps carry their t (for the path): 0.25, 0.5, 0.75", st.map((s) => s.t).join() === "0.25,0.5,0.75");
/* the fill's second axis */
const l = { x0: 0, y0: 0, x1: 100, y1: 0 };
check("axis2: perpendicular, as long as the line (aspect 1, no skew) - the old round fill", (() => { const [x, y] = F.axis2(l); return near(x, 0) && near(y, 100); })());
const sq2 = Object.assign({}, l, { aspect: 0.5 });
check("lineT radial squashed (aspect 0.5): 50 px across = the rim, like 100 px along", near(F.lineT("radial", sq2, 0, 50), 1) && near(F.lineT("radial", sq2, 100, 0), 1) && near(F.lineT("radial", sq2, 0, 25), 0.5));
check("lineT radial round (aspect 1) as before", near(F.lineT("radial", l, 0, 50), 0.5) && near(F.lineT("radial", l, 60, 80), 1));
const sk = Object.assign({}, l, { skew: 45 }), [ex, ey] = F.axis2(sk);
check("skew 45°: the second axis leans; a point on it is the rim", near(Math.hypot(ex, ey), 100, 1e-6) && near(F.lineT("radial", sk, ex, ey), 1, 1e-6) && ex < 0, [ex, ey]);
check("rectangular squashed: the box narrower across", near(F.lineT("rectangular", sq2, 0, 50), 1) && near(F.lineT("rectangular", sq2, 50, 0), 0.5));
check("linear fills ignore the squash (the line sets them)", near(F.lineT("linear", sq2, 50, 40), 0.5));
check("needsPixels: a squashed / skewed elliptical, rectangular or conical fill - not a linear one, not a round one", F.needsPixels({ type: "radial", aspect: 0.5 }) && F.needsPixels({ type: "angle", skew: 10 }) && !F.needsPixels({ type: "linear", aspect: 0.5 }) && !F.needsPixels({ type: "radial", aspect: 1 }) && !F.needsPixels({ type: "radial" }));
const src = (f) => fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/" + f), "utf8");
const fn = src("pcfillnodes.js"), dc = src("pcdoc.js"), ev = src("pcenvelope.js"), bl = src("pcblend.js");
check("editor: the ◇ handle (drag = squash / skew, Shift = squash only, double-click = round again); pcdoc passes aspect / skew", /const skewOk = /.test(fn) && /e\.shiftKey\) skew = 0/.test(fn) && /fill shape reset/.test(fn) && /aspect: gr\.aspect, skew: gr\.skew/.test(dc));
check("editor: a text's envelope ⤓ Apply = curves from the font file, bent by the envelope (one undo step)", /async function bakeText\(L\)/.test(ev) && /TY\.outlinesOf\(L\.text/.test(ev) && /apply envelope \(text to curves\)/.test(ev) && /L\.type === "text" && envOf\(L\)\) return bakeText/.test(ev));
check("editor: the Blend bar's Path, ⟳ Rotate, ⤒ Ends; the blend follows its path", /id="blPath"/.test(bl) && /id="blRot"/.test(bl) && /id="blEnds"/.test(bl) && /Pa \? Pa\.ver \|\| 0/.test(bl));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
