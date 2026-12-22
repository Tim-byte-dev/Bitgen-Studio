#!/usr/bin/env node
/* bitGen Studio 3.513.0 - the image editor's audit, the maths: transparent is not black (wand / bucket / magic eraser); a soft selection grown / shrunk stays soft */
"use strict";
const path = require("path"), X = require(path.join(__dirname, "..", "ext", "imageeditdock", "imageedit.js")), P = X.P || X.pure || X;
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got)); } };
const W = 20, H = 20, px = new Uint8ClampedArray(W * H * 4), set = (x, y, c) => px.set(c, (y * W + x) * 4), sum = (m) => m.reduce((a, v) => a + (v ? 1 : 0), 0);
for (let i = 5; i <= 14; i++) { set(i, 5, [0, 0, 0, 255]); set(i, 14, [0, 0, 0, 255]); set(5, i, [0, 0, 0, 255]); set(14, i, [0, 0, 0, 255]); }
let m = P.wand(px, W, H, 10, 10, 32, true); check("inside a black outline on a transparent layer: only the inside (8 x 8)", sum(m) === 64, sum(m));
m = P.wand(px, W, H, 5, 5, 32, true); check("on the line: the line only", sum(m) === 36, sum(m));
m = P.wand(px, W, H, 0, 0, 32, false); check("every transparent pixel, not contiguous: all but the line", sum(m) === W * H - 36, sum(m));
const op = new Uint8ClampedArray(W * H * 4).fill(255); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) op.set(x < 10 ? [100, 100, 100, 255] : [120, 100, 100, 255], (y * W + x) * 4);
check("a solid picture as before: tolerance 10 stops at the edge, 25 does not", sum(P.wand(op, W, H, 2, 2, 10, true)) === 200 && sum(P.wand(op, W, H, 2, 2, 25, true)) === 400);
const hard = P.rectMask(5, 5, 12, 12, W, H), soft = P.feather(hard, W, H, 6), same = (a, b) => a.every((v, i) => v === b[i]);
check("a hard selection grows and shrinks exactly as before", [1, 3, -1, -3].every((r) => same(P.morphSoft(hard, W, H, r), P.morph(hard, W, H, r))));
const g = P.morphSoft(soft, W, H, 2), s = P.morphSoft(soft, W, H, -2), brute = (r) => { const o = new Uint8Array(W * H), R = Math.abs(r); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = r > 0 ? 0 : 255; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = x + i < 0 || y + j < 0 || x + i >= W || y + j >= H ? 0 : soft[(y + j) * W + x + i]; v = r > 0 ? Math.max(v, a) : Math.min(v, a); } o[y * W + x] = v; } return o; };
check("a soft one stays soft: the largest / smallest value around (checked the slow way)", same(g, brute(2)) && same(s, brute(-2)) && g.some((v) => v > 0 && v < 255), [Array.from(g.slice(200, 220)), Array.from(brute(2).slice(200, 220))]);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
