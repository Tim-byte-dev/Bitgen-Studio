#!/usr/bin/env node
/* bitGen Studio 3.177.0 - ⧈ EMBOSS / ▣ DEBOSS A SURFACE SKETCH (S2): layInv (layMap turned round), inProfiles, the band reaching an
 * emboss's height / a deboss's depth (refused in words when the solid is thinner / something is nearer above), the step's use /
 * height / flat; OpenCascade in Node (static/body3docc.js surfMaterial) on a REVOLVED ball r 50 (its booleans are the fragile ones)
 * against the formulas - Wrap / Project × Emboss / Deboss, Flat top / floor; a dimpled ball: the emboss's top keeps the dimples, a
 * hollow smaller than the height refused with its radius, a deboss past sharp rims refused in words; the wiring.
 * (The page: scripts/test-pp317700-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js")), SO = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const rect = (w, h) => [{ outer: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map((p, i, A) => ({ k: "L", a: p, b: A[(i + 1) % 4] })), holes: [] }];

(async () => {
  /* ---- the maths */
  const al = Math.atan(0.5), cases = [["sphere", { c: [0, 0, 0], r: 50 }, { o: [0, 0, 50], x: [1, 0, 0], n: [0, 0, 1] }], ["cylinder", { o: [0, 0, 0], a: [0, 0, 1], r: 30 }, { o: [30, 0, 10], x: [0, 1, 0], n: [1, 0, 0] }],
    ["cone", { v: [0, 0, 0], a: [0, 0, 1], al }, { o: [Math.sin(al) * 40, 0, Math.cos(al) * 40], x: [0, 1, 0], n: [Math.cos(al), 0, -Math.sin(al)] }], ["plane", null, { o: [0, 0, 5], x: [1, 0, 0], n: [0, 0, 1] }]];
  let worst = 0;
  for (const [k, prm, at] of cases) { const f = B3.layMap(k, prm, at), g = B3.layInv(k, prm, at); for (const [x, y] of [[3, 4], [-10, 7], [12, -5]]) { const q = f(x, y), r = g(q.p.map((v, i) => v + q.n[i] * 2)); worst = Math.max(worst, Math.abs(r.x - x), Math.abs(r.y - y), Math.abs(r.h - 2)); } }
  check("layInv: layMap turned round on a sphere / cylinder / cone / plane - a point 2 mm out along the normal comes back to its (x, y) and h 2", worst < 1e-9, worst);
  const pr = [{ outer: rect(10, 10)[0].outer, holes: [rect(4, 4)[0].outer] }];
  check("inProfiles: inside the outline, not in its hole", B3.inProfiles(pr, [4, 0]) && !B3.inProfiles(pr, [0, 0]) && !B3.inProfiles(pr, [9, 0]));
  const slab = { vertices: [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0, 0, 0, 3, 10, 0, 3, 10, 10, 3, 0, 10, 3], triangles: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] };
  const pts = [{ p: [3, 3, 3], n: [0, 0, 1] }, { p: [7, 7, 3], n: [0, 0, 1] }], wy = (f) => { try { f(); return ""; } catch (e) { return e.message; } };
  const bU = B3.layBounds(slab, pts, 100, 1, { up: 2 });
  check("layBounds + up 2 (an emboss 2 high): the band reaches past it; a deboss 5 deep in a 3 mm slab refused in words", bU.hi > 2 && /only 3 mm thick under the sketch - sink it less/.test(wy(() => B3.layBounds(slab, pts, 100, 1, { down: 5 }))), { bU, msg: wy(() => B3.layBounds(slab, pts, 100, 1, { down: 5 })) });
  const f0 = B3.normFeature({ type: "surfsketch", sketch: "k" }), f1 = B3.normFeature({ type: "surfsketch", sketch: "k", use: "deboss", height: "3", flat: 1 });
  check("normFeature: use sketch (an older step), height 1, not flat; deboss / 3 / flat kept", f0.use === "sketch" && f0.height === "1" && f0.flat === false && f1.use === "deboss" && f1.height === "3" && f1.flat === true);
  const pl = B3.plan({ params: [], features: [{ type: "extrude", id: "e", sketch: "a", dist: "10" }, { type: "surfsketch", id: "s", sketch: "b", at: { o: [0, 0, 10], x: [1, 0, 0], n: [0, 0, 1] }, use: "emboss", height: "h * 2" }], params: [{ name: "h", expr: "0.75" }] }, (id) => ({ shapeProfiles: rect(id === "a" ? 20 : 4, id === "a" ? 20 : 2) }));
  const pz = B3.plan({ params: [], features: [{ type: "extrude", id: "e", sketch: "a", dist: "10" }, { type: "surfsketch", id: "s", sketch: "b", at: { o: [0, 0, 10], x: [1, 0, 0], n: [0, 0, 1] }, use: "emboss", height: "0" }] }, () => ({ shapeProfiles: rect(4, 2) }));
  check("plan: the op carries use / height (an expression: h × 2 = 1.5) / flat; a height of 0 refused", pl.job.ops[1].use === "emboss" && pl.job.ops[1].height === 1.5 && /height must be more than 0/.test((pz.errors[0] || {}).msg || ""), { op: pl.job.ops[1] && { use: pl.job.ops[1].use, height: pl.job.ops[1].height }, e: pz.errors });
  check("labelOf: ⧈ Surface sketch 1 - wrapped, embossed 1 mm / ▣ … debossed … flat floor", SO.labelOf({ type: "surfsketch", name: "Surface sketch 1", how: "wrap", use: "emboss", height: "1", turn: "0", size: "100" }).startsWith("⧈ Surface sketch 1 - wrapped, embossed ") && /^▣ .*debossed .*flat floor$/.test(SO.labelOf({ type: "surfsketch", name: "S", how: "project", use: "deboss", height: "2", flat: true })));

  /* ---- OpenCascade in Node */
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) check("static/vendor/replicad/ is there", false);
  else {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const mv = (b) => B3.meshInfo(b.mesh({ tolerance: 0.005, angularTolerance: 0.03 })).volume;
    const ballJob = (r) => ({ op: "revolve", id: "r", profiles: [{ outer: [{ k: "A", a: [0, -r], m: [r, 0], b: [0, r] }, { k: "L", a: [0, r], b: [0, -r] }], holes: [] }], z: 0, axis: { o: [0, 0], d: [0, 1] }, angle: 360, mode: "new" });
    const circ = [{ outer: [{ k: "C", c: [0, 0], r: 20 }], holes: [] }], at = { o: [0, 0, 50], x: [1, 0, 0], n: [0, 0, 1] }, R0 = 50, th = 20 / R0, h = 2;
    const v0 = mv(O.buildWith(R, { ops: [ballJob(50)] }).body), sh = (a, b) => (2 * Math.PI / 3) * (b ** 3 - (b * b - 400) ** 1.5 - a ** 3 + (a * a - 400) ** 1.5), sec = (2 * Math.PI / 3) * (1 - Math.cos(th));
    const capBelow = (z) => { const rr = Math.sqrt(2500 - z * z); return (2 * Math.PI / 3) * (2500 ** 1.5 - (2500 - rr * rr) ** 1.5) - Math.PI * rr * rr * z; };   // the ball above the plane z
    const want = { "wrap emboss": sec * ((R0 + h) ** 3 - R0 ** 3), "project emboss": sh(R0, R0 + h), "wrap deboss": -sec * (R0 ** 3 - (R0 - h) ** 3), "project deboss": -sh(R0 - h, R0),
      "project emboss flat": Math.PI * 400 * (R0 + h) - (2 * Math.PI / 3) * (R0 ** 3 - (R0 ** 2 - 400) ** 1.5), "project deboss flat": -capBelow(R0 - h) };
    const got = {};
    for (const key of Object.keys(want)) {
      const [how, use, flat] = key.split(" "), r = O.buildWith(R, { ops: [ballJob(50), { op: "surfsketch", id: "s", profiles: circ, at, how, use, height: h, flat: !!flat }] });
      got[key] = { dv: +(mv(r.body) - v0).toFixed(2), want: +want[key].toFixed(2), warn: r.warnings.map((w) => w.msg) };
    }
    const ok = (k, tol) => !got[k].warn.length && Math.abs(got[k].dv / got[k].want - 1) < tol;
    check("a REVOLVED ball r 50, a circle r 20, 2 mm: ◠ Wrap emboss = (2π/3)(1 − cos 0.4)(52³ − 50³) and deboss (… 50³ − 48³) within 0.05 % - the top / floor follows the ball", ok("wrap emboss", 5e-4) && ok("wrap deboss", 5e-4), got);
    check("… ⤓ Project emboss / deboss = the shell between 50 and 52 (48 and 50) inside the cylinder r 20, within 0.05 %", ok("project emboss", 5e-4) && ok("project deboss", 5e-4), got);
    check("… Flat top (a plane 2 above the touch point) / Flat floor (2 below it) within 0.5 % (the drawing's middle counts: its surface is higher than the rim)", ok("project emboss flat", 5e-3) && ok("project deboss flat", 5e-3), got);
    // a dimpled ball: 25 dimples r 3, 1.5 deep (cut one by one - all in one compound left loose dimple caps)
    const dirs = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const a = i * 0.28, b = j * 0.28; dirs.push([Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]); }
    let golf = O.buildWith(R, { ops: [ballJob(21)] }).body; for (const d of dirs) golf = golf.cut(R.makeSphere(3).translate(d.map((x) => x * 22.5)));
    const gat = { o: [0, 0, 19.5], x: [1, 0, 0], n: [0, 0, 1] }, gop = (use, hh) => ({ profiles: rect(16, 8), at: gat, how: "wrap", use, height: hh });
    const ge = O.surfMaterial(R, golf.clone(), gop("emboss", 1), O.surfSketch(R, golf.clone(), gop("emboss", 1)));
    const M = ge.body.mesh({ tolerance: 0.01, angularTolerance: 0.05 }), V = M.vertices; let top = 0; for (let i = 0; i < V.length; i += 3) if (Math.hypot(V[i], V[i + 1]) < 0.5 && V[i + 2] > 0) top = Math.max(top, Math.hypot(V[i], V[i + 1], V[i + 2]));
    check("the golf-ball case: a 16 × 8 emboss 1 mm over the dimples - its top over the middle dimple sits at its floor + 1 (≈ 20.5), not the ball's 22: it keeps the dimple", top > 20.4 && top < 20.7, top);
    const msg = (use, hh) => { try { O.surfMaterial(R, golf.clone(), gop(use, hh), O.surfSketch(R, golf.clone(), gop(use, hh))); return ""; } catch (e) { return e.message; } };
    const m35 = msg("emboss", 3.5), md = msg("deboss", 1);
    check("refused in words: 3.5 mm over dimples of radius 3 ('a hollow of radius 3 mm … raise it less than 3 mm'); a deboss past the dimples' sharp rims ('… try ✓ Flat floor')", /hollow of radius 3 mm is under the sketch - raise it less than 3 mm/.test(m35) && /cannot be followed inward yet: try ✓ Flat floor/.test(md), { m35, md });
  }

  /* ---- wiring */
  const SS = read("ext/pushpulldock/ppsolid.js"), SF = read("ext/pushpulldock/ppsurf.js"), OC = read("static/body3docc.js");
  check("ppsolid: KEYS + use / height / flat; MAIN surfsketch = Height (typed); an arrow handle on the touch point (Height / Depth)", /"oy", "use", "height", "flat"(?:, "place"(?:, "map", "strength", "mid", "invert", "smooth", "grid", "fade", "spread", "rim", "detail"(?:, "planeId", "ref2", "hinge"(?:, "value", "move", "a", "b")?)?)?)?\]/.test(SS) && /const MAIN = \{ (?:displace: \["strength", "Strength"\], )?surfsketch: \["height", "Height"\]/.test(SS) && /f\.type === "surfsketch" && (?:\(f\.use === "emboss" \|\| f\.use === "deboss"\)|\["emboss", "deboss", "boss", "pocket"\]\.includes\(f\.use\)) && f\.at/.test(SS));
  check("ppsurf: the chooser - ✓ Finish opens the step set to ⧈ Emboss (edit + Height + Use); the fields Use / Height / Flat top; only sketch-only steps draw their curves", /S\(\)\.edit\(x\.id, fid\); S\(\)\.setField\("height", String\(embossHeight\(profiles\)\)\); S\(\)\.setField\("use", "emboss"\)/.test(SF) && /selIn\("Use", "use"/.test(SF) && /"Flat top" : "Flat floor"/.test(SF) && /\(!f\.use \|\| f\.use === "sketch"\)/.test(SF));
  check("the engine: surfMaterial after surfSketch for emboss / deboss (its material kept for ⊞ / ⇋); a lone circle as one edge; the result checked against the piece's volume", /if \((?:op\.use === "emboss" \|\| op\.use === "deboss"|op\.use && op\.use !== "sketch")\) \{ const m = surfMaterial\(R, body, op, sk\); tools\[op\.id\]/.test(OC) && /function planeWire\(R, segs, F, z\)/.test(OC) && /could not " \+ \(emb \? "join" : "cut"\) \+ " it cleanly here/.test(OC));
  check("nothing in server.js", !/surfMaterial|emboss/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
