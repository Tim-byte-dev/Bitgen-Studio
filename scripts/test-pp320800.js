#!/usr/bin/env node
/* bitGen Studio 3.208.0 - NODES WITH THE PEN / LINE TOOLS (Tim: "with pen tool or line tool in image editor and sketcher double
 * click on a node deletes it, click on the node selects it, click and drag moves it"). The Sketcher's ext/pushpulldock/ppnodes.js
 * pure: nodeAt (a node you drew - not a solid's / another group's corner), planeOf + dragTo (a face's corner stays in its plane),
 * removeNode (a square -> a triangle, a triangle goes, two lines through it -> one, a line's end takes its line); the wiring in
 * pptools.js (Line), pcpen.js (Pen) and pcvline.js (Bézier / Corel Pen). (The pages: test-pp320800-ui.js, test-ie320800-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js")), N = require(path.join(ROOT, "ext/pushpulldock/ppnodes.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const M = G.newModel();
const sq = G.addFace(M, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]), F = M.f.find((x) => x.id === (sq.id || sq));
G.addEdge(M, [3, 0, 0], [4, 0, 0]); G.addEdge(M, [4, 0, 0], [5, 1, 0]); G.addEdge(M, [5, 1, 0], [6, 1, 0]);
M.f.push({ id: 999, loops: [[M.v.push([9, 9, 0]) - 1, M.v.push([10, 9, 0]) - 1, M.v.push([10, 10, 0]) - 1]], grp: 77 }); M.g.push({ id: 77, name: "Solid" });
const at = (p) => M.v.findIndex((q) => q[0] === p[0] && q[1] === p[1] && q[2] === p[2]);
check("nodeAt: a corner of a drawn face, a line's middle / end = nodes; a group's (a solid's) corner and empty space = -1",
  N.nodeAt(M, [1, 0, 0], null) === at([1, 0, 0]) && N.nodeAt(M, [4, 0, 0], null) === at([4, 0, 0]) && N.nodeAt(M, [6, 1, 0], null) >= 0 && N.nodeAt(M, [9, 9, 0], null) === -1 && N.nodeAt(M, [2, 2, 0], null) === -1 && N.nodeAt(M, M.v[at([9, 9, 0])], 77) === at([9, 9, 0]));
const pl = N.planeOf(M, at([1, 0, 0]), null);
check("planeOf: a face's corner keeps to its plane (n ±Z); a line's node moves freely (null)", pl && Math.abs(Math.abs(pl.n[2]) - 1) < 1e-9 && N.planeOf(M, at([4, 0, 0]), null) === null, pl);
const q = N.dragTo(pl, { o: [2, 0, 5], d: [0, 0, -1] }, [2, 0, 3]), q2 = N.dragTo(pl, { o: [0, 0, 5], d: [0, 0, -1] }, [1.5, 0.5, 0]), q3 = N.dragTo(null, { o: [0, 0, 5], d: [0, 0, -1] }, [7, 7, 7]);
check("dragTo: a snap off the plane -> the ray onto the plane; a snap in it kept; no plane -> the snap", JSON.stringify(q) === "[2,0,0]" && JSON.stringify(q2) === "[1.5,0.5,0]" && JSON.stringify(q3) === "[7,7,7]", { q, q2, q3 });
// delete: the square's corner -> a triangle; the polyline's middle node -> one line 3,0 - 5,1; its end -> that line goes
const M1 = JSON.parse(JSON.stringify(M)), r1 = N.removeNode(M1, at([1, 0, 0]), null), F1 = M1.f.find((x) => x.id === F.id);
check("removeNode: a square's corner = a triangle (the face kept, 3 corners)", r1.faces === 1 && F1 && F1.loops[0].length === 3 && !M1.v.some((p) => p[0] === 1 && p[1] === 0 && p[2] === 0), r1);
const M2 = JSON.parse(JSON.stringify(M)), r2 = N.removeNode(M2, at([4, 0, 0]), null), L2 = M2.e.filter((E) => !E.grp).map((E) => [M2.v[E.a], M2.v[E.b]].map((p) => p.slice(0, 2).join(",")).sort().join(" - ")).sort();
check("removeNode: the polyline's middle node = its two lines joined (3,0 - 5,1, then 5,1 - 6,1)", r2.lines === 1 && L2.join(" | ") === "3,0 - 5,1 | 5,1 - 6,1", L2);
const M3 = JSON.parse(JSON.stringify(M)), r3 = N.removeNode(M3, at([6, 1, 0]), null);
check("removeNode: a line's end = that line goes (2 lines left)", r3.lines === 1 && M3.e.filter((E) => !E.grp).length === 2, M3.e.length);
const M4 = JSON.parse(JSON.stringify(M1)), r4 = N.removeNode(M4, M4.v.findIndex((p) => p[0] === 0 && p[1] === 0), null);
check("removeNode: a triangle's corner = the face goes; the solid's face untouched", r4.faces === 1 && !M4.f.some((x) => x.id === F.id) && M4.f.some((x) => x.id === 999 && x.loops[0].length === 3), M4.f.map((x) => x.id));
// the wiring
const PT = read("ext/pushpulldock/pptools.js"), PEN = read("ext/imageeditdock/pcpen.js"), VL = read("ext/imageeditdock/pcvline.js"), EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts;
check("ppnodes.js right after ppdrawing.js", EJ.indexOf("ppnodes.js") === EJ.indexOf("ppdrawing.js") + 1);
check("╱ Line (pptools): a press on a node = st.node (picked: sel.p), a drag moves it live (dragTo), the release = one step / a click starts the line there, a double-click deletes it",
  /root\.PPNodes\.nodeAt\(m, p, ctx\.group\(\)\)/.test(PT) && /root\.PPNodes\.dragTo\(st\.pl, V\.ray\(ev\), sp\.p\)/.test(PT) && /commit\("move node", n\.before\)/.test(PT) && /st = \{ pts: \[M\(\)\.v\[n\.node\]\] \}/.test(PT) && /root\.PPNodes\.removeNode\(M\(\), vi, ctx\.group\(\)\)/.test(PT));
check("✒ Pen (pcpen): a press on an anchor = Direct Selection's (not the closing first one, not Alt on the last); the double-click deletes with the Pen too; Auto no longer deletes on a click",
  /pd = \{ delegate: true, node: nh/.test(PEN) && /S\.tool === "directsel" \|\| S\.tool === "pen"\)\) return false;/.test(PEN) && !/commit\("delete anchor point"\)/.test(PEN));
check("F5 Bézier / Pen (pcvline): a press on a node of the active line = the Shape tool's; its double-click deletes a node; the picked nodes drawn",
  /bzNode = \{ L: A, h: hn/.test(VL) && /T\.shapetool\.down\(/.test(VL) && /once\("delete node", \(\) => setPath\(A0, Q\.removeAnchor\(p, hn\.s, hn\.i\)\)\)/.test(VL) && /tool === "bezier" \|\| tool === "cpen"\) nodes\(\)\.forEach/.test(VL));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
