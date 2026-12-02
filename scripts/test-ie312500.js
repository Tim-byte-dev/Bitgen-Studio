#!/usr/bin/env node
/* bitGen Studio 3.125.0: Isolation mode (pcisolate.js) + Global Edit (pcglobaledit.js) - Illustrator gap Round F item 2.
 * Tim: "fix the dimensions and continue next". */
"use strict";
const fs = require("fs"), path = require("path");
global.PCPath = require("../ext/imageeditdock/pcpath.js");
const I = require("../ext/imageeditdock/pcisolate.js"), G = require("../ext/imageeditdock/pcglobaledit.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };

/* ---- Isolation: the tree */
const Ls = [
  { id: 1, type: "pixel", parent: null }, { id: 2, type: "group", parent: null, name: "Outer" }, { id: 3, type: "shape", parent: 2 },
  { id: 4, type: "group", parent: 2, name: "Inner" }, { id: 5, type: "shape", parent: 4 }, { id: 6, type: "shape", parent: null },
];
const by = (id) => Ls.find((L) => L.id === id);
check("chainOf: a shape two groups deep - Outer then Inner (outermost first); one in no group - []", JSON.stringify(I.chainOf(Ls, by(5), null).map((g) => g.id)) === "[2,4]" && I.chainOf(Ls, by(6), null).length === 0);
check("chainOf under Outer: only Inner; a layer outside Outer: []", JSON.stringify(I.chainOf(Ls, by(5), 2).map((g) => g.id)) === "[4]" && I.chainOf(Ls, by(6), 2).length === 0 && I.chainOf(Ls, by(3), 2).length === 0);
check("subsetOf(Outer) = Outer + its parts at any depth (2,3,4,5); subsetOf(Inner) = 4,5", JSON.stringify([...I.subsetOf(Ls, 2)].sort()) === "[2,3,4,5]" && JSON.stringify([...I.subsetOf(Ls, 4)].sort()) === "[4,5]");
check("enterTarget: from the whole picture a double-click on the deep shape goes into Outer; inside Outer, into Inner; inside Inner, nowhere (a plain pick)",
  I.enterTarget(Ls, by(5), []).id === 2 && I.enterTarget(Ls, by(5), [2]).id === 4 && I.enterTarget(Ls, by(5), [2, 4]) === null && I.enterTarget(Ls, by(6), []) === null);

/* ---- Global Edit: similar shapes */
const rect = (x, y, w, h, more) => Object.assign({ kind: "rect", x, y, w, h, radius: 4, sides: 5, fill: "#3366cc", fillOn: true, stroke: "#000000", strokeW: 0, strokeOn: false, dash: false }, more || {});
check("similar: the same rectangle somewhere else / in another colour = similar; Same look too tells the colour apart",
  G.similar(rect(0, 0, 80, 40), rect(300, 120, 80, 40, { fill: "#ff0000" }), 0.5, false) && !G.similar(rect(0, 0, 80, 40), rect(300, 120, 80, 40, { fill: "#ff0000" }), 0.5, true) && G.similar(rect(0, 0, 80, 40), rect(9, 9, 80, 40), 0.5, true));
check("similar: another size, corner radius, kind or turn = not similar; 0.3 px off in size still is",
  !G.similar(rect(0, 0, 80, 40), rect(0, 0, 90, 40)) && !G.similar(rect(0, 0, 80, 40), rect(0, 0, 80, 40, { radius: 8 })) && !G.similar(rect(0, 0, 80, 40), rect(0, 0, 80, 40, { kind: "ellipse" }))
  && !G.similar(rect(0, 0, 80, 40), rect(0, 0, 80, 40, { rot: 30 })) && G.similar(rect(0, 0, 80, 40), rect(0, 0, 80.3, 40)));
const P = global.PCPath;
const tri = (ox, oy, tip) => { const pts = [[0, 40], [tip, 0], [60, 40]].map(([x, y]) => ({ x: x + ox, y: y + oy, ix: x + ox, iy: y + oy, ox: x + ox, oy: y + oy })); return P.syncShape({ kind: "path", path: { subs: [{ closed: true, op: "add", pts }] }, fill: "#00aa00" }); };
check("similar paths: the same triangle moved = similar; its tip moved 6 px = not", G.similar(tri(0, 0, 30), tri(200, 50, 30)) && !G.similar(tri(0, 0, 30), tri(200, 50, 36)));
check("sigOf: where it is does not count (moved = same), its outline and look do", G.sigOf(tri(0, 0, 30)) === G.sigOf(tri(77, 3, 30)) && G.sigOf(tri(0, 0, 30)) !== G.sigOf(tri(0, 0, 33)) && G.sigOf(rect(0, 0, 8, 8)) !== G.sigOf(rect(0, 0, 8, 8, { fill: "#fff" })));
const pl = G.placeLike(rect(10, 10, 100, 50, { fill: "#ff00ff", rot: 15 }), rect(300, 200, 80, 40));
check("placeLike: the edited rectangle (100 x 50, magenta, 15°) put on the other's centre (340, 220)", pl.w === 100 && pl.h === 50 && pl.fill === "#ff00ff" && pl.rot === 15 && pl.x + pl.w / 2 === 340 && pl.y + pl.h / 2 === 220, pl);
const m = tri(0, 0, 45), o = tri(200, 100, 30), q = G.placeLike(m, o), bb = P.bbox(q.path);
check("placeLike on a path: the nodes go along (the tip at 45 across, centred where the other was: the box 200..260 x 100..140)",
  Math.abs(bb.x - 200) < 1e-6 && Math.abs(bb.y - 100) < 1e-6 && Math.abs(q.path.subs[0].pts[1].x - 245) < 1e-6 && q.x === 200 && JSON.stringify(q._bb) === JSON.stringify([200, 100, 60, 40]), { bb, q: q.path.subs[0].pts[1] });

const b0 = rect(40, 40, 60, 40, { fill: "#2040e0" }), oR3 = rect(40, 200, 60, 40, { fill: "#e08020" });
const c1 = G.applyChange(b0, Object.assign({}, b0, { radius: 12 }), oR3);
check("applyChange: rounder corners on a blue one go to an orange one - and it stays orange, where it was", c1.radius === 12 && c1.fill === "#e08020" && c1.x === 40 && c1.y === 200, c1);
const c2 = G.applyChange(b0, Object.assign({}, b0, { fill: "#ff00ff" }), oR3);
check("applyChange: a new fill goes over (the outline unchanged)", c2.fill === "#ff00ff" && c2.radius === 4 && c2.w === 60, c2);
const c3 = G.applyChange(b0, Object.assign({}, b0, { w: 100, x: 20 }), oR3);
check("applyChange: 100 wide - the other too, on its own centre (70), its colour its own", c3.w === 100 && c3.x + 50 === 70 && c3.fill === "#e08020", c3);

/* ---- wiring */
const iso = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcisolate.js"), "utf8"), ge = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcglobaledit.js"), "utf8");
const ie = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/imageedit.js"), "utf8"), sg = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcsmartguides.js"), "utf8");
check("editor: Layer ▸ ⧉ Isolate Group + Exit Isolation Mode, View ▸ Double-Click a Group Isolates It; picking through E.hitLayer; the dimming on screen renders only; Smart Guides keep inside",
  /"layer\.isolate", "⧉ Isolate Group"/.test(iso) && /"layer\.isolateexit", "Exit Isolation Mode"/.test(iso) && /"view\.isolatedbl"/.test(iso) && /E\.hitLayer = function/.test(iso) && /!env\.screen/.test(iso) && /E\.isolate && !E\.isolate\.inside\(X\)/.test(sg));
check("editor: Edit ▸ 🌐 Global Edit after Recolor Artwork; both installed after Smart Guides", /"edit\.globaledit", "🌐 Global Edit"/.test(ge) && /\["Edit", "edit\.recolor"\]/.test(ge)
  && ie.indexOf("PCSmartGuides.install(E)") < ie.indexOf("PCIsolate.install(E)") && ie.indexOf("PCIsolate.install(E)") < ie.indexOf("PCGlobalEdit.install(E)"));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
