#!/usr/bin/env node
/* bitGen Studio 3.98.0: Envelope + Distort - pcenvelope.js (flatP, coons, edgeMid, moveCorner / Mid / Handle, preset,
 * mapPath, pushPull, zipper, twister, distortPath, hashOf), the tools in the Gradient group. Tim: "good stuff, go next"
 * (CORELDRAW-GAP Round B item 2). */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../ext/imageeditdock/pcenvelope.js"), Q = require("../ext/imageeditdock/pcpath.js"), X = require("../ext/imageeditdock/pcmesh.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const box = { x: 0, y: 0, w: 300, h: 90 };

// ---- envelope
const F = V.flatP(box);
check("flatP: 16 points evenly over the box, corners at its corners", F.length === 16 && F[0].join() === "0,0" && F[3].join() === "300,0" && F[15].join() === "300,90" && F[12].join() === "0,90" && F[5].join() === "100,30");
check("coons: a flat patch stays flat (the inner points where they were)", V.coons(F).every((p, i) => near(p[0], F[i][0]) && near(p[1], F[i][1])));
const m0 = V.edgeMid(F, "top");
check("edgeMid: the middle of the flat top side", near(m0[0], 150) && near(m0[1], 0), m0);
const up = V.moveMid(F, "top", 0, -40), m1 = V.edgeMid(up, "top");
check("moveMid: the top's middle dragged up 40 = the side passes through the new point (handles 4/3 of it)", near(m1[1], -40) && near(up[1][1], -160 / 3) && near(up[0][1], 0), { m1, h: up[1] });
check("…the inner points follow (Coons): the upper inner row rises, the lower one less", up[5][1] < 30 && up[9][1] < 60 && up[5][1] < up[9][1] && 30 - up[5][1] > 60 - up[9][1], [up[5], up[9]]);
const c = V.moveCorner(F, 3, 30, -20, false);
check("moveCorner: the corner and its two handles move together", c[3].join() === "330,-20" && c[2].join() === "230,-20" && c[7].join() === "330,10", [c[3], c[2], c[7]]);
const cs = V.moveCorner(V.moveMid(F, "top", 0, -40), 3, 30, -20, true);
check("moveCorner, Straight sides: the touched sides' handles back on their straight lines", near(cs[2][0], 220) && near(cs[2][1], -40 / 3) && near(cs[7][1], -20 + 110 / 3), [cs[2], cs[7]]);
const h = V.moveHandle(F, 13, 0, 25);
check("moveHandle: one handle only", h[13][1] === 115 && h[14][1] === 90 && h[12][1] === 90);
const arch = V.preset("arch", box), bulge = V.preset("bulge", box), persp = V.preset("persp", box), slant = V.preset("slant", box), flag = V.preset("flag", box);
check("presets: Arch lifts the middles of top and bottom; Bulge pushes every side out; Perspective narrows the top; Slant shifts the top; Flag waves",
  V.edgeMid(arch, "top")[1] < -20 && V.edgeMid(arch, "bottom")[1] < 70 && V.edgeMid(bulge, "left")[0] < -20 && V.edgeMid(bulge, "bottom")[1] > 110
  && near(persp[0][0], 75) && near(persp[3][0], 225) && near(persp[12][0], 0) && near(slant[0][0], 75) && near(slant[12][0], 0) && flag[1][1] < 0 && flag[2][1] > 0 && near(V.edgeMid(flag, "top")[1], 0),
  { arch: V.edgeMid(arch, "top"), bulge: V.edgeMid(bulge, "left"), persp: [persp[0], persp[3]] });
check("presets: the list (7, every one a 16-point patch)", V.PRESETS.length === 7 && V.PRESETS.every(([k]) => V.preset(k, box).length === 16));
const rect = { subs: [{ closed: true, op: "add", pts: [Q.anchor(0, 0), Q.anchor(300, 0), Q.anchor(300, 90), Q.anchor(0, 90)] }] };
const mp = V.mapPath(rect, arch, box), bb = Q.bbox(mp);
const fl = Q.flatten(mp.subs[0], 0.5), topMid = fl.filter(([x]) => Math.abs(x - 150) < 3).map(([, y]) => y);
check("mapPath: a rectangle through the Arch envelope = a vector path arched up (its top middle ~30 px above its corners)", mp.subs.length === 1 && mp.subs[0].closed && Math.min(...topMid) < -25 && near(bb.x, 0, 1) && near(bb.x + bb.w, 300, 1), { topMid, bb });
check("mapPath through a flat patch = the same outline", (() => { const f = Q.flatten(V.mapPath(rect, F, box).subs[0], 0.5); return f.every(([x, y]) => near(x, 0, 0.6) || near(x, 300, 0.6) || near(y, 0, 0.6) || near(y, 90, 0.6)); })());

