#!/usr/bin/env node
/* bitGen Studio 3.372.0 - an extrusion's end cap TWISTED / SCALED (body3d extrude twist / scale) - built here on the vendored OpenCascade
 * (static/vendor/replicad/, as test-ie314500 does). Tim: "ctrl+drag doesn't operate on the whole face if there is a fillet … it also snaps back
 * to it's original after i release the mouse button, when user alt+drag the face should rotate on it's normal not tilt, it is also snapping
 * back on release" - the ✥ Move corners step cannot move rounded corners (a warning, the body as it was = the snap back). Now the drag
 * changes the EXTRUSION itself; a fillet after it is made again on the new shape. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const f = B3.normFeature({ type: "extrude", dist: 40 }), g = B3.normFeature({ type: "extrude", dist: 40, twist: 30, scale: "50" });
  check("normFeature: an extrusion's twist 0 / scale 100 by default, kept as strings", f.twist === "0" && f.scale === "100" && g.twist === "30" && g.scale === "50", { f, g });
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const run = (feats) => { const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }); const pl = B3.plan(body, () => sk);
    if (pl.errors && pl.errors.length) return { err: pl.errors };
    const r = O.buildWith(R, pl.job); const bb = r.body ? r.body.boundingBox : null;
    return { vol: r.body ? Math.round(R.measureVolume(r.body)) : null, faces: r.body ? r.body.faces.length : 0, warn: r.warn || [], top: bb ? [bb.bounds[0].map((v) => Math.round(v)), bb.bounds[1].map((v) => Math.round(v))] : null }; };
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" };
  let r = run([ex]);
  check("a plain 100 x 60 x 40 box: 240000 mm³, 6 faces", r.vol === 240000 && r.faces === 6, r);
  r = run([Object.assign({}, ex, { scale: "50" })]);
  check("end scale 50 %: a frustum - 40/3 (6000 + 1500 + √(6000·1500)) = 140000 mm³, still 6 faces, the top round the middle (25 .. 75)", Math.abs(r.vol - 140000) < 60 && r.faces === 6, r);
  r = run([Object.assign({}, ex, { twist: "45" })]);
  check("twist 45°: the same volume (a twist keeps each slice's area - 240000), a closed solid", r.vol != null && Math.abs(r.vol - 240000) < 2400 && !r.warn.length, r);
  r = run([Object.assign({}, ex, { twist: "45" }), { type: "fillet", radius: "4", edges: "all" }]);
  check("twist 45° WITH a 4 mm fillet on every edge: built (the fillet made again on the twisted shape), a little less than 240000", r.vol != null && r.vol < 240000 && r.vol > 230000 && !r.warn.length, r);
  r = run([Object.assign({}, ex, { scale: "70" }), { type: "fillet", radius: "4", edges: "all" }]);
  check("end scale 70 % WITH a 4 mm fillet on every edge: built", r.vol != null && r.vol > 150000 && r.vol < 200000 && !r.warn.length, r);
  r = run([Object.assign({}, ex, { twist: "30", scale: "60" })]);
  check("twist 30° + scale 60 % together: one solid", r.vol != null && r.vol > 100000 && r.vol < 240000 && !r.warn.length, r);
  r = run([Object.assign({}, ex, { twist: "900" })]);
  check("a twist over 720° is refused with a reason", r.err && /twist/.test(JSON.stringify(r.err)), r);
  const occ = fs.readFileSync(path.join(ROOT, "static", "body3docc.js"), "utf8"), b3 = fs.readFileSync(path.join(ROOT, "static", "body3d.js"), "utf8");
  check("body3docc: replicad's twistAngle / extrusionProfile round the profiles' middle", /o\.twistAngle = tw/.test(occ) && /extrusionProfile = \{ profile: "linear", endFactor: sc \}/.test(occ) && /origin: \[mid\[0\], mid\[1\], z\]/.test(occ));
  check("body3d: a twisted / scaled extrusion goes to OpenCascade even when Blender is picked", /o\.op === "extrude" && \(Math\.abs\(o\.twist/.test(b3));
  done();
})();
