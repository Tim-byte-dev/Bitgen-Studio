#!/usr/bin/env node
/* bitGen Studio — 3.52.0: ✨ RELIGHT (pcrelight.js) + the ☼ LIGHT ADJUSTMENT LAYER'S AI HALF (pclightai.js) - IMAGE-EDITOR-GAP
 * Round 2 item 6, finished - and the depth of a still picture on the server (lib/imageEditAi.js depthImage,
 * routes/imageEditAi.js POST /api/imageedit/depth, scripts/image_depth.py). Tim (verbatim): "continue please" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const R = require(path.join(X, "pcrelight.js")), A = require(path.join(X, "pclightai.js")), F6 = require(path.join(X, "filters6.js"));
const IA = require(path.join(ROOT, "lib", "imageEditAi.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/* ---- Relight maths: a ball (depth = a half sphere) on a flat wall */
const w = 64, h = 48, D = new Float32Array(w * h);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x - 32) / 20, dy = (y - 24) / 20, r = dx * dx + dy * dy; D[y * w + x] = r < 1 ? Math.sqrt(1 - r) : 0; }
const N = R.normals(D, w, h, 60), at = (x, y) => (y * w + x) * 3;
check("normals: unit length; the ball's left side faces left, its top faces up, the flat wall faces out", Math.abs(Math.hypot(N[at(16, 24)], N[at(16, 24) + 1], N[at(16, 24) + 2]) - 1) < 1e-5 && N[at(16, 24)] < -0.3 && N[at(32, 8) + 1] < -0.3 && N[at(2, 2) + 2] > 0.999);
check("normals: Shape 0 = flat (the depth bends nothing)", (() => { const n0 = R.normals(D, w, h, 0); return n0[at(16, 24) + 2] > 0.999; })());
const left = [{ x: 0.08, y: 0.5, color: "#ffffff", intensity: 100, height: 35, reach: 80 }], o = { dim: 50, shine: 0, shape: 60, shadows: false };
const m1 = R.lightMap(D, N, w, h, left, o), F = (m, x, y) => m.f[at(x, y)];
check("lightMap: a light on the left - the ball's left side lit, its right side only the dimmed own light (1 - 50 % x 0.85)", F(m1, 16, 24) > 1.4 && Math.abs(F(m1, 47, 24) - 0.575) < 0.02, [F(m1, 16, 24), F(m1, 47, 24)]);
const ms = R.lightMap(D, N, w, h, left, Object.assign({}, o, { shadows: true }));
check("…☐ Cast shadows: the wall just behind the ball (right of it) gets less of that light than without", F(ms, 56, 24) < F(m1, 56, 24) - 0.05, [F(ms, 56, 24), F(m1, 56, 24)]);
const warm = R.lightMap(D, N, w, h, [Object.assign({}, left[0], { color: "#ff8000" })], o);
check("the light's colour: an orange light lifts red more than blue", warm.f[at(16, 24)] > warm.f[at(16, 24) + 2] + 0.4);
const near = R.lightMap(D, N, w, h, [Object.assign({}, left[0], { reach: 10 })], o), far = R.lightMap(D, N, w, h, [Object.assign({}, left[0], { reach: 150 })], o);
check("Reach: a short reach fades before the far side of the ball, a long one does not", F(near, 30, 24) < F(far, 30, 24) - 0.2);
const sh = R.lightMap(D, N, w, h, left, Object.assign({}, o, { shine: 100 }));
check("Shine: a highlight is added where the surface faces between the light and the eye; none without", Math.max(...Array.from(sh.s)) > 0.05 && Math.max(...Array.from(m1.s)) === 0);
check("no lights + Dim 0 = the picture as it was (factor 1 everywhere)", R.lightMap(D, N, w, h, [], { dim: 0, shine: 0, shape: 60 }).f.every((v) => Math.abs(v - 1) < 1e-6));
const src = new Uint8ClampedArray(w * h * 4).fill(100), px = R.relightPixels(src, w, h, m1, w, h);
check("relightPixels: the picture x the light (left brighter, right darker), alpha kept", px[(24 * w + 16) * 4] > 140 && px[(24 * w + 47) * 4] < 70 && px[3] === 100);
const big = R.relightPixels(new Uint8ClampedArray(128 * 96 * 4).fill(100), 128, 96, m1, w, h);
check("relightPixels on a picture twice the grid: the light map is laid over it (bilinear)", big[(48 * 128 + 32) * 4] > 140 && big[(48 * 128 + 94) * 4] < 70);
const lum = new Uint8ClampedArray(20 * 10 * 4); for (let i = 0; i < 200; i++) { const v = (i % 20) * 12; lum[i * 4] = lum[i * 4 + 1] = lum[i * 4 + 2] = v; lum[i * 4 + 3] = 255; }
const q = R.quickDepth(lum, 20, 10);
check("quickDepth: brighter = nearer, 0..1", q[19] > q[0] && Math.max(...q) <= 1 && Math.min(...q) >= 0);
const enc = new Uint8ClampedArray(2 * 4); enc[0] = 255; enc[1] = 255; enc[4] = 128; enc[5] = 0;
const dd = R.decodeDepth(enc, 2, 1);
check("decodeDepth: 16 bits over R (high) and G (low)", dd[0] === 1 && Math.abs(dd[1] - 32768 / 65535) < 1e-9);
const rs = R.resample(Float32Array.from([0, 1, 0, 1]), 2, 2, 4, 4);
check("resample: bilinear, the ends kept", rs[0] === 0 && rs[3] === 1 && rs[1] > 0 && rs[1] < 1);
check("hex3 + LIGHT / DEFAULTS (⚡ Quick to start - nothing downloaded unasked)", R.hex3("#ff8000").join() === "255,128,0" && R.DEFAULTS.depth === "quick" && R.LIGHT.intensity === 100);

