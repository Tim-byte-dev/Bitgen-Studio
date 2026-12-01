#!/usr/bin/env node
/* bitGen Studio 3.97.0: Blend + Contour - pcblend.js (resample, align, lerpPoly, lerpHex, accelT, polyOf, steps, edt,
 * contourPixels), the pcdoc hooks, the tools in the Gradient group. Tim: "next please" (CORELDRAW-GAP Round B item 1). */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcblend.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

// ---- blend
const sq = [[0, 0], [100, 0], [100, 100], [0, 100]];
const rs = B.resample(sq, 8, true);
check("resample: a closed square into 8 points evenly round it (corners + midpoints)", rs.length === 8 && near(rs[0][0], 0) && near(rs[1][0], 50) && near(rs[2][0], 100) && near(rs[4][1], 100), rs);
const ln = B.resample([[0, 0], [10, 0]], 5, false);
check("resample: an open line keeps both ends", ln.length === 5 && near(ln[4][0], 10) && near(ln[2][0], 5), ln);
const rev = rs.slice().reverse();
const al = B.align(rs, rev, true);
check("align: the other way round is turned back (same direction) and started nearest", near(al[0][0], rs[0][0], 1e-6) && near(al[0][1], rs[0][1], 1e-6) && near(al[2][0], rs[2][0]) && near(al[2][1], rs[2][1]), al);
const rot = rs.slice(3).concat(rs.slice(0, 3)), al2 = B.align(rs, rot, true);
check("align: a shifted start is rotated back", al2.every((p, i) => near(p[0], rs[i][0]) && near(p[1], rs[i][1])), al2);
check("lerpPoly: halfway = the midpoints", JSON.stringify(B.lerpPoly([[0, 0], [10, 10]], [[10, 0], [20, 30]], 0.5)) === "[[5,0],[15,20]]");
check("lerpHex: red to blue halfway = #800080; ends exact", B.lerpHex("#ff0000", "#0000ff", 0.5) === "#800080" && B.lerpHex("#ff0000", "#0000ff", 0) === "#ff0000" && B.lerpHex("#ff0000", "#0000ff", 1) === "#0000ff");
check("accelT: 0 = even; + bunches toward the start (smaller t); - toward the end; the ends fixed", near(B.accelT(0.5, 0), 0.5) && B.accelT(0.5, 100) < 0.2 && B.accelT(0.5, -100) > 0.8 && near(B.accelT(1, 60), 1) && near(B.accelT(0, -60), 0));
const A = B.polyOf({ kind: "rect", x: 0, y: 0, w: 100, h: 100, fill: "#ff0000", fillOn: true, strokeOn: false }, 64);
const Bp = B.polyOf({ kind: "ellipse", x: 300, y: 0, w: 100, h: 100, fill: "#0000ff", fillOn: true, strokeOn: true, strokeW: 4, stroke: "#000000" }, 64);
check("polyOf: a rectangle / an ellipse -> 64 points round, closed, with their colours", A && Bp && A.pts.length === 64 && Bp.pts.length === 64 && A.closed && Bp.closed && A.fill === "#ff0000" && Bp.strokeW === 4 && A.strokeW === 0, [A && A.pts.length, Bp && Bp.pts.length]);
const st = B.steps(A, Bp, 3, 0);
const cx = (p) => p.reduce((s, q) => s + q[0], 0) / p.length;
check("steps: 3 in between - centres at 1/4, 2/4, 3/4 of the way, colours and outline width between", st.length === 3 && near(cx(st[0].pts), 125, 2) && near(cx(st[1].pts), 200, 2) && near(cx(st[2].pts), 275, 2) && st[1].fill === "#800080" && near(st[1].strokeW, 2), st.map((s) => [cx(s.pts), s.fill, s.strokeW]));
const acc = B.steps(A, Bp, 3, 80);
check("steps with acceleration: bunched toward the first shape", cx(acc[1].pts) < 130, acc.map((s) => cx(s.pts)));
let ops = [];
const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { ops.push(k); }), set: (o, k, v) => { o[k] = v; ops.push(k + "=" + v); return true; } });
B.draw(g, { vblend: { a: "x", b: "y", steps: 4, accel: 0, A, B: Bp } });
check("draw: each step a filled (and outlined) shape", ops.filter((x) => x === "fill").length === 4 && ops.filter((x) => x === "stroke").length === 4 && ops.includes("fillStyle=#800080") === false && ops.some((x) => x.startsWith("fillStyle=#")), ops.length);
check("polyOf: no shape = null; steps without ends = []", B.polyOf(null) === null && B.steps(null, Bp, 5, 0).length === 0);

