#!/usr/bin/env node
/* bitGen Studio 3.178.0 - ⬆ BOSS / ⬇ POCKET / ⌧ CUT THROUGH FROM A SURFACE SKETCH (S3): the step's new uses, straight along the sketch
 * plane's normal - a boss's flat top the height above the HIGHEST point under the drawing, a pocket's flat floor the depth below the
 * LOWEST (both found on the coarse mesh, then exactly: a line down that point cut with the solid), a cut right through; Wrap lays
 * them by Project (said in the note). OpenCascade in Node on a REVOLVED ball r 50 against the formulas; a pocket deeper than the ball
 * refused in words; labels; the wiring. (The page: scripts/test-pp317800-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js")), SO = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  const nf = ["boss", "pocket", "cut", "nonsense"].map((u) => B3.normFeature({ type: "surfsketch", sketch: "k", use: u }).use);
  check("normFeature: use boss / pocket / cut kept (anything else = sketch)", nf.join() === "boss,pocket,cut,sketch", nf);
  const at = { o: [0, 0, 10], x: [1, 0, 0], n: [0, 0, 1] }, two = (use, height) => B3.plan({ params: [], features: [{ type: "extrude", id: "e", sketch: "a", dist: "10" }, { type: "surfsketch", id: "s", sketch: "b", at, use, height }] }, () => ({ shapeProfiles: [{ outer: [{ k: "C", c: [0, 0], r: 2 }], holes: [] }] }));
  const pc = two("cut", "0"), pp = two("pocket", "0");
  check("plan: a cut through needs no height (none on its op); a pocket of depth 0 refused ('the depth must be more than 0')", !pc.errors.length && pc.job.ops[1].use === "cut" && pc.job.ops[1].height == null && /depth must be more than 0/.test((pp.errors[0] || {}).msg || ""), { pc: pc.errors, pp: pp.errors });
  check("labelOf: ⬆ … a boss 5 mm / ⬇ … a pocket 3 mm / ⌧ … cut through", SO.labelOf({ type: "surfsketch", name: "S 1", how: "project", use: "boss", height: "5" }) === "⬆ S 1 - projected, a boss 5 mm"
    && /^⬇ .*a pocket 3 mm$/.test(SO.labelOf({ type: "surfsketch", name: "S", use: "pocket", height: "3" })) && /^⌧ .*cut through$/.test(SO.labelOf({ type: "surfsketch", name: "S", use: "cut" })));

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) check("static/vendor/replicad/ is there", false);
  else {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const mv = (b) => B3.meshInfo(b.mesh({ tolerance: 0.005, angularTolerance: 0.03 })).volume;
    const ballJob = (r) => ({ op: "revolve", id: "r", profiles: [{ outer: [{ k: "A", a: [0, -r], m: [r, 0], b: [0, r] }, { k: "L", a: [0, r], b: [0, -r] }], holes: [] }], z: 0, axis: { o: [0, 0], d: [0, 1] }, angle: 360, mode: "new" });
    const circ = [{ outer: [{ k: "C", c: [0, 0], r: 20 }], holes: [] }], bat = { o: [0, 0, 50], x: [1, 0, 0], n: [0, 0, 1] };
    const body = O.buildWith(R, { ops: [ballJob(50)] }).body, v0 = mv(body), dome = (2 * Math.PI / 3) * (50 ** 3 - 2100 ** 1.5), rim = Math.sqrt(2100);
    const sk = O.surfSketch(R, body.clone(), { profiles: circ, at: bat, how: "project", use: "boss", height: 2 });
    check("the highest / lowest point under a circle r 20 on top of a ball r 50 - exact: 0 and −(50 − √2100) (the coarse mesh said −0.09 / −4.30)", Math.abs(sk.maxF) < 1e-6 && Math.abs(sk.minF + (50 - rim)) < 1e-6, { maxF: sk.maxF, minF: sk.minF });
    const want = { boss: Math.PI * 400 * 52 - dome, pocket: -(dome - Math.PI * 400 * (rim - 2)), cut: -(4 * Math.PI / 3) * (50 ** 3 - 2100 ** 1.5) }, got = {};
    for (const use of ["boss", "pocket", "cut"]) for (const how of ["project", "wrap"]) { const r = O.buildWith(R, { ops: [ballJob(50), { op: "surfsketch", id: "s", profiles: circ, at: bat, how, use, height: 2 }] }); got[use + " " + how] = { dv: +(mv(r.body) - v0).toFixed(2), want: +want[use].toFixed(2), warn: r.warnings.map((w) => w.msg) }; }
    const ok = (k, t) => !got[k].warn.length && Math.abs(got[k].dv / got[k].want - 1) < t;
    check("⬆ Boss 2 mm: a flat top 2 above the dome's top, straight sides - π 20² × 52 − the dome under it (within 0.2 %)", ok("boss project", 2e-3), got);
    check("⬇ Pocket 2 mm: a flat floor 2 below the rim (the lowest point) - the dome above z √2100 − 2 (within 0.2 %)", ok("pocket project", 2e-3), got);
    check("⌧ Cut through: the ball inside the cylinder r 20 - (4π/3)(50³ − 2100^1.5) (within 0.05 %)", ok("cut project", 5e-4), got);
    check("◠ Wrap chosen: the same (they go straight - laid by Project)", ["boss", "pocket", "cut"].every((u) => Math.abs(got[u + " wrap"].dv - got[u + " project"].dv) < 1e-6), got);
    const sw = O.surfSketch(R, body.clone(), { profiles: circ, at: bat, how: "wrap", use: "boss", height: 2 });
    check("… and the note says so", /goes straight along the sketch plane's normal, so the drawing is projected/.test(sw.note || "") && sw.kind === "plane", { note: sw.note, kind: sw.kind });
    let why = ""; try { O.surfSketch(R, body.clone(), { profiles: circ, at: bat, how: "project", use: "pocket", height: 120 }); } catch (e) { why = e.message; }
    check("a pocket 120 mm deep in a 100 mm ball: refused in words", /mm thick under the sketch - sink it less than that/.test(why), why);
  }

  const SF = read("ext/pushpulldock/ppsurf.js"), OC = read("static/body3docc.js");
  check("ppsurf: Use offers ⬆ Boss / ⬇ Pocket / ⌧ Cut through; Height / Depth for boss / pocket", /\["boss", "⬆ Boss \(straight out\)"\], \["pocket", "⬇ Pocket \(straight in\)"\], \["cut", "⌧ Cut through"\]/.test(SF) && /if \(d\.use === "boss" \|\| d\.use === "pocket"\) lenIn\(/.test(SF));
  check("the engine: the straight prisms (prismZ) and the exact highest / lowest point (a line cut with the solid)", /T = op\.use === "boss" \? prismZ\(sk\.lo, sk\.maxF \+ h\) : op\.use === "pocket" \? prismZ\(sk\.minF - h, sk\.hi\) : prismZ\(-big, big\)/.test(OC) && /const inside = body\.clone\(\)\.intersect\(R\.makeLine\(a, b\)\)/.test(OC));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
