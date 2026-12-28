#!/usr/bin/env node
/* bitGen Studio 3.270.0 - 🪧 a sign's backlight (L5 of claude/PROPOSAL-LIGHTS-TOOL.md, ext/imageeditdock/pclights.js): the sign light
 * type, signMaps (Halo / Lightbox / Edge-lit on the grid, the wall's normals), signApply (sharp at the sign's own edge, full size),
 * signRGB, signBox; wiring (the F9 group, the layer rendered alone, it follows its layer by id). */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pclights.js"), R = require("../ext/imageeditdock/pcrelight.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };

// the light type
const S0 = P.PRESETS.sign;
check("🪧 the sign preset: type sign, Halo, 6500 K (3.286.0: 3000 K), spread / stand-off / tube", S0.type === "sign" && S0.mode === "halo" && (S0.kelvin === 6500 || S0.kelvin === 3000) && S0.spread === 40 && S0.standoff === 30 && S0.tube === 30);
check("the F9 group ends with the Sign backlight tool", P.TOOLS[P.TOOLS.length - 1][0] === "light_sign" && /Sign backlight Tool \(🪧 halo, lightbox, neon\)/.test(P.TOOLS[P.TOOLS.length - 1][1]), P.TOOLS[P.TOOLS.length - 1]);
check("three modes: Halo, Lightbox, Edge-lit / neon", Object.keys(P.SIGN_MODES).join() === "halo,lightbox,neon");
const sg = { type: "sign", layer: 7, mode: "halo", kelvin: 6500, lumens: 3000, spread: 40, standoff: 30, x: 0.5, y: 0.5 };
check("a sign is not a point light: no emitters, no glow dot", P.emitters(sg, 32, 32, new Float32Array(1024), 10, 32).length === 0 && P.glow([sg]).length === 0);
const Wg = 64, Hg = 64, flat = new Float32Array(Wg * Hg).fill(0.5), N = R.normals(flat, Wg, Hg, 60);
const lm0 = P.lightMap2(flat, N, Wg, Hg, [sg], null, { dim: 40, shine: 0, shape: 60, shadows: true });
check("the light map ignores a sign (it lights from its layer instead): only the dimmed picture", Math.abs(lm0.f[0] - lm0.f[(32 * Wg + 32) * 3]) < 1e-6 && lm0.f[0] < 1);
check("signRGB: its own colour wins, else its Kelvin", P.signRGB({ color: "#ff2010", kelvin: 6500 }).join() === "255,32,16" && P.signRGB({ kelvin: 2700 }).join() === P.kelvinRGB(2700).join());

