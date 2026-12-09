#!/usr/bin/env node
/* bitGen Studio 3.279.0 - 📦 the room box (B1 of claude/PROPOSAL-ROOM-BOX.md, ext/imageeditdock/pcroombox.js): a box made here with a
 * known camera -> its faces as the light layer's grids (floor, ceiling, back / left / right walls, the front hidden, a wall the camera is
 * outside of left out), the re-solve (the box + the camera from where its corners are on the picture - from a wrong start, a corner
 * dragged, Shift = the camera kept, a typed height kept), the draw (two clicks on the back wall's foot), ✨ Fit grids -> a box, a light
 * carried with the box, the room scaled; and the wiring in pclights.js (the faces ARE the grids, the corners are the handles, Properties
 * ▸ 📦 Room box, the top bar's 📦, the dock's script list). */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcroombox.js"), C = require("../ext/imageeditdock/pclightcam.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const W = 800, H = 600, cam = { fov: 62, tilt: -6, hc: 1.5 }, box = { turn: 12, x0: -2, z0: -1, L: 4.5, W: 7, H: 2.7 };
const K = C.camera({ fov: cam.fov, tilt: cam.tilt, W, H }), proj = (w) => C.project(K, C.toCam(K, w, cam.hc));

// the corners and the frame
const CW = B.corners(box), A = B.axes(12);
check("8 corners: the floor's near-left / near-right / far-right / far-left, then the ceiling's; turn 12° = its axes turned (u across, n away)", CW.length === 8 && near(CW[4][1], 2.7, 1e-9) && near(CW[0][1], 0, 1e-9) && near(A.u[0], Math.cos(12 * Math.PI / 180), 1e-12) && near(A.n[1], Math.cos(12 * Math.PI / 180), 1e-12) && near(A.u[0] * A.n[0] + A.u[1] * A.n[1], 0, 1e-12));
const lc = B.local(box, CW[2]);
check("world <-> the box's frame round trip (the far-right floor corner = (x0 + L, z0 + W, 0))", near(lc[0], 2.5, 1e-9) && near(lc[1], 6, 1e-9) && near(lc[2], 0, 1e-9), lc);

// the faces
const F = B.faces(box, cam, W, H), by = (f) => F.grids.find((g) => g.face === f);
check("faces: floor, ceiling, back, left, right - the FRONT hidden", F && F.grids.map((g) => g.face).join() === "floor,ceiling,back,left,right", F && F.grids.map((g) => g.face));
check("…the ceiling's pts ARE the light plane (3.271's near-left, near-right, far-right, far-left)", JSON.stringify(F.plane.pts) === JSON.stringify(by("ceiling").pts));
const bk = by("back"), lf = by("left"), rt = by("right");
check("…the walls as pclightcam's: n pointing away from the camera, d = how far (back 6 m along n, left 2 m, right 2.5 m)", near(bk.n[0], A.n[0], 1e-3) && near(bk.n[1], A.n[1], 1e-3) && near(bk.d, 6, 1e-3) && near(lf.d, 2, 1e-3) && near(rt.d, 2.5, 1e-3) && near(lf.n[0], -A.u[0], 1e-3) && near(rt.n[0], A.u[0], 1e-3), [bk.n, bk.d, lf.d, rt.d]);
check("…the back wall's grid corners = its corners on the picture (bottom-left, bottom-right, top-right, top-left)", [3, 2, 6, 7].every((c, k) => near(bk.pts[k][0], proj(CW[c])[0], 2e-4) && near(bk.pts[k][1], proj(CW[c])[1], 2e-4)), bk.pts);
const mid = C.wallAt(bk, 0.5, 0.5, 2.7), mb = B.local(box, mid);
check("…pclightcam.wallAt on a box wall = the middle of the box's back wall (s / n / d agree)", near(mb[0], 0.25, 1e-3) && near(mb[1], 6, 1e-3) && near(mb[2], 1.35, 1e-3), mb);
const onB = C.onWall(K, cam.hc, 2.7, bk, ...proj(B.world(box, 1, 6, 2)));
check("…pclightcam.onWall on a box wall finds the point (u, v) where the box says it is", onB && near(onB.u, 3 / 4.5, 1e-3) && near(onB.v, 2 / 2.7, 1e-3), onB);
check("…the near edge pulled in front of the lens (the box reaches 1 m behind you): every grid corner finite", F.near > -1 && F.grids.every((g) => g.pts.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))), F.near);
const Fo = B.faces(Object.assign({}, box, { x0: 0.5 }), cam, W, H);
check("the camera OUTSIDE the left wall (x0 = 0.5 m right of it): that wall faces the camera - left out", Fo && !Fo.grids.some((g) => g.face === "left") && Fo.grids.some((g) => g.face === "right"), Fo && Fo.grids.map((g) => g.face));
check("the back wall behind the lens (the box 2 - 8 m behind you): out of view = null", B.faces(Object.assign({}, box, { turn: 0, z0: -8, W: 6 }), cam, W, H) === null);
const fp = by("floor"), m0 = B.faceToBox(fp, 0.5, 1, box);
check("each face carries its place in the box (map): the floor's (0.5, 1) = the middle of the back wall's foot", near(m0[0], 0.25, 1e-3) && near(m0[1], 6, 1e-3) && m0[2] === 0, m0);

