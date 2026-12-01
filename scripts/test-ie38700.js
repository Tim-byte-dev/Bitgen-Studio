#!/usr/bin/env node
/* bitGen Studio 3.87.0: Vanishing Point speed - a stamp dab into only the box being painted gives exactly the pixels of one
 * into the whole picture (foldStampDab dbox); the flattened source cached while the document is unchanged; the overlay
 * redrawn once a frame. Tim: "continue with the vp catchup" - claude/VP-CATCHUP-PLAN.md release 4. */
"use strict";
const fs = require("fs"), path = require("path");
global.PCMesh = require("../ext/imageeditdock/pcmesh.js");
const V = require("../ext/imageeditdock/pcvanish.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const W = 300, H = 200, src = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) src.set([x % 256, y % 256, (x * y) % 256, 255], (y * W + x) * 4);
const A = { q: [[0, 0], [150, 10], [150, 190], [0, 200]] }, B = { q: [[150, 10], [290, 40], [290, 160], [150, 190]] };
const plA = V.planeOf(A.q), plB = V.planeOf(B.q), pcs = V.piecesOf([{ pl: plA, f: (x) => x }, { pl: plB, f: V.foldT(plA, plB, V.sharedEdge(A, B)) }]);
const o = { pcs, sPcs: pcs, c: [plA.W - 10, plA.H / 2], aD: [plA.W - 10, plA.H / 2], aS: [40, 60], R: 30, hardness: 0.4, opacity: 0.85 };
const full = new Uint8ClampedArray(W * H * 4); const b1 = V.foldStampDab(full, src, W, H, o);
const db = { x0: b1.x0, y0: b1.y0, w: b1.x1 - b1.x0, h: b1.y1 - b1.y0 }, part = new Uint8ClampedArray(db.w * db.h * 4);
V.foldStampDab(part, src, W, H, Object.assign({ dbox: db }, o));
let same = true, n = 0; for (let y = 0; y < db.h; y++) for (let x = 0; x < db.w; x++) for (let k = 0; k < 4; k++) { const a = full[((db.y0 + y) * W + db.x0 + x) * 4 + k], b = part[(y * db.w + x) * 4 + k]; if (a !== b) same = false; if (k === 3 && b) n++; }
check("foldStampDab into the box only = exactly the whole-picture dab's pixels (round the fold too)", same && n > 1500, { same, n });
const s = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcvanish.js"), "utf8");
check("a stroke reads and writes only the box it paints (getImageData / putImageData of the box)", /dd = g\.getImageData\(db\.x0, db\.y0, db\.w, db\.h\)/.test(s) && /g\.putImageData\(dd, db\.x0, db\.y0\)/.test(s) && !/const dd = g\.getImageData\(0, 0, w, h\);\n        for \(let k = 1; k <= steps/.test(s));
check("the flattened source cached while the document is unchanged (layers' ver / visibility / opacity …)", /if \(srcCache && srcCache\.key === key\) return srcCache\.data;/.test(s) && /function sourcePixels0\(\)/.test(s));
check("the overlay drawn once a frame at most; nothing placed = the stamp layer straight on", /requestAnimationFrame\(go\)/.test(s) && /g\.drawImage\(V\.items\.length \? render\(\) : V\.stamp, 0, 0\)/.test(s));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
