#!/usr/bin/env node
/* bitGen Studio 3.83.0: Vanishing Point ⎘ the stamp round the folds with Heal, 🖌 the brush in perspective (pcvanish.js
 * eachInDab, foldStampDab, maskDab, paintOver) + the wiring. Tim: "ok, lets continue with the vp catchup" -
 * claude/VP-CATCHUP-PLAN.md release 2. */
"use strict";
const fs = require("fs"), path = require("path");
global.PCMesh = require("../ext/imageeditdock/pcmesh.js");
const V = require("../ext/imageeditdock/pcvanish.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const W = 220, H = 120;
const img = (f) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set(f(x, y), (y * W + x) * 4); return d; };
const at = (d, x, y) => Array.from(d.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
const flat = V.planeOf([[0, 0], [W, 0], [W, H], [0, H]]), P1 = V.piecesOf([{ pl: flat, f: (x) => x }]);
let n = 0; V.eachInDab(P1, [60, 60], 20, W, H, () => { n++; });
check("eachInDab straight on: a round dab - about π R² pixels", Math.abs(n - Math.PI * 400) < 40, n);
const per = V.planeOf([[0, 0], [W, 30], [W, 90], [0, H]]), PP = V.piecesOf([{ pl: per, f: (x) => x }]);
let near = 0, far = 0; V.eachInDab(PP, [30, per.H / 2], 15, W, H, () => { near++; }); V.eachInDab(PP, [per.W - 30, per.H / 2], 15, W, H, () => { far++; });
check("...in perspective: the same dab further away covers less of the picture (an ellipse, smaller)", far < near * 0.75, { near, far });
const src = img((x, y) => (x >= 20 && x < 40 && y >= 50 && y < 70 ? [255, 0, 0, 255] : [255, 255, 255, 255]));
const dst = new Uint8ClampedArray(W * H * 4);
V.foldStampDab(dst, src, W, H, { pcs: P1, sPcs: P1, c: [130, 60], aD: [130, 60], aS: [30, 60], R: 20, hardness: 1, opacity: 1 });
check("foldStampDab: the red square copied 100 px right (laid over the empty stamp layer)", at(dst, 130, 60).join() === "255,0,0,255" && at(dst, 145, 60)[1] === 255 && at(dst, 175, 60)[3] === 0, [at(dst, 130, 60), at(dst, 145, 60)]);
// round a corner: A (left) and B (right) joined along x = 100
const A = { q: [[0, 0], [100, 0], [100, 100], [0, 100]] }, B = { q: [[100, 0], [200, 15], [200, 85], [100, 100]] };
const plA = V.planeOf(A.q), plB = V.planeOf(B.q), PF = V.piecesOf([{ pl: plA, f: (x) => x }, { pl: plB, f: V.foldT(plA, plB, V.sharedEdge(A, B)) }]);
const d2 = new Uint8ClampedArray(W * H * 4), src2 = img(() => [0, 0, 255, 255]);
const bx = V.foldStampDab(d2, src2, W, H, { pcs: PF, sPcs: PF, c: [100, 50], aD: [100, 50], aS: [40, 50], R: 20, hardness: 1, opacity: 1 });
let onA = 0, onB = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(d2, x, y)[3] > 200) { if (x < 100) onA++; else onB++; }
check("a stamp dab on the fold goes ROUND it - on both planes (no longer kept to the plane it began on)", onA > 400 && onB > 300 && bx.x0 < 90 && bx.x1 > 110, { onA, onB });
const pure = new Uint8ClampedArray(W * H * 4), mask = new Uint8Array(W * H), d3 = new Uint8ClampedArray(W * H * 4);
V.foldStampDab(d3, src, W, H, { pcs: P1, sPcs: P1, c: [130, 60], aD: [130, 60], aS: [30, 60], R: 20, hardness: 0.5, opacity: 0.8, pure, mask });
check("Heal's record: the copy ALONE in a ring 1.3 R wide (past where the dab paints), the weights to 0.8 × 255", at(pure, 130 + 24, 60)[3] === 255 && mask[60 * W + 130 + 24] === 0 && mask[60 * W + 130] === 204 && at(d3, 130 + 24, 60)[3] === 0, { ring: at(pure, 154, 60), m: mask[60 * W + 130] });
const m = new Uint8Array(W * H); V.maskDab(m, W, H, { pcs: P1, c: [60, 60], R: 15, hardness: 1 }); V.maskDab(m, W, H, { pcs: P1, c: [64, 60], R: 15, hardness: 1 });
check("maskDab: overlapping dabs keep the most (255), not more", m[60 * W + 62] === 255 && Math.max(...m) === 255);
const base = img(() => [255, 255, 255, 255]), po = V.paintOver(base, m, W, { x0: 50, y0: 50, x1: 70, y1: 70 }, [0, 0, 255], 0.5);
const pp = Array.from(po.slice(((10) * 20 + 10) * 4, ((10) * 20 + 10) * 4 + 4));
check("paintOver: the stroke's colour at its opacity over what was there (blue 50 % on white)", pp.join() === "128,128,255,255", pp);
const s = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcvanish.js"), "utf8");
check("🖌 Brush is a mode; the stamp's Heal (Off / On / Luminance) on the bar; a brush colour", /\["brush", "🖌 Brush"/.test(s) && /id="vpSHeal"/.test(s) && /id="vpBCol"/.test(s));
check("a stroke follows the pointer round the folds (onItemPlane on the plane it began on), one undo step", /const c = onItemPlane\(\{ pl: st\.pl \}, x, y\)/.test(s) && /V\.hist\.push\(base\)/.test(s) && !/a stroke stays on the plane it began on/.test(s));
check("on letting go: Heal = poisson(the picture before, the copy alone) (+ Luminance), with the waiting pill", /Rt\.poisson\(st\.vis0, st\.pure, m, w, h/.test(s) && /healLum\(st\.pure, hd, m, w, b\)/.test(s) && /"Vanishing Point: healing"/.test(s));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
