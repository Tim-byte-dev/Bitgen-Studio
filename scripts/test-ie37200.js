#!/usr/bin/env node
/* bitGen Studio — 3.72.0: SCRIPTS (IMAGE-EDITOR-GAP Round 4 item 14). The pure parts of pcscripts.js (the API reference
 * names every bg function the code has; the examples compile as async function bodies; fmt), lib/editorScripts.js (safe
 * names, save / read / list / remove in the project, 512 KB), the wiring (routes mounted in routes/index.js - not
 * server.js, File / Window menus, ext.json). Tim: "finish the 3d path then start round 4" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const P = require(path.join(X, "pcscripts.js")), L = require(path.join(ROOT, "lib", "editorScripts.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const src = read("ext/imageeditdock/pcscripts.js"), bgBody = src.slice(src.indexOf("const bg = {"), src.indexOf("const AsyncFunction"));
const keys = [...bgBody.matchAll(/^\s{6}(?:async\s+)?([a-zA-Z]+)(?:\(|:)/gm)].map((m) => m[1]);
const doc = P.API_DOC.map(([a]) => a).join(" ");
check("the bg object has its functions (" + keys.length + ")", keys.length >= 20 && ["doc", "layers", "layer", "newLayer", "text", "fill", "select", "filter", "run", "commands", "action", "undo", "pixel", "log", "wait", "ask"].every((k) => keys.includes(k)), keys);
const missing = keys.filter((k) => !new RegExp("bg\\." + k + "\\b").test(doc));
check("📖 API names every one of them (the one list the panel and the Guide show)", missing.length === 0, missing);
const AF = Object.getPrototypeOf(async function () { /* */ }).constructor;
const bad = P.EXAMPLES.filter(([, code]) => { try { new AF("bg", code); return false; } catch (e) { return true; } });
check("the examples compile as a script's body (" + P.EXAMPLES.length + ")", P.EXAMPLES.length >= 4 && bad.length === 0, bad.map(([n]) => n));
check("refText: one line per entry; fmt: strings as they are, the rest as JSON", P.refText().split("\n").length === P.API_DOC.length && P.fmt("a b") === "a b" && P.fmt({ x: 1 }) === '{"x":1}' && P.fmt([1, 2]) === "[1,2]");

check("cleanName: letters / digits / spaces / _ -; no folders, no dot files, .js dropped", L.cleanName("My Script.js") === "My Script" && L.cleanName("../../etc/x") === "etcx" && L.cleanName(".hidden") === "hidden" && L.cleanName("___") === "" && L.cleanName("") === "");
const NAME = "zz unit " + process.pid;
try {
  const s = L.save(NAME, "bg.log(1);");
  check("save -> the project's editor_scripts/<name>.js; read it back; list has it", s.name === NAME && fs.existsSync(path.join(L.dir(), NAME + ".js")) && L.read(NAME) === "bg.log(1);" && L.list().some((x) => x.name === NAME), s);
  let e1 = null; try { L.save("", "x"); } catch (e) { e1 = e; }
  let e2 = null; try { L.save(NAME, "x".repeat(600 * 1024)); } catch (e) { e2 = e; }
  let e3 = null; try { L.read("zz none " + process.pid); } catch (e) { e3 = e; }
  check("refused: no name (400), over 512 KB (413), a missing script (404)", e1 && e1.status === 400 && e2 && e2.status === 413 && e3 && e3.status === 404);
  check("remove: gone (and again: nothing to remove)", L.remove(NAME).removed === true && !L.list().some((x) => x.name === NAME) && L.remove(NAME).removed === false);
} finally { try { L.remove(NAME); } catch (e) { /* fine */ } }

const idx = read("routes/index.js"), rt = read("routes/editorScripts.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")), ie = read("ext/imageeditdock/imageedit.js");
check("routes/editorScripts.js mounted in routes/index.js (server.js untouched)", /require\("\.\/editorScripts"\)\.mount\(app\)/.test(idx) && !/editor-scripts/.test(read("misc/server.js")) && /\/api\/editor-scripts\/one/.test(rt));
check("File ▸ 📜 Scripts… (Alt+Shift+Ctrl+J), Window ▸ Scripts; ext.json + install", /addCmd\("file\.scripts", "📜 Scripts…", "Alt\+Shift\+Ctrl\+J"/.test(src) && /addCmd\("win\.scripts"/.test(src) && ext.scripts.indexOf("pcscripts.js") === ext.scripts.indexOf("pcpath3d.js") + 1 && /win\.PCScripts\.install\(E\)/.test(ie));
check("a run: an async function given bg; its undo steps counted; ↶ Undo the run", /new AsyncFunction\("bg", String\(code \|\| ""\)\)\(bg\)/.test(src) && /steps: Math\.max\(0, S\.undo\.length - u0\)/.test(src) && /bg\.undo\(lastRun\.steps\)/.test(src));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
