#!/usr/bin/env node
/* bitGen Studio 3.198.0 - L1 of claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md (Tim: "if a face pr edge or vertex is selected and move
 * tool is selected then move/rotate the face/edge or vertex in realtime, show the changes as the user drags the cursor").
 * ppmoveparts.js pure: cornersOf (a face's corners from the mesh: the edges' ends on its triangles; an edge's two ends; a corner),
 * uniq, worldToLocalVec (a turned frame), turnZ, movesFor, turnMoves. The wiring, by source. (The page: test-pp319800-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const MP = require(path.join(ROOT, "ext/pushpulldock/ppmoveparts.js")), BRP = require(path.join(ROOT, "ext/pushpulldock/ppbrep.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const close = (a, b, e = 1e-6) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= e);

// a 1000 mm box as OpenCascade meshes it: per face its own 4 vertices + 2 triangles; 12 edges as lines
const C = [[0, 0, 0], [1000, 0, 0], [1000, 1000, 0], [0, 1000, 0], [0, 0, 1000], [1000, 0, 1000], [1000, 1000, 1000], [0, 1000, 1000]];
const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
const vertices = [], triangles = [], faceGroups = [];
quads.forEach((q, f) => { const b = vertices.length / 3; q.forEach((i) => vertices.push(...C[i])); faceGroups.push([triangles.length, 6, f]); triangles.push(b, b + 1, b + 2, b, b + 2, b + 3); });
const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]], edgeLines = [], edgeGroups = [];
E.forEach(([a, b], k) => { edgeGroups.push([edgeLines.length / 3, 2, k]); edgeLines.push(...C[a], ...C[b]); });
const mesh = { vertices, triangles, faceGroups, edgeLines, edgeGroups }, edges = BRP.edgePolys(mesh);
const top = MP.cornersOf(mesh, { kind: "face", gr: [6, 6] }, edges);
check("cornersOf a face: the box's top = its 4 corners (each once), all at z 1000", top.length === 4 && top.every((p) => p[2] === 1000), top);
const ed = MP.cornersOf(mesh, { kind: "edge", pts: edges[8].pts }, edges);
check("cornersOf an edge = its two ends; a corner = itself", ed.length === 2 && close(ed[0], [0, 0, 0]) && close(ed[1], [0, 0, 1000]) && close(MP.cornersOf(mesh, { kind: "vertex", ref: { p: [1000, 0, 0] } }, edges)[0], [1000, 0, 0]));
check("uniq: points closer than 1 µm… (1e-3 mm) are one", MP.uniq([[0, 0, 0], [0.0004, 0, 0], [1, 0, 0]]).length === 2);
const fr = { o: [0, 0, 0], R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], s: 0.001 };     // the solid turned 90° round Z
check("worldToLocalVec: 0.5 m along world X = -500 mm along the turned solid's own Y", close(MP.worldToLocalVec(fr, [0.5, 0, 0]), [0, -500, 0]));
const mv = MP.movesFor(fr, top, [0, 0, 0.25]);
check("movesFor: every corner by the same vector (0.25 m up = 250 mm on its Z)", mv.length === 4 && mv.every((m) => close(m.d, [0, 0, 250])));
check("turnZ: (1, 0) turned 90° round (0, 0) = (0, 1), Z kept", close(MP.turnZ([1, 0, 3], [0, 0, 0], 90), [0, 1, 3], 1e-12));
const id = { o: [0, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 0.001 }, toW = (p) => p.map((x) => x * 0.001);
const tm = MP.turnMoves(id, top, toW, [0.5, 0.5, 1], 90);
check("turnMoves: the top turned 90° round its middle - each corner its own vector, onto the next corner", tm.every((m) => { const q = m.p.map((x, k) => x + m.d[k]); return top.some((c) => close(c, q, 1e-6)) && !close(q, m.p, 1e-6); }), tm);

// the wiring
const EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts, TL = read("ext/pushpulldock/pptools.js"), SO = read("ext/pushpulldock/ppsolid.js"), VW = read("ext/pushpulldock/ppview.js");
check("ppmoveparts.js right after ppboxsel.js", EJ.indexOf("ppmoveparts.js") === EJ.indexOf("ppboxsel.js") + 1);
check("pptools: Move / Rotate with parts picked = PPMoveParts (begin, live show / showTurn, one commit); plain geometry live too; press-drag-let go = moved",
  /root\.PPMoveParts\.active\(\)/.test(TL) && /st\.PM = PM\.begin\(\)/.test(TL) && /root\.PPMoveParts\.show\(st\.PM, t\)/.test(TL) && /root\.PPMoveParts\.showTurn\(st\.PM, st\.c, a, st\.ax\)/.test(TL) && /root\.PPMoveParts\.commit\(h\)/.test(TL) && /function liveBegin\(\)/.test(TL) && /tool === "move" && st\.base && st\.pressed/.test(TL));
check("pptools: a solid's parts move off the sketch plane (noPlane) and never snap onto themselves (skip)", /o && o\.noPlane \? null : SP\(\)/.test(TL) && /oo\.skip = new Set/.test(TL));
check("ppview: snap skips what moves (corners, its edges, its faces)", /const skip = opt\.skip \|\| null/.test(VW) && /skipE\(E\)\) return; const s = segScreenDist/.test(VW));
check("ppsolid: moveCorners (a vmove feature at the marker, one step); a turned move keeps its moves when edited", /function moveCorners\(sid, moves, label\)/.test(SO) && /type: "vmove", name: featName\(so, "vmove"\), moves/.test(SO) && /d\.turned = true/.test(SO) && /s\.type === "vmove" && !s\.d\.turned/.test(SO));
check("nothing in misc/server.js", !/moveparts|PPMoveParts/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
