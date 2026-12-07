#!/usr/bin/env node
/* bitGen Studio 3.239.0: the star / polygon edited the usual vector-suite way - symmetric nodes (pcstar.js, pure) + the wiring.
 * Tim: "can you make the star tool like coreldraws star tool, so user can select number of points, all the points move when 1
 * point moves, user can add a node to the segment and it is automatically added to all segments, when that node moves all the
 * nodes move, but also allow segments to be curved with bezier handles on the selected node" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = require("../ext/imageeditdock/pcstar.js"), Q = require("../ext/imageeditdock/pcpath.js"), P = require("../ext/imageeditdock/pcdraw.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-3);
const pts = (p) => p.subs[0].pts;
const same = (p, q, e) => pts(p).length === pts(q).length && pts(p).every((a, i) => ["x", "y", "ix", "iy", "ox", "oy"].every((k) => near(a[k], pts(q)[i][k], e || 2e-3)));
/** dense samples of a closed path (to compare shapes) */
function samples(p, N) { const out = []; for (const c of Q.segs(p.subs[0])) for (let k = 0; k < (N || 12); k++) { const t = k / (N || 12), u = 1 - t; out.push([u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6], u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7]]); } return out; }
const distTo = (p, x, y) => (Q.nearestSeg(p, x, y) || { d: 1e9 }).d;
const F = { cx: 200, cy: 150, w: 200, h: 160, rot: 0.3 };
const star = (n, sh, f) => ({ type: "star", frame: f || F, points: n, sharp: sh });
const withUnit = (g) => Object.assign({}, g, { unit: S.unitDefault(g) });
/** the wedge node j of every copy in the wedge's own place (turned back) */
const copiesBack = (g, j) => { const n = S.nOf(g), m = S.unitOf(g).length, p = S.path(g); return Array.from({ length: n }, (_, k) => { const a = pts(p)[k * m + j]; return S.unitPt(g, k, a.x, a.y); }); };
const allSame = (list, e) => list.every((q) => near(q[0], list[0][0], e || 2e-3) && near(q[1], list[0][1], e || 2e-3));
const ptOf = (g, k, j) => pts(S.path(g))[k * S.unitOf(g).length + j];