// a "sign" on the grid: a block in the middle (letters), see-through round it
const A = new Float32Array(Wg * Hg); for (let y = 24; y < 40; y++) for (let x = 16; x < 48; x++) A[y * Wg + x] = 1;
const box = P.signBox(A, Wg, Hg);
check("signBox: its box and middle in 0..1 of the picture", box && Math.abs(box.x0 - 0.25) < 1e-9 && Math.abs(box.x1 - 0.75) < 1e-9 && Math.abs(box.cx - 0.5) < 1e-9 && Math.abs(box.cy - 0.5) < 1e-9, box);
check("signBox of an empty layer = null", P.signBox(new Float32Array(16), 4, 4) === null);
const at = (F, x, y) => F[y * Wg + x];
const halo = P.signMaps(A, Wg, Hg, N, sg);
check("Halo: the wall right round the sign lit, far from it dark", at(halo.wall, 32, 42) > 0.3 && at(halo.wall, 32, 62) < at(halo.wall, 32, 42) * 0.25 && at(halo.wall, 2, 2) < 0.05, [at(halo.wall, 32, 42), at(halo.wall, 32, 62), at(halo.wall, 2, 2)]);
const lit = (m) => { let c = 0; for (let j = 0; j < m.wall.length; j++) if (m.wall[j] > 0.15 && !A[j]) c++; return c; };
const far = P.signMaps(A, Wg, Hg, N, Object.assign({}, sg, { standoff: 90 })), near = P.signMaps(A, Wg, Hg, N, Object.assign({}, sg, { standoff: 0, spread: 10 }));
check("Halo: letters further off the wall = a wider halo, tight on the wall = a thin one", lit(far) > lit(halo) && lit(halo) > lit(near), [lit(near), lit(halo), lit(far)]);
// a rough wall: below the sign the wall leans TOWARD it (its normals point up) - it catches more than a flat one; leaning away, less
const Nup = Float32Array.from(N), Ndn = Float32Array.from(N);
for (let y = 40; y < Hg; y++) for (let x = 0; x < Wg; x++) { const i = (y * Wg + x) * 3, s = Math.SQRT1_2; Nup[i] = 0; Nup[i + 1] = -s; Nup[i + 2] = s; Ndn[i] = 0; Ndn[i + 1] = s; Ndn[i + 2] = s; }
const hu = P.signMaps(A, Wg, Hg, Nup, sg), hd = P.signMaps(A, Wg, Hg, Ndn, sg);
check("Halo on a rough wall (its normals): a patch facing the letters catches more light, one facing away less", at(hu.wall, 32, 44) > at(halo.wall, 32, 44) * 1.15 && at(hd.wall, 32, 44) < at(halo.wall, 32, 44) * 0.85, [at(hu.wall, 32, 44), at(halo.wall, 32, 44), at(hd.wall, 32, 44)]);
const lb = P.signMaps(A, Wg, Hg, N, Object.assign({}, sg, { mode: "lightbox" }));
check("Lightbox: a bloom just past the edge, none inside the face (the face is lit at full size)", at(lb.bloom, 32, 41) > 0.2 && at(lb.bloom, 32, 32) === 0 && at(lb.bloom, 32, 62) < at(lb.bloom, 32, 41) * 0.3, [at(lb.bloom, 32, 41), at(lb.bloom, 32, 32)]);
const ne = P.signMaps(A, Wg, Hg, N, Object.assign({}, sg, { mode: "neon" })), ne2 = P.signMaps(A, Wg, Hg, N, Object.assign({}, sg, { mode: "neon", tube: 100 }));
check("Edge-lit / neon: the outline band glows (inside, at the edge), the middle of the face does not; a glow past the edge", at(ne.edge, 32, 24) > 0.5 && at(ne.edge, 32, 32) < 0.05 && at(ne.bloom, 32, 42) > 0.2, [at(ne.edge, 32, 24), at(ne.edge, 32, 32), at(ne.bloom, 32, 42)]);
const band = (m) => { let c = 0; for (let j = 0; j < m.edge.length; j++) if (m.edge[j] > 0.2) c++; return c; };
check("neon: a bigger Tube = a wider glowing outline", band(ne2) > band(ne), [band(ne), band(ne2)]);
const sp0 = P.signMaps(A, Wg, Hg, N, Object.assign({}, sg, { mode: "lightbox", spread: 0 })), sp1 = P.signMaps(A, Wg, Hg, N, Object.assign({}, sg, { mode: "lightbox", spread: 100 }));
check("Spread: further past the sign", at(sp1.bloom, 32, 50) > at(sp0.bloom, 32, 50) * 2, [at(sp0.bloom, 32, 50), at(sp1.bloom, 32, 50)]);

