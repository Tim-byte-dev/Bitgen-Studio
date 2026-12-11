#!/usr/bin/env node
/* bitGen Studio 3.330.0: 🧩 PHOTO MOSAIC PIECES (ext/imageeditdock/pcmosaic.js + pcpuzzle.js) - Tim: "when user chooses a photo mosaic add
 * an option to make the photos into puzzle pieces" ... "so we could even have a broken tile mosaic". clean() keeps Pieces / Knob / Depth /
 * Fillet sane, coverCrop (a square picture cut to a piece's box), the jigsaw engine over the mosaic's own grid (one piece per cell, the
 * same reading order), and the wiring (each picture covers its whole piece and is clipped to it, the shading per piece, the busy pill,
 * still nothing fetched). The real run: scripts/test-ie333000-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const M = require(path.join(IE, "pcmosaic.js")), P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
check("Pieces: none (plain tiles), classic, square knobs, wonky, broken tiles", JSON.stringify(Object.keys(M.CUTS)) === '["none","classic","square","wonky","broken"]');
const d = M.clean({}), c = M.clean({ cut: "hex", knob: 99, depth: -4, fillet: 400 }), k = M.clean({ cut: "broken", knob: 30, depth: 60, fillet: 8 });
check("clean: plain tiles by default (depth 40, fillet 4, knob 22); an unknown cut = none, knob 5..40, depth 0..100, fillet 0..40",
  d.cut === "none" && d.depth === 40 && d.fillet === 4 && d.knob === 22 && c.cut === "none" && c.knob === 40 && c.depth === 0 && c.fillet === 40 && k.cut === "broken" && k.knob === 30 && k.depth === 60 && k.fillet === 8, [d, c, k]);
const a = M.coverCrop(128, 200, 100), b = M.coverCrop(128, 50, 100), s = M.coverCrop(128, 70, 70);
check("coverCrop: a square picture cut to the piece's box shape, from its middle (wide, tall, square)",
  a.w === 128 && a.h === 64 && a.y === 32 && b.h === 128 && b.w === 64 && b.x === 32 && s.w === 128 && s.h === 128 && s.x === 0, [a, b, s]);
const G = M.grid(600, 400, 6, "square"), gen = P.generate({ style: "classic", rows: G.rows, cols: G.cols, seed: 1, knob: 22, box: [0, 0, 1800, 1200] });
check("the engine over the mosaic's grid (6 x 4 at 3x): one piece per cell, in the cells' reading order (r * cols + c), each piece reaching past its cell (the knobs)",
  gen.pieces.length === 24 && gen.pieces.every((p, i) => p.r * G.cols + p.c === i) && gen.pieces.some((p) => p.bb[2] - p.bb[0] > 300 * 1.1), gen.pieces.length);
const SRC = fs.readFileSync(path.join(IE, "pcmosaic.js"), "utf8"), PZ = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
check("the page: the engine cut over the grid; each picture covers its whole piece (coverCrop to its box) and is clipped to it (destination-in its path); the picture under the pieces; Gap = the inside cut lines",
  /PZ\.generate\(\{ style: o\.cut, rows: G\.rows, cols: G\.cols/.test(SRC) && /coverCrop\(TS, w, h\)/.test(SRC) && /pg\.globalCompositeOperation = "destination-in"; pg\.translate\(-x0, -y0\); pg\.fill\(PZ\.path2d\(pc\.segs\)\)/.test(SRC)
  && /g\.drawImage\(src, 0, 0, os\.w, os\.h\);\s+\/\/ under the pieces/.test(SRC) && /if \(e\.border\) continue;/.test(SRC));
check("Depth / Fillet worked out piece by piece (pcpuzzle.js pieceRelief, exported with path2d); the busy pill while the pieces are cut; the dialog's Pieces / Knob / Depth / Fillet; still nothing fetched",
  /PZ\.pieceRelief\(E\.newCanvas, pc\.segs, x0, y0, w, h/.test(SRC) && /function pieceRelief\(newCanvas, segs, x0, y0, w, h, o\)/.test(PZ) && /path2d, pieceRelief \}\)/.test(PZ) && /H3Busy\.heavy\("Cutting the mosaic's pieces"/.test(SRC)
  && /id="moCut"/.test(SRC) && /id="moKnob"/.test(SRC) && /id="moDepth"/.test(SRC) && /id="moFillet"/.test(SRC) && !/fetch\(/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