try {
  // 1. an unedited wedge = the old generators exactly
  check("a star's wedge turned round = starPath (5 / 53, 7 / 80, 12 / 20; turned ellipse frame)",
    [[5, 53], [7, 80], [12, 20]].every(([n, sh]) => same(S.path(withUnit(star(n, sh))), P.starPath(F, n, sh))));
  check("a polygon's wedge (one node) = polygonPath (6 sides)", same(S.path(withUnit({ type: "polygon", frame: F, sides: 6 })), P.polygonPath(F, 6)));
  check("genPath: no unit = starPath as before; with a unit = the wedge turned round",
    same(P.genPath(star(5, 53)), P.starPath(F, 5, 53)) && P.genPath(Object.assign(withUnit(star(5, 53)), { unit: [Q.anchor(0, -1)] })).subs[0].pts.length === 5);

  // 2. one node dragged = every copy of it moved
  const g0 = withUnit(star(5, 53)), a2 = ptOf(g0, 2, 0);
  const g1 = S.moveNode(g0, 2, 0, a2.x, a2.y, a2.x + 20, a2.y - 10);
  const b2 = ptOf(g1, 2, 0);
  check("drag the 3rd point: it lands under the pointer", near(b2.x, a2.x + 20, 0.01) && near(b2.y, a2.y - 10, 0.01), [b2.x, b2.y, a2.x + 20, a2.y - 10]);
  check("…and all 5 points moved the same way (the same place in their own wedge), the inner ones stayed", allSame(copiesBack(g1, 0)) && !near(copiesBack(g1, 0)[0][0], 0, 1e-3) && same({ subs: [{ pts: [ptOf(g1, 3, 1)] }] }, { subs: [{ pts: [ptOf(g0, 3, 1)] }] }));
  const g1r = S.moveNode(g0, 1, 0, ptOf(g0, 1, 0).x, ptOf(g0, 1, 0).y, ptOf(g0, 1, 0).x + 30, ptOf(g0, 1, 0).y + 5, true);
  check("Ctrl (radial): the node keeps its angle - only nearer / further", near(g1r.unit[0].x, 0, 1e-6) && g1r.unit[0].y < -1 + 1e-6 && g1r.unit[0].y !== -1, g1r.unit[0]);

  // 3. a node added on one side = on every side, the shape unchanged
  const g2 = S.insert(g0, 1, 0.4);
  check("add a node at 0.4 of side 2: the wedge has 3 nodes, the star 15", g2.unit.length === 3 && pts(S.path(g2)).length === 15);
  check("…the outline is the same shape (every new node ON the old outline)", samples(S.path(g2), 6).every(([x, y]) => distTo(S.path(g0), x, y) < 0.02));
  check("…the new node sits on every copy of that side", Array.from({ length: 5 }, (_, k) => ptOf(g2, k, 2)).every((a) => distTo(S.path(g0), a.x, a.y) < 0.02) && allSame(copiesBack(g2, 2)));
  const gL = S.insert(g0, 0, 0.5);
  check("a node on the side from the outer point to the inner one: the middle of it, on all five", gL.unit.length === 3 && near(gL.unit[1].x, (g0.unit[0].x + g0.unit[1].x) / 2, 1e-6));

  // 4. that node dragged = all of them; its handles curve every side
  const n2 = ptOf(g2, 4, 2), g3 = S.moveNode(g2, 4, 2, n2.x, n2.y, n2.x - 15, n2.y + 12);
  check("drag the new node on copy 5: every copy moves, the old nodes stay", allSame(copiesBack(g3, 2)) && near(ptOf(g3, 4, 2).x, n2.x - 15, 0.01) && same({ subs: [{ pts: [ptOf(g3, 1, 0), ptOf(g3, 1, 1)] }] }, { subs: [{ pts: [ptOf(g2, 1, 0), ptOf(g2, 1, 1)] }] }));
  const P3 = S.path(g3), hs = S.handleSpots(P3, 3, 4, 2);
  check("a straight side's handles = ghosts a third of the way along it", hs.length === 2 && hs.every((h) => h.ghost));
  const g4 = S.moveHandle(g3, 4, 2, "out", hs[1].x + 10, hs[1].y - 25);
  const o4 = ptOf(g4, 4, 2);
  check("drag the out handle: it lands under the pointer", near(o4.ox, hs[1].x + 10, 0.01) && near(o4.oy, hs[1].y - 25, 0.01), [o4.ox, o4.oy]);
  check("…every copy's side curves the same way (the handle turned with its copy)", Array.from({ length: 5 }, (_, k) => { const a = ptOf(g4, k, 2); return Math.hypot(a.ox - a.x, a.oy - a.y) > 1; }).every(Boolean)
    && (() => { const q = Array.from({ length: 5 }, (_, k) => { const a = ptOf(g4, k, 2); return S.unitPt(g4, k, a.ox, a.oy); }); return allSame(q); })());
  const g4s = S.setType(g4, 2, "symmetrical"), a4s = g4s.unit[2];
  check("Y (symmetrical): the in handle mirrors the out one", a4s.smooth && a4s.sym && near(a4s.ix - a4s.x, -(a4s.ox - a4s.x), 1e-6) && near(a4s.iy - a4s.y, -(a4s.oy - a4s.y), 1e-6));
  const g4c = S.moveHandle(g4s, 0, 2, "in", 0, 0, false), a4c = g4c.unit[2];
  check("a smooth node's handle dragged: the other turns with it", Math.abs((a4c.ix - a4c.x) * (a4c.oy - a4c.y) - (a4c.iy - a4c.y) * (a4c.ox - a4c.x)) < 1e-6);

  // 5. the side shared with the next copy (last node -> the next copy's first): a bend / to line reaches the first node's IN handle
  const s0 = ptOf(g0, 0, 1), e0 = ptOf(g0, 1, 0), mx = (s0.x + e0.x) / 2, my = (s0.y + e0.y) / 2;
  const g5 = S.bend(g0, 0, 1, 0.5, mx, my, mx + 12, my + 8);
  check("bend the side from an inner point to the next point: the curve passes the pointer", distTo(S.path(g5), mx + 12, my + 8) < 0.05);
  check("…and the top point's IN handle changed (the wedge's first node), on every copy", Math.hypot(g5.unit[0].ix - g5.unit[0].x, g5.unit[0].iy - g5.unit[0].y) > 1e-3 && Math.hypot(ptOf(g5, 3, 0).ix - ptOf(g5, 3, 0).x, ptOf(g5, 3, 0).iy - ptOf(g5, 3, 0).y) > 0.1);
  const g6 = S.segLine(g5, 1);
  check("╱ To line on that side: straight again", Math.hypot(g6.unit[0].ix - g6.unit[0].x, g6.unit[0].iy - g6.unit[0].y) < 1e-9 && Math.hypot(g6.unit[1].ox - g6.unit[1].x, g6.unit[1].oy - g6.unit[1].y) < 1e-9);
  const g7 = S.segCurve(g0, 0);
  check("⌒ To curve: handles at the thirds - still the same shape", samples(S.path(g7), 6).every(([x, y]) => distTo(S.path(g0), x, y) < 0.02) && Math.hypot(g7.unit[0].ox - g7.unit[0].x, g7.unit[0].oy - g7.unit[0].y) > 0.05);
  const g8 = S.setType(g0, 0, "smooth"), a8 = g8.unit[0];
  check("◠ Smooth on the top point: handles from BOTH neighbours (the previous copy's inner point too) - level at the top", a8.smooth && near(a8.iy, a8.y, 1e-6) && near(a8.oy, a8.y, 1e-6) && a8.ix < a8.x && a8.ox > a8.x);

  // 6. delete, count, sharpness, reset
  check("delete the added node: back to the plain wedge", (() => { const d = S.remove(g2, 2); return d.unit.length === 2 && same(S.path(d), S.path(g0)); })());
  check("delete: one node always stays", S.remove({ type: "polygon", frame: F, sides: 5, unit: [Q.anchor(0, -1)] }, 0) === null);
  const g9 = S.adapt(g2, Object.assign(JSON.parse(JSON.stringify(g2)), { points: 8 }));
  check("Points 5 -> 8: the edited wedge is spread for 8 (24 nodes), the top stays on top, the distances kept",
    pts(S.path(g9)).length === 24 && near(g9.unit[0].x, 0, 1e-6) && g9.unit.every((a, i) => near(Math.hypot(a.x, a.y), Math.hypot(g2.unit[i].x, g2.unit[i].y), 1e-6)) && near(Math.atan2(g9.unit[1].x, -g9.unit[1].y), Math.PI / 8, 1e-6));
  const g10 = S.adapt(g2, Object.assign(JSON.parse(JSON.stringify(g2)), { sharp: 80 }));
  check("Sharpness 53 -> 80: only the inner points move (to its radius), the added node stays", near(Math.hypot(g10.unit[1].x, g10.unit[1].y), S.irOf(80), 1e-6) && near(g10.unit[2].x, g2.unit[2].x, 1e-9) && near(g10.unit[0].y, -1, 1e-9));
  check("↺ Reset: the plain star again", same(P.genPath(S.reset(g3)), P.starPath(F, 5, 53)));
  check("frame turned / squashed: a drag still lands under the pointer (a 0° and a 47° frame)", [0, 0.82].every((rot) => { const f = { cx: 50, cy: 60, w: 300, h: 90, rot }, g = withUnit(star(6, 40, f)), a = ptOf(g, 4, 1), q = S.moveNode(g, 4, 1, a.x, a.y, a.x + 7, a.y + 9), b = ptOf(q, 4, 1); return near(b.x, a.x + 7, 0.01) && near(b.y, a.y + 9, 0.01); }));

  // 7. the wiring
  const ext = JSON.parse(read("ext/imageeditdock/ext.json")), src = read("ext/imageeditdock/pcstar.js"), ie = read("ext/imageeditdock/imageedit.js"), dr = read("ext/imageeditdock/pcdraw.js"), vl = read("ext/imageeditdock/pcvline.js");
  check("ext.json: pcstar.js right after pcenvtop.js; installed in imageedit.js after PCEnvTop", ext.scripts[ext.scripts.indexOf("pcenvtop.js") + 1] === "pcstar.js" && /PCEnvTop\.install\(E\);[^\n]*\n\s*if \(win\.PCStar && win\.PCStar\.install\) win\.PCStar\.install\(E\);/.test(ie));
  check("pcdraw: genPath takes the wedge (star / polygon), the bar's count / sharpness adapt it", /case "star": return gen\.unit && SU\(\) \? SU\(\)\.path\(gen\)/.test(dr) && /case "polygon": return gen\.unit && SU\(\)/.test(dr) && /SU\(\)\.adapt\(L\.shape\.gen, g\)/.test(dr));
  check("pcvline: the Shape tool's own nodes step aside on a live star", /tool === "shapetool" && !\(E\.starNodes && E\.starNodes\.owns\(\)\)/.test(vl));
  check("the Shape tool, the Star and the Polygon tools are wrapped; one undo step per edit (liveSet / commitLive, vline once)", /const TOOLS = \["shapetool", "cstar", "cpolygon"\]/.test(src) && /E\.commitLive\(/.test(src) && /V\.once\(label/.test(src));
  check("server.js untouched", !/pcstar/.test(read("misc/server.js")));
} catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
console.log(`\n${pass} passed, ${fail} failed`);
console.log(`RESULT: ${fail ? "FAIL" : "PASS"}`);
process.exit(fail ? 1 : 0);