// full size: a 128 x 128 grey wall, the sign's alpha sharp (its own edge), maps on the 64 grid
const W = 128, H = 128, wallPx = () => { const p = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < W * H; j++) { p[j * 4] = 120; p[j * 4 + 1] = 120; p[j * 4 + 2] = 120; p[j * 4 + 3] = 255; } return p; };
const a = new Uint8Array(W * H); for (let y = 48; y < 80; y++) for (let x = 32; x < 96; x++) a[y * W + x] = 255;
const px = (q, x, y) => q[(y * W + x) * 4] + q[(y * W + x) * 4 + 1] + q[(y * W + x) * 4 + 2];
const h1 = P.signApply(wallPx(), W, H, a, 1, halo, Wg, Hg, [255, 255, 255], 1);
check("Halo at full size: the face darker (backlit), the wall right outside it brighter, the wall far off as it was", px(h1, 64, 64) < 360 * 0.6 && px(h1, 64, 81) > 360 * 1.3 && px(h1, 64, 127) < 360 * 1.08, [px(h1, 64, 64), px(h1, 64, 81), px(h1, 64, 127)]);
check("…sharp at the sign's own edge: the last row inside dark, the first row outside bright", px(h1, 64, 79) < px(h1, 64, 80) * 0.6, [px(h1, 64, 79), px(h1, 64, 80)]);
const rgbaA = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < W * H; j++) rgbaA[j * 4 + 3] = a[j];
const h2 = P.signApply(wallPx(), W, H, rgbaA, 4, halo, Wg, Hg, [255, 255, 255], 1);
check("…the sign's alpha read from its rgba (step 4) gives the same", px(h2, 64, 64) === px(h1, 64, 64) && px(h2, 64, 81) === px(h1, 64, 81));
const red = P.signApply(wallPx(), W, H, a, 1, halo, Wg, Hg, [255, 40, 20], 1), rr = (W * 81 + 64) * 4;
check("a red sign throws a red halo (red up more than blue)", red[rr] - 120 > (red[rr + 2] - 120) * 1.5, [red[rr], red[rr + 2]]);
const l1 = P.signApply(wallPx(), W, H, a, 1, lb, Wg, Hg, [255, 255, 255], 1);
check("Lightbox at full size: the face glows (brighter than it was), a bloom round it", px(l1, 64, 64) > 360 * 1.3 && px(l1, 64, 81) > 360 * 1.1, [px(l1, 64, 64), px(l1, 64, 81)]);
const n1 = P.signApply(wallPx(), W, H, a, 1, ne, Wg, Hg, [60, 160, 255], 1);
check("Edge-lit at full size: the outline brighter than the middle of the face, blue-ish glow past it", px(n1, 64, 49) > px(n1, 64, 64) + 60 && n1[(W * 82 + 64) * 4 + 2] > n1[(W * 82 + 64) * 4] + 10, [px(n1, 64, 49), px(n1, 64, 64), Array.from(n1.slice((W * 82 + 64) * 4, (W * 82 + 64) * 4 + 3))]);
const z = P.signApply(wallPx(), W, H, a, 1, lb, Wg, Hg, [255, 255, 255], 0);
check("strength 0 (no lumens): a Lightbox / neon leaves the picture as it was", px(z, 64, 64) === 360 && px(z, 64, 81) === 360);
check("alpha is never touched", h1[(W * 64 + 64) * 4 + 3] === 255 && l1[3] === 255);

// wiring
const L = read("ext", "imageeditdock", "pclights.js"), UI = read("ext", "imageeditdock", "pcui.js");
check("pcui: the 💡 F9 group has the Sign backlight tool, with its own icon", /\["light_bulb", "Bulb Tool"\], \["light_sign", "Sign backlight Tool \(🪧 halo, lightbox, neon\)"\]\] \}/.test(UI) && /light_sign: '<rect/.test(UI));
check("the sign's layer is drawn ALONE (from the layers in front, else D.renderLayer) and found by its id every render - it follows the layer", /D\.renderLayer\(\{ w: S\.w, h: S\.h, layers: S\.layers \}/.test(L) && /String\(x\.id\) === String\(q\.layer\)/.test(L) && /String\(f\.id\) === String\(q\.layer\)/.test(L));
check("its maps cached by the layer's look + its settings; a sign change leaves the scene's light map alone (pkey skips signs - 3.271.0: through planeLights)", /SC\.mk !== mk/.test(L) && /planeLights\(\(P\.lights \|\| \[\]\)\.filter\(\(q\) => q\.type !== "sign"\), P\.plane\)/.test(L) && /const pkey = (JSON\.stringify\(P\.blockers \|\| 0\) \+ )?JSON\.stringify\(\[LT, P\.sun/.test(L) && /okey = pkey \+ dkey \+ (\(traced \? "rt" : ""\) \+ )?SG\.key/.test(L));
check("no loop: a sign layer rendered from inside a light layer does not light its signs again (signBusy)", /if \(!qs\.length \|\| signBusy\) return out/.test(L));
check("the tool: a click picks the layer under it (E.layerAt), a layer that fills the picture is refused, one light a sign", /function signDown/.test(L) && /E\.layerAt\(/.test(L) && /fills the picture/.test(L) && /q\.type === "sign" && String\(q\.layer\) === String\(SL\.id\)/.test(L));
check("the top bar: Mode, K, 🎨 colour, lm, Spread, Stand-off (Halo) / Tube (neon); right-click = the three modes + Delete", /data-lt="mode"/.test(L) && /data-lt="color"/.test(L) && /n\("standoff"/.test(L) && /n\("tube"/.test(L) && /Object\.entries\(SIGN_MODES\)\.forEach/.test(L));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
