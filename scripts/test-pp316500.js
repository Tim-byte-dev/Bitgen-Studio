#!/usr/bin/env node
/* bitGen Studio 3.165.0 - ◇ PICK A SOLID'S FACES / EDGES / CORNERS in the Sketcher (ext/pushpulldock/ppbrep.js), the pure part
 * on a hand-built cube mesh (faceGroups / edgeGroups like OpenCascade's): a ray into the solid's space, the triangles it goes
 * through, the face a triangle belongs to, a face's / edge's reference, the 3D point of an edge nearest the ray; ppsolid's
 * moves for ✥ (the world's X / Y / Z into a turned solid's space), the session keys / fields / labels, the wiring. */
"use strict";
const fs = require("fs");
const path = require("path");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const B = require("../ext/pushpulldock/ppbrep.js");
const PS = require("../ext/pushpulldock/ppsolid.js");

/* a 100 mm cube: 8 corners, 12 triangles (2 a face, faces 0 … 5: -y, +x, +y, -x, -z, +z), 12 edges as 2-point polylines */
const C = [[0, 0, 0], [100, 0, 0], [100, 100, 0], [0, 100, 0], [0, 0, 100], [100, 0, 100], [100, 100, 100], [0, 100, 100]];
const tris = [[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]];
const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const m = { vertices: C.flat(), normals: [], triangles: tris.flat(), faceGroups: [0, 1, 2, 3, 4, 5].map((f) => [f * 6, 6, f]), edgeLines: E.flatMap(([a, b]) => C[a].concat(C[b])), edgeGroups: E.map((_, i) => [i * 2, 2, i]) };

check("rayTri: a ray down onto a triangle hits it at its distance; one beside it misses", Math.abs(B.rayTri([10, 10, 50], [0, 0, -1], [0, 0, 0], [100, 0, 0], [0, 100, 0]) - 50) < 1e-9 && B.rayTri([90, 90, 50], [0, 0, -1], [0, 0, 0], [100, 0, 0], [0, 100, 0]) === null);
const h = B.hitMesh(m, [30, 40, 500], [0, 0, -1]);
check("hitMesh: a ray down through the cube = the top (z 100, t 400) then the bottom (t 500), nearest first", h.length === 2 && Math.abs(h[0].t - 400) < 1e-9 && Math.abs(h[1].t - 500) < 1e-9);
check("faceOfTri: the top's triangle belongs to face 5 (start 30, 6 corners); faceRef = its middle on z 100 and the normal (0,0,1)",
  B.faceOfTri(m, h[0].tri)[2] === 5 && B.faceRef(m, h[0].tri).p[2] === 100 && B.faceRef(m, h[0].tri).n.join() === "0,0,1");
const fr = { o: [1, 2, 3], R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], s: 0.001 };
const L = B.localRay(fr, PS.toWorld(fr, [30, 40, 500]), PS.toWorld(fr, [0, 0, -1]).map((x, i) => x - fr.o[i]).map((x) => x / fr.s * 0.001));
check("localRay: a world ray into a turned, scaled solid's space comes back as the ray it was (origin 30,40,500; down)", L.o.map((x) => +x.toFixed(6)).join() === "30,40,500" && Math.abs(L.d[2] / Math.hypot(...L.d) + 1) < 1e-9);
const P = B.edgePolys(m);
check("edgePolys: 12 edges, each a 2-point polyline with its id", P.length === 12 && P[5].id === 5 && P[5].pts.join("|") === "100,0,100|100,100,100");
check("edgeRef: the middle of an edge (+ its ends)", JSON.stringify(B.edgeRef(P[0].pts)) === JSON.stringify({ p: [50, 0, 0], a: [0, 0, 0], b: [100, 0, 0] }));
check("segToRay: the point of the edge (0,0,100)-(100,0,100) nearest a ray coming down at x 30 = (30, 0, 100); clamped to the ends", B.segToRay([0, 0, 100], [100, 0, 100], [30, -50, 300], [0, 0.25, -1]).map((x) => +x.toFixed(6)).join() === "30,0,100" && B.segToRay([0, 0, 100], [100, 0, 100], [300, 0, 300], [0, 0, -1]).join() === "100,0,100");

/* ✥ moves */
const so = { fr: { o: [0, 0, 0], R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], s: 0.001 } };
const mv = PS.movesOf ? PS.movesOf(so, { dx: "100", dy: "0", dz: "0", pts: [[1, 2, 3]] }) : null;
check("movesOf (✥): +100 in the world's X on a solid turned 90° = (0, −100, 0) in its own space, one move per picked corner", mv && mv.length === 1 && mv[0].p.join() === "1,2,3" && mv[0].d.join() === "0,-100,0", mv);

/* the wiring */
const SO = read("ext/pushpulldock/ppsolid.js"), EJ = JSON.parse(read("ext/pushpulldock/ext.json")), BR = read("ext/pushpulldock/ppbrep.js");
check("ppsolid: the session keys carry a pick (refs / ref / inset / depth / moves), the fields for Push/Pull / Offset / Move X Y Z, an edges list with 'Picked (n)'",
  /const KEYS = \["dist", "dist2", "dir", "angle", "axis", "ruled", "radius", "edges", "thick", "face", "refs", "ref", "inset", "depth", "moves"[\],]/.test(SO) && /if \(T === "pushface"\) lenIn\("Distance", "dist"/.test(SO) && /lenIn\("Move X", "dx"\)/.test(SO) && /\[\["picked", "Picked \(" \+ \(d\.refs \|\| \[\]\)\.length \+ "\)"\]\]/.test(SO));
check("ppsolid: labels (2 picked edges, Push/Pull, Offset, Move corners), the mesh kept per solid by its body (meshCached / cacheMesh), startPick, the panel's ◇ hook",
  PS.labelOf({ type: "fillet", name: "Fillet 1", radius: "5", edges: "picked", refs: [{ p: [0, 0, 0] }, { p: [1, 1, 1] }] }).includes("2 picked edges") && PS.labelOf({ type: "vmove", name: "Move corners 1", moves: [{ p: [0, 0, 0], d: [1, 0, 0] }] }).includes("1 corner")
  && typeof PS.meshCached === "function" && typeof PS.cacheMesh === "function" && /function startPick\(sid, type, d\)/.test(SO) && /root\.PPBrep\.panel\(b, so\)/.test(SO));
check("ppbrep: picks in the window's capture phase (before the Sketcher's tools), not while a solid panel's session is open; Esc ends it; cut-away is not picked (V.kept)",
  /root\.addEventListener\("pointerdown", \(ev\) => \{\n    if \(!onCanvas\(ev\) \|\| ev\.button !== 0\) return;/.test(BR) && /!\(S\(\)\.sess && S\(\)\.sess\(\)\)/.test(BR) && /ev\.key === "Escape"\) \{ ev\.preventDefault\(\); ev\.stopImmediatePropagation\(\); stop\(\);/.test(BR) && (BR.match(/V\.kept\(/g) || []).length >= 3);
check("ext.json: ppbrep.js right after ppsection.js", EJ.scripts.indexOf("ppbrep.js") === EJ.scripts.indexOf("ppsection.js") + 1);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
