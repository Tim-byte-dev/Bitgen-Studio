#!/usr/bin/env node
/* bitGen Studio 3.278.0 - ☀ L6 of claude/PROPOSAL-LIGHTS-TOOL.md (ext/imageeditdock/pclightcam.js): the sun in 3D with the fitted room -
 * solar (a place + a day + an hour -> its height and compass bearing), azOf (-> the light layer's az with the camera's facing), sunDir /
 * elAz, sunShade (the ground's sunlight blocked by what stands there: the shadow exactly AWAY from the sun), sunWalls (the walls facing
 * the sun catch it, the others do not); the 🌳 Objects surface kind; and the wiring in pclights.js (by date, the dome, the top bar's
 * ✨ Surfaces / ✨ Fit grids, the construction hidden while another layer is active). */
"use strict";
const fs = require("fs"), path = require("path");
const C = require("../ext/imageeditdock/pclightcam.js"), PL = require("../ext/imageeditdock/pclights.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const W = 320, H = 240, gw = 320, gh = 240, cf = { fov: 60, tilt: -4, hc: 1.5, hceil: 2.7 }, K = C.camOf(cf, W, H);
/** what each cell sees: 1 floor, 3 wall (z = zb), 4 a box [x0, x1] x [0, bh] x [z0, z1] */
function scene(box, zb) {
  const kind = new Uint8Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const R = C.ray(K, (i + 0.5) / gw, (j + 0.5) / gh), D = [R[0], R[1] * K.up[1] + R[2] * K.up[2], R[1] * K.fw[1] + R[2] * K.fw[2]];
    let best = Infinity, k = 0; const hit = (t, kk) => { if (t > 1e-6 && t < best) { best = t; k = kk; } };
    if (D[1] < 0) hit(-cf.hc / D[1], 1);
    if (D[2] > 0) hit(zb / D[2], 3);
    // the box (slab test, world: x, h, z; the camera at (0, hc, 0))
    let t0 = -Infinity, t1 = Infinity; const o = [0, cf.hc, 0], lo = [box[0], 0, box[2]], hi = [box[1], box[4], box[3]];
    for (let a = 0; a < 3; a++) { if (Math.abs(D[a]) < 1e-12) { if (o[a] < lo[a] || o[a] > hi[a]) { t0 = Infinity; break; } continue; } let ta = (lo[a] - o[a]) / D[a], tb = (hi[a] - o[a]) / D[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
    if (t0 <= t1 && t0 > 0) hit(t0, 4);
    kind[j * gw + i] = k;
  }
  const mk = (k) => { const m = new Uint8Array(gw * gh); for (let j = 0; j < m.length; j++) m[j] = kind[j] === k ? 255 : 0; return m; };
  return { floor: mk(1), wall: mk(3), furn: mk(4) };
}

const s1 = C.solar(-27.5, 355, 12), s2 = C.solar(-27.5, 355, 8), s3 = C.solar(51.5, 172, 12), s4 = C.solar(-27.5, 172, 12);
check("solar: Brisbane at midsummer noon - nearly overhead (86°), to the NORTH (southern hemisphere)", near(s1.el, 86, 1) && near(s1.bearing, 0, 1), s1);
check("…at 8 am: lower (~36°), in the east", near(s2.el, 36, 2) && s2.bearing > 80 && s2.bearing < 120, s2);
check("…London at midsummer noon: 62° to the SOUTH; Brisbane at midwinter noon: 39° to the north", near(s3.el, 62, 1) && near(s3.bearing, 180, 1) && near(s4.el, 39, 1.5) && near(s4.bearing, 0, 1), [s3, s4]);
check("azOf: the sun straight ahead of the camera = 180 (behind the subject), to its right = 90, behind the camera = 0", C.azOf(0, 0) === 180 && C.azOf(90, 0) === 90 && C.azOf(180, 0) === 0 && C.azOf(270, 90) === 0, [C.azOf(0, 0), C.azOf(90, 0), C.azOf(180, 0), C.azOf(270, 90)]);
const ea = C.elAz(C.sunDir(25, -70));
check("sunDir / elAz round trip; sunDir(…, 90) points right (+x), (…, 0) toward the camera (-z)", near(ea.el, 25, 1e-9) && near(ea.az, -70, 1e-9) && C.sunDir(0, 90)[0] > 0.99 && C.sunDir(0, 0)[2] < -0.99);
// a box on the ground, the sun low from the LEFT (az -90, el 30): its shadow falls to the RIGHT of it
const box = [-0.5, 0.5, 4, 4.8, 0.8], Sc = scene(box, 9), B = C.blockers(cf, W, H, Sc.furn, gw, gh, { thick: 0.8 }), S = C.sunDir(30, -90);
const F = new Float32Array(gw * gh * 3).fill(1), cellOf = (Wp) => { const p = C.project(K, C.toCam(K, Wp, cf.hc)); return Math.floor(p[1] * gh) * gw + Math.floor(p[0] * gw); };
const n = C.sunShade(F, gw, gh, cf, W, H, S, 1, [1, 0.95, 0.85], B, 0.6, Sc.floor), g = (Wp) => F[cellOf(Wp) * 3 + 1];
check("sunShade: the sun from the left throws the box's shadow to its RIGHT (0.9 m right of it darker), not to its left or in front", n > 0 && g([0.9, 0, 4.3]) < 0.8 && g([-1.0, 0, 4.3]) === 1 && g([0, 0, 3.2]) === 1, { n, right: g([0.9, 0, 4.3]), left: g([-1.0, 0, 4.3]), front: g([0, 0, 3.2]) });
check("…its length follows the sun's height: at 30° about 0.8 / tan 30° = 1.4 m - dark at 1.5 m right, lit at 2.3 m", g([1.5, 0, 4.3]) < 1 && g([2.3, 0, 4.3]) === 1, [g([1.5, 0, 4.3]), g([2.3, 0, 4.3])]);
const F2 = new Float32Array(gw * gh * 3).fill(1); C.sunShade(F2, gw, gh, cf, W, H, C.sunDir(30, 90), 1, [1, 1, 1], B, 0.6, Sc.floor);
check("the sun from the right: the shadow on the left instead", F2[cellOf([-0.9, 0, 4.3]) * 3 + 1] < 0.8 && F2[cellOf([0.9, 0, 4.3]) * 3 + 1] === 1);
check("a sun under the horizon / no blockers: nothing", C.sunShade(F2, gw, gh, cf, W, H, C.sunDir(-5, 0), 1, [1, 1, 1], B, 1) === 0 && C.sunShade(F2, gw, gh, cf, W, H, S, 1, [1, 1, 1], null, 1) === 0);
// sunWalls: the left wall (n -x) faces a sun from the right? no - the RIGHT wall (n +x, room side -x) faces a sun from the left
const right = { n: [1, 0], d: 2.5, s: [-8, -1] }, left = { n: [-1, 0], d: 2, s: [1, 8] }, Fw = new Float32Array(gw * gh * 3);
C.sunWalls(Fw, gw, gh, cf, W, H, [right, left], C.sunDir(20, -90), 1, [1, 1, 1], 1, null, null);
check("sunWalls: the sun from the left lights the RIGHT wall (it faces it), not the left wall", Fw[cellOf([2.5, 1.5, 6]) * 3 + 1] > 0.5 && Fw[cellOf([-2, 1.5, 6]) * 3 + 1] === 0, [Fw[cellOf([2.5, 1.5, 6]) * 3 + 1], Fw[cellOf([-2, 1.5, 6]) * 3 + 1]]);
check("🌳 Objects: a surface kind for outdoors (car, tree, person…), gloss 0 - a blocker like the furniture", PL.SURF_KINDS.object && /tree/.test(PL.SURF_KINDS.object.words) && PL.SURF_KINDS.object.gloss === 0);
const L = read("ext", "imageeditdock", "pclights.js");
check("pclights: sunState by date (solar + azOf with the camera's facing), the sun's 3D shadows + walls in run() (sun3d)", /s\.byDate && CAM\(\)/.test(L) && /CAM\(\)\.solar\(/.test(L) && /function sun3d\(/.test(L) && /C\.sunShade\(/.test(L) && /C\.sunWalls\(/.test(L));
check("…the sky dome (drawn in perspective on the fitted floor, its sun dragged = height + direction), by date / Lat / Day / Facing on the top bar", /function dome\(/.test(L) && /function domeAt\(/.test(L) && /k: "dome"/.test(L) && /data-lt="byDate"/.test(L) && /n\("facing", "Facing°"/.test(L));
check("…🧱 ✨ Surfaces and 📐 ✨ Fit grids on the light tool's top bar", /data-lt="findSurf"/.test(L) && /data-lt="fitGrids"/.test(L));
check("…the construction hidden while another layer is active (lightShown), a click then picks the light layer again", /const lightShown = \(\) =>/.test(L) && /if \(!lightShown\(\)\) return;/.test(L) && /the light layer is picked again/.test(L));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
