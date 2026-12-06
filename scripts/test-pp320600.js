#!/usr/bin/env node
/* bitGen Studio 3.206.0 - RIGHT-CLICK A SHAPE DRAWN ON A FACE (Tim: "... open a context for loft or sweep, remove outside, remove
 * inside ..."): ext/pushpulldock/ppfacemenu.js pure + OpenCascade in Node against the formulas. A 100 × 80 × 50 mm box, a circle
 * r 20 drawn on its top: the host found (outward normal up); ✂ Remove inside through all = the box − π r² × 50, Remove outside =
 * π r² × 50; to a depth of 20 mm: the box − π r² × 20 / the box − (100 × 80 − π r²) × 20. ⧖ Loft to: two rectangles facing each
 * other across a gap (box A's top, box B's bottom) - a frustum joined (h/6 (A1 + 4 Am + A2)); inside / outside a solid; the
 * chain of lines; a right-click vs a right drag; the wiring. (The page: scripts/test-pp320600-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const B3 = require(path.join(ROOT, "static", "body3d.js")), SO = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js"));
const FM = require(path.join(ROOT, "ext/pushpulldock/ppfacemenu.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  // ---- pure, without OpenCascade
  check("a right-click = press + release of the right button within 5 px (a right drag pans - no menu)", FM.isRightClick({ x: 10, y: 10, t: 0 }, { x: 13, y: 12, t: 200, button: 2 }) && !FM.isRightClick({ x: 10, y: 10, t: 0 }, { x: 40, y: 10, t: 200, button: 2 }) && !FM.isRightClick({ x: 10, y: 10, t: 0 }, { x: 10, y: 10, t: 200, button: 0 }) && !FM.isRightClick(null, { x: 1, y: 1, t: 1, button: 2 }));
  const sks = { inS: "a", outS: "b" }, th = [60, 55];
  const ri = FM.removeParts("inside", 0, th, sks), ro = FM.removeParts("outside", 0, th, sks), ri2 = FM.removeParts("inside", 20, th, sks), ro2 = FM.removeParts("outside", 20, th, sks);
  check("removeParts: inside through all = Cut of the shape both ways; outside through all = Intersect with it; a depth = one way IN (a minus), outside = the frame cut",
    ri.mode === "cut" && ri.ext.sketch === "a" && ri.ext.dir === "two" && ri.ext.dist === "60" && ri.ext.dist2 === "55" && ro.mode === "intersect" && ro.ext.sketch === "a"
    && ri2.mode === "cut" && ri2.ext.sketch === "a" && ri2.ext.dir === "one" && ri2.ext.dist === "-20" && ro2.mode === "cut" && ro2.ext.sketch === "b" && ro2.ext.dist === "-20", { ri, ro, ri2, ro2 });
  check("thruOf: past the far side both ways (a 5 % margin, at least 1 mm)", JSON.stringify(FM.thruOf({ x0: 0, y0: 0, z0: -50, x1: 100, y1: 80, z1: 0 })) === JSON.stringify([5, 55]));
  const M0 = G.newModel(); [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0], [5, 5, 0]].forEach((p) => M0.v.push(p));
  M0.e.push({ id: 1, a: 0, b: 1 }, { id: 2, a: 1, b: 2 }, { id: 3, a: 2, b: 3 }, { id: 4, a: 3, b: 4 }, { id: 5, a: 1, b: 4, grp: 9 });
  check("chainAt: a line + the loose lines joined to it end to end (a group's line is not loose)", FM.chainAt(M0, 2).sort().join() === "1,2,3,4", FM.chainAt(M0, 2));

  // ---- OpenCascade in Node
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const rect = (x0, y0, x1, y1) => { const P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return { outer: P.map((a, i) => ({ k: "L", a, b: P[(i + 1) % 4] })), holes: [] }; };
  const meshOf = (so) => { const r = O.buildWith(R, SO.planOf(so).job); if (!r.body) throw new Error(r.warnings.map((w) => w.msg).join("; ")); return { mesh: O.meshOf(r.body, 0.05, 0.1, null), body: r.body, warnings: r.warnings }; };
  const vol = (so) => { const r = meshOf(so); return { v: B3.meshInfo(r.body.mesh({ tolerance: 0.01, angularTolerance: 0.03 })).volume, warn: r.warnings.map((w) => w.msg) }; };
  // a box 100 × 80 × 50 mm, its corner at the world's origin (metres)
  const M = G.newModel(); M.solids = [];
  const box = (id, gid, o, w, d, h, name) => { const so = { id, gid, name, col: null, body: { params: [], features: [B3.normFeature({ id: "e" + id, type: "extrude", sketch: "k", profiles: "all", dist: String(h), z: "0", mode: "new" })] }, sk: { k: { shapeProfiles: [rect(0, 0, w, d)] } }, fr: SO.frameOf([0, 0, 1], o) }; M.solids.push(so); SO.placeMesh(M, so, meshOf(so).mesh); return so; };
  M.n = 100; const A = box(1, 2, [0, 0, 0], 100, 80, 50, "Box A");
  const V0 = vol(A).v;
  check("the box: 100 × 80 × 50 = 400 000 mm³", Math.abs(V0 - 400000) < 1, V0);
  const C = G.addFace(M, G.circlePts([0.05, 0.04, 0.05], 0.02, [0, 0, 1], 64)); const cid = C.id || C;
  const h = FM.hostOf(M, cid, [0.05, 0.04, 0.05]);
  check("hostOf: a circle drawn on the box's top lies on Box A - its face's outward normal = up", h && h.so === A && Math.abs(h.n[2] - 1) < 1e-9, h && { so: h.so.name, n: h.n });
  const Mf = G.newModel(); Mf.solids = []; Mf.n = 50; const Fl = G.addFace(Mf, G.circlePts([0, 0, 0], 0.02, [0, 0, 1], 64));
  check("hostOf: the same circle on the ground, no solid there = null (the loose-shape menu: Extrude / Loft / Sweep)", FM.hostOf(Mf, Fl.id || Fl, null) === null);
  // the remove, as ppfacemenu remove() makes it
  const removed = (which, depth) => {
    const F = G.face(M, cid), fr = SO.frameOf(h.n, M.v[F.loops[0][0]]), prof = FM.profilesOn(M, F, fr), b = FM.boxIn(M, A, fr), thru = FM.thruOf(b);
    const sk = { a: { shapeProfiles: prof.map((p) => ({ outer: p.outer, holes: p.holes })) }, b: { shapeProfiles: FM.frameProfiles(prof, b) } }, pr = FM.removeParts(which, depth, thru, { inS: "a", outS: "b" });
    const inner = B3.normFeature(Object.assign({ id: "x", type: "extrude", profiles: "all", z: "0", mode: "new" }, pr.ext));
    const so = JSON.parse(JSON.stringify(A)); so.body.features.push(B3.normFeature({ type: "combine", id: "c", name: "R", mode: pr.mode, remove: which, depth: String(depth), thru, tool: { params: [], features: [inner], snap: sk }, steps: SO.stepsOf(fr, so.fr) }));
    return Object.assign(vol(so), { prof, thru });
  };
  const cyl = Math.PI * 400, got = {};
  [["inside", 0], ["outside", 0], ["inside", 20], ["outside", 20]].forEach(([w, d]) => { got[w + d] = removed(w, d); });
  const ok = (k, want, t) => !got[k].warn.length && Math.abs(got[k].v / want - 1) < t;
  check("the circle read as a TRUE circle (one C segment r 20 mm)", got.inside0.prof[0].outer.length === 1 && got.inside0.prof[0].outer[0].k === "C" && Math.abs(got.inside0.prof[0].outer[0].r - 20) < 1e-6, got.inside0.prof[0].outer);
  check("✂ Remove inside, through all = a round hole: 400 000 − π 20² × 50 (within 0.05 %)", ok("inside0", 400000 - cyl * 50, 5e-4), { v: got.inside0.v, want: 400000 - cyl * 50, warn: got.inside0.warn });
  check("✂ Remove outside, through all = the cylinder left: π 20² × 50 (within 0.05 %)", ok("outside0", cyl * 50, 5e-4), { v: got.outside0.v, want: cyl * 50, warn: got.outside0.warn });
  check("✂ Remove inside, 20 mm deep = a pocket: 400 000 − π 20² × 20", ok("inside20", 400000 - cyl * 20, 5e-4), { v: got.inside20.v, want: 400000 - cyl * 20 });
  check("✂ Remove outside, 20 mm deep = a boss left standing: 400 000 − (8000 − π 20²) × 20", ok("outside20", 400000 - (8000 - cyl) * 20, 5e-4), { v: got.outside20.v, want: 400000 - (8000 - cyl) * 20 });
  // ⧖ Loft to: box B above A (z 100 … 150), a 40 × 30 rectangle on A's top, a 20 × 20 one on B's bottom
  box(3, 4, [0, 0, 0.1], 100, 80, 50, "Box B");
  const ra = G.addFace(M, G.rectPts([0.03, 0.025, 0.05], [0.07, 0.055, 0.05], [0, 0, 1])), rb = G.addFace(M, G.rectPts([0.04, 0.03, 0.1], [0.06, 0.05, 0.1], [0, 0, -1]));
  const ia = ra.id || ra, ib = rb.id || rb, ha = FM.hostOf(M, ia), hb = FM.hostOf(M, ib);
  check("hostOf: the rectangle on A's top = Box A (normal up), the one under B = Box B (normal DOWN - its face looks down)", ha && ha.so.name === "Box A" && ha.n[2] > 0.999 && hb && hb.so.name === "Box B" && hb.n[2] < -0.999, { ha: ha && [ha.so.name, ha.n], hb: hb && [hb.so.name, hb.n] });
  const pa = G.face(M, ia).loops[0].map((i) => M.v[i]), pb = G.face(M, ib).loops[0].map((i) => M.v[i]);
  const ls = FM.loftSecs(pa, pb, ha.n);
  check("loftSecs: two sections 50 mm apart, the lower at 0 (the frame's origin on A's top)", !ls.why && ls.secs.length === 2 && ls.secs[0].z === 0 && Math.abs(ls.secs[1].z - 50) < 1e-6 && Math.abs(ls.fr.o[2] - 0.05) < 1e-9, ls.why || ls.secs.map((s) => s.z));
  const mid = [0.05, 0.04, 0.075];
  check("insideSolid: the gap between A and B is outside both (Join); a point in A is inside", !FM.insideSolid(M, A.gid, mid) && FM.insideSolid(M, A.gid, [0.05, 0.04, 0.025]) && !FM.insideSolid(M, A.gid, [0.05, 0.04, 0.12]) && FM.insideSolid(M, 4, [0.05, 0.04, 0.12]));
  const so = JSON.parse(JSON.stringify(A)), sk = {};
  const ids = ls.secs.map((s, i) => { sk["L" + i] = { shapeProfiles: [s.prof] }; return "L" + i; });
  so.body.features.push(B3.normFeature({ type: "combine", id: "c", name: "Loft", mode: "join", tool: { params: [], features: [B3.normFeature({ id: "lf", type: "loft", sketches: ids, zs: ls.secs.map((s) => String(s.z)), ruled: false, mode: "new" })], snap: sk }, steps: SO.stepsOf(ls.fr, so.fr) }));
  const lv = vol(so), frus = (50 / 6) * (1200 + 4 * 30 * 25 + 400);
  check("⧖ Loft to, joined: Box A + the frustum 40 × 30 → 20 × 20 over 50 mm (h/6 (A1 + 4 Am + A2) = " + Math.round(frus) + ") within 0.1 %", !lv.warn.length && Math.abs((lv.v - 400000) / frus - 1) < 1e-3, { v: lv.v, want: 400000 + frus, warn: lv.warn });
  check("loftSecs: two faces not parallel = refused in words; the same plane = refused", /must be parallel/.test(FM.loftSecs(pa, [[0, 0, 0], [0, 0.01, 0], [0, 0.01, 0.01], [0, 0, 0.01]], ha.n).why || "") && /same plane/.test(FM.loftSecs(pa, pa.map((p) => [p[0] + 0.001, p[1], p[2]]), ha.n).why || ""));
  // boundaryLoops: the top of Box A (its triangles) -> one loop of 4 corners
  const inf = M.f.filter((F) => F.grp === A.gid && F.loops[0].every((i) => Math.abs(M.v[i][2] - 0.05) < 1e-9)).map((F) => F.id), bl = FM.boundaryLoops(M, inf);
  check("boundaryLoops: the box's top face (its triangles) = one outline of 4 corners", bl.length === 1 && bl[0].length === 4, bl.map((l) => l.length));
  check("labelOf: ✂ Remove inside 1 - through all / 5 mm deep (the timeline)", SO.labelOf({ type: "combine", name: "Remove inside 1", remove: "inside", depth: "0", mode: "cut", tool: { features: [] } }) === "✂ Remove inside 1 - through all" && /^✂ Remove outside 1 - .*deep$/.test(SO.labelOf({ type: "combine", name: "Remove outside 1", remove: "outside", depth: "5", mode: "cut", tool: { features: [] } })));

  // ---- the wiring
  const EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts, SRC = read("ext/pushpulldock/ppfacemenu.js");
  check("ppfacemenu.js right after ppinspect.js", EJ.indexOf("ppfacemenu.js") === EJ.indexOf("ppinspect.js") + 1);
  check("the Measurements box asks PPFaceMenu.vcb first (a depth right after a ✂ Remove); PPSolid.startSess (⧖ Loft to's panel); the timeline's ✂", /root\.PPFaceMenu\.vcb\(\$\("ppVcb"\)\.value\)/.test(read("ext/pushpulldock/ppdock.js")) && /function startSess\(sess\)/.test(read("ext/pushpulldock/ppsolid.js")) && /f\.remove \? "✂"/.test(read("ext/pushpulldock/pptimeline.js")));
  check("the four only on a shape on a solid (Loft to / Sweep to / Remove outside / Remove inside); a loose one: Extrude / Loft to / Sweep along", /"⧖ Loft to…"[\s\S]*"➰ Sweep to \/ along…"[\s\S]*"✂ Remove outside"[\s\S]*"✂ Remove inside"[\s\S]*"⬆ Extrude"[\s\S]*"➰ Sweep along…"/.test(SRC));
  check("a left click in the view after a ✂ Remove forgets it (a number typed later is for the next tool, not its depth)", /if \(ev\.button === 0 && !U\.wait\) U\.last = null;/.test(SRC));
  check("Esc cancels the second click; nothing in misc/server.js", /ev\.key === "Escape" && \(U\.wait \|\| U\.menu\)/.test(SRC) && !/PPFaceMenu|ppfacemenu/.test(read("misc/server.js")));
  done();
})().catch((e) => { check("the run finished", false, String(e.stack || e)); done(); });
function done() { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); }