// ---- distort
const sq = { subs: [{ closed: true, op: "add", pts: [Q.anchor(0, 0), Q.anchor(100, 0), Q.anchor(100, 100), Q.anchor(0, 100)] }] };
const push = V.pushPull(sq, 60, 50, 50), a0 = push.subs[0].pts[0];
check("pushPull +60: the nodes go in 30 % toward the middle, the handles out (the sides bulge)", near(a0.x, 15) && near(a0.y, 15) && near(a0.oy, -30) && near(a0.ox, 23.333, 1e-3), a0);
const fpush = Q.flatten(push.subs[0], 0.5), side = fpush.filter(([x]) => Math.abs(x - 50) < 3).map(([, y]) => y);
check("…the top side's middle bulges above the old top", Math.min(...side) < 0, side);
const pull = V.pushPull(sq, -60, 50, 50), b0 = pull.subs[0].pts[0], fpull = Q.flatten(pull.subs[0], 0.5), side2 = fpull.filter(([x]) => Math.abs(x - 50) < 3).map(([, y]) => y);
check("pushPull -60 (pull): the nodes out, the sides in (a star)", b0.x < 0 && b0.y < 0 && Math.min(...side2) > 0, { b0, side2 });
const z = V.zipper(sq, 6, 4, false, false), fz = Q.flatten(z.subs[0], 0.5);
check("zipper: a zigzag 6 px either side of each side (4 waves a side)", z.subs[0].closed && Math.min(...fz.map((p) => p[1])) < -5 && Math.min(...fz.map((p) => p[1])) > -7 && z.subs[0].pts.length >= 4 * 4 * 2, { n: z.subs[0].pts.length, min: Math.min(...fz.map((p) => p[1])) });
const zs = V.zipper(sq, 6, 4, true, false), zr = V.zipper(sq, 6, 4, false, true);
check("zipper Smooth = waves (smooth nodes); Random = teeth of different sizes, the same every time", zs.subs[0].pts.some((a) => a.smooth) && JSON.stringify(V.zipper(sq, 6, 4, false, true)) === JSON.stringify(zr) && JSON.stringify(zr) !== JSON.stringify(z));
const tw = V.twister(sq, 0.25, 50, 50), ft = Q.flatten(tw.subs[0], 0.5);
const cornerOut = ft.reduce((m, p) => (Math.hypot(p[0] - 50, p[1] - 50) > Math.hypot(m[0] - 50, m[1] - 50) ? p : m), [50, 50]);
check("twister 0.25: the corners (the rim) a quarter turn round, the middle of the sides less", Math.abs(Math.hypot(cornerOut[0] - 50, cornerOut[1] - 50) - Math.hypot(50, 50)) < 1.5 && ft.length > 40, cornerOut);
check("distortPath picks the kind; hashOf changes with the path", V.distortPath(sq, { kind: "zipper", amount: 6, freq: 4 }).subs[0].pts.length === z.subs[0].pts.length && V.hashOf(sq) !== V.hashOf(push) && V.hashOf(sq) === V.hashOf(JSON.parse(JSON.stringify(sq))));
check("an open line: zipper keeps its ends", (() => { const l = { subs: [{ closed: false, op: "add", pts: [Q.anchor(0, 0), Q.anchor(100, 0)] }] }, o = V.zipper(l, 5, 3, false, false).subs[0]; return !o.closed && near(o.pts[0].x, 0) && near(o.pts[o.pts.length - 1].x, 100); })());

// ---- the wiring
const ie = read("ext/imageeditdock/imageedit.js"), ui = read("ext/imageeditdock/pcui.js"), ev = read("ext/imageeditdock/pcenvelope.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json"));
check("Distort + Envelope in the Gradient group with icons; installed after Blend / Contour; ext.json after pcblend.js", /\["contour", "Contour Tool[^"]*"\], \["distort", "Distort Tool[^"]*"\], \["envelope", "Envelope Tool[^"]*"\](, \[[^\]]*\])*\] \},/.test(ui) && /distort: '<path/.test(ui) && /envelope: '<path/.test(ui) && /PCBlend\.install\(E\);[^\n]*\n\s*if \(win\.PCEnvelope/.test(ie) && ext.scripts.indexOf("pcenvelope.js") === ext.scripts.indexOf("pcblend.js") + 1 + (ext.scripts[ext.scripts.indexOf("pcblend.js") + 1] === "pcblendpath.js" ? 1 : 0));
check("the envelope is the layer's live warp patch (PCLiveWarp.set, one 4 x 4 patch - the text stays text); ⤓ Apply bakes a shape; a drag is one undo step", /LW\.set\(x, P, null, box\)/.test(ev) && /id="envApply"/.test(ev) && /id="envOff"/.test(ev) && /E\.commitLive\("envelope"\)/.test(ev) && /data-envm="straight"/.test(ev));
check("the distortion stays live while it is the last change (hash of the path), ✕ Clear puts the source back, ⊙ Centre", /d\.out === hashOf\(L\.shape\.path\)/.test(ev) && /id="dsOff"/.test(ev) && /id="dsC"/.test(ev) && /E\.commitLive\("distort"\)/.test(ev));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
