#!/usr/bin/env node
/* bitGen Studio 3.303.0: ƒx THE PARAMETERS TABLE of a 📏 Sketcher model (ext/pushpulldock/ppparams.js) - FUSION-GAP item 10: the table
 * resolved (formulas, units, errors), merged into a solid's body for the engine, which solids use a name, renaming in the steps, a
 * length box's formula, saved with the model (ppgeo + lib/pushPull.js), the wiring. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const PR = require(path.join(ROOT, "ext", "pushpulldock", "ppparams.js"));
const B3 = require(path.join(ROOT, "static", "body3d.js"));
const GEO = require(path.join(ROOT, "ext", "pushpulldock", "ppgeo.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const T = [{ name: "width", expr: "40" }, { name: "height", expr: "width * 2 + 1cm" }, { name: "wall", expr: "0.1in" }];
const r = PR.resolve(T, B3);
check("formulas and units: width 40, height 90 (40·2 + 10), wall 2.54 mm", r.values.width === 40 && r.values.height === 90 && Math.abs(r.values.wall - 2.54) < 1e-9 && !Object.keys(r.errors).length, r);
const bad = PR.resolve([{ name: "a", expr: "b + 1" }, { name: "b", expr: "a" }, { name: "2x", expr: "1" }, { name: "c", expr: "" }, { name: "d", expr: "1" }, { name: "d", expr: "2" }], B3).errors;
check("errors in words: a loop, a bad name, no value, named twice", bad.a && bad.b && /letters/.test(bad["2x"]) && /value/.test(bad.c) && /twice/.test(bad.d), bad);
check("clean: names trimmed, empty rows dropped", JSON.stringify(PR.clean([{ name: " w ", expr: " 4 " }, { name: "", expr: "" }])) === JSON.stringify([{ name: "w", expr: "4", note: "" }]));
const so = { body: { params: [{ name: "wall", expr: "3" }], features: [{ type: "extrude", id: "e1", name: "Extrude 1", dist: "height", dir: "one" }, { type: "fillet", id: "f1", name: "Fillet 1", radius: "wall / 2" }] } };
const b = PR.bodyFor(so, T);
check("bodyFor: the table merged in, the solid's own name wins (wall 3), its steps untouched", b.features === so.body.features && b.params.map((p) => p.name + "=" + p.expr).join() === "width=40,height=width * 2 + 1cm,wall=3" && so.body.params.length === 1, b.params);
check("bodyFor with no table: the body itself", PR.bodyFor(so, []) === so.body);
check("the engine plans with it: Distance = height = 90", (() => { const pl = B3.plan({ params: b.params, features: [B3.normFeature({ type: "extrude", id: "e1", name: "E", sketch: "s", dist: "height" })] }, () => ({ shapeProfiles: [{ outer: [{ k: "L", a: [0, 0], b: [10, 0] }, { k: "L", a: [10, 0], b: [10, 10] }, { k: "L", a: [10, 10], b: [0, 10] }, { k: "L", a: [0, 10], b: [0, 0] }], holes: [] }] })); return pl.job.ops[0] && pl.job.ops[0].dist === 90; })());
check("uses: which names a solid's steps use (whole words only)", JSON.stringify(PR.uses(so.body, ["width", "height", "wall", "wal"])) === JSON.stringify(["height", "wall"]));
const so2 = JSON.parse(JSON.stringify(so)); const n = PR.renameIn(so2.body, "height", "h");
check("renameIn: height -> h in the steps (not in 'heightX', not the names)", n === 1 && so2.body.features[0].dist === "h" && so2.body.features[0].name === "Extrude 1" && PR.renameIn({ features: [{ d: "heightX + height" }] }, "height", "h") === 1);
check("exprOf: a name / sum of the table kept as typed; a plain length or junk is not one", PR.exprOf("width / 2", T, B3) === "width / 2" && PR.exprOf(" height ", T, B3) === "height" && PR.exprOf("250mm", T, B3) === null && PR.exprOf("nope + 1", T, B3) === null && PR.exprOf("", T, B3) === null);
// saved with the model
const M = GEO.newModel(); M.params = [{ name: "width", expr: "40", note: "the box" }];
const back = GEO.fromJson(JSON.parse(JSON.stringify(GEO.toJson(M))));
check("ppgeo: the table goes out and comes back with the model", JSON.stringify(back.params) === JSON.stringify(M.params) && !("params" in GEO.toJson(GEO.newModel())));
check("lib/pushPull.js keeps it on disk", /\.\.\.\(Array\.isArray\(m\.params\) && m\.params\.length \? \{ params: m\.params \} : \{\}\)/.test(read("lib/pushPull.js")));
// wiring
const SO = read("ext/pushpulldock/ppsolid.js"), EX = JSON.parse(read("ext/pushpulldock/ext.json")), PL = read("ext/pushpulldock/ppplanes.js");
check("ppsolid: the engine plans with the table, labels show a formula, length boxes + the Measurements box take one, the ƒx button", /root\.PPParams \? root\.PPParams\.bodyNow\(so\) : so\.body/.test(SO) && /root\.PPParams\.show\(mm\)/.test(SO) && /if \(v == null && root\.PPParams\) v = root\.PPParams\.exprNow\(i\.value\)/.test(SO) && /lenVal\(text\) \|\| \(root\.PPParams \? root\.PPParams\.exprNow\(text\)/.test(SO) && /root\.PPParams\.button\(bb\)/.test(SO));
check("▱ planes read the table too", /\(M && M\.params\) \|\| \[\]/.test(PL));
check("loaded after ppdecimate.js", EX.scripts.indexOf("ppparams.js") === EX.scripts.indexOf("ppdecimate.js") + 1);
check("nothing in server.js", !/PPParams|ppparams/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
