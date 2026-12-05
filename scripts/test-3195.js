// 3.195.0 the image editor's Alt+Shift blend-mode keys (Photoshop's): every key maps to a mode the Blend select has, no key
// is taken twice, they are keys only (hidden - no menu items). Pure - no server.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log("FAIL", m); } };
const UI = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcui.js"), "utf8");
const IE = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "imageedit.js"), "utf8");
const m = UI.match(/\[\["N", "normal"\][\s\S]*?\]\]\.forEach/);
t(!!m, "the key list is there");
const pairs = m ? [...m[0].matchAll(/\["([A-Z])", "([a-z-]+)"\]/g)].map((x) => [x[1], x[2]]) : [];
const names = (IE.match(/const BLEND_NAMES = \[([\s\S]*?)\];/) || [, ""])[1];
t(pairs.length === 16 && pairs.every(([, mode]) => names.includes('"' + mode + '"')), "16 keys, each a mode of the Blend select");
t(new Set(pairs.map((p) => p[0])).size === pairs.length, "no letter twice");
const want = { S: "screen", M: "multiply", O: "overlay", N: "normal", F: "soft-light", H: "hard-light", C: "color", Y: "luminosity" };
t(Object.entries(want).every(([k, v]) => pairs.some((p) => p[0] === k && p[1] === v)), "Photoshop's letters (S Screen, M Multiply, O Overlay …)");
t(/"Alt\+Shift\+" \+ k/.test(UI) && /hidden: true \}\);/.test(UI) && /sel\.dispatchEvent\(new Event\("change"/.test(UI), "Alt+Shift+<letter>, keys only, through the Blend select (undo + Actions)");
const taken = [...UI.matchAll(/cmd\("[^"]+", "[^"]*", "(Alt\+Shift\+[A-Z])"/g)].map((x) => x[1]);
t(taken.length === 0, "no other command already uses a plain Alt+Shift+<letter> " + taken.join());
t((JSON.parse(fs.readFileSync(path.join(ROOT, "misc", "test-items.json"), "utf8")).versions["3.195.0"] || []).length >= 1, "3.195.0's checklist item");
console.log(`test-3195: ${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
