#!/usr/bin/env node
/* bitGen Studio — 3.69.0: ROTATE OBJECT (pcrotobj.js), the pure parts: clean (Quick holds Turn / Tilt within ±85°, the
 * 3D model goes all the way round, only a .glb / .gltf name), boxOf, puff (0 outside, 1 at the deepest point, rounded,
 * symmetric, no creases left on the middle lines), gridDepth, frameOf (room to turn), camDist; and the wiring (Layer
 * menu + right-click, ext.json, three.js from static/m3d.js, Convert to 3D's route, the Esc / Enter keys).
 * Tim: "lets do next first then the path" (IMAGE-EDITOR-GAP Round 3 item 13, Rotate Object). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const P = require(path.join(X, "pcrotobj.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const d0 = P.clean({});
check("clean: the defaults - Quick, Puffed, depth 60 %, the front view, perspective 18°, shade 35 %", JSON.stringify(d0) === JSON.stringify({ engine: "quick", shape: "puff", depth: 60, yaw: 0, pitch: 0, roll: 0, persp: 18, shade: 35, model: "" }), d0);
const q = P.clean({ yaw: 170, pitch: -120, depth: 900, shape: "x", engine: "x" }), m = P.clean({ engine: "model", yaw: 270, pitch: -200, model: "box.glb" });
check("clean: Quick holds Turn / Tilt within ±85°, depth ≤ 300 %; unknown shape / engine = the defaults", q.yaw === 85 && q.pitch === -85 && q.depth === 300 && q.shape === "puff" && q.engine === "quick", q);
check("clean: the 3D model goes all the way round (270° = -90°, -200° = 160°)", m.yaw === -90 && m.pitch === 160 && m.model === "box.glb", m);
check("clean: only a model file's name (no folders, .glb / .gltf)", P.clean({ model: "../x.glb" }).model === "" && P.clean({ model: "a.obj" }).model === "" && P.clean({ model: "a.gltf" }).model === "a.gltf");

const W = 20, H = 10, px = new Uint8ClampedArray(W * H * 4); for (let y = 2; y < 8; y++) for (let x = 5; x < 15; x++) px[(y * W + x) * 4 + 3] = 255;
check("boxOf: the drawn part's box; nothing drawn = null", JSON.stringify(P.boxOf(px, W, H)) === JSON.stringify({ x: 5, y: 2, w: 10, h: 6 }) && P.boxOf(new Uint8ClampedArray(16), 2, 2) === null);

const gw = 41, gh = 41, a = new Float32Array(gw * gh); for (let y = 5; y < 36; y++) for (let x = 5; x < 36; x++) a[y * gw + x] = 1;
const D = P.puff(a, gw, gh);
let mx = 0, outside = 0; for (let i = 0; i < D.length; i++) { if (D[i] > mx) mx = D[i]; if (!a[i] && D[i] !== 0) outside++; }
check("puff: 0 outside, 1 at the deepest point (the middle)", outside === 0 && Math.abs(mx - 1) < 1e-6 && D[20 * gw + 20] > 0.97, { mx, mid: D[20 * gw + 20] });
check("puff: low at the edge, rising inwards", D[20 * gw + 5] < D[20 * gw + 10] && D[20 * gw + 10] < D[20 * gw + 15] && D[20 * gw + 5] < 0.5);
check("puff: symmetric (left / right, up / down)", Math.abs(D[20 * gw + 8] - D[20 * gw + 32]) < 1e-4 && Math.abs(D[8 * gw + 20] - D[32 * gw + 20]) < 1e-4);
// no crease: along a diagonal-ish line the depth changes smoothly (second differences small)
let worst = 0; for (let k = 8; k < 30; k++) { const v = (i) => D[(10 + Math.round(i / 3)) * gw + i]; worst = Math.max(worst, Math.abs(v(k + 1) - 2 * v(k) + v(k - 1))); }
check("puff: smoothed - no sharp ridge left (small second differences)", worst < 0.08, worst);

const g = P.gridDepth(Float32Array.from([0, 1, 2, 3]), 2, 2, 2, 2);
check("gridDepth: the grid's corners at the depth's corners, rows top to bottom", g.length === 9 && g[0] === 0 && g[2] === 1 && g[6] === 2 && g[8] === 3, Array.from(g));
const f = P.frameOf({ x: 100, y: 50, w: 200, h: 100 }, 10);
check("frameOf: a square round the object's middle, 1.5 × its long side + the depth on both sides", f.side === 322 && f.x === 100 + 100 - 161 && f.y === 50 + 50 - 161, f);
check("camDist: a 60° lens sees `side` px at side / 2 / tan 30°", Math.abs(P.camDist(100, 60) - 50 / Math.tan(Math.PI / 6)) < 1e-9);

const ro = read("ext/imageeditdock/pcrotobj.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")), ie = read("ext/imageeditdock/imageedit.js");
check("Layer ▸ 🔄 Rotate Object… and the right-click menus", /addCmd\("layer\.rotobj", "🔄 Rotate Object…"/.test(ro) && /layerCtxItems \|\| \[\]\)\.concat\(\["layer\.rotobj"\]\)/.test(ro) && /stageCtxItems \|\| \[\]\)\.concat\(\["layer\.rotobj"\]\)/.test(ro));
check("ext.json: pcrotobj.js after pcvanish.js; imageedit.js installs it", ext.scripts.indexOf("pcrotobj.js") === ext.scripts.indexOf("pcvanish.js") + 1 && /win\.PCRotObj\.install\(E\)/.test(ie));
check("three.js from static/m3d.js (H3M3D.load - the vendored build); models from /api/tlcanvas/model; 🧊 through Convert to 3D (/api/to3d/picture, H3To3D.follow)",
  /win\.H3M3D\.load\(\)/.test(ro) && /\/api\/tlcanvas\/model\//.test(ro) && /\/api\/to3d\/picture\?name=/.test(ro) && /H3To3D\.follow\(j\.id\)/.test(ro));
check("Apply = a new layer in one structOp (the original hidden, rotObj kept); Esc / Enter on the tool", /E\.structOp\("Rotate Object"/.test(ro) && /N\.rotObj = \{ src: r\.src\.id/.test(ro) && /e\.key === "Escape"\) \{ close\(false\)/.test(ro) && /e\.key === "Enter"\) \{ close\(true\)/.test(ro));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
