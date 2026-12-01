#!/usr/bin/env node
/* bitGen Studio — 3.47.0: text layer right-click, ☐ Hide paths, text properties (kerning, tracking, leading, horizontal +
 * vertical alignment), path text "other side" + "mirror" (pctextplus.js, pctype.js / pcruns.js vertical alignment,
 * pctext.js mirror, pconpath.js / pcui.js / pcpen.js wiring).
 * Tim (verbatim): "in image-editor if a text layer is selected and the user right clicks anywhere open the context menu
 * for that layer. add a checkbox in the top toolbar to hide all paths. add kerning and leading and horizontal alignment
 * and vertical alignment to text properties. when text is on a path show side of path and mirror checkboxes. mirror will
 * stay on the path but mirror the text" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const TP = require(path.join(X, "pctextplus.js")), TY = require(path.join(X, "pctype.js")), RU = require(path.join(X, "pcruns.js")), TX = require(path.join(X, "pctext.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, e) => Math.abs(a - b) <= (e || 0.01);

// pure helpers
check("leadingPx: size x the multiple (Auto = 1.2)", TP.leadingPx({ size: 40 }) === 48 && TP.leadingPx({ size: 40, leading: 1.5 }) === 60);
check("leadingFrom: px -> the multiple; empty / 0 = Auto (null)", near(TP.leadingFrom(60, 40), 1.5) && TP.leadingFrom("", 40) === null && TP.leadingFrom(0, 40) === null);
const bx = { x: 100, y: 50, w: 200, h: 80 };
check("anchorKeep: the anchor moves to the edge / middle the new alignment names (the text stays put)",
  TP.anchorKeep(bx, "left", "x") === 100 && TP.anchorKeep(bx, "center", "x") === 200 && TP.anchorKeep(bx, "right", "x") === 300 && TP.anchorKeep(bx, "top", "y") === 50 && TP.anchorKeep(bx, "middle", "y") === 90 && TP.anchorKeep(bx, "bottom", "y") === 130);
check("the choices: kerning Metrics / Optical / 0; vertical top / middle / bottom; horizontal left / centre / right / justify",
  TP.KERNS.map((k) => k[0]).join() === "metrics,optical,none" && TP.VALIGNS.map((k) => k[0]).join() === "top,middle,bottom" && TP.HALIGNS.map((k) => k[0]).join() === "left,center,right,justify");
const ids = TP.textMenuIds({}), idsP = TP.textMenuIds({ path: { kind: "curve" } });
check("the text items on top of the layer menu: Edit Text first, Rasterize, Shape, Add to Path (not when already on one), Glyphs, character style",
  ids[0] === "type.edittext" && ids.includes("layer.rasterizetext") && ids.includes("layer.addtexttopath") && !idsP.includes("layer.addtexttopath") && ids.includes("type.glyphs") && ids.includes("type.pastestyle"));

// vertical alignment - the layout (pctype.js)
const m = (s) => s.length * 10;                 // 10 px per character
check("vShift: box middle / bottom only when the lines fit; point text round its anchor", TY.vShift("middle", 60, 200) === 70 && TY.vShift("bottom", 60, 200) === 140 && TY.vShift("bottom", 260, 200) === 0 && TY.vShift("top", 60, 200) === 0 && TY.vShift("middle", 60, null) === -30 && TY.vShift("bottom", 60, null) === -60);
const base = { str: "one\ntwo", size: 20, leading: 1.5, x: 10, y: 100, align: "left" };   // 2 lines of 30 px = 60 px
const lTop = TY.layout(Object.assign({}, base, { box: { w: 300, h: 200 } }), m), lMid = TY.layout(Object.assign({}, base, { box: { w: 300, h: 200 }, valign: "middle" }), m), lBot = TY.layout(Object.assign({}, base, { box: { w: 300, h: 200 }, valign: "bottom" }), m);
check("paragraph text: top at the box's top, middle centred in it, bottom on its floor; the box itself stays", lTop.lines[0].y === 100 && lMid.lines[0].y === 170 && lBot.lines[0].y === 240 && lBot.lines[1].y === 270 && lBot.box.y === 100 && lBot.box.h === 200, [lTop.lines[0].y, lMid.lines[0].y, lBot.lines[0].y]);
const pMid = TY.layout(Object.assign({}, base, { valign: "middle" }), m), pBot = TY.layout(Object.assign({}, base, { valign: "bottom" }), m);
check("point text: middle = centred on its anchor, bottom = the last line ends there (the box follows)", pMid.lines[0].y === 70 && pMid.box.y === 70 && pBot.lines[0].y === 40 && pBot.box.y + pBot.box.h === 100, [pMid.box, pBot.box]);
check("vertical alignment makes pctype draw the text (wants)", TY.wants({ str: "a", size: 10, valign: "bottom" }) && !TY.wants({ str: "a", size: 10, valign: "top" }));
// per-letter text (pcruns.js) - the same rule
const rT = { str: "ab", size: 20, x: 0, y: 100, box: { w: 300, h: 200 }, runs: [{ s: 0, e: 1, color: "#f00" }] };
const r0 = RU.layout(rT), r1 = RU.layout(Object.assign({}, rT, { valign: "bottom" })), r2 = RU.layout(Object.assign({}, rT, { box: null, valign: "bottom" }));
check("per-letter text follows it too: bottom of the box; point text ends at the anchor", r1.lines[0].y > r0.lines[0].y + 100 && Math.abs(r1.lines[0].y + r1.lines[0].h - 300) < 0.6 && Math.abs(r2.box.y + r2.box.h - 100) < 0.6, [r0.lines[0], r1.lines[0], r2.box]);

// path text: mirror (pctext.js)
const pt = { str: "ABC", size: 20, x: 0, y: 100, align: "left", path: { kind: "curve", pts: [[0, 0], [200, 0]], offset: 0 } };
const pp0 = TX.pathPlaces(pt, null), ppM = TX.pathPlaces(Object.assign({}, pt, { path: Object.assign({}, pt.path, { mirror: true }) }), null), ppF = TX.pathPlaces(Object.assign({}, pt, { path: Object.assign({}, pt.path, { flip: true }) }), null);
const xs = (pp) => pp.places.map((p) => Math.round(p.x));
check("mirror: the same stretch of the path (the letters' places mirrored), the letters in the other order", JSON.stringify(xs(ppM)) === JSON.stringify(xs(pp0).slice().reverse()), { plain: xs(pp0), mirror: xs(ppM) });
const up = (p) => p.m[3];                                 // the letter's own y axis, picture y part: + = upright on a left-to-right path
check("mirror keeps the side (each letter turned over: its y axis the same as the plain text's, its x axis reversed)", ppM.places.every((p) => near(p.m[3], pp0.places[0].m[3]) && p.m[0] < 0) && pp0.places.every((p) => p.m[0] > 0), ppM.places.map((p) => p.m));
check("other side (flip) = the text under the path, read the other way (its y axis turned)", ppF.places.every((p) => up(p) < 0 && p.m[0] < 0), ppF.places.map((p) => p.m));
const ppFM = TX.pathPlaces(Object.assign({}, pt, { path: Object.assign({}, pt.path, { flip: true, mirror: true }) }), null);
check("other side + mirror: under the path, mirrored (reads left to right, turned over)", ppFM.places.every((p) => p.m[0] > 0 && up(p) < 0), ppFM.places.map((p) => p.m));
const circ = { str: "ABCD", size: 20, x: 200, y: 200, align: "center", path: { kind: "circle", r: 100, start: 0 } };
const c0 = TX.pathPlaces(circ, null), cM = TX.pathPlaces(Object.assign({}, circ, { path: Object.assign({}, circ.path, { mirror: true }) }), null);
check("mirror round a circle: still centred at the top, mirrored", Math.abs(cM.places.reduce((s, p) => s + p.x, 0) / cM.places.length - 200) < 2 && cM.places.every((p) => p.y < 200) && near(cM.places[0].m[3], c0.places[0].m[3], 0.2), cM.places.map((p) => [Math.round(p.x), Math.round(p.y)]));
check("box of a mirrored path text: the same area as the plain one", (() => { const a = TX.box(pt, null), b = TX.box(Object.assign({}, pt, { path: Object.assign({}, pt.path, { mirror: true }) }), null); return Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && Math.abs(a.w - b.w) <= 2; })());

// wiring
const src = read("ext/imageeditdock/pctextplus.js"), ui = read("ext/imageeditdock/pcui.js"), pen = read("ext/imageeditdock/pcpen.js"), onp = read("ext/imageeditdock/pconpath.js"), txt = read("ext/imageeditdock/pctext.js"), tools = read("ext/imageeditdock/pctools.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
check("ext.json + installed: pctextplus.js after pctypeset.js, before imageedit.js", ext.indexOf("pctextplus.js") === ext.indexOf("pctypeset.js") + 1 && ext.indexOf("pctextplus.js") < ext.indexOf("imageedit.js") && /PCTextPlus\.install\(E\)/.test(ie));
check("pcui: the Layers panel's menu is one function (E.ui.layerMenuItems) with modules' items on top (layerMenuTop)", /function layerMenuItems\(\)/.test(ui) && /E\.ui\.layerMenuItems = layerMenuItems/.test(ui) && /menuAt\(layerMenuItems\(\), e\.clientX/.test(ui) && /E\.ui\.layerMenuTop \? E\.ui\.layerMenuTop\(\)/.test(ui));
check("right-click: a window capture listener, only with a text layer picked, only over the canvas area, never in the typing box", /addEventListener\("contextmenu", onContext, true\)/.test(src) && /if \(!isText\(L\)\) return;\s*(?:if \(E\.vanish[^\n]*\n\s*)?const A = area\(\); if \(!A \|\| !A\.contains\(e\.target\)\) return;/.test(src) && /textarea, input, select/.test(src));
check("☐ Hide paths in the top bar (#pcMenu .mr) + View ▸ Hide Paths; remembered; the pen overlay skips paths unless a path tool is on",
  /querySelector\("#pcMenu \.mr"\)/.test(src) && /id="pcHidePaths"/.test(src) && /addCmd\("view\.hidepaths"/.test(src) && /store\.set\("hidePaths"/.test(src) && /E\.pathsHidden && E\.pathsHidden\(\) && !PEN_TOOLS\.includes\(S\.tool\)\) return;/.test(pen));
check("Properties: kerning, tracking, leading, horizontal + vertical alignment; point text keeps its place when aligned", ["ppTKern", "ppTTrk", "ppTLead", "ppTHal", "ppTVal"].every((id) => src.includes(`id="${id}"`)) && /anchorKeep\(bx, v, "x"\)/.test(src) && /anchorKeep\(bx, v, "y"\)/.test(src));
check("on a path: Other side + Mirror checkboxes - Properties (curve: pconpath, circle: pctextplus), the Type on a Path bar, the Shape dialog",
  /id="ppOpFlip"[^>]*> Other side of the path/.test(onp) && /id="ppOpMir"/.test(onp) && /id="ppTMir"/.test(src) && /id="ptpMir"/.test(txt) && /id="tsPM"/.test(txt) && !/⇅ Flip/.test(onp) && !/⇅ Flip<\/button>/.test(txt));
check("the typing box follows vertical alignment (paragraph padding, point text top)", /ta\.style\.paddingTop = t\.box && vy > 0/.test(tools) && /\(t\.y \+ vy\) \* S\.zoom - 1/.test(tools));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
