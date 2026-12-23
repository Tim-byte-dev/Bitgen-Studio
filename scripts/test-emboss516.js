"use strict";
/* bitGen Studio 3.516.0 (real OpenCascade): ⧈ Emboss / ▣ Deboss on a round part works wherever the sketch is - at one place in five round a cylinder it said
 * "nothing was raised - is the sketch on the solid?" (static/body3docc.js surfMaterial: a point on the outline voted in or out by rounding). */
const path = require("path"), ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0; const check = (n, c, g) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n   got " + JSON.stringify(g)); } };
(async () => {
  const V = path.join(ROOT, "static", "vendor", "replicad"), R = require(path.join(V, "replicad.umd.js")), init = (await import("file://" + path.join(V, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(V, "replicad_single.wasm") })); globalThis.replicad = R; const O = require(path.join(ROOT, "static", "body3docc.js"));
  const r = [[-20, -10], [20, -10], [20, 10], [-20, 10]].map((a, i, L) => ({ k: "L", a, b: L[(i + 1) % 4] })), circ = { outer: [{ k: "C", c: [50, 50], r: 50 }], holes: [], area: 7854 };
  for (const [use, how, want] of [["emboss", "wrap", 1632], ["emboss", "project", 1644], ["deboss", "wrap", -1568], ["deboss", "project", -1648]]) {
    const bad = [];
    for (let d = 0; d < 360; d += 15) {
      const a = d * Math.PI / 180, at = { o: [50 + 50 * Math.cos(a), 50 + 50 * Math.sin(a), 50], x: [-Math.sin(a), Math.cos(a), 0], n: [Math.cos(a), Math.sin(a), 0] };
      const body = B3.newBody({ features: [{ type: "extrude", id: "e", sketch: "c", dist: "100", mode: "new" }, { type: "surfsketch", id: "s", sketch: "b", at, how, use, height: "2" }].map((x) => B3.normFeature(x)) });
      const pl = B3.plan(body, (id) => ({ from: "shape", shapeProfiles: id === "c" ? [circ] : [{ outer: r, holes: [], area: 800 }], shapeAxes: {} })); let v = null; try { v = R.measureVolume(O.buildWith(R, pl.job).body) - Math.PI * 250000; } catch (e) { v = e.message; }
      if (!(Math.abs(v - want) < 20)) bad.push([d, v]);
    }
    check(`${use}, ${how}: a 40 × 20 mm rectangle 2 mm on a cylinder r 50, every 15° round it (${want} mm³ each)`, !bad.length, bad);
  }
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + e.stack); process.exit(1); });
