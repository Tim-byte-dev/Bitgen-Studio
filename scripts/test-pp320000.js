#!/usr/bin/env node
/* bitGen Studio 3.200.0 - Tim: "fix the faces, right now each face on a cube is split into 2 triangles instead of 1 square, use
 * rectangular topology like blender". ppsolface tidy (pure): a group's flat patches of triangles merged into real faces (a box's
 * 12 triangles = 6 squares; a fan cap = one n-gon, its middle corner gone; a square with a square hole = one face, 2 loops; a
 * bent pair stays). body3docc ruledQuad (OpenCascade's own volume is checked in test-ie314500: 267000 = the mean of the two
 * triangle splits) + the wiring, by source. (The page: scripts/test-pp320000-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SF = require(path.join(ROOT, "ext/pushpulldock/ppsolface.js")), G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const M = { v: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], f: [], e: [], g: [{ id: 1, soft: true }], n: 100 };
const q = (a, b, c, d) => { M.f.push({ id: M.n++, loops: [[a, b, c]], grp: 1, mat: "#c00" }); M.f.push({ id: M.n++, loops: [[a, c, d]], grp: 1, mat: "#c00" }); };
q(0, 3, 2, 1); q(4, 5, 6, 7); q(0, 1, 5, 4); q(1, 2, 6, 5); q(2, 3, 7, 6); q(3, 0, 4, 7);
const n0 = M.f.map((F) => G.faceNormal(M, F)), made = SF.tidy(M, 1, G);
check("tidy: a box's 12 triangles = 6 SQUARE faces (4 corners each), the colour kept", made === 6 && M.f.length === 6 && M.f.every((F) => F.loops.length === 1 && F.loops[0].length === 4 && F.mat === "#c00" && F.grp === 1), M.f);
check("tidy: each square faces the way its triangles did (outward)", M.f.every((F) => n0.some((n) => { const m = G.faceNormal(M, F); return n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0.999999; })) && M.f.every((F) => { const c = [0.5, 0.5, 0.5], p = M.v[F.loops[0][0]], m = G.faceNormal(M, F); return (p[0] - c[0]) * m[0] + (p[1] - c[1]) * m[1] + (p[2] - c[2]) * m[2] > 0; }));
const C = { v: [[0, 0, 0]], f: [], e: [], g: [{ id: 2, soft: true }], n: 1 }; for (let k = 0; k < 6; k++) C.v.push([Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3), 0]);
for (let k = 0; k < 6; k++) C.f.push({ id: C.n++, loops: [[0, 1 + k, 1 + (k + 1) % 6]], grp: 2 });
SF.tidy(C, 2, G);
check("tidy: a cap fanned from a middle corner = one hexagon (the middle corner dropped)", C.f.length === 1 && C.f[0].loops[0].length === 6 && !C.f[0].loops[0].includes(0), C.f);
const H = { v: [[0, 0, 0], [3, 0, 0], [3, 3, 0], [0, 3, 0], [1, 1, 0], [2, 1, 0], [2, 2, 0], [1, 2, 0]], f: [], e: [], g: [{ id: 3 }], n: 1 };
[[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]].forEach((t) => H.f.push({ id: H.n++, loops: [t], grp: 3 }));
SF.tidy(H, 3, G);
check("tidy: a square with a square hole (8 triangles) = ONE face, outer + hole loops, area 8", H.f.length === 1 && H.f[0].loops.length === 2 && Math.abs(G.faceArea(H, H.f[0]) - 8) < 1e-9, H.f);
const B = { v: [[0, 0, 0], [1, 0, 0], [1, 1, 0.3], [0, 1, 0]], f: [{ id: 1, loops: [[0, 1, 2]], grp: 4 }, { id: 2, loops: [[0, 2, 3]], grp: 4 }], e: [], g: [{ id: 4 }], n: 3 };
check("tidy: two triangles bent along their diagonal stay two (not one flat face)", SF.tidy(B, 4, G) === 0 && B.f.length === 2);
const T = { v: [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0], [1, 0, 0], [1, 0, -1], [0, 0, -1]], f: [{ id: 1, loops: [[0, 4, 2]], grp: 5 }, { id: 2, loops: [[4, 1, 2]], grp: 5 }, { id: 3, loops: [[0, 2, 3]], grp: 5 }, { id: 9, loops: [[0, 6, 5, 4]] }], e: [], g: [{ id: 5 }], n: 10 };
SF.tidy(T, 5, G);
const big = T.f.find((F) => F.grp === 5);
check("tidy: a corner on a straight side that ANOTHER face uses is kept (no T-junction made)", T.f.filter((F) => F.grp === 5).length === 1 && big.loops[0].includes(4), T.f);
const OC = read("static/body3docc.js"), SO = read("ext/pushpulldock/ppsolid.js");
check("body3docc moveCorners: a bent four-cornered face = ruledQuad (one ruled face - ThruSections ruled between sides 0-1 and 3-2), triangles only if that fails", /function ruledQuad\(R, O\)/.test(OC) && /new oc\.BRepOffsetAPI_ThruSections\(false, true, 1e-6\)/.test(OC) && /if \(!Hs\.length && O\.length === 4\) \{ try \{ out\.push\(ruledQuad\(R, O\)\); continue; \}/.test(OC) && /moveCorners, ruledQuad,/.test(OC));
check("ppsolid ⧉ Plain: the faces tidied (PPSolFace.tidy)", /root\.PPSolFace\.tidy\(M, x\.gid\)/.test(SO));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
