#!/usr/bin/env node
/* bitGen Studio 3.294.0: 🌳 the dappled light's spots from a TREE LAYER'S OWN GAPS (pcdapple gapsOf / boxOf / spots(…, G)) and the layers
 * in front HIDING the spots, shade and shafts - and the window beam (pclights frontHide, treeGaps, apply / beamIn's hide).
 * Tim: "can u do this taking the spots from a tree layer's own bright gaps. Also, layers in front don't hide the spots or shafts". */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const DP = require(path.join(ROOT, "ext", "imageeditdock", "pcdapple.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
/** a 200 x 160 layer: leaves (dark green, opaque) in a 160 x 120 box at (20, 20); its LEFT half has round holes (transparent), its
 *  right half is solid; bright = a patch of bright sky seen through the leaves (opaque, light) instead of holes */
function tree(bright) {
  const w = 200, h = 160, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 20; y < 140; y++) for (let x = 20; x < 180; x++) {
    const q = (y * w + x) * 4, gap = x < 100 && ((x - 20) % 16 < 7) && ((y - 20) % 16 < 7);
    if (gap && !bright) continue;
    if (gap) { d[q] = 235; d[q + 1] = 240; d[q + 2] = 250; d[q + 3] = 255; } else { d[q] = 30; d[q + 1] = 70; d[q + 2] = 25; d[q + 3] = 255; }
  }
  return { d, w, h };
}
const T = tree(false), G = DP.gapsOf(T.d, T.w, T.h);
check("gapsOf: the leaves' box on a ≤ 96 grid (160 x 120 -> 96 x 72)", G && G.w === 96 && G.h === 72, G && [G.w, G.h]);
const half = (G, left) => { let s = 0, n = 0; for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) if ((i < G.w / 2) === left) { s += G.data[j * G.w + i]; n++; } return s / n; };
check("… the holes in the left half are gaps (light gets through - the holes are a fifth of it), the solid right half has none", half(G, true) > 30 && half(G, false) < 2, [half(G, true), half(G, false)]);
const Gb = DP.gapsOf(tree(true).d, 200, 160);
check("… a BRIGHT patch seen through the leaves (sky) counts as a gap too, the dark leaves do not", half(Gb, true) > 30 && half(Gb, false) < 2, [half(Gb, true), half(Gb, false)]);
check("… no leaves at all (an empty layer) = null", DP.gapsOf(new Uint8ClampedArray(40 * 30 * 4), 40, 30) === null);
// the region: the bottom 40 % of a 100 x 100 mask (the ground under the tree)
const M = { w: 100, h: 100, data: new Uint8Array(100 * 100) }; for (let y = 60; y < 100; y++) for (let x = 0; x < 100; x++) M.data[y * 100 + x] = 255;
check("boxOf: the region's box in shares", JSON.stringify(DP.boxOf(M)) === JSON.stringify([0, 1, 0.6, 1]), DP.boxOf(M));
const S0 = DP.spots(M, 300, "t1"), SG = DP.spots(M, 300, "t1", G);
check("spots without leaves: over the whole region (both halves)", S0.filter((s) => s.x < 0.5).length > 100 && S0.filter((s) => s.x >= 0.5).length > 100, [S0.filter((s) => s.x < 0.5).length]);
check("spots WITH the tree's gaps laid over the region: all in the left half (where its leaves have holes), still in the region", SG.length === 300 && SG.every((s) => s.x < 0.5 && s.y >= 0.6), { n: SG.length, right: SG.filter((s) => s.x >= 0.5).length });
const G0 = { w: 4, h: 4, data: new Uint8Array(16) };
check("… a tree with no gaps (solid leaves) lets no spots through", DP.spots(M, 100, "t2", G0).length === 0);
check("… the same spots each time", JSON.stringify(SG) === JSON.stringify(DP.spots(M, 300, "t1", G)));
// ---- the wiring
const LS = read("ext/imageeditdock/pclights.js"), D2 = read("ext/imageeditdock/pcdapple.js");
check("pclights: frontHide (all the layers in front's alpha) made once per render when there is a 🌳 region or a room; passed to beamIn and dappleIn",
  /function frontHide\(fronts, W, H\)/.test(LS) && /const HID = \(P\.dapples && P\.dapples\.length\) \|\| roomOf\(P\) \? frontHide\(fronts, W, H\) : null;/.test(LS) && /C\.beams = beamIn\(px, P, opts, W, H, HID\);/.test(LS) && /C\.dapples = dappleIn\(px, P, opts, W, H, HID, fronts\);/.test(LS));
check("… the beam's screen blend skips what is in front (x (1 - hide)); pcdapple's shade and spots too", /const h = hide \? 1 - hide\[i >> 2\] \/ 255 : 1; if \(!h\) continue;/.test(LS) && /f = 1 - shade \* m \* \(hide \? 1 - hide\[j\] \/ 255 : 1\)/.test(D2) && /const h = hide \? 1 - hide\[i >> 2\] \/ 255 : 1; if \(!h\) continue;/.test(D2));
check("… 🍃 Leaves on the bar (the picture's layers) -> q.tree; treeGaps from its picture in front or its own canvas, cached by a hash of a small copy; in the cache key",
  /data-lt="dapTree"/.test(LS) && /if \(k === "dapTree"\) \{ el\.onchange = \(\) => dapSet\("tree", el\.value \|\| null\); return; \}/.test(LS) && /function treeGaps\(id, fronts, W, H\)/.test(LS) && /const G = q\.tree \? treeGaps\(q\.tree, fronts, W, H\) : null;/.test(LS) && /\[q\.id, q\.tree \|\| 0, q\.strength,/.test(LS));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
