#!/usr/bin/env node
/* bitGen Studio 3.290.0: 🗺 a depth map on a Sketcher solid's faces - D2, EDGES THAT MOVE (claude/PROPOSAL-DEPTHMAP.md). The
 * OpenCascade engine (body3docc displaceFaces with rim "move" -> rimMoves: the corners and edges follow the map, every face beside
 * it rebuilt) against analytic volumes, + the panel's choice and the timeline's label.
 * Tim: "can we add a depth map to a face in sketcher and mold the face or faces to the depth map like blender does?" - edges "both,
 * context menu to choose". */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const B = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const done = () => { console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
/** a w x h grey map as {w, h, g: base64} from f(s, t) in 0..1 (t = 0 the bottom row) */
function mapOf(w, h, f) { const b = Buffer.alloc(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = Math.round(255 * Math.max(0, Math.min(1, f(x / (w - 1), 1 - y / (h - 1))))); return { w, h, g: b.toString("base64") }; }
const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
const box = { op: "extrude", mode: "new", z: 0, dist: 20, profiles: [{ outer: sq(0, 0, 100, 100), holes: [] }] };
const cyl = { op: "extrude", mode: "new", z: 0, dist: 60, profiles: [{ outer: [{ k: "C", c: [0, 0], r: 25 }], holes: [] }] };
const TOP = { p: [50, 50, 20], n: [0, 0, 1] }, FRONT = { p: [50, 0, 10], n: [0, -1, 0] };
const ONE = mapOf(8, 8, () => 1), RAMP = mapOf(64, 64, (s) => s), WAVE = mapOf(64, 64, (s) => 0.5 + 0.5 * Math.sin(s * Math.PI * 4));
const D = (o) => Object.assign({ op: "displace", refs: [TOP], mid: 0, grid: 16, rim: "move" }, o);
const near = (v, want, k) => Math.abs(v - want) <= Math.abs(want) * k;

(async () => {
  const f0 = B.normFeature({ type: "displace", refs: [TOP], map: ONE, strength: "3", rim: "move" }), f1 = B.normFeature({ type: "displace", refs: [TOP], map: ONE, strength: "3", rim: "huh" });
  check("body3d: rim \"move\" is kept, anything else is \"fixed\"", f0.rim === "move" && f1.rim === "fixed", [f0.rim, f1.rim]);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  try {
    const R = require(path.join(VEND, "replicad.umd.js"));
    const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    const OC = await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") });
    R.setOC(OC); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const run = (ops) => { const { body, warnings } = O.buildWith(R, { ops }); return { v: body ? R.measureVolume(body) : 0, warnings: warnings.map((w) => w.msg || w.message || String(w)), body }; };
    const topZ = (body, x, y) => { const m = body.mesh({ tolerance: 0.05, angularTolerance: 0.1 }); let z = -Infinity; for (let i = 0; i < m.vertices.length; i += 3) if (Math.hypot(m.vertices[i] - x, m.vertices[i + 1] - y) < 0.05) z = Math.max(z, m.vertices[i + 2]); return z; };
    // a ramp (the map's left black, right white): the top tilts - the side walls follow it, so the block + a wedge exactly
    const a = run([box, D({ map: RAMP, strength: 10 })]);
    check("Edges move: a ramp map on a 100 x 100 x 20 block's top (strength 10) = the block + the wedge, exactly (0.01 %) - a valid solid", a.body && !a.warnings.length && near(a.v, 250000, 1e-4), { v: a.v, w: a.warnings });
    const types = a.body ? a.body.faces.map((f) => f.geomType) : [];
    check("… still 6 faces: the side walls stay flat planes (stretched to meet the moved edges), the top a smooth surface", types.length === 6 && types.filter((t) => t === "PLANE").length === 5, types);
    const zs = a.body ? [[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => +topZ(a.body, x, y).toFixed(2)) : [];
    check("… its corners moved with the map: two at 20, two at 30", zs.length === 4 && zs.filter((z) => Math.abs(z - 20) < 0.05).length === 2 && zs.filter((z) => Math.abs(z - 30) < 0.05).length === 2, zs);
    const fx = run([box, D({ map: RAMP, strength: 10, rim: "fixed", fade: 0 })]);
    check("… Edges stay put (D1) with the same map is a different shape - the corners hold at 20", fx.body && Math.abs(fx.v - a.v) > 500 && [[0, 0], [100, 100]].every(([x, y]) => Math.abs(topZ(fx.body, x, y) - 20) < 0.05), fx.v);
    const up = run([box, D({ map: ONE, strength: 3 })]), dn = run([box, D({ map: ONE, strength: -3 })]);
    check("an all-white map lifts the whole top 3 (230 000); a minus strength sinks it (170 000)", near(up.v, 230000, 1e-5) && near(dn.v, 170000, 1e-5), [up.v, dn.v, up.warnings, dn.warnings]);
    const w = run([box, D({ map: WAVE, strength: 6, mid: 0.5, grid: 24 })]);
    check("a wave (two whole periods, midlevel grey): the volume is the block's again, the top 3 higher at its crests", w.body && near(w.v, 200000, 1e-4) && Math.abs(w.body.boundingBox.bounds[1][2] - 23) < 0.2, { v: w.v, bb: w.body && w.body.boundingBox.bounds });
    const hex = []; for (let i = 0; i < 6; i++) { const p = i * Math.PI / 3, q = (i + 1) * Math.PI / 3; hex.push({ k: "L", a: [50 + 40 * Math.cos(p), 50 + 40 * Math.sin(p)], b: [50 + 40 * Math.cos(q), 50 + 40 * Math.sin(q)] }); }
    const hx = run([{ op: "extrude", mode: "new", z: 0, dist: 20, profiles: [{ outer: hex, holes: [] }] }, D({ map: ONE, strength: 3 })]);
    check("a hexagon prism's top (six sides) +3: exact", hx.body && near(hx.v, 3 * Math.sqrt(3) / 2 * 1600 * 23, 1e-5), hx.v);
    const fl = run([box, { op: "fillet", radius: 10, edges: "vertical" }, D({ map: ONE, strength: 3 })]);
    check("rounded corners (the vertical edges filleted): the round faces beside the top follow it - exact", fl.body && near(fl.v, (10000 - (4 - Math.PI) * 100) * 23, 1e-5), [fl.v, fl.warnings]);
    const cy = run([cyl, D({ refs: [{ p: [0, 0, 60], n: [0, 0, 1] }], map: ONE, strength: 2 })]);
    check("a cylinder's flat top +2: its round side re-filled to meet it - exact (π r² 62)", cy.body && near(cy.v, Math.PI * 625 * 62, 1e-4), [cy.v, cy.warnings]);
    const hole = { op: "surfsketch", id: "h", profiles: [{ outer: [{ k: "C", c: [0, 0], r: 5 }], holes: [] }], at: { o: [50, 0, 10], x: [1, 0, 0], n: [0, -1, 0] }, how: "project", use: "cut" };
    const ho = run([box, hole, D({ map: ONE, strength: 3 })]);
    const holes = ho.body ? ho.body.faces.filter((f) => f.geomType === "PLANE").map((f) => f.clone().innerWires().length).reduce((s, x) => s + x, 0) : -1;
    check("side walls with a hole through them: they stay flat with their hole (the hole the right way round) - exact", ho.body && near(ho.v, 200000 - 25 * Math.PI * 100 + 30000, 1e-5) && holes === 2, { v: ho.v, holes, w: ho.warnings });
    const two = run([box, D({ refs: [TOP, FRONT], map: RAMP, strength: 5, spread: "each" })]);
    check("the top + the front, each its own map: their shared edge moves with both - a valid solid, both wedges (0.2 %)", two.body && !two.warnings.length && near(two.v, 200000 + 25000 + 5000, 2e-3), [two.v, two.warnings]);
    const cut = a.body ? a.body.cut(R.makeCylinder(10, 60, [30, 30, -10])) : null;
    check("the molded solid still takes a boolean (a hole cut through it)", cut && R.measureVolume(cut) < a.v - 6000, cut && R.measureVolume(cut));
    const cs = run([cyl, D({ refs: [{ p: [0, 25, 30], n: [0, 1, 0] }], map: ONE, strength: 2 })]);
    check("a curved face with Edges: Move too is refused in words (the solid kept)", cs.warnings.some((t) => /Move too works on flat faces/.test(t)) && near(cs.v, Math.PI * 625 * 60, 1e-6), cs.warnings);
  } catch (e) { check("the engine run finished", false, String(e && e.stack || e).slice(0, 900)); }
  // ---- the wiring
  const BS = read("static/body3docc.js"), DM = read("ext/pushpulldock/ppdepthmap.js"), SO = read("ext/pushpulldock/ppsolid.js");
  check("body3docc: rimMoves (the corners / edges moved, the faces beside rebuilt) used by displaceFaces for rim \"move\"; exported", /function rimMoves\(R, body, faces, heightAt, n, span(, fine)?\)/.test(BS) && /const rimMap = move \? rimMoves\(R, body, faces, (heightAt|hAt), n, span/.test(BS) && /displaceFaces, rimMoves, fixFace[,}]/.test(BS));
  check("the panel: Edges ▸ Stay put / Move too (no more \"next release\" for it), Edge fade greyed while edges move, the choices remembered", /\["move", "Move too"\]/.test(DM) && !/Move too \(next release\)/.test(DM) && /if \(d\.rim === "move" && fadeRow\) fadeRow\.disabled = true;/.test(DM) && /x\.onchange = \(\) => set\(k, x\.value, true\)/.test(DM));
  const PS = (() => { const src = SO; return /f\.rim === "move" \? " ↕ edges move" : ""/.test(src); })();
  check("the timeline's label says ↕ edges move", PS);
  done();
})();
