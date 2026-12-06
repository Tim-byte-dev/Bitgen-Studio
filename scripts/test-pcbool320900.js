#!/usr/bin/env node
/* bitGen Studio — 3.209.0: real booleans on vector shapes (ext/imageeditdock/pcbool.js) - the exact maths in Node
 * (areas against the ops sampled point by point, inclusion-exclusion, shared edges, holes, open parts) + pins on where it
 * is hooked in (bakeShape, the Pen, Path Selection, Merge, Shaping, the outlines drawn).
 * Tim (verbatim): "in image editor when a shape is subtracted from another shape, even a shape created by the pen tool,
 * treat it as a boolean operation for addition , union and intersection too. so the outlines will match the remaining shape" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const P = require("../ext/imageeditdock/pcpath.js"), B = require("../ext/imageeditdock/pcbool.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1 : t);
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const rect = (x, y, w, h, op) => Object.assign(P.fromShape({ kind: "rect", x, y, w, h }).subs[0], { op: op || "add" });
const circ = (cx, cy, r, op) => P.ellipseSub(cx, cy, r, r, op);
const A = (p) => (p ? B.area(p) : NaN);
/** the ops' own area, sampled on a fine grid (independent of the outlines) */
function sampled(p, opts, step) {
  const bb = P.bbox(p), s = step || 0.5; let n = 0;
  for (let x = bb.x + s / 2; x < bb.x + bb.w; x += s) for (let y = bb.y + s / 2; y < bb.y + bb.h; y += s) if (B.inside(p, x, y, opts)) n++;
  return n * s * s;
}
const signed = (sub) => P.signedArea(P.flatten(sub, 0.05));
const CA = A({ subs: [circ(0, 0, 40)] });            // a Bézier circle's own area (r 40)

// subtract
let p = { subs: [rect(0, 0, 200, 100), circ(200, 50, 40, "subtract")] }, r = B.areaOf(p);
check("rect − a circle on its edge: ONE outline, area = rect − half the circle", r && r.subs.length === 1 && near(A(r), 20000 - CA / 2, 0.5), r && [r.subs.length, A(r), 20000 - CA / 2]);
const pts = r ? r.subs[0].pts.map((a) => [a.x, a.y]) : [];
check("…its corners stay exact (0,0 / 200,0 / 200,100 / 0,100), the cut meets the edge at y 10 / 90 and its middle anchor is the circle's (160,50)",
  [[0, 0], [200, 0], [200, 100], [0, 100], [200, 10], [200, 90], [160, 50]].every(([x, y]) => pts.some((q) => near(q[0], x, 1e-6) && near(q[1], y, 1e-6))), pts);
