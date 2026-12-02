#!/usr/bin/env node
/* bitGen Studio 3.110.0: pattern / texture transparency + the Merge mode (pctransp.js), the drop shadow's feather edge and
 * the block shadow ⤓ To shape (pcshadowtool.js). Tim: "finish up the corel gap please". */
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../ext/imageeditdock/pctransp.js"), H = require("../ext/imageeditdock/pcshadowtool.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const c = T.clean({ pattern: "dots", pscale: 50 });
check("clean: a pattern and its scale kept (5 - 1000 %); none = no pattern key", c.pattern === "dots" && c.pscale === 50 && T.clean({ pattern: "x", pscale: 99999 }).pscale === 1000 && !("pattern" in T.clean({})), c);
const d = T.patternAlpha(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 128, 128, 128, 255, 255, 255, 255, 0]), 1, 0.2);
check("patternAlpha: black = Start (100 %), white = End (20 %), grey between, a see-through pattern pixel stays see-through", d[3] === 255 && d[7] === 51 && d[11] > 140 && d[11] < 165 && d[15] === 0 && d[0] === 0 && d[4] === 0, [...d]);
check("edgeCurve: linear as it is; squared fades faster; inverse squared slower; flat = an even band (a hard edge at the middle)",
  H.edgeCurve(0.5, "linear") === 0.5 && H.edgeCurve(0.5, "squared") === 0.25 && H.edgeCurve(0.5, "invsquared") === 0.75 && H.edgeCurve(0.3, "flat") === 0 && H.edgeCurve(0.7, "flat") === 1 && Math.abs(H.edgeCurve(0.5, "flat") - 0.5) < 1e-9);
check("EDGE_TYPES: Linear, Squared, Inverse squared, Flat", H.EDGE_TYPES.map(([k]) => k).join() === "linear,squared,invsquared,flat");
const src = (f) => fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/" + f), "utf8");
const tp = src("pctransp.js"), sh = src("pcshadowtool.js"), dc = src("pcdoc.js");
check("editor: the Transparency bar's Pattern (built-ins + the library), Scale, Merge (the layer's blend mode)", /id="ptpPat"/.test(tp) && /id="ptpPs"/.test(tp) && /id="ptpMerge"/.test(tp) && /PP\.names\(\)/.test(tp) && /x\.blend = v/.test(tp));
check("editor: alphaFor draws a pattern transparency from PCStyles.patternFill", /root\.PCStyles\.patternFill\(env, \{ pattern: t\.pattern, scale: t\.pscale/.test(tp));
check("editor: the shadow bar's Edge (fedge); pcdoc sends a feather-edged shadow through castShadow (a line of its own - the old one is pinned)", /id="pdsFe"/.test(sh) && /s\.fedge = opt\.fedge/.test(sh) && /s1\.fedge && s1\.fedge !== "linear" && !\(/.test(dc));
check("editor: ⤓ To shape traces the swept block shadow (PCTrace outline) into a shape layer under the layer, the style off, one undo step", /id="pdsBShape"/.test(sh) && /TR\.traceColour\(rgba, w, h, \{ mode: "outline"/.test(sh) && /E\.structOp\("block shadow to shape"/.test(sh) && /blockShadow = Object\.assign\(\{\}, bs, \{ on: false \}\)/.test(sh));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
