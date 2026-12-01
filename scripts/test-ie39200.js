#!/usr/bin/env node
/* bitGen Studio 3.92.0: the Interactive Transparency - L.transp.stops (any number of nodes), four types, repeat, fill /
 * outline only (pctransp.js), the nodes on the line through one engine with the fill's (pcfillnodes.js attach()).
 * Tim: "great lets do it" (CORELDRAW-GAP Round A item 2). */
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../ext/imageeditdock/pctransp.js"), F = require("../ext/imageeditdock/pcfillnodes.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

check("TYPES: linear, radial (elliptical), angle (conical), rectangular; TARGETS all / fill / outline", T.TYPES.join() === "linear,radial,angle,rectangular" && T.TARGETS.join() === "all,fill,outline" && T.REPEATS.join() === "none,repeat,mirror");
const old = T.clean({ a0: 0.8, a1: 0.2 });
check("clean: an old two-point transparency gets its two end nodes (a0 / a1), repeat none, target all", old.stops.length === 2 && old.stops[0].a === 0.8 && old.stops[1].a === 0.2 && old.repeat === "none" && old.target === "all");
const many = T.clean({ stops: [{ t: 1, a: 0 }, { t: 0.5, a: 1 }, { t: 0.1, a: 0.6 }], repeat: "mirror", target: "outline", type: "rectangular" });
check("clean: nodes sorted, the ends pinned to 0 and 1, a0 / a1 from them, repeat / target / type kept", many.stops.map((q) => q.t).join() === "0,0.5,1" && many.a0 === 0.6 && many.a1 === 0 && many.repeat === "mirror" && many.target === "outline" && many.type === "rectangular", many);
check("clean: unknown values fall back", T.clean({ type: "x", repeat: "y", target: "z" }).type === "linear" && T.clean({ repeat: "y" }).repeat === "none" && T.clean({ target: "z" }).target === "all");
const three = T.clean({ stops: [{ t: 0, a: 1 }, { t: 0.5, a: 0 }, { t: 1, a: 1 }] });
check("valueAt: between the nodes (1 -> 0 -> 1)", near(T.valueAt(three, 0), 1) && near(T.valueAt(three, 0.25), 0.5) && near(T.valueAt(three, 0.5), 0) && near(T.valueAt(three, 1), 1));
check("valueAt: the fade point bends the line first (two nodes as before)", near(T.valueAt(T.clean({ a0: 1, a1: 0, mid: 0.5 }), 0.5), 0.5) && T.valueAt(T.clean({ a0: 1, a1: 0, mid: 0.2 }), 0.2) > 0.49 && T.valueAt(T.clean({ a0: 1, a1: 0, mid: 0.2 }), 0.2) < 0.51);
const l = { x0: 0, y0: 0, x1: 100, y1: 0 };
check("lineT: linear, radial, rectangular, conical (as the fill's)", near(T.lineT("linear", l, 50, 30), F.lineT("linear", l, 50, 30)) && near(T.lineT("radial", l, 30, 40), 0.5) && near(T.lineT("rectangular", l, 20, -60), 0.6) && near(T.lineT("angle", l, 0, 10), 0.25));
check("repeatP: none / repeat / mirror", T.repeatP(1.4, "none") === 1 && near(T.repeatP(1.4, "repeat"), 0.4) && near(T.repeatP(1.4, "mirror"), 0.6));
const box = { x: 0, y: 0, w: 100, h: 100 }, lin = { u0: 0, v0: 0.5, u1: 1, v1: 0.5, a0: 1, a1: 0 };
check("opacityAt: the old linear fade unchanged (half way = 50 %)", near(T.opacityAt(lin, box, 50, 50), 0.5));
check("opacityAt: mirror past the end comes back", near(T.opacityAt(Object.assign({}, lin, { u1: 0.5, repeat: "mirror" }), box, 75, 50), 0.5));
check("opacityAt: rectangular - a point above the start on the same square as one along the line", near(T.opacityAt(Object.assign({}, lin, { u0: 0.5, v0: 0.5, u1: 1, type: "rectangular" }), box, 50, 70), T.opacityAt(Object.assign({}, lin, { u0: 0.5, v0: 0.5, u1: 1, type: "rectangular" }), box, 70, 50)));
check("greyOf / opacityOfColour: black = solid, white = see-through, back and forth", F.greyOf(1) === "#000000" && F.greyOf(0) === "#ffffff" && near(F.opacityOfColour("#000000"), 1) && near(F.opacityOfColour("#ffffff"), 0) && near(F.opacityOfColour(F.greyOf(0.4)), 0.4, 0.01));
const fn = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcfillnodes.js"), "utf8"), tp = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pctransp.js"), "utf8"), doc = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcdoc.js"), "utf8");
check("one node engine for both tools (attach), the transparency's nodes as greys, E.transpNodes", /const specs = \[fill, transp\]/.test(fn) && /for \(const sp of specs\) attach\(E, sp, esc\)/.test(fn) && /css: \(q\) => greyOf\(q\.a\)/.test(fn) && /E\.transpNodes = transp\.api/.test(fn));
check("the Transparency bar: Repeat, Apply to (shapes), ⇄ reverses every node, Start / End = the end nodes", /id="ptpRep"/.test(tp) && /id="ptpTgt"/.test(tp) && /"transparency reverse"/.test(tp) && /Start \/ End = the end nodes/.test(tp));
check("pcdoc.masked: a fill-only / outline-only transparency redraws the shape in two parts (PCTransp.contentFor)", /root\.PCTransp\.contentFor\(env, L, tp, W, H\)/.test(doc) && /if \(tc\) \{ content = tc; tp = null; \}/.test(doc));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