check("…the cut follows the circle's own curve (smooth anchor at 160,50 with handles 22 px long)", r && r.subs[0].pts.some((a) => near(a.x, 160, 1e-6) && a.smooth && near(Math.hypot(a.ox - a.x, a.oy - a.y), 40 * 0.5522847, 0.01)));
p = { subs: [rect(0, 0, 200, 100), circ(100, 50, 30, "subtract")] }; r = B.areaOf(p);
check("rect − a circle inside it: outer + hole, turned opposite ways, area = rect − circle", r && r.subs.length === 2 && Math.sign(signed(r.subs[0])) === -Math.sign(signed(r.subs[1])) && near(A(r), 20000 - A({ subs: [circ(0, 0, 30)] }), 0.5), r && r.subs.map(signed));
// union / intersect / exclude of two circles
const two = (op) => ({ subs: [circ(100, 100, 50), circ(160, 100, 50, op)] });
const U = B.areaOf(two("add"), { fresh: 1 }), I = B.areaOf(two("intersect")), X = B.areaOf(two("exclude")), C50 = A({ subs: [circ(0, 0, 50)] });
check("add (union) of two circles: one outline, matches the ops sampled", U && U.subs.length === 1 && near(A(U), sampled(two("add"), { fresh: 1 }), 20), U && [A(U), sampled(two("add"), { fresh: 1 })]);
check("intersect: one lens, 4 anchors; union + intersection = the two circles (inclusion-exclusion)", I && I.subs.length === 1 && I.subs[0].pts.length === 4 && near(A(U) + A(I), 2 * C50, 0.5), I && [I.subs[0].pts.length, A(U) + A(I), 2 * C50]);
check("exclude: union − intersection", X && near(A(X), A(U) - A(I), 0.5), X && [A(X), A(U) - A(I)]);
// shared edges, touching, nothing left
r = B.areaOf({ subs: [rect(0, 0, 100, 100), rect(100, 0, 100, 100, "add")] }, { fresh: 1 });
check("two squares sharing an edge, added: ONE rectangle of 4 corners (the shared edge gone, straight runs joined)", r && r.subs.length === 1 && r.subs[0].pts.length === 4 && near(A(r), 20000, 1e-6), r && r.subs.map((s) => s.pts.map((a) => [a.x, a.y])));
r = B.areaOf({ subs: [rect(0, 0, 100, 100), rect(50, 0, 100, 50, "subtract")] });
check("a square − a rectangle over its top-right corner on a shared top edge: an L of 6 corners", r && r.subs.length === 1 && r.subs[0].pts.length === 6 && near(A(r), 7500, 1e-6), r && r.subs.map((s) => s.pts.length));
r = B.areaOf({ subs: [rect(0, 0, 100, 100), rect(30, 100, 40, 50, "add")] }, { fresh: 1 });
check("a tab added under an edge (a T where they meet): one outline of 8 corners", r && r.subs.length === 1 && r.subs[0].pts.length === 8 && near(A(r), 12000, 1e-6), r && r.subs.map((s) => s.pts.length));
r = B.areaOf({ subs: [circ(50, 50, 40), circ(50, 50, 40, "subtract")] });
check("a circle − the same circle: nothing left", r && r.subs.length === 0, r);
r = B.areaOf({ subs: [circ(50, 50, 20), rect(0, 0, 100, 100, "subtract")] });
check("a cutter that covers it all: nothing left", r && r.subs.length === 0, r);
// holes, the fresh rule, pen-drawn outlines
const ring = B.areaOf({ subs: [circ(50, 50, 50), circ(50, 50, 30, "subtract")] });
check("a ring baked = outer + hole (all Add now)", ring && ring.subs.length === 2 && ring.subs.every((s) => s.op === "add"));
p = { subs: ring.subs.concat([circ(100, 50, 25, "subtract")]) }; r = B.areaOf(p, { fresh: 1 });
check("a baked ring (its hole a plain Add part) − a circle: the hole stays a hole, the bite is taken - one outline", r && r.subs.length === 1 && near(A(r), sampled(p, { fresh: 1 }), 15), r && [r.subs.length, A(r), sampled(p, { fresh: 1 })]);
const inner = Object.assign(P.reverseSub(circ(50, 50, 20)), { op: "add" });
check("a part ADDED inside (drawn the other way round) is a union with fresh - not a hole", near(A(B.areaOf({ subs: [circ(50, 50, 40), inner] }, { fresh: 1 })), A({ subs: [circ(0, 0, 40)] }), 0.5));
const penPoly = { closed: true, op: "add", pts: [[0, 0], [120, 10], [60, 40], [140, 90], [10, 100]].map(([x, y]) => P.anchor(x, y)) };
p = { subs: [penPoly, circ(60, 50, 35, "subtract")] }; r = B.areaOf(p);
check("a pen-drawn outline (a concave polygon) − a circle: matches the ops sampled", r && near(A(r), sampled(p), 15), r && [A(r), sampled(p)]);
const curvy = { closed: true, op: "add", pts: [P.anchor(0, 50, 0, 80, 0, 20, true), P.anchor(100, 0, 60, 0, 140, 0, true), P.anchor(200, 50, 200, 20, 200, 80, true), P.anchor(100, 100, 140, 100, 60, 100, true)] };
p = { subs: [curvy, rect(80, -20, 40, 140, "subtract")] }; r = B.areaOf(p);
check("a smooth pen shape cut through the middle: two outlines, curves kept", r && r.subs.length === 2 && near(A(r), sampled(p), 15) && r.subs.every((s) => s.pts.some((a) => a.smooth)), r && [r.subs.length, A(r), sampled(p)]);
p = { subs: [{ closed: true, op: "add", pts: [[0, 0], [100, 100], [100, 0], [0, 100]].map(([x, y]) => P.anchor(x, y)) }, rect(40, -10, 20, 120, "add")] }; r = B.areaOf(p, { fresh: 1 });
check("a self-crossing bow tie + a bar: one outline, the right area", r && r.subs.length === 1 && near(A(r), sampled(p, { fresh: 1 }), 10), r && [r.subs.length, A(r), sampled(p, { fresh: 1 })]);
p = { subs: [rect(0, 0, 400, 300)].concat(Array.from({ length: 30 }, (_, i) => circ(20 + i * 13 % 380, 20 + (i * 37) % 260, 15 + (i % 5) * 6, "subtract"))) };
let t0 = Date.now(); r = B.areaOf(p); const ms = Date.now() - t0;
const S30 = sampled(p, null, 0.5);
check("30 overlapping cutters out of a rectangle: right area, under 2 s", r && near(A(r), S30, 60) && ms < 2000, r && [A(r), S30, ms]);
// bake / combine / outline / needs
r = B.bake({ subs: [rect(0, 0, 100, 100), circ(100, 50, 30, "subtract"), { closed: false, op: "add", pts: [P.anchor(0, 0), P.anchor(50, 80)] }] });
check("bake: the closed parts become one outline, an open part (a line) is kept as it is", r && r.subs.length === 2 && r.subs[0].closed && !r.subs[1].closed && r.subs[1].pts.length === 2, r && r.subs.map((s) => s.closed));
check("bake: nothing to join (one part) = null", B.bake({ subs: [rect(0, 0, 10, 10)] }) === null);
r = B.combine([{ path: { subs: [rect(0, 0, 100, 100)] }, op: "add" }, { path: { subs: [circ(100, 100, 40), circ(100, 100, 20, "subtract")] }, op: "subtract" }]);
check("combine (Shaping): a square − a ring on its corner = the square bitten by the ring, the ring's hole left in", r && near(A(r), 10000 - (A({ subs: [circ(0, 0, 40)] }) - A({ subs: [circ(0, 0, 20)] })) / 4, 1), r && A(r));
check("needs: parts joined by Subtract = yes, all Add = no", B.needs({ subs: [rect(0, 0, 10, 10), rect(5, 5, 10, 10, "subtract")] }) && !B.needs({ subs: [rect(0, 0, 10, 10), rect(5, 5, 10, 10, "add")] }));
global.PCBool = B; const BZ = require("../ext/imageeditdock/pcbezier.js");
const parts = BZ.parts({ path: { subs: [rect(0, 0, 200, 100), circ(200, 50, 40, "subtract")] }, strokeW: 2, strokeOn: true, line: {} });
check("a vector line's outline (pcbezier parts): the RESULT's one outline, not the whole cutter; the fill keeps the parts", parts.closedStroke.subs.length === 1 && parts.closedStroke.subs[0].pts.length === 7 && parts.fill.subs.length === 2, parts.closedStroke.subs.length);

