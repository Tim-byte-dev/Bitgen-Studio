#!/usr/bin/env node
/* bitGen Studio 3.150.0 - ◍ WRAP: a pattern layer wrapped round a body, each closed outline pushed in / out along the surface
 * normal where it lands (body3d "wrap" -> body3docc wrapTools: a ray from outside per piece, flat prisms or spherical caps, one
 * compound boolean) - built here on the vendored OpenCascade: holes on a plate, raised diamonds round a cylinder (a knurl), round
 * dimples all over a ball (a golf ball), the pattern at its own size; + the 3D bar (◍ Wrap onto body, ◍ Texture presets).
 * The real run: scripts/test-ie315000-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const BS = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const w0 = B3.normFeature({ type: "wrap", sketch: "p" }), w1 = B3.normFeature({ type: "wrap", sketch: "p", map: "even", fit: "own", prof: "round", depth: -0.25, count: 300, size: 3.5 });
  check("normFeature wrap: round an axis (Z), stretched all round, flat, depth −1, 1 × 1 by default; its values kept (strings)",
    B3.FEATURES.includes("wrap") && w0.map === "cyl" && w0.axis === "z" && w0.fit === "around" && w0.prof === "flat" && w0.depth === "-1" && w0.rep === "1" && w0.rep2 === "1"
    && w1.map === "even" && w1.fit === "own" && w1.prof === "round" && w1.depth === "-0.25" && w1.count === "300" && w1.size === "3.5", { w0, w1 });
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const circ = (cx, cy, r) => ({ outer: [{ k: "C", c: [cx, cy], r }], holes: [], area: Math.PI * r * r });
  const dia = (cx, cy, w, h) => ({ outer: [{ k: "L", a: [cx, cy - h / 2], b: [cx + w / 2, cy] }, { k: "L", a: [cx + w / 2, cy], b: [cx, cy + h / 2] }, { k: "L", a: [cx, cy + h / 2], b: [cx - w / 2, cy] }, { k: "L", a: [cx - w / 2, cy], b: [cx, cy - h / 2] }], holes: [], area: (w * h) / 2 });
  const SK = {
    plate: { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } },
    rod: { from: "shape", shapeProfiles: [circ(20, 20, 20)], shapeAxes: {}, box: { x: 0, y: 0, w: 40, h: 40 } },
    half: { from: "shape", shapeProfiles: [{ outer: [{ k: "L", a: [0, 0], b: [0, 42.7] }, { k: "A", a: [0, 42.7], b: [0, 0], m: [21.35, 21.35] }], holes: [], area: 716 }], shapeAxes: { left: { o: [0, 0], d: [0, 1] } }, box: { x: 0, y: 0, w: 21.35, h: 42.7 } },
    dots: { from: "shape", shapeProfiles: [0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2].map((j) => circ(10 + 20 * i, 10 + 20 * j, 3))), shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } },
    knurl: { from: "shape", shapeProfiles: [dia(5, 5, 9, 9)], shapeAxes: {}, box: { x: 0, y: 0, w: 10, h: 10 } },
    dimple: { from: "shape", shapeProfiles: [circ(5, 5, 5)], shapeAxes: {}, box: { x: 0, y: 0, w: 10, h: 10 } },
  };
  const body = (feats) => B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) });
  let pl = B3.plan(body([{ type: "extrude", sketch: "plate", dist: "10", mode: "new" }, { type: "wrap", sketch: "dots", map: "plane", depth: "-1" }]), (id) => SK[id] || null);
  const wop = pl.job.ops[1];
  check("plan: a wrap op with the layer's outlines + its box (W 100, H 60), the depth a number", wop && wop.op === "wrap" && wop.profiles.length === 15 && wop.W === 100 && wop.H === 60 && wop.depth === -1 && wop.rep === 1 && !pl.errors.length, { wop: wop && Object.assign({}, wop, { profiles: wop.profiles.length }), err: pl.errors });
  pl = B3.plan(body([{ type: "extrude", sketch: "plate", dist: "10", mode: "new" }, { type: "wrap", sketch: "gone" }, { type: "wrap", sketch: "dots", depth: "0" }, { type: "wrap", sketch: "dots", rep: "50", rep2: "50" }]), (id) => SK[id] || null);
  check("plan errors: the pattern layer gone / depth 0 / more than 2000 pieces", pl.errors.length === 3 && /pattern layer is gone/.test(pl.errors[0].msg) && /depth is 0/.test(pl.errors[1].msg) && /2000 pieces/.test(pl.errors[2].msg), pl.errors);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const run = (feats) => { const p = B3.plan(body(feats), (id) => SK[id] || null); const t0 = Date.now(), r = O.buildWith(R, p.job); return { vol: r.body ? +R.measureVolume(r.body).toFixed(1) : null, warn: r.warnings.map((w) => w.msg), err: p.errors.map((e) => e.msg), ms: Date.now() - t0 }; };
  const plate = { type: "extrude", sketch: "plate", dist: "10", mode: "new" };
  let r = run([plate, { type: "wrap", sketch: "dots", map: "plane", axis: "z", depth: "-1" }]), want = 15 * Math.PI * 9;
  check("Straight on from the top, stretched (the layer = the plate): 15 round holes r 3, 1 deep = 60000 − " + want.toFixed(1), Math.abs(60000 - r.vol - want) < 0.5 && !r.warn.length, r);
  r = run([plate, { type: "wrap", sketch: "dots", map: "plane", axis: "z", fit: "own", depth: "-1" }]);
  check("…at its own size (1 px = 1 unit, centred) - the same here", Math.abs(60000 - r.vol - want) < 0.5 && !r.warn.length, r);
  r = run([plate, { type: "wrap", sketch: "dots", map: "plane", axis: "z", depth: "2" }]);
  check("a plus depth = raised: 15 pegs r 3, 2 high = 60000 + " + (2 * want).toFixed(1), Math.abs(r.vol - 60000 - 2 * want) < 0.5 && !r.warn.length, r);
  const rod = { type: "extrude", sketch: "rod", dist: "60", mode: "new" }, rv = Math.PI * 400 * 60;
  r = run([rod, { type: "wrap", sketch: "knurl", map: "cyl", axis: "z", depth: "1", rep: "24", rep2: "6" }]);
  const tile = ((2 * Math.PI * 20) / 24) * (60 / 6), dk = 144 * tile * 0.405;
  check("a KNURL: a rod r 20 × 60, a diamond tile 24 round × 6 rows, raised 1 = about +" + dk.toFixed(0) + " (each diamond flat on the curve, ±6 %)", r.vol - rv > dk * 0.94 && r.vol - rv < dk * 1.06 && !r.warn.length, { dv: +(r.vol - rv).toFixed(1), dk, r });
  const ball = { type: "revolve", sketch: "half", axis: "left", angle: "360", mode: "new" }, bv = (4 / 3) * Math.PI * 21.35 ** 3;
  r = run([ball]);
  check("a ball r 21.35 (a half disc revolved)", Math.abs(r.vol - bv) / bv < 0.001, r);
  // each dimple = the LENS where the dimple sphere (Rs, its bottom 0.25 under the surface) meets the ball (the surface curves away from the flat cap)
  const Rs = (1.75 ** 2 + 0.25 ** 2) / 0.5, Rb = 21.35, D = Rb - 0.25 + Rs, cap = (Math.PI * (Rb + Rs - D) ** 2 * (D * D + 2 * D * Rs - 3 * Rs * Rs + 2 * D * Rb + 6 * Rs * Rb - 3 * Rb * Rb)) / (12 * D);
  r = run([ball, { type: "wrap", sketch: "dimple", map: "even", depth: "-0.25", prof: "round", count: "120", size: "3.5" }]);
  check("a GOLF BALL: 120 round dimples all over (3.5 wide, 0.25 deep - spherical caps; each the lens of two spheres) = about −" + (120 * cap).toFixed(1) + " (±6 %) in " + r.ms + " ms", bv - r.vol > 120 * cap * 0.94 && bv - r.vol < 120 * cap * 1.06 && !r.warn.length, { removed: +(bv - r.vol).toFixed(1), want: 120 * cap, r });
  r = run([ball, { type: "wrap", sketch: "dimple", map: "even", depth: "0.5", prof: "round", count: "40", size: "4" }]);
  check("round + a plus depth = domes (bumps): the ball grows", r.vol > bv + 40 * 2 && !r.warn.length, { dv: r.vol - bv, r });
  const tile9 = { from: "shape", shapeProfiles: [dia(5, 5, 10, 10)], shapeAxes: {}, box: { x: 0, y: 0, w: 10, h: 10 } }; SK.tile9 = tile9;
  r = run([plate, { type: "wrap", sketch: "tile9", map: "plane", axis: "z", depth: "1", rep: "5", rep2: "3", gap: "25" }]);
  check("Gap 25 %: a layer's box is its outline's (diamonds touching tip to tip) - the gap puts each in a cell 25 % bigger: 15 diamonds 16 × 16 raised 1 = +15 · 128", Math.abs(r.vol - 60000 - 15 * 128) < 0.5 && !r.warn.length, r);
  r = run([plate, { type: "wrap", sketch: "tile9", map: "plane", axis: "z", depth: "1", rep: "5", rep2: "3" }]);
  check("…Gap 0: the diamonds touch - fused first (touching solids in one compound break the boolean): one raised grid, 15 · (20 × 20 / 2)", Math.abs(r.vol - 60000 - 15 * 200) < 0.5 && !r.warn.length, r);
  r = run([plate, { type: "wrap", sketch: "dimple", map: "even", depth: "-0.5", prof: "round", count: "30", size: "30" }]);
  check("pieces that overlap (30 wide, 30 of them on a small plate) are fused first - the cut still works (something removed, no warning)", r.vol < 60000 - 100 && !r.warn.length, r);
  check("pcbodyshape: a path that IS a circle (4 Béziers on one radius) reads as one exact circle (a true cylinder / sphere for OpenCascade)", /function circleOf\(sub, ox, oy\)/.test(BS) && /circleOf\(sub, ox, oy\) \|\|/.test(BS));
  check("…and a Bézier that IS a circular arc (its ends square to the radius) a true arc - only when all a path's curves are (a letter's bowls stay as drawn: an arc meeting a free curve makes a crease a fillet cannot follow)",
    /function arcify\(g\)/.test(BS) && /if \(!sq\(g\.a, g\.c1\) \|\| !sq\(g\.b, g\.c2\)\) return g;/.test(BS) && /arcs\.every\(\(g, i\) => raw\[i\]\.k !== "B" \|\| g\.k === "A"\) \? arcs : raw/.test(BS));
  check("3D bar: ◍ Wrap onto body (a shape / text layer picked - the Into 3D layer's body), ◍ Texture presets (Dimples / Knurl / Bumps), the Wrap fields",
    /"pc3dWrap"/.test(BS) && /function wrapOnto\(/.test(BS) && /"pc3dTexture"/.test(BS) && /function addTexture\(/.test(BS) && /wrap: \[\["map", "Wrap"/.test(BS));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
