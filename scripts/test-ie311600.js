#!/usr/bin/env node
/* bitGen Studio 3.116.0: the Appearance stack (pcappear.js) - several fills and outlines on one shape, each with its own
 * opacity, blend and effects; Graphic Styles through the Object Styles. Tim: "then move on to next please"
 * (docs/ILLUSTRATOR-GAP.md Round E item 3). */
"use strict";
const fs = require("fs"), path = require("path");
const A = require("../ext/imageeditdock/pcappear.js"), Y = require("../ext/imageeditdock/pcsymbols.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const sh = { kind: "rect", x: 10, y: 10, w: 100, h: 50, fill: "#3060ff", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true };
check("items: a shape without a stack = its fill under its outline", A.items(sh).map((i) => i.k).join() === "base-fill,base-stroke");
check("extra: no stack / the two base items plain = drawn as before (false); a hidden base item, an effect or an extra item = true",
  !A.extra(sh) && !A.extra(Object.assign({}, sh, { appear: [{ k: "base-fill", on: true }, { k: "base-stroke", on: true }] })) && A.extra(Object.assign({}, sh, { appear: [{ k: "base-fill", on: false }, { k: "base-stroke" }] })) && A.extra(Object.assign({}, sh, { appear: [{ k: "base-fill", blur: 3 }, { k: "base-stroke" }] })) && A.extra(Object.assign({}, sh, { appear: A.add(null, "stroke") })));
const L1 = A.add(null, "stroke", { c: "#ff0000", w: 10 });
check("add: a new outline on top of the base items (its colour, width, full opacity, normal blend)", L1.length === 3 && L1[2].k === "stroke" && L1[2].c === "#ff0000" && L1[2].w === 10 && L1[2].a === 1 && L1[2].b === "normal");
const L2 = A.move(L1, 2, -1);
check("move: ↓ puts it under the shape's outline (bottom-first order); past the ends = unchanged", L2.map((i) => i.k).join() === "base-fill,stroke,base-stroke" && A.move(L2, 0, -1).map((i) => i.k).join() === L2.map((i) => i.k).join());
check("remove: an extra item goes; a base item can't be removed (only hidden)", A.remove(L1, 2).length === 2 && A.remove(L1, 0).length === 3);
const L3 = A.dup(L1, 0);
check("dup: ⧉ a base item = an ordinary copy of it (a fill), just above", L3.length === 4 && L3[1].k === "fill" && L3[0].k === "base-fill");
const isf = A.itemShape(sh, { k: "fill", c: "#00ff00", g: { type: "linear", c1: "#00ff00", c2: "#fff" } }), iss = A.itemShape(sh, { k: "stroke", c: "#ff0000", w: 10, dash: true });
check("itemShape: an extra fill = the shape filled with its colour / gradient, no outline; an outline = no fill, its colour, width, dash; no stack inside", isf.fill === "#00ff00" && isf.fillGrad.c2 === "#fff" && isf.strokeOn === false && isf.appear === null && iss.fillOn === false && iss.stroke === "#ff0000" && iss.strokeW === 10 && iss.dash === true && iss.appear === null);
const ibf = A.itemShape(sh, { k: "base-fill" }), ibs = A.itemShape(sh, { k: "base-stroke" });
check("itemShape: the base items = the shape's own fill (no outline) / own outline (no fill)", ibf.fill === "#3060ff" && ibf.strokeOn === false && ibs.fillOn === false && ibs.stroke === "#000000" && ibs.strokeW === 4);
const grow = A.itemShape(sh, { k: "fill", c: "#ffff00", off: 6 });
check("itemShape: a fill offset outward = the fill + an outline of its colour twice the offset wide", grow.strokeOn === true && grow.stroke === "#ffff00" && grow.strokeW === 12 && grow.fillOn === true);
check("itemShape: a line has no fill items (a line kind never fills)", A.itemShape(Object.assign({}, sh, { kind: "line" }), { k: "fill", c: "#fff" }) === null && A.itemShape(Object.assign({}, sh, { kind: "line" }), { k: "base-fill" }) === null);
const rw = A.ringWidths(4, 10), rw2 = A.ringWidths(4, 1);
check("ringWidths: an outline 4 wide moved 10 out = the ring between strokes 24 and 16 wide (16 - 4 .. 16 + 4 / 2); a small offset never goes below 0", rw.outer === 24 && rw.inner === 16 && rw2.outer === 6 && rw2.inner === 0, [rw, rw2]);
check("compOf: blend names -> canvas composite operations (normal / unknown = source-over)", A.compOf("multiply") === "multiply" && A.compOf("normal") === "source-over" && A.compOf("nope") === "source-over" && A.BLENDS.length === 16);
check("vectorOK: plain fills / outlines (+ opacity, a fill grown) export as vectors; a blend, shift, blur, a shrunk fill or a moved outline = a picture",
  A.vectorOK(Object.assign({}, sh, { appear: A.add(A.add(null, "stroke"), "fill", { a: 0.5, off: 4 }) })) && !A.vectorOK(Object.assign({}, sh, { appear: A.add(null, "fill", { b: "multiply" }) })) && !A.vectorOK(Object.assign({}, sh, { appear: A.add(null, "fill", { blur: 2 }) })) && !A.vectorOK(Object.assign({}, sh, { appear: A.add(null, "stroke", { off: 5 }) })) && !A.vectorOK(Object.assign({}, sh, { appear: A.add(null, "fill", { off: -3 }) })));
// Graphic styles through the object styles
const withAp = { type: "shape", shape: Object.assign({}, sh, { appear: L2 }), opacity: 1 }, p = Y.propsOf(withAp);
check("graphic style: propsOf keeps the whole appearance (and the plain look as before)", p.kind === "shape" && p.fill === "#3060ff" && p.strokeW === 4 && Array.isArray(p.appear) && p.appear.length === 3 && p.appear[1].c === "#ff0000");
const other = { type: "shape", shape: { kind: "ellipse", x: 0, y: 0, w: 10, h: 10, fill: "#000", fillOn: true }, opacity: 1 };
check("graphic style: applyProps puts the appearance on another shape; a plain style takes it away again", Y.applyProps(other, p) && other.shape.appear.length === 3 && other.shape.kind === "ellipse" && Y.applyProps(other, Y.propsOf({ type: "shape", shape: sh })) && other.shape.appear === null);
// the hooks
const ie = (f) => fs.readFileSync(path.join(__dirname, "../ext/imageeditdock", f), "utf8"), doc = ie("pcdoc.js"), out = ie("pcdtpout.js"), src = ie("pcappear.js");
check("pcdoc.drawShape: a shape with a stack is drawn item by item (a new first line; drawShape0 itself unchanged)", /function drawShape\(g, s\) \{\n    if \(s && s\.appear && root\.PCAppear && root\.PCAppear\.draw\(g, s, drawShape0\)\)/.test(doc) && /\n    drawShape0\(g, s\);\n    if \(s\.tfill/.test(doc));
check("pcdtpout.vectorOf: a stack exports as vectors when it can (vectorOK), else a picture", /if \(s\.appear && root\.PCAppear && root\.PCAppear\.extra\(s\)\) \{ if \(!root\.PCAppear\.vectorOK\(s\)/.test(out));
check("editor: Window ▸ ◈ Appearance…; ＋ Fill / ＋ Outline / ↺ Clear / ◆ Save as style; one undo step per change", /"win\.appearance", "◈ Appearance…"/.test(src) && /id="apFill"/.test(src) && /id="apStroke"/.test(src) && /id="apClear"/.test(src) && /id="apStyle"/.test(src) && /E\.setLayer\(L, label, \(x\) => \{ if \(isT\(x\)\) x\.text = Object\.assign\(\{\}, x\.text, \{ appear:[^}]*\}\); else x\.shape = Object\.assign\(\{\}, x\.shape, \{ appear:/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
