#!/usr/bin/env node
/* bitGen Studio — 3.566.0: THE SKETCHER BUILDS A HOUSE - one hip roof over any right-angled outline (ppphiproof.js), the
 * building in its layers and the load-bearing walls (pplayers.js), a panel lift garage door and awning windows
 * (ppopstyles.js), a shared wall's frame and skirting, one slab under several rooms, electrical and other fittings.
 * Tim: "Please draw this house in sketcher using architectural workspace, use pattern for bricks, draw the frame with the
 * noggins, lintels etc. show load bearing walls ... garage panel lift door ... gutters, downpipes, foundation, footings" */
"use strict";
const path = require("path"), R0 = path.join(__dirname, ".."), E = (f) => path.join(R0, "ext", "pushpulldock", f);
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
globalThis.polygonClipping = require(path.join(R0, "static", "vendor", "polygon-clipping.umd.min.js"));
globalThis.H3HouseGeo = require(path.join(R0, "static", "housegeo.js"));
["ppclip:PPClip", "ppfurn:PPFurn", "ppprofile:PPProfile", "ppwalltype:PPWallType", "pphiproof:PPHipRoof", "ppopstyles:PPOpStyles", "pplayers:PPLayers", "ppplanx:PPPlanX", "ppstruct:PPStruct"].forEach((q) => { const [f, n] = q.split(":"); globalThis[n] = require(E(f + ".js")); });
const P = require(E("pparch.js")); globalThis.PPArch = P; const PL = require(E("ppplan.js")), HR = globalThis.PPHipRoof, LY = globalThis.PPLayers, SS = globalThis.PPStruct, WT = globalThis.PPWallType, F = globalThis.PPFurn, H = P.structH;
const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6), inP = (p, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const finite = (B) => B.polys.every((q) => q.rings.every((r) => r.every((p) => p.every(Number.isFinite))) && q.n.every(Number.isFinite)) && B.lines.concat(B.roofLines).every((l) => l.every((p) => p.every(Number.isFinite)));

/* ---- joining shapes that all but touch */
const CL = globalThis.PPClip.wrap(globalThis.polygonClipping), broke = (() => { let n = 0; const fake = { union: (...a) => { if (n++ < 2) throw new Error("Unable to pop()"); return globalThis.polygonClipping.union(...a); } }; const r = globalThis.PPClip.wrap(fake).union([[[0, 0], [1.00000004, 0], [1, 1], [0, 1], [0, 0]]], [[[1, 0], [2, 0], [2, 1], [1, 1], [1, 0]]]); globalThis.PPClip.wrap(globalThis.polygonClipping); return [n, r.length]; })();
check("a join that fails is tried again on a grid of a hundredth, a tenth, a whole millimetre (a house no longer falls into loose walls)", broke[0] === 3 && broke[1] === 1 && typeof CL.difference === "function", broke);

/* ---- the roof */
const zOn = (T, p) => { const L = T.filter((Q) => inP(p, Q)); if (L.length !== 1) return null; const Q = L[0]; let best = null; for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) { const a = Q[0], b = Q[i], c = Q[j], D = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (!best || Math.abs(D) > Math.abs(best[3])) best = [a, b, c, D]; } const [a, b, c, D] = best, u = ((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / D, v = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / D; return a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]); };
[["a rectangle", [[0, 0], [8, 0], [8, 5], [0, 5]], 4], ["an L", [[0, 0], [10, 0], [10, 4], [5, 4], [5, 9], [0, 9]], 6], ["a house with a bay, a porch and a notch", [[0, 0], [4, 0], [4, 3], [7, 3], [7, 0], [12, 0], [12, 8], [9, 8], [9, 10], [2, 10], [2, 8], [0, 8]], 12]].forEach(([n, ring, faces]) => {
  const ov = 0.45, G = HR.grow(ring, ov), T = HR.shape(ring, ov, 1, 0.4), area = T.reduce((s, Q) => s + HR.area2(Q), 0), R = HR.rects(G); let bad = 0, seen = 0;
  for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) { const p = [-0.45 + 0.013 + i * 12.9 / 60, -0.45 + 0.017 + j * 10.9 / 60]; if (!inP(p, G)) continue; seen++; const d = Math.max(...R.map((r) => Math.min(p[0] - r[0], r[2] - p[0], p[1] - r[1], r[3] - p[1]))), z = zOn(T, p); if (z === null || Math.abs(z - 1 - d * 0.4) > 0.002) bad++; }
  check("one roof over " + n + ": a slope for every eave (" + faces + "), covering the outline + its overhang exactly, every point at the pitch from its eave", T.length === faces && near(area, HR.area2(G), 1e-3) && bad === 0 && seen > 1000, { faces: T.length, area, want: HR.area2(G), bad, seen });
});
check("a wall at another angle: no such roof (the plain hip over its rectangle instead)", HR.square([[0, 0], [6, 0], [7, 4], [0, 4]]) === null);
const A = P.empty(), t = 0.251, rm = (n, x0, y0, x1, y1, o) => { const R = P.addRoom(A, P.rectPts([x0, y0], [x1, y1]), Object.assign({ name: n, t }, o)); return R; };
const liv = rm("Living", 0, 0, 6, 5), bed = rm("Bed", 6, 0, 10, 3, {}), gar = rm("Garage", 0, 5, 6, 11, {}), por = rm("Porch", 6, 3, 9, 5);
const edge = (R, f) => P.edgesOf(R).find(f).i;
por.gone = [0, 1, 2, 3]; const roof = P.addRoof(A, [liv.id, bed.id, gar.id, por.id], { type: "hips", pitch: 22.5, over: 0.45, th: 0.05, eave: "boxed", fascia: true, gutter: "quad", downpipes: true, mat: "steel-corr" });
let B = P.build(A); check("the building with it: every point a number; the eaves run round the outline, valley and all", finite(B) && B.polys.some((q) => q.tag.part === "gutter") && B.polys.some((q) => q.tag.part === "soffit"));
const rk = B.polys.filter((q) => q.tag.ak === "roof" && !q.tag.part && Math.abs(q.n[2]) < 0.01); check("only its eaves have an edge (a valley or a hip is no verge: no barge board there)", rk.every((q) => near(Math.min(...q.rings[0].map((p) => p[2])), Math.min(...B.polys.filter((k) => k.tag.ak === "roof" && !k.tag.part).flatMap((k) => k.rings[0].map((p) => p[2]))), 0.02)), rk.length);
const dp = B.polys.filter((q) => q.tag.part === "downpipe" && q.n[2] < -0.9).map((q) => q.rings[0][0]).filter((p) => p[2] < 0.1); check("downpipes: down a wall that is there (none stands in the open side of the porch), apart from each other", dp.length >= 3 && dp.every((p) => A.rooms.some((R) => P.wallQuads(R).some((q) => q.quad.some((c, k) => P.segDist([p[0], p[1]], c, q.quad[(k + 1) % 4]).d < 0.25)))) && dp.every((p, i) => dp.every((q, j) => i === j || Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.5)), dp);
check("saved and read back: its type, the walls taken out, the layers, what is said about a wall", (() => { A.lay = { on: true, off: ["skin", "nonsense"] }; liv.lb = { 1: false, 99: true }; const C = P.clean(JSON.parse(JSON.stringify(A))); A.lay = null; liv.lb = {}; return C.roofs[0].type === "hips" && C.rooms[3].gone.length === 4 && C.lay.on && C.lay.off.join() === "skin" && JSON.stringify(C.rooms[0].lb) === '{"1":false}'; })());

