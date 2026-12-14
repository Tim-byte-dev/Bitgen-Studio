#!/usr/bin/env node
/* bitGen Studio 3.379.0: ◎ LIVE CORNERS IN THE 📏 SKETCHER - a flat face's corners round / inverted / chamfer (ext/pushpulldock/ppcorner.js,
 * the pure part; the real drags in test-corner379-ui) and the maths now shared with the image editor (static/cornergeo.js).
 * Tim (14 Dec, an Illustrator card): round corner = click & drag, inverted round = Alt + click & drag, chamfer = Alt + double-click & drag -
 * "can we add this to image-editor all shape /line/pen tools and sketcher please" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const CG = require(path.join(ROOT, "static", "cornergeo.js"));
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppgeo.js"));
const C = require(path.join(ROOT, "ext", "pushpulldock", "ppcorner.js"));
const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
const nearP = (p, q, e) => p.every((x, k) => near(x, q[k], e));
const rect = () => { const M = G.newModel(); const F = G.addFace(M, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]]); return { M, F }; };
const pts = (M, F) => F.loops[0].map((i) => M.v[i]);
const at = (M, F, p) => C.corners(M, F).find((c) => nearP(c.C3, p));

// the shared maths
let g = CG.geo([0, 0], [0, 10], [10, 0]);
check("CornerGeo.geo: a square corner - 90°, a left turn here, the bisector between the sides", near(g.theta, Math.PI / 2) && near(g.phi, Math.PI / 2) && g.turn === 1 && near(g.b[0], Math.SQRT1_2) && near(g.b[1], Math.SQRT1_2), g);
const c0 = Object.assign({ C: [0, 0] }, g);
let a = CG.arcPts(c0, 2, "round");
check("arcPts round: S (0,2) .. E (2,0), every point 2 from the centre (2,2), one piece per 15° (7 points for 90°)", a.length === 7 && nearP(a[0], [0, 2]) && nearP(a[6], [2, 0]) && a.every((q) => near(Math.hypot(q[0] - 2, q[1] - 2), 2, 1e-9)), a);
a = CG.arcPts(c0, 2, "inverted");
check("arcPts inverted: every point 2 from the corner itself (a bite)", a.length === 7 && nearP(a[0], [0, 2]) && nearP(a[6], [2, 0]) && a.every((q) => near(Math.hypot(q[0], q[1]), 2, 1e-9)), a);
check("arcPts chamfer: just S and E", CG.arcPts(c0, 2, "chamfer").length === 2);
check("cut: r tan(φ/2), at most half a side; radiusOf back", near(CG.cut(g, 3), 3) && near(CG.cut(g, 50), 5 - 1e-6, 1e-5) && near(CG.radiusOf(g, 3), 3));
check("rFromDrag / widgetAt agree (the widget follows the pointer's spot on the bisector)", (() => { const r = CG.rFromDrag(c0, 4, 4), w = CG.widgetAt(c0, r, 0); return near(w[0], 4, 1e-9) && near(w[1], 4, 1e-9); })());
check("the image editor's pclivecorner.js uses the shared maths (static/cornergeo.js), and the page loads it before the extensions",
  /require\("\.\.\/\.\.\/static\/cornergeo\.js"\)/.test(read("ext", "imageeditdock", "pclivecorner.js")) && /CG\.cut\(g, r\)/.test(read("ext", "imageeditdock", "pclivecorner.js"))
  && read("static", "index.html").indexOf("/static/cornergeo.js") > 0 && read("static", "index.html").indexOf("/static/cornergeo.js") < read("static", "index.html").indexOf("<!-- ext:scripts -->"));

// a flat face
let { M, F } = rect();
let cs = C.corners(M, F);
check("a 2 × 1 m rectangle drawn on the ground: four sharp corners", cs.length === 4 && cs.every((c) => !c.rec && near(c.theta, Math.PI / 2)), cs.map((c) => c.C3));
let o = C.setCorner(M, F, at(M, F, [0, 0, 0]).C, 0.25, "round");
check("round 0.25 m at (0,0): the corner becomes a 6-piece arc from (0,0.25) to (0.25,0) - real vertices of the face's loop", o.ok && F.loops[0].length === 10 && pts(M, F).some((p) => nearP(p, [0, 0.25, 0])) && pts(M, F).some((p) => nearP(p, [0.25, 0, 0])), pts(M, F));
check("…the arc's points sit 0.25 from (0.25,0.25) - tangent to both sides", pts(M, F).filter((p) => p[0] < 0.26 && p[1] < 0.26).every((p) => near(Math.hypot(p[0] - 0.25, p[1] - 0.25), 0.25, 1e-6)));
check("…the face records it (F.cr: round, r 0.25, the corner 0,0,0)", Array.isArray(F.cr) && F.cr.length === 1 && F.cr[0].kind === "round" && near(F.cr[0].r, 0.25) && nearP(F.cr[0].c, [0, 0, 0]), F.cr);
cs = C.corners(M, F);
check("…corners() still finds four: the rounded one (recorded) and three sharp - none on the arc's own points", cs.length === 4 && cs.filter((c) => c.rec).length === 1 && nearP(cs.find((c) => c.rec).C3, [0, 0, 0]), cs.map((c) => [c.rec ? "rec" : "", c.C3]));
check("…the area is the rectangle less the corner's piece (about (1 - π/4)·0.25²)", near(G.faceArea(M, F), 2 - (1 - Math.PI / 4) * 0.0625, 1e-3), G.faceArea(M, F));
o = C.setCorner(M, F, at(M, F, [0, 0, 0]).C, 0.4, "round");
check("dragged again (0.4): changed, still one record, the arc from (0,0.4)", o.ok && F.cr.length === 1 && near(F.cr[0].r, 0.4) && pts(M, F).some((p) => nearP(p, [0, 0.4, 0])), F.cr);
o = C.setCorner(M, F, at(M, F, [0, 0, 0]).C, 0, "round");
G.gc(M);
check("back to 0: sharp again at (0,0,0), 4 corners, no record", o.ok && F.loops[0].length === 4 && pts(M, F).some((p) => nearP(p, [0, 0, 0])) && !F.cr, pts(M, F));
({ M, F } = rect());
C.setCorner(M, F, at(M, F, [2, 0, 0]).C, 0.3, "inverted");
check("inverted 0.3 at (2,0): its arc's points 0.3 from the corner itself - a bite out of the face", pts(M, F).filter((p) => p[0] > 1.6 && p[1] < 0.4).every((p) => near(Math.hypot(p[0] - 2, p[1]), 0.3, 1e-6)) && F.cr[0].kind === "inverted" && G.faceArea(M, F) < 2 - Math.PI * 0.09 / 4 + 1e-3, pts(M, F));
C.setCorner(M, F, at(M, F, [2, 1, 0]).C, 0.2, "chamfer");
check("chamfer 0.2 at (2,1): one straight cut (2,0.8)-(1.8,1)", pts(M, F).some((p) => nearP(p, [2, 0.8, 0])) && pts(M, F).some((p) => nearP(p, [1.8, 1, 0])) && F.cr.length === 2 && F.cr[1].kind === "chamfer");
o = C.setCorner(M, F, at(M, F, [2, 0, 0]).C, 0.3, "chamfer");
check("a recorded corner changed to another kind (inverted -> chamfer): sharp first, then cut - still two records", o.ok && F.cr.length === 2 && F.cr.some((r) => r.kind === "chamfer" && nearP(r.c, [2, 0, 0])) && !F.cr.some((r) => r.kind === "inverted"), F.cr);
({ M, F } = rect());
o = C.setCorner(M, F, at(M, F, [0, 1, 0]).C, 9, "round");
check("a radius too big: cut to half of the shorter side (0.5 m)", o.ok && near(o.t, 0.5, 1e-5), o);
({ M, F } = rect());
const r1 = C.setMany(M, F, C.corners(M, F).map(C.keyOf), 0.2, "round");
check("Shift = every corner: four records, the outline 4 × 7 points", r1.n === 4 && F.cr.length === 4 && F.loops[0].length === 28, r1);
check("…and the face still finds exactly four corners", C.corners(M, F).length === 4 && C.corners(M, F).every((c) => c.rec));

// saved and loaded
const J = JSON.parse(JSON.stringify(G.toJson(M)));
globalThis.PPCorner = C;
const M2 = G.fromJson(J), F2 = M2.f[0];
check("saved + loaded (ppgeo fromJson keeps F.cr, cleaned): the four rounded corners are still there", Array.isArray(F2.cr) && F2.cr.length === 4 && C.corners(M2, F2).filter((c) => c.rec).length === 4);
check("…a bad record is dropped on load", C.clean([{ r: 1, kind: "x", c: [0, 0, 0], s: [0, 1, 0], e: [1, 0, 0] }, { r: -1, c: [0, 0, 0], s: [0, 0, 0], e: [0, 0, 0] }, { c: "no" }]).length === 1 && C.clean([{ r: 1, kind: "x", c: [0, 0, 0], s: [0, 1, 0], e: [1, 0, 0] }])[0].kind === "round");

// a rectangle drawn ON another face: its hole in the host follows
{
  const M3 = G.newModel(), host = G.addFace(M3, [[-3, -3, 0], [3, -3, 0], [3, 3, 0], [-3, 3, 0]]), in1 = G.addFace(M3, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  check("a rectangle drawn on a face: the host has it as a hole", host.loops.length === 2 && host.loops[1].length === 4);
  const k = C.corners(M3, in1).find((c) => nearP(c.C3, [1, 1, 0]));
  check("…its corners show (shared only with the host's hole - the same outline)", C.corners(M3, in1).length === 4 && !!k);
  C.setCorner(M3, in1, k.C, 0.3, "round");
  check("…rounded: the host's hole follows (the same vertices, the other way round)", host.loops[1].length === in1.loops[0].length && new Set(host.loops[1]).size === new Set(in1.loops[0]).size && host.loops[1].every((i) => in1.loops[0].includes(i)), [host.loops[1].length, in1.loops[0].length]);
  check("…the host's hole runs the other way (still a hole), and the host shows no ◎ on it (only its own outline's corners)", (() => { const a0 = in1.loops[0], h = host.loops[1], p = h.indexOf(a0[0]), q = h.indexOf(a0[1]); return (p - q + h.length) % h.length === 1; })() && C.corners(M3, host).length === 4);
  C.setCorner(M3, in1, C.corners(M3, in1).find((c) => c.rec).C, 0, "");
  check("…back to sharp: the hole is a 4-corner square again", host.loops[1].length === 4 && in1.loops[0].length === 4);
}
// shared corners: none
{
  const M4 = G.newModel(); const F4 = G.addFace(M4, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  G.pushPull(M4, F4.id, 1);
  const top = M4.f.find((x) => G.faceNormal(M4, x)[2] > 0.99 && M4.v[x.loops[0][0]][2] > 0.5);
  check("a pushed box's top: no ◎ (each corner is shared with two side faces - that is an edge fillet, not a face's corner)", !!top && C.corners(M4, top).length === 0);
  const M5 = G.newModel(); const F5 = G.addFace(M5, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]]); G.addEdge(M5, [1, 0, 0], [1, 1, 0]);
  const L5 = M5.f.map((x) => C.corners(M5, x).length);
  check("a face split by a line: the two corners on the line show none, the outer ones do", M5.f.length === 2 && L5.every((n) => n === 2), L5);
  const M6 = G.newModel(); const F6 = G.addFace(M6, G.circlePts([0, 0, 0], 1, [0, 0, 1], 24)); F6.circ = "circle";
  check("a ◯ circle's face: none (round already)", C.corners(M6, F6).length === 0);
  const M7 = G.newModel(); const F7 = G.addFace(M7, G.circlePts([0, 0, 0], 1, [0, 0, 1], 6)); F7.circ = "polygon";
  C.setCorner(M7, F7, C.corners(M7, F7)[0].C, 0.1, "round");
  check("a ⬠ hexagon: six corners; one rounded - no longer a regular polygon (its circ mark goes)", C.corners(M7, F7).length === 6 && !F7.circ);
}
// a face standing up (on a wall): the same in its own plane
{
  const M8 = G.newModel(); const F8 = G.addFace(M8, [[0, 0, 0], [0, 2, 0], [0, 2, 1], [0, 0, 1]]);
  const k = C.corners(M8, F8).find((c) => nearP(c.C3, [0, 2, 1]));
  C.setCorner(M8, F8, k.C, 0.25, "round");
  const P8 = pts(M8, F8);
  check("a face standing up (x = 0): its corner (0,2,1) rounded in its own plane - every point still at x = 0, the arc 0.25 from (0,1.75,0.75)", P8.every((p) => near(p[0], 0)) && P8.filter((p) => p[1] > 1.7 && p[2] > 0.7).every((p) => near(Math.hypot(p[1] - 1.75, p[2] - 0.75), 0.25, 1e-6)), P8);
}
// snap / unsnap (the live drag)
{
  const { M, F } = rect(), s = C.snap(M, C.family(M, F)), v0 = M.v.length, l0 = F.loops[0].slice();
  C.setCorner(M, F, C.corners(M, F)[0].C, 0.3, "round"); C.unsnap(M, s);
  check("snap / unsnap: a live drag's change taken back exactly (vertices, loop, no record)", M.v.length === v0 && F.loops[0].join() === l0.join() && !F.cr);
}
// the wiring
const EJ = JSON.parse(read("ext", "pushpulldock", "ext.json")), SRC = read("ext", "pushpulldock", "ppcorner.js");
check("wired: ppcorner.js loads right after ppmesh.js (before pptools.js); ppgeo fromJson keeps F.cr through PPCorner.clean",
  EJ.scripts.indexOf("ppcorner.js") === EJ.scripts.indexOf("ppmesh.js") + 1 && EJ.scripts.indexOf("ppcorner.js") < EJ.scripts.indexOf("pptools.js") && /root\.PPCorner\.clean\(F\.cr\)/.test(read("ext", "pushpulldock", "ppgeo.js")));
check("the browser part: Alt = inverted, a second Alt press within 400 ms = chamfer, Shift = every corner, one commit per drag, Esc = back, the widget press never reaches the tools",
  /now - U\.lastAlt\.t < 400 \? "chamfer" : "inverted"/.test(SRC) && /const all = !!e\.shiftKey/.test(SRC) && /P\(\)\.commit\(label, D\.before\)/.test(SRC) && /e\.key === "Escape" && U\.drag/.test(SRC) && /e\.stopImmediatePropagation\(\); e\.preventDefault\(\); U\.lastEnd/.test(SRC));
check("misc/server.js untouched", !/ppcorner|cornergeo/.test(read("misc", "server.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
