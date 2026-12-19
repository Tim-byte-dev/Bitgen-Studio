#!/usr/bin/env node
/* bitGen Studio 3.238.0: the image editor's envelope from the TOP OBJECT, Make with Mesh and a one-key blend - pcenvtop.js
 * (outlineOf, orient, cornersOf, sidesOf, resample, coonsAt, cubicThrough, latticeFor, fit, gridSize, pairs) + the wiring.
 * Tim (a screenshot of the usual vector suite's Ctrl+Alt+C / B / M): "can we do this in image editor?" */
"use strict";
const fs = require("fs"), path = require("path");
const V = require("../ext/imageeditdock/pcenvtop.js"), Q = require("../ext/imageeditdock/pcpath.js"), X = require("../ext/imageeditdock/pcmesh.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const area = (p) => Math.abs(V.signedArea(p));
/** a box's outline (u, v in 0..1) mapped through the lattice - dense */
function mappedBox(m, n) {
  const out = [], s = n || 200;
  for (let i = 0; i < s; i++) out.push(X.latPoint(m.P, m.G, i / s, 0));
  for (let i = 0; i < s; i++) out.push(X.latPoint(m.P, m.G, 1, i / s));
  for (let i = 0; i < s; i++) out.push(X.latPoint(m.P, m.G, 1 - i / s, 1));
  for (let i = 0; i < s; i++) out.push(X.latPoint(m.P, m.G, 0, 1 - i / s));
  return out;
}

// ---- the cubic through four points
{
  const c = [[0, 0], [30, 80], [90, -40], [120, 10]], at = (t) => [0, 1].map((k) => (1 - t) ** 3 * c[0][k] + 3 * (1 - t) ** 2 * t * c[1][k] + 3 * (1 - t) * t * t * c[2][k] + t ** 3 * c[3][k]);
  const h = V.cubicThrough(c[0], at(1 / 3), at(2 / 3), c[3]);
  check("cubicThrough: a cubic's own points at 1/3, 2/3 give back its handles", near(h[0][0], 30) && near(h[0][1], 80) && near(h[1][0], 90) && near(h[1][1], -40), h);
}

// ---- a rectangle: the envelope is the box itself (no bend)
{
  const m = V.fit(Q.fromShape({ kind: "rect", x: 10, y: 20, w: 200, h: 100 }));
  check("fit(rect): corners = the rectangle's corners", !m.err && [[10, 20], [210, 20], [210, 120], [10, 120]].every((p, i) => near(m.corners[i][0], p[0], 1e-6) && near(m.corners[i][1], p[1], 1e-6)), m.corners);
  check("fit(rect): an 8 x 8 grid ((3·8+1)² points)", m.G.c === 8 && m.G.r === 8 && m.P.length === 25 * 25 && m.G.us.length === 9);
  const pts = [[0, 0], [0.5, 0.5], [0.25, 0.8], [1, 1]].map(([u, v]) => X.latPoint(m.P, m.G, u, v));
  check("fit(rect): the mapping is the plain box (u, v) -> (10 + 200u, 20 + 100v)", [[10, 20], [110, 70], [60, 100], [210, 120]].every((p, i) => near(pts[i][0], p[0], 0.01) && near(pts[i][1], p[1], 0.01)), pts);
}

// ---- an ellipse: the corners at the points nearest its box's corners, the box's outline lies ON the ellipse, areas match
{
  const a = 100, b = 60, cx = 150, cy = 100, m = V.fit(Q.fromShape({ kind: "ellipse", x: cx - a, y: cy - b, w: 2 * a, h: 2 * b }));
  const tl = m.corners[0], k = (p) => ((p[0] - cx) / a) ** 2 + ((p[1] - cy) / b) ** 2;
  check("fit(ellipse): TL corner on the ellipse, up-left of the middle", Math.abs(k(tl) - 1) < 0.01 && tl[0] < cx - 40 && tl[1] < cy - 20, tl);
  check("fit(ellipse): the 4 corners exact - the lattice's corners ARE them", [[0, 0], [1, 0], [1, 1], [0, 1]].every(([u, v], i) => { const p = X.latPoint(m.P, m.G, u, v); return near(p[0], m.corners[i][0], 1e-3) && near(p[1], m.corners[i][1], 1e-3); }));
  const ring = mappedBox(m), worst = Math.max(...ring.map((p) => Math.abs(Math.sqrt(k(p)) - 1)));
  check("fit(ellipse): the content's box outline follows the ellipse (every point within 0.5%)", worst < 0.005, worst);
  const ae = Math.PI * a * b, am = area(ring);
  check("fit(ellipse): the bent box's area = the ellipse's (within 0.5%)", Math.abs(am - ae) / ae < 0.005, [am, ae]);
  const mid = X.latPoint(m.P, m.G, 0.5, 0.5);
  check("fit(ellipse): the box's middle lands at the ellipse's middle", near(mid[0], cx, 0.5) && near(mid[1], cy, 0.5), mid);
}

// ---- a two-lobed outline (two overlapping circles' union): still a clean patch, area exact, no fold
{
  const poly = [];
  for (let i = 0; i < 400; i++) {                        // the union's outline: left circle (−40, 0) r 60, right circle (40, 0) r 60
    const t = (i / 400) * 2 * Math.PI, x = Math.cos(t), y = Math.sin(t);
    const pL = [-40 + 60 * x, 60 * y], pR = [40 + 60 * x, 60 * y];
    if (Math.hypot(pL[0] - 40, pL[1]) >= 60) poly.push(pL);
  }
  for (let i = 0; i < 400; i++) { const t = (i / 400) * 2 * Math.PI, x = Math.cos(t), y = Math.sin(t), p = [40 + 60 * x, 60 * y]; if (Math.hypot(p[0] + 40, p[1]) >= 60) poly.push(p); }
  // order them round the middle
  poly.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
  const sub = Q.fromPolygon(poly.map(([x, y]) => [x + 200, y + 200]), true, 0.05, 20);
  const m = V.fit({ subs: [sub] }), ring = mappedBox(m), ao = area(V.outlineOf({ subs: [sub] })), am = area(ring);
  check("fit(two lobes): the bent box's area = the outline's (within 1%)", Math.abs(am - ao) / ao < 0.01, [am, ao]);
  let folds = 0; const G = 24;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => X.latPoint(m.P, m.G, u / G, v / G));
    if (V.signedArea(p) <= 0) folds++;
  }
  check("fit(two lobes): no cell turned over (every little cell keeps its winding)", folds === 0, folds);
}