/* ---- outside, shared walls */
const shLB = edge(liv, (e) => near(e.a[0], 6) && near(e.b[0], 6)), shGL = edge(gar, (e) => near(e.a[1], 5) && near(e.b[1], 5));
check("a room open all round (a porch) is outside: the wall beside it is an outside wall; one between two rooms is not", P.wallKind(A, bed, edge(bed, (e) => near(e.a[1], 3) && near(e.b[1], 3))) === "ext" && P.wallKind(A, gar, shGL) === "int");
{ const W3 = P.empty(), lo = P.addRoom(W3, P.rectPts([0, 0], [8, 3]), {}); P.addRoom(W3, P.rectPts([0, 3], [4, 6]), {}); P.addRoom(W3, P.rectPts([4, 3], [8, 6]), {}); check("a long wall with two rooms behind it, their own wall at its middle: still an inside wall", P.wallKind(W3, lo, edge(lo, (e) => near(e.a[1], 3) && near(e.b[1], 3))) === "int" && P.wallKind(W3, lo, 0) === "ext"); }
const dr = P.addOp(A, "door", { room: bed.id, edge: edge(bed, (e) => near(e.a[0], 6) && near(e.b[0], 6)) }, { at: 1.5, w: 0.82, h: 2.04 }) || A.ops[A.ops.length - 1];
B = P.build(A); const sk = B.polys.filter((q) => /skirt/.test(q.tag.part || "") && q.tag.id === liv.id && Math.abs(q.rings[0][0][0] - 6) < 0.3 && Math.abs(q.n[0]) > 0.9);
check("a door set in the other room's wall leaves its gap in this room's skirting too", sk.length > 0 && sk.every((q) => { const ys = q.rings[0].map((p) => p[1]); return !(Math.min(...ys) < 1.45 && Math.max(...ys) > 1.55); }), sk.map((q) => q.rings[0].map((p) => p[1])));
const fr = (R) => SS.wallFrames(A, R, H), LF = fr(liv).find((w) => w.i === shLB), bs = fr(bed).filter((w) => w.i === dr.edge);
check("the shared wall is framed once, by the first room, with the other room's door in it (jamb studs, a head)", bs.length === 0 && LF.parts.filter((p) => p.part === "jamb stud").length === 2 && LF.parts.some((p) => p.part === "head"), LF.n);
const lone = P.empty(); P.addRoom(lone, P.rectPts([0, 0], [3, 3]), {}); const long = P.addRoom(lone, P.rectPts([0, 3], [9, 6]), {}); const lw = SS.wallFrames(lone, long, H).find((w) => P.edgesOf(long)[w.i].b[1] === 3 && P.edgesOf(long)[w.i].a[1] === 3);
check("a long wall beside a short room: only the rest of it is framed here (it was all of it, or none)", lw && lw.s0 > 2.9 && lw.s1 > 8.8 || (lw && lw.s1 < 9.2 && lw.s0 >= 2.9), lw && [lw.s0, lw.s1]);

