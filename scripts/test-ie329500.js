#!/usr/bin/env node
/* bitGen Studio 3.295.0: 💡 L6 part 2 of claude/PROPOSAL-LIGHTS-TOOL.md - 🧱 DRAWN SUN BLOCKERS (pcblockers.js: a box / wall / house on the
 * ground, stamped into the furniture's ground height grid so the ☀ sun's shadow on the ground (pclightcam sunShade / seen) sees them;
 * pclights allBlockers + the bar's ＋ Box / Wall / House, a drag on the ground, H m / Ridge m, the wireframe).
 * Tim: "sun should be 3d like unreal engine, way to show walls and roofs and solids for lighting". */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const BK = require(path.join(ROOT, "ext", "imageeditdock", "pcblockers.js"));
const C = require(path.join(ROOT, "ext", "imageeditdock", "pclightcam.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
// ---- make
const bx = BK.make("box", [1, 5], [3, 8], "b1"), click = BK.make("box", [0, 6], [0.1, 6.05], "b2"), wl = BK.make("wall", [-2, 6], [-2.05, 6], "w1"), hs = BK.make("house", [-4, 10], [4, 16], "h1");
check("make: a dragged box keeps its corners, 2.5 m high; a click = a standard 2 x 2 m box round the point; a clicked wall = 4 m long",
  JSON.stringify(bx.a) === "[1,5]" && JSON.stringify(bx.b) === "[3,8]" && bx.h === 2.5 && JSON.stringify(click.a) === "[-1,5]" && JSON.stringify(click.b) === "[1,7]" && Math.hypot(wl.b[0] - wl.a[0], wl.b[1] - wl.a[1]) === 4, [bx, click, wl]);
// ---- heightAt
check("heightAt: a box is its height inside, 0 outside", BK.heightAt(bx, 2, 6) === 2.5 && BK.heightAt(bx, 4, 6) === 0 && BK.heightAt(bx, 2, 9) === 0);
check("… a wall (4 m, x -4 .. 0): its height within 10 cm of its line, 0 beyond it and past its end", BK.heightAt(wl, -2, 6.08) === 2.4 && BK.heightAt(wl, -2, 6.15) === 0 && BK.heightAt(wl, -0.5, 6) === 2.4 && BK.heightAt(wl, 1, 6) === 0, [BK.heightAt(wl, -2, 6.08), BK.heightAt(wl, -2, 6.15)]);
check("… a house: its walls' height at the eaves, rising to wall + ridge (4.8 m) along its ridge (the longer side, 8 m across x - the ridge runs along x)",
  Math.abs(BK.heightAt(hs, 0, 13) - 4.8) < 1e-9 && Math.abs(BK.heightAt(hs, 0, 10) - 2.8) < 1e-9 && Math.abs(BK.heightAt(hs, 0, 14.5) - 3.8) < 1e-9 && Math.abs(BK.heightAt(hs, 3.9, 13) - 4.8) < 1e-9, [BK.heightAt(hs, 0, 13), BK.heightAt(hs, 0, 14.5)]);
// ---- stamp
const B = BK.stamp([bx, hs], null);
const at = (B, x, z) => { const a = Math.floor((x - B.x0) / B.cell), b = Math.floor((z - B.z0) / B.cell); return a >= 0 && b >= 0 && a < B.nx && b < B.nz ? B.grid[b * B.nx + a] : -1; };
check("stamp: a ground height grid (5 cm cells) holding them - the box 2.5 m, the house's ridge 4.8 m, open ground 0; maxH = 4.8", B && B.cell === 0.05 && Math.abs(at(B, 2, 6) - 2.5) < 1e-6 && Math.abs(at(B, 0, 13) - 4.8) < 0.02 && at(B, -1, 7) === 0 && Math.abs(B.maxH - 4.8) < 0.02 && B.drawn === 2, { box: at(B, 2, 6), ridge: at(B, 0, 13), maxH: B && B.maxH });
const F0 = { grid: new Float32Array(10 * 10).fill(0), x0: 5, z0: 2, nx: 10, nz: 10, cell: 0.05, maxH: 0.8, n: 1, slabs: [{ x: 5.2, z: 2.2, h: 0.8, w: 0.1 }] }; F0.grid[3 * 10 + 4] = 0.8;
const B2 = BK.stamp([bx], F0);
check("… merged with the furniture's grid: its piece kept (0.8 m at its cell), its slabs kept, the box added, the extent covering both", B2 && Math.abs(at(B2, 5 + 4.5 * 0.05, 2 + 3.5 * 0.05) - 0.8) < 1e-6 && Math.abs(at(B2, 2, 6) - 2.5) < 1e-6 && B2.slabs.length === 1, B2 && { f: at(B2, 5.225, 2.175), b: at(B2, 2, 6) });
check("… none drawn = the furniture's grid as it was (or null)", BK.stamp([], F0) === F0 && BK.stamp([], null) === null);
// ---- edges
check("edges: a box / wall 12 segments; a house its 12 + the ridge + 4 rafters", BK.edges(bx).length === 12 && BK.edges(wl).length === 12 && BK.edges(hs).length === 17, [BK.edges(bx).length, BK.edges(hs).length]);
// ---- the sun's shadow on the ground (pclightcam's own sunShade over the stamped grid)
const W = 800, H = 600, cf = { fov: 60, tilt: -12, hc: 1.6, hceil: 3 }, gw = 160, gh = 120;
const S = C.sunDir(35, 180);   // the sun behind the scene, 35° up: shadows fall toward the camera
const box2 = BK.make("box", [-1, 9], [1, 11], "b3"), BB = BK.stamp([box2], null);
const F = new Float32Array(gw * gh * 3).fill(1), n = C.sunShade(F, gw, gh, cf, W, H, S, 1, [1, 1, 1], BB, 1, null);
const K = C.camOf(cf, W, H), cell = (x, z) => { const c = C.toCam(K, [x, 0, z], cf.hc), p = C.project(K, c); return Math.floor(p[1] * gh) * gw + Math.floor(p[0] * gw); };
const shadowZ = 9 - 1.2 / Math.tan(35 * Math.PI / 180);   // in front of the box (toward the camera), well inside its shadow
check("the ☀ sun behind it: the box throws its shadow on the ground toward the camera (that cell darker), beside it lit, behind it lit", n > 20 && F[cell(0, shadowZ) * 3] < 0.7 && F[cell(2.6, shadowZ) * 3] === 1 && F[cell(0, 12.5) * 3] === 1, { n, sh: F[cell(0, shadowZ) * 3], side: F[cell(2.6, shadowZ) * 3] });
// a house deeper than wide: its ridge runs toward the sun, its front gable's peak throws far
const hz = BK.make("house", [-3, 9], [3, 19], "h2"), F2 = new Float32Array(gw * gh * 3).fill(1); C.sunShade(F2, gw, gh, cf, W, H, S, 1, [1, 1, 1], BK.stamp([hz], null), 1, null);
const F3 = new Float32Array(gw * gh * 3).fill(1); C.sunShade(F3, gw, gh, cf, W, H, S, 1, [1, 1, 1], BK.stamp([Object.assign({}, hz, { ridge: 0 })], null), 1, null);
const dark = (F) => { let s = 0; for (let i = 0; i < F.length; i += 3) if (F[i] < 1) s++; return s; };
check("… a house's gable roof throws a LONGER shadow than the same house with a flat roof (Ridge 0)", dark(F2) > dark(F3) + 10, [dark(F2), dark(F3)]);
// ---- the wiring
const LS = read("ext/imageeditdock/pclights.js"), EX = JSON.parse(read("ext/imageeditdock/ext.json"));
check("pclights: run()'s blockers = the drawn ones stamped into the furniture's (allBlockers), the drawn ones in pkey",
  /const blk = allBlockers\(P, W, H, gw, gh\);/.test(LS) && /function allBlockers\(P, W, H, gw, gh\) \{ const B0 = furnBlockers\(P, W, H, gw, gh\), K = BKm\(\); return K && P\.camfit && \(P\.blockers \|\| \[\]\)\.length \? K\.stamp\(P\.blockers, B0\) : B0; \}/.test(LS) && /const pkey = JSON\.stringify\(P\.blockers \|\| 0\) \+ JSON\.stringify\(\[/.test(LS));
check("… the bar ＋ Box / Wall / House arms a drag on the ground (before a light is hit), made on release (one undo step); H m / Ridge m / 🗑 / pick; the wireframes in the overlay",
  /data-lt="blkArm_\$\{k\}"/.test(LS) && /if \(blkArm && st\.L\) \{ const g0 = groundAt\(fx, fy\);/.test(LS) && LS.indexOf("if (blkArm && st.L)") < LS.indexOf("const h = hitAt(fx, fy);") && /if \(st && was && was\.k === "blk"\) \{ blkArm = null; const q = BKm\(\)\.make\(was\.kind, was\.a, was\.b\);/.test(LS) && /data-lt="blk_h"/.test(LS) && /data-lt="blk_ridge"/.test(LS) && /data-lt="blkDel"/.test(LS) && /for \(const \[A, B\] of BKm\(\)\.edges\(q\)\)/.test(LS));
check("pcblockers.js in the image editor's scripts right after pcdapple.js", EX.scripts.indexOf("pcblockers.js") === EX.scripts.indexOf("pcdapple.js") + 1);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
