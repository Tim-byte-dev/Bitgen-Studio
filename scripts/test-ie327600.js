#!/usr/bin/env node
/* bitGen Studio 3.276.0 - 💡 light ON the walls (S2 part 2 of claude/PROPOSAL-LIGHT-SURFACES.md, ext/imageeditdock/pclightcam.js
 * wallWash): a downlight near a wall washes it in a SCALLOP - its cone met by the wall's plane, in metres from the fitted camera: dark
 * just under the light (the cone has not reached the wall yet), an arc where it does, bright below, dark to the sides past the cone,
 * weaker further from the wall; a light behind a wall does not light it; a sconce on a wall throws a cone up and one down. Plus the
 * wiring in pclights.js (the Wash slider, wall lights on a wall grid). */
"use strict";
const fs = require("fs"), path = require("path");
const C = require("../ext/imageeditdock/pclightcam.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
// the room of test-ie327500: fov 60, tilted 4° down, eye 1.5 m, ceiling 2.7 m; the far wall 6 m away from x -2 to 2.5
const W = 320, H = 240, gw = 320, gh = 240, cf = { fov: 60, tilt: -4, hc: 1.5, hceil: 2.7 }, K = C.camOf(cf, W, H);
const far = { n: [0, 1], d: 6, s: [-2, 2.5] }, left = { n: [-1, 0], d: 2, s: [0.5, 6] };
const cellOf = (Wp) => { const p = C.project(K, C.toCam(K, Wp, cf.hc)); return Math.floor(p[1] * gh) * gw + Math.floor(p[0] * gw); };
const at = (F, Wp) => F[cellOf(Wp) * 3 + 1];

// onLevel / onWall / wallAt round trips
const pf = C.project(K, C.toCam(K, [0.7, 0, 3], cf.hc)), wf = C.onLevel(K, cf.hc, pf[0], pf[1], 0);
check("onLevel: a picture point back onto the floor (0.7, 0, 3)", near(wf[0], 0.7, 1e-6) && near(wf[1], 0, 1e-9) && near(wf[2], 3, 1e-6), wf);
const pw = C.project(K, C.toCam(K, [1, 1.2, 6], cf.hc)), ow = C.onWall(K, cf.hc, cf.hceil, far, pw[0], pw[1]);
check("onWall: a picture point onto the far wall - (1, 1.2, 6), u = (1 + 2) / 4.5, v = 1.2 / 2.7", near(ow.P[0], 1, 1e-6) && near(ow.P[1], 1.2, 1e-6) && near(ow.P[2], 6, 1e-6) && near(ow.u, 3 / 4.5, 1e-6) && near(ow.v, 1.2 / 2.7, 1e-6), ow);
const wa = C.wallAt(far, ow.u, ow.v, cf.hceil);
check("wallAt: (u, v) back to the same point", near(wa[0], 1, 1e-6) && near(wa[1], 1.2, 1e-6) && near(wa[2], 6, 1e-6), wa);
check("onWall: null when the ray runs away from the wall", C.onWall(K, cf.hc, cf.hceil, { n: [0, -1], d: 6, s: [0, 1] }, 0.5, 0.5) === null);

// a downlight 0.4 m from the far wall, at x 0, cone 70° (half 35°): the cone reaches the wall 0.4 / tan 35° = 0.57 m below it
const half = 35 * Math.PI / 180, down = C.coneLight([0, 2.68, 5.6], [0, -1, 0], half, 1, 3, [1, 0.8, 0.6]);
const F = new Float32Array(gw * gh * 3), lit = C.wallWash(F, gw, gh, cf, W, H, [far], [down], 1, null);
const top = at(F, [0, 2.4, 6]), arc = at(F, [0, 1.85, 6]), mid = at(F, [0, 1.2, 6]), side = at(F, [1.4, 1.2, 6]), side2 = at(F, [-1.4, 1.2, 6]);
check("a scallop: dark just under the light (2.4 m - the cone has not reached the wall), lit on the arc (1.85 m) and below it (1.2 m)", lit > 0 && top === 0 && arc > 0.05 && mid > 0.05, { top, arc, mid, lit });
check("…dark to the sides past the cone (± 1.4 m at 1.2 m high), the same both sides", side === 0 && side2 === 0, { side, side2 });
const wide = at(F, [0.45, 1.0, 6]), wider = at(F, [0.45, 2.0, 6]);
check("…the arc widens downward: 0.45 m to the side lit lower down, not higher up", wide > 0.02 && wider < wide * 0.5, { wide, wider });
check("…in the light's colour (r > g > b as given)", F[cellOf([0, 1.2, 6]) * 3] > F[cellOf([0, 1.2, 6]) * 3 + 1] && F[cellOf([0, 1.2, 6]) * 3 + 1] > F[cellOf([0, 1.2, 6]) * 3 + 2]);
// the same light 2 m from the wall: its cone meets the wall lower and weaker
const F2 = new Float32Array(gw * gh * 3); C.wallWash(F2, gw, gh, cf, W, H, [far], [C.coneLight([0, 2.68, 4], [0, -1, 0], half, 1, 3, [1, 1, 1])], 1, null);
check("further from the wall (2 m): nothing at 1.2 m (its cone reaches the wall 2.86 m below - under the floor), none at all", at(F2, [0, 1.2, 6]) === 0 && at(F2, [0, 0.2, 6]) === 0);
const F3 = new Float32Array(gw * gh * 3); C.wallWash(F3, gw, gh, cf, W, H, [far], [C.coneLight([0, 2.68, 5.0], [0, -1, 0], half, 1, 3, [1, 1, 1])], 1, null);
check("1 m from the wall: the arc lower (dark at 1.6 m, lit at 0.8 m) - and its top softer than the 0.4 m light's (grazing light on a near wall is the bright, sharp scallop)", at(F3, [0, 1.6, 6]) === 0 && at(F3, [0, 0.8, 6]) > 0 && at(F, [0, 1.85, 6]) > at(F3, [0, 0.95, 6]), [at(F3, [0, 1.6, 6]), at(F3, [0, 0.8, 6]), at(F, [0, 1.85, 6]), at(F3, [0, 0.95, 6])]);
// a light behind the wall (outside the room) lights nothing on it
const F4 = new Float32Array(gw * gh * 3); C.wallWash(F4, gw, gh, cf, W, H, [far], [C.coneLight([0, 2.68, 6.5], [0, -1, 0], half, 1, 3, [1, 1, 1])], 1, null);
check("a light on the far side of a wall does not light it", F4.every((v) => v === 0));
// the mask: a window in the wall (cells masked out) stays unlit
const mask = new Float32Array(gw * gh).fill(1), wcell = cellOf([0, 1.2, 6]); mask[wcell] = 0;
const F5 = new Float32Array(gw * gh * 3); C.wallWash(F5, gw, gh, cf, W, H, [far], [down], 1, mask);
check("the mask (a window, furniture in front) keeps its cells unlit", F5[wcell * 3 + 1] === 0 && at(F5, [0, 1.0, 6]) > 0);
check("k scales it (Wash)", (() => { const F6 = new Float32Array(gw * gh * 3); C.wallWash(F6, gw, gh, cf, W, H, [far], [down], 0.5, null); return near(at(F6, [0, 1.2, 6]), mid * 0.5, 1e-6); })());
// a sconce on the LEFT wall at 1.8 m: a cone up and one down (half 30°) - lit above and below it on its wall, not beside it
const sP = C.wallAt(left, 0.82, 1.8 / 2.7, cf.hceil), off = [sP[0] - left.n[0] * 0.08, sP[1], sP[2] - left.n[1] * 0.08], h30 = 30 * Math.PI / 180;
const Fs = new Float32Array(gw * gh * 3); C.wallWash(Fs, gw, gh, cf, W, H, [left], [C.coneLight(off, [0, 1, 0], h30, 0.6, 2, [1, 1, 1]), C.coneLight(off, [0, -1, 0], h30, 0.6, 2, [1, 1, 1])], 1, null);
const up = at(Fs, [sP[0], 2.5, sP[2]]), dn = at(Fs, [sP[0], 1.0, sP[2]]), beside = at(Fs, [sP[0], 1.8, sP[2] + 0.6]);
check("a sconce on its wall: a wash above it and below it, nothing beside it at its own height", up > 0.02 && dn > 0.02 && beside === 0, { up, dn, beside });
// wiring
const L = read("ext", "imageeditdock", "pclights.js");
check("pclights: the light layer adds the wall wash (camfit + the wall grids, the Wash option, masked by the wall surface less windows / furniture)", /CAM\(\)\.wallWash\(/.test(L) && /opts\.wash/.test(L) && /function washMask\(/.test(L));
check("…the result cache knows the grids and the camera (a refit re-lights)", /P\.camfit \? \[P\.camfit\.fov/.test(L));
check("wall lights: put ON a wall grid (L.wg), moved along it, drawn flat in its plane, a cone up + down on it", /L\.wg = /.test(L) && /function wallPl\(/.test(L) && /wgLights\(/.test(L));
check("the top bar: Wash (when there are wall grids)", /n\("wash", "Wash"/.test(L));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
