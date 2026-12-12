#!/usr/bin/env node
/* bitGen Studio 3.331.0: 🪟 STAINED GLASS + the puzzle's busy pill / speed (ext/imageeditdock/pcpuzzle.js) - Tim: "puzzle layer works, but
 * it needs to show working while it is doing its work - at first it looked like it didn't work but it was just slow" and "we could use
 * the puzzle layer to do stained glass if we raise the cracks and made it have opacity, we could put it in a shape or selection?".
 * The look / lead / glass / tint values, a pane's jewel colour from the seed, the lead came as a raised rounded ridge (lit side, dark
 * side, an anti-aliased edge), the faster distance field still exact, the flat middle of a piece skipped, and the wiring (the busy pill
 * on every tool action, the distance field kept per cut, the lead clipped to the uncut layer, inside a selection, Filter ▸ 🪟 Stained
 * Glass…). The real run: scripts/test-ie333100-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const d0 = P.norm({}), n = P.norm({ look: "glass", lead: 99, glass: 0, tint: -3, leadColor: "grey" }), x = P.norm({ look: "mirror" });
check("looks: 🧩 pieces (the default) and 🪟 stained glass; lead 1..40 px (6), glass 5..100 % (75), tint 0..100 % (70), a bad lead colour = #3b3b3b",
  /^\["pieces","glass"/.test(JSON.stringify(Object.keys(P.LOOKS))) &&   /* 3.332.0: + 🧱 stone */ d0.look === "pieces" && d0.lead === 6 && d0.glass === 75 && d0.tint === 70 && n.look === "glass" && n.lead === 40 && n.glass === 5 && n.tint === 0 && n.leadColor === "#3b3b3b" && x.look === "pieces", [d0.look, n]);
const cols = Array.from({ length: 30 }, (_, i) => P.glassColor(5, i));
check("each pane's jewel colour: from the palette, the same seed = the same colours, several different ones", cols.every((c) => P.GLASS.includes(c)) && JSON.stringify(cols) === JSON.stringify(Array.from({ length: 30 }, (_, i) => P.glassColor(5, i))) && new Set(cols).size >= 6, cols.slice(0, 8));
const W = 31, H = 5, on = new Uint8Array(W * H); for (let y = 0; y < H; y++) on[y * W + 15] = 1;
const dist = P.distField(on, W, H, 43), L = P.leadRGBA(dist, W, H, { lead: 10, leadColor: "#808080", light: 180 }), at = (x) => Array.from(L.slice((2 * W + x) * 4, (2 * W + x) * 4 + 4));
check("the lead came: solid on the cut line and across its width (10 px = 5 each side), gone past it, its edge anti-aliased", at(15)[3] === 255 && at(12)[3] === 255 && at(18)[3] === 255 && at(25)[3] === 0 && at(5)[3] === 0 && at(20)[3] > 0 && at(20)[3] < 255, [at(15), at(20), at(25)]);
check("...raised and rounded: lit from the left, its left slope brighter than its right slope", at(12)[0] > at(18)[0] + 30, [at(12), at(18)]);
const W2 = 64, H2 = 48, on2 = new Uint8Array(W2 * H2); for (let i = 0; i < W2 * H2; i += 97) on2[i] = 1;
const ref = (() => { const BIG = 1e9, d = new Float32Array(W2 * H2); for (let i = 0; i < W2 * H2; i++) d[i] = on2[i] ? 0 : BIG; for (let y = 0; y < H2; y++) for (let x2 = 0; x2 < W2; x2++) { const i = y * W2 + x2; let v = d[i]; if (!v) continue; if (x2 > 0) v = Math.min(v, d[i - 1] + 3); if (y > 0) { v = Math.min(v, d[i - W2] + 3); if (x2 > 0) v = Math.min(v, d[i - W2 - 1] + 4); if (x2 < W2 - 1) v = Math.min(v, d[i - W2 + 1] + 4); } d[i] = v; }
  for (let y = H2 - 1; y >= 0; y--) for (let x2 = W2 - 1; x2 >= 0; x2--) { const i = y * W2 + x2; let v = d[i]; if (!v) continue; if (x2 < W2 - 1) v = Math.min(v, d[i + 1] + 3); if (y < H2 - 1) { v = Math.min(v, d[i + W2] + 3); if (x2 < W2 - 1) v = Math.min(v, d[i + W2 + 1] + 4); if (x2 > 0) v = Math.min(v, d[i + W2 - 1] + 4); } d[i] = v; } return Array.from(d, (v) => Math.min(20, v / 3)); })();