// hooks
const EX = JSON.parse(src("ext/imageeditdock/ext.json")).scripts, DK = src("ext/imageeditdock/pcdockers.js"), PN = src("ext/imageeditdock/pcpen.js"), PB = src("ext/imageeditdock/pcpropbar.js"), PA = src("ext/imageeditdock/pcpath.js"), BZS = src("ext/imageeditdock/pcbezier.js");
check("ext.json: pcbool.js right after pcpath.js, before pcbezier.js", EX.indexOf("pcbool.js") === EX.indexOf("pcpath.js") + 1 && EX.indexOf("pcbezier.js") === EX.indexOf("pcbool.js") + 1);
check("bakeShape: exact first (PCBool.bake with fresh), the pixel way after, vector LINES no longer refused (only an even-odd star)",
  /function bakeShape\(L, opts\)/.test(DK) && /let p = PB \? PB\.bake\(s\.path, \{ fresh \}\) : null;/.test(DK) && /if \(s\.line && s\.line\.evenodd\) return false;/.test(DK) && !/s\.line \|\| !s\.path/.test(DK));
check("Shaping's areaPath: PCBool.combine first", /const r = PB\.combine\(paths\.map\(\(\{ path, step \}\) => \(\{ path, op: step \}\)\)\); if \(r\) return r;/.test(DK));
check("the Shape tool's modes and the property bar's modes bake with the new parts as fresh",
  /E\.bakeShape\(into, \{ fresh: add\.subs\.filter\(\(q\) => q\.closed && q\.pts\.length > 1\)\.length \}\)/.test(PN) && /E\.bakeShape\(T, \{ fresh: T\.shape\.path\.subs\.length - n0 \}\)/.test(PB));
check("the Pen: closing a part on a shape layer (and the Freeform Pen) = bakeDrawn", /if \(p && p\.close\) \{ cur = null; bakeDrawn\(targetInfo\(\), p\.s\); \}/.test(PN) && /if \(sub\.closed\) bakeDrawn\(info, info\.path\.subs\.length - 1\);/.test(PN) && /function bakeDrawn\(info, s\)/.test(PN));
check("Path Selection keeps parts as parts (their outline drawn as the result); ⧉ Merge Components exact first",
  /once\("path operation", \(\) => \{ const p = Q\.clone\(info\.path\); for \(const s of csel\) if \(p\.subs\[s\]\) p\.subs\[s\]\.op = op; writePath\(info, p\); \}\);/.test(PN) && /root\.PCBool && root\.PCBool\.areaOf\(closed\)\) \|\| Q\.fromMask/.test(PN));
check("drawn outlines follow the result: pcpath drawPathShape + pcbezier parts use PCBool.outline", /root\.PCBool \? root\.PCBool\.outline\(closed\) : null/.test(PA) && /closedStroke: ob \|\| \{ subs: closed \}/.test(BZS));
check("server.js untouched by this", !/pcbool/.test(src("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