/* ---- one slab */
A.rooms.slice(0, 3).forEach((R) => { R.fs = SS.clean({ type: "raft", slab: 0.1, edgeW: 0.3, edgeD: 0.4, beamAt: 4 }); }); const sl = SS.slabs(A, A.rooms.filter((R) => R.fs), H);
check("rooms side by side on the same raft: ONE slab, its edge beams round the outside only", sl.length === 1 && sl[0].X.length === 6 && B && P.build(A).polys.filter((q) => q.tag.part === "struct").length > 0, sl.map((q) => q.X && q.X.length));

/* ---- the layers */
WT.ensure(A); [liv, bed, gar].forEach((R) => P.edgesOf(R).forEach((e) => WT.assign(A, [{ R, i: e.i }], P.wallKind(A, R, e.i) === "ext" ? "veneer" : "stud"))); A.ext = "mat:brick_brown";
const parts = (n) => { LY.stage(A, n); const Q = P.build(A); return { Q, has: (f) => Q.polys.some(f) }; }, wl = (k) => (q) => q.tag.layer === k, ST = LY.STAGES.map((s, i) => parts(i + 1));
check("stage by stage: the slab alone, then the frame, the roof frame, the roof and gutters, the wrap and openings, the brick, the batts, the plasterboard", !ST[0].has((q) => q.tag.part === "frame" || q.tag.ak === "wall" || q.tag.ak === "roof") && ST[0].has((q) => q.tag.part === "struct") && ST[1].has((q) => q.tag.part === "frame" && q.tag.ak === "room") && !ST[1].has((q) => q.tag.ak === "roof") && ST[2].has((q) => q.tag.ak === "roof" && q.tag.part === "frame")
  && !ST[2].has((q) => q.tag.part === "gutter") && ST[3].has((q) => q.tag.part === "gutter") && !ST[3].has((q) => q.tag.ak === "op" && q.tag.part !== "lintel") && ST[4].has(wl("wrap")) && ST[4].has((q) => q.tag.ak === "op" && q.tag.part !== "lintel") && !ST[4].has(wl("skin")) && ST[5].has(wl("skin")) && !ST[5].has(wl("insul")) && ST[6].has(wl("insul")) && !ST[6].has(wl("lining")) && ST[7].has(wl("lining")) && ST[8].has((q) => /skirt/.test(q.tag.part || "")));
