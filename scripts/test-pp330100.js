#!/usr/bin/env node
/* bitGen Studio 3.301.0: ◐ SUBDIVIDE A PLAIN MESH (Catmull-Clark) in the 📏 Sketcher (ext/pushpulldock/ppsubdiv.js) - Forma idea 7:
 * counts, a closed mesh stays closed and facing out, the rounding, sharp edges kept, the outline kept, refusals, the wiring. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const SD = require(path.join(ROOT, "ext", "pushpulldock", "ppsubdiv.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
// a cube -1..1, faces wound counter-clockwise seen from outside
const CV = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
const CF = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map((v) => ({ v, mat: "#c00" }));
const euler = (m) => { const E = new Set(); m.F.forEach((f) => f.v.forEach((a, k) => { const b = f.v[(k + 1) % f.v.length]; E.add(a < b ? a + "_" + b : b + "_" + a); })); const used = new Set(m.F.flatMap((f) => f.v)); return used.size - E.size + m.F.length; };
const closed = (m) => { const E = new Map(); m.F.forEach((f) => f.v.forEach((a, k) => { const b = f.v[(k + 1) % f.v.length], key = a < b ? a + "_" + b : b + "_" + a; E.set(key, (E.get(key) || 0) + 1); })); return [...E.values()].every((c) => c === 2); };
const outward = (m) => m.F.every((f) => { const P = f.v.map((i) => m.V[i]), c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length, s[2] + p[2] / P.length], [0, 0, 0]), n = SD.normalOf(P); return n[0] * c[0] + n[1] * c[1] + n[2] * c[2] > 0; });
const used = (m) => [...new Set(m.F.flatMap((f) => f.v))].map((i) => m.V[i]);
const r1 = SD.subdivide(CV, CF, { levels: 1 }), r2 = SD.subdivide(CV, CF, { levels: 2 }), r3 = SD.subdivide(CV, CF, { levels: 3 });
check("a cube: 6 -> 24 -> 96 -> 384 quads", r1.F.length === 24 && r2.F.length === 96 && r3.F.length === 384 && r3.F.every((f) => f.v.length === 4), [r1.F.length, r2.F.length, r3.F.length]);
check("countAfter says the same", SD.countAfter(CF, 1) === 24 && SD.countAfter(CF, 3) === 384);
check("still closed (every edge shared by 2 faces), Euler 2, every face facing out", closed(r2) && euler(r2) === 2 && outward(r2) && closed(r3) && euler(r3) === 2 && outward(r3), { e: euler(r2), out: outward(r2) });
const ext = (m) => Math.max(...used(m).map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]))));
const cornerR = (m) => Math.max(...used(m).map((p) => Math.hypot(...p)));
check("it rounds: inside the cube, its corners pulled in (a cube's corner 1.732 -> under 1.2)", ext(r3) <= 1 + 1e-9 && cornerR(r3) < 1.2, { ext: ext(r3), corner: cornerR(r3) });
check("the textbook first round: a cube's corner goes to (5/9, 5/9, 5/9)", r1.V[6].every((x) => Math.abs(x - 5 / 9) < 1e-12), r1.V[6]);
check("its materials carried to the new faces", r1.F.every((f) => f.mat === "#c00"));
const sh = SD.subdivide(CV, CF, { levels: 2, sharp: 60 });
check("keep sharp edges (60°): a box stays a box - every point on its surface, its corners where they were", used(sh).every((p) => Math.abs(Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])) - 1) < 1e-9) && Math.abs(cornerR(sh) - Math.sqrt(3)) < 1e-9 && closed(sh));
// an open box (no top): the rim is an outline
const OF = CF.filter((f, i) => i !== 1);
const op = SD.subdivide(CV, OF, { levels: 2 }), ok = SD.subdivide(CV, OF, { levels: 2, keepOutline: true });
const rimZ = (m) => { const E = new Map(); m.F.forEach((f) => f.v.forEach((a, k) => { const b = f.v[(k + 1) % f.v.length], key = a < b ? a + "_" + b : b + "_" + a; E.set(key, (E.get(key) || 0) + 1); })); const rim = new Set(); E.forEach((c, k) => { if (c === 1) k.split("_").forEach((x) => rim.add(+x)); }); return [...rim].map((i) => m.V[i]); };
check("an open box smoothed: its rim follows its own curve (still at the top, z 1)", rimZ(op).every((p) => Math.abs(p[2] - 1) < 1e-9) && rimZ(op).length === 16, rimZ(op).length);
check("keep the outline: the rim stays on the square it was (corners too)", rimZ(ok).every((p) => Math.abs(p[2] - 1) < 1e-9 && Math.abs(Math.max(Math.abs(p[0]), Math.abs(p[1])) - 1) < 1e-9) && rimZ(ok).some((p) => Math.abs(p[0]) === 1 && Math.abs(p[1]) === 1));
// triangles (a tetrahedron) -> quads
const TV = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], TF = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]].map((v) => ({ v }));   // facing out
const tt = SD.subdivide(TV, TF, { levels: 2 });
check("a tetrahedron's 4 triangles -> 12 quads -> 48, closed, facing out", SD.subdivide(TV, TF, { levels: 1 }).F.length === 12 && tt.F.length === 48 && closed(tt) && outward(tt));
check("too many faces: refused in words", (() => { try { SD.subdivide(CV, Array.from({ length: 4000 }, () => CF[0]), { levels: 3 }); return false; } catch (e) { return /60000 at most/.test(e.message); } })());
// meshOf from a model
const M = { v: CV.map((p) => p.slice()), f: CF.map((f, i) => ({ id: 10 + i, loops: [f.v.slice()], mat: null, grp: 3 })) };
const mo = SD.meshOf(M, M.f.map((F) => F.id));
check("meshOf: the picked faces as a small mesh (its own vertex numbers)", mo.F.length === 6 && mo.V.length === 8 && mo.map.size === 8);
M.f[0].loops.push([0, 1, 2]);
check("a face with a hole / one face: refused in words", /hole/.test(SD.meshOf(M, [10, 11]).why) && /several faces/.test(SD.meshOf(M, [11]).why));
// wiring
const EX = JSON.parse(read("ext/pushpulldock/ext.json")), src = read("ext/pushpulldock/ppsubdiv.js");
check("loaded after ppfacemenu.js (after ppdetail.js - the order pins of 3.194 / 3.207 / 3.208 kept)", EX.scripts.indexOf("ppsubdiv.js") > EX.scripts.indexOf("ppfacemenu.js") && EX.scripts.indexOf("ppfacemenu.js") >= 0 && EX.scripts.indexOf("ppsubdiv.js") === EX.scripts.indexOf("ppdetail.js") + 1);
check("right-click: added to the face menu's extra list, the usual items kept + ◐ Subdivide …", /FM\.extra = \(FM\.extra \|\| \[\]\)\.concat\(\[menuFor\]\)/.test(src) && /base\.items\.concat\(items\)/.test(src) && /"◐ Subdivide, keep sharp edges"/.test(src));
check("a 🧊 solid's faces are left alone (its timeline)", /solidByGroup\(M, F\.grp\)\) return null/.test(src));
check("one undo step, a smooth group (crease 30)", /h\.commit\("subdivide", before\)/.test(src) && /g\.soft = true; g\.crease = 30;/.test(src));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