const fast = Array.from(P.distField(on2, W2, H2, 20));
check("the faster distance field gives exactly the old one's distances", fast.every((v, i) => Math.abs(v - ref[i]) < 1e-5));
const far = P.reliefRGBA(P.distField(on, W, H, 43), W, H, { depth: 80, fillet: 4, light: 180 });
check("the flat middle of a piece is skipped (nothing drawn past the fillet), the rounded edge still shaded", far[(2 * W + 2) * 4 + 3] === 0 && far[(2 * W + 17) * 4 + 3] > 0);
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8"), DOC = fs.readFileSync(path.join(IE, "pcdoc.js"), "utf8");
check("the busy pill (H3Busy.heavy, painted first) on every tool action: a click on a layer / a piece, a recut, 🎲, Remove N, Put back, pieces to layers, cut lines, the Look, Filter",
  /function busy\(words, fn\)/.test(SRC) && /H\.heavy\("🧩 " \+ words/.test(SRC) && /busy\("(Cutting|Making a new FX layer over) \\"" \+ L\.name/.test(SRC) /* 3.352.0: always an FX layer */ && /Taking the piece out", \(\) => toggle/.test(SRC) && /busy\("Cutting the pieces", \(\) => recut/.test(SRC)
  && /random: "Taking pieces out", back: "Putting the pieces back", (refit: "Fitting the pieces to the layer", )?layers: "Making a layer per piece", cut: "Drawing the cut lines"/.test(SRC) && /busy\(\{ glass: "Leading the glass"/.test(SRC));
check("the distance field kept per cut (Depth / Fillet / Light° / Lead only redo the shading); the overlay drawn over the puzzle's box only",
  /distCache\.get\(dkey\)/.test(SRC) && /distField\(on, w, h, 43\)/.test(SRC) && /const t = env\.newCanvas\(r\.c\.width, r\.c\.height\)/.test(SRC));
check("🪟 in pcdoc.styled: the uncut layer kept (pzSrc) so the lead stays round a pane taken out; panes tinted (source-atop) and see-through (glass %)",
  DOC.indexOf("const pzSrc = content;") > 0 && DOC.indexOf("const pzSrc = content;") < DOC.indexOf("PZ.cutContent(") && /PZ\.drawRelief\(env, L, content, pz, W, H, g, pzSrc\)/.test(DOC)
  && /g\.fillStyle = glassColor\(o\.seed, pc\.id\)/.test(SRC) && /tg\.globalAlpha = o\.glass \/ 100/.test(SRC) && /o\.look === "glass" && src \? src : content/.test(SRC));
check("inside a selection / a shape: a new layer cut to the selection gets it (one undo step); Filter ▸ 🪟 Stained Glass… (broken tiles for glass shapes); the bar's Look, Lead, Glass, Tint",
  /function inSelection\(L, sc\)/.test(SRC) && /const sc = S\.sel && E\.selCanvas \? E\.selCanvas\(\) : null;/.test(SRC) && /addCmd\("flt\.glass", "🪟 Stained Glass…"/.test(SRC)
  && /data-pzl=/.test(SRC) && /rng\("lead", "Lead"/.test(SRC) && /rng\("glass", "Glass"/.test(SRC) && /rng\("tint", "Tint"/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