// ---- contour
const W = 40, H = 40, f = new Uint8Array(W * H);
for (let y = 15; y < 25; y++) for (let x = 15; x < 25; x++) f[y * W + x] = 1;
const d = B.edt(f, W, H);
check("edt: 0 inside, exact distances outside (3 px to the right = 3, a corner diagonal = √2)", d[20 * W + 20] === 0 && near(d[20 * W + 27], 3) && near(d[14 * W + 14], Math.SQRT2), [d[20 * W + 27], d[14 * W + 14]]);
const alpha = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) alpha[i] = f[i] ? 255 : 0;
const out = B.contourPixels(alpha, W, H, { dir: "outside", steps: 3, offset: 4, from: "#000000", color: "#ffffff" });
const px = (r, x, y) => [r.data[(y * W + x) * 4], r.data[(y * W + x) * 4 + 3]];
check("contour outside: 3 rings 4 px apart - ring 1 dark grey, ring 3 white, nothing inside or beyond", out.rings === 3 && px(out, 26, 20)[0] === 85 && px(out, 34, 20)[0] === 255 && px(out, 20, 20)[1] === 0 && px(out, 39, 20)[1] === 0, [px(out, 26, 20), px(out, 34, 20), px(out, 39, 20)]);
const inn = B.contourPixels(alpha, W, H, { dir: "inside", steps: 2, offset: 2, from: "#000000", color: "#ffffff" });
check("contour inside: rings within the shape only (the edge ring left the object's own, deeper = toward the end colour)", px(inn, 30, 20)[1] === 0 && px(inn, 15, 20)[1] === 0 && px(inn, 18, 20)[1] === 255 && px(inn, 20, 20)[0] === 255, [px(inn, 18, 20), px(inn, 20, 20)]);
const ctr = B.contourPixels(alpha, W, H, { dir: "center", offset: 1, from: "#000000", color: "#ffffff" });
check("contour to centre: as many rings as fit (offset 1 in a 10 px square = 5)", ctr.rings === 5, ctr.rings);

// ---- the wiring
const doc = read("ext/imageeditdock/pcdoc.js"), ie = read("ext/imageeditdock/imageedit.js"), ui = read("ext/imageeditdock/pcui.js"), bl = read("ext/imageeditdock/pcblend.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json"));
check("pcdoc: a blend drawn after the paint (before the symmetry copies), kept in undo (DEEP vblend)", /if \(L\.vblend && root\.PCBlend\) root\.PCBlend\.draw\(g, L\);[^\n]*\n\s*if \(L\.sym && root\.PCVSym\)/.test(doc) && /DEEP\.push\("vblend"\)/.test(doc));
check("pcdoc.styled: contour rings outside behind the content, inside / to centre over it; no STYLE_DEFAULTS entry", /CB\.contourCanvas\(env, content, ctr, W, H\)/.test(doc) && /if \(ctrC && \(ctr\.dir === "inside" \|\| ctr\.dir === "center"\)\) g\.drawImage\(ctrC, 0, 0\);/.test(doc) && !/contour:/.test(doc.slice(doc.indexOf("STYLE_DEFAULTS ="), doc.indexOf("STYLE_DEFAULTS =") + 3000).split("\n")[0]));
check("the Blend + Contour tools in the Gradient group with icons; installed after the text-by-hand module; ext.json after it", /\["blend", "Blend Tool[^"]*"\], \["contour", "Contour Tool[^"]*"\](, \[[^\]]*\])*\] \},/.test(ui) && /blend: '<circle/.test(ui) && /contour: '<rect/.test(ui) && /PCTextHand\.install\(E\);[^\n]*\n\s*if \(win\.PCBlend/.test(ie) && ext.scripts.indexOf("pcblend.js") === ext.scripts.indexOf("pctexthand.js") + 1);
check("the blend follows its ends (E.refresh re-reads them when their ver / box changes); Steps / Acceleration / Separate / Remove", /E\.refresh = function/.test(bl) && /A\.ver \|\| 0/.test(bl) && /id="blN"/.test(bl) && /id="blAc"/.test(bl) && /id="blSep"/.test(bl) && /id="blOff"/.test(bl));
check("the contour bar: Outside / Inside / To centre, Steps, Offset, End colour, Remove; a drag is one undo step (liveSet / commitLive)", /data-ctd/.test(bl) && /id="ctN"/.test(bl) && /id="ctO"/.test(bl) && /id="ctC"/.test(bl) && /id="ctOff"/.test(bl) && /E\.commitLive\("contour"\)/.test(bl));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
