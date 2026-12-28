#!/usr/bin/env node
/* bitGen Studio 3.273.0 - 🧱 light surfaces S1 (claude/PROPOSAL-LIGHT-SURFACES.md, ext/imageeditdock/pclights.js): the kinds and their
 * SAM 3 words, glossMap, windowGhost, reflections cut to what is glossy, ✨ Find surfaces through E.segRequest, ＋ selection as; the
 * light session's params merged onto the layer's (a light edit kept nothing Properties set). */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pclights.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const K = P.SURF_KINDS;
check("the kinds with SAM 3 words + a gloss: floor 70, (3.277.0: rug 0, its own kind), wall, ceiling, window 85 (dark glass), furniture 0", Object.keys(K).join() === "floor,rug,wall,ceiling,window,furniture,object" && K.floor.words === "floor" && K.floor.gloss === 70 && K.window.gloss === 85 && /rug/.test(K.rug.words) && K.rug.gloss === 0 && K.furniture.gloss === 0);
const pack = (w, h, f) => { const u = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) u[y * w + x] = f(x, y) ? 255 : 0; return { w, h, b64: Buffer.from(u).toString("base64") }; };
const floor = { kind: "floor", gloss: 60, mask: pack(10, 10, (x, y) => y >= 5) }, rug = { kind: "furniture", gloss: 0, mask: pack(10, 10, (x, y) => y >= 7 && x >= 3 && x < 7) }, win = { kind: "window", gloss: 90, mask: pack(10, 10, (x, y) => y < 3) };
const G = P.glossMap([floor, rug, win], 20, 20, ["floor", "furniture"]);
check("glossMap: the floor's gloss where it is floor, 0 above it; the window not in a floor-kinds map", Math.abs(G[15 * 20 + 2] - 0.6) < 1e-6 && G[2 * 20 + 2] === 0, [G[15 * 20 + 2], G[2 * 20 + 2]]);
check("…a rug (furniture, gloss 0) lies ON the floor: no gloss there, the floor round it keeps its own", G[17 * 20 + 10] === 0 && Math.abs(G[17 * 20 + 2] - 0.6) < 1e-6, [G[17 * 20 + 10], G[17 * 20 + 2]]);
check("glossMap: nothing of those kinds = null (reflections as in 3.272 - below eye level)", P.glossMap([win], 8, 8, ["floor"]) === null && P.glossMap(null, 8, 8) === null);
const pl = P.planeOf({ pts: P.PLANE0 }), gh = P.windowGhost(pl, 0.2, 0.1), g0 = P.windowGhost(null, 0.2, 0.1);
check("windowGhost: a light seen in a far window - toward the far vanishing point, smaller (x 0.45)", Math.abs(gh.x - (0.5 + (0.2 - 0.5) * 0.45)) < 1e-9 && gh.y > 0.1 && gh.s === 0.45 && Math.abs(g0.y - (0.5 + (0.1 - 0.5) * 0.45)) < 1e-9, { gh, g0 });
const L = read("ext", "imageeditdock", "pclights.js");
check("the session's params are merged ONTO the layer's (front distances, ✨ AI shapes, surfaces survive a light edit)", /function params\(\) \{ const P = Object\.assign\(\{\}, st\.L && st\.L\.adj && st\.L\.adj\.params \? st\.L\.adj\.params : \{\}/.test(L));
check("✨ Find surfaces: each kind's words through E.segRequest(\"text\") on the picture UNDER the light layer, the busy pill, masks packed <= 512", /E\.segRequest\("text", \{ prompt: K\.words/.test(L) && /const src = pictureUnder\(A\)/.test(L) && /H3Busy\.task\("🧱 Finding the room's surfaces \(SAM 3\)"/.test(L) && /512 \/ Math\.max\(S\.w, S\.h\)/.test(L));
check("the floor reflections are cut to the glossy surfaces (none glossy = none); dark windows mirror the lights (windowGhost) cut to the windows", /if \(surfaces && surfaces\.length\) \{ if \(GF\) rg\.drawImage\(glossCanvas/.test(L) && /const p = windowGhost\(pl, q\.x, q\.y\)/.test(L));
check("the result cache knows the surfaces (a gloss change re-draws)", /okey = pkey \+ dkey \+ (\(traced \? "rt" : ""\) \+ )?SG\.key \+ JSON\.stringify\(\(P\.surfaces/.test(L));
check("Properties: 🧱 Surfaces - kind / gloss / ✕ per surface, ✨ Find surfaces, 👁 show, ＋ selection as", /data-ltp="findSurf"/.test(L) && /data-ltp-sg=/.test(L) && /data-ltp="selSurf"/.test(L) && /data-ltp="showSurf"/.test(L));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
