#!/usr/bin/env node
/* bitGen Studio 3.242.0: 🗺 a depth map on a Sketcher solid's faces (Blender's Displace) - the OpenCascade engine (body3docc
 * displaceFaces) against analytic volumes, + body3d's `displace` feature (plan, clean) and the wiring.
 * Tim: "can we add a depth map to a face in sketcher and mold the face or faces to the depth map like blender does?" */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const B = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
/** a w x h grey map as {w, h, g: base64} from f(s, t) in 0..1 (t = 0 the bottom row) */
function mapOf(w, h, f) { const b = Buffer.alloc(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = Math.round(255 * Math.max(0, Math.min(1, f(x / (w - 1), 1 - y / (h - 1))))); return { w, h, g: b.toString("base64") }; }
const bump = (s, t) => { const r = Math.hypot(s - 0.5, t - 0.5); return Math.max(0, Math.cos(Math.min(1, r / 0.35) * Math.PI / 2)) ** 2; };
const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
const box = (holes) => ({ op: "extrude", mode: "new", z: 0, dist: 20, profiles: [{ outer: sq(0, 0, 100, 100), holes: holes || [] }] });
const TOP = { p: [50, 50, 20], n: [0, 0, 1] }, FRONT = { p: [50, 0, 10], n: [0, -1, 0] };

(async () => {
  // ---- body3d: the feature, cleaned and planned
  const f0 = B.normFeature ? B.normFeature({ type: "displace", refs: [TOP], map: mapOf(4, 4, () => 1), strength: "8", mid: "0.5", grid: "99", spread: "nope" }) : null;
  check("body3d: `displace` is a feature; cleaned (grid 4..48, spread one | each, mid 0..1)", B.FEATURES.includes("displace") && (!f0 || (f0.grid === 48 && f0.spread === "one")), f0);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  try {
    const R = require(path.join(VEND, "replicad.umd.js"));
    const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    const OC = await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") });
    R.setOC(OC); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const run = (ops) => { const t = Date.now(), { body, warnings } = O.buildWith(R, { ops }); return { v: body ? R.measureVolume(body) : 0, warnings, body, ms: Date.now() - t }; };
    // the bump's analytic volume (the map's own resolution, mid 0 = black is no change, strength 8)
    const MAP = mapOf(128, 128, bump); let bv = 0; const S = 400; for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) bv += 8 * bump((i + 0.5) / S, (j + 0.5) / S) * (100 / S) ** 2;
    const a = run([box(), { op: "displace", refs: [TOP], map: MAP, strength: 8, mid: 0, grid: 24, fade: 0 }]);
    check("a cos² bump map on the top of a 100 x 100 x 20 block (mid 0, strength 8, 24 points): a valid solid, its volume = the block + the bump (0.3 %)", a.body && !a.warnings.length && Math.abs(a.v - (200000 + bv)) < 0.003 * bv + 30, { v: a.v, want: 200000 + bv, w: a.warnings, ms: a.ms });
    const top = a.body && a.body.boundingBox.bounds[1][2];
    const cut = a.body ? a.body.cut(R.makeCylinder(10, 60, [30, 30, -10])) : null, cutV = cut ? R.measureVolume(cut) : 0;
    check("… its top is 8 higher in the middle (the map's white)", top != null && Math.abs(top - 28) < 0.4, top);
    const inv = run([box(), { op: "displace", refs: [TOP], map: MAP, strength: 8, mid: 0, grid: 24, fade: 0, invert: true }]);
    const ideal = 200000 + 8 * 10000 - bv;   // a plane 8 up less the bump - but the edges stay where they were, so a little less
    check("Invert: white is no change, black (the rim) up - the volume a little under the block + 8 x the area - the bump (the edges hold)", inv.body && inv.v < ideal && inv.v > ideal - 0.05 * (ideal - 200000), { v: inv.v, ideal });
    const neg = run([box(), { op: "displace", refs: [TOP], map: MAP, strength: -8, mid: 0, grid: 24, fade: 0 }]);
    check("a minus strength sinks it: the block - the bump", neg.body && Math.abs(neg.v - (200000 - bv)) < 0.003 * bv + 30, neg.v);
    const half = run([box(), { op: "displace", refs: [TOP], map: mapOf(8, 8, () => 0.5), strength: 10, mid: 128 / 255, grid: 12 }]);   // a byte's grey 128
    check("Midlevel: a grey map at mid 0.5 changes nothing (the block's volume)", half.body && Math.abs(half.v - 200000) < 1, half.v);
    const two = run([box(), { op: "displace", refs: [TOP, FRONT], map: MAP, strength: 5, mid: 0, grid: 16, spread: "each" }]);
    check("two faces (the top + the front), each its own map: a valid solid, both bulge", two.body && !two.warnings.length && two.body.boundingBox.bounds[1][2] > 23 && two.body.boundingBox.bounds[0][1] < -3, two.body && two.body.boundingBox.bounds);
    const one = run([box(), { op: "displace", refs: [TOP, FRONT], map: MAP, strength: 5, mid: 0, grid: 16, spread: "one" }]);
    check("… one map across both (projected along their average normal): valid too, a different shape", one.body && !one.warnings.length && Math.abs(one.v - two.v) > 1, [one.v, two.v, one.warnings]);
    const cyl = run([{ op: "extrude", mode: "new", z: 0, dist: 60, profiles: [{ outer: [{ k: "C", c: [0, 0], r: 25 }], holes: [] }] }, { op: "displace", refs: [{ p: [25, 0, 30], n: [1, 0, 0] }], map: mapOf(32, 32, (s, t) => 0.5 + 0.5 * Math.sin(t * Math.PI * 6)), strength: 3, mid: 0.5, grid: 20 }]);
    check("a curved face (a cylinder's side, ridges round it): a valid closed solid", cyl.body && !cyl.warnings.length && cyl.v > 0, { v: cyl.v, w: cyl.warnings });
    check("the molded solid still takes a boolean (a hole cut through it)", cut && cutV < a.v - 6000 && cutV > a.v - 10000, [cutV, a.v]);
    const holed = run([box([[{ k: "C", c: [50, 50], r: 10 }]]), { op: "displace", refs: [{ p: [20, 20, 20], n: [0, 0, 1] }], map: MAP, strength: 5, grid: 12 }]);
    check("a face with a hole in it: refused in words (as a warning, the solid kept)", holed.warnings.some((w) => /holes/.test(w.msg || w.message || String(w))), holed.warnings);
    const zero = run([box(), { op: "displace", refs: [TOP], map: MAP, strength: 0, grid: 12 }]);
    check("strength 0: refused in words", zero.warnings.some((w) => /strength is 0/.test(w.msg || w.message || String(w))), zero.warnings);
  } catch (e) { check("the engine run finished", false, String(e && e.stack || e).slice(0, 900)); }
  // ---- the wiring
  const BS = read("static/body3docc.js"), BD = read("static/body3d.js");
  check("body3docc: displaceFaces (MakeFilling through the face's edges + the points, sewn back) and the op's step", /function displaceFaces\(R, body, op\)/.test(BS) && /new oc\.BRepOffsetAPI_MakeFilling\(3, 15, 2, false/.test(BS) && /else if \(op\.op === "displace"\) body = displaceFaces\(R, body, op\);/.test(BS));
  check("body3d: a Blender-engine body with a depth map goes to OpenCascade (its own line)", /if \(e === "blender" && \(job\.ops \|\| \[\]\)\.some\(\(o\) => o\.op === "displace"\)\) e = "occ";/.test(BD));
  done();
})();
function done() { console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }
