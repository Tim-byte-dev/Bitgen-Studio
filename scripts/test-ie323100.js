#!/usr/bin/env node
/* bitGen Studio 3.231.0 - the image editor's Blend tool the usual vector-suite way (pcblend.js). Tim (7 Dec): "can u fix the blend
 * tool in image-editor so it works like the coreldraw one please". Pure: colours round the wheel, the Loop's arc, the markers'
 * acceleration, Spacing, the control line, which step is under the pointer, Direction / Sizes / opacity / Map nodes in steps();
 * the old blends unchanged (byte-identical to 3.230.0 when no new option is set); the wiring (controls, bar, split / fuse, Ctrl+D). */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
global.PCPath = require(path.join(root, "ext/imageeditdock/pcpath.js"));
const B = require(path.join(root, "ext/imageeditdock/pcblend.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const sq = (x, y, s, fill) => B.polyOf({ kind: "rect", x, y, w: s, h: s, fill, fillOn: true }, 160);
const cen = (pts) => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);

// 1. colours
check("lerpColor direct = the old straight RGB blend", B.lerpColor("#ff0000", "#0000ff", 0.5) === B.lerpHex("#ff0000", "#0000ff", 0.5) && B.lerpColor("#ff0000", "#0000ff", 0.5, "direct") === "#800080");
check("↻ clockwise red -> blue goes round through green (hue 120 at the middle)", B.lerpColor("#ff0000", "#0000ff", 0.5, "cw") === "#00ff00", B.lerpColor("#ff0000", "#0000ff", 0.5, "cw"));
check("↺ counter-clockwise red -> blue goes the short way, through magenta", B.lerpColor("#ff0000", "#0000ff", 0.5, "ccw") === "#ff00ff", B.lerpColor("#ff0000", "#0000ff", 0.5, "ccw"));
check("round the wheel: the ends are exact, a grey end takes the other's hue", B.lerpColor("#ff0000", "#0000ff", 0, "cw") === "#ff0000" && B.lerpColor("#ff0000", "#0000ff", 1, "cw") === "#0000ff" && B.lerpColor("#808080", "#ff0000", 0.5, "cw") === B.lerpColor("#808080", "#ff0000", 0.5, "ccw"));

// 2. the Loop's arc
const a0 = [0, 0], b0 = [200, 0];
const e1 = B.arcAt(a0, b0, 1, 90), m1 = B.arcAt(a0, b0, 0.5, 90), m0 = B.arcAt(a0, b0, 0.5, 0), m180 = B.arcAt(a0, b0, 0.5, 180);
check("arcAt: starts at a, ends at b, 0° = the straight line", near(B.arcAt(a0, b0, 0, 90)[0], 0) && near(e1[0], 200, 1e-6) && near(e1[1], 0, 1e-6) && near(m0[0], 100) && near(m0[1], 0), { e1, m0 });
check("arcAt: 180° = a half circle (the middle 100 px off the line), 90° bulges less", near(Math.abs(m180[1]), 100, 1e-6) && near(m180[0], 100, 1e-6) && Math.abs(m1[1]) > 30 && Math.abs(m1[1]) < 100, { m1, m180 });

// 3. the markers' acceleration
check("accelFor inverts the middle step's place: 0.5 -> 0, and round trips", B.accelFor(0.5) === 0 && [-80, -30, 25, 70].every((a) => Math.abs(B.accelFor(B.accelT(0.5, a)) - a) <= 1) && B.accelFor(0) === 100 && B.accelFor(1) === -100);

// 4. steps: the old blends are unchanged
// the 3.230.0 formula, as it was (pcblend.js steps before 3.231.0)
const oldSteps = (A, Bp, n, accel) => { const b = B.align(A.pts, Bp.pts, A.closed && Bp.closed), out = []; for (let k = 1; k <= n; k++) { const t = B.accelT(k / (n + 1), accel); out.push({ t, pts: B.lerpPoly(A.pts, b, t), closed: A.closed && Bp.closed, fill: B.lerpHex(A.fill, Bp.fill, t), fillOn: A.fillOn || Bp.fillOn, stroke: B.lerpHex(A.stroke, Bp.stroke, t), strokeW: A.strokeW + (Bp.strokeW - A.strokeW) * t }); } return out; };
const A = sq(0, 0, 100, "#ff0000"), Bq = B.polyOf({ kind: "ellipse", x: 300, y: 0, w: 60, h: 60, fill: "#0000ff", fillOn: true }, 160);
check("steps() with no options = byte-identical to 3.230.0 (shape, colours, t)", JSON.stringify(B.steps(A, Bq, 7, 35)) === JSON.stringify(oldSteps(A, Bq, 7, 35)));
const vOld = { A, B: Bq, steps: 5, accel: -20 };
check("laid() of an old blend (no new fields) = the old steps", JSON.stringify(B.laid(vOld)) === JSON.stringify(oldSteps(A, Bq, 5, -20)));

// 5. Direction / Loop / Sizes / opacity
const A2 = sq(0, 0, 100, "#ff0000"), B2 = sq(400, 0, 100, "#0000ff");
const rot = B.steps(A2, B2, 3, 0, { rot: 90 });
const c1 = cen(rot[1].pts);
const ang = (pts) => { const c = cen(pts); return Math.atan2(pts[0][1] - c[1], pts[0][0] - c[0]); };
const dAng = (((ang(rot[1].pts) - ang(B.steps(A2, B2, 3, 0)[1].pts)) * 180 / Math.PI) % 360 + 360) % 360;
check("∠ Direction 90°: the middle step stays on the line, turned 45° (its share)", near(c1[0], 250, 0.6) && near(c1[1], 50, 0.6) && near(dAng, 45, 1), { c1, dAng });
const lp = B.steps(A2, B2, 3, 0, { rot: 180, loop: true }), cl = cen(lp[1].pts);
check("➰ Loop: the middle step leaves the line (an arc of 180° - 200 px off)", near(cl[0], 250, 0.6) && near(Math.abs(cl[1] - 50), 200, 1), cl);
const acc = B.steps(A2, sq(400, 0, 20, "#0000ff"), 1, 80), accNo = B.steps(A2, sq(400, 0, 20, "#0000ff"), 1, 80, { sizes: false });
const w = (pts) => Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
check("⤡ Sizes off: the acceleration moves the step but its size is the plain middle (60 px)", near(w(accNo[0].pts), 60, 0.6) && !near(w(acc[0].pts), 60, 2) && near(cen(acc[0].pts)[0], cen(accNo[0].pts)[0], 0.6), { a: w(acc[0].pts), b: w(accNo[0].pts) });
const ca = B.steps(A2, B2, 1, 0, { caccel: 100 });
check("Colours accelerated on their own: the middle step's colour moves, its place does not", near(cen(ca[0].pts)[0], 250, 0.6) && ca[0].fill !== "#800080" && B.steps(A2, B2, 1, 0)[0].fill === "#800080", ca[0].fill);
const op = B.steps(Object.assign({}, A2, { op: 1 }), Object.assign({}, B2, { op: 0.2 }), 1, 0);
check("the ends' opacity blends (1 -> 0.2: the middle 0.6); none = no alpha field", near(op[0].alpha, 0.6, 0.01) && B.steps(A2, B2, 1, 0)[0].alpha === undefined, op[0]);

// 6. Map nodes
const sqA = sq(0, 0, 100, "#ff0000"), sqB = sq(300, 0, 100, "#0000ff"), n = sqA.pts.length;
const mapped = B.align(sqA.pts, sqB.pts, true, { fa: 0, fb: 0.25 });
check("⤧ Map nodes: B turned so its point at 1/4 meets A's point 0", near(mapped[0][0], sqB.pts[Math.round(0.25 * n)][0]) && near(mapped[0][1], sqB.pts[Math.round(0.25 * n)][1]) && mapped.length === n);
const rev = B.polyOf({ kind: "path", path: { subs: [{ closed: true, pts: [[300, 0], [300, 100], [400, 100], [400, 0]].map((p) => ({ x: p[0], y: p[1] })) }] }, fill: "#00f", fillOn: true }, 160);
const mr = rev ? B.align(sqA.pts, rev.pts, true, { fa: 0.5, fb: 0.1 }) : null;
const ib = Math.round(0.1 * n) % n;
check("⤧ Map nodes with the end drawn the other way round: the mapped points still meet", !rev || (mr && near(mr[Math.round(0.5 * n) % n][0], rev.pts[ib][0]) && near(mr[Math.round(0.5 * n) % n][1], rev.pts[ib][1])), rev && mr && [mr[Math.round(0.5 * n) % n], rev.pts[ib]]);

// 7. Spacing, control line, nearestT, stepAt
const v = { A: A2, B: B2, steps: 4, accel: 0, mode: "space", space: 50 };
check("⟷ Spacing 50 px over 400 px between the middles = 7 steps; Steps mode = steps", B.countOf(v) === 7 && B.countOf(Object.assign({}, v, { mode: "steps" })) === 4 && B.laid(v).length === 7);
const cl0 = B.ctrlLine(v), clL = B.ctrlLine(Object.assign({}, v, { loop: true, dir: 90 })), clP = B.ctrlLine(Object.assign({}, v, { path: 9, P: { pts: [[0, 0], [10, 0]], closed: true } }));
check("the control line: middle to middle; a Loop = the arc (49 points); a path = the path (closed: back to its start)", cl0.length === 2 && near(cl0[0][0], 50) && near(cl0[1][0], 450) && clL.length === 49 && clP.length === 3 && clP[2][0] === 0);
const nt = B.nearestT([[0, 0], [100, 0], [100, 100]], 100, 40);
check("nearestT: the fraction along the line and the distance", near(nt.t, 0.7) && near(nt.d, 0), nt);
const vs = { A: A2, B: B2, steps: 3, accel: 0 };
check("stepAt: a point inside the 2nd step = 2, between the steps = 0; inPoly", B.stepAt(vs, 250, 50) === 2 && B.stepAt(vs, 50, 300) === 0 && B.inPoly([[0, 0], [10, 0], [10, 10], [0, 10]], 5, 5) && !B.inPoly([[0, 0], [10, 0], [10, 10], [0, 10]], 15, 5));

// 8. the wiring
const bl = fs.readFileSync(path.join(root, "ext/imageeditdock/pcblend.js"), "utf8"), ie = fs.readFileSync(path.join(root, "ext/imageeditdock/imageedit.js"), "utf8");
check("the tool: live steps while dragging (bd.prev), Alt = a drawn path (bd.free -> a hidden path layer of its own), a click on a blend picks it",
  /bd\.prev = bd\.pb \? steps\(bd\.pa, bd\.pb, 10, 0\)/.test(bl) && /free: e\.altKey \?/.test(bl) && /Pl\.visible = false; Pl\.blendPath = true/.test(bl) && /ownPath: true/.test(bl) && /if \(A && A\.vblend\) \{ if \(S\.active !== i\) E\.setActive\(i\)/.test(bl));
check("the controls: □ / ■ move an end (live, one step), ▲ / ▼ accelerate along the control line, Esc cancels",
  /function hitCtl\(L, x, y\)/.test(bl) && /E\.commitLive\("move blend "/.test(bl) && /accelFor\(nearestT\(line, fx, fy\)\.t\)/.test(bl) && /if \(ctl\.moved\) E\.cancelLive\(\)/.test(bl) && /function blendOverlay\(g, px, cursor\)/.test(bl));
check("the bar: Steps / Spacing, ∠ Direction, ➰ Loop, ➝ ↻ ↺, Objects / 🔗 / Colours, ⤡ Sizes, Path, ⤧ Map nodes, ✂ Split, ⨝ Fuse, ⧉ Copy from, ⤓ Separate, ✕ Clear",
  ["data-blm=\"steps\"", "id=\"blSp\"", "id=\"blDir\"", "id=\"blLoop\"", "data-blc=", "id=\"blAc\"", "id=\"blLock\"", "id=\"blCa\"", "id=\"blSz\"", "id=\"blPath\"", "id=\"blMap\"", "id=\"blSplit\"", "id=\"blFuse\"", "id=\"blCopy\"", "id=\"blSep\"", "id=\"blOff\""].every((k) => bl.includes(k)));
check("✂ Split (a step -> a shape of its own + two blends), ⨝ Fuse, a double-click on a step splits",
  /function split\(L, k\)/.test(bl) && /X\.blendSplit = true/.test(bl) && /function fuse\(L\)/.test(bl) && /dblclick\(e, fx, fy\) \{/.test(bl));
check("Ctrl+D / Duplicate of a blend copies its ends with it - one undo step (imageedit duplicateLayer -> E.blend.copied)",
  /if \(L\.vblend && E\.blend && E\.blend\.copied\) E\.blend\.copied\(L, d\)/.test(ie) && /function copied\(L, C\)/.test(bl) && /label: "duplicate blend"/.test(bl));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
