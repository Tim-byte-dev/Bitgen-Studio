#!/usr/bin/env node
/* bitGen Studio 3.145.0 - MOVE the body's own corners (body3d vmove), OFFSET a face (offsetface) - built here on the vendored
 * OpenCascade (static/vendor/replicad/, as test-body3d does) - + the image editor's picks (many / loop / ring), G / E / I,
 * the AI's clean picture of a 3D layer and its result cut out (pins). The real run: scripts/test-ie314500-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const BS = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcbodyshape.js"), "utf8"), PB = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcbody.js"), "utf8");
const IE = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/imageedit.js"), "utf8"), BD = fs.readFileSync(path.join(ROOT, "static/body3d.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const f = B3.normFeature({ type: "vmove", moves: [{ p: [1, "2", 3], d: [0, 0, "5"] }, { p: "x" }] }), o = B3.normFeature({ type: "offsetface", ref: { p: [1, 2, 3], n: [0, 0, 1] }, inset: 8 });
  check("normFeature: vmove keeps good moves (numbers), offsetface: inset (a string), depth 0", JSON.stringify(f.moves) === '[{"p":[1,2,3],"d":[0,0,5]}]' && o.inset === "8" && o.depth === "0", { f, o });
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const run = (feats) => { const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }); const pl = B3.plan(body, () => sk); const r = O.buildWith(R, pl.job); return { vol: r.body ? Math.round(R.measureVolume(r.body)) : null, faces: r.body ? r.body.faces.length : 0, warn: r.warnings.map((w) => w.msg) }; };
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" }, top = { p: [50, 30, 40], n: [0, 0, 1] };
  const corners = (z) => [[0, 0], [100, 0], [100, 60], [0, 60]].map(([x, y]) => [x, y, z]);
  let r = run([ex, { type: "vmove", moves: [{ p: [0, 60, 40], d: [0, 0, 10] }, { p: [100, 60, 40], d: [0, 0, 10] }] }]);
  check("vmove: the back top EDGE's two corners up 10 = a wedge on top (240000 + ½·10·60·100 = 270000), still 6 faces (each one stays flat)", r.vol === 270000 && r.faces === 6 && !r.warn.length, r);
  r = run([ex, { type: "vmove", moves: corners(40).map((p) => ({ p, d: [0, 0, 10] })) }]);
  check("vmove: the whole top FACE up 10 = 300000", r.vol === 300000 && r.faces === 6, r);
  r = run([ex, { type: "vmove", moves: [{ p: [100, 60, 40], d: [20, 0, 10] }] }]);
  check("vmove: one corner out and up - the two faces it bends stay ONE face each (3.200.0: a ruled quad, as Blender's bent quad - 6 faces), a closed solid: 267000 = the mean of the two triangle splits (276000 / 258000)", r.vol === 267000 && r.faces === 6 && !r.warn.length, r);
  r = run([ex, { type: "offsetface", ref: top, inset: "10", depth: "0" }]);
  check("offsetface: the top's outline offset 10 into it = the face split in two (7 faces), the volume the same", r.vol === 240000 && r.faces === 7, r);
  r = run([ex, { type: "offsetface", ref: top, inset: "10", depth: "-5" }]);
  check("offsetface depth −5 = a pocket of 80 × 40 × 5 (224000); depth 8 = a boss (265600)", r.vol === 224000 && run([ex, { type: "offsetface", ref: top, inset: "10", depth: "8" }]).vol === 265600, r);
  r = run([ex, { type: "offsetface", ref: top, inset: "20", depth: "-10" }, { type: "vmove", moves: [{ p: [100, 60, 40], d: [0, 0, 12] }] }]);
  check("a corner of a face WITH A HOLE moved: the face cut into triangles round the hole (bridged + ear clipping), still a solid", r.vol > 228000 && r.faces > 11 && !r.warn.length, r);
  r = run([ex, { type: "fillet", radius: "4", edges: "all" }, { type: "vmove", moves: [{ p: [100, 60, 40], d: [0, 0, 12] }] }]);
  check("rounded corners cannot move: a warning, the body as it was", r.warn.length === 1 && /not on the body/.test(r.warn[0]), r);
  const tri = O.triangulate([[0, 0], [10, 0], [10, 10], [0, 10]], [[[3, 3], [7, 3], [7, 7], [3, 7]]]);
  const ar = (t, P) => Math.abs((P[t[1]][0] - P[t[0]][0]) * (P[t[2]][1] - P[t[0]][1]) - (P[t[1]][1] - P[t[0]][1]) * (P[t[2]][0] - P[t[0]][0])) / 2, PP = [[0, 0], [10, 0], [10, 10], [0, 10], [3, 3], [7, 3], [7, 7], [3, 7]];
  check("triangulate: a 10 × 10 square with a 4 × 4 hole = triangles covering 84", Math.abs(tri.reduce((s, t) => s + ar(t, PP), 0) - 84) < 1e-9, tri);
  check("a Blender engine hands vmove / offsetface to OpenCascade", /"vertline", "vmove", "offsetface"(, "pattern", "mirror")?(, "wrap")?(, "hole")?(, "dimface")?\]\.includes\(o\.op\)\)\) e = "occ"/.test(BD));

  check("picks: Shift+click adds / takes out, Alt+click an edge = its loop, Ctrl+Alt = its ring (Vertex mode: their corners); modifier presses taken at the document's capture phase (the editor's own Shift / Ctrl clicks are higher up)",
    /const allPicks = \(L\) =>/.test(BS) && /function loopOf\(T, e0, faceZ\)/.test(BS) && /function ringOf\(T, e0\)/.test(BS) && /loopPicks\(L, eh, e\.ctrlKey \|\| e\.metaKey, U3\.mode === "vertex"\)/.test(BS)
    && /doc\.addEventListener\("pointerdown", \(e\) => \{ if \(modsOf\(e\) && \(e\.target === E\.stage \|\| E\.stage\.contains\(e\.target\)\)\) pickPress\(e\); \}, true\);/.test(BS));
  check("the topology from the mesh: an edge's faces = the faces whose outline it lies on; a loop walks across 4-edge corners (else the outline of the face facing you); a ring crosses 4-sided faces",
    /function topoOf\(m\)/.test(BS) && /if \(n === 1\) \{ const \[a, b\] = k\.split/.test(BS) && /c\.length !== 1\) return;/.test(BS) && /poles: the outline of the face facing you/.test(BS) && /if \(F\.edges\.length !== 4\) break;/.test(BS));
  check("G with picks = a Move feature (vmove: every picked corner / edge end / face corner by the same move, live while moving); E on many = all extruded and moved together; I = ⧈ Offset (Inset / Depth in the bar, a Depth arrow)",
    /function moveGq\(L\)/.test(BS) && /type: "vmove", id: G2\.vfid/.test(BS) && /function multiGq\(L, ids\)/.test(BS) && /for \(const fid of G2\.fids \|\| \[G2\.fid\]\)/.test(BS) && /function offsetPick\(L\)/.test(BS)
    && /offsetface: \[\["inset", "Inset", "t"\], \["depth", "Depth", "t"\]\]/.test(BS) && /k: two \? "dist2" : ofs \? "depth" : (dim \? "value" : )?"dist"/.test(BS) && /if \(k === "i"\)/.test(BS));
  check("the AI's picture of a 3D layer: drawn again with no outlines, filmic tone mapping, a softer light (Body3D.render o.real) through the layer's transform - flatten(true) / layerPicture; the bar's Lines toggle",
    /function cleanCanvas\(L\)/.test(PB) && /real: true \}\)/.test(PB) && /E\.aiSrcFor = \(L\) =>/.test(PB) && /if \(it\.edges !== false && !real\)/.test(BD) && /ACESFilmicToneMapping/.test(BD)
    && /srcFor: ai === true \? aiSrc : \(L\) => L\.canvas/.test(IE) && /const src = source \|\| flatten\(true\);/.test(IE) && /docEnv\(\{ srcFor: aiSrc, maskSrc: null/.test(IE) && /c\.id = "pc3dLines"/.test(BS));
  check("an AI edit of the whole picture with a 3D layer picked comes back cut out (the subject found in the result - built in - else the 3D layer's shape grown); a Generate is left alone",
    /function cut3dFor\(whole, mode\)/.test(IE) && /mode === "generate"/.test(IE) && /SJ\.subjectMask\(d\.data, W, H, \{\}\)/.test(IE) && /if \(I\.cut3d\) try \{ cutOut\(c, I\.cut3d\); \}/.test(IE) && /cut3d: cut3dFor\(whole, mode\)/.test(IE));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
