#!/usr/bin/env node
/* bitGen Studio 3.163.0 - THE SKETCHER'S TIMELINE (ext/pushpulldock/pptimeline.js), the pure part + what it stands on:
 * Body3D.rollOf / plan honour body.roll (the rollback marker); a feature dragged to a new place (the first must make the body);
 * the marker after a move / a delete; the gap under the pointer; a new feature inserted AT the marker (ppsolid insertFeat);
 * OpenCascade's "[object WebAssembly.Exception]" said in words (ppsolid errText, body3docc whyNot); the server's save keeps
 * a model's 🧊 solids (lib/pushPull.js - they were dropped and came back as plain faces); the wiring. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const B3 = require("../static/body3d.js");
const TL = require("../ext/pushpulldock/pptimeline.js");
const PS = require("../ext/pushpulldock/ppsolid.js");

/* the marker in the shared core */
const sq = [[0, 0], [10, 0], [10, 10], [0, 10]].map((a, i, A) => ({ k: "L", a, b: A[(i + 1) % 4] }));
const sk = { a: { shapeProfiles: [{ outer: sq, holes: [] }] } };
const body = { features: [{ type: "extrude", sketch: "a", dist: "5" }, { type: "fillet", radius: "1" }, { type: "chamfer", dist: "1" }, { type: "shell", thick: "1" }] };
const ops = (b) => B3.plan(b, (id) => sk[id]).job.ops.map((o) => o.op).join();
check("Body3D.rollOf: no marker = every feature (4); roll 2 = 2; below 1 = 1; past the end = all", B3.rollOf(body) === 4 && B3.rollOf(Object.assign({}, body, { roll: 2 })) === 2 && B3.rollOf(Object.assign({}, body, { roll: 0 })) === 1 && B3.rollOf(Object.assign({}, body, { roll: 9 })) === 4 && B3.rollOf(Object.assign({}, body, { roll: "x" })) === 4);
check("Body3D.plan stops at the marker: all = extrude,fillet,chamfer,shell; roll 2 = extrude,fillet; roll 1 = extrude", ops(body) === "extrude,fillet,chamfer,shell" && ops(Object.assign({}, body, { roll: 2 })) === "extrude,fillet" && ops(Object.assign({}, body, { roll: 1 })) === "extrude");
check("a feature past the marker that cannot be built is not an error while rolled back (it is not planned)", B3.plan({ roll: 1, features: [body.features[0], { type: "fillet", radius: "-1" }] }, (id) => sk[id]).errors.length === 0 && B3.plan({ features: [body.features[0], { type: "fillet", radius: "-1" }] }, (id) => sk[id]).errors.length === 1);

/* reorder */
const F = ["extrude", "fillet", "chamfer", "shell"].map((t, i) => ({ id: "f" + i, type: t }));
const ids = (r) => (r.list ? r.list.map((f) => f.id).join() : r.why);
check("reorder: the shell (3) dropped in gap 1 = f0,f3,f1,f2; the fillet (1) in gap 4 (the end) = f0,f2,f3,f1; dropped where it is = same", ids(TL.reorder(F, 3, 1)) === "f0,f3,f1,f2" && ids(TL.reorder(F, 1, 4)) === "f0,f2,f3,f1" && TL.reorder(F, 2, 2).same && TL.reorder(F, 2, 3).same);
check("reorder: the first must make the body - the extrude moved later or a fillet moved first is refused in words; a revolve may go first",
  /first feature must make the body/.test(TL.reorder(F, 0, 2).why) && /cannot go first/.test(TL.reorder(F, 2, 0).why) && ids(TL.reorder([F[0], { id: "r", type: "revolve" }], 1, 0)) === "r,f0");
check("rollAfterMove: [A B | C D] (roll 2) - D into gap 1 = 3 (A D B built); B to the end = 1; C into gap 0 … C stays after = 2; no marker stays none",
  TL.rollAfterMove(2, 3, 1, 4) === 3 && TL.rollAfterMove(2, 1, 4, 4) === 1 && TL.rollAfterMove(2, 3, 3, 4) === 2 && TL.rollAfterMove(null, 3, 1, 4) === null && TL.rollAfterMove(3, 3, 1, 4) === null);
check("rollAfterDelete: [A B | C D] - delete B = 1; delete D = 2; [A B C | D] delete C = 2, delete D = none (all built)", TL.rollAfterDelete(2, 1, 4) === 1 && TL.rollAfterDelete(2, 3, 4) === 2 && TL.rollAfterDelete(3, 2, 4) === 2 && TL.rollAfterDelete(3, 3, 4) === null && TL.rollAfterDelete(null, 1, 4) === null);
check("gapAt: items centred at 10, 40, 70 - x 5 = gap 0, 30 = 1, 60 = 2, 90 = 3", [5, 30, 60, 90].map((x) => TL.gapAt([10, 40, 70], x)).join() === "0,1,2,3");

