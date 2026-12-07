#!/usr/bin/env node
/* bitGen Studio 3.225.0: a blend is ONE object (picked by its steps, moved / turned with its two ends and its path) and the
 * contour's centre can be dragged - pcblend.js (stepsBox, linkedIds, contourPixels' dx / dy) + the wiring in imageedit.js
 * (withLinked), pcdockers.js (boxOf, xformLayer) and pchandles.js (the preview). Tim (7 Dec): "are u able to fix the blend in
 * image-editor tools, allow the blend layers to be picked , moved or rotated,allow user to drag contour center in contour tool" */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcblend.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

// ---- a blend's box and what moves with it
const A = B.polyOf({ kind: "rect", x: 0, y: 0, w: 100, h: 100, fill: "#ff0000", fillOn: true, strokeOn: false }, 64);
const Bp = B.polyOf({ kind: "rect", x: 300, y: 50, w: 100, h: 100, fill: "#0000ff", fillOn: true, strokeOn: false }, 64);
const bx = B.stepsBox({ A, B: Bp, steps: 3, accel: 0 });
check("stepsBox: 3 steps between a square at 0,0 and one at 300,50 = from the first step (x 75) to the last (x 325), y 12.5 .. 137.5",
  bx && Math.abs(bx.x - 75) < 0.6 && Math.abs(bx.x + bx.w - 325) < 0.6 && Math.abs(bx.y - 12.5) < 0.6 && Math.abs(bx.y + bx.h - 137.5) < 0.6, bx);
check("stepsBox: no ends = null", B.stepsBox({ steps: 3 }) === null && B.stepsBox(null) === null);
check("linkedIds: a blend's two ends (+ its path); anything else none",
  JSON.stringify(B.linkedIds({ vblend: { a: 4, b: 7 } })) === "[4,7]" && JSON.stringify(B.linkedIds({ vblend: { a: 4, b: 7, path: 9 } })) === "[4,7,9]"
  && B.linkedIds({ shape: {} }).length === 0 && B.linkedIds(null).length === 0);

// ---- the contour's centre
const W = 60, H = 60, alpha = new Uint8Array(W * H);
for (let y = 10; y < 50; y++) for (let x = 10; x < 50; x++) alpha[y * W + x] = 255;          // a 40 x 40 square
const px = (r, x, y) => Array.from(r.data.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
const base = { dir: "inside", steps: 4, offset: 5, color: "#ffffff", from: "#000000" };
const r0 = B.contourPixels(alpha, W, H, base), rz = B.contourPixels(alpha, W, H, Object.assign({}, base, { dx: 0, dy: 0 }));
check("dx / dy 0 = exactly as before (3.97.0's rings)", Buffer.compare(Buffer.from(r0.data), Buffer.from(rz.data)) === 0);
const r1 = B.contourPixels(alpha, W, H, Object.assign({}, base, { dx: 8, dy: 0 }));
// unshifted: the innermost region (depth >= 19.5) is x 29..30; shifted 8 -> x 37..38; ring 4 = white
check("inside, the centre dragged 8 px right: the inner ring (white) moved 8 px - x 37 white, x 29 not",
  px(r1, 37, 30)[0] === 255 && px(r1, 29, 30)[0] < 255 && px(r0, 29, 30)[0] === 255, [px(r1, 37, 30), px(r1, 29, 30), px(r0, 29, 30)]);
let outside = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!alpha[y * W + x] && r1.data[(y * W + x) * 4 + 3]) outside++;
check("inside rings stay inside the shape (none painted outside it)", outside === 0, outside);
const o0 = B.contourPixels(alpha, W, H, { dir: "outside", steps: 2, offset: 3, color: "#ffffff", from: "#000000" });
const o1 = B.contourPixels(alpha, W, H, { dir: "outside", steps: 2, offset: 3, color: "#ffffff", from: "#000000", dx: 0, dy: 6 });
// outside, unshifted: the outer ring reaches y 55..56 below; shifted 6 down: to ~ y 56 + 6 = 62 (past the area) -> y 57..59 painted
check("outside, the centre dragged 6 px down: the rings lean down (y 58 painted below, y 2 above not; before: y 4 above painted)",
  px(o1, 30, 58)[3] === 255 && px(o1, 30, 4)[3] === 0 && px(o0, 30, 58)[3] === 0 && px(o0, 30, 5)[3] > 0, [px(o1, 30, 58), px(o1, 30, 4), px(o0, 30, 58), px(o0, 30, 5)]);
let inner = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (alpha[y * W + x] && o1.data[(y * W + x) * 4 + 3]) inner++;
check("outside rings leave the shape's own pixels to the content", inner === 0, inner);

// ---- the wiring
const ie = read("ext/imageeditdock/imageedit.js"), dk = read("ext/imageeditdock/pcdockers.js"), hd = read("ext/imageeditdock/pchandles.js"), bl = read("ext/imageeditdock/pcblend.js");
check("imageedit: withLinked (E.linkedLayers, each once, the linked first) used by the drag, the arrow keys and Align; a blend's own shift = refresh",
  /function withLinked\(list\)/.test(ie) && /all = withLinked\(d\.multi/.test(ie) && /const all = withLinked\((L\.type === "group"|spread\(tops\))/.test(ie)
  && /for \(const x of withLinked\(\[L\]\)\) shiftLayer/.test(ie) && /L\.type === "shape" && L\.vblend\) \{ if \(E\.blend && E\.blend\.refresh\) E\.blend\.refresh\(L, true\)/.test(ie) && /shiftMask, withLinked, layerAt/.test(ie));
check("pcdockers: boxOf asks E.blend.boxOf; xformLayer turns the linked layers once per step (the list), blends last, a blend leaf = refresh",
  /if \(L\.vblend && E\.blend && E\.blend\.boxOf\) return E\.blend\.boxOf\(L, boxOf\)/.test(dk) && /const doneIn = new WeakMap\(\)/.test(dk) && /first\.concat\(last\)/.test(dk)
  && /if \(L\.vblend\) \{ if \(E\.blend && E\.blend\.refresh\) E\.blend\.refresh\(L, true\); return; \}/.test(dk));
check("pchandles: the preview while turning shows the blend's ends too (leavesOf + linked)", /E\.linkedLayers \? \(E\.linkedLayers\(L\) \|\| \[\]\)\.concat\(\[L\]\)/.test(hd));
check("pcblend: E.linkedLayers, the box (steps + ends), refresh(L, force) bumps ver; the contour's ⌖ handle (centreOf, live, 'contour centre' step, ⌖ Re-centre)",
  /E\.linkedLayers = \(L\) => linkedIds\(L\)/.test(bl) && /function boxOf\(L, boxFn\)/.test(bl) && /function refresh\(L, force\)/.test(bl) && /L\.ver = \(L\.ver \|\| 0\) \+ 1/.test(bl)
  && /function centreOf\(L\)/.test(bl) && /E\.commitLive\("contour centre"\)/.test(bl) && /id="ctMid"/.test(bl) && /E\.blend = \{ (toBlendTool, )?create, separate, refresh, steps, boxOf, centreOf[ ,}]/.test(bl));   // 3.241.0: + toBlendTool first
check("contourCanvas reaches far enough for a shifted outside contour", /Math\.hypot\(\+c\.dx \|\| 0, \+c\.dy \|\| 0\)\) \+ 3/.test(bl));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
