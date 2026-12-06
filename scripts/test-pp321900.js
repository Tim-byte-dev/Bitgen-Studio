#!/usr/bin/env node
/* bitGen Studio — 3.219.0: 🧊 A MODEL FROM CANVASES (C2 of claude/PROPOSAL-CANVASES.md) - ppcanvas.js's tracing (mask, the biggest
 * shape, the outline along the pixel edges + holes, RDP), the profile on the canvas's plane, and the three-view solid built on the
 * vendored OpenCascade with the SAME features the box makes (extrude through + combine intersect): two square silhouettes = a cube,
 * + a round one from the top = a cylinder. The browser run: scripts/test-pp321900-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "ext/pushpulldock/ppcanvas.js")), S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-9 : t);
/** a picture W × H: inside(x, y) = the shape's colour (black on white), or see-through when clear */
function pic(W, H, inside, clear) { const p = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x), on = inside(x + 0.5, y + 0.5); p[i] = p[i + 1] = p[i + 2] = on ? 20 : 250; p[i + 3] = clear ? (on ? 255 : 0) : 255; } return p; }

(async () => {
  const W = 100, H = 80, sq = pic(W, H, (x, y) => x > 20 && x < 80 && y > 10 && y < 70 && !(x > 40 && x < 60 && y > 30 && y < 50));
  const m = C.maskOf(sq, W, H, 60), L = C.traceLoops(m, W, H);
  check("traceLoops: a square with a square hole = 2 loops along the pixel edges (4 corners each), the outer positive (3600 px), the hole negative (400)", L.length === 2 && L.some((l) => l.pts.length === 4 && near(l.area, 3600)) && L.some((l) => l.pts.length === 4 && near(l.area, -400)), L.map((l) => [l.pts.length, l.area]));
  const spots = pic(40, 40, (x, y) => (x > 5 && x < 15 && y > 5 && y < 15) || (x > 20 && x < 35 && y > 20 && y < 35));
  check("largest: of two shapes the bigger one only (15 × 15 = 225 px)", C.largest(C.maskOf(spots, 40, 40, 60), 40, 40).n === 225);
  const clr = pic(40, 40, (x, y) => Math.hypot(x - 20, y - 20) < 12, true);
  check("a see-through picture: its opaque pixels are the shape (whatever their colour)", C.maskOf(clr, 40, 40, 60).reduce((a, v) => a + v, 0) > 400);
  const circ = C.traceLoops(C.largest(C.maskOf(pic(200, 200, (x, y) => Math.hypot(x - 100, y - 100) < 80), 200, 200, 60), 200, 200).mask, 200, 200)[0];
  const sim = C.rdp(circ.pts, 1);
  check("rdp: a traced circle's stair steps (" + circ.pts.length + " corners) cut to a few dozen, still within 1 px", sim.length < circ.pts.length / 3 && sim.length > 12, sim.length);
  const front = C.clean({ id: 1, src: "x", plane: C.planeOf("front"), w: 10, h: 8, cx: 0, cy: 4 });
  const o = C.outlineOf(front, sq, W, H, 60, 1);
  check("outlineOf: on the canvas's plane (m) - a 6 × 6 m square from 1 to 7 m up, its 2 × 2 m hole", o && JSON.stringify(o.outer) === "[[-3,7],[3,7],[3,1],[-3,1]]" && o.holes.length === 1 && JSON.stringify(o.holes[0]) === "[[-1,5],[-1,3],[1,3],[1,5]]", o);
  const fl = C.outlineOf(Object.assign({}, front, { flipH: true, rot: 90 }), sq, W, H, 60, 1);
  const key = (L) => L.map((q) => q.map((x) => Math.round(x * 1e6) / 1e6).join()).sort().join("|");
  const want = o.outer.map((q) => [front.cx - (q[1] - front.cy), front.cy - (q[0] - front.cx)]);
  check("… flipped H and turned 90° the outline follows the picture as shown (about the canvas's middle)", fl && key(fl.outer) === key(want), { fl: fl && fl.outer, want });
  const P = C.profileFor(front, o, S);
  check("profileFor: the outline as a solid's profile in its plane's frame (mm), holes kept, area 36 m² (in mm²)", P.sk.shapeProfiles[0].outer.length === 4 && P.sk.shapeProfiles[0].holes.length === 1 && near(P.sk.shapeProfiles[0].area, 36e6, 1e-3) && near(Math.abs(P.fr.R[2][1]), 1), P.sk.shapeProfiles[0]);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    // silhouettes 2 × 2 m on 100 × 100 px pictures (the shape fills the middle 50 px = 2 m of a 4 m canvas)
    const box = pic(100, 100, (x, y) => x > 25 && x < 75 && y > 25 && y < 75), disc = pic(100, 100, (x, y) => Math.hypot(x - 50, y - 50) < 25);
    const cv = (kind, px, cy) => { const c = C.clean({ id: 1, src: "x", plane: C.planeOf(kind), w: 4, h: 4, cx: 0, cy }); return { c, o: C.outlineOf(c, px, 100, 100, 60, 0.5) }; };
    const solidOf = (list) => {
      const D = 8000, one = list.length === 1, P0 = C.profileFor(list[0].c, list[0].o, S), sks = { c0: P0.sk };
      const feats = [B3.normFeature(Object.assign({ id: "f0", name: "x" }, C.extrudeFeat("c0", D, one)))];
      list.slice(1).forEach((r, i) => { const p = C.profileFor(r.c, r.o, S), k = "c" + (i + 1); feats.push(B3.normFeature({ id: "x" + i, type: "combine", name: "y", mode: "intersect", tool: { params: [], features: [B3.normFeature(Object.assign({ id: "t" + i, name: "z" }, C.extrudeFeat(k, D, one)))], snap: { [k]: p.sk } }, steps: S.stepsOf(p.fr, P0.fr) })); });
      const pl = B3.plan(B3.newBody({ features: feats }), (id) => sks[id] || null), r = O.buildWith(R, pl.job);
      return { vol: r.body ? R.measureVolume(r.body) / 1e9 : null, warn: r.warnings.map((w) => w.msg), err: pl.errors.map((e) => e.msg) };
    };
    const two = solidOf([cv("front", box, 2), cv("right", box, 2)]);
    check("two square silhouettes (front + right, each 2 × 2 m standing on the ground) = a 2 m cube: 8 m³", two.vol != null && near(two.vol, 8, 1e-6) && !two.warn.length, two);
    const three = solidOf([cv("front", box, 2), cv("right", box, 2), cv("top", disc, 0)]);
    check("+ a round one from the top (⌀ 2 m) = a cylinder ⌀ 2 × 2 m: 2π m³ within 1.5 % (a circle traced on 50 pixels is a stepped polygon)", three.vol != null && near(three.vol, 2 * Math.PI, 2 * Math.PI * 0.015) && !three.warn.length, three);
    const one = (() => { const r = cv("front", box, 2), P0 = C.profileFor(r.c, r.o, S), pl = B3.plan(B3.newBody({ features: [B3.normFeature(Object.assign({ id: "f0", name: "x" }, C.extrudeFeat("c0", 500, true)))] }), () => P0.sk), b = O.buildWith(R, pl.job); return b.body ? R.measureVolume(b.body) / 1e9 : null; })();
    check("one canvas = extruded to the Depth (0.5 m): 2 m²·0.5 = 2 m³", one != null && near(one, 2, 1e-6), one);
  }
  const CV = src("ext/pushpulldock/ppcanvas.js");
  check("the box: Threshold (per canvas), Depth, 🧊 Model from canvases = create (the first) + addFeat combine intersect (the others) with stepsOf",
    /data-k = "thr"|dataset\.k = "thr"/.test(CV) && /dataset\.act = "model"/.test(CV) && /S\.create\(\{ name: "From canvases"/.test(CV) && /S\.addFeat\(sid, \{ type: "combine", mode: "intersect"/.test(CV) && /steps: S\.stepsOf\(p\.fr, so\.fr\)/.test(CV));
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