/* insert at the marker */
const so1 = { body: { features: ["a", "b", "c"] } }; PS.insertFeat(so1, "x");
const so2 = { body: { features: ["a", "b", "c"], roll: 2 } }; PS.insertFeat(so2, "x");
const so3 = { body: { features: ["a", "b"], roll: 2 } }; PS.insertFeat(so3, "x");
check("insertFeat: no marker = at the end; roll 2 of 3 = in at 2 and the marker moves on (3); a marker at the end = at the end, the marker gone",
  so1.body.features.join() === "a,b,c,x" && so1.body.roll === undefined && so2.body.features.join() === "a,b,x,c" && so2.body.roll === 3 && so3.body.features.join() === "a,b,x" && so3.body.roll === undefined);

/* errors in words */
const wasm = { message: "[object WebAssembly.Exception]" };
check("errText: OpenCascade's '[object WebAssembly.Exception]' in words by the tool (fillet / shell / combine), a real message kept, the rest a plain line",
  /radius is too big/.test(PS.errText(wasm, "fillet")) && /wall is too thick/.test(PS.errText(wasm, "shell")) && /combined/.test(PS.errText(wasm, "combine")) && PS.errText(new Error("its sketch is gone"), "x") === "its sketch is gone" && /OpenCascade could not build it/.test(PS.errText(12345, "solid suppress")));
const OC = read("static/body3docc.js");
check("body3docc: a failed step's warning in words (whyNot), and a shell / fillet / chamfer that changed nothing is reported (OpenCascade can hand the solid back as it was)",
  /warnings\.push\(\{ id: op\.id, op: op\.op, msg: whyNot\(op\.op, e\) \}\)/.test(OC) && /throw new Error\(WHYNOT\.shell\)/.test(OC) && /edges were " \+ \(op\.op === "fillet" \? "rounded" : "bevelled"\)/.test(OC));

/* the server keeps solids */
const pp = require("../lib/pushPull.js");
const d = fs.mkdtempSync(path.join(os.tmpdir(), "pp3163-")); pp.setDir(d);
const so = { id: 2, gid: 3, name: "Solid 1", body: { roll: 1, features: [{ id: "f1", type: "extrude", sketch: "k", dist: "300" }, { id: "f2", type: "fillet", radius: "20" }] }, sk: { k: {} }, fr: { o: [0, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 0.001 } };
pp.write("t", { model: { v: [[0, 0, 0]], f: [], e: [], g: [{ id: 3, solid: 2 }], n: 4, solids: [so] } });
const back = pp.read("t").model;
check("lib/pushPull.js: a saved model keeps its solids (features, the marker, the frame) - before, they were dropped on disk", Array.isArray(back.solids) && back.solids[0].body.features.length === 2 && back.solids[0].body.roll === 1 && back.solids[0].fr.s === 0.001, back.solids);
pp.write("u", { model: { v: [], f: [], e: [], g: [], n: 1 } });
check("… and a model without solids has no solids key", !("solids" in pp.read("u").model));
fs.rmSync(d, { recursive: true, force: true });

/* wiring */
const EJ = JSON.parse(read("ext/pushpulldock/ext.json")), SO = read("ext/pushpulldock/ppsolid.js"), VW = read("ext/pushpulldock/ppview.js");
check("ext.json: pptimeline.js right after ppsolid.js", EJ.scripts.indexOf("pptimeline.js") === EJ.scripts.indexOf("ppsolid.js") + 1);
check("ppsolid: the panel paints the timeline; add / combine features go in through insertFeat; an edit past the marker builds rolled forward (s.rolled) and OK builds again",
  /root\.PPTimeline\.paint\(\)/.test(SO) && (SO.match(/insertFeat\(so, /g) || []).length === 3 + 1 && /if \(so\.body\.roll != null && fi >= so\.body\.roll\) \{ s\.rolled = true; if \(!final\) so\.body\.roll = fi \+ 1; \}/.test(SO) && /s\.key === key && !s\.rolled\) return done\(s\.mesh\)/.test(SO));
check("ppsolid: the tool's own failed step = U.err (✓ OK off); a change that cannot be built is not made (now() resolves false)", /const own = r\.warnings\.find/.test(SO) && /okb\.disabled = U\.busy \|\| !!U\.err/.test(SO) && /say\("🧊 not changed - " \+ U\.err\); return false;/.test(SO));
check("ppview: a picked soft group (a solid) outlines only its drawn edges and is tinted lighter", /3\.163\.0: a picked SOFT group/.test(VW) && /add\(softSel, new T\.Color\(V\.theme\.accent\)\.getHex\(\), 0\.16\)/.test(VW));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
