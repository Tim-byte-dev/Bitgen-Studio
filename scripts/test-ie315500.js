#!/usr/bin/env node
/* bitGen Studio 3.155.0 - 2D CONSTRAINTS ON VECTOR SHAPES, no sketch mode (pcshapecons.js): a shape's segments / anchors held
 * horizontal / vertical / parallel / perpendicular / equal / a length / an angle / coincident / a distance / fixed by the CAD sketch's
 * solver; the anchors just moved stay where they were put and the rest follow; the Bézier handles move with their anchor.
 * Tim: "adding the 2d constraints will be good" ("i prefer our workstyle without the need to go into a sketch mode").
 * The real run: scripts/test-ie315500-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const C = require(path.join(ROOT, "ext/imageeditdock/pcshapecons.js")), Q = require(path.join(ROOT, "ext/imageeditdock/pcpath.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const xy = (p) => p.subs[0].pts.map((a) => [Math.round(a.x * 100) / 100, Math.round(a.y * 100) / 100]);
const near = (a, b, e) => Math.abs(a - b) < (e || 0.01);
const cp = (o) => JSON.parse(JSON.stringify(o));

const rect = Q.fromShape({ kind: "rect", x: 10, y: 10, w: 100, h: 60 });
check("a rect as a path: 4 anchors, closed (segment i = anchor i to the next, the 4th wraps)", rect.subs[0].pts.length === 4 && rect.subs[0].closed && JSON.stringify(C.segEnds(rect, { s: 0, i: 3 })) === "[3,0]", xy(rect));
const open = { subs: [{ closed: false, pts: [Q.anchor ? Q.anchor(0, 0) : { x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 40 }].map((a) => Object.assign({ ix: a.x, iy: a.y, ox: a.x, oy: a.y }, a)) }] };
check("an open path: its last anchor has no segment (refs to it are skipped)", C.segEnds(open, { s: 0, i: 2 }) === null && !C.valid(open, { t: "len", a: { s: 0, i: 2 } }) && C.valid(open, { t: "len", a: { s: 0, i: 1 } }));

const box = [{ t: "horizontal", a: { s: 0, i: 0 } }, { t: "vertical", a: { s: 0, i: 1 } }, { t: "horizontal", a: { s: 0, i: 2 } }, { t: "vertical", a: { s: 0, i: 3 } }];
const m = C.model(rect, box.concat([{ t: "len", a: { s: 0, i: 0 }, v: 100 }, { t: "angle", a: { s: 0, i: 0 }, b: { s: 0, i: 1 }, v: 90, s: 1 }, { t: "dist", a: { s: 0, i: 0 }, b: { s: 0, i: 2 }, v: 5 }, { t: "fix", a: { s: 0, i: 0 }, x: 10, y: 10 }, { t: "bogus", a: { s: 0, i: 0 } }]));
check("model: every anchor a point, every segment a line; H / V / fix as constraints, length / angle / distance as dimensions, an unknown kind skipped",
  m.pts.length === 4 && m.ents.length === 4 && m.ents.every((e) => e.t === "line") && m.cons.map((c) => c.t).join() === "horizontal,vertical,horizontal,vertical,fix" && m.dims.map((d) => d.t).join() === "len,angle,dist", { c: m.cons.map((c) => c.t), d: m.dims.map((d) => d.t) });

const skew = cp(rect); skew.subs[0].pts[1].y = 20; skew.subs[0].pts[1].oy = 20; skew.subs[0].pts[1].iy = 20;
const r1 = C.solvePath(skew, box, []);
const p1 = xy(r1.path);
check("solve: a skewed quad + H / V / H / V = a rectangle again (moved as little as it can)", r1.ok && p1[0][1] === p1[1][1] && p1[2][1] === p1[3][1] && p1[0][0] === p1[3][0] && p1[1][0] === p1[2][0], p1);
check("the anchors' handles moved with them", r1.path.subs[0].pts.every((a) => near(a.ix, a.x) && near(a.iy, a.y) && near(a.ox, a.x) && near(a.oy, a.y)));
check("the path given is not touched", skew.subs[0].pts[1].y === 20);

const drag = cp(r1.path); drag.subs[0].pts[2].x += 30; drag.subs[0].pts[2].y += 15;
const r2 = C.solvePath(drag, box, [{ s: 0, i: 2 }]), p2 = xy(r2.path);
check("an anchor dragged (heavy): it stays where it was put, its neighbours follow (still a rectangle), the far corner keeps its place",
  r2.ok && near(p2[2][0], drag.subs[0].pts[2].x, 0.05) && near(p2[2][1], drag.subs[0].pts[2].y, 0.05) && near(p2[1][0], p2[2][0]) && near(p2[3][1], p2[2][1]) && near(p2[0][0], p1[0][0], 0.05) && near(p2[0][1], p1[0][1], 0.05), p2);

const L = { t: "len", a: { s: 0, i: 0 } }; Object.assign(L, C.measure(r2.path, L));
check("measure: a new Length takes the segment's length now", near(L.v, p2[1][0] - p2[0][0]), L);
L.v = 50; const r3 = C.solvePath(r2.path, box.concat([L]), [{ s: 0, i: 0 }]), p3 = xy(r3.path);
check("a Length typed (50): the segment is 50, still a rectangle, anchor 0 kept", r3.ok && near(p3[1][0] - p3[0][0], 50) && near(p3[2][0], p3[1][0]) && near(p3[0][0], p2[0][0], 0.05), p3);

const tri = { subs: [{ closed: true, pts: [[0, 0], [80, 0], [30, 50]].map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })) }] };
const A = { t: "angle", a: { s: 0, i: 0 }, b: { s: 0, i: 2 } }; Object.assign(A, C.measure(tri, A));
check("measure: an Angle between two segments (degrees) + its side", A.v > 0 && A.v < 180 && (A.s === 1 || A.s === -1), A);
const pe = C.solvePath(tri, [{ t: "perpendicular", a: { s: 0, i: 0 }, b: { s: 0, i: 1 } }], [{ s: 0, i: 0 }, { s: 0, i: 1 }]), q = pe.path.subs[0].pts;
check("perpendicular: segment 1 turned square to segment 0 (which keeps its place)", pe.ok && near((q[1].x - q[0].x) * (q[2].x - q[1].x) + (q[1].y - q[0].y) * (q[2].y - q[1].y), 0, 0.05) && near(q[0].x, 0, 0.05) && near(q[1].x, 80, 0.05), xy(pe.path));
const eq = C.solvePath(tri, [{ t: "equal", a: { s: 0, i: 0 }, b: { s: 0, i: 1 } }], [{ s: 0, i: 0 }, { s: 0, i: 1 }]), e = eq.path.subs[0].pts;
check("equal: two segments the same length", eq.ok && near(Math.hypot(e[1].x - e[0].x, e[1].y - e[0].y), Math.hypot(e[2].x - e[1].x, e[2].y - e[1].y), 0.05), xy(eq.path));
const co = C.solvePath(open, [{ t: "coincident", a: { s: 0, i: 0 }, b: { s: 0, i: 2 } }], [{ s: 0, i: 0 }]), o = co.path.subs[0].pts;
check("coincident: two anchors on one spot", co.ok && near(o[0].x, o[2].x, 0.05) && near(o[0].y, o[2].y, 0.05), xy(co.path));
const di = C.solvePath(open, [{ t: "dist", a: { s: 0, i: 0 }, b: { s: 0, i: 2 }, v: 20 }], [{ s: 0, i: 0 }]), dd = di.path.subs[0].pts;
check("distance: two anchors 20 apart", di.ok && near(Math.hypot(dd[2].x - dd[0].x, dd[2].y - dd[0].y), 20, 0.05), xy(di.path));
const fx = C.solvePath(open, [{ t: "fix", a: { s: 0, i: 1 }, x: 50, y: 0 }, { t: "dist", a: { s: 0, i: 0 }, b: { s: 0, i: 1 }, v: 10 }], []), ff = fx.path.subs[0].pts;
check("fix: a fixed anchor does not move (the other one goes)", fx.ok && near(ff[1].x, 50, 0.01) && near(ff[1].y, 0, 0.01) && near(Math.hypot(ff[1].x - ff[0].x, ff[1].y - ff[0].y), 10, 0.05), xy(fx.path));
const bad = C.solvePath(rect, box.concat([{ t: "len", a: { s: 0, i: 0 }, v: 50 }, { t: "len", a: { s: 0, i: 2 }, v: 80 }]), []);
check("constraints that fight (opposite sides of a rectangle 50 and 80) = not ok", !bad.ok, bad.err);
check("moved: the anchors that differ", JSON.stringify(C.moved(r1.path, drag)) === '[{"s":0,"i":2}]' && C.sameLayout(r1.path, drag) && !C.sameLayout(rect, open));
const gl = C.glyphs(r3.path, box.concat([L]));
const cy = (p3[0][1] + p3[2][1]) / 2;
check("glyphs: one per constraint, OUTSIDE the shape beside its segment (the top's above, the bottom's below); a 2nd on the same segment further out; the Length with its value",
  gl.length === 5 && gl.map((g) => g.text).join("|") === "═|‖|═|‖|↔ 50" && gl[0].y < p3[0][1] && gl[2].y > p3[2][1] && gl[1].x > p3[1][0] && gl[3].x < p3[0][0] && gl[4].y < gl[0].y && near(gl[4].x, gl[0].x) && cy > 0, gl.map((g) => [g.text, Math.round(g.x), Math.round(g.y)]));

/* the wiring */
const PS = rd("ext/imageeditdock/pcshapecons.js"), PEN = rd("ext/imageeditdock/pcpen.js"), BS = rd("ext/imageeditdock/pcbodyshape.js"), IE = rd("ext/imageeditdock/imageedit.js"), EX = JSON.parse(rd("ext/imageeditdock/ext.json"));
check("ext.json: pcshapecons.js right after pcbodyshape.js; imageedit.js installs it after PCBodyShape",
  EX.scripts.indexOf("pcshapecons.js") === EX.scripts.indexOf("pcbodyshape.js") + 1 && IE.indexOf("PCShapeCons.install(E)") > IE.indexOf("PCBodyShape.install(E)"));
