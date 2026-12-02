#!/usr/bin/env node
/* bitGen Studio 3.91.0: the Interactive Fill's nodes (pcfillnodes.js), the rectangle's property bar (pcpropbar.js: corner
 * type, units, mirror, a live rectangle) and the Outline tool (pcoutline.js). Tim: "yes, start with the on canvas gradient
 * nodes. and the rectangle tool properties like coreldraw and the outline tool, line width, line type". */
"use strict";
const fs = require("fs"), path = require("path");
const F = require("../ext/imageeditdock/pcfillnodes.js"), PB = require("../ext/imageeditdock/pcpropbar.js"), O = require("../ext/imageeditdock/pcoutline.js");
const Q = require("../ext/imageeditdock/pcpath.js"), CD = require("../ext/imageeditdock/pcdraw.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const rd = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

// ---- the stops
const two = F.stopsOf({ c1: "#ff0000", c2: "#0000ff" });
check("stopsOf: c1 / c2 -> two stops", two.length === 2 && two[0].c === "#ff0000" && two[1].c === "#0000ff" && two[0].t === 0 && two[1].t === 1);
const fromCss = F.stopsOf({ css: [[1, "rgba(0,0,255,0.5)"], [0, "rgba(255,0,0,1)"]] });
check("stopsOf: the drag's css (sorted, alpha kept)", fromCss[0].c === "#ff0000" && fromCss[1].c === "#0000ff" && fromCss[1].a === 0.5, fromCss);
check("stopsOf: a text overlay's `at` stops", F.stopsOf({ stops: [{ c: "#000000", at: 0 }, { c: "#ffffff", at: 0.6 }] })[1].t === 0.6);
const mid = F.sampleAt(two, 0.5);
check("sampleAt: half way between red and blue = purple", /^#(7f|80)00(7f|80)$/.test(mid.c), mid);
const added = F.addStop(two, 0.25);
check("addStop: a node at 25 % in the colour there, its index", added.stops.length === 3 && added.index === 1 && added.stops[1].t === 0.25 && /^#(bf|c0)00(3f|40)$/.test(added.stops[1].c), added);
const own = F.addStop(two, 0.5, "#00ff00", 0.3);
check("addStop: a dropped colour and transparency", own.stops[1].c === "#00ff00" && own.stops[1].a === 0.3);
check("removeStop: an end node stays; an inner one goes", F.removeStop(added.stops, 0).length === 3 && F.removeStop(added.stops, 1).length === 2);
const mv = F.moveStop(F.addStop(added.stops, 0.6).stops, 1, 0.9);
check("moveStop: kept between its neighbours", mv[1].t < mv[2].t && mv[1].t > 0.59 - 1e-9, mv.map((q) => q.t));
check("moveStop: the ends do not move", F.moveStop(two, 0, 0.5)[0].t === 0);
const ws = F.withStops({ type: "linear", css: [[0, "red"]], x0: 1 }, added.stops);
check("withStops: c1 / c2 in step, the css dropped, the rest kept", !ws.css && ws.c1 === "#ff0000" && ws.c2 === "#0000ff" && ws.stops.length === 3 && ws.x0 === 1);
const rv = F.reverseStops(added.stops);
check("reverseStops", rv[0].c === "#0000ff" && rv[2].c === "#ff0000" && Math.abs(rv[1].t - 0.75) < 1e-9);
check("repeatT: none holds, repeat wraps, mirror bounces", F.repeatT(1.3, "none") === 1 && Math.abs(F.repeatT(1.3, "repeat") - 0.3) < 1e-9 && Math.abs(F.repeatT(1.3, "mirror") - 0.7) < 1e-9 && Math.abs(F.repeatT(-0.2, "mirror") - 0.2) < 1e-9);
const l = { x0: 0, y0: 0, x1: 100, y1: 0 };
check("lineT: linear, radial, rectangular, diamond, conical", Math.abs(F.lineT("linear", l, 50, 70) - 0.5) < 1e-9 && Math.abs(F.lineT("radial", l, 30, 40) - 0.5) < 1e-9
  && Math.abs(F.lineT("rectangular", l, 20, -60) - 0.6) < 1e-9 && Math.abs(F.lineT("diamond", l, 20, -30) - 0.5) < 1e-9 && Math.abs(F.lineT("angle", l, 0, 10) - 0.25) < 1e-9);
check("tAt: projected", Math.abs(F.tAt(l, 25, 40) - 0.25) < 1e-9);
check("needsPixels: rectangular / diamond / repeat / mirror only", F.needsPixels({ type: "rectangular" }) && F.needsPixels({ type: "diamond" }) && F.needsPixels({ type: "linear", repeat: "mirror" }) && !F.needsPixels({ type: "linear" }) && !F.needsPixels({ type: "radial", repeat: "none" }));
const lu = F.lut([[0, "rgba(255,0,0,1)"], [1, "rgba(0,0,255,0.5)"]]);
check("lut: 256 colours, the ends and the alpha", lu[0] === 255 && lu[2] === 0 && lu[3] === 255 && lu[255 * 4 + 2] === 255 && Math.abs(lu[255 * 4 + 3] - 128) <= 1);
const img = F.paint(new Uint8ClampedArray(10 * 10 * 4), 10, 10, 0, 0, 1, { x0: 5, y0: 5, x1: 10, y1: 5 }, "rectangular", "none", lu);
const at = (x, y) => Array.from(img.slice((y * 10 + x) * 4, (y * 10 + x) * 4 + 4));
check("paint: a rectangular fill - points on the same square round the start are alike", JSON.stringify(at(7, 5)) === JSON.stringify(at(5, 7)) && JSON.stringify(at(7, 7)) === JSON.stringify(at(7, 5)) && at(5, 5)[0] > at(9, 5)[0], { a: at(7, 5), b: at(5, 7) });

// ---- the rectangle's bar
check("CORNER_STYLES: round, scallop, chamfer", PB.CORNER_STYLES.map((c) => c[0]).join() === "round,scallop,chamfer");
check("cornerStyleOf: a live rectangle's style; a Shape-tool one is round; others none", PB.cornerStyleOf({ shape: { gen: { type: "rect", style: "chamfer" } } }) === "chamfer" && PB.cornerStyleOf({ shape: { kind: "rect" } }) === "round" && PB.cornerStyleOf({ shape: { kind: "ellipse" } }) === null);
check("unitFactor: px 1, pt = dpi / 72, mm = dpi / 25.4", PB.unitFactor("px", 96) === 1 && Math.abs(PB.unitFactor("pt", 96) - 4 / 3) < 1e-9 && Math.abs(PB.unitFactor("mm", 300) - 300 / 25.4) < 1e-9);
check("widthsIn: presets per unit (pt has hairline + 24 pt, mm has 0.25 mm)", PB.widthsIn("pt").some(([v, n]) => n === "hairline") && PB.widthsIn("pt").some(([v]) => v === "24") && PB.widthsIn("mm").some(([, n]) => n === "0.25 mm") && PB.widthsIn("px") === PB.WIDTHS);
check("mirrorCorners: left <-> right, top <-> bottom", PB.mirrorCorners([1, 2, 3, 4], "h").join() === "2,1,4,3" && PB.mirrorCorners([1, 2, 3, 4], "v").join() === "4,3,2,1");
const lr = PB.liveRectOf({ kind: "rect", x: 10, y: 20, w: 100, h: 50, radii: [5, 6, 7, 8], fill: "#123456", fillOn: true, strokeOn: false }, CD.genPath, Q.toPathShape);
const bb = Q.bbox(lr.path);
check("liveRectOf: a Shape-tool rectangle as a live one (its corners, its box, its fill)", lr.kind === "path" && lr.gen.type === "rect" && lr.gen.corners.join() === "5,6,7,8" && lr.gen.frame.cx === 60 && lr.gen.frame.cy === 45 && Math.abs(bb.w - 100) < 0.01 && Math.abs(bb.h - 50) < 0.01 && lr.fill === "#123456", { gen: lr.gen, bb });

// ---- the Outline tool
check("PRESETS_PT: Hairline, 0.5 … 24 pt; ptToPx at 96 dpi", O.PRESETS_PT.length === 8 && O.PRESETS_PT[0][1] === "Hairline" && O.ptToPx(24, 96) === 32 && O.ptToPx(8, 96) === 10.67);
const sh = O.applyWidth({ strokeW: 3, strokeOn: true }, 0);
check("applyWidth: 0 = no outline (the width kept for later); a width turns it on with a colour", sh.strokeOn === false && sh.strokeW === 3 && O.applyWidth({}, 4).strokeOn && O.applyWidth({}, 4).stroke === "#000000");
check("isOpen: a line / an open path yes, a closed path no", O.isOpen({ kind: "line" }) && O.isOpen({ kind: "path", path: { subs: [{ closed: false, pts: [] }] } }) && !O.isOpen({ kind: "path", path: { subs: [{ closed: true, pts: [] }] } }));

// ---- the wiring
const doc = rd("ext/imageeditdock/pcdoc.js"), ie = rd("ext/imageeditdock/imageedit.js"), ext = JSON.parse(rd("ext/imageeditdock/ext.json")), fn = rd("ext/imageeditdock/pcfillnodes.js"), pb = rd("ext/imageeditdock/pcpropbar.js"), ol = rd("ext/imageeditdock/pcoutline.js");
check("pcdoc.gradStyle draws rectangular / diamond / repeated fills through PCFillNodes.patternStyle", /FN\.needsPixels\(gr\)\) \{ const P = FN\.patternStyle\(g, b, \{ x0, y0, x1, y1 \}, stops, type, gr\.repeat\)/.test(doc));
check("installed after the transparency gradient / the property bar; in ext.json after them", /PCTransp\.install\(E\);[^\n]*\n\s*if \(win\.PCFillNodes/.test(ie) && /PCPropBar\.install\(E\);[^\n]*\n\s*if \(win\.PCOutline/.test(ie)
  && ext.scripts.indexOf("pcfillnodes.js") === ext.scripts.indexOf("pctransp.js") + 1 && ext.scripts.indexOf("pcoutline.js") === ext.scripts.indexOf("pcpropbar.js") + 1);
check("the nodes: double-click adds / removes, Delete, drag = one live step, the palette click and drag", /if \(dbl && inner\) \{ sel = \{ Ly: T\.Ly, i \}; removeSel\(\)/.test(fn) && /E\.commitLive\(`move \$\{sp\.word\} node`\)/.test(fn) && /ev\.key === "Delete"/.test(fn) && /chips\.addEventListener\("pointerdown"/.test(fn) && /fromPal\(b\.dataset\.c\.toLowerCase\(\)\)/.test(fn));
check("the bar: corner type, relative scaling, angle, mirror, the width's unit", /data-pbcs=/.test(pb) && /id="pbRS"/.test(pb) && /id="pbA"/.test(pb) && /id="pbMH"/.test(pb) && /id="pbOU"/.test(pb) && /unitFactor\(st\.ounit, dpi\(\)\)/.test(pb));
check("✒ the Outline flyout (3.134.0: no longer on the tool column - /void box;/); the bar's colour, arrowheads and 🖋", /btn\.id = "pcOutlineTool"/.test(ol) && /void box;/.test(ol) && !/box\.insertBefore\(btn/.test(ol) && /id="pbOC"/.test(ol) && /sel\("pbAS"/.test(ol) && /id="pbPen"/.test(ol));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