// ---- corners / sides: a counter-clockwise outline gives the same; sides run left->right / top->bottom
{
  const sq = [[0, 0], [100, 0], [100, 50], [0, 50]], d = V.outlineOf({ subs: [Q.fromPolygon(sq, true, 0.1, 10)] });
  const s1 = V.sidesOf(d), s2 = V.sidesOf(d.slice().reverse());
  const ends = (s) => [s.top[0], s.top[s.top.length - 1], s.bottom[0], s.bottom[s.bottom.length - 1], s.left[0], s.left[s.left.length - 1]].map((p) => p.map(Math.round).join(","));
  check("sidesOf: top TL->TR, bottom BL->BR, left TL->BL - either winding", ends(s1).join(" ") === "0,0 100,0 0,50 100,50 0,0 0,50" && ends(s2).join(" ") === ends(s1).join(" "), [ends(s1), ends(s2)]);
  const R = V.resample([[0, 0], [10, 0], [10, 30]], 4);
  check("resample: evenly by length, the ends kept", R.length === 5 && R[1].join() === "10,0" && R[4].join() === "10,30", R);
  check("outlineOf: an open line has no outline", V.fit({ subs: [{ closed: false, pts: [Q.anchor(0, 0), Q.anchor(50, 50)] }] }).err);
  check("gridSize: 1..20, 4 by default", V.gridSize(0) === 4 && V.gridSize(50) === 20 && V.gridSize(3.4) === 3 && V.gridSize("x") === 4);
  check("pairs: bottom-to-top neighbours", JSON.stringify(V.pairs(["a", "b", "c"])) === '[["a","b"],["b","c"]]');
}

// ---- the wiring
{
  const ext = JSON.parse(read("ext/imageeditdock/ext.json")), src = read("ext/imageeditdock/pcenvtop.js"), ie = read("ext/imageeditdock/imageedit.js"), ui = read("ext/imageeditdock/pcui.js");
  check("ext.json: pcenvtop.js right after pcboolpick.js", ext.scripts[ext.scripts.indexOf("pcboolpick.js") + 1] === "pcenvtop.js");
  check("imageedit: PCEnvTop.install after PCBoolPick", ie.indexOf("PCEnvTop.install(E)") > ie.indexOf("PCBoolPick.install(E)"));
  check("the keys: Ctrl+Alt+C / M / B registered (Layer menu)", /"env\.top", "Envelope: Make with Top Object", "Ctrl\+Alt\+C"/.test(src) && /"env\.mesh", [^\n]*"Ctrl\+Alt\+M"/.test(src) && /"obj\.blend", [^\n]*"Ctrl\+Alt\+B"/.test(src) && /"env\.release"/.test(src));
  check("Ctrl+Alt+C with nothing that fits = Canvas Size… (pcui lastKey)", /E\.ui\.lastKey = a/.test(ui) && /lastKey === "Alt\+Ctrl\+C"[^\n]*image\.canvas/.test(src));
  check("the top shape is kept hidden (envTop on the content's holder, visible = false) - one structOp", /h\.envTop = p\.top\.id/.test(src) && /p\.top\.visible = false/.test(src) && /structOp\("envelope: make with top object"/.test(src));
  check("blend: the pairs' steps merged into ONE undo step", /S\.undo\.splice\(n0\)/.test(src));
  const sc = JSON.parse(read("docs/shortcuts.json")), rows = JSON.stringify(sc);
  check("docs/shortcuts.json: the three keys listed", /Ctrl\+Alt\+C","Envelope: Make with Top Object/.test(rows) && /Ctrl\+Alt\+M","Envelope: Make with Mesh/.test(rows) && /Ctrl\+Alt\+B","Blend the [Pp]icked [Ss]hapes/.test(rows));   // 3.460.0: the editor's own label
}

console.log(`\n${pass} passed, ${fail} failed`);
console.log(fail ? "RESULT: FAIL" : "RESULT: PASS");
process.exit(fail ? 1 : 0);