const VL = rd("ext/imageeditdock/pcvline.js");
check("pcpen.js writePath(info, path, held): a shape with constraints goes through E.shapeCons.beforeWrite; the anchors the pointer moves are passed (Direct Selection, the Pen's Ctrl-drag / new anchor, nudges, the line tools' node drag / elastic / nudge)",
  /if \(E\.shapeCons && L\.shape\.cons && L\.shape\.cons\.length\) path = E\.shapeCons\.beforeWrite\(info, path, held\)/.test(PEN) && /Q\.moveAnchors\(sd\.orig, sd\.list, dx, dy\), sd\.list\)/.test(PEN) && (PEN.match(/, \[\[pd\.s, pd\.i\]\]\); redraw/g) || []).length === 2
  && /function stWrite\(info, p, held\) \{\n\s+E\.pen\.writePath\(info, p, held\)/.test(VL) && /stWrite\(info, Q\.moveAnchors\(sh\.orig, sh\.list, dx, dy\), sh\.list\)/.test(VL) && /stWrite\(info, p, sh\.list\)/.test(VL));
check("the 🧊 shape bar: 📐 Constraints (#pcConsMode) - on: its buttons in place of the 3D ones; the bar repaints when the picks / constraints change",
  /E\.shapeCons\.renderBar\(box, L, btn, sep\)\) return;/.test(BS) && /E\.shapeCons \? E\.shapeCons\.key\(L\)/.test(BS) && /"pcConsMode"/.test(PS) && /"pcCons_" \+ t/.test(PS) && /"pcConsV" \+ n/.test(PS) && /"pcConsX" \+ n/.test(PS));
check("picking: on the document, capturing (before every stage tool); Shift adds / takes out; segments within 7 px, anchors within 9 px",
  /doc\.addEventListener\("pointerdown"[\s\S]{0,200}E\.stage\.contains\(e\.target\)/.test(PS) && /hitAnchor\(p, x, y, 9 \/ z\)/.test(PS) && /g\.d <= 7 \/ z/.test(PS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
