#!/usr/bin/env node
/* bitGen Studio 3.271.0 - 💡 lights, Tim's notes on a real room: the white dot = a spot's TARGET (+ its cone), the 📐 light plane (a
 * perspective grid - lights on it move along it, smaller / flatter further away), a camera white balance and bounce light
 * (ext/imageeditdock/pclights.js); wiring (a click on a light layer in Layers opens the light tools). */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pclights.js"), R = require("../ext/imageeditdock/pcrelight.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };

// white balance
const w30 = P.wbRGB(3000, 4000), k30 = P.kelvinRGB(3000), same = P.wbRGB(3000);
check("📷 WB 4000 K: a 3000 K lamp still warm (red > blue) but much less orange than raw 3000 K", w30[0] === 255 && w30[2] > k30[2] + 40 && w30[2] < 255, { w30, k30 });
check("no WB = the raw Kelvin colour (as before); a lamp AT the WB = white", same.join() === k30.join() && P.wbRGB(4000, 4000).every((v) => v >= 254));

// the plane
const pl = P.planeOf({ pts: P.PLANE0 });
check("planeOf: a homography of the default ceiling quad; its corners are (0,0) (1,0) (1,1) (0,1)", !!pl && P.planeJ(pl, 1, 1).x > 0.67 && Math.abs(P.planeJ(pl, 0, 0).x - 0.02) < 1e-6 && Math.abs(P.planeJ(pl, 1, 1).y - 0.3) < 1e-6);
const near = P.planeJ(pl, pl.ref[0], pl.ref[1]), mid = P.planeJ(pl, 0.5, 0.5), far = P.planeJ(pl, 0.5, 1.5);
check("k = 1 where the plane meets the picture's top middle (3.272.0: not its near edge - that can be off the picture), smaller further away (past the far edge too)", Math.abs(near.k - 1) < 1e-6 && Math.abs(near.y - 0.02) < 1e-6 && mid.k < 0.8 && far.k < mid.k && far.k > 0, [near.k, mid.k, far.k]);
const wide = P.planeOf({ pts: [[-0.6, 0], [1.6, 0], [0.87, 0.27], [0.12, 0.27]] }), wy = P.toPlane(wide, 0.5, 0.25);
check("…the same with the near corners dragged far off the picture: a light just under the far edge keeps a sensible size (k across, ~1 / distance)", P.planeJ(wide, wy[0], wy[1]).k > 0.2 && P.planeJ(wide, wy[0], wy[1]).k < 0.6, P.planeJ(wide, wy[0], wy[1]).k);
const uv = P.toPlane(pl, mid.x, mid.y);
check("toPlane is planeJ backwards (a round trip)", Math.abs(uv[0] - 0.5) < 1e-6 && Math.abs(uv[1] - 0.5) < 1e-6, uv);
check("toPlane past the horizon = null (the plane does not go there)", P.toPlane(pl, 0.5, 0.95) === null, P.toPlane(pl, 0.5, 0.95));
const fl = P.planeJ(pl, 0.5, 0.5, 1360, 768);
check("flat: on a ceiling the plane's 'away' axis is much shorter on screen than its 'across' axis (a circle = a flat ellipse)", Math.hypot(...fl.jv) < Math.hypot(...fl.ju) * 0.5, [fl.ju, fl.jv]);
const pls = P.planeLights([{ type: "spot", x: 0, y: 0, pu: 0.5, pv: 0.8, reach: 60, height: 30 }, { type: "point", x: 0.2, y: 0.9, reach: 60 }], { pts: P.PLANE0 });
const J8 = P.planeJ(pl, 0.5, 0.8);
check("planeLights: a light on the plane placed by (pu, pv), its reach / height scaled by k; one not on it untouched", Math.abs(pls[0].x - J8.x) < 1e-9 && Math.abs(pls[0].reach - 60 * J8.k) < 1e-9 && Math.abs(pls[0].height - 30 * J8.k) < 1e-9 && pls[1].x === 0.2 && pls[1].reach === 60, pls);
check("planeGrid: 9 lines across + 12 lines away (8 cells, 3 past the far edge)", P.planeGrid(pl, 8, 3).length === 9 + 12);

