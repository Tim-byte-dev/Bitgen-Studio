#!/usr/bin/env node
/* bitGen Studio 3.89.0: Match Font (pcmatchfont.js otsu, inkOf, bbox, norm, resizeTo, blur, similarity, features,
 * featureSimilarity, rank) + the wiring. Tim: "continue with catchup please" - IMAGE-EDITOR-GAP Round 4 item 16. */
"use strict";
const fs = require("fs"), path = require("path");
const M = require("../ext/imageeditdock/pcmatchfont.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const W = 120, H = 40;
const pic = (inkFn, ink, paper) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set(inkFn(x, y) ? ink.concat(255) : paper.concat(255), (y * W + x) * 4); return d; };
// "bars": three upright strokes, or slanted ones, thin or thick
const bars = (thick, slant) => (x, y) => { for (const c of [20, 55, 90]) { const cx = c + slant * (20 - y); if (y >= 8 && y < 32 && Math.abs(x - cx) < thick) return true; } return false; };
check("otsu: the threshold between two tones", (() => { const t = M.otsu(Uint8Array.from([...Array(50).fill(30), ...Array(150).fill(220)])); return t >= 30 && t < 220; })());
const dk = M.inkOf(pic(bars(3, 0), [20, 30, 160], [240, 240, 235]), W, H), lt = M.inkOf(pic(bars(3, 0), [250, 250, 250], [10, 10, 10]), W, H);
check("inkOf: dark text on light paper - the ink found, its colour", dk.dark && dk.color[2] > 140 && dk.color[0] < 40 && dk.n > 300, dk.color);
check("...light text on dark: the ink is the light (the smaller tone)", !lt.dark && lt.color[0] > 240);
const b = M.bbox(dk.mask, W, H), n = M.norm(dk.mask, W, H, b, 32);
check("bbox / norm: the ink's box made 32 px high, its shape kept", b.y0 === 8 && b.y1 === 32 && n.H === 32 && Math.abs(n.W - Math.round((b.x1 - b.x0) * 32 / 24)) <= 1, { b, W: n.W });
const N = (f) => { const i = M.inkOf(pic(f, [0, 0, 0], [255, 255, 255]), W, H); return M.norm(i.mask, W, H, M.bbox(i.mask, W, H), 32); };
const a = N(bars(3, 0)), same = N(bars(3, 0)), thick = N(bars(6, 0)), slanted = N(bars(3, 0.6));
check("similarity: the same = 1; thicker strokes and a slant are less alike", Math.abs(M.similarity(a, same) - 1) < 1e-6 && M.similarity(a, thick) < 0.95 && M.similarity(a, slanted) < M.similarity(a, same), { thick: M.similarity(a, thick), slanted: M.similarity(a, slanted) });
const wide = { d: new Float32Array(a.W * 2 * 32).fill(0.3), W: a.W * 2, H: 32 };
check("...a much wider drawing of the same words costs", M.similarity(a, wide) < 0.3, M.similarity(a, wide));
const fa = M.features(a), ft = M.features(thick), fs2 = M.features(slanted);
check("features: thicker strokes weigh more, the slant is seen (upright ≈ 0)", ft.stroke > fa.stroke * 1.4 && Math.abs(fa.slant) < 0.05 && fs2.slant > 0.3, { fa, ft, fs2 });
const r = M.rank(a, [{ name: "Thick", n: thick }, { name: "Same", n: same }, { name: "Slanted", n: slanted }], true), r2 = M.rank(a, [{ name: "Thick", n: thick }, { name: "Same", n: same }, { name: "Slanted", n: slanted }], false);
check("rank (by shape and by look): the same comes first", r[0].name === "Same" && r2[0].name === "Same", { r: r.map((x) => x.name), r2: r2.map((x) => x.name) });
const cm = M.inkOf(pic(bars(3, 0), [0, 0, 0], [255, 255, 255]), W, H), comps = M.components(cm.mask, W, H, 0.3);
check("components: the three strokes are three letters, left to right", comps.length === 3 && comps[0].x0 < comps[1].x0 && comps[1].x0 < comps[2].x0, comps);
const q1 = M.square(cm.mask, W, H, comps[0]), q2 = M.square(cm.mask, W, H, comps[1]), tk = M.inkOf(pic(bars(6, 0), [0, 0, 0], [255, 255, 255]), W, H), qt = M.square(tk.mask, W, H, M.components(tk.mask, W, H, 0.3)[0]);
check("glyphSim / lettersScore: the same letter = 1, a thicker one less; a font with the letter scores higher", Math.abs(M.glyphSim(q1, q2) - 1) < 1e-6 && M.glyphSim(q1, qt) < 0.9 && M.lettersScore([q1, q2], [qt, q2]) > M.lettersScore([q1, q2], [qt]), { thick: M.glyphSim(q1, qt) });
const s = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcmatchfont.js"), "utf8"), IE = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/imageedit.js"), "utf8");
check("Layer ▸ Type: ✨ Match Font… (installed after Data Sets); the fonts from /api/fonts (a file loaded when the page cannot draw it by name)", /addCmd\("type\.matchfont", "Type: ✨ Match Font…"/.test(s) && /PCMatchFont\.install\(E\)/.test(IE) && /fetch\("\/api\/fonts"\)/.test(s) && /new root\.FontFace\(name, `url\(\/api\/fonts\/file/.test(s));
check("the waiting pill while matching; ✔ Use it: the active text takes the font, else a new text (the words, the ink's colour, the size)", /H3Busy\.heavy\("Matching fonts", work\)/.test(s) && /x\.text\.font = r\.name/.test(s) && /color: hex, x: T\.box\.x0/.test(s));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
