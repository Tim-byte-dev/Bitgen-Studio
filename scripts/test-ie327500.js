#!/usr/bin/env node
/* bitGen Studio 3.275.0 - 📷 the light layer's camera + ✨ fit grids (S2 of claude/PROPOSAL-LIGHT-SURFACES.md,
 * ext/imageeditdock/pclightcam.js): a ROOM made here with a known camera (its depth as Depth Anything gives it - inverse depth
 * stretched to 0..1, so its scale and offset are unknown to the fit - and its floor / ceiling / wall masks) is read back: the tilt
 * from where the floor and ceiling lines cross, the eye height / room height, metres from a typed height or a 📏 distance, the
 * walls as vertical planes, every grid's corners where the room's own corners are. Outdoors: the camera height + tilt alone. */
"use strict";
const fs = require("fs"), path = require("path");
const C = require("../ext/imageeditdock/pclightcam.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;

/** a box room seen by a camera: floor h 0, ceiling h `ceil`, walls at x = xl / xr and z = zb (world). -> {D, masks, W, H, gw, gh} */
function room(o) {
  const W = o.W || 320, H = o.H || 240, gw = W, gh = H, K = C.camera({ fov: o.fov, tilt: o.tilt, W, H }), n = gw * gh;
  const inv = new Float32Array(n), kind = new Uint8Array(n);   // 1 floor 2 ceiling 3 wall
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const R = C.ray(K, (i + 0.5) / gw, (j + 0.5) / gh); let best = Infinity, k = 0;
    const u = R[0] * K.up[0] + R[1] * K.up[1] + R[2] * K.up[2], f0 = R[0] * K.fw[0] + R[1] * K.fw[1] + R[2] * K.fw[2], ya = (o.yaw || 0) * Math.PI / 180;
    const x = Math.cos(ya) * R[0] - Math.sin(ya) * f0, f = Math.sin(ya) * R[0] + Math.cos(ya) * f0;   // the room turned by yaw: its own across / away
    const hit = (t, kk) => { if (t > 1e-6 && t < best) { best = t; k = kk; } };
    if (u < 0) hit(-o.hc / u, 1);
    if (o.ceil && u > 0) hit((o.ceil - o.hc) / u, 2);
    if (o.zb && f > 0) hit(o.zb / f, 3);
    if (o.xl != null && x < 0) hit(o.xl / x, 3);
    if (o.xr != null && x > 0) hit(o.xr / x, 3);
    if (!Number.isFinite(best)) { inv[j * gw + i] = 0; continue; }
    inv[j * gw + i] = 1 / best; kind[j * gw + i] = k;   // t along a ray with z = 1 is the camera-space depth z
  }
  let lo = Infinity, hi = -Infinity; for (let j = 0; j < n; j++) { if (inv[j] < lo) lo = inv[j]; if (inv[j] > hi) hi = inv[j]; }
  const lo2 = lo - (o.pad || 0) * (hi - lo), D = new Float32Array(n), rnd = (() => { let s = 7; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })();
  for (let j = 0; j < n; j++) D[j] = Math.min(1, Math.max(0, (inv[j] - lo2) / (hi - lo2) + (o.noise ? (rnd() - 0.5) * o.noise : 0)));
  const mk = (k) => { const m = new Uint8Array(n); for (let j = 0; j < n; j++) m[j] = kind[j] === k ? 255 : 0; return m; };
  return { K, W, H, gw, gh, D, masks: { floor: mk(1), ceiling: o.ceil ? mk(2) : null, wall: mk(3) } };
}

check("a 35 mm-equivalent focal length <-> the field of view: 18 mm = 90°, 36 mm = 53.13°, and back", near(C.focalToFov(18), 90, 1e-9) && near(C.focalToFov(36), 53.13, 0.01) && near(C.fovToFocal(C.focalToFov(24)), 24, 1e-9));
const K0 = C.camera({ fov: 60, tilt: 10, W: 400, H: 300 });
check("the camera: up / forward / right in camera space (y down), tilted 10° up = the horizon below the middle", near(K0.up[1], -Math.cos(10 * Math.PI / 180), 1e-12) && near(K0.fw[1], Math.sin(10 * Math.PI / 180), 1e-12) && C.horizonOf(K0) > 0.5 && near(C.tiltAt(K0, C.horizonOf(K0)), 10, 1e-9));
const P = C.toCam(K0, [1, 0.4, 5], 1.5), back = C.toWorld(K0, P, 1.5), pr = C.project(K0, P);
check("world -> camera -> world round trip; a point projects through its own ray", near(back[0], 1, 1e-9) && near(back[1], 0.4, 1e-9) && near(back[2], 5, 1e-9) && (() => { const R = C.ray(K0, pr[0], pr[1]); return near(R[0] / R[2], P[0] / P[2], 1e-9) && near(R[1] / R[2], P[1] / P[2], 1e-9); })());
check("project: null behind the lens", C.project(K0, [0, 0, -1]) === null);

