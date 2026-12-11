#!/usr/bin/env node
/* bitGen Studio 3.332.0: 🧱 STONE WALL (ext/imageeditdock/pcpuzzle.js) - Tim: "we can also use it for a stone wall if we could add a
 * texture map (not the standard puzzle pieces but the broken tile pieces)". The look / texture / mortar / colour values, the procedural
 * textures (granite grey with flecks, sandstone warm, slate blue-grey; the same seed = the same; TILEABLE - the wrap seam no rougher than
 * the inside), the sunk mortar (an inset: the mortar in shade, the stone's rounded face starting past it), and the wiring (each stone its
 * own patch, a picture layer by id then name, a picture file as a hidden layer, Filter ▸ 🧱 Stone Wall… = broken tiles, holes cut with
 * an opaque fill). The real run: scripts/test-ie333200-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const d = P.norm({ look: "stone" }), b = P.norm({ look: "stone", texture: "lava-x", mortar: 99, mortarColor: "x", stoneTint: 300, texLayer: "7.6", texName: 5 });
check("🧱 a third look; textures granite / sandstone / slate / a picture layer; mortar 0..40 px (6), its colour, Colour 0..100 % (0 = the texture's own)",
  JSON.stringify(Object.keys(P.LOOKS)) === '["pieces","glass","stone"]' && /^\["granite","sandstone","slate",.*"layer"\]$/.test(JSON.stringify(Object.keys(P.TEXTURES)))   /* 3.334.0: + marble, wood, terracotta, basalt */ && d.look === "stone" && d.texture === "granite" && d.mortar === 6 && d.stoneTint === 0
  && b.texture === "granite" && b.mortar === 40 && b.mortarColor === "#8c857a" && b.stoneTint === 100 && b.texLayer === 8 && b.texName === "5", [d.texture, b]);
const S = 64, T = {}; for (const k of ["granite", "sandstone", "slate"]) T[k] = P.stoneTexture(k, S, S, 7);
const mean = (t) => { let r = 0, g = 0, bb = 0; for (let i = 0; i < S * S; i++) { r += t[i * 4]; g += t[i * 4 + 1]; bb += t[i * 4 + 2]; } return [r, g, bb].map((v) => Math.round(v / (S * S))); };
const sd = (t) => { const m = mean(t)[1]; let v = 0; for (let i = 0; i < S * S; i++) v += (t[i * 4 + 1] - m) ** 2; return Math.sqrt(v / (S * S)); };
const mg = mean(T.granite), ms = mean(T.sandstone), ml = mean(T.slate);
check("granite is grey (with flecks - a lot of variation), sandstone warm (red > green > blue), slate blue-grey (blue > red), all opaque",
  Math.abs(mg[0] - mg[2]) < 14 && sd(T.granite) > 20 && ms[0] > ms[1] && ms[1] > ms[2] && ml[2] > ml[0] && Object.values(T).every((t) => t.every((v, i) => i % 4 !== 3 || v === 255)), { mg, ms, ml, sd: sd(T.granite) });
check("the same seed = the same texture, another seed = another", P.stoneTexture("slate", S, S, 7).every((v, i) => v === T.slate[i]) && P.stoneTexture("slate", S, S, 8).some((v, i) => v !== T.slate[i]));
const colDiff = (t, a, c) => { let s = 0; for (let y = 0; y < S; y++) for (let k = 0; k < 3; k++) s += Math.abs(t[(y * S + a) * 4 + k] - t[(y * S + c) * 4 + k]); return s / S; };
const rowDiff = (t, a, c) => { let s = 0; for (let x = 0; x < S; x++) for (let k = 0; k < 3; k++) s += Math.abs(t[(a * S + x) * 4 + k] - t[(c * S + x) * 4 + k]); return s / S; };
const seam = ["sandstone", "slate"].map((k) => [colDiff(T[k], S - 1, 0), colDiff(T[k], S / 2 - 1, S / 2), rowDiff(T[k], S - 1, 0), rowDiff(T[k], S / 2 - 1, S / 2)]);
check("tileable: across the wrap (last column -> first, last row -> first) no rougher than across the middle", seam.every(([a, b2, c, e]) => a < b2 * 1.6 + 6 && c < e * 1.6 + 6), seam);
const W = 31, H = 5, on = new Uint8Array(W * H); for (let y = 0; y < H; y++) on[y * W + 15] = 1;
const rl = P.reliefRGBA(P.distField(on, W, H, 43), W, H, { depth: 80, fillet: 4, light: 180, inset: 3, groove: 0.3 }), at = (x) => Array.from(rl.slice((2 * W + x) * 4, (2 * W + x) * 4 + 4));
check("the sunk mortar: within the inset (mortar / 2) a shade (groove), the stone's rounded face lit / shaded just past it, flat beyond",
  at(15)[3] === Math.round(0.3 * 255) && at(16)[3] === Math.round(0.3 * 255) && at(19)[0] === 255 && at(19)[3] > 40 && at(11)[0] === 0 && at(11)[3] > 40 && at(28)[3] === 0, [at(15), at(19), at(11), at(28)]);
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
check("the page: each stone its own patch of the texture (a pattern at a random spot / turn / size, a tone shift), the mortar under and between, cut to the layer, holes cut with an opaque fill",
  /function stoneContent\(env, gen, o, content, W, H\)/.test(SRC) && /pat\.setTransform\(new M\(\)\.translate\(pc\.cx \+ r\(\) \* tex\.width/.test(SRC) && /g\.fillStyle = o\.mortarColor; g\.fillRect/.test(SRC)
  && /strokeEdges\(g, gen\.edges\.filter\(\(e\) => !e\.border\)\)/.test(SRC) && (SRC.match(/destination-out"; g\.fillStyle = "#000"/g) || []).length === 2 && /inset: o\.mortar \/ 2, groove: 0\.28/.test(SRC));
check("textures: a picture LAYER by its id, else its name (cropped to its pixels); 📂 a picture file comes in as a HIDDEN layer at the bottom; Filter ▸ 🧱 Stone Wall… = broken tiles; the bar's Texture / Mortar / Colour",
  /api\.texSource = \(id, name\) =>/.test(SRC) && /S\.layers\.find\(\(x\) => x\.id === id && x\.canvas\) \|\| \(name \?/.test(SRC) && /T\.visible = false;/.test(SRC) && /S\.layers\.unshift\(T\)/.test(SRC)
  && /addCmd\("flt\.stone", "🧱 Stone Wall…"/.test(SRC) && /opt\.look = "stone"; opt\.style = "broken";/.test(SRC) && /data-pzt="1"/.test(SRC) && /rng\("mortar", "Mortar"/.test(SRC) && /rng\("stoneTint", "Colour"/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
