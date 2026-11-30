#!/usr/bin/env node
/* bitGen Studio — 3.68.0: VANISHING POINT (pcvanish.js), the pure parts: quadOk (convex, one turn, not too thin),
 * planeOf (W / H from the sides, the homography both ways), toPlane / toPic, gridLines, a placed picture's corners and
 * mesh (its centre, size, turn), inQuad, nearCorner, falloff, bilinear, dabBox, stampDab (a dab copies the source at the
 * plane offset - exactly on a flat-on plane, smaller on a plane going away; nothing off the plane); and the wiring
 * (Filter menu, ext.json, the document's keys, the .bgi). Tim: "continue with the next" (Round 3 item 13). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const V = require(path.join(X, "pcvanish.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);

const WALL = [[100, 100], [600, 200], [600, 400], [100, 500]], SQ = [[0, 0], [100, 0], [100, 100], [0, 100]];
check("quadOk: a convex four (either way round)", V.quadOk(WALL) && V.quadOk(WALL.slice().reverse()) && V.quadOk(SQ));
check("quadOk: crossing sides, a corner folded in, a sliver, three points - no", !V.quadOk([[100, 100], [600, 400], [600, 200], [100, 500]]) && !V.quadOk([[0, 0], [100, 0], [30, 30], [0, 100]]) && !V.quadOk([[0, 0], [100, 0], [100, 0.3], [0, 0.3]]) && !V.quadOk(SQ.slice(0, 3)));
const pl = V.planeOf(WALL);
check("planeOf: W / H = the mean of opposite sides", near(pl.W, (Math.hypot(500, 100) + Math.hypot(500, 100)) / 2) && near(pl.H, (400 + 200) / 2), { W: pl.W, H: pl.H });
check("planeOf: the plane's corners land on the four points", [[0, 0], [pl.W, 0], [pl.W, pl.H], [0, pl.H]].every((c, i) => { const p = V.toPic(pl, c[0], c[1]); return near(p[0], WALL[i][0], 1e-6) && near(p[1], WALL[i][1], 1e-6); }));
const rt = V.toPlane(pl, ...V.toPic(pl, 123, 77));
check("toPlane(toPic(u, v)) = (u, v)", near(rt[0], 123, 1e-6) && near(rt[1], 77, 1e-6), rt);
const mid = V.toPic(pl, pl.W / 2, pl.H / 2);
check("perspective: the plane's middle is NOT the corners' average - it lies towards the far side (the far half is squeezed)", mid[0] > 350 + 20 && near(mid[1], 300, 1e-6), mid);
check("planeOf: none for a bad four", V.planeOf([[0, 0], [10, 0], [5, 5], [0, 10]]) === null);
const gl = V.gridLines(V.planeOf(SQ), 25);
check("gridLines: every 25 plane px, the edges included (5 + 5 lines on a 100 square)", gl.length === 10 && gl.some(([a, b]) => near(a[0], 50) && near(b[0], 50)), gl.length);
const sq = V.planeOf(SQ), it = { w: 20, h: 10, u: 50, v: 50, k: 1, rot: 0 };
check("a placed picture's corners: its size about its centre (flat-on plane)", JSON.stringify(V.itemCorners(sq, it).map((p) => p.map((v) => Math.round(v)))) === JSON.stringify([[40, 45], [60, 45], [60, 55], [40, 55]]));
const c90 = V.itemCorners(sq, Object.assign({}, it, { rot: 90, k: 2 })).map((p) => p.map((v) => Math.round(v)));
check("...twice the size, turned 90°", JSON.stringify(c90) === JSON.stringify([[60, 30], [60, 70], [40, 70], [40, 30]]), c90);
const mesh = V.itemMesh(pl, { w: 100, h: 50, u: pl.W / 2, v: pl.H / 2, k: 1, rot: 0 }, 4);
check("itemMesh: a 5 × 5 grid onto the plane (in perspective: its near column taller than its far one)", mesh.dst.length === 25 && (mesh.dst[20][1] - mesh.dst[0][1]) > (mesh.dst[24][1] - mesh.dst[4][1]), [mesh.dst[0], mesh.dst[20], mesh.dst[4], mesh.dst[24]]);
check("inQuad: inside / outside", V.inQuad(WALL, 300, 300) && !V.inQuad(WALL, 650, 300) && !V.inQuad(WALL, 120, 90));
check("nearCorner: the closest corner within r, else null", JSON.stringify(V.nearCorner([{ q: SQ }, { q: WALL }], 597, 203, 8)) === JSON.stringify({ i: 1, k: 1 }) && V.nearCorner([{ q: SQ }], 50, 50, 8) === null);
check("falloff: 1 in the hard core, 0 at the rim, smooth between", V.falloff(0.3, 0.5) === 1 && V.falloff(1, 0.5) === 0 && V.falloff(0.75, 0.5) > 0.4 && V.falloff(0.75, 0.5) < 0.6);
const src = new Uint8ClampedArray(4 * 4 * 4); for (let i = 0; i < 16; i++) { src[i * 4] = i * 10; src[i * 4 + 3] = 255; }
const bl = V.bilinear(src, 4, 4, 1.5, 0.5), bm = V.bilinear(src, 4, 4, 2, 0.5);
check("bilinear: a pixel centre = the pixel; between two = the mean; far off = null", near(bl[0], 10) && near(bm[0], 15) && V.bilinear(src, 4, 4, 50, 50) === null, { bl, bm });

/* stampDab: a 200 x 100 picture, a red block at x 20..39, y 40..59 */
const W = 200, H = 100, pic = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) { pic[i * 4] = 128; pic[i * 4 + 1] = 128; pic[i * 4 + 2] = 128; pic[i * 4 + 3] = 255; }
for (let y = 40; y < 60; y++) for (let x = 20; x < 40; x++) { const i = (y * W + x) * 4; pic[i] = 255; pic[i + 1] = 0; pic[i + 2] = 0; }
const flat = V.planeOf([[0, 0], [200, 0], [200, 100], [0, 100]]), dst = new Uint8ClampedArray(W * H * 4);
const n = V.stampDab(dst, pic, W, H, { plD: flat, plS: flat, c: [130, 50], aD: [130, 50], aS: [30, 50], R: 10, hardness: 0.99, opacity: 1 });
const at = (d, x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
check("stampDab on a flat-on plane: the source 100 px to the left copied exactly (red at the dab's centre, grey outside the block)", n > 250 && at(dst, 130, 50)[0] === 255 && at(dst, 130, 50)[1] === 0 && at(dst, 130, 50)[3] === 255 && at(dst, 125, 45)[0] === 255, { n, c: at(dst, 130, 50) });
check("...nothing outside the dab", at(dst, 145, 50)[3] === 0 && at(dst, 130, 65)[3] === 0);
// a plane going away to the right: the same block copied far along is narrower on the picture
const away = V.planeOf([[0, 0], [200, 30], [200, 70], [0, 100]]), d2 = new Uint8ClampedArray(W * H * 4);
const a0 = V.toPlane(away, 30, 50), a1 = [a0[0] + (away.W * 0.55), a0[1]];
V.stampDab(d2, pic, W, H, { plD: away, plS: away, c: a1, aD: a1, aS: a0, R: 40, hardness: 0.99, opacity: 1 });
let xs = []; for (let x = 0; x < W; x++) { const p = at(d2, x, 50); if (p[3] > 128 && p[0] > 200 && p[1] < 60) xs.push(x); }
check("stampDab on a plane going away: the copy further along is narrower than the 20 px block (and lies to the right)", xs.length > 3 && xs.length < 19 && xs[0] > 60, { n: xs.length, from: xs[0] });
const d3 = new Uint8ClampedArray(W * H * 4);
V.stampDab(d3, pic, W, H, { plD: flat, plS: flat, c: [130, 50], aD: [130, 50], aS: [30, 50], R: 10, hardness: 0.99, opacity: 0.5 });
check("opacity 50 %: half the red's cover over nothing (alpha ≈ 128)", Math.abs(at(d3, 130, 50)[3] - 128) <= 2 && at(d3, 130, 50)[0] === 255, at(d3, 130, 50));
const db = V.dabBox(flat, [5, 5], 10, W, H);
check("dabBox: clipped to the picture", db.x0 === 0 && db.y0 === 0 && db.x1 > 10 && db.x1 < 30, db);

/* the wiring */
const vs = read("ext/imageeditdock/pcvanish.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")), ie = read("ext/imageeditdock/imageedit.js");
check("Filter ▸ Vanishing Point… (Alt+Ctrl+V) after Liquify", /addCmd\("flt\.vanish", "Vanishing Point…", "Alt\+Ctrl\+V", .*\["Filter", "flt\.liquify"\]\)/.test(vs));
check("ext.json: pcvanish.js after pcsubtext.js; imageedit.js installs it", ext.scripts.indexOf("pcvanish.js") === ext.scripts.indexOf("pcsubtext.js") + 1 && /win\.PCVanish\.install\(E\)/.test(ie));
check("the planes are the document's (pcdocs DOC_KEYS \"vp\") and the .bgi keeps them", /"compLast", "vp",/.test(read("ext/imageeditdock/pcdocs.js")) && /vp: clone\(S\.vp \|\| null\)/.test(read("ext/imageeditdock/pcbgi.js")));
check("the workspace's modes: Create Plane, Edit Plane, Place, Stamp; Apply makes a new layer in one structOp", /\["create", "⊞ Create Plane"/.test(vs) && /\["stamp", "⎘ Stamp"/.test(vs) && /E\.structOp\("Vanishing Point"/.test(vs));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
