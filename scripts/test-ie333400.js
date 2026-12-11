#!/usr/bin/env node
/* bitGen Studio 3.334.0: 🧱 four more textures + ⟲ Refit (ext/imageeditdock/pcpuzzle.js) - from claude/IDEAS.md after Tim's "go next":
 * marble (white, grey veins), wood (warm grain), terracotta (orange-red clay), basalt (near black) - each its own colours, tileable, the
 * same seed = the same; and Refit (the cut laid over the layer's pixels again after it is moved - the pieces taken out stay out). The real
 * run: scripts/test-ie333400-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
check("textures: granite, sandstone, slate + marble, wood, terracotta, basalt, and a picture layer", JSON.stringify(Object.keys(P.TEXTURES)) === '["granite","sandstone","slate","marble","wood","terracotta","basalt","layer"]' && P.norm({ texture: "wood" }).texture === "wood");
const S = 64, T = {}; for (const k of ["marble", "wood", "terracotta", "basalt"]) T[k] = P.stoneTexture(k, S, S, 7);
const mean = (t) => { const m = [0, 0, 0]; for (let i = 0; i < S * S; i++) for (let k = 0; k < 3; k++) m[k] += t[i * 4 + k]; return m.map((v) => Math.round(v / (S * S))); };
const mm = mean(T.marble), mw = mean(T.wood), mt = mean(T.terracotta), mb = mean(T.basalt);
const minM = (() => { let lo = 255; for (let i = 0; i < S * S; i++) lo = Math.min(lo, T.marble[i * 4 + 1]); return lo; })();
check("marble is pale with dark veins, wood brown (red > green > blue), terracotta orange-red (red far above blue), basalt near black",
  mm.every((v) => v > 180) && minM < 150 && mw[0] > mw[1] && mw[1] > mw[2] && mw[0] < 200 && mt[0] > mt[2] + 80 && mt[0] > mt[1] + 50 && mb.every((v) => v < 90), { mm, minM, mw, mt, mb });
const colDiff = (t, a, c) => { let s = 0; for (let y = 0; y < S; y++) for (let k = 0; k < 3; k++) s += Math.abs(t[(y * S + a) * 4 + k] - t[(y * S + c) * 4 + k]); return s / S; };
const rowDiff = (t, a, c) => { let s = 0; for (let x = 0; x < S; x++) for (let k = 0; k < 3; k++) s += Math.abs(t[(a * S + x) * 4 + k] - t[(c * S + x) * 4 + k]); return s / S; };
const seam = Object.keys(T).map((k) => [k, colDiff(T[k], S - 1, 0), colDiff(T[k], S / 2 - 1, S / 2), rowDiff(T[k], S - 1, 0), rowDiff(T[k], S / 2 - 1, S / 2)]);
check("all four tile: across the wrap no rougher than across the middle", seam.every(([, a, b, c, e]) => a < b * 1.6 + 8 && c < e * 1.6 + 8), seam);
check("the same seed = the same texture", P.stoneTexture("wood", S, S, 7).every((v, i) => v === T.wood[i]));
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
check("⟲ Refit: the box measured again from the layer's own pixels (the cut laid over it, the pieces out stay out), one undo step, the busy pill; the bar lists every procedural texture",
  /function refit\(L0\)/.test(SRC) && /put\(L, \{ box \}, false, "🧩 refit the pieces"\)/.test(SRC) && /btn\("refit", "⟲ Refit"/.test(SRC) && /refit: "Fitting the pieces to the layer"/.test(SRC)
  && /Object\.keys\(TEXTURES\)\.filter\(\(k\) => k !== "layer"\)/.test(SRC) && /E\.puzzle = \{ busy, refit,/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
