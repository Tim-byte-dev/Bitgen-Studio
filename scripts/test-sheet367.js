#!/usr/bin/env node
/* bitGen Studio 3.367.0: ▤ sheet metal - PARTIAL flanges (offsets from the side's ends), BEND RELIEFS (rectangular / round / none) and
 * HEMS (flat / open). The pure parts: static/body3docc.js flangeSpan / reliefSpans, static/body3d.js hemRadius + the feature's fields and
 * its build step, ext/pushpulldock/ppsheet.js labels; the wiring (the panel's fields, the kept keys, zoom extents for small parts).
 * Tim: "continue with the sketcher work please" (IDEAS: sheet metal - partial-width flanges + corner reliefs; hems). Geometry: the -ui test. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const OC = require(path.join(ROOT, "static", "body3docc.js")), B3 = require(path.join(ROOT, "static", "body3d.js")), PS = require(path.join(ROOT, "ext", "pushpulldock", "ppsheet.js"));
let sp = OC.flangeSpan(0, 60, { partial: false, off1: 5, off2: 5 });
check("flangeSpan: a full flange = the whole side (offsets ignored)", sp.ua === 0 && sp.ub === 60 && sp.w === 60, sp);
sp = OC.flangeSpan(0, 60, { partial: true, off1: 20, off2: 10 });
check("…partial: 20 in from the start, 10 short of the end -> 20 .. 50, 30 wide", sp.ua === 20 && sp.ub === 50 && sp.w === 30, sp);
check("…offsets that leave nothing: width ≤ 0 (the build refuses it)", OC.flangeSpan(0, 60, { partial: true, off1: 35, off2: 30 }).w < 0);
let rs = OC.reliefSpans(0, 60, OC.flangeSpan(0, 60, { partial: true, off1: 20, off2: 10 }), { partial: true, relief: "rect", rw: 2 });
check("reliefSpans: a notch beside each end that stops short (18 .. 20 and 50 .. 52)", rs.length === 2 && rs[0].u0 === 18 && rs[0].u1 === 20 && rs[1].u0 === 50 && rs[1].u1 === 52, rs);
rs = OC.reliefSpans(0, 60, OC.flangeSpan(0, 60, { partial: true, off1: 0, off2: 10 }), { partial: true, relief: "round", rw: 2 });
check("…an end at the side's end gets none; a notch never runs past the side", rs.length === 1 && rs[0].u0 === 50, rs);
check("…relief none (a tear relief) and a full flange: no notches", OC.reliefSpans(0, 60, OC.flangeSpan(0, 60, { partial: true, off1: 5, off2: 5 }), { partial: true, relief: "none", rw: 2 }).length === 0 && OC.reliefSpans(0, 60, OC.flangeSpan(0, 60, {}), {}).length === 0);
check("hemRadius: flat = a gap of half the thickness (r t/4), open = the thickness (r t/2)", B3.hemRadius("flat", 2) === 0.5 && B3.hemRadius("open", 2) === 1);
const nf = B3.normFeature({ type: "flange", refs: [{ p: [1, 0, 0], n: [1, 0, 0] }], extent: "partial", off1: "5", relief: "round", hem: "open", rw: "3" });
check("normFeature keeps extent / off1 / off2 (0 when blank) / relief / rw / rd / hem; unknown values fall back", nf.extent === "partial" && nf.off1 === "5" && nf.off2 === "0" && nf.relief === "round" && nf.rw === "3" && nf.rd === "" && nf.hem === "open"
  && B3.normFeature({ type: "flange", relief: "zig", hem: "rolled", extent: "half" }).relief === "" && B3.normFeature({ type: "flange", hem: "rolled" }).hem === "" && B3.normFeature({ type: "flange", extent: "half" }).extent === "", nf);
// the build step: a sheet 2 mm, r 2; a hem forces 180° and its radius; a partial flange carries its offsets and the relief defaults
const BD = rd("static/body3d.js");
check("the build step: a hem -> angle 180, r = hemRadius, Length = its wall; partial -> off1 / off2, relief (rect by default), rw = t / rd = r + t when blank",
  /a = hem \? 180 : val\(f\.angle/.test(BD) && /r = hem \? hemRadius\(hem, sh\.t\)/.test(BD) && /const W = hem \? L : wallOf/.test(BD) && /relief: f\.relief \|\| "rect", rw, rd, hem/.test(BD) && /rw = String\(f\.rw \|\| ""\)\.trim\(\) === "" \? sh\.t/.test(BD) && /rd = String\(f\.rd \|\| ""\)\.trim\(\) === "" \? r \+ sh\.t/.test(BD));
const OCS = rd("static/body3docc.js");
check("OpenCascade: the flange extruded over its span only, the reliefs cut after it - the same in the flat pattern (the side's face cropped to the span); a hem's bend line marked \"hem\"",
  /extrude\(sp\.w\)/.test(OCS) && /out = reliefCut\(R, out\.fuse\(fl\), g, n, op, reliefSpans/.test(OCS) && /out = reliefCut\(R, out\.fuse\(ext\), g, n, op, reliefSpans/.test(OCS) && /kind: op\.hem \? "hem" : "flange"/.test(OCS) && /leave no flange/.test(OCS));
// labels
check("labels: a partial flange says its offsets and reliefs; a hem says \"↩ … a flat hem 6 mm up\"", PS.label({ name: "Flange 1", length: "20", angle: "90", side: "up", extent: "partial", off1: "5", off2: "10", relief: "", refs: [1] }) === "⌐ Flange 1 - 20 mm at 90° up · partial (5 mm / 10 mm from the ends, rectangular reliefs)"
  && PS.label({ name: "Hem 1", length: "6", hem: "flat", side: "up", refs: [1] }) === "↩ Hem 1 - a flat hem 6 mm up" && PS.extentWord({ extent: "partial", relief: "none" }).includes("no reliefs"), PS.label({ name: "Flange 1", length: "20", angle: "90", side: "up", extent: "partial", off1: "5", off2: "10", relief: "", refs: [1] }));
const SH = rd("ext/pushpulldock/ppsheet.js"), SO = rd("ext/pushpulldock/ppsolid.js");
check("the panel: Shape (flange / flat hem / open hem - the angle + radius hidden for a hem), Extent, and for partial: offsets, Bend relief, its width / depth (blank = t / r + t)",
  /c\.selIn\("Shape", "hem", HEMS/.test(SH) && /if \(!hem\) \{\s*angleRow/.test(SH) && /c\.selIn\("Extent", "extent"/.test(SH) && /c\.lenIn\("Offset, start", "off1"/.test(SH) && /c\.selIn\("Bend relief", "relief"/.test(SH) && /num\("rw"/.test(SH) && /num\("rd"/.test(SH));
check("ppsolid keeps the new keys when the flange is saved; an offset may be 0", /KEYS\.push\("hem", "extent", "off1", "off2", "relief", "rw", "rd"\)/.test(SO) && /\|off1\|off2\)\$\/\.test\(k\)/.test(SO));
check("⤢ zoom extents frames small parts (2 cm at least, was 1 m - a 10 cm sheet stayed a speck)", /r = Math\.max\(0\.02, G\(\)\.v3\.len/.test(rd("ext/pushpulldock/ppview.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
