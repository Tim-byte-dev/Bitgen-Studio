#!/usr/bin/env node
/* 3.567.0: a Sketcher model as a .bgs file (lib/sketchFile.js) - Tim: "when user clicks open in sketcher show an open dialog for .bgs files. add save to
 * file menu, save sketcher work as .bgs". Real files in a throwaway project. The page: test-sketchfile567-ui.js. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const core = require(ROOT + "/lib/core"), pp = require(ROOT + "/lib/pushPull"), SF = require(ROOT + "/lib/sketchFile"), Z = require(ROOT + "/lib/unzip");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "bgs567-")), A = path.join(T, "a"), B = path.join(T, "b"), out = path.join(T, "My house.bgs");
const real = { projDir: core.projDir, pDir: core.pDir, getProject: core.getProject, outputDirs: core.outputDirs, ensure: core.ensureProject }; let cur = A;
Object.assign(core, { projDir: () => cur, pDir: (k) => path.join(cur, k), outputDirs: () => [path.join(cur, "output")], ensureProject: () => {} });
const use = (d) => { cur = d; ["images", "output", "pushpull"].forEach((k) => fs.mkdirSync(path.join(d, k), { recursive: true })); pp.setDir(path.join(d, "pushpull")); };
const why = (fn) => { try { fn(); return ""; } catch (e) { return e.message; } };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"), PNG2 = Buffer.concat([PNG, Buffer.from("other")]);
use(B); use(A);
fs.writeFileSync(path.join(A, "images", "left side.png"), PNG); fs.writeFileSync(path.join(A, "output", "left side.png"), PNG2);
const M = { v: [[0, 0, 0], [1, 0, 0], [1, 1, 0]], f: [{ id: 1, loops: [[0, 1, 2]], grp: null }], e: [], g: [], n: 5, canvases: [{ id: 1, src: "/outputs/left%20side.png" }], arch: { rooms: [{ name: "Küche \"1\"" }], proj: [{ src: "/passets/images/left%20side.png" }, { src: "/passets/images/left%20side.png" }, { src: "/passets/images/gone.png" }] } };
const view = { p: [1, 2, 3], t: [0, 0, 0] };
const s = SF.save(out, { name: "My house", model: M, view }), buf = fs.readFileSync(out), E = Z.entries(buf);
check("saved as a zip: the model + the two pictures it uses, each once; a picture that is gone is said", s.pictures === 2 && s.missing.join() === "gone.png" && E.length === 3 && E.some((e) => e.name === "pictures/left side.png") && E.some((e) => e.name === "pictures/left side_2.png"), [s, E.map((e) => e.name)]);
check("...no path of this computer or project in it", !Z.read(buf, E[0]).toString("utf8").includes("left%20side") && !Z.read(buf, E[0]).toString("utf8").includes(T));
check("kindOf looks inside: a Sketcher model, a workbook, an older .pp3d, something else", SF.kindOf(buf) === "sketch" && SF.kindOf(Buffer.from('{"v":1,"sheets":[{}]}')) === "sheet" && SF.kindOf(Buffer.from(JSON.stringify({ model: M }))) === "pp3d" && SF.kindOf(Buffer.from("hello world")) === "");
use(B); fs.writeFileSync(path.join(B, "images", "left side.png"), Buffer.from("a different picture of that name"));
const o = SF.open(out), m2 = pp.read(o.name), src = [m2.model.canvases[0].src, m2.model.arch.proj[0].src].map((u) => decodeURIComponent(u.split("/").pop()));
check("opened in another project: under its file's name, the whole model and its view", o.name === "My house" && o.path === out && m2.model.v.length === 3 && m2.model.arch.rooms[0].name === "Küche \"1\"" && JSON.stringify(m2.view) === JSON.stringify(view), [o, m2]);
check("...its pictures come along, the project's own picture of that name is not written over", fs.readFileSync(path.join(B, "images", src[1])).equals(PNG) && fs.readFileSync(path.join(B, "images", src[0])).equals(PNG2) && fs.readFileSync(path.join(B, "images", "left side.png")).toString().startsWith("a different"), src);
const n0 = pp.list().length, o2 = SF.open(out); check("opened again: the model that is there, not a second one", o2.again && o2.name === "My house" && pp.list().length === n0, o2);
pp.write("My house", { model: Object.assign({}, m2.model, { v: M.v.concat([[2, 2, 2]]) }), view }); const o3 = SF.open(out);
check("...the project's has changed since: the file opens beside it, nothing is lost", !o3.again && o3.name === "My house 2" && pp.read("My house").model.v.length === 4 && pp.read("My house 2").model.v.length === 3, o3);
const f4 = require("path").join(require("path").dirname(out), "tests.bgs"), m4 = JSON.parse(JSON.stringify(pp.read("My house 2").model)); pp.write("Lab", { model: m4, view: null }); SF.save(f4, { name: "Lab", model: Object.assign({}, m4, { lab: { wind: { speed: 270 } } }), view: null });
const b4 = SF.openBytes(require("fs").readFileSync(f4), "Lab"), b5 = SF.openBytes(require("fs").readFileSync(f4), "Lab"); check("3.583.1: a part only the file has (its 💨 tests) counts as another drawing; opened twice it is the same one", !b4.again && b4.name === "Lab 2" && (pp.read("Lab 2").model.lab || {}).wind.speed === 270 && b5.again && b5.name === "Lab 2", [b4, b5]);
const wb = path.join(T, "Budget.bgs"); fs.writeFileSync(wb, '{"v":1,"sheets":[{"name":"S","cells":{}}]}');
check("a spreadsheet's .bgs is not opened as a model, and not written over", /Spreadsheet/.test(why(() => SF.open(wb))) && /Spreadsheet/.test(why(() => SF.save(wb, { model: M }))) && fs.readFileSync(wb, "utf8").startsWith('{"v":1,"sheets"'), [why(() => SF.open(wb))]);
check("refused: another ending, a folder that is not there, a file cut off, no model", /\.bgs/.test(why(() => SF.save(path.join(T, "x.txt"), { model: M }))) && /no folder/.test(why(() => SF.save(path.join(T, "no", "x.bgs"), { model: M }))) && /damaged|not a Sketcher/.test(why(() => SF.openBytes(buf.subarray(0, buf.length - 40), "x.bgs"))) && /no model/.test(why(() => SF.save(out, {}))));
const evil = require(ROOT + "/lib/zipWrite").zip([{ name: "sketch.json", data: JSON.stringify({ type: "sketch", model: Object.assign({}, M, { canvases: [{ src: "picture:../../evil.png" }] }) }) }, { name: "pictures/../../evil.png", data: PNG }]);
SF.openBytes(evil, "evil.bgs"); check("a file made to write outside of the project's pictures does not", !fs.existsSync(path.join(T, "evil.png")) && !fs.existsSync(path.join(B, "evil.png")) && fs.existsSync(path.join(B, "images", "evil.png")));
fs.writeFileSync(path.join(T, "old one.pp3d"), JSON.stringify({ model: M, view })); const o4 = SF.open(path.join(T, "old one.pp3d")); check("an older .pp3d opens too (its next Save asks for a .bgs)", o4.name === "old one" && o4.path === null, o4);
const sh = require(ROOT + "/lib/sheetFiles"); check("...and the workbooks' own files are as they were", typeof sh.list === "function" && /\.bgs/.test(sh.safeName("Budget")));
Object.assign(core, { projDir: real.projDir, pDir: real.pDir, outputDirs: real.outputDirs, ensureProject: real.ensure }); fs.rmSync(T, { recursive: true, force: true });
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