check("every stage's points are numbers; the docker reads the stage back", ST.every((s) => finite(s.Q)) && LY.STAGES.every((s, i) => { LY.stage(A, i + 1); return LY.stageOf(A) === i + 1; }));
const FQ = ST[8].Q, skin = FQ.polys.filter(wl("skin")), lin = FQ.polys.filter(wl("lining")); const south = (L) => L.filter((q) => q.n[1] < -0.9).flatMap((q) => q.rings[0].map((p) => p[1])), miny = Math.min(...south(skin));
check("the brick is the outside 110 mm, the plasterboard the inside 10 mm, the frame between them at its layer (not the wall's middle)", near(miny, -t / 2, 1e-4) && near(Math.max(...skin.filter((q) => q.n[1] > 0.9 && q.rings[0][0][1] < 0.1).flatMap((q) => q.rings[0].map((p) => p[1]))), -t / 2 + 0.11, 1e-4)
  && lin.some((q) => q.n[1] > 0.9 && near(q.rings[0][0][1], t / 2, 1e-4)) && near(LY.frameAt(A, liv, 0, t, "ext"), -t / 2 + 0.151 + 0.045, 1e-4), { miny, f: LY.frameAt(A, liv, 0, t, "ext") });
const st0 = fr(liv).find((w) => near(P.edgesOf(liv)[w.i].a[1], 0) && near(P.edgesOf(liv)[w.i].b[1], 0)).parts.find((p) => p.part === "stud"); check("…so are its studs", near(st0.y0, -t / 2 + 0.151, 1e-4) && near(st0.y1, -t / 2 + 0.241, 1e-4), [st0.y0, st0.y1]);
A.lay = { on: true, off: ["fit", "lights"] }; A.items = [Object.assign(F.make("light_switch", [1, 1], 1), { id: 900 })]; check("cupboards / fittings and lights go with their own switch", P.hiddenOf(A)("item:900") && P.hiddenOf(A)("light:1") && !P.hiddenOf(A)("room:1")); A.lay = null; A.items = [];
check("drawn whole again when the layers are off", P.build(A).polys.some((q) => q.tag.ak === "wall" && !q.tag.layer) && !P.hiddenOf(A)("item:900"));

/* ---- load-bearing */
roof.fr = SS.cleanRoofFr({ kind: "trusses" }); const outW = edge(liv, (e) => near(e.a[1], 0) && near(e.b[1], 0));
check("under trusses the outside walls carry the roof, an inside one does not", LY.bearing(A, liv, outW, H) && !LY.bearing(A, liv, shLB, H) && !LY.bearing(A, gar, shGL, H));
liv.lb = { [shLB]: true, [outW]: false }; check("what you say about a wall wins", LY.bearing(A, liv, shLB, H) && !LY.bearing(A, liv, outW, H)); liv.lb = {};
const two = P.empty(), g0 = P.addRoom(two, P.rectPts([0, 0], [4, 4]), {}), g1 = P.addRoom(two, P.rectPts([4, 0], [8, 4]), {}); P.addRoom(two, P.rectPts([0, 0], [4, 4]), { z: 2.7 }); P.addRoom(two, P.rectPts([4, 0], [8, 4]), { z: 2.7 }); void g1;
check("an inside wall with a wall of the storey above on it carries load", LY.bearing(two, g0, edge(g0, (e) => near(e.a[0], 4) && near(e.b[0], 4)), H));
A.struct = SS.cleanStruct({ bear: true }); const RB = P.build(A), sy = PL.symbols(A, 0, {}); check("shown: a red strip on their tops, red studs in the layers, red on the floor plan", RB.polys.some((q) => q.tag.layer === "bearing" && q.col === LY.RED) && (LY.stage(A, 2), P.build(A).polys.some((q) => q.tag.part === "frame" && q.col === LY.RED) && P.build(A).polys.some((q) => q.tag.part === "frame" && q.col !== LY.RED)) && sy.fills.some((f) => f.bear)); A.struct.bear = false; A.lay = null;

/* ---- the trusses of an L */
const TF = SS.roofFrames(A, roof, H), low = TF.beams.filter((b) => b.part === "truss bottom chord"); check("trusses across each part of the house: no bottom chord out in the open", low.length > 10 && low.every((b) => { const m = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2]; return A.rooms.some((R) => R.pts[0][0] - 0.2 < m[0] && R.pts[2][0] + 0.2 > m[0] && R.pts[0][1] - 0.2 < m[1] && R.pts[2][1] + 0.2 > m[1]); }), low.length);

