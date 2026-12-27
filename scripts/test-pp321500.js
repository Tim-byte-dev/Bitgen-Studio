#!/usr/bin/env node
/* bitGen Studio — 3.215.0: ⬍ OFFSET FACE in the 📏 Sketcher (Tim: "can you add a tool to offset the selected face?") - the
 * `faceoffset` feature (static/body3d.js), its OpenCascade build (static/body3docc.js faceOffset) checked against EXACT volumes on
 * the vendored OpenCascade (slanted neighbours extended - not a straight block; a round face's radius; a face with a hole; refusals),
 * and the hooks (the ◇ face row, the right-click on a solid's face, the session panel). The browser run: test-pp321500-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const B3 = require(path.join(ROOT, "static", "body3d.js")), PS = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js"));
let pass = 0, fail = 0;
const show = (g) => JSON.stringify(g, (k, v) => (k === "body" ? undefined : v));
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + show(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-3 : t);

(async () => {
  const f0 = B3.normFeature({ type: "faceoffset", refs: [{ p: [1, "2", 3], n: [0, 0, 1] }, { x: 1 }], dist: 4 });
  check("normFeature faceoffset: good refs only (numbers), dist a string", B3.FEATURES.includes("faceoffset") && f0.refs.length === 1 && f0.refs[0].p[1] === 2 && f0.dist === "4", f0);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const L = (pts) => pts.map((a, i) => ({ k: "L", a, b: pts[(i + 1) % pts.length] }));
  const SK = (outer, holes) => ({ from: "shape", shapeProfiles: [{ outer, holes: holes || [], area: 1 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } });
  const sq = L([[0, 0], [100, 0], [100, 60], [0, 60]]), trap = L([[0, 0], [100, 0], [80, 60], [20, 60]]), circ = [{ k: "C", c: [50, 30], r: 10 }];
  const run = (sk, feats) => { const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }), pl = B3.plan(body, () => sk), r = O.buildWith(R, pl.job); return { vol: r.body ? +R.measureVolume(r.body).toFixed(4) : null, faces: r.body ? r.body.faces.length : 0, warn: r.warnings.map((w) => w.msg), ops: pl.job.ops.map((o) => o.op), err: pl.errors.map((e) => e.msg) }; };
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" }, fo = (refs, dist) => ({ type: "faceoffset", refs, dist: String(dist) });
  const top = { p: [50, 30, 40], n: [0, 0, 1] }, vh = (r) => 240000 - Math.PI * r * r * 40;
  let r = run(SK(sq), [ex, fo([top], 10)]);
  check("a box's top offset +10: 300000, 6 faces", near(r.vol, 300000) && r.faces === 6 && r.ops.join() === "extrude,faceoffset" && !r.warn.length, r);
  r = run(SK(sq), [ex, fo([top], -10)]);
  check("… −10 (in): 180000", near(r.vol, 180000) && !r.warn.length, r);
  r = run(SK(trap), [ex, fo([{ p: [50, 60, 20], n: [0, 1, 0] }], 10)]);
  check("a trapezoid's short back face out 10: its SLANTED neighbours extend along their own slope = (100 + 53⅓) / 2 × 70 × 40 = 214666.667 (⇧ Push/Pull's straight block would be 216000)", near(r.vol, 214666.6667) && r.faces === 6 && !r.warn.length, r);
  r = run(SK(sq), [ex, fo([top, { p: [50, 0, 20], n: [0, -1, 0] }], 10)]);
  check("two faces at once (the top and the front) +10: 100 × 70 × 50 = 350000", near(r.vol, 350000) && r.faces === 6, r);
  r = run(SK(sq, [circ]), [ex, fo([{ p: [60, 30, 20], n: [-1, 0, 0] }], 2)]);
  check("a HOLE's round wall +2 (out of the material = a smaller hole, r 8): 240000 − π·64·40 (its two half faces both)", near(r.vol, vh(8)) && !r.warn.length, r);
  r = run(SK(sq, [circ]), [ex, fo([{ p: [60, 30, 20], n: [-1, 0, 0] }], -3)]);
  check("… −3 = a bigger hole (r 13)", near(r.vol, vh(13)) && !r.warn.length, r);
  r = run(SK(sq, [circ]), [ex, fo([{ p: [5, 5, 40], n: [0, 0, 1] }], 5)]);
  check("a top WITH the hole in it +5 (round edges, square sides): its own shape pushed = 45/40 of the holed box", near(r.vol, vh(10) * 45 / 40) && !r.warn.length, r);
  r = run(SK([{ k: "C", c: [0, 0], r: 20 }]), [ex, fo([{ p: [20, 0, 20], n: [1, 0, 0] }], 5)]);
  check("a round post's side +5: r 25 = π·625·40", near(r.vol, Math.PI * 625 * 40) && !r.warn.length, r);
  r = run(SK([{ k: "C", c: [0, 0], r: 20 }]), [ex, fo([{ p: [20, 0, 20], n: [1, 0, 0] }], -25)]);
  check("… −25 would close it: refused in words", /would close up/.test(r.warn[0] || ""), r);
  r = run(SK(sq), [ex, fo([top], -50)]);
  check("the top pushed in past the bottom: refused in words (less than 40), the box as it was", near(r.vol, 240000) && /past the end of a side edge - offset it less than 40/.test(r.warn[0] || ""), r);
  r = run(SK(sq), [ex, { type: "fillet", radius: "3", edges: "all" }, fo([top], 5)]);
  check("a top with rounded edges round it: refused in words (⇧ Push/Pull instead)", /round - use ⇧ Push\/Pull/.test(r.warn[0] || ""), r);
  r = run(SK(sq), [ex, fo([top], 0)]);
  check("an offset of 0 is said in words (plan)", r.err.length === 1 && /offset is 0/.test(r.err[0]), r);
  r = run(SK(sq, [circ]), [ex, { type: "vmove", moves: [{ p: [0, 0, 40], d: [0, 0, 0] }, { p: [100, 0, 40], d: [0, 0, 0] }, { p: [100, 60, 40], d: [0, 0, 5] }, { p: [0, 60, 40], d: [0, 0, 5] }] }]);
  check("(vmove with a round hole in the moved face still refused, as before)", r.warn.length === 1, r);

  /* the hooks */
  const SOL = src("ext/pushpulldock/ppsolid.js"), BR = src("ext/pushpulldock/ppbrep.js"), FM = src("ext/pushpulldock/ppfacemenu.js"), BD = src("static/body3d.js"), OCC = src("static/body3docc.js");
  check("ppsolid: ⬍ icon, 'Offset face' name, the label (the distance + how many faces), the panel's Offset (a minus allowed) + typed value (MAIN)",
    PS.ICON.faceoffset === "⬍" && PS.labelOf({ type: "faceoffset", name: "Offset face 1", dist: "5", refs: [{}, {}] }) === "⬍ Offset face 1 - 5 mm (2 faces)" && /faceoffset: "Offset face"/.test(SOL) && /T === "faceoffset"\) \{ lenIn\("Offset", "dist"/.test(SOL) && /faceoffset: \["dist", "Offset"\]/.test(SOL), PS.labelOf({ type: "faceoffset", name: "Offset face 1", dist: "5", refs: [{}, {}] }));
  check("ppbrep: the ◇ face row's ⬍ Offset face = a faceoffset session of ALL the picked faces", /go\("⬍ Offset face",[^\n]*startPick\(so\.id, "faceoffset", \{ dist: String\(nice\(span \* 0\.05\)\), refs: p\.map\(\(x\) => x\.ref\) \}\)/.test(BR));
  check("ppfacemenu: right-click a solid's face = ⬍ Offset face(s) (the picked ones when it is one of them) / ⇧ Push/Pull / ⧈ Inset outline",
    /if \(F\.grp\) return F\.grp !== st\.group \? solidFaceMenu\(st, F, at(?:, [^;]*)?\) : null;/.test(FM) && /"⬍ Offset face" \+ \(n > 1/.test(FM) && /\["⇧ Push\/Pull…"/.test(FM) && /\["⧈ Inset outline…"/.test(FM));
  check("body3d / body3docc: to OpenCascade with any engine; the step + its words", /o\.op === "faceoffset"\)\) e = "occ"/.test(BD) && /else if \(op\.op === "faceoffset"\) body = faceOffset\(R, body, op\);/.test(OCC) && /faceoffset: "the face could not be offset that far/.test(OCC));
  check("nothing in misc/server.js", !/faceoffset/.test(src("misc/server.js")));
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
