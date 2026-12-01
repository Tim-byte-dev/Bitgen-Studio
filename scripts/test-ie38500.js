#!/usr/bin/env node
/* bitGen Studio 3.85.0: Vanishing Point - the camera from a plane, a torn-off plane at an exact angle (pcvanish.js cameraOf,
 * tearAt), placed-picture handles, 📏 Measure, ▦ Grid → layer (the wiring). Tim: "continue with the vp catchup" -
 * claude/VP-CATCHUP-PLAN.md release 3. */
"use strict";
const fs = require("fs"), path = require("path");
global.PCMesh = require("../ext/imageeditdock/pcmesh.js");
const V = require("../ext/imageeditdock/pcvanish.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
// a real box seen by a camera (f 800, centre 300, 200), turned 26° and tilted 11°
const f = 800, cx = 300, cy = 200, rot = (p) => { let [x, y, z] = p; const c = Math.cos(0.45), s = Math.sin(0.45); [x, z] = [x * c + z * s, -x * s + z * c]; const c2 = Math.cos(0.2), s2 = Math.sin(0.2); [y, z] = [y * c2 - z * s2, y * s2 + z * c2]; return [x, y, z + 900]; };
const P = (p) => { const r = rot(p); return [f * r[0] / r[2] + cx, f * r[1] / r[2] + cy]; };
const front = [[-100, -100, -100], [100, -100, -100], [100, 100, -100], [-100, 100, -100]].map(P);
const side = [[100, -100, -100], [100, -100, 100], [100, 100, 100], [100, 100, -100]].map(P);
const pl = V.planeOf(front), cam = V.cameraOf(pl, 600, 400);
check("cameraOf: the focal length found from the plane's two vanishing points (800)", Math.abs(cam.f - 800) < 1, cam.f);
const near = (a, b) => a && b && a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6));
const q90 = V.tearAt(pl, 1, 90, pl.W, cam);
check("tearAt 90°, as deep as the face is wide: exactly the box's side face", near(q90, side), q90);
check("...sharing the edge (joined to the front: a picture goes round it)", !!V.sharedEdge({ q: front }, { q: q90 }));
const q180 = V.tearAt(pl, 1, 180, 50, cam), far = q180.filter((p) => !front.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01)).map((p) => V.toPlane(pl, p[0], p[1]));
check("tearAt 180°: the plane carried on flat - its far corners 50 plane px past the edge, on the plane", far.length === 2 && far.every((u) => Math.abs(u[0] - (pl.W + 50)) < 0.5), far);
const q270 = V.tearAt(pl, 1, 270, pl.W, cam);
check("tearAt 270°: turned towards you - not the 90° plane, still joined", q270 && !near(q270, side) && !!V.sharedEdge({ q: front }, { q: q270 }), q270);
const flatQ = [[100, 100], [300, 100], [300, 250], [100, 250]], flatPl = V.planeOf(flatQ), fc = V.cameraOf(flatPl, 600, 400);
check("a plane with no perspective: a long lens (no vanishing points) - still a camera", fc.f >= 600 * 0.25 && isFinite(fc.f), fc.f);
const s = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcvanish.js"), "utf8");
check("a torn-off plane remembers what it was torn from (tear.from / k); Edit Plane: ∠ Angle and Depth (tearTo)", /tear: \{ from: sp\.id, k \}/.test(s) && /id="\$\{id\}"/.test(s) && /num\("vpTAng"/.test(s) && /num\("vpTLen"/.test(s) && /function tearTo\(p, deg, len\)/.test(s));
check("✥ a placed picture's handles: corners = size, the round one = turn (itemHandleAt, on its plane)", /function itemHandleAt\(x, y\)/.test(s) && /kind: "irot"/.test(s) && /kind: "iscale"/.test(s));
check("📏 Measure (a mode): lines on the planes, Set scale (S.vp.unit: cm, m, mm, in, ft); ▦ Grid → layer", /\["measure", "📏 Measure"/.test(s) && /S\.vp\.unit = \{ per: V\.meas\.len \/ v/.test(s) && /function gridToLayer\(\)/.test(s));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
