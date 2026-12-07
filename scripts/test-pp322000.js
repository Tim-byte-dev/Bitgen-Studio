#!/usr/bin/env node
/* bitGen Studio — 3.220.0: ↻ REVOLVE A HALF PROFILE FROM A CANVAS + 👁 THE TRACED OUTLINE BEFORE BUILDING (the canvases' leftovers of
 * claude/PROPOSAL-CANVASES.md - "one canvas only: ... or ↻ revolve it about a picked axis"). ppcanvas.js halfOf (the outline cut at
 * the axis: up through its middle / along its left edge / across its middle, following the picture's turn; a hole the axis crosses
 * left out; more than two crossings refused), profileFor with an axis (the frame's own Y = the axis - exact on a turned canvas),
 * revolveFeat, traceKey; built on the vendored OpenCascade against analytic volumes and world boxes. The browser run:
 * scripts/test-pp322000-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "ext/pushpulldock/ppcanvas.js")), S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-9 : t);
/** a picture W × H: inside(x, y) = the shape (black on white) */
function pic(W, H, inside) { const p = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x), on = inside(x + 0.5, y + 0.5); p[i] = p[i + 1] = p[i + 2] = on ? 20 : 250; p[i + 3] = 255; } return p; }
const cv = (kind, extra) => C.clean(Object.assign({ id: 1, src: "x", plane: C.planeOf(kind), w: 4, h: 4, cx: 0, cy: 2 }, extra || {}));

