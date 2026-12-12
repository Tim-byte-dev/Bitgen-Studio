#!/usr/bin/env node
/* bitGen Studio 3.347.0: ➕ the 🧩 Puzzle tool's effects on a NEW FX LAYER (ext/imageeditdock/pcpuzzle.js). Tim: "make the fx group a new
 * layer that can still change it's properties. in this example the stained glass window should be a mosaic of the cats and the background
 * the landscape ... the landscape should show through the window and completely where the pieces are missing. if user selects new layer
 * use the visible layers below as the background and the one set in properties as the mosaic, for puzzles use the layer below only".
 * The real run (pixels): scripts/test-fx347-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
const n = P.norm({ look: "glass", src: "12", srcName: "Cats" }), d = P.norm({});
check("an FX layer remembers its source layer (src = its id, srcName = its name - ids are new each session); a plain puzzle has none",
  n.src === 12 && n.srcName === "Cats" && d.src === 0 && d.srcName === "" && P.norm({ src: -4 }).src === 0);
check("the source is the layer's own, not the bar's (strip drops it, like the holes and the impact)", /delete x\.holes; delete x\.impact; delete x\.src; delete x\.srcName; return x; \};/.test(SRC));
check("cutContent works on the SOURCE layer's pixels (inside the FX layer's shape), and 🖼 \"the picture\" behind becomes see-through - the visible layers below show",
  /content = fromSource\(env, o, content, W, H\);/.test(SRC) && /function fromSource\(env, o, content, W, H\) \{\n    if \(!o\.src\) return content;\n    if \(o\.hole === "picture"\) o\.hole = "clear";/.test(SRC)
  && /kg\.drawImage\(s, 0, 0\); kg\.globalCompositeOperation = "destination-in"; kg\.drawImage\(content, 0, 0\);/.test(SRC));
check("➕ asNewLayer: a new layer right over the one clicked (its pixels copied as the shape), the clicked one hidden under it, the effect with src - ONE undo step",
  /function asNewLayer\(L0, patch\)/.test(SRC) && /box, src: L\.id, srcName: L\.name \}\)\);/.test(SRC) && /E\.structOp\(word \+ " on a new layer", \(\) => \{ L\.visible = (false|keep); S\.layers\.splice\(idx \+ 1, 0, N\); S\.active = idx \+ 1; \}\)/.test(SRC));
check("the bar: ☐ ➕ New layer (remembered), an FX layer's chip, 🏞 the layers below in Behind / Hole, its source named in Picture; a click (➕ → asNewLayer) and Filter ▸ Stained Glass / Stone Wall / Puzzle Pieces (make())",
  /* 3.352.0: no ☐ any more - always an FX layer */ !/data-pznew="1"/.test(SRC) && /const newLayer = true;/.test(SRC) && /➕ FX layer of/.test(SRC) && /"🏞 the layers below it"/.test(SRC) && /\(the source\)/.test(SRC)
  && /const make = \(L, patch\) => !!asNewLayer\(L, patch\);/.test(SRC) && (SRC.match(/=> make\(/g) || []).length === 3 && /busy\("Making a new FX layer over \\"" \+ L\.name \+ "\\"", \(\) => asNewLayer\(L\)\); return false;/.test(SRC));
check("⧉ Pieces to layers on an FX layer uses its source's pixels; E.puzzle.asNewLayer / newLayer()", /const pic = picOf\(L\); wg\.drawImage\(pic, 0, 0\);/.test(SRC) && /asNewLayer, toFx, keepSrc, newLayer: \(\) => newLayer/.test(SRC));
// 🪟 the glass in the picture's colours, 🎨 Tint as a choice, Reflection (Tim: "for the stained glass use the picture set in stained glass properties bar
// and colors in the picture for the glass, add option in properties to tint the glass" - "add reflection to the stained glass properties")
const g0 = P.norm({ look: "glass" }), g1 = P.norm({ look: "glass", tintOn: true, tintMode: "color", tintColor: "#112233", reflect: 140 }), g2 = P.norm({ tintMode: "x", tintColor: "red", reflect: "x" });
check("🪟 the glass keeps the picture's own colours unless 🎨 Tint is ticked (jewel colours or one colour of your own); Reflection 0..100 % (0)",
  g0.tintOn === false && g0.reflect === 0 && g1.tintOn && g1.tintMode === "color" && g1.tintColor === "#112233" && g1.reflect === 100 && g2.tintMode === "jewel" && g2.tintColor === P.DEF.tintColor && g2.reflect === 0
  && /if \(glass && o\.tintOn && o\.tint > 0 && !mos\)/.test(SRC) && /if \(o\.tintMode === "color"\) g\.fillStyle = o\.tintColor; else g\.fillStyle = glassColor/.test(SRC));
check("🪟 Reflection: bright bands from the Light° side + each pane its own sheen, screened over the finished glass on the panes still in (every way out: on the picture, see-through, Glass %)",
  /function glare\(env, gen, o, content, out, W, H\)/.test(SRC) && /const out = cutPlain\(env, L, content, pz, W, H\), o = norm\(pz\);/.test(SRC) && /return gen \? glare\(env, gen, o, shape, out, W, H\) : out;/.test(SRC) && /og\.globalCompositeOperation = "screen"/.test(SRC)
  && /data-pztint="1"/.test(SRC) && /data-pztm="1"/.test(SRC) && /data-pz="tintColor"/.test(SRC) && /rng\("reflect", "Reflection"/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
