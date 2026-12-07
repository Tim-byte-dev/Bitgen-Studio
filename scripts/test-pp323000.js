#!/usr/bin/env node
/* bitGen Studio 3.230.0: 📸 the Sketcher's photo - no green rim round the model (Tim, 7 Dec: "when i render an image from sketcher with
 * qwen 2.1 it always puts a green outline around the object being rendered , i feel the green key is not being removed completely").
 * ext/pushpulldock/ppreal.js unkey: key-green left next to the model is rebuilt from its neighbours, a green cast taken out; a green
 * place further out (a lawn) is left alone; the model's own pixels never touched; fillPass calls it. */
"use strict";
const fs = require("fs"), path = require("path");
const P = require(path.join(__dirname, "..", "ext/pushpulldock/ppreal.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const W = 40, H = 20, data = new Uint8ClampedArray(W * H * 4), sel = new Uint8Array(W * H);
const set = (x, y, c) => { const i = (y * W + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (x < 10) { set(x, y, [200, 60, 60]); continue; }                  // the model (red), not filled
  sel[y * W + x] = 1;
  if (x === 10) set(x, y, [10, 250, 10]);                              // the green rim left by the fill
  else if (x === 11) set(x, y, [120, 170, 110]);                       // a green cast
  else if (x >= 30) set(x, y, [30, 200, 30]);                          // a lawn far out
  else set(x, y, [130, 120, 110]);                                     // the place
}
const px = (x, y) => Array.from(data.slice((y * W + x) * 4, (y * W + x) * 4 + 3));
const n = P.unkey(data, sel, W, H, 4);
check("the green rim next to the model is rebuilt from its neighbours (no green left)", (() => { const c = px(10, 5); return c[1] - Math.max(c[0], c[2]) <= 10; })(), px(10, 5));
check("a milder green cast next to it is taken out", (() => { const c = px(11, 5); return c[1] <= Math.max(c[0], c[2]) + 10; })(), px(11, 5));
check("the model's own pixels and the place are untouched; the lawn far out stays green", JSON.stringify(px(5, 5)) === "[200,60,60]" && JSON.stringify(px(20, 5)) === "[130,120,110]" && JSON.stringify(px(35, 5)) === "[30,200,30]" && n > 0, [px(5, 5), px(20, 5), px(35, 5), n]);
const src = fs.readFileSync(path.join(__dirname, "..", "ext/pushpulldock/ppreal.js"), "utf8");
check("fillPass un-keys the filled photo after putting the model's pixels back", /R\.unkeyed = unkey\(out\.data, sel, w, h, Math\.max\(3, Math\.round\(0\.012 \* Math\.max\(w, h\)\)\)\)/.test(src));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
