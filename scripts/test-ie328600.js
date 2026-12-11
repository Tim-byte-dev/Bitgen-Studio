#!/usr/bin/env node
/* bitGen Studio 3.286.0 - Tim: "the backlight tool doesn't work, it should backlight the text, 3d layer, layer, shape above it and
 * reflect below it. also can you add a reflection tool to the paint bucket group, to reflect on a shape to show it's glossiness or
 * water etc?" - pcreflect.js (pure: norm, fadeAt, waves, alphaBox, mirrorPixels, sheen), the 🪧 sign's new preset / tighter halo /
 * reflection, and the wiring (the 🪧 pick by the sign's box, pcdoc.styled, the G group, ext.json, install). */
"use strict";
const fs = require("fs"), path = require("path");
const R = require("../ext/imageeditdock/pcreflect.js"), P = require("../ext/imageeditdock/pclights.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const n0 = R.norm({ kind: "bogus", opacity: 7, length: -4, tint: "blue" });
check("norm: an unknown kind = Mirror, opacity 0..1, length 5..300, a bad tint = the default water colour; three kinds", n0.kind === "mirror" && n0.opacity === 1 && n0.length === 5 && n0.tint === R.DEF.tint && Object.keys(R.KINDS).join() === "gloss,mirror,water", n0);
check("fadeAt: full at the layer's edge, gone at its length, falling all the way", R.fadeAt(0) === 1 && R.fadeAt(1) === 0 && R.fadeAt(0.5) < 0.5 && R.fadeAt(0.25) > R.fadeAt(0.5));
const dxs = [...Array(60)].map((_, d) => R.waveDx(d, d / 60, 60, 100)), dx0 = [...Array(60)].map((_, d) => R.waveDx(d, d / 60, 0, 100));
check("water: rows shifted sideways (more further down), none with Waves 0; light / dark ripple bands", dxs.some((v) => v !== 0) && Math.max(...dxs.slice(40).map(Math.abs)) > Math.max(...dxs.slice(0, 10).map(Math.abs)) && dx0.every((v) => v === 0) && R.waveLum(5, 0.2, 50, 100) !== 1 && R.waveLum(5, 0.2, 0, 100) === 1, dxs);
// mirrorPixels: a red block on grey, mirrored under it
const W = 60, H = 80, px = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 100; px[i * 4 + 3] = 255; }
for (let y = 10; y < 30; y++) for (let x = 20; x < 40; x++) { const o = (y * W + x) * 4; px[o] = 250; px[o + 1] = 20; px[o + 2] = 20; }
const ab = R.alphaBox(px, W, H); const red = new Uint8ClampedArray(W * H); for (let i = 0; i < W * H; i++) red[i] = px[i * 4] > 200 ? 255 : 0;
const rb = R.alphaBox(red, W, H, 1);
check("alphaBox: rgba (the whole opaque picture) / alpha-only (the red block 20..40 x 10..30)", ab.x0 === 0 && ab.x1 === W && rb.x0 === 20 && rb.x1 === 40 && rb.y0 === 10 && rb.y1 === 30, [ab, rb]);
const m = px.slice(), n = R.mirrorPixels(m, W, H, { x0: 20, x1: 40, y0: 10, y1: 30 }, { opacity: 0.8, length: 100, gap: 0 }, (x, y) => (red[y * W + x] ? 1 : 0));
const at = (A, x, y) => A[(y * W + x) * 4];
check("mirrorPixels: the block mirrored under its bottom edge - reddest right under it, fading down, gone past its length; nothing above / beside it changed", n > 100 && at(m, 30, 30) > 200 && at(m, 30, 40) > at(m, 30, 48) && at(m, 30, 48) > 100 && at(m, 30, 55) === 100 && at(m, 30, 5) === 100 && at(m, 10, 32) === 100 && at(m, 30, 20) === 250, [at(m, 30, 30), at(m, 30, 40), at(m, 30, 48), at(m, 30, 55)]);
const m2 = px.slice(); R.mirrorPixels(m2, W, H, { x0: 20, x1: 40, y0: 10, y1: 30 }, { opacity: 0.8, length: 100, gap: 6 }, null);
check("…a gap leaves the strip under the layer as it was; opacity 0 changes nothing", at(m2, 30, 33) === 100 && at(m2, 30, 37) > 200 && R.mirrorPixels(px.slice(), W, H, { x0: 20, x1: 40, y0: 10, y1: 30 }, { opacity: 0, length: 100 }) === 0, [at(m2, 30, 33), at(m2, 30, 37)]);
const s1 = R.sheen({ x0: 0, y0: 0, x1: 200, y1: 100 }, 45, 90), s2 = R.sheen({ x0: 0, y0: 0, x1: 200, y1: 100 }, 80, 30);
check("sheen (gloss): its lower edge at Size % of the height; the specular spot top-left; Light 90° = not turned, 30° = turned", s1.edge === 45 && s2.edge === 80 && s1.sx < 100 && s1.sy < 30 && s1.rot === 0 && Math.abs(s2.rot + Math.PI / 3) < 1e-9, [s1, s2]);
// the sign
const S0 = P.PRESETS.sign;
check("🪧 a new sign backlight: 3000 K (the warm halo of a real reverse-lit sign), its reflection 30 % reaching 60 % of its height", S0.kelvin === 3000 && S0.reflect === 30 && S0.reflectLen === 60, S0);
const gw = 64, gh = 64, A = new Float32Array(gw * gh); for (let y = 24; y < 40; y++) for (let x = 12; x < 52; x++) A[y * gw + x] = 1;
const hm = P.signMaps(A, gw, gh, null, Object.assign({}, S0)), wl = (x, y) => hm.wall[y * gw + x];
check("Halo: a bright rim right round the letters, falling off fast (the LEDs a few cm off the wall) - next to it > 3 x a third of its height away", wl(32, 41) > 0.6 && wl(32, 41) > 3 * wl(32, 47) && wl(2, 2) < 0.05, [wl(32, 41), wl(32, 47), wl(2, 2)]);
// the wiring
const Lt = read("ext", "imageeditdock", "pclights.js"), Dc = read("ext", "imageeditdock", "pcdoc.js"), UI = read("ext", "imageeditdock", "pcui.js"), IE = read("ext", "imageeditdock", "imageedit.js"), EX = JSON.parse(read("ext", "imageeditdock", "ext.json")).scripts, RF = read("ext", "imageeditdock", "pcreflect.js");
check("🪧 the pick: the layer under the pointer when it has see-through round it, else the one whose drawn box holds the click (a letter's hole, between letters), else the active layer", /function signLayerAt\(fx, fy\)/.test(Lt) && /const SL = signLayerAt\(fx, fy\), i = SL \? S\.layers\.indexOf\(SL\) : -1;/.test(Lt) && /return signable\(A\) \? A : under;/.test(Lt));
check("…its reflection after every sign is lit (pcreflect mirrorPixels: the letters + their glow), Reflect % / Length % on its bar, in its cache key", /for \(const q of SG\.list\) signReflect\(px, W, H, q, C\.signs\[q\.id\]\.maps, gw, gh\);/.test(Lt) && /RF\.mirrorPixels\(px, W, H,/.test(Lt) && /n\("signRefl", "Reflect %"/.test(Lt) && /if \(k === "signRefl" \|\| k === "signReflLen"\)/.test(Lt) && /q\.tube, q\.reflect, q\.reflectLen[,\]]/.test(Lt));
check("pcdoc.styled draws styles.reflection: Mirror / Water behind the layer (after the shadows), Gloss over it", /if \(RF && rf && rf\.on && rf\.kind !== "gloss"\) \{ const mc = RF\.mirrorCanvas/.test(Dc) && /if \(RF && rf && rf\.on && rf\.kind === "gloss"\) \{ const gc = RF\.glossCanvas/.test(Dc) && Dc.indexOf("RF.mirrorCanvas") < Dc.indexOf("g.drawImage(body, 0, 0)") && Dc.indexOf("RF.glossCanvas") > Dc.indexOf("g.drawImage(body, 0, 0)"));
check("the 🪞 Reflection tool: in the G group right after the Paint Bucket, its own icon; loaded after pcshadowtool.js, installed after the Drop Shadow tool; E.tools.reflect + its overlay handle", /\["fill", "Paint Bucket Tool"\], \["reflect", "Reflection Tool \(🪞 gloss on a shape, a mirror or water under it\)"\](, \["puzzle", "Puzzle Tool[^"]*"\])?\] \}/.test(UI) && /reflect: '<rect/.test(UI) && EX.indexOf("pcreflect.js") === EX.indexOf("pcshadowtool.js") + 1 && IE.indexOf("PCReflect.install(E)") > IE.indexOf("PCShadowTool.install(E)") && /E\.tools\.reflect = \{/.test(RF) && /E\.overlayHooks\.push/.test(RF));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