// --- the room: fov 60, tilted 4° down, eye 1.5 m in a 2.7 m room, side walls 2 m left / 2.5 m right, the far wall 6 m away
const R1 = room({ fov: 60, tilt: -4, hc: 1.5, ceil: 2.7, xl: -2, xr: 2.5, zb: 6, pad: 0.15 });
const s1 = C.solve({ W: R1.W, H: R1.H, gw: R1.gw, gh: R1.gh, D: R1.D, masks: R1.masks, set: { fov: 60 } });
check("floor + ceiling: their depth lines cross ON the horizon -> the tilt (-4°) without being told", near(s1.tilt, -4, 0.3) && s1.est.tilt && s1.from.tilt === "floor + ceiling", { tilt: s1.tilt, from: s1.from, fits: s1.fits });
check("…their slopes -> eye height / room height (1.5 / 2.7 = 0.556) - the reflections' Eye %", near(s1.eye, 1.5 / 2.7, 0.01), s1.eye);
check("…nothing typed: the room taken as 2.7 m (said as estimated), so the camera 1.5 m", near(s1.hceil, 2.7, 1e-9) && near(s1.hc, 1.5, 0.03) && s1.est.hc && s1.est.hceil, { hc: s1.hc, hceil: s1.hceil, est: s1.est });
const g = (s, k) => s.grids.filter((q) => q.kind === k);
const fG = g(s1, "floor")[0], cG = g(s1, "ceiling")[0];
check("a floor grid and a ceiling grid", !!fG && !!cG, s1.grids.map((q) => q.kind));
// the room's own corners on the picture: where the floor meets the far wall's corners
const corner = (x, h, z) => C.project(R1.K, C.toCam(R1.K, [x, h, z], 1.5));
const fl = corner(-2, 0, 6), fr = corner(2.5, 0, 6), cl = corner(-2, 2.7, 6), cr = corner(2.5, 2.7, 6);
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
check("the floor grid's far corners sit on the floor's far corners (the room's) - within 3 % of the picture", d2(fG.pts[3], fl) < 0.03 && d2(fG.pts[2], fr) < 0.03, { far: [fG.pts[3], fG.pts[2]], room: [fl, fr] });
check("the ceiling grid's far corners on the ceiling's far corners", d2(cG.pts[3], cl) < 0.03 && d2(cG.pts[2], cr) < 0.03, { far: [cG.pts[3], cG.pts[2]], room: [cl, cr] });
check("the grids run near -> far (a floor's near edge lower, a ceiling's higher on the picture) and left -> right", fG.pts[0][1] > fG.pts[3][1] && cG.pts[0][1] < cG.pts[3][1] && fG.pts[0][0] < fG.pts[1][0] && cG.pts[3][0] < cG.pts[2][0]);
const W1 = s1.walls;
const wall = (nx, nz, d) => W1.find((w) => near(w.n[0], nx, 0.08) && near(w.n[1], nz, 0.08));
const wb = wall(0, 1), wl = wall(-1, 0), wr = wall(1, 0);
check("the walls (one SAM mask for all) split into three vertical planes: far 6 m, left 2 m, right 2.5 m", W1.length === 3 && wb && wl && wr && near(wb.d, 6, 0.3) && near(wl.d, 2, 0.15) && near(wr.d, 2.5, 0.15), W1.map((w) => ({ n: w.n, d: w.d, px: w.px })));
check("…the far wall's grid: its bottom corners on the floor's far corners, its top on the ceiling's", wb && d2(wb.pts[0], fl) < 0.035 && d2(wb.pts[1], fr) < 0.035 && d2(wb.pts[3], cl) < 0.035 && d2(wb.pts[2], cr) < 0.035, wb && { pts: wb.pts, room: [fl, fr, cr, cl] });
check("…a wall grid runs left -> right, bottom -> top", W1.every((w) => w.pts[0][0] < w.pts[1][0] && w.pts[3][1] < w.pts[0][1]));