// a spot's target
const W = 64, H = 64, flat = new Float32Array(W * H).fill(0.5), N = R.normals(flat, W, H, 60), lum = (m, x, y) => { const i = (y * W + x) * 3; return m.f[i] + m.f[i + 1] + m.f[i + 2]; };
const o = { dim: 60, shine: 0, shape: 60, shadows: false };
const base = { type: "spot", x: 0.5, y: 0.5, kelvin: 4000, lumens: 4000, height: 15, reach: 80, cone: 50, aim: [0, 1], tilt: 0.3 };
const tr = P.lightMap2(flat, N, W, H, [Object.assign({}, base, { tx: 0.85, ty: 0.5 })], null, o), tl = P.lightMap2(flat, N, W, H, [Object.assign({}, base, { tx: 0.15, ty: 0.5 })], null, o);
check("the target decides where a spot points (its aim ignored): target right = the right lit, target left = the left", lum(tr, 54, 32) > lum(tr, 10, 32) * 1.5 && lum(tl, 10, 32) > lum(tl, 54, 32) * 1.5, [lum(tr, 54, 32), lum(tr, 10, 32), lum(tl, 10, 32)]);
const cs = P.coneShape(Object.assign({}, base, { tx: 0.5, ty: 0.9, cone: 90 }), 1000, 1000);
check("coneShape: the cone's circle at the target, radius = distance x tan(cone / 2) (90° at 400 px = 400), inner = full strength, flattened", Math.abs(cs.r - 400) < 1e-6 && cs.ri < cs.r && cs.cx === 500 && Math.abs(cs.cy - 900) < 1e-9 && cs.flat < 1, cs);
check("glow carries the plane place (pu / pv) to draw it flat", P.glow([{ type: "spot", x: 0.5, y: 0.2, pu: 0.4, pv: 0.3, kelvin: 3000, lumens: 700 }])[0].pu === 0.4);

// a light IN the plane does not light the plane (a downlight's ceiling stays dark round it - its flat glow is drawn instead)
const PM = P.planeMask({ pts: P.PLANE0 }, W, H);
check("planeMask: 1 on the ceiling (inside the quad), 0 below its far edge (the wall / floor)", PM[3 * W + 32] === 1 && PM[40 * W + 32] === 0, [PM[3 * W + 32], PM[40 * W + 32]]);
const dl = P.planeLights([{ type: "spot", x: 0, y: 0, pu: 0.5, pv: 0.2, tx: 0.5, ty: 0.8, kelvin: 4000, lumens: 4000, height: 3, reach: 80, cone: 90, aim: [0, 1] }], { pts: P.PLANE0 });
const mOn = P.lightMap2(flat, N, W, H, dl, null, Object.assign({}, o, { planeMask: PM })), mOff = P.lightMap2(flat, N, W, H, dl, null, o), cy = Math.round(dl[0].y * H) + 3;
check("…a downlight on the plane: no light on the ceiling next to it, the same light below the plane", lum(mOn, 32, cy) < lum(mOff, 32, cy) && Math.abs(lum(mOn, 32, 50) - lum(mOff, 32, 50)) < 1e-6, [lum(mOn, 32, cy), lum(mOff, 32, cy)]);
const deep = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) deep[y * W + x] = y < 20 ? 0.1 : 0.95;   // a guessed depth: the floor far nearer than the ceiling
const t2 = P.emitters({ type: "spot", x: 0.5, y: 0.1, tx: 0.5, ty: 0.9, cone: 60, kelvin: 4000, lumens: 1000, height: 3 }, W, H, deep, 20, 64)[0];
check("a target's cone stays within ~27° of the picture (a guessed depth never turns it toward the viewer / back at its ceiling)", Math.abs(t2.dir[2]) <= 0.45 && t2.dir[1] > 0.85, t2.dir);

