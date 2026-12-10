#!/usr/bin/env node
/* bitGen Studio 3.314.0: 📐 HOLE POSITIONS on the drawing (ext/pushpulldock/ppdrawing.js) - FUSION-GAP 9: each ⌀ seen as a circle in a flat
 * view gets a centre mark and is located from the view's datum edges (left = 0 across, bottom = 0 up) by ordinate dimensions - a row
 * below the view, a column left of it, one value per distinct position, labels that would crowd spread round their mean; a round
 * bar's own outline is not located. Built on the vendored OpenCascade: a 100 × 60 × 20 plate with four ⌀ 10 holes at (±30, ±15) and
 * a ⌀ 20 at (10, 0), and a ⌀ 40 round bar. The real run: scripts/test-pp331400-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), D = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 0.05);
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  const meshOf = (so) => { const m = so.mesh({ tolerance: 0.02, angularTolerance: 0.05 }); return { vertices: Array.from(m.vertices), triangles: Array.from(m.triangles) }; };
  let plate = R.makeBox([-50, -30, 0], [50, 30, 20]);
  [[-30, -15], [-30, 15], [30, -15], [30, 15]].forEach(([x, y]) => { plate = plate.cut(R.makeCylinder(5, 60, [x, y, -20])); });
  plate = plate.cut(R.makeCylinder(10, 60, [10, 0, -20]));
  const r = D.sheet(meshOf(plate), { name: "Plate" }), T = r.views.top;
  check("the top view locates the holes across from its left edge: 20, 60, 80 (the four ⌀ 10 share two columns)", near(T.ords.x.map((e) => e.v), [20, 60, 80]), T.ords.x.map((e) => e.v));
  check("…and up from its bottom edge: 15, 30, 45", near(T.ords.y.map((e) => e.v), [15, 30, 45]), T.ords.y.map((e) => e.v));
  check("the line of a shared column starts at its LOWEST hole (x 20: the one at y −15), a shared row's at its LEFTMOST (y 15: x −30)",
    Math.abs(T.ords.x[0].p[1] - -15) < 0.05 && Math.abs(T.ords.y[0].p[0] - -30) < 0.05, { x0: T.ords.x[0].p, y0: T.ords.y[0].p });
  check("the front and right views see the holes edge-on: nothing to locate there", !r.views.front.ords.x.length && !r.views.front.ords.y.length && !r.views.right.ords.x.length && !r.views.right.ords.y.length);
  const top = r.svg.slice(r.svg.indexOf('<g id="v-top">'), r.svg.indexOf('<g id="v-right">'));
  const txt = (cls) => { const m = top.match(new RegExp('<g class="dim ord ' + cls + '">([\\s\\S]*?)</g>')); return m ? [...m[1].matchAll(/>([^<]+)<\/text>/g)].map((x) => x[1]) : []; };
  check("the sheet: an ordinate row under the top view reading 0, 20, 60, 80 (the values standing up)", txt("ordx").join() === "0,20,60,80" && /class="dim ord ordx">[\s\S]*?rotate\(-90 /.test(top), txt("ordx"));
  check("…and a column left of it reading 0, 15, 30, 45", txt("ordy").join() === "0,15,30,45", txt("ordy"));
  check("a centre mark on each of the five holes (and none in the views that see them edge-on)", (top.match(/<g class="cl">/g) || []).length === 5 && (r.svg.match(/<g class="cl">/g) || []).length === 5);
  check("the ⌀ callouts stay: 4× ⌀ 10 and ⌀ 20", /4× ⌀ 10</.test(top) && /⌀ 20</.test(top));
  const ry = +((top.match(/class="dim ord ordx">[\s\S]*?<text x="[^"]+" y="([^"]+)"/) || [])[1]), ny = +((top.match(/<text class="vn" x="[^"]+" y="([^"]+)"[^>]*>TOP</) || [])[1]);
  check("the view's name moves below the standing values (TOP's baseline past the longest one + a gap)", ny > 0 && ry > 0 && ny - 3 >= ry + 2 * 2.05 && Math.abs(ny - T.nameY) < 1e-3, { ry, ny });
  const bar = D.sheet(meshOf(R.makeCylinder(20, 30, [0, 0, 0])), { name: "Bar" });
  check("a ⌀ 40 round bar: its own outline is not located (no ordinates), but it gets its centre mark and ⌀ 40", !bar.views.top.ords.x.length && !bar.views.top.ords.y.length && !/class="dim ord/.test(bar.svg) && (bar.svg.match(/<g class="cl">/g) || []).length === 1 && /⌀ 40</.test(bar.svg));
  const sp = D.spread([0, 50, 51], 3.8), sp2 = D.spread([0, 1, 2, 30], 3.8);
  check("crowded labels spread round their mean (50, 51 -> 48.6, 52.4), lone ones stay put (0, 30)",
    near(sp, [0, 48.6, 52.4]) && near(sp2, [-2.8, 1, 4.8, 30]) && near(D.spread([0, 10, 20], 3.8), [0, 10, 20]), { sp, sp2 });
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
