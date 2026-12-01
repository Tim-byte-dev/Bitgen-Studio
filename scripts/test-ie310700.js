#!/usr/bin/env node
/* bitGen Studio 3.107.0: ✨ Vector From Words (pctrace.js) - the words for the image model per kind, where the pictures go on
 * the page, and the soft edges left out of a trace's palette (prune). Tim: "next" (CORELDRAW-GAP Round D item 2). */
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../ext/imageeditdock/pctrace.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const lg = T.wordsPrompt("  a fox head for a coffee shop. ", "logo");
check("wordsPrompt: the user's words first (tidied), then the logo words: flat colours, plain white background", /^a fox head for a coffee shop\. A simple logo mark, flat vector art/.test(lg.prompt) && /plain white background/.test(lg.prompt) && lg.mode === "colour" && lg.colors === 6, lg);
check("wordsPrompt: what not to draw - photo, gradient, shading, texture, text, watermark", ["photo", "gradient", "shading", "texture", "text", "watermark"].every((w) => lg.negative.includes(w)), lg.negative);
const ln = T.wordsPrompt("a mountain road", "line"), si = T.wordsPrompt("a cat", "silhouette");
check("wordsPrompt: Line drawing = black line art, traced as centrelines; Silhouette = solid black, traced as an outline", /black line art/.test(ln.prompt) && ln.mode === "centre" && /fill/.test(ln.negative) && /silhouette/.test(si.prompt) && si.mode === "outline", { ln, si });
check("wordsPrompt: no words = null; an unknown kind = a logo", T.wordsPrompt("   ", "logo") === null && T.wordsPrompt("x", "nope").mode === "colour");
check("KINDS: logo, icon, illustration, line, silhouette; colour kinds have a colour count", Object.keys(T.KINDS).join() === "logo,icon,illustration,line,silhouette" && T.KINDS.icon.colors && T.KINDS.illustration.colors > T.KINDS.logo.colors);
check("SHAPES: about a megapixel, multiples of 16", Object.values(T.SHAPES).every(([w, h]) => w % 16 === 0 && h % 16 === 0 && w * h > 0.9e6 && w * h < 1.1e6));
const a = T.placeOn(1024, 1024, 800, 500, 0.8);
check("placeOn: fitted inside 80 % of the page and centred", Math.abs(a.s - 400 / 1024) < 1e-9 && Math.abs(a.x - 200) < 1e-9 && Math.abs(a.y - 50) < 1e-9, a);
const l = T.placeOn(512, 512, 1200, 600, 0.8, 0, 2), r = T.placeOn(512, 512, 1200, 600, 0.8, 1, 2);
check("placeOn: two side by side - each centred in its half", l.x + 512 * l.s <= 600 && r.x >= 600 && Math.abs(l.y - r.y) < 1e-9, { l, r });
check("placeOn: fill 1 = the picture fills the page exactly (a page made for it)", (() => { const f = T.placeOn(512, 512, 512, 512, 1); return f.s === 1 && f.x === 0 && f.y === 0; })());
/* soft edges: a green triangle on white, anti-aliased (16 samples a pixel) */
const W = 256, H = 256, px = new Uint8ClampedArray(W * H * 4);
const ins = (x, y) => { const s = (ax, ay, bx, by) => (bx - ax) * (y - ay) - (by - ay) * (x - ax); const p = s(128, 30, 225, 220), q = s(225, 220, 31, 220), u = s(31, 220, 128, 30); return (p >= 0 && q >= 0 && u >= 0) || (p <= 0 && q <= 0 && u <= 0); };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let n = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (ins(x + (i + 0.5) / 4, y + (j + 0.5) / 4)) n++; const t = n / 16, k = (y * W + x) * 4; px[k] = 255 + (42 - 255) * t; px[k + 1] = 255 + (154 - 255) * t; px[k + 2] = 255 + (58 - 255) * t; px[k + 3] = 255; }
const raw = T.traceColour(px, W, H, { colors: 6, dropWhite: true, prune: false }), cut = T.traceColour(px, W, H, { colors: 6, dropWhite: true });
check("prune: 6 colours asked of a one-colour triangle - without it the soft edge makes pale rings; with it one green shape", raw.length >= 3 && cut.length === 1 && cut[0].color === "#2a9a3a", { raw: raw.map((s) => s.color), cut: cut.map((s) => s.color) });
/* a small colour that is NOT a blend stays: a blue dot inside a red disc */
const P2 = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, d = Math.hypot(x - 128, y - 128), c = Math.hypot(x - 128, y - 70) < 12 ? [30, 60, 200] : d < 100 ? [220, 50, 40] : [255, 255, 255]; P2[k] = c[0]; P2[k + 1] = c[1]; P2[k + 2] = c[2]; P2[k + 3] = 255; }
const dot = T.traceColour(P2, W, H, { colors: 4, dropWhite: true });
check("prune: a small colour of its own (a blue dot, ~0.7 % of the picture) is kept", dot.some((s) => s.color === "#1e3cc8"), dot.map((s) => [s.color, s.area]));
check("prune: pal + labels -> the palette without the blends (pure)", (() => { const pal = [[255, 255, 255], [0, 0, 0], [128, 128, 128]], lab = new Uint8Array(1000); lab.fill(0, 0, 600); lab.fill(1, 600, 990); lab.fill(2, 990); return T.prune(pal, lab).length === 2; })());
const sc = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pctrace.js"), "utf8");
check("editor: Layer ▸ ✨ Vector From Words…; the prompt docker's style (#styleSel) through /api/genimage; the busy pill follows the job", /"layer\.tracewords", "✨ Vector From Words…"/.test(sc) && /getElementById\("styleSel"\)/.test(sc) && /"\/api\/genimage"/.test(sc) && /B\.jobWait\(id\)/.test(sc) && /B\.jobEnd\(id\)/.test(sc));
check("editor: the dialog (words, kind, colours, shape, how many, keep the picture, thumbnails to pick), Stop cancels the job", ["t2vText", "t2vKind", "t2vColors", "t2vShape", "t2vCount", "t2vKeep", "t2vPicks", "t2vGo"].every((id) => sc.includes('id="' + id + '"')) && /\/cancel", \{ method: "POST" \}/.test(sc));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
