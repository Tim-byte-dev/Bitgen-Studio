#!/usr/bin/env node
/* bitGen Studio 3.170.0 - ⤳ SWEEP FACE (static/body3d.js + body3docc.js; ext/pushpulldock/ppflex.js, ppsolid.js, ppbrep.js): a
 * picked flat face swept out (a join) or in (a minus - a cut) a distance, bent by an angle toward a way in its plane (an arc of
 * that length - radius = distance / angle), its end scaled X / Y; the face's outline read by OpenCascade after the steps before
 * it (lines, arcs, circles, chained); OpenCascade volumes against the formulas (Pappus for the bends); refusals in words;
 * the Bend toward ways; the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const FX = require(path.join(ROOT, "ext", "pushpulldock", "ppflex.js")), SO = require(path.join(ROOT, "ext", "pushpulldock", "ppsolid.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => a != null && Math.abs(a - b) <= t;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }

  /* ---- normFeature / plan */
  const nf = B3.normFeature({ type: "facesweep", ref: { p: [1, 2, 3], n: [0, 0, 1] }, dist: 40, angle: 30, bv: [1, 0, 0], bend: "+x" });
  check("normFeature: ⤳ facesweep keeps ref, dist / angle / scaleX / scaleY as strings (100 % when missing), bv as numbers, bend",
    B3.FEATURES.includes("facesweep") && nf.dist === "40" && nf.angle === "30" && nf.scaleX === "100" && nf.scaleY === "100" && nf.bv.join() === "1,0,0" && nf.bend === "+x" && nf.ref.p.join() === "1,2,3", nf);
  check("… a bend way of no length is dropped (bv null)", B3.normFeature({ type: "facesweep", bv: [0, 0, 0] }).bv === null);
  const sq = (w, h, x, y) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map((a, i, A) => ({ k: "L", a, b: A[(i + 1) % 4] }));
  const sk = { p: { shapeProfiles: [{ outer: sq(100, 100, 0, 0), holes: [] }] }, c: { shapeProfiles: [{ outer: [{ k: "C", c: [50, 50], r: 30 }], holes: [] }] },
    h: { shapeProfiles: [{ outer: sq(100, 100, 0, 0), holes: [[{ k: "C", c: [50, 50], r: 20 }]] }] } };
  const feats = (fsw, ske) => [{ id: "e", type: "extrude", sketch: ske || "p", dist: "100", mode: "new" }, Object.assign({ id: "s", type: "facesweep" }, fsw)];
  const plan = (fsw, ske) => B3.plan({ features: feats(fsw, ske) }, (id) => sk[id]);
  const top = { p: [50, 50, 100], n: [0, 0, 1] }, side = { p: [100, 50, 50], n: [1, 0, 0] };
  const p1 = plan({ ref: top, dist: "50", angle: "30", bv: [1, 0, 0], scaleX: "50" });
  check("plan: {op facesweep, ref, dist, angle, bv, sx, sy (fractions)}", p1.job.ops[1] && p1.job.ops[1].op === "facesweep" && p1.job.ops[1].dist === 50 && p1.job.ops[1].angle === 30 && p1.job.ops[1].sx === 0.5 && p1.job.ops[1].sy === 1, p1.job.ops[1]);
  const er = (f) => ((plan(f).errors[0] || {}).msg || "");
  check("plan refuses in words: distance 0, an end of 0 %, a bend of 180°, a bend with no way",
    /distance is 0/.test(er({ ref: top, dist: "0" })) && /more than 0 %/.test(er({ ref: top, dist: "5", scaleY: "0" })) && /less than 180/.test(er({ ref: top, dist: "5", angle: "180", bv: [1, 0, 0] })) && /which way it bends/.test(er({ ref: top, dist: "5", angle: "20" })));
  check("a Blender engine hands ⤳ to OpenCascade", /\|\| o\.op === "facesweep"\)\) e = "occ"/.test(read("static/body3d.js")));

  if (R) {
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const run = (fsw, ske) => { const r = O.buildWith(R, plan(fsw, ske).job); return { v: r.body ? R.measureVolume(r.body) : null, w: r.warnings.map((x) => x.msg), bb: r.body ? r.body.boundingBox.bounds : null }; };
    const a = run({ ref: top, dist: "50" }), b = run({ ref: top, dist: "-30" });
    check("OpenCascade: a 100 mm cube's top swept straight out 50 = 1.5 M mm³ (box to z 150); a minus 30 = a cut to z 70 (0.7 M)",
      near(a.v, 1.5e6, 1) && near(a.bb[1][2], 150, 1e-4) && near(b.v, 0.7e6, 1) && near(b.bb[1][2], 70, 1e-4), [a, b]);
    const c = run({ ref: top, dist: "60", scaleX: "50", scaleY: "50" }), c2 = run({ ref: top, dist: "60", scaleX: "200", scaleY: "100" });
    check("… its end at 50 % = a frustum (1 M + 60 × (A + a + √Aa) / 3 = 1.35 M); 200 % one way = 1 M + 60 × 1.5 × 10 000 (1.9 M)",
      near(c.v, 1.35e6, 2) && near(c2.v, 1.9e6, 2), [c.v, c2.v]);
    const L = 200 * Math.PI / 4, d = run({ ref: side, dist: String(L), angle: "45", bv: [0, 0, 1] });
    check("… the side face bent 45° up over 157 mm (radius 200) = 1 M + 10 000 × 157.08 (Pappus) within 0.001 %, rising above the cube",
      near(d.v, 1e6 + 1e4 * L, (1e6 + 1e4 * L) * 1e-5) && d.bb[1][2] > 140, [d.v, 1e6 + 1e4 * L, d.bb]);
    const e = run({ ref: side, dist: String(L), angle: "-45", bv: [0, 0, 1] });
    check("… a minus angle bends the other way (down - below the cube), the same volume", near(e.v, d.v, d.v * 1e-6) && e.bb[0][2] < -40, e.bb);
    const f = run({ ref: top, dist: String(L), angle: "45", bv: [1, 0, 0] }, "c");
    check("… a round face (a cylinder's top, ⌀ 60) bent 45°: π 30² (100 + 157.08) within 0.001 %", near(f.v, Math.PI * 900 * (100 + L), Math.PI * 900 * (100 + L) * 1e-5), f.v);
    const g = run({ ref: top, dist: "40" }, "h");
    check("… a face with a hole (a square with a round hole) swept out 40 keeps its hole: (10 000 − π 20²) × 140", near(g.v, (1e4 - Math.PI * 400) * 140, 2), g.v);
    const t = run({ ref: side, dist: "30", angle: "90", bv: [0, 0, 1] });
    check("a bend tighter than the face is wide is refused in words (its radius)", t.w.some((m) => /too tight for this face/.test(m) && /radius 19\.1 mm/.test(m)), t.w);
    // the outline reader on its own: a stadium face (2 lines + 2 half circles) chained end to end, the arcs kept as arcs
    const st = R.makeCylinder(10, 5, [0, 0, 0], [0, 0, 1]).fuse(R.makeCylinder(10, 5, [30, 0, 0], [0, 0, 1])).fuse(R.makeBox([0, -10, 0], [30, 10, 5]));
    const F = st.faces.find((x) => x.geomType === "PLANE" && x.normalAt().z > 0.9), lp = O.faceLoops2D(R, F, [0, 0, 5], [1, 0, 0], [0, 1, 0]);
    const chained = lp.outer.every((s, i) => { const nx = lp.outer[(i + 1) % lp.outer.length]; return Math.hypot(s.b[0] - nx.a[0], s.b[1] - nx.a[1]) < 1e-9; });
    check("faceLoops2D: a stadium's outline - chained end to end exactly, its curves kept as arcs (A), its lines as lines", chained && lp.outer.filter((s) => s.k === "A").length >= 2 && lp.outer.some((s) => s.k === "L"), lp.outer.map((s) => s.k));
  }

  /* ---- Bend toward: the world's axes as they lie in the face */
  const fr = SO.frameOf([0, 0, 1], [0, 0, 0]);
  const up = FX.bendOptsOf(fr, [0, 0, 1]).map((o) => o.key), sideW = FX.bendOptsOf(fr, SO.toLocal(Object.assign({}, fr, { o: [0, 0, 0], s: 1 }), [1, 0, 0])).map((o) => o.key);
  check("bendOptsOf: a face looking up can bend ±X / ±Y (not up / down); a face looking along X can bend ±Y / up / down", up.join() === "+x,-x,+y,-y" && sideW.join() === "+y,-y,+z,-z", { up, sideW });
  const fr2 = SO.frameOf([0, 1, 0], [1, 2, 3]), o2 = FX.bendOptsOf(fr2, [0, 0, 1]).find((o) => o.key === "+z");
  const w2 = o2 ? [0, 1, 2].map((j) => o2.bv[0] * fr2.R[0][j] + o2.bv[1] * fr2.R[1][j] + o2.bv[2] * fr2.R[2][j]) : null;
  check("… in a turned solid each way's bv (its own space) points that way in the world", w2 && near(w2[2], 1, 1e-9), { o2, w2 });

  /* ---- wiring */
  const SS = read("ext/pushpulldock/ppsolid.js"), BR = read("ext/pushpulldock/ppbrep.js"), PF = read("ext/pushpulldock/ppflex.js");
  check("◇ Pick faces ▸ ⤳ Sweep starts a facesweep session (the last face picked); the session: Distance, Bend (°), Bend toward, End width / height %",
    /go\("⤳ Sweep",[^\n]*startPick\(so\.id, "facesweep"/.test(BR) && /T === "facesweep"/.test(SS) && /row\("Bend \(°\)", ang/.test(SS) && /selIn\("Bend toward", "bend"/.test(SS) && /pc\("End width %", "scaleX"/.test(SS));
  check("Bend toward sets bv (PPFlex.bendSet from setD); an angle with no way picks the first; KEYS carry bend / bv; the timeline label / icon ⤳",
    /root\.PPFlex\.bendSet\(/.test(SS) && /function bendSet\(so, d, k\)/.test(PF) && /"bend", "bv"/.test(SS) && /facesweep: "⤳"/.test(SS) && /if \(f\.type === "facesweep"\) return ICON\.facesweep/.test(SS));
  check("nothing in server.js", !/facesweep/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