// the re-solve
const P = B.cornersPx(box, cam, W, H), back = [2, 3, 6, 7].map((c) => ({ c, x: P[c][0], y: P[c][1] }));
check("cornersPx: the back corners in view, the near ones behind the lens (null)", back.every((t) => t.x > 0 && t.x < 1.2 && t.y > 0 && t.y < 1) && P[0] === null && P[4] === null, P);
const r1 = B.solve({ turn: 0, x0: -1.5, z0: -1, L: 4, W: 6, H: 2.5 }, { fov: 55, tilt: 0, hc: 1.5 }, W, H, back);
check("re-solve from a WRONG start (lens 55°, level, square on, 4 x 6 x 2.5 m): the camera and the box come back (lens ±1.5°, tilt ±0.5°, turn ±1°, sizes ±0.1 m)", near(r1.cam.fov, 62, 1.5) && near(r1.cam.tilt, -6, 0.5) && near(r1.box.turn, 12, 1) && near(r1.box.L, 4.5, 0.1) && near(r1.box.z0 + r1.box.W, 6, 0.15) && near(r1.box.H, 2.7, 0.1) && r1.err < 0.002, r1);
const T = B.dragTargets(box, cam, W, H, 2, P[2][0] + 0.04, P[2][1] + 0.02), r2 = B.solve(box, cam, W, H, T), P2 = B.cornersPx(r2.box, r2.cam, W, H);
check("a corner dragged (the far-right floor one): it follows the pointer (±0.5 %), the box re-solved with the camera", Math.hypot(P2[2][0] - P[2][0] - 0.04, P2[2][1] - P[2][1] - 0.02) < 0.005 && (Math.abs(r2.cam.fov - 62) > 0.05 || Math.abs(r2.cam.tilt + 6) > 0.05), { p: P2[2], cam: r2.cam });
const Bx2 = B.corners(r2.box), e1 = [Bx2[1][0] - Bx2[0][0], Bx2[1][2] - Bx2[0][2]], e2 = [Bx2[3][0] - Bx2[0][0], Bx2[3][2] - Bx2[0][2]];
check("…it stays a SQUARE box (its floor edges at right angles, its walls upright)", near(e1[0] * e2[0] + e1[1] * e2[1], 0, 1e-9) && near(Bx2[4][0], Bx2[0][0], 1e-9) && near(Bx2[4][2], Bx2[0][2], 1e-9));
const r3 = B.dragSolve(box, cam, W, H, 2, P[2][0] + 0.04, P[2][1] + 0.02, true), P3 = B.cornersPx(r3.box, r3.cam, W, H);
check("Shift (the camera kept): a floor corner moves its two walls - lens, tilt, turn and height stay, the corner lands on the pointer", r3.cam.fov === 62 && r3.cam.tilt === -6 && r3.box.turn === 12 && r3.box.H === 2.7 && Math.hypot(P3[2][0] - P[2][0] - 0.04, P3[2][1] - P[2][1] - 0.02) < 0.002 && r3.box.L > 4.5, { b: r3.box, p: P3[2] });
const T6 = B.dragTargets(box, cam, W, H, 6, P[6][0], P[6][1] - 0.05), r4 = B.solve(Object.assign({}, box, { lock: { H: 2.7 } }), cam, W, H, T6);
check("a typed height (lock H 2.7) is kept when a ceiling corner is dragged up", near(r4.box.H, 2.7, 0.01) && r4.box.lock && r4.box.lock.H === 2.7, r4.box);
const r5 = B.dragSolve(box, cam, W, H, 6, P[6][0], P[6][1] - 0.05, true);
check("…without it, Shift-dragging a ceiling corner up = a taller room (the floor corner under it held, the walls stay)", r5.box.H > 2.85 && r5.box.turn === 12 && near(r5.box.L, 4.5, 0.02) && near(r5.box.z0 + r5.box.W, 6, 0.03), r5.box);

