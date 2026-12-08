#!/usr/bin/env node
/* bitGen Studio 3.251.0 (+3.252.0 L2, +3.253.0 L3 HDRI, +3.254.0 layers in front) - 💡 the lights tool's maths (ext/imageeditdock/pclights.js): Kelvin colours, lumens, the sun by height /
 * horizon / time of day, typed emitters (point, spot cone + aim, wall, tube), lightMap2 on made-up depth fields, the glows; wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pclights.js"), R = require("../ext/imageeditdock/pcrelight.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const W = 64, H = 64, flat = new Float32Array(W * H).fill(0.5), N = R.normals(flat, W, H, 60);
const lum = (m, x, y) => { const i = (y * W + x) * 3; return m.f[i] + m.f[i + 1] + m.f[i + 2]; };
const o = { dim: 60, shine: 0, shape: 60, shadows: false };

const k27 = P.kelvinRGB(2700), k65 = P.kelvinRGB(6500), k10 = P.kelvinRGB(10000);
check("Kelvin: 2700 K warm (red > blue), 6500 K near white, 10000 K blue", k27[0] === 255 && k27[2] < 120 && Math.min(...k65) > 240 && k10[2] === 255 && k10[0] < 230, { k27, k65, k10 });
check("lumens: 1000 lm = 1, 4 x the lumens = twice as strong, none = 0", P.lumensI(1000) === 1 && Math.abs(P.lumensI(4000) - 2) < 1e-9 && P.lumensI(0) === 0);
const noon = P.sunState({ byTime: true, time: 12 }), dawn = P.sunState({ byTime: true, time: 6.75 }), night = P.sunState({ byTime: true, time: 23 });
check("the sun by time of day: noon high and white, early morning low, warm, from the left; at night no sun (a dim sky only)", noon.el > 60 && dawn.el < 15 && dawn.el > 0 && dawn.kelvin < 3200 && noon.kelvin > 5000 && dawn.az < 0 && night.I === 0 && night.skyI > 0, { noon: [noon.el, noon.kelvin], dawn: [dawn.el, dawn.kelvin, dawn.az], night: [night.I, night.skyI] });
const left = P.sunState({ height: 20, horizon: -90 });
check("the sun by height / horizon: -90 = from the left (dir x < 0), up the picture (dir y < 0)", left.dir[0] < -0.8 && left.dir[1] < 0, left.dir);

const pt = P.lightMap2(flat, N, W, H, [{ type: "point", x: 0.5, y: 0.5, kelvin: 4000, lumens: 2000, height: 20, reach: 40 }], null, o);
check("a bulb in the middle: brightest under it, darker at the corner", lum(pt, 32, 32) > lum(pt, 2, 2) * 1.3, [lum(pt, 32, 32), lum(pt, 2, 2)]);
const sp = P.lightMap2(flat, N, W, H, [{ type: "spot", x: 0.5, y: 0.5, kelvin: 4000, lumens: 4000, height: 15, reach: 80, cone: 50, aim: [1, 0], tilt: 0.3 }], null, o);
check("a spot aimed right: the right side lit, the left side not", lum(sp, 52, 32) > lum(sp, 12, 32) * 1.5, [lum(sp, 52, 32), lum(sp, 12, 32)]);
const wl = P.lightMap2(flat, N, W, H, [{ type: "wall", x: 0.5, y: 0.5, kelvin: 2700, lumens: 1500, height: 10, reach: 60, cone: 170, aim: [0, -1], tilt: 0 }], null, o);
check("a wall light aimed up: above it lit, below it dark", lum(wl, 32, 14) > lum(wl, 32, 50) * 1.3, [lum(wl, 32, 14), lum(wl, 32, 50)]);
const tb = P.lightMap2(flat, N, W, H, [{ type: "line", x: 0.15, y: 0.5, x2: 0.85, y2: 0.5, kelvin: 4000, lumens: 3000, height: 10, reach: 30 }], null, o);
check("a tube across the middle: lit all along it, dark far above", lum(tb, 14, 32) > lum(tb, 14, 4) * 1.3 && lum(tb, 50, 32) > lum(tb, 50, 4) * 1.3 && Math.abs(lum(tb, 20, 32) - lum(tb, 44, 32)) < 0.2 * lum(tb, 20, 32));
const warm = P.lightMap2(flat, N, W, H, [{ type: "point", x: 0.5, y: 0.5, kelvin: 2200, lumens: 3000, height: 20, reach: 60 }], null, o), at = (32 * W + 32) * 3;
check("a 2200 K light makes the picture warmer (red > blue)", warm.f[at] > warm.f[at + 2] * 1.1, [warm.f[at], warm.f[at + 2]]);
// a bump (a dome) lit by the sun from the left: its left side brighter than its right
const dome = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const r = Math.hypot(x - 32, y - 32) / 24; dome[y * W + x] = r < 1 ? Math.sqrt(1 - r * r) : 0; }
const ND = R.normals(dome, W, H, 80), sm = P.lightMap2(dome, ND, W, H, [], { on: true, height: 15, horizon: -80, lumens: 4000, sky: 0 }, Object.assign({}, o, { shape: 80 }));
check("the sun from the left on a dome: its left flank lit, the right flank in shade", lum(sm, 14, 32) > lum(sm, 50, 32) * 1.3, [lum(sm, 14, 32), lum(sm, 50, 32)]);
const off = P.lightMap2(flat, N, W, H, [{ type: "point", x: 0.5, y: 0.5, kelvin: 4000, lumens: 2000, height: 20, reach: 40, hidden: true }], { on: false }, o);
check("a hidden light / the sun off: only the dimmed picture", Math.abs(lum(off, 32, 32) - lum(off, 2, 2)) < 1e-6);
const gl = P.glow([{ type: "point", x: 0.2, y: 0.3, kelvin: 2700, lumens: 800 }, { type: "point", x: 0.6, y: 0.3, kelvin: 2700, lumens: 800, show: "invisible" }, { type: "line", x: 0.1, y: 0.8, x2: 0.5, y2: 0.8, kelvin: 4000, lumens: 2000 }]);
check("glows: one per visible light (an invisible one none), a tube's glow runs along it", gl.length === 2 && gl[0].x === 0.2 && gl[1].x2 === 0.5);
check("the group: ☀ Sun first, then streetlight, lamp post, stadium, hanging, down, wall, tube, bulb (+ 3.270.0: the 🪧 sign backlight)", P.TOOLS.map((t) => t[0]).join() === "light_sun,light_street,light_lamppost,light_stadium,light_hanging,light_down,light_wall,light_tube,light_bulb,light_sign");
// 3.252.0 (L2): soft shadows by size, fixtures, the 3D gizmo
const wall = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) wall[y * W + x] = x >= 28 && x <= 31 && y >= 16 && y <= 48 ? 1 : 0;
const NW = R.normals(wall, W, H, 80), lt = (soft) => P.lightMap2(wall, NW, W, H, [{ type: "point", x: 0.1, y: 0.5, kelvin: 5000, lumens: 3000, height: 8, reach: 120, soft }], null, Object.assign({}, o, { shadows: true, shape: 80 }));
const edge = (m) => { let mx = 0; for (let x = 33; x < 60; x++) mx = Math.max(mx, Math.abs(lum(m, x + 1, 30) - lum(m, x, 30))); return mx; };
const hard = lt(0), softL = lt(100);
check("Soft: a big light's shadow edge is softer than a small one's (behind a wall)", edge(softL) < edge(hard) * 0.8, [edge(hard), edge(softL)]);
const kinds = ["street", "lamppost", "stadium", "hanging", "down", "wall", "tube", "bulb"], fx = kinds.map((k) => P.fixtureShapes({ kind: k, x: 0.5, y: 0.4, x2: 0.7, y2: 0.4 }, 640, 400));
check("fixtures: a shape set for every kind, each with a lit part; the stadium a bank of 8 lamps; a hanging light's cord from the top", fx.every((f) => f.length >= 2 && f.some((q) => q.emit)) && fx[2].filter((q) => q.emit).length === 8 && fx[3][0].pts[0][1] === 0, fx.map((f) => f.length));
check("…size scales them", (() => { const a = P.fixtureShapes({ kind: "down", x: 0.5, y: 0.5 }, 640, 400)[0], b = P.fixtureShapes({ kind: "down", x: 0.5, y: 0.5, size: 2 }, 640, 400)[0]; return Math.abs(b.w / a.w - 2) < 1e-9; })());
const gz = P.gizmo(100, 100, 40);
check("the 3D gizmo: X to the right, Y up, Z down-left (toward you)", gz.x[0] === 140 && gz.y[1] === 60 && gz.z[0] < 100 && gz.z[1] > 100);
// 3.253.0 (L3): HDRI environments + the gloss mask
const hdr = (w, h, rows, rle) => {   // a hand-made Radiance file: rows = [[r,g,b,e] per pixel] per row
  const head = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`, "latin1"), parts = [head];
  for (const row of rows) {
    if (!rle) { parts.push(Buffer.from(row.flat())); continue; }
    parts.push(Buffer.from([2, 2, w >> 8, w & 255]));
    for (let c = 0; c < 4; c++) { const ch = row.map((p) => p[c]); parts.push(Buffer.from([128 + 3, ch[0]]), Buffer.from([w - 3, ...ch.slice(3)])); }   // a run of 3, then the rest as they are
  }
  return new Uint8Array(Buffer.concat(parts));
};
const flatH = P.parseHDR(hdr(2, 2, [[[128, 64, 32, 129], [0, 0, 0, 0]], [[255, 255, 255, 136], [128, 128, 128, 128]]], false));
check(".hdr (flat): size, RGBE decoded (128,64,32 @ 129 = 1, .5, .25; e 0 = black)", flatH.w === 2 && flatH.h === 2 && flatH.rgb[0] === 1 && flatH.rgb[1] === 0.5 && flatH.rgb[2] === 0.25 && flatH.rgb[3] === 0 && flatH.rgb[6] === 255, Array.from(flatH.rgb));
const rleRow = Array.from({ length: 10 }, (_, i) => (i < 3 ? [128, 128, 128, 129] : [128, 0, 0, 130]));
const rleH = P.parseHDR(hdr(10, 1, [rleRow], true));
check(".hdr (run-length): a run of 3 then literal pixels", rleH.w === 10 && rleH.rgb[0] === 1 && rleH.rgb[6] === 1 && rleH.rgb[9] === 2 && rleH.rgb[10] === 0 && rleH.rgb[27] === 2, Array.from(rleH.rgb.slice(0, 12)));
let bad = ""; try { P.parseHDR(new Uint8Array(Buffer.from("PNG nope"))); } catch (e) { bad = e.message; }
check(".hdr: something else is refused plainly", /not a Radiance/.test(bad), bad);
const uni = { w: 32, h: 16, rgb: new Float32Array(32 * 16 * 3).fill(1) }, ui = P.irradiance(uni, 16, 8);
check("irradiance: a uniform environment of 1 gives about 1 whichever way a surface faces", Array.from(ui.rgb).every((v) => Math.abs(v - 1) < 0.04), [Math.min(...ui.rgb), Math.max(...ui.rgb)]);
const right = { w: 32, h: 16, rgb: new Float32Array(32 * 16 * 3) };
for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const d = P.envDir((x + 0.5) / 32, (y + 0.5) / 16); if (d[0] > 0.3) right.rgb.fill(3, (y * 32 + x) * 3, (y * 32 + x) * 3 + 3); }
const rv = P.makeEnv(right, "right"), at3 = (d) => P.sampleEq(rv.irr, d, 0)[0];
check("an environment bright on the right: a surface facing right gets far more than one facing left", at3([1, 0, 0]) > at3([-1, 0, 0]) * 5, [at3([1, 0, 0]), at3([-1, 0, 0])]);
check("…and Turn° 180 swaps the sides", P.sampleEq(rv.irr, [-1, 0, 0], 180)[0] > P.sampleEq(rv.irr, [1, 0, 0], 180)[0] * 5);
check("makeEnv: any brightness evened out (a sphere average of 0.5), shrunk to 64 x 32", rv.env.w === 64 && rv.env.h === 32 && (() => { const n = P.normEnv(rv.env, 0.5), m = P.normEnv(n, 0.5); return Math.abs(m.rgb.reduce((a, v) => Math.max(a, v), 0) - n.rgb.reduce((a, v) => Math.max(a, v), 0)) < 1e-4; })());
const eo = (V, mask, gloss) => Object.assign({}, o, { dim: 100, env: { env: V.env, irr: V.irr, rot: 0, exposure: 0, strength: 100, gloss: gloss == null ? 0 : gloss, mask } });
const ed = P.lightMap2(dome, ND, W, H, [], null, Object.assign(eo(rv), { shape: 80 }));
check("an HDRI bright on the right lights a dome's right flank, not its left", lum(ed, 50, 32) > lum(ed, 14, 32) * 1.5, [lum(ed, 50, 32), lum(ed, 14, 32)]);
const st5 = P.makeEnv(P.envPreset("studio"), "studio");
check("built-ins: Studio, Sunset, Overcast sky, Night street; the studio's softboxes light what faces you more than what faces away", Object.keys(P.ENVS).join() === "studio,sunset,overcast,night" && P.sampleEq(st5.irr, [0, 0, 1], 0)[0] > P.sampleEq(st5.irr, [0, 0, -1], 0)[0] * 2
  && ["sunset", "overcast", "night"].every((k) => { const e = P.envPreset(k); return e.w === 64 && e.h === 32 && e.rgb.some((v) => v > 0); }));
const half = new Float32Array(W * H); for (let j = 0; j < W * H; j++) half[j] = (j % W) < W / 2 ? 1 : 0;
const sv = P.makeEnv(P.envPreset("studio"), "s"), noG = P.lightMap2(dome, ND, W, H, [], null, Object.assign(eo(sv, null, 0), { shape: 80 })), gm = P.lightMap2(dome, ND, W, H, [], null, Object.assign(eo(sv, half, 100), { shape: 80 }));
const shn = (m, x, y) => { const i = (y * W + x) * 3; return m.s[i] + m.s[i + 1] + m.s[i + 2]; };
check("Gloss 0: no reflection at all", noG.s.every((v) => v === 0));
check("Gloss on the selection: only the selected half reflects the HDRI (left: shine, right: none)", shn(gm, 16, 30) > 0.01 && shn(gm, 48, 30) === 0, [shn(gm, 16, 30), shn(gm, 48, 30)]);
const sel = new Uint8Array(100 * 50); for (let y = 0; y < 50; y++) for (let x = 0; x < 50; x++) sel[y * 100 + x] = 255;
const mk = P.maskFromSel(sel, 100, 50, 20), mg = P.maskGrid(mk, 10, 5);
check("the selection kept as a small mask (at most 20 a side here) and laid on the light grid", mk.w === 20 && mk.h === 10 && mg[0] === 1 && mg[9] === 0, [mk.w, mk.h, mg[0], mg[9]]);
const pk = P.packEnv(Object.assign({}, sv, { rot: 45, gloss: 70, from: "sel", mask: mk })), back = P.unpackEnv(JSON.parse(JSON.stringify(pk)));
check("a 💡 Lighting layer keeps its HDRI: name, Turn°, Gloss, the mask and the light all come back", back.rot === 45 && back.gloss === 70 && back.from === "sel" && back.mask.w === 20 && back.mask.data[0] === 255 && back.mask.data[19] === 0
  && Math.abs(P.sampleEq(back.irr, [0, 0, 1], 0)[0] - P.sampleEq(sv.irr, [0, 0, 1], 0)[0]) < 0.01, { rot: back.rot, from: back.from });
// 3.254.0: layers in front of the light layer (frontScene + lightMap2's front card)
const fW = 64, fH = 64, bgD = new Float32Array(fW * fH).fill(0.3), fa = new Float32Array(fW * fH), fD = new Float32Array(fW * fH);
for (let y = 16; y < 48; y++) for (let x = 24; x < 40; x++) fa[y * fW + x] = 1;   // a "house" 16 x 32 in the middle
const F = P.frontScene(bgD, [{ fa, Df: fD }], fW, fH, 60), zsF = 0.6 * 0.35 * 64, card50 = 0.3 * 64;
check("frontScene: the scene kept low (0..0.7), the house a card standing in front (0.3 x the size), its edge marked, not its middle",
  Math.abs(F.Dbase[0] - 0.21) < 1e-6 && Math.abs(F.D[32 * fW + 32] * zsF - card50) < 1e-3 && F.front.edge[32 * fW + 24] > 0.2 && F.front.edge[32 * fW + 31] === 0 && F.front.edge[0] === 0,
  { base: F.Dbase[0], e: [F.front.edge[32 * fW + 24], F.front.edge[32 * fW + 31]] });
const NF = R.normals(F.D, fW, fH, 60), oF = Object.assign({}, o, { shadows: true, shape: 60, Dbase: F.Dbase, front: F.front });
const lumF = (m, x, y) => { const i = (y * fW + x) * 3; return m.f[i] + m.f[i + 1] + m.f[i + 2]; }, shF = (m, x, y) => { const i = (y * fW + x) * 3; return m.s[i] + m.s[i + 1] + m.s[i + 2]; };
const inFront = P.lightMap2(F.D, NF, fW, fH, [{ type: "point", x: 0.2, y: 0.5, kelvin: 5000, lumens: 4000, height: 60, reach: 150 }], null, oF);
check("a light in front, left of the house: the house's face lit, the wall just right of it in its shadow", lumF(inFront, 30, 32) > lumF(inFront, 46, 32) * 1.3, [lumF(inFront, 30, 32), lumF(inFront, 46, 32)]);
const behindL = P.lightMap2(F.D, NF, fW, fH, [{ type: "point", x: 0.5, y: 0.5, kelvin: 5000, lumens: 4000, height: 20, reach: 150 }], null, oF);
check("a light BEHIND the house (under the card): the wall round it lit, the house's face not, a rim on its edge only", lumF(behindL, 18, 32) > lumF(behindL, 32, 32) * 1.3 && shF(behindL, 24, 32) > 0.05 && shF(behindL, 31, 32) === 0,
  [lumF(behindL, 18, 32), lumF(behindL, 32, 32), shF(behindL, 24, 32), shF(behindL, 31, 32)]);
const sunB = P.lightMap2(F.D, NF, fW, fH, [], { on: true, height: 20, horizon: 180, lumens: 4000, sky: 0 }, oF);
check("the sun from behind the subject: the house's edge rimmed, its middle not", shF(sunB, 24, 32) > 0.05 && shF(sunB, 31, 32) === 0, [shF(sunB, 24, 32), shF(sunB, 31, 32)]);
const UI = read("ext", "imageeditdock", "pcui.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts, IE = read("ext", "imageeditdock", "imageedit.js"), RL = read("ext", "imageeditdock", "pcrelight.js");
const U = require("../ext/imageeditdock/pcui.js"), g = U.GROUPS.find((x) => x && x.k === "f9");
check("wiring: 💡 F9 in the tool column with every type (an icon each), pclights.js after pcxf3d.js, installed after PCDepth, Image ▸ ✨ Relight opens the tool",
  !!g && g.tools.map((t) => t[0]).join() === P.TOOLS.map((t) => t[0]).join() && g.tools.every(([t]) => U.ICON[t]) && EX.indexOf("pclights.js") === EX.indexOf("pcxf3d.js") + 1
  && IE.indexOf("PCLights.install(E)") > IE.indexOf("PCDepth.install(E)") && /E\.setTool\("light_bulb"\) : open\(\)/.test(RL) && /F9/.test(UI));
// 3.255.0: Rim strength / width / feather; each layer in front its own distance
const rimAt = (ro, rim) => { const G = P.frontScene(bgD, [{ fa, Df: fD }], fW, fH, 60, ro), N2 = R.normals(G.D, fW, fH, 60); return { G, m: P.lightMap2(G.D, N2, fW, fH, [{ type: "point", x: 0.5, y: 0.5, kelvin: 5000, lumens: 4000, height: 20, reach: 150 }], null, Object.assign({}, o, { shadows: true, shape: 60, Dbase: G.Dbase, front: G.front, rim })) }; };
const r0 = rimAt({}, 0), r100 = rimAt({}, 100), r200 = rimAt({}, 200), band = (G) => { let c = 0; for (let x = 24; x < 40; x++) c += G.front.edge[32 * fW + x]; return Math.round(c * 100) / 100; };
check("Rim strength: 0 = no rim, 200 = twice the rim of 100", shF(r0.m, 24, 32) === 0 && Math.abs(shF(r200.m, 24, 32) - 2 * shF(r100.m, 24, 32)) < 1e-6 * 10 + 0.02 * shF(r100.m, 24, 32), [shF(r0.m, 24, 32), shF(r100.m, 24, 32), shF(r200.m, 24, 32)]);
const wN = rimAt({ width: 5 }), wW = rimAt({ width: 100 }), fN = rimAt({ width: 30, feather: 0 }), fS = rimAt({ width: 30, feather: 100 });
check("Rim width: wider reaches further in from the edge; Feather: a softer, wider inner side, the same peak, still inside the layer", band(wW.G) > band(wN.G) && band(fS.G) > band(fN.G) && Math.abs(Math.max(...fS.G.front.edge) - Math.max(...fN.G.front.edge)) < 0.02 && fS.G.front.edge[32 * fW + 20] === 0,
  { w: [band(wN.G), band(wW.G)], f: [band(fN.G), band(fS.G)] });
const fa2 = new Float32Array(fW * fH); for (let y = 24; y < 40; y++) for (let x = 36; x < 52; x++) fa2[y * fW + x] = 1;   // a second layer, overlapping on the right
const two = P.frontScene(bgD, [{ fa, Df: fD, z: 20 }, { fa: fa2, Df: fD, z: 80 }], fW, fH, 60), atZ = (x, y) => two.D[y * fW + x] * zsF;
check("each layer in front its own distance: Z 20 nearer the scene than Z 80, the nearer (upper) one wins where they overlap",
  Math.abs(atZ(28, 32) - 64 * (0.05 + 0.5 * 0.2)) < 1e-3 && Math.abs(atZ(45, 32) - 64 * (0.05 + 0.5 * 0.8)) < 1e-3 && Math.abs(atZ(38, 32) - atZ(45, 32)) < 1e-3, [atZ(28, 32), atZ(45, 32), atZ(38, 32)]);
const N3 = R.normals(two.D, fW, fH, 60), between = P.lightMap2(two.D, N3, fW, fH, [{ type: "point", x: 0.42, y: 0.3, kelvin: 5000, lumens: 4000, height: 35, reach: 150 }], null, Object.assign({}, o, { shadows: true, shape: 60, Dbase: two.Dbase, front: two.front }));
check("a light between the two: it lights the far layer's face (Z 20, behind it) and rims the near one (Z 80) from behind", lumF(between, 28, 20) > lumF(between, 46, 32) && shF(between, 36, 30) > 0.02, [lumF(between, 28, 20), lumF(between, 46, 32), shF(between, 36, 30)]);
const DOCJ = read("ext", "imageeditdock", "pcdoc.js"), SEL = read("ext", "imageeditdock", "pcselhl.js");
check("wiring (3.254.0): pcdoc lights a 'lights' layer through env.lights - All layers renders the layers above as the front; imageedit hands env.lights, the Move tool moves a light layer (adjMoves / adjShift); Properties + pcselhl know it",
  /allLight\(env, nodes\[i\]\.L\)/.test(DOCJ) && /env\.lights\(L, d\.data, below \|\| null, front \|\| null, W, H\)/.test(DOCJ) && /fronts\.push\(\{ id: rest\[k\]\.L\.id, canvas: c \}\)/.test(DOCJ) && /lights: \(L, data, below, front, w, h\) => \(E\.lightsRun/.test(IE) && /E\.adjMoves\(A\)/.test(IE) && /E\.adjShift\(L, dx, dy\)/.test(IE)
  && /E\.lights\.propsHtml\(A\)/.test(UI) && /E\.adjMoves\(E\.layer\(\)\)/.test(SEL));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
