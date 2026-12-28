#!/usr/bin/env node
/* bitGen Studio 3.307.0: ⤒ STEP IMPORT AS SOLIDS in the 📏 Sketcher - FUSION-GAP item 6 ("a base feature with no history, faces
 * still pushed / filleted after it"): body3d "stepbase" {file, part, span} -> body3docc reads the file (STEPControl_Reader, mm),
 * its solids = parts, all moved so the file's foot sits on (0, 0, 0); surfaces only = sewn when they close, else refused in words;
 * lib/stepFiles.js + routes/stepFiles.js keep the file in the project's models3d/ (the same bytes twice = one copy);
 * ext/pushpulldock/ppstep.js (☰ File ▸ 🧊 A STEP solid…; several parts = a solid each or one; ONE undo step - PPSolid.createMany).
 * Built here on the vendored OpenCascade with STEP files it writes itself. The real run: scripts/test-pp330700-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
(async () => {
  /* ---- the planner */
  const n0 = B3.normFeature({ type: "stepbase", file: "../parts/bracket.step" });
  check("normFeature stepbase: the file's name only (no folders), part -1 (all), span 100, mode join", B3.FEATURES.includes("stepbase") && n0.file === "..partsbracket.step" && n0.part === -1 && n0.span === 100 && n0.mode === "join", n0);
  const n1 = B3.normFeature({ type: "stepbase", file: "a.step", part: "2", span: "250" });
  check("…part 2 / span 250 read as numbers", n1.part === 2 && n1.span === 250, n1);
  const body = (feats) => B3.newBody({ features: feats.map((x, i) => B3.normFeature(Object.assign({ id: "f" + i }, x))) });
  const p1 = B3.plan(body([{ type: "stepbase", file: "box.step" }, { type: "fillet", radius: "3", edges: "vertical" }]), () => null);
  check("plan: ⤒ STEP starts the body (op new) - a fillet after it is fine (no 'make a body first')", p1.errors.length === 0 && p1.job.ops[0].op === "stepbase" && p1.job.ops[0].mode === "new" && p1.job.ops[0].file === "box.step" && p1.job.ops[1].op === "fillet", p1);
  const p2 = B3.plan(body([{ type: "stepbase", file: "" }]), () => null);
  check("plan: no file = an error in words", p2.errors.length === 1 && /no STEP file/.test(p2.errors[0].msg), p2.errors);
  const BD = read("static/body3d.js");
  check("a Blender engine hands a STEP job to OpenCascade (also inside a ⊕ combine's job)", /if \(e === "blender" && JSON\.stringify\(job\.ops \|\| \[\]\)\.includes\('"op":"stepbase"'\)\) e = "occ";/.test(BD));

  /* ---- the engine */
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const quiet = async (fn) => { const w = process.stdout.write; process.stdout.write = () => true; try { return await fn(); } finally { process.stdout.write = w; } };   // OpenCascade's own STEP statistics
  const stepText = (shape) => quiet(() => shape.blobSTEP().text());
  // a 100 × 60 × 40 plate with a ⌀ 20 hole, off at (200, 100, 30) in its file
  const plate = R.makeBaseBox(100, 60, 40).cut(R.makeCylinder(10, 100, [0, 0, -50])).translate([200, 100, 30]);
  const V0 = 100 * 60 * 40 - Math.PI * 100 * 40;
  O.putStep("plate.step", await stepText(plate));
  O.putStep("two.step", await stepText(R.makeCompound([R.makeBaseBox(10, 10, 10), R.makeBaseBox(20, 10, 10).translate([40, 0, 0])])));
  O.putStep("open.step", await stepText(R.makeCompound(R.makeBaseBox(10, 10, 10).faces.slice(0, 5).map((f) => R.cast(f.wrapped)))));
  O.putStep("shut.step", await stepText(R.makeCompound(R.makeBaseBox(10, 10, 10).faces.map((f) => R.cast(f.wrapped)))));
  O.putStep("junk.step", "ISO-10303-21;\nthis is not a model\n");
  const run = (feats) => quiet(() => {
    const p = B3.plan(body(feats), () => null), r = O.buildWith(R, p.job), bb = r.body ? r.body.boundingBox.bounds : null;
    const f3 = (a) => a.map((x) => +x.toFixed(3));
    return { vol: r.body ? R.measureVolume(r.body) : null, lo: bb ? f3(bb[0]) : null, hi: bb ? f3(bb[1]) : null, n: r.body ? (r.body.solids ? r.body.solids.length : 1) : 0, warn: r.warnings.map((w) => w.msg), err: p.errors.map((e) => e.msg) };
  });
  const near = (a, b, tol) => Math.abs(a - b) <= (tol || 1e-6 * Math.max(1, Math.abs(b)));
  let r = await run([{ type: "stepbase", file: "plate.step" }]);
  check("⤒ the plate: its exact volume (100 × 60 × 40 - the ⌀ 20 hole), its foot's middle at (0, 0, 0) - x −50 … 50, y −30 … 30, z 0 … 40", near(r.vol, V0, 1e-3) && JSON.stringify(r.lo) === "[-50,-30,0]" && JSON.stringify(r.hi) === "[50,30,40]" && !r.warn.length, r);
  r = await run([{ type: "stepbase", file: "plate.step" }, { type: "fillet", radius: "5", edges: "vertical" }]);
  check("◜ a fillet after it (the four upright corners, r 5): the volume less by 4 × (25 - π·25/4) × 40", near(r.vol, V0 - 4 * (25 - Math.PI * 25 / 4) * 40, 1e-2) && !r.warn.length, r);
  r = await run([{ type: "stepbase", file: "plate.step" }, { type: "pushface", ref: { p: [30, 20, 40], n: [0, 0, 1] }, dist: "10" }]);
  check("⇧ its top face pushed up 10 (picked by a point on it, as on any solid): + (6000 - 100π) × 10, z to 50", near(r.vol, V0 + (6000 - Math.PI * 100) * 10, 1e-2) && r.hi[2] === 50 && !r.warn.length, r);
  r = await run([{ type: "stepbase", file: "two.step", part: 0 }, { type: "faceoffset", refs: [{ p: [-17.5, 0, 5], n: [1, 0, 0] }], dist: "15" }]);
  check("⬍ a part's right side offset 15 (the 10 mm cube): 1000 + 10 × 10 × 15, x to −2.5", near(r.vol, 2500, 1e-2) && r.hi[0] === -2.5 && !r.warn.length, r);
  r = await run([{ type: "stepbase", file: "two.step" }]);
  check("two parts, all (part −1): both solids, 1000 + 2000, the whole file's foot centred (x −27.5 … 27.5)", near(r.vol, 3000, 1e-3) && r.n === 2 && JSON.stringify([r.lo[0], r.hi[0]]) === "[-27.5,27.5]", r);
  r = await run([{ type: "stepbase", file: "two.step", part: 1 }]);
  check("part 2 alone: 2000, KEEPS its place beside part 1 (x 7.5 … 27.5)", near(r.vol, 2000, 1e-3) && JSON.stringify([r.lo[0], r.hi[0]]) === "[7.5,27.5]", r);
  r = await run([{ type: "stepbase", file: "two.step", part: 5 }]);
  check("a part the file does not have = a warning in words", r.vol === null && /has no part 6 \(it has 2\)/.test(r.warn[0] || ""), r);
  r = await run([{ type: "stepbase", file: "shut.step" }]);
  check("a file of six FACES that close = sewn into a solid (1000)", near(r.vol, 1000, 1e-3) && !r.warn.length, r);
  r = await run([{ type: "stepbase", file: "open.step" }]);
  check("five faces (open) = refused: open surfaces, not a closed solid", r.vol === null && /open surfaces \(5 faces, \d+ edges not joined\), not a closed solid/.test(r.warn[0] || ""), r);
  r = await run([{ type: "stepbase", file: "junk.step" }]);
  check("not a STEP file it can read = said so", r.vol === null && /not a STEP file OpenCascade can read/.test(r.warn[0] || ""), r);
  r = await run([{ type: "stepbase", file: "gone.step" }]);
  check("a file not loaded = 'not loaded - still in the project's 3D models?'", r.vol === null && /gone\.step is not loaded/.test(r.warn[0] || ""), r);
  const tool = B3.newBody({ features: [B3.normFeature({ id: "t0", type: "stepbase", file: "two.step", part: 0 })] });
  r = await run([{ type: "stepbase", file: "plate.step" }, { type: "combine", mode: "cut", tool, steps: [["t", [50, 0, 35]]] }]);
  check("⊕ Combine: a STEP part as the TOOL (a 10 mm cube cut into the plate's top, 5 deep)", near(r.vol, V0 - 10 * 10 * 5, 1e-2) && !r.warn.length, r);
  const r2 = await run([{ type: "stepbase", file: "plate.step" }]);
  check("read once, built again from a copy (the same solid each time - the cache does not change)", near(r2.vol, V0, 1e-3));
  const OC = read("static/body3docc.js");
  check("body3docc: need(job) fetches the STEP files a job reads (a combine's job too) from /api/step/file/<name> before build / step",
    /function need\(job\)/.test(OC) && /"\/api\/step\/file\/" \+ encodeURIComponent\(n\)/.test(OC) && /return load\(\)\.then\(\(R\) => need\(job\)\.then\(\(\) => R\)\)\.then\(\(R\) => \{   \/\/ 3\.307\.0/.test(OC) && /function step\(job\) \{ return load\(\)\.then\(\(R\) => need\(job\)/.test(OC) && /if \(o\.op === "combine" && o\.job\) stepNames\(o\.job, out\)/.test(OC));
  check("…the 8 last files kept read (the oldest dropped)", /STEPKEEP = 8/.test(OC) && /while \(STEPS\.size > STEPKEEP\)/.test(OC));

  /* ---- lib/stepFiles.js */
  const SF = require(path.join(ROOT, "lib", "stepFiles.js")), dir = fs.mkdtempSync(path.join(os.tmpdir(), "pp3307_")); SF.setDir(dir);
  const A = Buffer.from("ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n"), Bf = Buffer.from("﻿ISO-10303-21;\nDATA;\n#1=X();\nENDSEC;\n");
  let s1 = SF.save("bracket.step", A), s2 = SF.save("bracket.step", A), s3 = SF.save("bracket.step", Bf);
  check("save: kept under its name; the SAME bytes again = that file (same); other bytes = 'bracket (2).step'", s1.name === "bracket.step" && !s1.same && s2.name === "bracket.step" && s2.same && s3.name === "bracket (2).step" && !s3.same, [s1, s2, s3]);
  check("…a byte-order mark before ISO-10303-21 is fine", SF.looksStep(Bf));
  const bad = (fn) => { try { fn(); return ""; } catch (e) { return e.message; } };
  check("refused: not .step / .stp, empty, not ISO-10303-21", /\.step or \.stp/.test(bad(() => SF.save("x.obj", A))) && /empty/.test(bad(() => SF.save("x.stp", Buffer.alloc(0)))) && /not a STEP file/.test(bad(() => SF.save("x.stp", Buffer.from("solid cube")))));
  check("list / pathOf: the two files; a path out of the folder = null", JSON.stringify(SF.list().map((x) => x.name)) === '["bracket (2).step","bracket.step"]' && SF.pathOf("bracket.step") === path.join(dir, "bracket.step") && SF.pathOf("../bracket.step") === path.join(dir, "bracket.step") && SF.pathOf("nope.step") === null && SF.pathOf("a.obj") === null);
  fs.rmSync(dir, { recursive: true, force: true });
  const RT = read("routes/stepFiles.js"), IX = read("routes/index.js");
  check("routes/stepFiles.js: POST /api/step/file (raw, 200 MB), GET /api/step/files, GET /api/step/file/:name - mounted in routes/index.js; nothing in server.js",
    /app\.post\("\/api\/step\/file", require\("express"\)\.raw\(\{ type: \(\) => true, limit: 200 \* 1024 \* 1024 \}\)/.test(RT) && /app\.get\("\/api\/step\/files"/.test(RT) && /app\.get\("\/api\/step\/file\/:name"/.test(RT)
    && /require\("\.\/stepFiles"\)\.mount\(app\);/.test(IX) && !/stepFiles|\/api\/step/.test(read("misc/server.js")));

  /* ---- the Sketcher */
  const PS = require(path.join(ROOT, "ext", "pushpulldock", "ppstep.js"));
  check("stemOf: 'bracket (2).step' = bracket", PS.stemOf("bracket (2).step") === "bracket" && PS.stemOf("Gear.STP") === "Gear");
  const ea = PS.specsFor({ parts: 3, size: [120, 40, 10] }, "gear (2).step", [1, 2, 0], "each"), on = PS.specsFor({ parts: 3, size: [120, 40, 10] }, "gear.step", [1, 2, 0], "one");
  check("specsFor 'each': a solid per part (0, 1, 2), the same place (they keep their places), span = the biggest size",
    ea.length === 3 && ea.map((x) => x.feat.part).join() === "0,1,2" && ea.every((x) => x.feat.type === "stepbase" && x.feat.file === "gear (2).step" && x.feat.span === 120 && JSON.stringify(x.fr.o) === "[1,2,0]" && x.fr.s === 0.001) && ea[1].name === "gear", ea);
  check("specsFor 'one': ONE solid of all the parts (part −1)", on.length === 1 && on[0].feat.part === -1 && on[0].name === "gear");
  const SO = require(path.join(ROOT, "ext", "pushpulldock", "ppsolid.js")), SS = read("ext/pushpulldock/ppsolid.js");
  check("ppsolid labelOf: '⤒ STEP 1 - gear.step · part 2'", SO.labelOf({ type: "stepbase", name: "STEP 1", file: "gear.step", part: 1 }) === "⤒ STEP 1 - gear.step · part 2" && SO.ICON.stepbase === "⤒", SO.labelOf({ type: "stepbase", name: "STEP 1", file: "gear.step", part: 1 }));
  check("ppsolid: spanOf reads a STEP solid's size (its drawing tolerance)", SO.spanOf({ sk: {}, body: { features: [{ type: "stepbase", span: 2500 }] } }) === 2500);
  check("ppsolid: createMany - several solids in ONE undo step (exported); ✎ on a ⤒ STEP step = PPStep.edit (nothing to change)",
    /function createMany\(specs, label\)/.test(SS) && /faceLabel, stepOf, createMany \}\);/.test(SS) && /if \(f\.type === "stepbase"\) \{ if \(root\.PPStep\) root\.PPStep\.edit\(sid, fid\); return; \}/.test(SS));
  const SPN = require(path.join(ROOT, "ext", "pushpulldock", "ppspine.js")).spineOf({ features: [{ id: "a", type: "stepbase", file: "x.step" }] }, {});
  check("🧵 a STEP solid's spine: none - said in words (no history to follow)", !SPN.ok && /⤒ STEP solid has no spine \(no history to follow\)/.test(SPN.why), SPN);
  const EX = JSON.parse(read("ext/pushpulldock/ext.json")), FR = read("ext/pushpulldock/ppframe.js");
  check("ppstep.js loaded right after ppparams.js", EX.scripts.indexOf("ppstep.js") === EX.scripts.indexOf("ppparams.js") + 1);
  check("☰ File ▸ 🧊 A STEP solid… and ⤒ From this computer takes .step / .stp", /label: "🧊 A STEP solid… \(\.step · \.stp - faces to push \/ fillet\)", run: \(\) => root\.PPStep && root\.PPStep\.menu\(at\)/.test(FR) && /i\.accept = "(\.bgs,)?\.pp3d,\.json,\.glb,\.gltf,\.obj,\.step,\.stp"/.test(FR) && /root\.PPStep\.bringFile\(f\)/.test(FR));
  done();
})().catch((e) => { fail++; console.log("FAIL: threw " + (e.stack || e.message)); done(); });