// the draw, the fit, a light carried, the room scaled
const dr = B.fromFloor(Object.assign({ hceil: 2.7 }, cam), W, H, P[3], P[2]);
check("📦 drawn: two clicks on the back wall's foot (left, right) -> its turn, ends and distance exactly; the room's height; it reaches behind you", dr && near(dr.turn, 12, 0.05) && near(dr.x0, -2, 0.01) && near(dr.L, 4.5, 0.01) && near(dr.z0 + dr.W, 6, 0.01) && dr.H === 2.7 && dr.z0 < 0 && dr.src === "drawn", dr);
check("…clicks above the horizon (not the floor) = null", B.fromFloor(Object.assign({ hceil: 2.7 }, cam), W, H, [0.3, 0.1], [0.7, 0.1]) === null);
const ff = B.fromFit({ grids: [{ kind: "floor", box: [-2, 1.2, 2.5, 6], axis: [Math.cos(0.1), -Math.sin(0.1)] }, { kind: "ceiling", box: [-2, 1.5, 2.5, 6] }], walls: [{}, {}], hceil: 2.6, from: {} });
check("✨ Fit grids -> a box: the floor's rectangle turned with the room, its height; between the side walls it reaches behind you", ff && near(ff.turn, 0.1 * 180 / Math.PI, 0.01) && ff.x0 === -2 && ff.L === 4.5 && ff.z0 === -0.5 && near(ff.W, 6.5, 1e-9) && ff.H === 2.6 && ff.src === "fit", ff);
check("…outdoors (no wall, the ceiling only a copy of the ground's): no box", B.fromFit({ grids: [{ kind: "floor", box: [-5, 1, 5, 30], axis: [1, 0] }, { kind: "ceiling", from: "floor", box: [-5, 1, 5, 30] }], walls: [], hceil: 2.7 }) === null);
const box2 = Object.assign({}, box, { W: 9, z0: -3, L: 5 }), F2 = B.faces(box2, cam, W, H), ce1 = by("ceiling"), ce2 = F2.grids.find((g) => g.face === "ceiling");
const uv = B.carry(ce1, box, ce2, box2, 0.5, 0.5), w1 = B.unrel(box, B.rel(box, B.faceToBox(ce1, 0.5, 0.5, box))), rr = B.rel(box2, B.faceToBox(ce2, uv[0], uv[1], box2)), r0 = B.rel(box, w1);
check("a light carried: the box made longer and deeper - a ceiling light keeps its place IN the room (same share across, away, up)", near(rr[0], r0[0], 1e-9) && near(rr[1], r0[1], 1e-9) && near(rr[2], 1, 1e-9), { rr, r0 });
const wl = B.carry(bk, box, F2.grids.find((g) => g.face === "back"), box2, 0.2, 0.7);
check("…a wall light on the back wall too (its height share kept)", near(wl[1], 0.7, 1e-9) && wl[0] > 0 && wl[0] < 1, wl);
const sc = B.scale(box, 2), Ps = B.cornersPx(sc, Object.assign({}, cam, { hc: 3 }), W, H);
check("the room scaled with the camera (a typed camera / ceiling height, the picture kept): the corners do not move", [2, 3, 6, 7].every((c) => near(Ps[c][0], P[c][0], 1e-3) && near(Ps[c][1], P[c][1], 1e-3)) && sc.H === 5.4);

// the wiring
const L = read("ext", "imageeditdock", "pclights.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts;
check("pcroombox.js in the dock right after pclightcam.js", EX.indexOf("pcroombox.js") === EX.indexOf("pclightcam.js") + 1);
check("pclights: ✨ Fit grids BUILDS the box indoors - its faces are the grids, the camera's ceiling = its height", /RB\(\)\.fromFit\(r\)/.test(L) && /if \(BF\) grids = BF\.grids/.test(L) && /hceil: box\.H/.test(L));
check("…boxOnto: the box -> camfit + grids + the 📐 plane + the Eye; the lights carried (pu / pv on the ceiling, wg on a wall by its face)", /function boxOnto\(/.test(L) && /B\.carry\(ceO, oldB, ceN/.test(L) && /g\.face === face/.test(L));
check("…the corners are the handles (k bc, re-solved from the drag's start; Shift keeps the camera); no free grid / plane corners while a box is there", /return \{ k: "bc", c \}/.test(L) && /B\.dragSolve\(d\.box0, d\.cam0/.test(L) && /d\.shift/.test(L) && /gridsOn\(\) && !BX/.test(L) && /planeShown\(\) && !BX/.test(L));
check("…an edited box keeps itself when the camera is typed (the lens / tilt re-solve round it, a height scales the room, 📏 through the box)", /P0\.box\.src !== "fit"/.test(L) && /function boxCamera\(/.test(L) && /RB\(\)\.scale\(b0, k\)/.test(L) && /function boxRay\(/.test(L));
check("Properties ▸ 📦 Room box: L, W, H, Turn, 📦 Draw again / a box, ⬚ Free grids; the top bar's 📦 Box / Hide box (the 📐 plane only for an old layer)", ["L", "W", "H", "turn"].every((k) => L.includes('bf("' + k + '"')) && /data-ltb="draw"/.test(L) && /data-ltb="free"/.test(L) && /data-lt="boxDraw"/.test(L) && /data-lt="boxShow"/.test(L));
check("📦 drawn: two clicks on the floor (Esc cancels)", /function boxClick\(/.test(L) && /RB\(\)\.fromFloor\(/.test(L) && /e\.key === "Escape" && boxPick/.test(L));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
