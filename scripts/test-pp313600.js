#!/usr/bin/env node
/* bitGen Studio 3.136.0 - 🧊 SOLIDS IN THE SKETCHER (ext/pushpulldock/ppsolid.js), the pure part: a face's plane as a frame
 * (millimetres), profiles from faces (holes, 16+ sided circles = true circles), loft sections, a sweep's path chain, combine
 * steps between two solids' spaces, the anchor refit after Move / Rotate / Scale, the mesh into the model as a group, the
 * model's JSON keeping the solids, Body3D.plan on a solid's features, and the hooks in ppdock / ppview / ppgeo / body3docc. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require("../ext/pushpulldock/ppgeo.js");
const PS = require("../ext/pushpulldock/ppsolid.js");
const B = require("../static/body3d.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
const nearV = (a, b, e) => a.length === b.length && a.every((x, i) => near(x, b[i], e));
const src = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

/* frames */
{
  const f = PS.frameOf([0, 0, 1], [1, 2, 0]), u = PS.frameOf([1, 0, 0], [0, 0, 0]);
  const p = [3.2, -1.5, 0.7], q = PS.toWorld(f, PS.toLocal(f, p));
  check("frameOf: a level face = X / Y / Z (u, w, n), 1 mm = 0.001 m; an upright face facing +X: u = +Y, w = up; toWorld(toLocal(p)) = p",
    nearV(f.R[0], [1, 0, 0]) && nearV(f.R[1], [0, 1, 0]) && nearV(f.R[2], [0, 0, 1]) && f.s === 0.001 && nearV(u.R[0], [0, 1, 0]) && nearV(u.R[1], [0, 0, 1]) && nearV(q, p, 1e-9) && nearV(PS.toLocal(f, [2, 2, 0.5]), [1000, 0, 500], 1e-6), { f, u, q });
}
/* loops */
{
  const circ = Array.from({ length: 24 }, (_, i) => [100 + 50 * Math.cos((i / 24) * Math.PI * 2), 50 * Math.sin((i / 24) * Math.PI * 2)]);
  const hex = Array.from({ length: 6 }, (_, i) => [50 * Math.cos((i / 6) * Math.PI * 2), 50 * Math.sin((i / 6) * Math.PI * 2)]);
  const c = PS.loopSegs(circ), h = PS.loopSegs(hex), sq = PS.loopSegs([[0, 0], [10, 0], [10, 10], [0, 10]]);
  const lumpy = PS.loopSegs(circ.map((p, i) => (i === 3 ? [p[0] + 4, p[1]] : p)));
  check("loopSegs: the Circle tool's 24 sides = ONE true circle (centre 100, 0, r 50); a hexagon stays 6 lines, a square 4; an uneven 24-gon stays lines",
    c.length === 1 && c[0].k === "C" && nearV(c[0].c, [100, 0], 1e-6) && near(c[0].r, 50, 1e-6) && h.length === 6 && h.every((g) => g.k === "L") && sq.length === 4 && lumpy.length === 24, { c, hl: h.length, lumpy: lumpy.length });
}
/* profiles from faces */
const M = G.newModel();
const A = G.addFace(M, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]]);
const hole = G.addFace(M, [[0.5, 0.25, 0], [1, 0.25, 0], [1, 0.75, 0], [0.5, 0.75, 0]]);
const up = G.addFace(M, [[5, 0, 0], [5, 1, 0], [5, 1, 1], [5, 0, 1]]);
{
  const r = PS.profilesFrom(M, [A.id], null);
  check("profilesFrom: the 2 m × 1 m face with a face drawn in it = one profile 2000 × 1000 mm with ONE hole, area 2 000 000 - 250 000; the box 0..2000 × 0..1000; left / right / bottom / top axes",
    !r.why && r.profiles.length === 1 && r.profiles[0].holes.length === 1 && near(r.profiles[0].area, 1750000, 1) && near(r.box.x1 - r.box.x0, 2000, 1e-6) && near(r.box.y1 - r.box.y0, 1000, 1e-6) && JSON.stringify(Object.keys(r.axes)) === '["left","right","bottom","top"]' && nearV(r.axes.left.d, [0, 1]), r);
  const two = PS.profilesFrom(M, [A.id, hole.id], null), bad = PS.profilesFrom(M, [A.id, up.id], null), none = PS.profilesFrom(M, [], null);
  check("profilesFrom: the face + the one in its hole = two profiles; faces of two planes / nothing picked = a reason", two.profiles && two.profiles.length === 2 && /one plane/.test(bad.why) && /pick a flat face/.test(none.why), { two: two.why, bad, none });
  const ln = G.addEdge(M, [0, -1, 0], [2, -1, 0]); void ln;
  const lineId = M.e[M.e.length - 1].id, r2 = PS.profilesFrom(M, [A.id], null, [lineId]);
  check("profilesFrom: a picked line in the plane = an axis too ('line', along X, 1 m below)", r2.axes.line && nearV(r2.axes.line.d, [1, 0]) && near(r2.axes.line.o[1], -1000, 1e-6), r2.axes);
  const ru = PS.profilesFrom(M, [up.id], null);
  check("profilesFrom: an upright face - its frame stands up (n = ±X), the profile 1000 × 1000", !ru.why && near(Math.abs(ru.fr.R[2][0]), 1) && near(ru.box.y1 - ru.box.y0, 1000, 1e-6), ru);
}
/* loft */
{
  const L = G.newModel();
  const a = G.addFace(L, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  const b = G.addFace(L, G.circlePts([0.5, 0.5, 1.2], 0.3, [0, 0, 1], 32));
  const c = G.addFace(L, [[3, 0, 0], [3, 1, 0], [3, 1, 1], [3, 0, 1]]);
  const r = PS.loftFrom(L, [b.id, a.id], null), bad = PS.loftFrom(L, [a.id, c.id], null), one = PS.loftFrom(L, [a.id], null);
  check("loftFrom: a square on the ground + a circle 1.2 m above (picked top first) = 2 sections bottom first: the square (4 lines) at 0, the circle (r 300) at 1200; not parallel / one face = a reason",
    !r.why && r.secs.length === 2 && near(r.secs[0].z, 0) && near(r.secs[1].z, 1200, 1e-6) && r.secs[0].prof.outer.length === 4 && r.secs[1].prof.outer[0].k === "C" && near(r.secs[1].prof.outer[0].r, 300, 1e-3) && /parallel/.test(bad.why) && /two or more/.test(one.why), { r, bad, one });
}
/* sweep */
{
  const W = G.newModel();
  const prof = G.addFace(W, G.circlePts([0, 0, 0], 0.1, [1, 0, 0], 24));
  G.addEdge(W, [2, 0, 0], [2, 2, 0]); G.addEdge(W, [0, 0, 0], [2, 0, 0]);
  const ids = W.e.map((E) => E.id), r = PS.sweepFrom(W, [prof.id], ids, null);
  const ch = PS.chainOf(W, ids), wrong = PS.sweepFrom(W, [prof.id], [], null);
  const L3 = (i) => Math.hypot(...r.path3.nodes[i].p);   // 3.166.0: a 3D path (Bézier nodes in the solid's own mm) + its corners' radius
  check("sweepFrom: a 0.1 m circle facing +X at the origin + an L path of two lines (picked in any order) = the path from the circle's end: (0,0,0) → 2000 → 2000·√2 away (3 nodes); the profile = one circle centred; corners rounded 150 mm (auto: 1.5 × the half width)",
    !r.why && r.path3.nodes.length === 3 && !r.path3.closed && L3(0) < 1e-3 && near(L3(1), 2000, 1e-3) && near(L3(2), 2000 * Math.SQRT2, 1e-3) && r.round === 150 && r.prof.outer[0].k === "C" && nearV(r.prof.outer[0].c, [0, 0], 1e-6) && near(r.prof.outer[0].r, 100, 1e-3) && ch.length === 3 && /lines/.test(wrong.why), { r, ch, wrong });
}
/* combine steps */
{
  let ok = true, worst = 0;
  for (let t = 0; t < 40; t++) {
    const rnd = () => Math.random() * 2 - 1, n1 = [rnd(), rnd(), rnd()], n2 = t % 5 === 0 ? [0, 0, 1] : [rnd(), rnd(), rnd()];
    const fT = PS.frameOf(n1, [rnd() * 3, rnd() * 3, rnd() * 3]), fG = PS.frameOf(n2, [rnd() * 3, rnd() * 3, rnd() * 3]);
    if (t % 3 === 0) fT.s = 0.002;                                             // the tool scaled ×2
    const st = PS.stepsOf(fT, fG);
    for (let k = 0; k < 4; k++) { const p = [rnd() * 900, rnd() * 900, rnd() * 900], want = PS.toLocal(fG, PS.toWorld(fT, p)), got = PS.applySteps(st, p); const e = Math.max(...want.map((x, i) => Math.abs(x - got[i]))); worst = Math.max(worst, e); if (e > 1e-4) ok = false; }
  }
  const same = PS.stepsOf(PS.frameOf([0, 0, 1], [1, 0, 0]), PS.frameOf([0, 0, 1], [0, 0, 0]));
  check("stepsOf: 40 random pairs of frames (some scaled ×2) - the steps (scale, turn X, Y, Z, move) take a tool point to the target's space within 1e-4 mm; two level frames 1 m apart = one move of 1000 mm",
    ok && JSON.stringify(same) === '[["t",[1000,0,0]]]', { worst, same });
}
/* placing a mesh, refit after the Sketcher's Move / Rotate / Scale */
const boxMesh = (w, d, h) => {
  const v = [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0], [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]];
  const T = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
  return { vertices: Float32Array.from([].concat(...v)), triangles: Uint32Array.from(T) };
};
{
  const Q = G.newModel(); G.addFace(Q, [[9, 9, 0], [10, 9, 0], [10, 10, 0]]);
  const so = { id: Q.n++, gid: Q.n++, name: "Solid 1", col: "#336699", body: { params: [], features: [] }, sk: {}, fr: PS.frameOf([0, 0, 1], [1, 1, 0]) };
  Q.solids = [so];
  const n = PS.placeMesh(Q, so, boxMesh(1000, 500, 250));
  const gf = Q.f.filter((F) => F.grp === so.gid), vs = new Set(); gf.forEach((F) => F.loops[0].forEach((i) => vs.add(i)));
  const rec = Q.g.find((g) => g.id === so.gid), bb = G.bbox(Q, [...vs]);
  check("placeMesh: a 1000 × 500 × 250 mm box at (1, 1, 0) = 12 triangles in the solid's group (8 corners of its own, painted), the group soft + crease 25 + solid id; it spans 1..2 × 1..1.5 × 0..0.25 m; an anchor kept",
    n === 12 && gf.length === 12 && vs.size === 8 && gf.every((F) => F.mat === "#336699") && rec && rec.soft && rec.crease === 25 && rec.solid === so.id && nearV(bb.min, [1, 1, 0], 1e-9) && nearV(bb.max, [2, 1.5, 0.25], 1e-9) && so.an && so.an.p.length === 3, { n, rec, bb, an: so.an });
  check("refit: nothing moved = no change", PS.refit(Q, so) === false);
  G.move(Q, [...vs], [3, -2, 1]); G.rotateZ(Q, [...vs], [4, -1, 1], 90);
  const moved = PS.refit(Q, so), c = PS.toWorld(so.fr, [1000, 500, 250]);
  // the far corner: (2, 1.5, 0.25) + (3, -2, 1) = (5, -0.5, 1.25), turned 90° round (4, -1): (4 - (-0.5 + 1), -1 + (5 - 4), 1.25) = (3.5, 0, 1.25)
  check("refit: the group moved (3, -2, 1) and turned 90° (Rotate) - the solid's frame follows: its far corner (1000, 500, 250 mm) lands at (3.5, 0, 1.25) m, its X now along +Y",
    moved === true && nearV(c, [3.5, 0, 1.25], 1e-6) && nearV(so.fr.R[0], [0, 1, 0], 1e-6) && near(so.fr.s, 0.001, 1e-12), { c, fr: so.fr });
  G.scale(Q, [...vs], [3.5, 0, 1.25], 2);
  PS.refit(Q, so);
  check("refit: scaled ×2 (Scale) - s = 0.002 m a mm, the far corner stays put", near(so.fr.s, 0.002, 1e-9) && nearV(PS.toWorld(so.fr, [1000, 500, 250]), [3.5, 0, 1.25], 1e-6), so.fr);
  const again = PS.placeMesh(Q, so, boxMesh(1000, 500, 250));
  check("placeMesh again: the group's old triangles go, the new ones come (12) - the other face stays", again === 12 && Q.f.filter((F) => F.grp === so.gid).length === 12 && Q.f.filter((F) => !F.grp).length === 1);
  const J = G.fromJson(JSON.parse(JSON.stringify(G.toJson(Q))));
  check("the model's JSON keeps the solids (features, frame, anchor) and the group's crease + solid id (saved, undone)",
    J.solids && J.solids.length === 1 && J.solids[0].id === so.id && near(J.solids[0].fr.s, 0.002, 1e-9) && J.g.find((g) => g.id === so.gid).crease === 25 && J.g.find((g) => g.id === so.gid).solid === so.id && !G.toJson(G.newModel()).solids, J.solids);
  const tch = PS.touching(Q, PS.frameOf([0, 0, 1], [0, 0, 1.25]), { x0: 2000, y0: -2000, x1: 6000, y1: 2000 }), miss = PS.touching(Q, PS.frameOf([0, 0, 1], [0, 0, 5]), { x0: -9e9, y0: -9e9, x1: 9e9, y1: 9e9 });
  check("touching: a plane at the solid's top (1.25 m) over it = that solid; a plane 5 m up = none", tch && tch.id === so.id && miss === null);
}
/* Body3D.plan on a solid record: sketch stand-ins */
{
  const k = "k1", kp = "k2", sq = [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 100] }, { k: "L", a: [100, 100], b: [0, 100] }, { k: "L", a: [0, 100], b: [0, 0] }];
  const so = { body: { params: [], features: [
    { id: "a", type: "extrude", sketch: k, dist: "50", dir: "one" },
    { id: "b", type: "revolve", sketch: k, axis: "left", angle: "90", mode: "join" },
    { id: "c", type: "fillet", radius: "5", edges: "top" },
    { id: "d", type: "combine", mode: "cut", tool: { params: [], features: [{ id: "e", type: "sweep", sketch: "t1", path: "t2" }], snap: { t1: { shapeProfiles: [{ outer: [{ k: "C", c: [0, 0], r: 5 }], holes: [] }] }, t2: { shapePath: [{ k: "L", a: [0, 0], b: [100, 0] }] } } }, steps: [["s", 2], ["r", "x", 90], ["t", [1, 2, 3]]] },
    { id: "f", type: "loft", sketches: [k, kp], zs: ["0", "80"], mode: "join" },
  ] }, sk: { [k]: { shapeProfiles: [{ outer: sq, holes: [], area: 10000 }], shapeAxes: PS.axesOf({ x0: 0, y0: 0, x1: 100, y1: 100 }) }, [kp]: { shapeProfiles: [{ outer: [{ k: "C", c: [50, 50], r: 20 }], holes: [], area: 1256 }] } } };
  const pl = PS.planOf(so), ops = pl.job.ops;
  check("Body3D.plan on a solid's features + its sketch stand-ins: extrude 50 (new), revolve round the left edge (axis o 0,0 d 0,1), fillet top, a combine (cut) holding a sweep along its path with the steps, a loft 0 / 80 - no errors",
    pl.errors.length === 0 && ops.map((o) => o.op + ":" + (o.mode || "")).join() === "extrude:new,revolve:join,fillet:,combine:cut,loft:join" && JSON.stringify(ops[1].axis) === '{"o":[0,0],"d":[0,1]}' && ops[3].job.ops[0].op === "sweep" && ops[3].steps[0][0] === "s" && ops[4].sections[1].z === 80, { ops, errors: pl.errors });
  check("spanOf / tolOf: a 100 mm profile (and the sweep tool's circle from -5) = 105 mm - the mesh tolerance about a tenth of a mm", near(PS.spanOf(so), 105, 1e-6) && near(PS.tolOf(so), 105 / 1000, 1e-9), { span: PS.spanOf(so) });
  const lab = so.body.features.map((f) => PS.labelOf(B.normFeature(Object.assign({ name: f.type }, f))));
  check("labelOf: the feature list's words (metres / cm / mm like the Sketcher)", lab[0] === "⬆ extrude - 5 cm" && /↻ revolve - 90° round the left edge/.test(lab[1]) && lab[2] === "◜ fillet - r 5 mm (top)" && /^➰ sweep - along its path · Cut$/.test(lab[3]) && /⧖ loft - 2 profiles/.test(lab[4]), lab);
  check("nice: round defaults (0.7 → 0.5, 340 → 200, 0.0 → 10)", PS.nice(0.7) === 0.5 && PS.nice(340) === 200 && PS.nice(0) === 10 && PS.nice(1500) === 2000);
}
/* the hooks */
{
  const dock = src("ext/pushpulldock/ppdock.js"), view = src("ext/pushpulldock/ppview.js"), occ = src("static/body3docc.js"), ext = JSON.parse(src("ext/pushpulldock/ext.json"));
  check("ppdock: info() paints the 🧊 panel; the tool column has a 'Solid' section of PPSolid.TOOLS whose buttons RUN (not tools)",
    /root\.PPSolid\.paint\(\)/.test(dock) && /SO\.TOOLS\.forEach\(\(t\) => one\(t, SO\.HINT\[t\[0\]\], "ppsolid", SO\.run\)\)/.test(dock) && /if \(run\) \{ run\(id\); return; \}/.test(dock));
  check("ppdock: the Measurements box gives a typed value to an open 🧊 tool first (PPSolid.vcb)", /root\.PPSolid\.vcb\(\$\("ppVcb"\)\.value\)/.test(dock));
  check("ppview: a solid's group hides the lines across its curved faces (crease)", /crease\.has\(L\[0\]\.grp\) \? crease\.get\(L\[0\]\.grp\) : 0\.9995/.test(view));
  check("body3docc: combine steps take [\"s\", k] (a scaled solid)", /st\[0\] === "s" \? t\.scale\(\+st\[1\] \|\| 1, \[0, 0, 0\]\)/.test(occ));
  check("ext.json: ppsolid.js loads right after ppdock.js (ppreal / ppsheetsdlg keep the end)", ext.scripts.indexOf("ppsolid.js") === ext.scripts.indexOf("ppdock.js") + 1 && ext.scripts[ext.scripts.length - 1] === "ppsheetsdlg.js");
  check("PPSolid: 8 tools (Extrude, Revolve, Loft, Sweep, Fillet, Chamfer, Shell, Combine) - each with a hint", PS.ICON && Object.keys(PS.ICON).slice(0, 8).join() === "extrude,revolve,loft,sweep,fillet,chamfer,shell,combine");   // 3.163.0: + the icons the timeline shows for the engine's other features
}
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
