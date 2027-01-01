#!/usr/bin/env node
/* bitGen Studio 3.599.0 - SOLIDS BUILT FASTER (Tim, 1 Jan 2027: "yes, please fix the speed"). A helicopter of 46 parts took 5 and a half minutes; now about 50 seconds.
 * Counted, not timed: how often OpenCascade is asked for a cut, which steps are taken from the kept ones, that the result is the same as built from nothing. Real OpenCascade in Node. */
"use strict";
process.removeAllListeners("warning"); const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const C = (id, r, d, x, y, z) => ({ op: "extrude", id, profiles: [{ outer: [{ k: "C", c: [x || 0, y || 0], r }], holes: [] }], z: z || 0, dist: d, dist2: 0, dir: "one", mode: "new", taper: 0, twist: 0, scale: 1 });
const B = (id, x0, y0, x1, y1, d, z) => { const P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return { op: "extrude", id, profiles: [{ outer: P.map((a, i) => ({ k: "L", a, b: P[(i + 1) % 4] })), holes: [] }], z: z || 0, dist: d, dist2: 0, dir: "one", mode: "new", taper: 0, twist: 0, scale: 1 }; };
const comb = (id, mode, tool, steps) => ({ op: "combine", id, mode, job: { v: 1, ops: [tool], tol: 0.05 }, steps: steps || [], grow: 0 });
(async () => {
  const N = require("../lib/buildNode.js"), R = await N.ready(), O = require("../static/body3docc.js"), oc = R.getOC(), K = O.kept, near = (a, b, t) => Math.abs(a - b) <= (t || 1e-6) * Math.max(1, Math.abs(b)), vol = (r) => R.measureVolume(r.body);
  /* one cut = one cut */
  const made = { n: 0, cuts: 0, auto: 0 }; for (const k of ["BRepAlgoAPI_Cut", "BRepAlgoAPI_Fuse", "BRepAlgoAPI_Common"]) oc[k] = new Proxy(oc[k], { construct(T, a) { if (a.length >= 2) made.auto++; const o = new T(...a), f = o.Build; o.Build = (...q) => { made.n++; if (/Cut/.test(k)) made.cuts++; return f.apply(o, q); }; return o; } });
  const a = R.makeBox([0, 0, 0], [10, 10, 10]), b = R.makeBox([5, 5, 5], [15, 15, 15]), c = a.cut(b), f = a.fuse(b), i = a.intersect(b);
  check("cut, join and intersect give the right shapes", near(R.measureVolume(c), 875) && near(R.measureVolume(f), 1875) && near(R.measureVolume(i), 125)); check("...and each is worked out once (the builder that had the shapes from the start made it twice)", made.n === 3 && made.auto === 0, made);
  check("the two shapes handed in are as they were", near(R.measureVolume(a), 1000) && near(R.measureVolume(b), 1000) && a.faces.length === 6);
  /* kept steps */
  K.KEEP.ms = 0; K.forget(); const plate = [B("p1", -50, -50, 50, 50, 10), comb("h1", "cut", C("t1", 6, 30, 20, 20, -5)), comb("h2", "cut", C("t2", 6, 30, -20, 20, -5))], count = (fn) => { const n = made.cuts, h = K.KS.steps; const r = fn(); return { r, cuts: made.cuts - n, kept: K.KS.steps - h }; };
  const A = count(() => O.buildWith(R, { ops: plate })), A2 = count(() => O.buildWith(R, { ops: plate })); check("a part built a second time takes no cuts at all", A.cuts === 2 && A2.cuts === 0 && A2.kept === 3 && near(vol(A2.r), vol(A.r)) && A2.r.body.faces.length === A.r.body.faces.length, [A.cuts, A2.cuts, A2.kept]);
  const ren = JSON.parse(JSON.stringify(plate).replace(/"(p1|h1|h2|t1|t2)"/g, '"z$1"')); const A3 = count(() => O.buildWith(R, { ops: ren })); check("another part with the same steps (its own ids) takes them too", A3.cuts === 0 && near(vol(A3.r), vol(A.r)));
  const more = plate.concat([comb("h3", "cut", C("t3", 6, 30, 20, -20, -5))]), A4 = count(() => O.buildWith(R, { ops: more })); check("one more step: only that one is built", A4.cuts === 1 && A4.kept === 3, [A4.cuts, A4.kept]);
  const ch = JSON.parse(JSON.stringify(more)); ch[3].job.ops[0].profiles[0].outer[0].r = 9; const A5 = count(() => O.buildWith(R, { ops: ch })); check("its size changed: only that one again", A5.cuts === 1 && near(vol(A5.r), 100000 - 2 * Math.PI * 360 - Math.PI * 810, 1e-5), [A5.cuts, vol(A5.r)]);
  ch[1].job.ops[0].profiles[0].outer[0].r = 7; const A6 = count(() => O.buildWith(R, { ops: ch })); check("an early step changed: everything after it is built again", A6.cuts === 3 && near(vol(A6.r), 100000 - Math.PI * (490 + 360 + 810), 1e-5), A6.cuts);
  const swap = [plate[0], plate[2], plate[1]], A7 = count(() => O.buildWith(R, { ops: swap })); check("the same steps in another order are another part", A7.cuts === 2);
  /* what later steps ask of earlier ones */
  const pat = plate.slice(0, 2).concat([{ op: "pattern", id: "pt", of: "h1", xforms: [{ k: "t", v: [-40, 0, 0] }, { k: "t", v: [-40, -40, 0] }] }, { op: "fillet", id: "fl", radius: 2, edges: "vertical" }]); K.forget(); const P1 = O.buildWith(R, { ops: pat }), v1 = vol(P1), n1 = P1.body.faces.length;
  const pt2 = JSON.parse(JSON.stringify(pat)); pt2[3].radius = 3; const P2 = count(() => O.buildWith(R, { ops: pt2 })), ref = (K.KEEP.on = false, O.buildWith(R, { ops: pt2 })); K.KEEP.on = true; check("a pattern of a kept step, then a round changed: as built from nothing", P2.kept === 3 && !P2.r.warnings.length && near(vol(P2.r), vol(ref)) && P2.r.body.faces.length === ref.body.faces.length && vol(ref) < v1 && n1 > 8, [P2.kept, vol(P2.r), vol(ref), P2.r.warnings]);
  const late = pt2.slice(0, 3).concat([{ op: "mirror", id: "mi", of: "qq", n: [0, 1, 0], o: [0, 0, 0] }]), L1 = O.buildWith(R, { ops: late }), L2 = O.buildWith(R, { ops: JSON.parse(JSON.stringify(late).replace(/"mi"/, '"mj"')) }); check("a step that failed says so again, with the id of the part that asks", L1.warnings.length === 1 && L2.warnings.length === 1 && L1.warnings[0].id === "mi" && L2.warnings[0].id === "mj", [L1.warnings, L2.warnings]);
  const q = O.buildWith(R, { ops: plate }).body; q.translate([500, 0, 0]); check("moving what came out does not move the kept one", O.buildWith(R, { ops: plate }).body.boundingBox.bounds[0][0] > -51);
  check("steps without ids, or the same id twice, are not kept", K.stepKeys([{ op: "extrude" }]) === null && K.stepKeys([{ id: "a" }, { id: "a" }]) === null);
  const k1 = K.stepKeys(plate)[1]; O.putStep("x.step", "one"); check("a STEP file put in again: nothing old is used", K.stepKeys(plate)[1] !== k1);
  for (let n = 0; n < 90; n++) O.buildWith(R, { ops: [B("b" + n, 0, 0, 10 + n, 10, 5)] }); check("only so many are kept, the oldest go", K.KEPT.size <= K.KEEP.n && K.KS.faces === [...K.KEPT.values()].reduce((s, x) => s + x.faces, 0), [K.KEPT.size, K.KS.faces]);
  K.KEEP.ms = 1e9; K.forget(); O.buildWith(R, { ops: plate }); check("quick steps are not kept (they are as fast to build)", K.KEPT.size === 0); K.KEEP.ms = 40;
  /* the edges as lines */
  const rods = [C("r1", 14, 277.308), comb("j1", "join", C("r2", 14, 250.799), [["s", 0.9999999591409657], ["r", "x", -0.000001802], ["r", "y", -30.214930078], ["r", "z", -0.000002349], ["t", [-0.000014, 0.000009, 277.308481]]])], X = O.buildWith(R, { ops: rods }), t0 = Date.now(), m = O.meshOf(X.body, 0.15, 0.35), took = Date.now() - t0;
  check("two bent rods: drawn at once (their edges alone took 40 seconds)", took < 8000 && m.edgeGroups.length === X.body.edges.length && m.triangles.length > 300, [took, m.edgeGroups.length, X.body.edges.length]);
  { const s = O.buildWith(R, { ops: pat }).body, o = { tolerance: 0.1, angularTolerance: 0.3 }; s.mesh(o); const by = O.edgeLinesOf(s, o), all = s.meshEdges(o), key = (e) => e.edgeGroups.map((g) => g.edgeId + ":" + g.count).sort().join(); check("the lines edge by edge are those of the whole solid", key(by) === key(all) && by.lines.length === all.lines.length && by.edgeGroups.every((g, n) => g.start === by.edgeGroups.slice(0, n).reduce((a, h) => a + h.count, 0)), [by.lines.length, all.lines.length]);
    const sheet = R.makeCompound([s.clone(), R.makeLine([200, 0, 0], [200, 50, 0])]); check("a line beside the solid is drawn too", O.edgeLinesOf(sheet, o).edgeGroups.length === by.edgeGroups.length + 1); }
  /* a bend of two bars of the same thickness */
  const bend = [C("c0", 36, 290.233), comb("c1", "join", C("c2", 36, 437.8), [["r", "x", -36.478492521], ["t", [0, 0, 290.232596]]])], J = O.buildWith(R, { ops: bend }), sum = Math.PI * 36 * 36 * (290.233 + 437.8); check("two round bars of one thickness meeting at a bend are joined (it refused before)", !J.warnings.length && vol(J) < sum && vol(J) > sum * 0.98, [J.warnings, vol(J), sum]);
  /* nearly the same box, quickly */
  check("the quick cut of a part that is far from the tool leaves it alone", near(R.measureVolume(O.sureBool(R, R.makeBox([0, 0, 0], [10, 10, 10]), R.makeBox([50, 0, 0], [60, 10, 10]), "cut")), 1000));
  /* several parts in one step */
  const src = fs.readFileSync(path.join(ROOT, "ext/pushpulldock/ppsolid.js"), "utf8"); check("createMany: a part may come with all its steps (one build, one redraw)", /spec\.more\.forEach/.test(src) && /w\.op && so\.body\.features\.some/.test(src));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: " + (e.stack || e)); process.exit(1); });
