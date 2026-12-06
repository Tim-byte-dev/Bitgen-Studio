#!/usr/bin/env node
/* bitGen Studio — 3.223.0: the image editor's RIGHT-CLICK ▸ BOOLEAN (Tim: "the select layers or group right click, context menu,
 * boolean-> add , subtract,union,intersection, then click layer to do the operation on?") + CTRL+D DUPLICATES (Tim: "can we add
 * ctrl + d to a layer to duplicate just like coreldraw does"). Pure: pcboolpick.js planFor / OPS, pcdockers.js shapingPlan
 * "combine" + joinPaths (Add: every outline kept, one fill; a path with its own ops baked first). The wiring (ext.json, the
 * install, Ctrl+D = Deselect with a selection else Duplicate, the picked layers duplicated in ONE step). The browser run:
 * scripts/test-pcbool322300-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const P = require("../ext/imageeditdock/pcpath.js"), B = require("../ext/imageeditdock/pcbool.js"), K = require("../ext/imageeditdock/pcdockers.js"), BP = require("../ext/imageeditdock/pcboolpick.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const rect = (x, y, w, h, op) => Object.assign(P.fromShape({ kind: "rect", x, y, w, h }).subs[0], { op: op || "add" });

check("OPS: Add = Shaping's combine, Subtract = trim, Union = weld, Intersection = intersect", JSON.stringify(BP.OPS) === JSON.stringify({ add: "combine", subtract: "trim", union: "weld", intersect: "intersect" }));
const T = { id: 7, type: "shape", shape: {}, name: "Target" };
const ok = BP.planFor("subtract", [3, 7, 5], T);
check("planFor: the clicked shape is the target, the other picked ones the sources", ok.op === "trim" && ok.target === 7 && JSON.stringify(ok.picks) === "[3,5]", ok);
check("planFor: nothing under the click / a pixel layer / only the target picked = a reason, it keeps waiting",
  /nothing there/.test(BP.planFor("union", [3], null).why) && /not a vector shape/.test(BP.planFor("union", [3], { id: 9, type: "pixel", name: "Pic" }).why) && /only shape picked/.test(BP.planFor("add", [7], T).why) && /no such/.test(BP.planFor("xor", [3], T).why));
const pl = K.shapingPlan("combine", [1, 2, 3], 2, true, true);
check("shapingPlan('combine'): all of them in one, the target's look and place, none kept (Add always joins)", pl.combine && pl.style === 2 && pl.at === 2 && pl.keep.length === 0 && JSON.stringify(pl.steps) === JSON.stringify([{ op: "add", ids: [1, 2, 3] }]), pl);
// joinPaths: two overlapping rectangles + a rectangle with a hole cut by its own op (baked first)
const a = { subs: [rect(0, 0, 100, 100)] }, b = { subs: [rect(50, 50, 100, 100)] }, c = { subs: [rect(300, 0, 100, 100), rect(325, 25, 50, 50, "subtract")] };
const j = K.joinPaths([a, b, c], B);
const area = (x, y) => B.inside(j, x, y);
check("joinPaths (Add): every outline kept as its own closed part (2 + the holed one's 2 = 4), all joined by 'add'", j.subs.length === 4 && j.subs.every((s) => s.closed && s.op === "add"), j.subs.map((s) => [s.closed, s.op, s.pts.length]));
check("… one fill: both rectangles filled (their overlap too), the third keeps its own hole", area(25, 25) && area(125, 125) && area(75, 75) && area(310, 10) && !area(350, 50) && !area(200, 50));
check("… the sources are not changed (copies)", a.subs[0].op === "add" && c.subs[1].op === "subtract");

const UI = src("ext/imageeditdock/pcui.js"), MS = src("ext/imageeditdock/pcmultisel.js"), IE = src("ext/imageeditdock/imageedit.js"), BPs = src("ext/imageeditdock/pcboolpick.js"), DK = src("ext/imageeditdock/pcdockers.js");
const EJ = JSON.parse(src("ext/imageeditdock/ext.json")).scripts;
check("ext.json: pcboolpick.js after pcdockers.js (pcpalette stays right after it - test-psdocs); installed after PCMultiSel", EJ.indexOf("pcboolpick.js") > EJ.indexOf("pcdockers.js") && EJ.indexOf("pcpalette.js") === EJ.indexOf("pcdockers.js") + 1 && /PCMultiSel\.install\(E\);\n    if \(win\.PCBoolPick && win\.PCBoolPick\.install\) win\.PCBoolPick\.install\(E\);/.test(IE));
check("Ctrl+D = Duplicate Layer (the picked layers - E.multi.duplicateAll); Alt+D = Deselect (Tim: \"make alt+d deselect\")",
  /cmd\("layer\.dup", "Duplicate Layer", "Ctrl\+D"/.test(UI) && /cmd\("sel\.none", "Deselect", "Alt\+D"/.test(UI) && !/edit\.ctrld/.test(UI) && /E\.multi\.duplicateAll \? E\.multi\.duplicateAll\(\)/.test(UI));
const SC = JSON.parse(src("docs/shortcuts.json")), rowsOf = (t) => ((SC.groups || SC).find((g) => g.title === t) || { rows: [] }).rows;
check("docs/shortcuts.json: Select menu Alt+D Deselect, Layer menu Ctrl+D Duplicate Layer", rowsOf("Image editor - Select menu").some((r) => r[0] === "Alt+D" && r[1] === "Deselect") && rowsOf("Image editor - Layer menu").some((r) => r[0] === "Ctrl+D" && /Duplicate Layer/.test(r[1])));
check("duplicateAll: ONE ↶ step (the struct entries merged: the first one's before, the last one's after), the copies picked", /const added = S\.undo\.splice\(n0\)/.test(MS) && /before: added\[0\]\.before, after: added\[added\.length - 1\]\.after/.test(MS) && /set\(copies, copies\[copies\.length - 1\]\)/.test(MS));
check("the menus: Boolean ▸ (4 commands) on the layer rows' and the canvas's right-click; the click on a Layers row or the canvas = the target; Esc / right-click cancels",
  /E\.ui\.layerCtxItems = \(E\.ui\.layerCtxItems \|\| \[\]\)\.concat\(\[sub\]\)/.test(BPs) && /E\.ui\.stageCtxItems = \(E\.ui\.stageCtxItems \|\| \[\]\)\.concat\(\[sub\]\)/.test(BPs) && /closest\("\.kxlayer"\)/.test(BPs) && /E\.layerAt\(/.test(BPs) && /e\.key === "Escape"/.test(BPs) && /E\.dockers\.doShaping\(pl\.op\)/.test(BPs));
check("pcdockers: doShaping's Add = joinPaths (not the area maths), named '(combined)'", /plan\.combine \? joinPaths\(/.test(DK) && /combine: "combined"/.test(DK));
check("nothing in misc/server.js", !/pcboolpick/.test(src("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
