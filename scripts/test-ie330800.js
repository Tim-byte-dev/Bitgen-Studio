#!/usr/bin/env node
/* bitGen Studio 3.308.0: 🪞 THE REFLECTION TOOL MEASURES THE OBJECT ITSELF (ext/imageeditdock/pcreflect.js) - Tim: "clicking on a text,
 * shape, object or layer will make that object the one to apply the tool to. the starting point will be where the user clicks first -
 * for alignment calculations don't use the handles or bounding box measurements, use the actual shapes, text, object or layer
 * measurements": exactBox (every pixel), floorOf (a text's baseline - most columns end there - not its descenders), anchorOf (the
 * first click = styles.reflection.at, from the object's left edge / floor), norm keeps at; the page's pickAt / measOf / fromPoint wiring.
 * The real run: scripts/test-ie330800-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), R = require(path.join(ROOT, "ext", "imageeditdock", "pcreflect.js"));
const SRC = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcreflect.js"), "utf8"), DC = fs.readFileSync(path.join(ROOT, "ext", "imageeditdock", "pcdoc.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const W = 60, H = 40, img = () => new Uint8ClampedArray(W * H * 4);
const ink = (d, x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d[(y * W + x) * 4 + 3] = 255; };
// "a box": one pixel at an odd place - the old every-2nd-pixel look missed it
let d = img(); ink(d, 11, 7, 30, 21); d[(25 * W + 13) * 4 + 3] = 200;
check("exactBox: every pixel - an odd lone pixel at (13, 25) counts (x 11 … 30, y 7 … 26)", JSON.stringify(R.exactBox(d, W, H)) === JSON.stringify({ x0: 11, y0: 7, x1: 30, y1: 26 }), R.exactBox(d, W, H));
check("exactBox: nothing drawn = null; faint pixels (alpha ≤ 8) do not count", R.exactBox(img(), W, H) === null && (() => { const e = img(); e[(3 * W + 3) * 4 + 3] = 8; return R.exactBox(e, W, H) === null; })());
// a "text": letters standing on y = 30 (their columns end there), two with descenders to y = 36, an 'x-height' letter
d = img(); ink(d, 2, 10, 8, 30); ink(d, 10, 18, 16, 30); ink(d, 18, 18, 22, 36); ink(d, 24, 10, 30, 30); ink(d, 32, 18, 36, 36); ink(d, 38, 18, 46, 30);
let b = R.exactBox(d, W, H);
check("floorOf a TEXT: its baseline (30) - where most columns end - not under its descenders (36)", b.y1 === 36 && R.floorOf(d, W, H, b, true) === 30, { b, f: R.floorOf(d, W, H, b, true) });
check("floorOf anything else: its exact foot (36)", R.floorOf(d, W, H, b, false) === 36);
const o1 = img(); ink(o1, 5, 5, 9, 30); ink(o1, 10, 5, 14, 34); ink(o1, 15, 5, 19, 38); ink(o1, 20, 5, 24, 26);
check("floorOf a text whose columns agree on nothing: its foot", R.floorOf(o1, W, H, R.exactBox(o1, W, H), true) === 38);
const m = R.measure(d, W, H, true);
check("measure: the exact box, the floor (a text's baseline), its height above the floor", m.floor === 30 && m.hh === 20 && m.b.x0 === 2 && m.b.x1 === 46, m);
check("anchorOf: no click kept = Mirror's line from the middle of its floor + the gap; Gloss from the middle of its top",
  JSON.stringify(R.anchorOf(R.norm({ kind: "mirror", gap: 4 }), m)) === JSON.stringify({ x: 24, y: 34 }) && JSON.stringify(R.anchorOf(R.norm({ kind: "gloss" }), m)) === JSON.stringify({ x: 24, y: 10 }));
check("anchorOf: the first click kept (at = from the left edge / the floor) - it moves with the object", JSON.stringify(R.anchorOf(R.norm({ at: [10, -5] }), m)) === JSON.stringify({ x: 12, y: 25 }));
check("norm: at kept as two numbers (0.1 px), anything else = null", JSON.stringify(R.norm({ at: ["3.14159", 2] }).at) === "[3.1,2]" && R.norm({ at: [1] }).at === null && R.norm({}).at === null && R.norm({ at: "x" }).at === null);
check("mirrorCanvas: the layer's own measurements (L - a text's baseline), only from the floor down; pcdoc.styled passes the layer",
  /function mirrorCanvas\(env, content, r0, W, H, L\)/.test(SRC) && /measureCanvas\(content, W, H, isTextL\(L\)\)/.test(SRC) && /g\.translate\(0, 2 \* m\.floor \+ r\.gap\)/.test(SRC) && /g\.fillRect\(0, Math\.max\(0, top\), W/.test(SRC) && /RF\.mirrorCanvas\(env, content, rf, W, H, L\)/.test(DC));
check("the tool: pickAt (a text's box, a shape's own outline - inside it too, pixels within a few px) instead of the one pixel under the click",
  /function pickAt\(fx, fy\)/.test(SRC) && /const i = pickAt\(fx, fy\), L = i >= 0/.test(SRC) && /scratch\.isPointInPath\(fx, fy\)\) \|\| scratch\.isPointInStroke\(fx, fy\)/.test(SRC) && /D\.textBox\(L\.text, g\)/.test(SRC) && !/E\.layerAt\(/.test(SRC));
check("the tool: the click is the line's start (drag.a, styles at), Length / Lean from there in the object's own height",
  /drag = \{ L, m, a: \{ x: fx, y: fy \}, at: \[/.test(SRC) && /function fromPoint\(m, a, kind, fx, fy\)/.test(SRC) && /length: Math\.round\(clamp\(\(fy - a\.y\) \/ hh \* 100, 5, 300\)\)/.test(SRC) && /put\(d\.L, d\.at \? \{ at: d\.at \} : \{\}, false/.test(SRC) && /delete base\.at;/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