/* ---- garage door, awning window */
const gd = P.addOp(A, "door", { room: gar.id, edge: edge(gar, (e) => near(e.a[1], 11) && near(e.b[1], 11)) }, { at: 3, w: 4.81, h: 2.37, style: "panel" }) || A.ops[A.ops.length - 1]; gd.style = "panel";
const pz = (o) => { gd.open = o; const Q = P.build(A).polys.filter((q) => q.tag.id === gd.id && q.tag.ak === "op" && q.col === gd.col); return { lo: Math.min(...Q.flatMap((q) => q.rings[0].map((p) => p[2]))), hi: Math.max(...Q.flatMap((q) => q.rings[0].map((p) => p[2]))), y: Math.min(...Q.flatMap((q) => q.rings[0].map((p) => p[1]))) }; }, c0 = pz(0), c1 = pz(100);
check("the panel lift door: shut it fills the opening; open its sections lie under the ceiling, back in the garage, above head height", near(c0.lo, 0.003, 0.02) && c0.hi > 2.3 && c1.lo > 2.3 && c1.hi < 2.7 && c1.y < 9.2, [c0, c1]);
check("…its track is one smooth line (up, round, back)", (() => { const T = globalThis.PPOpStyles.track; for (let s = 0; s < 4; s += 0.01) { const a = T(2.4, 0.3, s), b = T(2.4, 0.3, s + 0.01); if (Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.01) > 1e-4) return false; } return true; })());
const wn = P.addOp(A, "window", { room: liv.id, edge: outW }, { at: 3, w: 1.81, h: 1.8, sill: 0.35 }) || A.ops[A.ops.length - 1]; wn.style = "awning"; const wy = (o) => { wn.open = o; const Q = P.build(A).polys.filter((q) => q.tag.id === wn.id); return Math.min(...Q.filter((q) => q.tag.part === "glass").flatMap((q) => q.rings[0].map((p) => p[1]))); };
check("an awning window: three lights at 1.8 m high, the top one tilting out from the bottom over two fixed panes", globalThis.PPOpStyles.panes(1.8) === 3 && globalThis.PPOpStyles.panes(1.2) === 2 && wy(0) > -0.05 && wy(60) < -0.2, [wy(0), wy(60)]);
check("the plan draws both", (() => { const y = PL.symbols(A, 0, {}); return y.lines.some((l) => l.dash && l.pts.length === 4); })());

/* ---- the walls' layers and the roof's lines on the plan */
const V = WT.find(A, "veneer"), Sx = WT.find(A, "stud"); V.layers.find((l) => l.k === "gap").t = 0.034; Sx.layers.find((l) => l.k === "timber").t = 0.07; WT.sync(A);
check("245 mm outside (110 brick, 34 air, 1 wrap, 90 frame, 10 plasterboard), 90 mm inside (10, 70, 10)", near(WT.total(V), 0.245) && near(WT.total(Sx), 0.09) && near(P.tw(liv, outW), 0.245) && near(P.tw(liv, shLB), 0.09));
const s7 = fr(liv).find((w) => w.i === shLB).parts.find((p) => p.part === "stud"), s9 = fr(liv).find((w) => w.i === outW).parts.find((p) => p.part === "stud"); check("the studs as deep as their wall type says: 70 mm inside, 90 mm outside", near(s7.y1 - s7.y0, 0.07) && near(s9.y1 - s9.y0, 0.09));
let ps = PL.symbols(A, 0, {}); check("on the plan: each layer filled, its openings cut; a cut through each wall type with its millimetres", ps.fills.filter((f) => f.layer).length > 4 && ps.texts.some((q) => q.t === "Outside wall · 245 mm") && ps.texts.some((q) => q.t === "Inside wall · 90 mm") && ["110  brick", "34  air gap", "90  timber frame + batts", "10  plasterboard", "70  timber frame"].every((k) => ps.texts.some((q) => q.t === k)), ps.texts.map((q) => q.t));
A.struct = SS.cleanStruct({ planLayers: false, planRoof: true }); ps = PL.symbols(A, 0, {}); const rg = ps.lines.filter((l) => l.roof === "ridge"); check("…off when switched off; the roof's lines: dashed, the ridges named with their height, midway between the eaves they rise from", !ps.fills.some((f) => f.layer) && rg.length >= 2 && ps.lines.some((l) => l.roof === "slope") && ps.texts.some((q) => /^ridge \d\.\d\d m$/.test(q.t)), rg.map((l) => l.pts)); A.struct = SS.cleanStruct({});

