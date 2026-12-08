#!/usr/bin/env node
/* bitGen Studio 3.251.0 - 💡 the lights tool's maths (ext/imageeditdock/pclights.js): Kelvin colours, lumens, the sun by height /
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
check("the group: ☀ Sun first, then streetlight, lamp post, stadium, hanging, down, wall, tube, bulb", P.TOOLS.map((t) => t[0]).join() === "light_sun,light_street,light_lamppost,light_stadium,light_hanging,light_down,light_wall,light_tube,light_bulb");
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
const UI = read("ext", "imageeditdock", "pcui.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts, IE = read("ext", "imageeditdock", "imageedit.js"), RL = read("ext", "imageeditdock", "pcrelight.js");
const U = require("../ext/imageeditdock/pcui.js"), g = U.GROUPS.find((x) => x && x.k === "f9");
check("wiring: 💡 F9 in the tool column with every type (an icon each), pclights.js after pcxf3d.js, installed after PCDepth, Image ▸ ✨ Relight opens the tool",
  !!g && g.tools.map((t) => t[0]).join() === P.TOOLS.map((t) => t[0]).join() && g.tools.every(([t]) => U.ICON[t]) && EX.indexOf("pclights.js") === EX.indexOf("pcxf3d.js") + 1
  && IE.indexOf("PCLights.install(E)") > IE.indexOf("PCDepth.install(E)") && /E\.setTool\("light_bulb"\) : open\(\)/.test(RL) && /F9/.test(UI));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
