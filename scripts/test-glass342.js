#!/usr/bin/env node
/* bitGen Studio 3.342.0: 🪟 stained glass SITS ON its picture (ext/imageeditdock/pcpuzzle.js). Tim: "the stained glass seems to be using
 * the layer behind it and cutting it out as well to the transparent background, even when using a mosaic picture it doesn't show the
 * layer under. all of these have the same layer behind, the landscape". The glass on a picture layer used to draw its panes at Glass %
 * over NOTHING - the picture went part transparent (white when saved). Now Behind = 🖼 the picture (the default) draws the picture at
 * full strength first and the panes over it; Behind = ◌ the layers under it keeps the see-through glass. The real run:
 * scripts/test-glass342-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
check("stained glass: Behind defaults to 🖼 the picture (the glass sits on it); ◌ the layers under it can be chosen", P.norm({ look: "glass" }).hole === "picture" && P.norm({ look: "glass", hole: "clear" }).hole === "clear");
check("Behind 🖼: the picture (its Picture layer, else the layer itself) drawn first at full strength, cut to the layer's shape, then the panes at Glass % over it",
  /if \(o\.hole === "picture"\) \{\n      const t = env\.newCanvas\(W, H\), tg = t\.getContext\("2d"\);\n      tg\.drawImage\(pic \|\| content, 0, 0\);\n      if \(pic\) \{ tg\.globalCompositeOperation = "destination-in"; tg\.drawImage\(content, 0, 0\);/.test(SRC)
  && /tg\.globalAlpha = o\.glass \/ 100; tg\.drawImage\(c, 0, 0\); tg\.globalAlpha = 1;\n      return t;/.test(SRC));
check("…the mosaic's panes go over the picture the same way (they are the panes `c`), so the picture shows through them", /if \(mos\) \{ const cols = mosaicColors\(env, gen, mos\);/.test(SRC) && SRC.indexOf('if (o.hole === "picture") {') > SRC.indexOf("if (mos) {"));
check("Behind ◌: the old see-through glass (panes at Glass % over the layers under it, clean holes)", /if \(o\.glass >= 100\) return c;\s+\/\/ ◌ the layers under it/.test(SRC));
check("the bar: for stained glass the select is called Behind (what is behind the glass), Hole for the others", /\$\{gl \? "Behind" : "Hole"\} <select data-pzh="1">/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