// bounce + white balance in the map
const alb = new Uint8Array(W * H * 4); for (let j = 0; j < W * H; j++) { alb[j * 4] = 200; alb[j * 4 + 1] = 120; alb[j * 4 + 2] = 60; alb[j * 4 + 3] = 255; }   // a warm wooden floor
const bulb = [{ type: "point", x: 0.5, y: 0.5, kelvin: 4000, lumens: 2000, height: 10, reach: 20 }];
const b0 = P.lightMap2(flat, N, W, H, bulb, null, o), b1 = P.lightMap2(flat, N, W, H, bulb, null, Object.assign({}, o, { bounce: 80, albedo: alb }));
const at = (m, x, y, c) => m.f[(y * W + x) * 3 + c];
check("Bounce: more light round the lit area, in the floor's colour (red up more than blue)", lum(b1, 32, 44) > lum(b0, 32, 44) && at(b1, 32, 44, 0) - at(b0, 32, 44, 0) > (at(b1, 32, 44, 2) - at(b0, 32, 44, 2)) * 2, [lum(b0, 32, 44), lum(b1, 32, 44)]);
check("Bounce 0 / no albedo = exactly as before", lum(P.lightMap2(flat, N, W, H, bulb, null, Object.assign({}, o, { bounce: 0, albedo: alb })), 32, 44) === lum(b0, 32, 44));
const warm = [{ type: "point", x: 0.5, y: 0.5, kelvin: 2700, lumens: 2000, height: 10, reach: 40 }], wa = P.lightMap2(flat, N, W, H, warm, null, o), wb = P.lightMap2(flat, N, W, H, warm, null, Object.assign({}, o, { wb: 4000 })), j0 = (32 * W + 32) * 3;
check("📷 WB 4000 on a 2700 K lamp: less orange (blue / red higher) - still warm", wb.f[j0 + 2] / wb.f[j0] > wa.f[j0 + 2] / wa.f[j0] && wb.f[j0] > wb.f[j0 + 2], [wa.f[j0] / wa.f[j0 + 2], wb.f[j0] / wb.f[j0 + 2]]);

// wiring
const L = read("ext", "imageeditdock", "pclights.js"), UI = read("ext", "imageeditdock", "pcui.js");
check("the white dot (aimXY) IS the target when set; dragging it sets tx / ty (+ aim)", /if \(L\.tx != null && L\.ty != null\) return \[L\.tx \* S\.w, L\.ty \* S\.h\]/.test(L) && /L\.tx = Math\.round\(fx \/ S\.w \* 10000\) \/ 10000/.test(L));
check("new spots / downlights get a target (straight down from a downlight, shorter further away on the plane)", /L\.tx = clamp\(L\.x \+ a\[0\] \/ l \* dd/.test(L));
check("the plane: corners dragged (k: pc), lights placed on it (pu / pv) when shown, moved along it (placeAt / toPlane), right-click ▸ On the light plane", /k: "pc", c/.test(L) && /function placeAt/.test(L) && /📐 On the light plane/.test(L) && /data-lt="plane"/.test(L));
check("glows / fixtures on the plane drawn IN it (inPlane: the plane's local axes)", /function inPlane/.test(L) && /drawGlow\(g, W, H, inFront, opts\.wb, PL(, WP)?\)/.test(L));   // 3.276.0: + WP (wall lights on a wall grid)
check("a NEW light layer starts with WB 4000 + Bounce 40 (+ 3.272.0: Diffuse 70, Reflect 35, Eye 55); an old one keeps its look", /L \? \{\} : \{ wb: 4000, bounce: 40, diffuse: 70, reflect: 35, eye: 55 \}/.test(L) && /if \(L\) \{ delete kept\.wb; delete kept\.bounce; delete kept\.diffuse; delete kept\.reflect; delete kept\.eye; \}/.test(L));
check("Layers: a click on a light layer row opens the light tools (E.onLayerRowClick) - the last one used", /if \(E\.onLayerRowClick\) E\.onLayerRowClick\(Ly\)/.test(UI) && /E\.onLayerRowClick = \(Ly\) =>/.test(L) && /store\.get\("tool", "light_down"\)/.test(L));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
