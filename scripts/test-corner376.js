#!/usr/bin/env node
/* bitGen Studio 3.376.0: ◎ LIVE CORNERS (ext/imageeditdock/pclivecorner.js - the pure geometry; the real drags in test-corner376-ui).
 * Tim (14 Dec, an Illustrator card): round corner = click & drag, inverted round = Alt + click & drag, chamfer = Alt + double-click & drag -
 * "can we add this to image-editor all shape /line/pen tools and sketcher please" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const C = require(path.join(ROOT, "ext", "imageeditdock", "pclivecorner.js"));
const A = (x, y) => ({ x, y, ix: x, iy: y, ox: x, oy: y, smooth: false });
const square = () => ({ subs: [{ closed: true, op: "add", pts: [A(0, 0), A(100, 0), A(100, 100), A(0, 100)] }] });
const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
let cs = C.corners(square());
check("a square: four sharp corners, 90° each, the bisector pointing inside", cs.length === 4 && cs.every((c) => near(c.theta, Math.PI / 2, 1e-9)) && near(cs[0].b[0], Math.SQRT1_2) && near(cs[0].b[1], Math.SQRT1_2), cs.map((c) => [c.i, c.b]));
let r = C.setCorner(square(), 0, 0, 20, "round"), p = r.path.subs[0].pts;
check("round 20 at the top left: two anchors (0,20)-(20,0), handles toward the corner (4/3 tan(22.5°) r)", r.ok && p.length === 5 && near(p[0].x, 0) && near(p[0].y, 20) && near(p[1].x, 20) && near(p[1].y, 0) && near(p[0].oy, 20 - 4 / 3 * Math.tan(Math.PI / 8) * 20, 1e-6) && near(p[1].ix, 20 - 4 / 3 * Math.tan(Math.PI / 8) * 20, 1e-6), p.slice(0, 2));
check("…both anchors recorded (cr: round, r 20, the corner 0,0)", p[0].cr && p[1].cr && p[0].cr.id === p[1].cr.id && p[0].cr.kind === "round" && p[0].cr.r === 20 && p[0].cr.cx === 0);
cs = C.corners(r.path);
check("…corners() still finds it (recorded, r 20, round) and the other three", cs.length === 4 && cs.some((c) => c.rec && c.r === 20 && c.kind === "round" && near(c.C[0], 0) && near(c.C[1], 0)), cs.map((c) => [c.i, c.rec, c.r]));
const inv = C.setCorner(square(), 0, 2, 20, "inverted").path.subs[0].pts;
// bottom right (100,100): S (100,80), E (80,100); the arc is a circle round (100,100): its handles point toward the inside (x < 100, y < 100)
check("inverted 20 at the bottom right: S (100,80) E (80,100), the arc round the corner itself (handles bend in toward it)", near(inv[2].x, 100) && near(inv[2].y, 80) && near(inv[3].x, 80) && near(inv[3].y, 100) && inv[2].ox < 100 && near(inv[2].oy, 80) && near(inv[3].ix, 80) && inv[3].iy < 100 && inv[2].cr.kind === "inverted", inv.slice(2, 4));
const ch = C.setCorner(square(), 0, 1, 30, "chamfer").path.subs[0].pts;
check("chamfer 30 at the top right: a straight cut (70,0)-(100,30), no handles", near(ch[1].x, 70) && near(ch[1].y, 0) && near(ch[2].x, 100) && near(ch[2].y, 30) && near(ch[1].ox, 70) && near(ch[2].ix, 100) && ch[1].cr.kind === "chamfer", ch.slice(1, 3));
const big = C.setCorner(square(), 0, 0, 500, "round").path.subs[0].pts;
check("a radius too big for the sides: cut to half of each side", big[0].y <= 50 && big[1].x <= 50 && big[0].y > 49.9, [big[0], big[1]]);
const back = C.setCorner(r.path, 0, 0, 0, "round").path.subs[0].pts;
check("a rounded corner set to 0: sharp again at (0,0), 4 anchors, no record", back.length === 4 && near(back[0].x, 0) && near(back[0].y, 0) && !back[0].cr, back);
const re = C.setCorner(r.path, 0, 0, 10, "chamfer").path.subs[0].pts;
check("a rounded corner made a chamfer 10: unrounded first, then cut at (0,10)-(10,0)", re.length === 5 && near(re[0].y, 10) && near(re[1].x, 10) && re[0].cr.kind === "chamfer", re.slice(0, 2));
// the pair moved (Direct Selection): the corner is where its sides meet, not the old record
const moved = JSON.parse(JSON.stringify(r.path)); moved.subs[0].pts[0].x = 0; moved.subs[0].pts[0].y = 30; moved.subs[0].pts[0].iy = 30; moved.subs[0].pts[0].oy = 30;
const u = C.unround(moved, 0, 0);
check("unround: the corner where its sides meet (here still 0,0)", near(u.path.subs[0].pts[u.i].x, 0) && near(u.path.subs[0].pts[u.i].y, 0) && u.path.subs[0].pts.length === 4);
// the wrap-around pair (the last anchor + the first)
const wrap = C.setCorner(square(), 0, 3, 20, "round").path;   // bottom left: S (20,100)? its in side comes from (100,100) -> (0,100)
const wp = wrap.subs[0].pts;
check("rounding the last anchor of a closed path: S on the side in, E on the side out", wp.length === 5 && near(wp[3].x, 20) && near(wp[3].y, 100) && near(wp[4].x, 0) && near(wp[4].y, 80), wp.slice(3));
check("…and back to sharp", C.setCorner(wrap, 0, 3, 0).path.subs[0].pts.length === 4);
// a polyline (an open pen path): its ends are no corners, its middle is
const line = { subs: [{ closed: false, op: "add", pts: [A(0, 0), A(50, 0), A(50, 50)] }] };
cs = C.corners(line);
check("an open pen path / line: only its middle anchor is a corner", cs.length === 1 && cs[0].i === 1, cs.map((c) => c.i));
check("…rounded: an arc between (40,0) and (50,10)", (() => { const q = C.setCorner(line, 0, 1, 10, "round").path.subs[0].pts; return q.length === 4 && near(q[1].x, 40) && near(q[2].y, 10); })());
// curved sides are left alone (no widget)
const curvy = square(); curvy.subs[0].pts[0].ox = 30; curvy.subs[0].pts[0].oy = -20;
cs = C.corners(curvy);
check("a corner with a curved side gets no widget (only straight-sided corners)", !cs.some((c) => c.i === 0 || c.i === 1), cs.map((c) => c.i));
// the drag: along the bisector -> the radius; the widget at the arc's middle
const c0 = C.corners(square())[0];
const rr = C.rFromDrag(c0, 10, 10), d = Math.hypot(10, 10);
check("rFromDrag: 14.1 px along the bisector of a 90° corner = r 34.1 (the arc's middle there)", near(rr, d * Math.SQRT1_2 / (1 - Math.SQRT1_2), 1e-6), rr);
check("…outwards = 0", C.rFromDrag(c0, -5, -5) === 0);
const w = C.widgetAt(c0, rr, 12);
check("widgetAt: at the arc's middle once rounded (10,10), else 12 px in", near(w[0], 10, 1e-6) && near(w[1], 10, 1e-6) && near(C.widgetAt(c0, 0, 12)[0], 12 * Math.SQRT1_2, 1e-9), w);
const M = read("ext", "imageeditdock", "pclivecorner.js");
check("the tools: Move, Shape, the Pen tools, Direct / Path Selection, Custom Shape", /\["move", "shape", "pen", "freepen", "addanchor", "delanchor", "convanchor", "directsel", "pathsel", "customshape"\]/.test(M));
check("Alt = inverted, Alt twice within 400 ms on the same widget = chamfer, Shift = every corner, one undo step (liveSet / commitLive)", /now - lastAlt\.t < 400 \? "chamfer" : "inverted"/.test(M) && /const all = ev\.shiftKey/.test(M) && /E\.commitLive\(/.test(M) && /E\.liveSet\(drag\.T\.L/.test(M));
check("wired: ext.json after pcpickmove.js, installed after PCPickMove", /"pcpickmove\.js", "pclivecorner\.js"/.test(read("ext", "imageeditdock", "ext.json")) && /PCPickMove\.install\(E\);[^\n]*\n\s*if \(win\.PCLiveCorner && win\.PCLiveCorner\.install\) win\.PCLiveCorner\.install\(E\);/.test(read("ext", "imageeditdock", "imageedit.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
