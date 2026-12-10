#!/usr/bin/env node
/* bitGen Studio 3.226.0: 🧵 L3 the spine (claude/PROPOSAL-SPINE-L3.md) - ext/pushpulldock/ppspine.js (spineOf from the timeline:
 * one extrude, end push / pulls, a side push / pull = a branch + a shared node, a 🔗 welded boss = a branch, Symmetric / Two sides;
 * planFor: bend / carry / an end / a shared node with and without follow), body3d's spine feature + plan, body3docc's spinemove
 * against analytic volumes (a 100 × 20 × 20 bar pushed twice: the middle node bent = the same volume, the ends kept; carry = the end
 * moved too; an end node = a slanted end; a T with follow = the junction moved rigidly), the wiring. Tim: "when user extrudes
 * consider it as a path in the center of the solid, each face extrude will add a node to the path . so all our solids will fit on a
 * path" - and 7 Dec: "Both, chosen per drag" (bend; Shift = carry), "2 - yes" (both follow a shared node, OFF in its right-click). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SP = require(path.join(ROOT, "ext/pushpulldock/ppspine.js")), B3 = require(path.join(ROOT, "static", "body3d.js")), S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js"));
const PR = require(path.join(ROOT, "ext/pushpulldock/ppprim.js"));
globalThis.PPSpine = SP;                                                 // body3d's plan works the cuts out again through it
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-6 : t);
const nearA = (a, b, t) => a.length === b.length && a.every((x, i) => (Array.isArray(x) ? nearA(x, b[i], t) : near(x, b[i], t)));

const sq = (x0, y0, w, h) => ({ outer: S.loopSegs([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]]), holes: [], area: w * h });
const sk = { k: { shapeProfiles: [sq(0, 0, 20, 20)] } };
const ext = (o) => B3.normFeature(Object.assign({ id: "e", type: "extrude", name: "Extrude 1", sketch: "k", profiles: "all", dist: "40", dir: "one", dist2: "10", z: "0", mode: "new" }, o));
const push = (id, p, n, d) => B3.normFeature({ id, type: "pushface", name: "Push/Pull " + id, ref: { p, n }, dist: String(d) });
const bar = [ext(), push("p1", [10, 10, 40], [0, 0, 1], 30), push("p2", [10, 10, 70], [0, 0, 1], 30)];
const body = (feats) => ({ params: [], features: feats });

(async () => {
  // ---- pure: the spine from the timeline
  check("centroidOf: a 20 × 20 square at 0,0 = (10, 10); an L of two rectangles = area-weighted", nearA(SP.centroidOf([sq(0, 0, 20, 20)]), [10, 10]) && nearA(SP.centroidOf([sq(0, 0, 10, 10), sq(10, 0, 30, 10)]), [20, 5]));
  check("cornersOf: a square = its 4 corners; a circle (an arc) = none (round)", SP.cornersOf([sq(0, 0, 20, 20)]).length === 4 && SP.cornersOf([{ outer: [{ k: "C", c: [0, 0], r: 5 }], holes: [] }]) === null);
  const s1 = SP.spineOf(body([ext()]), sk);
  check("one extrude = 2 nodes at its profile's middle, z 0 and 40, square sections", s1.ok && s1.paths.length === 1 && s1.paths[0].length === 2 && nearA(s1.nodes["e:0"].p, [10, 10, 0]) && nearA(s1.nodes["e:1"].p, [10, 10, 40]) && s1.nodes["e:1"].sec.length === 4, s1);
  const s2 = SP.spineOf(body(bar), sk);
  check("+ two push / pulls of the end face = 4 nodes in a row (z 0, 40, 70, 100)", s2.ok && JSON.stringify(s2.paths) === JSON.stringify([["e:0", "e:1", "p1:1", "p2:1"]]) && near(s2.nodes["p2:1"].p[2], 100), s2.paths);
  const s2b = SP.spineOf(body([ext(), push("b1", [10, 10, 0], [0, 0, -1], 15)]), sk);
  check("a push of the BOTTOM face = a node before the first (z -15)", s2b.paths[0][0] === "b1:1" && near(s2b.nodes["b1:1"].p[2], -15), s2b.paths);
  const s2c = SP.spineOf(body([ext(), push("c1", [10, 10, 40], [0, 0, 1], -10)]), sk);
  check("a minus push of the end = that end back (z 30), no new node", s2c.paths[0].length === 2 && near(s2c.nodes["e:1"].p[2], 30));
  check("Symmetric: -20 .. 20; Two sides: -10 .. 40", near(SP.spineOf(body([ext({ dir: "sym" })]), sk).nodes["e:0"].p[2], -20) && near(SP.spineOf(body([ext({ dir: "two" })]), sk).nodes["e:0"].p[2], -10));
  const sideP = push("sb", [20, 10, 20], [1, 0, 0], 15);
  const s3 = SP.spineOf(body([ext(), sideP]), sk);
  check("a SIDE push / pull = a branch: a shared node on the axis (10, 10, 20), then the face (20, 10, 20), then its top (35, 10, 20)",
    s3.paths.length === 2 && JSON.stringify(s3.paths[0]) === JSON.stringify(["e:0", "sb:r", "e:1"]) && s3.nodes["sb:r"].shared && nearA(s3.nodes["sb:r"].p, [10, 10, 20])
    && nearA(s3.nodes["sb:0"].p, [20, 10, 20]) && nearA(s3.nodes["sb:1"].p, [35, 10, 20]) && s3.branches[0].kind === "push", s3.paths);
  check("the side face is the whole side (z 0..40): the junction runs -0.5 .. 40.5 along the parent", nearA(s3.nodes["sb:r"].ext, [-0.5, 40.5]), s3.nodes["sb:r"].ext);
  // a 🔗 welded boss on the right side of a box (its tool drawn on the side face): a branch
  const A = PR.specOf("box", { w: 100, d: 20, h: 20 }, [0, 0, 0]);
  const f0 = B3.normFeature(Object.assign({ id: "f0", name: "Box" }, A.feat));
  const fr = S.frameOf([0, 0, 1], [0.04, 0.0, 0.02]);
  const tsk = { t1: { shapeProfiles: [sq(0, 0, 10, 10)] } };
  const boss = B3.normFeature({ id: "w1", type: "combine", name: "Boss", mode: "join", tool: { params: [], features: [B3.normFeature({ id: "x", type: "extrude", sketch: "t1", profiles: "all", dist: "15", dir: "one", dist2: "1", z: "0", mode: "new", name: "E" })], snap: tsk }, steps: S.stepsOf(fr, A.fr), weld: { face: "top face" } });
  const s4 = SP.spineOf(body([f0, boss]), A.sk);
  const bx = s4.nodes["f0:0"], br0 = s4.nodes["w1:0"], br1 = s4.nodes["w1:1"];
  check("a 🔗 welded boss on the box's top = a branch: from its middle on the face to its top (15 up), its root on the box's axis", s4.ok && s4.branches.length === 1 && s4.branches[0].kind === "weld"
    && near(br1.p[2] - br0.p[2], 15) && near(br0.p[2], 20) && s4.nodes["w1:r"].shared, { bx, br0, br1, paths: s4.paths });
  check("a revolve first with no axis to turn round = no spine, in words (3.228.0: revolves have spines)", /axis is not there/.test(SP.spineOf(body([B3.normFeature({ id: "r", type: "revolve", sketch: "k", axis: "left", angle: "360", name: "R" })]), sk).why));

  // ---- planFor
  const pb = SP.planFor(s2, "e:1", { d: [0, 10, 0] }), pc = SP.planFor(s2, "e:1", { d: [0, 0, 5], carry: true }), pe = SP.planFor(s2, "p2:1", { d: [5, 0, 0] }), ps = SP.planFor(s2, "e:0", { d: [5, 0, 0] });
  check("a middle node (z 40): BEND = cuts at 0, 40, 70 - keep / its corners / its corners / keep", pb.planes && pb.planes.map((q) => q.p[2]).join() === "0,40,70" && pb.acts.join() === "keep,hi,lo,keep", pb);
  check("Shift = CARRY: cuts at 0, 40 - keep / its corners / moved", pc.planes && pc.planes.map((q) => q.p[2]).join() === "0,40" && pc.acts.join() === "keep,hi,move", pc);
  check("the far end (z 100): its face's corners; the start (z 0): its face's corners", pe.planes.map((q) => q.p[2]).join() === "70,100" && pe.acts.join() === "keep,hi,keep" && ps.planes.map((q) => q.p[2]).join() === "0,40" && ps.acts.join() === "keep,lo,keep", [pe, ps]);
  const pj = SP.planFor(s3, "sb:r", { d: [0, 0, 5] }), pj2 = SP.planFor(s3, "sb:r", { d: [0, 0, 5], follow: false }), pr = SP.planFor(s3, "e:1", { d: [0, 5, 0] });
  check("a branch whose junction runs across the parent's nodes (the whole side pushed) = refused in words", /sits across a node/.test(pj.why || ""), pj);
  check("a shared node, OFF (only the branch): the cut at the branch's face, its base slides (d in the face)", pj2.planes && pj2.branch && near(pj2.planes[0].p[0], 20) && pj2.acts.join() === "keep,lo,keep" && nearA(pj2.d, [0, 0, 5]), pj2);
  check("a node dragged past its neighbour along the spine (z 40 -> 75, past 70) = refused in words; carried that far = fine",
    /would pass the next node/.test(SP.planFor(s2, "e:1", { d: [0, 0, 35] }).why || "") && !!SP.planFor(s2, "e:1", { d: [0, 0, 35], carry: true }).planes && /would pass/.test(SP.planFor(s2, "p1:1", { d: [0, 0, -31] }).why || ""));
  check("bending next to a branch whose junction spans the whole side = refused in words (the cut would go through it)", /sits across/.test(pr.why || ""), pr);
  const rs = SP.planFor(SP.spineOf(body([ext()]), { k: { shapeProfiles: [{ outer: [{ k: "C", c: [0, 0], r: 5 }], holes: [], area: 78 }] } }), "e:1", { d: [1, 0, 0] });
  check("3.227.0: a round section can move too (the cuts planned)", rs.planes && rs.acts.join() === "keep,hi,keep", rs);
  // 3.227.0: a node added by a double-click (no material) - on the segment, a square section there
  const sa = SP.spineOf(body([ext(), B3.normFeature({ id: "n1", type: "spine", name: "Spine 1", add: true, at: [12, 9, 15] })]), sk);
  check("a node added at (12, 9, 15) = on the axis at z 15, between the two, its section the square there", JSON.stringify(sa.paths[0]) === JSON.stringify(["e:0", "n1:n", "e:1"]) && nearA(sa.nodes["n1:n"].p, [10, 10, 15]) && near(sa.nodes["n1:n"].sec[0][2], 15), sa.paths);
  check("dispAt: a bent piece moves its points by their share of the way", (() => { const pl = { planes: [{ p: [0, 0, 0], n: [0, 0, 1] }, { p: [0, 0, 40], n: [0, 0, 1] }], acts: ["keep", "hi", "keep"], d: [4, 0, 0] }; return nearA(SP.dispAt(pl, [0, 0, 10]), [1, 0, 0]) && nearA(SP.dispAt(pl, [0, 0, 40]), [4, 0, 0]) && nearA(SP.dispAt(pl, [0, 0, -1]), [0, 0, 0]); })());

  // ---- a 🧵 step moves the nodes as the engine does
  const sf = (o) => B3.normFeature(Object.assign({ id: "s1", type: "spine", name: "Spine 1" }, o));
  const s5 = SP.spineOf(body(bar.concat([sf({ node: "e:1", d: [0, 10, 0] })])), sk);
  check("after a bend of z 40 by y 10: that node moved, its neighbours kept", nearA(s5.nodes["e:1"].p, [10, 20, 40]) && nearA(s5.nodes["p1:1"].p, [10, 10, 70]) && nearA(s5.nodes["e:1"].sec[0], [0, 10, 40]));
  const s6 = SP.spineOf(body(bar.concat([sf({ node: "e:1", d: [0, 0, 5], carry: true })])), sk);
  check("after a carry of z 40 by z 5: it and everything after moved (70 -> 75, 100 -> 105)", near(s6.nodes["e:1"].p[2], 45) && near(s6.nodes["p1:1"].p[2], 75) && near(s6.nodes["p2:1"].p[2], 105) && near(s6.nodes["e:0"].p[2], 0));
  check("normFeature keeps a spine step (node, d, carry, follow, planes, acts)", (() => { const f = sf({ node: "e:1", d: [1, 2, 3], carry: true, follow: false, planes: [{ p: [0, 0, 1], n: [0, 0, 1] }], acts: ["keep", "hi", "bad"] }); return f.node === "e:1" && f.carry && f.follow === false && f.planes.length === 1 && f.acts.join() === "keep,hi,keep"; })());
  const plan = B3.plan(B3.newBody({ features: bar.concat([sf({ node: "e:1", d: [0, 10, 0] })]) }), (id) => sk[id] || null);
  const op = plan.job.ops.find((o) => o.op === "spinemove");
  check("body3d plan: a spine step = a spinemove op with the cuts worked out from the spine before it", op && op.planes.map((q) => q.p[2]).join() === "0,40,70" && op.acts.join() === "keep,hi,lo,keep" && nearA(op.d, [0, 10, 0]) && !plan.errors.length, plan.errors);

  // ---- OpenCascade against analytic volumes
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const build = (feats, skx) => { const pl = B3.plan(B3.newBody({ features: feats }), (id) => (skx || sk)[id] || null); const r = O.buildWith(R, pl.job); return Object.assign(r, { errors: pl.errors }); };
    const bb = (b) => b.boundingBox.bounds.map((a) => a.map((x) => +x.toFixed(3)));
    const b0 = build(bar);
    check("the bar: 100 × 20 × 20 = 40 000 mm³", near(R.measureVolume(b0.body), 40000, 1e-3));
    const b1 = build(bar.concat([sf({ node: "e:1", d: [0, 10, 0] })]));
    check("the middle node (z 40) bent 10 mm sideways: the same volume (two sheared pieces), y up to 30, the ends kept", near(R.measureVolume(b1.body), 40000, 1e-2) && nearA(bb(b1.body), [[0, 0, 0], [20, 30, 100]], 1e-3) && !b1.warnings.length, [R.measureVolume(b1.body), bb(b1.body), b1.warnings]);
    const b2 = build(bar.concat([sf({ node: "e:1", d: [0, 0, 5], carry: true })]));
    check("Shift = carry 5 mm along: 400 × 45 + the rest moved = 42 000 mm³, the end at z 105", near(R.measureVolume(b2.body), 42000, 1e-2) && near(bb(b2.body)[1][2], 105, 1e-3), [R.measureVolume(b2.body), bb(b2.body)]);
    const b3 = build(bar.concat([sf({ node: "p2:1", d: [5, 0, 0] })]));
    check("the end node moved 5 mm in x = a slanted end: the same volume, x up to 25", near(R.measureVolume(b3.body), 40000, 1e-2) && near(bb(b3.body)[1][0], 25, 1e-3), [R.measureVolume(b3.body), bb(b3.body)]);
    const b4 = build(bar.concat([sf({ node: "e:1", d: [0, 0, 5] })]));
    check("bent along the axis (z 40 -> 45): the ends kept, the same volume", near(R.measureVolume(b4.body), 40000, 1e-2) && near(bb(b4.body)[1][2], 100, 1e-3));
    // a T: a 40-long bar + its whole side pushed out 15 (a branch): 16 000 + 12 000
    const T0 = [ext(), sideP], tb = build(T0);
    check("a T (bar + its side pushed out 15 = a branch): 16 000 + 12 000 mm³", near(R.measureVolume(tb.body), 28000, 1e-2), R.measureVolume(tb.body));
    const t2 = build(T0.concat([sf({ node: "sb:r", d: [0, 0, 5], follow: false })]));
    check("OFF (only the branch): its base slides 5 mm along z on the face, the bar untouched - the volume kept, the branch leans (z to 45)", t2.body && !t2.warnings.length && near(R.measureVolume(t2.body), 28000, 1) && near(bb(t2.body)[1][2], 45, 1e-3) && near(bb(t2.body)[0][2], 0, 1e-3), [t2.warnings, t2.body && R.measureVolume(t2.body), t2.body && bb(t2.body)]);
    // the bar + a 🔗 welded 10 × 10 boss on its x = 20 side at z 50..60, 15 out: the shared node moved 5 along z, both following
    const sb = { t1: { shapeProfiles: [sq(0, 0, 10, 10)] } };
    const wb = B3.normFeature({ id: "w2", type: "combine", name: "Side boss", mode: "join", tool: { params: [], features: [B3.normFeature({ id: "x", type: "extrude", sketch: "t1", profiles: "all", dist: "15", dir: "one", dist2: "1", z: "0", mode: "new", name: "E" })], snap: sb }, steps: [["r", "y", 90], ["t", [20, 5, 60]]], weld: { face: "right face" } });
    const sw = SP.spineOf(body(bar.concat([wb])), sk);
    check("the side boss = a branch rooted at z 55 on the bar's axis, the junction 49.5 .. 60.5", sw.nodes["w2:r"] && nearA(sw.nodes["w2:r"].p, [10, 10, 55]) && nearA(sw.nodes["w2:r"].ext, [49.5, 60.5]) && nearA(sw.nodes["w2:1"].p, [35, 10, 55]), sw.nodes["w2:r"]);
    const pw = SP.planFor(sw, "w2:r", { d: [0, 0, 5] }), pw0 = SP.planFor(sw, "w2:r", { d: [3, 0, 5], follow: false });
    check("both follow: cuts 40 / 49.5 / 60.5 / 70 - its corners / moved / its corners", pw.planes && pw.planes.map((q) => q.p[2]).join() === "40,49.5,60.5,70" && pw.acts.join() === "keep,hi,move,lo,keep", pw);
    check("OFF on a 🔗 boss = its slide in the face (d in the face: x dropped)", pw0.weld === "w2" && nearA(pw0.d, [0, 0, 5]), pw0);
    const wt = build(bar.concat([wb])), w1 = build(bar.concat([wb, sf({ node: "w2:r", d: [0, 0, 5] })]));
    const one = (b) => (b.solids ? b.solids.length : 1) === 1;
    const bossBox = (b) => bb(b.intersect(R.makeBaseBox(100, 100, 300).translate([70.5, 0, -100])));
    check("the T: 40 000 + 1 500 mm³, the boss at z 50 .. 60", near(R.measureVolume(wt.body), 41500, 1e-2) && nearA(bossBox(wt.body).map((a) => a[2]), [50, 60], 1e-3), [R.measureVolume(wt.body), bossBox(wt.body)]);
    check("its shared node moved 5 mm along, both following: the junction + boss moved rigidly (z 55 .. 65), the volume kept, the bar's ends kept",
      w1.body && !w1.warnings.length && near(R.measureVolume(w1.body), 41500, 1e-2) && nearA(bossBox(w1.body).map((a) => a[2]), [55, 65], 1e-3) && near(bb(w1.body)[1][2], 100, 1e-3), [w1.warnings, w1.body && R.measureVolume(w1.body), w1.body && bossBox(w1.body)]);
    // 3.227.0: round + irregular sections bend (re-lofted), a branch on a bent piece bends along, an added node
    const C = (r) => ({ k: { shapeProfiles: [{ outer: [{ k: "C", c: [10, 10], r }], holes: [], area: Math.PI * r * r }] } });
    const rb = build(bar.concat([sf({ node: "e:1", d: [0, 10, 0] })]), C(10)), r0 = build(bar, C(10));
    check("a ROUND bar (⌀ 20, 100 long) bent 10 mm at its middle: re-lofted - the same volume (π·100·100), y up to 30", r0.body && rb.body && !rb.warnings.length && near(R.measureVolume(rb.body), Math.PI * 10000, 2) && near(bb(rb.body)[1][1], 30, 0.01), [rb.warnings, rb.body && R.measureVolume(rb.body), rb.body && bb(rb.body)]);
    const Dk = { k: { shapeProfiles: [{ outer: [{ k: "L", a: [0, 0], b: [20, 0] }, { k: "A", a: [20, 0], m: [10, 10], b: [0, 0] }], holes: [], area: 157 }] } };
    const d0 = build(bar, Dk), d1 = build(bar.concat([sf({ node: "e:1", d: [3, 0, 0] })]), Dk);
    check("an IRREGULAR (D-shaped: a line + an arc) bar bent: the same volume, x up to 23", d0.body && d1.body && !d1.warnings.length && near(R.measureVolume(d1.body), R.measureVolume(d0.body), 1) && near(bb(d1.body)[1][0], 23, 0.01), [d1.warnings, d0.body && R.measureVolume(d0.body), d1.body && R.measureVolume(d1.body), d1.body && bb(d1.body)]);
    const wb2 = build(bar.concat([wb, sf({ node: "e:1", d: [0, 10, 0] })]));
    check("the bar's node at z 40 bent 10 mm in y with the 🔗 boss on the piece after it (z 50..60): the boss bends along - moved half way (y 10..20), the volume kept, one solid",
      wb2.body && !wb2.warnings.length && near(R.measureVolume(wb2.body), 41500, 1) && nearA(bossBox(wb2.body).map((a) => a[1]), [10, 20], 0.01) && one(wb2.body), [wb2.warnings, wb2.body && R.measureVolume(wb2.body), wb2.body && bossBox(wb2.body)]);
    const wb3 = build(bar.concat([wb, sf({ node: "e:1", d: [5, 0, 0] })]));
    check("bent toward the boss (x 5): the boss moved 2.5 out (to x 37.5) and still joined (one solid)", wb3.body && !wb3.warnings.length && near(bb(wb3.body)[1][0], 37.5, 0.01) && one(wb3.body), [wb3.warnings, wb3.body && bb(wb3.body), wb3.body && one(wb3.body)]);
    const an = build([ext(), B3.normFeature({ id: "n1", type: "spine", name: "Spine 1", add: true, at: [10, 10, 20] }), sf({ node: "n1:n", d: [0, 5, 0] })]);
    check("a node added at z 20 then bent 5 mm: 16 000 mm³ kept, y up to 25, the ends kept", an.body && !an.warnings.length && near(R.measureVolume(an.body), 16000, 0.5) && nearA(bb(an.body), [[0, 0, 0], [20, 25, 40]], 0.01), [an.warnings, an.errors, an.body && bb(an.body)]);
  } else console.log("SKIP: OpenCascade (replicad) is not here");

  // ---- wiring
  const BD = src("static/body3d.js"), OCC = src("static/body3docc.js"), EXT = src("ext/pushpulldock/ext.json"), SO = src("ext/pushpulldock/ppsolid.js"), SPJ = src("ext/pushpulldock/ppspine.js");
  check("body3d: the spine feature + its plan through PPSpine.planStep; spinemove is OpenCascade's", /"faceoffset", "spine"(, "displace")?(, "stepbase")?\]/.test(BD) && /SP\.planStep\(body, sketchOf, fi, f\)/.test(BD) && /some\(\(o\) => o\.op === "spinemove"\)\) e = "occ"/.test(BD));
  check("body3docc: spineMove (halfSpace cuts, moveCorners, fuse) wired in buildWith", /function spineMove\(R, body, op\)/.test(OCC) && /op\.op === "spinemove"\) body = spineMove\(R, body, op\)/.test(OCC));
  check("ext.json: ppspine.js right after ppquads.js", EXT.indexOf('"ppspine.js"') > EXT.indexOf('"ppquads.js"') && EXT.indexOf('"ppspine.js"') < EXT.indexOf('"ppimport.js"'));
  check("ppsolid: 🧵 in the panel (PPSpine.panel), the icon and the label of a spine step", /root\.PPSpine\.panel\(b, so\)/.test(SO) && /spine: "🧵"/.test(SO) && /f\.type === "spine"/.test(SO));
  check("ppspine (browser): 👁 Spine overlay (pp-spine), the press claimed in the capture phase, ONE step on letting go, the right-click OFF",
    /g\.name = "pp-spine"/.test(SPJ) && /addEventListener\("pointerdown", down, true\)/.test(SPJ) && /S\.addFeat\(so\.id, \{ type: "spine"/.test(SPJ) && /Only this branch moves/.test(SPJ));
  done();
})();
