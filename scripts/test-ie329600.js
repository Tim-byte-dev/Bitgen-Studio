#!/usr/bin/env node
/* bitGen Studio 3.296.0: Tim's fixes - "allow backlight sign light to be moved" (pclights signShift + the drag), "a drawn blocker can't be
 * dragged or resized on the picture" (pcblockers handles / edit + the picked one's handles), "blockers stop sunlight and daylight, but
 * not lamps" (a free lamp stands in 3D at H m when there are blockers - wgLights -> floorShade), "a window's beam still isn't hidden
 * behind furniture" (furnDepth: the furniture's distance per cell; beamIn skips the haze / specks behind it). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const LT = require(path.join(ROOT, "ext", "imageeditdock", "pclights.js"));
const BK = require(path.join(ROOT, "ext", "imageeditdock", "pcblockers.js"));
const C = require(path.join(ROOT, "ext", "imageeditdock", "pclightcam.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
// ---- the sign's light moved: its glow maps shifted, the neon tube stays
const gw = 40, gh = 30, maps = { mode: "halo", wall: new Float32Array(gw * gh), bloom: new Float32Array(gw * gh), edge: new Float32Array(gw * gh) };
maps.wall[10 * gw + 10] = 1; maps.bloom[10 * gw + 10] = 0.5; maps.edge[10 * gw + 10] = 0.7;
const sh = LT.signShift(maps, gw, gh, 0.25, -0.1);   // 10 cells right, 3 up
check("signShift: the wall glow and the bloom spill toward the light (+10, -3 cells) - still at the letters, fading toward the far end (0.45); the neon tube (edge) stays",
  sh.wall[10 * gw + 10] === 1 && Math.abs(sh.wall[7 * gw + 20] - 0.45) < 1e-6 && sh.wall[(10 - 1) * gw + 15] > 0.6 && sh.wall[13 * gw + 0] === 0 && Math.abs(sh.bloom[7 * gw + 20] - 0.225) < 1e-6 && sh.edge === maps.edge && Math.abs(sh.edge[10 * gw + 10] - 0.7) < 1e-6, [sh.wall[7 * gw + 20], sh.wall[9 * gw + 15]]);
check("… no offset = the same maps (nothing copied)", LT.signShift(maps, gw, gh, 0, 0) === maps && LT.signShift(maps, gw, gh, undefined, undefined) === maps);
// ---- a blocker's handles + edit
const bx = BK.make("box", [1, 5], [3, 8], "b1"), wl = BK.make("wall", [0, 4], [4, 4], "w1"), hs = BK.make("house", [-4, 10], [4, 16], "h1");
const H1 = BK.handles(bx);
check("handles: a box's 4 footprint corners (x0z0, x1z0, x1z1, x0z1), its centre on the ground, its top over it at its height", JSON.stringify(H1.corners) === "[[1,0,5],[3,0,5],[3,0,8],[1,0,8]]" && JSON.stringify(H1.centre) === "[2,0,6.5]" && JSON.stringify(H1.top) === "[2,2.5,6.5]", H1);
check("… a wall: its 2 ends; a house's top = walls + ridge", BK.handles(wl).corners.length === 2 && BK.handles(hs).top[1] === 4.8);
const e1 = BK.edit(bx, "c2", [5, 10]);
check("edit: a corner dragged - the opposite corner stays (x0z0 = 1, 5), this one goes to the new point", JSON.stringify(e1.a) === "[1,5]" && JSON.stringify(e1.b) === "[5,10]" && bx.b[0] === 3, e1);
const e2 = BK.edit(bx, "centre", [2, -1]), e3 = BK.edit(bx, "top", null, 6), e4 = BK.edit(hs, "top", null, 7), e5 = BK.edit(wl, "c1", [6, 7]);
check("… the centre moves it whole (+2, -1); the top sets its height (a house's walls = top - ridge); a wall's end moves alone",
  JSON.stringify(e2.a) === "[3,4]" && JSON.stringify(e2.b) === "[5,7]" && e3.h === 6 && e4.h === 5 && JSON.stringify(e5.a) === "[0,4]" && JSON.stringify(e5.b) === "[6,7]", [e2, e3.h, e4.h, e5]);
check("… never lower than 10 cm", BK.edit(bx, "top", null, -3).h === 0.1);
// ---- a lamp stopped by a blocker: pclightcam's own floorShade with a lamp placed in 3D as wgLights does
const W = 800, H = 600, cf = { fov: 60, tilt: -10, hc: 1.6, hceil: 3 }, K = C.camOf(cf, W, H), Gw = 160, Gh = 120;
const lampP = [0, 3, 12], lamp = C.coneLight(lampP, [0, -1, 0], 80 * Math.PI / 180, 1, 8, [1, 1, 1]);
const box = BK.make("box", [-0.6, 10.4], [0.6, 11.6], "b9"), B = BK.stamp([box], null);
const F = new Float32Array(Gw * Gh * 3).fill(1), n = C.floorShade(F, Gw, Gh, cf, W, H, [lamp], B, 1, null, 0.12);
const cellAt = (x, z) => { const p = C.project(K, C.toCam(K, [x, 0, z], cf.hc)); return Math.floor(p[1] * Gh) * Gw + Math.floor(p[0] * Gw); };
check("a lamp 3 m up behind a 2.5 m box: the box throws the lamp's shadow on the ground in front of it (darker), the ground beside it lit", n > 5 && F[cellAt(0, 9.6) * 3] < F[cellAt(2.5, 9.6) * 3], { n, sh: F[cellAt(0, 9.6) * 3], side: F[cellAt(2.5, 9.6) * 3] });
// ---- the wiring
const LS = read("ext/imageeditdock/pclights.js");
check("the sign's light: a drag sets its offset (ox / oy, ±0.5) and moves its dot; signApply gets the shifted maps; ↺ centre; the offset in the output key",
  /L\.ox = Math\.round\(clamp\(drag\.ox0 \+ dx, -0\.5, 0\.5\) \* 1e4\) \/ 1e4;/.test(LS) && /signApply\(px, W, H, q\.full, 4, signShift\(SC\.maps, gw, gh, q\.L\.ox, q\.L\.oy\)/.test(LS) && /data-lt="signCentre"/.test(LS) && /q\.reflectLen, q\.ox \|\| 0, q\.oy \|\| 0\]/.test(LS) && !/a sign light stays on its layer - move the layer/.test(LS));
check("blockers: the picked one's handles hit before a new one is drawn (blkHit), dragged live (blkDrag -> edit), one undo step on release; drawn in the overlay",
  /if \(!blkArm && st\.L && blkHit\(fx, fy\)\) return true;/.test(LS) && /if \(drag\.k === "blkE"\) \{ blkDrag\(fx, fy\); return; \}/.test(LS) && /if \(st && was && was\.k === "blkE"\)/.test(LS) && /for \(const hp of blkPx\(\)\)/.test(LS));
check("lamps: with drawn blockers a free lamp stands in 3D on its line of sight at H m (wgLights) - so floorShade throws the blockers' shadows; H m on its bar",
  /if \(q\.pk == null && \(P\.blockers \|\| \[\]\)\.length && !q\.on && !q\.wg\) \{/.test(LS) && /C\.onLevel\(K, cf\.hc, q\.x, q\.y, clamp\(q\.mh == null \? 2\.5 : \+q\.mh, 0\.1, 60\)\)/.test(LS) && /n\("mh", "H m"/.test(LS) && /if \(k === "mh"\)/.test(LS));
check("the window beam: furnDepth (the furniture's columns at their foot's distance); each beam on its own canvas, its haze hidden where the furniture is nearer than its middle, a speck behind the furniture skipped",
  /function furnDepth\(P, W, H\)/.test(LS) && /if \(FD && fdAt\(d\[0\] \* W, d\[1\] \* H\) < d\[2\]\) continue;/.test(LS) && /if \(FD\) \{ const j = i >> 2; if \(fdAt\(j % W, \(j \/ W\) \| 0\) < zb\) continue; \}/.test(LS));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