/* ---- the Light layer's ✨ Auto */
const light = F6.FILTERS6.find((f) => f.id === "light"), ap = (s, ww, hh, p) => light.apply(s, ww, hh, p, null);
const W = 64, H = 48, dark = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) { const v = 15 + ((i * 37) % 90); dark[i * 4] = dark[i * 4 + 1] = dark[i * 4 + 2] = v; dark[i * 4 + 3] = 255; }
const pc0 = A.lumPercentiles(dark, null, [0.5, 50, 99.5]), p = A.autoLight(dark, W, H, null, ap), pc1 = A.lumPercentiles(ap(dark, W, H, p), null, [0.5, 50, 99.5]);
check("autoLight on a dark picture: exposure up, the middle tones near a natural brightness, the darkest near black (not clipped)", p.exposure > 1 && Math.abs(pc1[50] - A.TARGET.mid) < 14 && pc1[0.5] <= 14 && pc1[0.5] >= 2, { p, pc0, pc1 });
const ok = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const v = 8 + Math.round((i % W) / (W - 1) * 238); ok[i * 4] = ok[i * 4 + 1] = ok[i * 4 + 2] = v; ok[i * 4 + 3] = 255; }
const pOk = A.autoLight(ok, W, H, null, ap);
check("autoLight on a picture already well lit: next to nothing changes", Math.abs(pOk.exposure) <= 0.3 && Math.abs(pOk.whites) <= 20 && Math.abs(pOk.blacks) <= 20, pOk);
const half = new Uint8ClampedArray(W * H * 4), wt = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, v = x < W / 4 ? 30 + (y % 20) : 150 + (y % 30); half[i * 4] = half[i * 4 + 1] = half[i * 4 + 2] = v; half[i * 4 + 3] = 255; if (x < W / 4) wt[i] = 255; }
const pm = A.autoLight(half, W, H, wt, ap), pAll = A.autoLight(half, W, H, null, ap);
check("only what the mask shows counts: the dark masked quarter asks for much more exposure than the whole (mostly bright) picture does", pm.exposure > pAll.exposure + 0.8, { pm, pAll });
check("lumPercentiles weighted (+ alpha), bisect either way", A.lumPercentiles(half, wt, [50])[50] < 60 && Math.abs(A.bisect((x) => -x, -10, 10, 3, 20) + 3) < 0.01 && Math.abs(A.bisect((x) => 2 * x, -10, 10, 4, 20) - 2) < 0.01);

/* ---- the server: the depth of a still picture */
(async () => {
  let e409 = null;
  try { await IA.depthImage(Buffer.from([1, 2, 3]), { addon: { present: () => false, paths: () => ({}) } }); } catch (e) { e409 = e; }
  check("depthImage without the depth model: a 409 that names the part to install (look_depth - the Download / Cancel box)", e409 && e409.status === 409 && e409.need === "look_depth");
  let e0 = null; try { await IA.depthImage(Buffer.alloc(0)); } catch (e) { e0 = e; }
  check("depthImage with no picture: a 400", e0 && e0.status === 400);
  const rt = read("routes/imageEditAi.js"), lib = read("lib/imageEditAi.js"), py = read("scripts/image_depth.py");
  check("POST /api/imageedit/depth (raw body, 64 MB) -> the PNG; an error carries need", /app\.post\("\/api\/imageedit\/depth", express\.raw/.test(rt) && /e\.need \? \{ need: e\.need \} : \{\}/.test(rt));
  check("depthImage runs scripts/image_depth.py <in> <out> <model> in the 🎯 add-on's Python (lib/lookAddon paths)", /path\.join\(__dirname, "\.\.", "scripts", "image_depth\.py"\)/.test(lib) && /\[script, src, out, P\.depth\]/.test(lib) && /A\.present\("depth"\)/.test(lib));
  check("image_depth.py uses look_fx.py's own Depth (one place for the model), 16 bits over R / G", /look_fx\.Depth\(model\)/.test(py) && /def encode16/.test(py));
  /* ---- the page */
  const rl = read("ext/imageeditdock/pcrelight.js"), la = read("ext/imageeditdock/pclightai.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
  check("Image ▸ ✨ Relight… (after ⏫ Upscale); ✨ AI depth asks the Download / Cancel box only when picked and missing", /addCmd\("image\.relight", "✨ Relight…"/.test(rl) && /\["Image", "image\.upscale"\]/.test(rl) && /E\.depth\.ai\(st\.flat/.test(rl) && /H3NeedInstall\.ensure\(res\.need/.test(read("ext/imageeditdock/pcdepth.js")));
  check("Apply = a 'Relight' layer on top in one undo step; heavy work shows the pill first", /E\.makeLayer\("Relight"/.test(rl) && /E\.structOp\("✨ relight"/.test(rl) && /E\.heavy\("✨ Relighting"/.test(rl));
  check("the Light layer's Properties: ✨ Auto / ✨ Subject / ✨ Background / ⬜ Everywhere; Layer ▸ ✨ Light on the Subject…", /id="ppLAuto"/.test(la) && /id="ppLSub"/.test(la) && /id="ppLBg"/.test(la) && /id="ppLAll"/.test(la) && /addCmd\("layer\.lightsubject"/.test(la));
  check("ext.json (pcharmonize, pcrelight, pclightai in a row) + installed", ext.indexOf("pcrelight.js") === ext.indexOf("pcharmonize.js") + 1 && ext.indexOf("pclightai.js") === ext.indexOf("pcrelight.js") + 1 && /PCRelight\.install\(E\)/.test(ie) && /PCLightAI\.install\(E\)/.test(ie));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