(async () => {
  // a 2 m wide, 2.96 m tall rectangle on a 4 m canvas (100 px: 50 × 74 px)
  const rect = pic(100, 100, (x, y) => x > 25 && x < 75 && y > 12.5 && y < 87.5);
  const c0 = cv("front", { cx: 0.7 }), o0 = C.outlineOf(c0, rect, 100, 100, 60, 0.5);
  const h0 = C.halfOf(c0, o0, "mid");
  check("halfOf │ middle: the rectangle's right half (from the axis at x 0.7 to 1.7), the axis upright through its middle", !h0.err && JSON.stringify(h0.outer) === "[[0.7,3.48],[1.7,3.48],[1.7,0.52],[0.7,0.52]]" && JSON.stringify(h0.axis) === JSON.stringify({ o: [0.7, 2], d: [-0, 1] }) && h0.crossings === 2, h0);
  const hl = C.halfOf(c0, o0, "left");
  check("halfOf ▏ left edge: the whole shape kept (it is all to the right), the axis on its left edge", !hl.err && hl.outer.length === 4 && hl.axis.o[0] === -0.3 && hl.crossings === 0, hl);
  const ha = C.halfOf(c0, o0, "across");
  check("halfOf ─ across: the top half, the axis level through its middle (2 m up)", !ha.err && ha.outer.every((q) => q[1] >= 2 - 1e-9) && ha.axis.o[1] === 2 && near(Math.abs(ha.axis.d[0]), 1), ha);
  const ct = cv("front", { rot: 30 }), ht = C.halfOf(ct, C.outlineOf(ct, rect, 100, 100, 60, 0.5), "mid");
  check("… on a canvas turned 30° the axis turns with the picture (its up = (−sin 30°, cos 30°))", !ht.err && near(ht.axis.d[0], -0.5, 1e-9) && near(ht.axis.d[1], Math.cos(Math.PI / 6), 1e-9), ht.axis);
  const ring = pic(100, 100, (x, y) => x > 25 && x < 75 && y > 12.5 && y < 87.5 && !(x > 60 && x < 70 && y > 45 && y < 55));
  const mid = pic(100, 100, (x, y) => x > 25 && x < 75 && y > 12.5 && y < 87.5 && !(x > 45 && x < 55 && y > 45 && y < 55));
  const c1 = cv("front"), hr = C.halfOf(c1, C.outlineOf(c1, ring, 100, 100, 60, 0.5), "mid"), hm = C.halfOf(c1, C.outlineOf(c1, mid, 100, 100, 60, 0.5), "mid");
  check("a hole on the kept side stays; a hole the axis crosses is left out (counted)", hr.holes.length === 1 && hr.dropped === 0 && hm.holes.length === 0 && hm.dropped === 1, [hr.holes.length, hr.dropped, hm.holes.length, hm.dropped]);
  const ess = pic(100, 100, (x, y) => (x > 20 && x < 80 && y > 10 && y < 30) || (x > 20 && x < 40 && y > 10 && y < 90) || (x > 20 && x < 80 && y > 70 && y < 90) || (x > 60 && x < 80 && y > 50 && y < 90));
  const he = C.halfOf(c1, C.outlineOf(c1, ess, 100, 100, 60, 0.5), "mid");
  check("an outline that crosses the axis more than twice is refused in words", !!he.err && /crosses the axis \d+ times/.test(he.err), he);
  check("the turned solid's feature: a whole turn round the sketch's axis 'ax', a new body", JSON.stringify(C.revolveFeat("c0")) === JSON.stringify({ type: "revolve", sketch: "c0", profiles: "all", angle: "360", axis: "ax", z: "0", mode: "new" }));
  const P = C.profileFor(ct, ht, S);
  check("profileFor with an axis: the frame's own Y IS the axis (shapeAxes.ax = [0,0] up) and the points on it sit at x = 0 exactly", JSON.stringify(P.sk.shapeAxes) === JSON.stringify({ ax: { o: [0, 0], d: [0, 1] } }) && P.sk.shapeProfiles[0].outer.filter((g) => g.a[0] === 0).length === 2 && near(Math.abs(S.toWorld(P.fr, [0, 1000, 0])[0] - S.toWorld(P.fr, [0, 0, 0])[0]), 0.5, 1e-9), P.sk);
  check("traceKey changes with the threshold or the picture's place, not with the offset or the opacity", C.traceKey(c1) !== C.traceKey(Object.assign({}, c1, { thr: 61 })) && C.traceKey(c1) !== C.traceKey(Object.assign({}, c1, { cx: 1 })) && C.traceKey(c1) === C.traceKey(Object.assign({}, c1, { off: 2, op: 0.3 })));
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const build = (c, h) => {
      const Q = C.profileFor(c, h, S), pl = B3.plan(B3.newBody({ features: [B3.normFeature(Object.assign({ id: "f0", name: "x" }, C.revolveFeat("c0")))] }), () => Q.sk), r = O.buildWith(R, pl.job);
      let lo = null, hi = null;
      if (r.body) { const bb = r.body.boundingBox.bounds, cs = []; for (const x of [bb[0][0], bb[1][0]]) for (const y of [bb[0][1], bb[1][1]]) for (const z of [bb[0][2], bb[1][2]]) cs.push(S.toWorld(Q.fr, [x, y, z])); lo = [0, 1, 2].map((i) => Math.min(...cs.map((q) => q[i]))); hi = [0, 1, 2].map((i) => Math.max(...cs.map((q) => q[i]))); }
      return { vol: r.body ? R.measureVolume(r.body) / 1e9 : null, lo, hi, warn: r.warnings.map((w) => w.msg), err: pl.errors.map((e) => e.msg) };
    };
    const box = (b, lo, hi) => b.lo && lo.every((v, i) => near(b.lo[i], v, 1e-3)) && hi.every((v, i) => near(b.hi[i], v, 1e-3));
    const a = build(c0, h0);
    check("│ the right half (1 m) turned = a cylinder r 1 × 2.96 m: π·2.96 m³, standing round x 0.7 on the Front plane", a.vol != null && near(a.vol, Math.PI * 2.96, 1e-6) && box(a, [-0.3, -1, 0.52], [1.7, 1, 3.48]) && !a.warn.length, a);
    const cr = cv("right", { cx: 0.7 }), b = build(cr, C.halfOf(cr, C.outlineOf(cr, rect, 100, 100, 60, 0.5), "mid"));
    check("… the same picture on the Right plane = the same cylinder round y 0.7", b.vol != null && near(b.vol, Math.PI * 2.96, 1e-6) && box(b, [-1, -0.3, 0.52], [1, 1.7, 3.48]), b);
    const d = build(c0, ha);
    check("─ across: lying down along x, r 1.48 × 2 m: π·1.48²·2 m³", d.vol != null && near(d.vol, Math.PI * 1.48 * 1.48 * 2, 1e-6) && box(d, [-0.3, -1.48, 0.52], [1.7, 1.48, 3.48]), d);
    const half = pic(100, 100, (x, y) => x > 50 && x < 75 && y > 12.5 && y < 87.5);
    const c30 = cv("front", { rot: 30 }), e = build(c30, C.halfOf(c30, C.outlineOf(c30, half, 100, 100, 60, 0.5), "left"));
    check("▏ a half profile on a canvas TURNED 30° (its left edge the axis) = the r 1 m cylinder, π·2.96 m³ (it failed before the axis frame)", e.vol != null && near(e.vol, Math.PI * 2.96, 1e-6) && !e.warn.length, e);
    const f = build(c1, hr);
    check("a hole on the kept side = a ring-shaped hollow: π·2.96 − π(0.8² − 0.4²)·0.4 m³", f.vol != null && near(f.vol, Math.PI * 2.96 - Math.PI * (0.64 - 0.16) * 0.4, 1e-6), f);
    const ball = pic(200, 200, (x, y) => Math.hypot(x - 100, y - 100) < 50), cb = cv("front"), g = build(cb, C.halfOf(cb, C.outlineOf(cb, ball, 200, 200, 60, 0.5), "mid"));
    check("a round silhouette (⌀ 2 m) turned = a ball: 4/3·π within 0.5 % (the traced pixel steps)", g.vol != null && near(g.vol, 4 / 3 * Math.PI, 4 / 3 * Math.PI * 0.005), g);
  }
  const CV = src("ext/pushpulldock/ppcanvas.js");
  check("the box: Way (data-k way: ext / rev), Axis (data-k axis), 👁 Outline (data-act prev) + its words; the build: revolveModel -> S.create with revolveFeat; the outlines shared (traced)",
    /dataset\.k = "way"/.test(CV) && /dataset\.k = "axis"/.test(CV) && /dataset\.act = "prev"/.test(CV) && /dataset\.k = "previnfo"/.test(CV) && /if \(U\.way === "rev"\) return revolveModel\(revCanvas\(st\.M\)\)/.test(CV) && /feat: revolveFeat\("c0"(, deg)?\)/.test(CV) && /L\.map\(\(c\) => traced\(c\)/.test(CV) && /drawPreview\(T, g, st\.M\)/.test(CV));
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