/* ---- a wall whose thickness changes on the way */
{ const Z = P.empty(), r = P.addRoom(Z, [[0, 0], [4, 0], [4, 1], [4.0008, 4], [0, 4]], { t: 0.245 }); r.tw = { 2: 0.09 }; const I = P.interior(r), Fc = P.wallFaces(r), rt = Fc.find((f) => f.u[1] > 0.9);
check("an outside wall that goes on as a thinner inside one (a millimetre out of line, as drawn by hand): its face steps square, it does not slant", I.every((a, k) => { const b = I[(k + 1) % I.length]; return Math.abs(a[0] - b[0]) < 1e-3 || Math.abs(a[1] - b[1]) < 1e-3; }) && I.length === 6, I);
check("...and to a cupboard it is one straight wall, corner to corner, on its nearer face", Fc.length === 4 && near(rt.a[0], 4 - 0.1225, 1e-3) && near(rt.b[0], 4 - 0.1225, 1e-3) && near(rt.L, 4 - 0.245, 1e-3), Fc.map((f) => [f.a, f.b])); }
/* ---- which way a door opens */
const sw = (o) => { Object.assign(dr, { flip: false, dir: false, style: "single" }, o); const n0 = P.structH.opInfo(A, dr), arcs = PL.symbols(A, 0, {}).lines.filter((l) => l.pts.length > 10 && l.pts.some((p) => Math.hypot(p[0] - n0.c[0], p[1] - n0.c[1]) < 1.2)); const m = arcs[0].pts[7]; return (m[0] - n0.c[0]) * n0.nl[0] + (m[1] - n0.c[1]) * n0.nl[1]; };
check("the plan's swing is on the side the door opens to (it was always the first room's)", sw({}) > 0.2 && sw({ dir: true }) < -0.2);
const cv = (o) => { Object.assign(dr, { style: "cavity", open: o, col: "#123456" }); const n0 = P.structH.opInfo(A, dr), Q = P.build(A).polys.filter((q) => q.tag.id === dr.id && q.col === "#123456"); const xs = Q.flatMap((q) => q.rings[0].map((p) => (p[0] - n0.o[0]) * n0.u[0] + (p[1] - n0.o[1]) * n0.u[1])); return Math.max(...xs) - Math.min(...xs); };
check("a cavity slider: shut it fills the opening, open it is in the wall (only its edge shows)", cv(0) > 0.8 && cv(100) < 0.1, [cv(0), cv(100)]);

/* ---- 3.566.1: a sliding window / door is glass in a frame, not a solid board */
{ const Z = P.empty(), r = P.addRoom(Z, [[0, 0], [5, 0], [5, 4], [0, 4]], {}), w = P.addOp(Z, "window", { room: r.id, edge: 0 }, { at: 2.5, w: 1.8, h: 1.8, sill: 0.35 }) || Z.ops[0];
const inR = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[2] > z) !== (b[2] > z) && x < ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2]) + a[0]) c = !c; } return c; };
const hit = (x, z) => P.build(Z).polys.filter((q) => q.tag.ak === "op" && Math.abs(q.n[1]) > 0.9 && inR(q.rings[0], x, z) && !q.rings.slice(1).some((h) => inR(h, x, z))).map((q) => q.tag.part || "solid");
const see = (k, st) => { Object.assign(w, { kind: k, style: st, sill: k === "door" ? 0 : 0.35, h: k === "door" ? 2.1 : 1.8 }); return [2.1, 2.9].map((x) => [...new Set(hit(x, 1.2))].join()); };
const g = [see("window", "slider"), see("door", "sliding")]; check("you see through both panes of a sliding window and a sliding door; their frames are there", g.every((v) => v.every((t) => t === "glass")) && hit(1.66, 1.2).includes("solid"), [g, hit(1.66, 1.2)]); }
/* ---- fittings, materials */
const pc = F.pieces(); check("fittings: switches, power points, smoke alarm, fan, vent, meter box, hot water, air conditioner, gas bottles, posts, a beam", ["light_switch", "power_point", "smoke_alarm", "exhaust_fan", "air_vent", "meter_box", "hot_water", "ac_unit", "gas_bottles", "rangehood", "laundry_tub", "mirror", "post", "beam"].every((k) => pc.some((p) => p.type === k)) && pc.find((p) => p.type === "light_switch").up === 1 && pc.find((p) => p.type === "smoke_alarm").mount === "ceil");
const M = globalThis.H3HouseGeo.MATERIALS; check("bricks to scale in four colours, large grey tiles, beige carpet, oak", ["brick_brown", "brick_red", "brick_grey", "brick_cream"].every((k) => M[k].painted && /^bricks_/.test(M[k].tex)) && M.tile_grey && M.carpet_beige && M.wood_oak && F.hex("mat:brick_brown") === M.brick_brown.color);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
