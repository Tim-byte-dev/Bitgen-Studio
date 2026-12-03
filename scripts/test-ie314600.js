#!/usr/bin/env node
/* bitGen Studio 3.146.0 - an INTERACTIVE FILLET / CHAMFER of PICKED edges (body3d edges "picked" + refs, body3docc pickedEdges -
 * built here on the vendored OpenCascade) + its handle from the edge's two faces' normals, and T TEXT ON A FACE (pins).
 * The real run: scripts/test-ie314600-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const BS = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcbodyshape.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  const f = B3.normFeature({ type: "fillet", radius: 3, edges: "picked", refs: [{ p: [1, "2", 3], n1: [0, 0, 1], n2: [0, -1, 0] }, { q: 1 }] }), g = B3.normFeature({ type: "chamfer", edges: "picked" }), h = B3.normFeature({ type: "fillet", edges: "top", refs: [{ p: [0, 0, 0] }] });
  check("normFeature: edges 'picked' keeps its refs (numbers; the normals when given); 'picked' with no refs = all; another set drops refs",
    f.edges === "picked" && JSON.stringify(f.refs) === '[{"p":[1,2,3],"n1":[0,0,1],"n2":[0,-1,0]}]' && g.edges === "all" && !("refs" in g) && h.edges === "top" && !("refs" in h), { f, g, h });
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
  const sk = { from: "shape", shapeProfiles: [{ outer: sq(0, 0, 100, 60), holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } };
  const run = (feats) => { const body = B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) }); const pl = B3.plan(body, () => sk); const r = O.buildWith(R, pl.job); return { vol: r.body ? +R.measureVolume(r.body).toFixed(1) : null, warn: r.warnings.map((w) => w.msg) }; };
  const ex = { type: "extrude", sketch: "s", dist: "40", mode: "new" };
  let r = run([ex, { type: "fillet", radius: "10", edges: "picked", refs: [{ p: [50, 0, 40] }] }]), want = 240000 - (1 - Math.PI / 4) * 100 * 100;
  check("a fillet of ONE picked edge (the top front, r 10): only it rounded - 240000 − (1 − π/4)·10²·100 = " + want.toFixed(1), Math.abs(r.vol - want) < 1 && !r.warn.length, r);
  r = run([ex, { type: "chamfer", dist: "10", edges: "picked", refs: [{ p: [50, 0, 40] }, { p: [50, 60, 40] }] }]);
  check("a chamfer of TWO picked edges (front + back top, 10): 240000 − 2 · ½·10²·100 = 230000", r.vol === 230000 && !r.warn.length, r);
  r = run([ex, { type: "fillet", radius: "10", edges: "picked", refs: [{ p: [500, 0, 40] }] }]);
  check("a picked edge that is gone = a warning ('the picked edges are gone'), the body as it was", r.vol === 240000 && /picked edges are gone/.test(r.warn[0] || ""), r);
  check("the handle of a picked fillet / chamfer: from the edge's two faces' normals - fillet p + r (ŝ − s / (1 + n1·n2)), chamfer p + d (t1 + t2) / 2 - any angle; front-most",
    /function pickedSizeRefs\(f\)/.test(BS) && /rr \* \(s\[i\] \/ sl - s\[i\] \/ \(1 \+ c\)\)/.test(BS) && /\(d \* \(t1\[i\] \+ t2\[i\]\)\) \/ 2/.test(BS) && /f\.edges === "picked" \? pickedSizeRefs\(f\) : sizeRefs\(/.test(BS));
  check("◜ Fillet edge(s) / ◺ Chamfer edge(s) with edges picked (one, Shift, loop, ring): a fillet of just those (refs = each edge's middle + its faces' normals from the mesh topology), the handle dragged live",
    /function filletPick\(L, type\)/.test(BS) && /function edgeRefOf\(m, T, pk\)/.test(BS) && /edges: "picked", refs/.test(BS) && /"pc3dFilletPick"/.test(BS) && /"pc3dChamferPick"/.test(BS) && /\["picked", "Picked \(" \+ \(one\.refs \|\| \[\]\)\.length \+ "\)"\]/.test(BS));
  check("T Text on face…: the face becomes the drawing plane (✎ Sketch on face), the text's outlines (E.type.outlinesOf - the font's file) a shape centred on the face, picked; Extrude / Fillet / Chamfer put it on the face with sizes for text (depth 0.3 × its height, edges a 4 %, the letters' top - an engraving's floor)",
    /function textOnFace\(L, pk, o\)/.test(BS) && /await sketchOnFace\(L, pk\);/.test(BS) && /await E\.type\.outlinesOf\(t\)/.test(BS) && /(fromText: o\.str|N\.text = t;)/.test(BS) && /dist: tx \? String\(niceOf\(th \* 0\.3\)\) : "40"/.test(BS) && /ew = tx \? \(U3\.plane && U3\.plane\.mode === "cut" \? "bottom" : "top"\) : "all"/.test(BS) && /"pc3dTextFace"/.test(BS));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