// --- the same room, the ceiling height typed as 3.0 m (a taller room than the picture's): everything scales, eye stays
const s2 = C.solve({ W: R1.W, H: R1.H, gw: R1.gw, gh: R1.gh, D: R1.D, masks: R1.masks, set: { fov: 60, hceil: 3 } });
check("a typed ceiling height: kept, the camera = eye x it (1.667 m), the walls further in the same proportion", s2.hceil === 3 && !s2.est.hceil && near(s2.hc, 3 * 1.5 / 2.7, 0.03) && s2.walls.some((w) => near(w.n[1], 1, 0.08) && near(w.d, 6 * 3 / 2.7, 0.35)), { hc: s2.hc, walls: s2.walls.map((w) => [w.n, w.d]) });
// --- 📏 the distance to a point on the far wall (camera-to-point, m): nothing typed -> it sets the metres
const px = corner(0.3, 1.2, 6), dist = Math.hypot(...C.toCam(R1.K, [0.3, 1.2, 6], 1.5));
const s3 = C.solve({ W: R1.W, H: R1.H, gw: R1.gw, gh: R1.gh, D: R1.D, masks: R1.masks, set: { fov: 60, dist: { x: px[0], y: px[1], m: dist * 1.1 } } });
check("📏 a distance (10 % more than the fit's own) with no heights typed: everything scales to it - the room 2.97 m, the far wall 6.6 m", near(s3.hceil, 2.7 * 1.1, 0.06) && near(s3.hc, 1.65, 0.05) && !s3.est.hc && s3.walls.some((w) => near(w.n[1], 1, 0.08) && near(w.d, 6.6, 0.35)) && near(s3.check, dist * 1.1, 1e-3), { hc: s3.hc, hceil: s3.hceil, check: s3.check, walls: s3.walls.map((w) => [w.n, w.d]) });
const s4 = C.solve({ W: R1.W, H: R1.H, gw: R1.gw, gh: R1.gh, D: R1.D, masks: R1.masks, set: { fov: 60, hceil: 2.7, dist: { x: px[0], y: px[1], m: 20 } } });
check("📏 with a height typed the distance is a CHECK: the fit's own distance said, nothing scaled", near(s4.check, dist, 0.25) && near(s4.hc, 1.5, 0.03), { check: s4.check, dist });
// --- a typed tilt wins over the fit
const s5 = C.solve({ W: R1.W, H: R1.H, gw: R1.gw, gh: R1.gh, D: R1.D, masks: R1.masks, set: { fov: 60, tilt: 2 } });
check("a typed tilt is kept (not estimated)", s5.tilt === 2 && !s5.est.tilt);
// --- a noisy depth (the model is not exact) still lands close
const R2 = room({ fov: 75, tilt: 5, hc: 1.2, ceil: 2.6, xl: -1.8, xr: 1.8, zb: 5, pad: 0.1, noise: 0.02 });
const s6 = C.solve({ W: R2.W, H: R2.H, gw: R2.gw, gh: R2.gh, D: R2.D, masks: R2.masks, set: { fov: 75 } });
check("a noisy depth (± 1 %), tilted 5° UP, a wider lens: the tilt within 1°, eye / room within 3 %, three walls", near(s6.tilt, 5, 1) && near(s6.eye, 1.2 / 2.6, 0.03) && s6.walls.length === 3, { tilt: s6.tilt, eye: s6.eye, walls: s6.walls.length });
// --- outdoors: no ceiling, the camera height + tilt typed -> the ground grid from the camera alone (no depth needed)
const R3 = room({ fov: 60, tilt: -3, hc: 1.7, xl: null, xr: null, zb: 40 });
const s7 = C.solve({ W: R3.W, H: R3.H, gw: R3.gw, gh: R3.gh, D: null, masks: { floor: R3.masks.floor }, set: { fov: 60, tilt: -3, hc: 1.7 } });
const gr = g(s7, "floor")[0], gp = C.project(R3.K, C.toCam(R3.K, [gr.box[2], 0, gr.box[3]], 1.7));
check("outdoors (no ceiling, no depth): camera height + tilt alone put the ground grid on the ground, a ceiling grid over it for the 📐 plane", !!gr && near(gr.pts[2][0], gp[0], 1e-3) && near(gr.pts[2][1], gp[1], 1e-3) && g(s7, "ceiling")[0] && g(s7, "ceiling")[0].from === "floor" && s7.walls.length === 0, s7.grids.map((q) => q.kind));
check("…a ground farther away is nearer the horizon on the picture", gr.pts[3][1] < gr.pts[0][1] && gr.pts[3][1] > C.horizonOf(R3.K));
const s8 = C.solve({ W: 320, H: 240, gw: 320, gh: 240, D: R1.D, masks: { wall: R1.masks.wall }, set: {} });
check("no floor / ceiling / distance: said (the walls need metres), the tilt a guess", s8.walls.length === 0 && s8.notes.some((t) => /not in metres/.test(t)) && s8.notes.some((t) => /tilt is a guess/.test(t)), s8.notes);
// --- 3.275.1 (Tim's room is seen at an angle): a room turned 25° to the camera, NO depth - the walls from the ceiling's outline
const R4 = room({ fov: 80, tilt: -3, hc: 1.0, ceil: 2.7, xl: -2.5, xr: 1.2, zb: 5.5, yaw: 25 });
const s9 = C.solve({ W: R4.W, H: R4.H, gw: R4.gw, gh: R4.gh, D: null, masks: { floor: R4.masks.floor, ceiling: R4.masks.ceiling }, set: { fov: 80, tilt: -3, hc: 1.0, hceil: 2.7 } });
const ya = 25 * Math.PI / 180, rw = (xr, h, zr) => [Math.cos(ya) * xr + Math.sin(ya) * zr, h, -Math.sin(ya) * xr + Math.cos(ya) * zr];   // the room's point -> world
const nF = [Math.sin(ya), Math.cos(ya)], fw4 = s9.walls.find((w) => Math.abs(w.n[0] - nF[0]) < 0.05 && Math.abs(w.n[1] - nF[1]) < 0.05);
check("no depth: the walls from the ceiling's outline - the far wall turned 25° (its normal), 5.5 m away; the side walls at 2.5 / 1.2 m", !!fw4 && Math.abs(fw4.d - 5.5) < 0.12 && s9.walls.some((w) => Math.abs(w.d - 2.5) < 0.12) && s9.walls.some((w) => Math.abs(w.d - 1.2) < 0.1) && s9.from.walls === "the ceiling's outline", s9.walls.map((w) => [w.n, w.d, w.px]));
check("…the room's turn said (25°)", Math.abs(Math.abs(s9.from.turn) - 25) < 1.5, s9.from);
const f4 = g(s9, "floor")[0], c4 = g(s9, "ceiling")[0], P4 = (w) => C.project(R4.K, C.toCam(R4.K, w, 1.0));
const fl4 = P4(rw(-2.5, 0, 5.5)), fr4 = P4(rw(1.2, 0, 5.5)), cl4 = P4(rw(-2.5, 2.7, 5.5)), cr4 = P4(rw(1.2, 2.7, 5.5));
check("…the floor and ceiling grids turned with the room: their far corners on the room's far corners", d2(f4.pts[3], fl4) < 0.03 && d2(f4.pts[2], fr4) < 0.03 && d2(c4.pts[3], cl4) < 0.03 && d2(c4.pts[2], cr4) < 0.03, { floor: [f4.pts[3], f4.pts[2]], room: [fl4, fr4], ceil: [c4.pts[3], c4.pts[2]], croom: [cl4, cr4] });
check("…every grid corner in front of the lens (the near edge pulled in where a turned box would reach behind it)", s9.grids.every((q) => q.pts.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))));
const s10 = C.solve({ W: R4.W, H: R4.H, gw: R4.gw, gh: R4.gh, D: null, masks: { floor: R4.masks.floor, ceiling: R4.masks.ceiling }, set: { tilt: -3, hc: 1.0, hceil: 2.7 } });
check("the lens NOT typed: found as the one that makes the walls square (80° ± 2), said as estimated", Math.abs(s10.fov - 80) < 2 && s10.est.fov && s10.from.fov === "the walls square", { fov: s10.fov, from: s10.from });
check("…each wall once (a step in the ceiling's edge does not make a second one)", s10.walls.every((w, i) => !s10.walls.slice(0, i).some((v) => v.n[0] * w.n[0] + v.n[1] * w.n[1] > 0.98)), s10.walls.map((w) => [w.n, w.d]));
check("gridOf: a quad's grid lines (n + 1 each way, x 2)", C.gridOf(fG.pts, 4).length === 10);
// wiring
const L = read("ext", "imageeditdock", "pclights.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts;
check("pclightcam.js in the dock right after pclights.js", EX.indexOf("pclightcam.js") === EX.indexOf("pclights.js") + 1);
check("pclights: ✨ Fit grids solves with the layer's AI depth + its SAM surfaces + what was typed, the ceiling grid = the 📐 light plane, the Eye from the fit", /const C = CAM\(\); if \(!C\) return null;/.test(L) && /C\.solve\(\{ W: S\.w, H: S\.h, gw, gh, D, masks: \{ floor: mk\((?:"floor"|\["floor", "rug"\])\), ceiling: mk\("ceiling"\), wall: mk\("wall"\) \}, set: Q\.camera/.test(L) && /async function fitGrids\(/.test(L) && /const plane = \{ pts: clone\(ce\.pts\)/.test(L) && /eye: Math\.round\(clamp\(r\.eye \* 100/.test(L));
check("Properties: 📷 Camera - lens (° / mm), tilt, camera height, ceiling height, 📏 distance, ✨ Fit grids, 👁 grids", ["fov", "focal", "tilt", "hc", "hceil", "dist"].every((k) => L.includes('fld("' + k + '"')) && /data-ltc="fit"/.test(L) && /data-ltc="showGrids"/.test(L) && /data-ltc="pick"/.test(L));
check("the overlay: the grids + the horizon line (dragged = the tilt), the grids' corners dragged", /k: "hz"/.test(L) && /k: "gc"/.test(L) && /tiltAt\(/.test(L));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
