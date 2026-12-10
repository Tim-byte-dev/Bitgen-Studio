#!/usr/bin/env node
/* bitGen Studio 3.312.0: ⚙ JOINTS AND MOTION between 🧩 components (ext/pushpulldock/ppjoints.js) - FUSION-GAP item 8: create (the moving
 * component a, joined to b or the ground; refused in words: grounded a, itself, a loop, a second joint), drive (revolute = turned round the
 * axis through o, slider = along it (mm), cylindrical = both, ball = turn + tilt; limits clamp; rigid / grounded do not move), followers
 * (what is joined to a component moves with it - PPComps.moveBy / turnBy carry them and their joints), overlaps (the interference check),
 * saved; the 🗂 Outline's ⚙ Joints section wired. The real run: scripts/test-pp331200-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppgeo.js")), C = require(path.join(ROOT, "ext", "pushpulldock", "ppcomps.js")), J = require(path.join(ROOT, "ext", "pushpulldock", "ppjoints.js"));
globalThis.PPJoints = J;   // ppcomps carries the joined components when PPJoints is there (the page)
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
const M = { v: [], f: [], e: [], g: [], n: 1, solids: [] };
// a "box" (one square at x 0..1) and a "lid" square at x 1..2, a "knob" at x 2..3
[0, 1, 2].forEach((x, i) => { const F = G.addFace(M, [[x, 0, 0], [x + 1, 0, 0], [x + 1, 1, 0], [x, 1, 0]]), gid = 100 + i; F.grp = gid; M.g.push({ id: gid, solid: 10 + i }); M.solids.push({ id: 10 + i, gid, name: ["Box", "Lid", "Knob"][i], body: { features: [] } }); });
const box = C.make(M, [10], "Box"), lid = C.make(M, [11], "Lid"), knob = C.make(M, [12], "Knob");
const lidV = () => C.vertsOf(M, lid.id).map((i) => M.v[i]), knobV = () => C.vertsOf(M, knob.id).map((i) => M.v[i]);
const j1 = J.create(M, { kind: "revolute", a: lid.id, b: box.id, o: [1, 0, 0], axis: [0, 1, 0] });
check("create: a revolute joint, the Lid on the Box at (1, 0, 0) round green", j1 && j1.id === 1 && j1.kind === "revolute" && j1.a === lid.id && j1.b === box.id && j1.value === 0 && /Revolute 1/.test(j1.name), j1);
check("refused in words: itself, a second joint on the Lid, a missing component", /itself/.test(J.create(M, { kind: "slider", a: lid.id, b: lid.id })) && /has a joint already/.test(J.create(M, { kind: "slider", a: lid.id, b: null })) && /pick a solid/.test(J.create(M, { kind: "rigid", a: 99 })));
const j2 = J.create(M, { kind: "rigid", a: knob.id, b: lid.id, o: [2, 0, 0], axis: [0, 0, 1] });
check("refused: a loop - the Box joined to the Knob (the Knob already moves with the Box, through the Lid)", /already moves with Box - that would be a loop/.test(J.create(M, { kind: "rigid", a: box.id, b: knob.id })));
check("followers: the Box carries the Lid and (through it) the Knob", JSON.stringify(J.followers(M, box.id)) === JSON.stringify([lid.id, knob.id]));
let r = J.drive(M, j1.id, 90);
check("drive the revolute 90°: the Lid turns up round green through (1, 0, 0) - its far edge from x 2 to z 1… (x 1, z −1 … the right-hand turn)", r.moved && r.value === 90 && lidV().every((p) => Math.abs(p[0] - 1) < 1e-6), lidV());
check("…and the Knob joined (rigid) to the Lid turned with it", knobV().every((p) => Math.abs(p[0] - 1) < 1e-6));
J.drive(M, j1.id, 0);
check("back to 0°: where they were", near(lidV().slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])[0], [1, 0, 0]) && Math.max(...knobV().map((p) => p[0])) > 2.99);
const x = M.joints.find((q) => q.id === j1.id); x.min = -10; x.max = 45;
r = J.drive(M, j1.id, 120);
check("limits: 120° asked, 45° kept (max)", r.value === 45 && x.value === 45);
J.drive(M, j1.id, 0);
check("a rigid joint does not move by itself", J.drive(M, j2.id, 30).moved === false);
C.setGround(M, lid.id, true);
check("a grounded moving side is not driven", J.drive(M, j1.id, 20).moved === false);
C.setGround(M, lid.id, false);
// slider + cylindrical + ball on a fresh model
const M2 = { v: [], f: [], e: [], g: [], n: 1, solids: [] };
[0, 3].forEach((x, i) => { const F = G.addFace(M2, [[x, 0, 0], [x + 1, 0, 0], [x + 1, 1, 0], [x, 1, 0]]); F.grp = 200 + i; M2.g.push({ id: 200 + i }); M2.solids.push({ id: 20 + i, gid: 200 + i, name: "S" + i, body: { features: [] } }); });
const ca = C.make(M2, [20], "Base"), cb = C.make(M2, [21], "Carriage");
const s1 = J.create(M2, { kind: "slider", a: cb.id, b: ca.id, o: [3, 0, 0], axis: [1, 0, 0] });
const cv = () => C.vertsOf(M2, cb.id).map((i) => M2.v[i]);
J.drive(M2, s1.id, 250);
check("slider 250 mm along red: the Carriage moves 0.25 m", Math.abs(Math.min(...cv().map((p) => p[0])) - 3.25) < 1e-9, cv());
J.remove(M2, s1.id); J.drive; const s2 = J.create(M2, { kind: "cylindrical", a: cb.id, b: null, o: [3.25, 0, 0], axis: [0, 0, 1] });
J.drive(M2, s2.id, 0, 100);
check("cylindrical: 100 mm along blue (value2) - up 0.1 m, the origin goes with it", cv().every((p) => Math.abs(p[2] - 0.1) < 1e-9) && Math.abs(M2.joints[0].o[2] - 0.1) < 1e-9);
J.drive(M2, s2.id, 180, 100);
check("…and 180° round blue through its origin", Math.abs(Math.max(...cv().map((p) => p[0])) - 3.25) < 1e-6 && Math.abs(Math.min(...cv().map((p) => p[0])) - 2.25) < 1e-6, cv());
J.remove(M2, s2.id); const b1 = J.create(M2, { kind: "ball", a: cb.id, b: ca.id, o: [3.25, 0, 0.1], axis: [0, 0, 1] });
const before = JSON.stringify(cv()); J.drive(M2, b1.id, 0, 30); J.drive(M2, b1.id, 0, 0);
check("ball: tilted 30° then back = where it was (the two angles independent)", JSON.stringify(cv().map((p) => p.map((v) => Math.round(v * 1e6) / 1e6))) === JSON.stringify(JSON.parse(before).map((p) => p.map((v) => Math.round(v * 1e6) / 1e6))));
// moving the Box carries the Lid + Knob and their joints
const o0 = M.joints[0].o.slice(), k0 = knobV()[0].slice();
C.moveBy(M, box.id, [0, 2, 0]);
check("✥ the Box moved 2 m along green: the Lid + Knob joined to it move too, the joint's origin with them", Math.abs(knobV()[0][1] - k0[1] - 2) < 1e-9 && Math.abs(M.joints[0].o[1] - o0[1] - 2) < 1e-9);
// interference
const rel = (A, B) => { const bx = (m) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < m.V.length; i += 3) { lo = Math.min(lo, m.V[i]); hi = Math.max(hi, m.V[i]); } return [lo, hi]; }; const a = bx(A), b = bx(B); return a[1] > b[0] + 1e-6 && b[1] > a[0] + 1e-6 ? { kind: "overlap" } : { kind: "gap" }; };
const M3 = { v: [], f: [], e: [], g: [], n: 1, solids: [] };
[[0, 1], [0.5, 1.5], [3, 4]].forEach(([x0, x1], i) => { const F = G.addFace(M3, [[x0, 0, 0], [x1, 0, 0], [x1, 1, 0], [x0, 1, 0]]); F.grp = 300 + i; M3.g.push({ id: 300 + i }); M3.solids.push({ id: 30 + i, gid: 300 + i, name: "P" + i, body: { features: [] } }); });
C.make(M3, [30], "A"); C.make(M3, [31], "B"); C.make(M3, [32], "C");
const ov = J.overlaps(M3, rel);
check("⚠ overlaps: A's and B's bodies overlap, C is clear (the relation of their faces, mm)", ov.length === 1 && ov[0].ca === "A" && ov[0].cb === "B", ov);
const back = G.fromJson(JSON.parse(JSON.stringify(G.toJson(M))));
check("saved: ppgeo toJson / fromJson keep the joints", back.joints.length === 2 && back.joints[0].kind === "revolute" && back.joints[0].max === 45);
const LP = require(path.join(ROOT, "lib", "pushPull.js")), dir = fs.mkdtempSync(path.join(os.tmpdir(), "pp3312_")); LP.setDir(dir);
LP.write("J", { model: { v: [], f: [], e: [], g: [], n: 1, joints: [{ id: 1, a: 2, kind: "slider" }] } });
check("lib/pushPull keeps them on disk", LP.read("J").model.joints[0].kind === "slider"); fs.rmSync(dir, { recursive: true, force: true });
const OL = read("ext/pushpulldock/ppoutline.js"), EX = JSON.parse(read("ext/pushpulldock/ext.json"));
check("🗂 Outline: ⚙ Joints (once there are components) - rows, buttons and clicks from PPJoints; ppjoints.js after ppcomps.js",
  /out\.push\(\{ key: "sec:joints", label: "Joints", icon: "⚙", section: "sec:joints", children: root\.PPJoints\.rows\(M\) \}\);/.test(OL) && /root\.PPJoints\.tools\(n\)/.test(OL) && /root\.PPJoints\.row\(n, act, e\.target\)\) \{ paint\(\); return; \}/.test(OL) && EX.scripts.indexOf("ppjoints.js") === EX.scripts.indexOf("ppcomps.js") + 1);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
