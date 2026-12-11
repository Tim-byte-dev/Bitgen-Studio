#!/usr/bin/env node
/* bitGen Studio 3.333.0: 🪟 / 🧱 from PICTURES, never with knobs (ext/imageeditdock/pcpuzzle.js) - Tim: "don't use the standard puzzle
 * pieces with the round nubs for stained glass or stone wall - also for stone wall i could put a real picture of a stone texture behind,
 * and for the stained glass we could also add a real picture behind and tint it like they do in churches?". Glass and stone are always
 * broken tiles (whatever style is stored), the new values (texMap place | shuffle, the glass's picture layer), and the wiring (the glass
 * shows a picture layer where it lies, tinted by MULTIPLY - its detail kept -, cut to the layer; the stones show a picture layer as it
 * is; the bar hides the knob styles for glass / stone). The real run: scripts/test-ie333300-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const st = ["classic", "square", "wonky", "broken"];
check("🪟 stained glass and 🧱 stone wall are ALWAYS broken tiles (no knobs), whatever style is stored; 🧩 pieces keep theirs",
  st.every((s) => P.norm({ look: "glass", style: s }).style === "broken" && P.norm({ look: "stone", style: s }).style === "broken") && st.every((s) => P.norm({ look: "pieces", style: s }).style === s));
const g = P.generate({ look: "glass", style: "classic", rows: 3, cols: 4, box: [0, 0, 400, 300] });
check("...so the cut itself has cracks, not knobs (every inside edge a jagged crack of straight bits)", g.o.style === "broken" && g.edges.filter((e) => !e.border).every((e) => e.segs.every((s) => Math.abs((s[2] - s[0]) * 3 - (s[6] - s[0])) < 1e-6)));
const n = P.norm({ texMap: "place", picLayer: "4", picName: "Saint" }), d = P.norm({});
check("new values: stones from a picture as it is (place) or each its own patch (shuffle - the default); the glass's picture layer (0 = the layer itself)",
  n.texMap === "place" && n.picLayer === 4 && n.picName === "Saint" && d.texMap === "shuffle" && d.picLayer === 0 && P.norm({ texMap: "x" }).texMap === "shuffle");
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
check("🪟 church glass: a picture layer where it lies (else the layer itself), each pane tinted its colour by MULTIPLY (detail kept), cut to the layer's own shape",
  /const pic = glass && o\.picLayer && api\.layerCanvas \? api\.layerCanvas\(o\.picLayer, o\.picName\) : null;/.test(SRC) && /g\.drawImage\(pic \|\| content, 0, 0\);/.test(SRC) && /g\.globalCompositeOperation = "multiply"; g\.globalAlpha = o\.tint \/ 100;/.test(SRC)
  && /if \(glass\) \{ g\.globalCompositeOperation = "destination-in"; g\.drawImage\(content, 0, 0\); \}/.test(SRC));
check("🧱 a stone picture AS IT IS: drawn where it lies, each stone only lighter / darker; a layer chosen as the texture = as it is, a picture file = each stone its own patch",
  /const inPlace = o\.texture === "layer" && o\.texMap === "place"/.test(SRC) && /if \(inPlace\) g\.drawImage\(inPlace, 0, 0\);/.test(SRC) && /texName: T\.name, texMap: "place" \}/.test(SRC) && /texName: T\.name, texMap: "shuffle" \}\); store\.set/.test(SRC));
check("the bar: the knob styles only for 🧩 pieces; glass: Picture; stone with a layer: Stones (as it is | each its own patch); a Look switch to glass / stone from a knob style = broken tiles, all back in",
  /if \(opt\.look === "pieces"\) h \+= Object\.entries\(STYLES\)/.test(SRC) && /data-pzp="1"/.test(SRC) && /data-pzm="1"/.test(SRC) && /Object\.assign\(patch, \{ style: "broken", removed: \[\] \}\)/.test(SRC) && /api\.layerCanvas = \(id, name\) =>/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
