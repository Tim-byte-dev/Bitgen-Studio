#!/usr/bin/env node
/* bitGen Studio — 3.18.0: 🧩 Photo Mosaic in the image editor (ext/imageeditdock/pcmosaic.js) - the pure part: which files are
 * pictures, Lab colour, the 3 x 3 colour layout of an area, the grid, the tile crop, the matcher (best fit, no repeats near,
 * at most N uses), the colour-match shift, the output size; and the wiring.
 * Tim: "is is possible to use a picture/photo and a folder and its sub folders to automatically make a photo mosaic of the
 * reference picture from hundreds of pictures? in image-editor?" */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const M = require(path.join(ROOT, "ext/imageeditdock/pcmosaic.js"));

check("pictures: jpg / jpeg / jfif / png / webp / gif / bmp / avif (any case); not txt, heic, mp4", ["a.JPG", "b.jpeg", "c.jfif", "d.png", "e.webp", "f.gif", "g.bmp", "h.avif"].every(M.isPicture) && !["x.txt", "y.heic", "z.mp4", "png"].some(M.isPicture));
const w = M.lab(255, 255, 255), k = M.lab(0, 0, 0), r = M.lab(255, 0, 0);
check("Lab: white L 100, black L 0, red a strongly positive", near(w[0], 100, 0.1) && near(w[1], 0, 0.5) && near(k[0], 0, 0.1) && r[1] > 70, { w, k, r });
// a 6 x 6 RGBA picture: top half black, bottom half white
const W = 6, data = new Uint8ClampedArray(W * W * 4);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = y < 3 ? 0 : 255; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255; }
const f = M.feature(data, W, 0, 0, 6, 6, 2);
check("feature: the 2 x 2 layout of a black-top / white-bottom area - dark above, light below", f.length === 12 && f[0] < 1 && f[3] < 1 && f[6] > 99 && f[9] > 99, Array.from(f));
const clear = new Uint8ClampedArray(4 * 4);
check("…a transparent area counts as white (a cut-out layer's empty parts)", M.feature(clear, 2, 0, 0, 2, 2, 1)[0] > 99);
const g = M.grid(600, 400, 40, "square");
check("grid: 40 across a 600 x 400 picture -> 40 x 27, the cells covering it exactly", g.cols === 40 && g.rows === 27 && near(g.cw * g.cols, 600) && near(g.ch * g.rows, 400), g);
const gl = M.grid(600, 400, 30, "landscape");
check("…4:3 landscape tiles: wider than tall", gl.cols === 30 && near(gl.cw / gl.ch, 4 / 3, 0.05), gl);
check("cropOf: a square tile's middle with the tile shape's ratio", JSON.stringify(M.cropOf(120, "landscape")) === JSON.stringify({ x: 0, y: 15, w: 120, h: 90 }) && JSON.stringify(M.cropOf(120, "portrait")) === JSON.stringify({ x: 15, y: 0, w: 90, h: 120 }) && M.cropOf(120, "square").h === 120);
// the matcher: cells all 0 except one 10; tiles 0, 1, 10, 0.5
const v = (x) => new Float32Array([x, 0, 0]);
const cells = [v(0), v(0), v(10), v(0), v(0), v(0)], tiles = [v(0), v(1), v(10), v(0.5)];
const m0 = M.match(cells, tiles, 3, { noRepeat: 0 });
check("match: each cell gets the closest picture (no rules)", Array.from(m0.pick).join() === "0,0,2,0,0,0" && m0.relaxed === 0, Array.from(m0.pick));
const m1 = M.match(cells, tiles, 3, { noRepeat: 1 });
const nb = (p, c) => { let bad = 0; for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) if (i !== j && p[i] === p[j] && Math.abs((i % c) - (j % c)) <= 1 && Math.abs(Math.floor(i / c) - Math.floor(j / c)) <= 1) bad++; return bad; };
check("…Don't repeat within 1: neighbours (across, up, down, diagonal) never share a picture when there are enough", nb(Array.from(m1.pick), 3) === 0 || m1.relaxed > 0, { pick: Array.from(m1.pick), relaxed: m1.relaxed });
const m2 = M.match([v(0), v(0), v(0), v(0)], [v(0), v(1)], 4, { maxUse: 1 });
check("…at most once with 4 cells and 2 pictures: each used once, the 2 cells left take the best anyway (counted)", m2.relaxed === 2 && Array.from(m2.used).join() === "3,1", { used: Array.from(m2.used), relaxed: m2.relaxed });
check("…the same cells -> the same mosaic (a fixed order)", Array.from(M.match(cells, tiles, 3, { noRepeat: 1 }).pick).join() === Array.from(m1.pick).join());
check("shiftOf: Colour-match 50 % moves a tile half way to its cell's colour; 0 % none", JSON.stringify(M.shiftOf([100, 100, 100], [200, 0, 100], 50)) === "[50,-50,0]" && M.shiftOf([1, 2, 3], [9, 9, 9], 0).every((x) => x === 0));
const mr = M.meanRGB(data, W, 0, 0, 6, 6, 1);
check("meanRGB: half black, half white -> mid grey", mr.every((x) => near(x, 127.5)), mr);
check("outSize: a layer keeps the picture's size; a new picture N× bigger, its longest side kept to 12000", JSON.stringify(M.outSize(600, 400, M.clean({ out: "layer" }))) === JSON.stringify({ w: 600, h: 400, k: 1 })
  && M.outSize(600, 400, M.clean({ out: "doc", scale: 3 })).w === 1800 && M.outSize(5000, 3000, M.clean({ out: "doc", scale: 6 })).w === 12000);
const c = M.clean({ across: 9999, shape: "hex", noRepeat: -3, blend: 500, tint: 200, gapColor: "red", out: "x", scale: 5 });
check("clean: across 4-400, a known shape, noRepeat >= 0, blend <= 80, colour-match <= 100, a real colour, layer / new picture, 2 / 3 / 4 / 6×",
  c.across === 400 && c.shape === "square" && c.noRepeat === 0 && c.blend === 80 && c.tint === 100 && c.gapColor === "#000000" && c.out === "layer" && c.scale === 3, c);
const EJ = JSON.parse(fs.readFileSync(path.join(ROOT, "ext/imageeditdock/ext.json"), "utf8")).scripts.join(), IE = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/imageedit.js"), "utf8");
const SRC = fs.readFileSync(path.join(ROOT, "ext/imageeditdock/pcmosaic.js"), "utf8");
check("pcmosaic.js loads before the editor, which installs it; Image ▸ 🧩 Photo Mosaic…; a folder picker that takes the folders inside it",
  EJ.indexOf("pcmosaic.js") > -1 && EJ.indexOf("pcmosaic.js") < EJ.indexOf("imageedit.js") && /win\.PCMosaic\.install\(E\)/.test(IE) && /addCmd\("image\.mosaic"/.test(SRC) && /webkitdirectory/.test(SRC));
check("nothing is uploaded: the pictures are read in the page (createImageBitmap), no fetch", /createImageBitmap\(f\)/.test(SRC) && !/fetch\(/.test(SRC));
console.log("\n" + pass + " passed, " + fail + " failed");
console.log("RESULT: " + fail + " failed");
process.exit(fail ? 1 : 0);
