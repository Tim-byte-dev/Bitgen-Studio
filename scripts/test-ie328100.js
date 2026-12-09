#!/usr/bin/env node
/* bitGen Studio 3.281.0 - Tim: "put the perspective grid box, viewpoint, perspective plane tools in 1 group on the left toolbar. when
 * image-editor is in focus, confine quick prompt docker to the image-editor docker": the pcui GROUPS group (light_box / light_view /
 * light_plane, icons), pclights' construction tools (CT, ctDown, ctOptions, ensureCam, a camera with nothing to fit = what is typed, the
 * horizon drag keeps the lens), quickchat.js (ieFull / ieFocus: the image editor's own, floated out of a dock into it). */
"use strict";
const fs = require("fs"), path = require("path");
const U = require("../ext/imageeditdock/pcui.js");
const read = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const G = U.GROUPS.filter(Boolean), gi = G.findIndex((g) => g.tools.some(([t]) => t === "light_box")), g = G[gi];
check("pcui: ONE group of its own with the 📦 Room box, 👁 Viewpoint and 📐 Perspective plane tools, right after the 💡 lights (F9), each with an icon", g && g.tools.map(([t]) => t).join() === "light_box,light_view,light_plane" && G[gi - 1].tools[0][0] === "light_sun" && g.k === "f9" && g.tools.every(([t]) => U.ICON[t]), g);
const L = read("ext", "imageeditdock", "pclights.js"), Q = read("static", "quickchat.js");
check("pclights: the three are light tools of their own (CT) - they add no light (ctDown), their own top bar (ctOptions)", /const CT = \{ light_box: "📦 Room box", light_view: "👁 Viewpoint", light_plane: "📐 Perspective plane" \}/.test(L) && /if \(CT\[S\.tool\]\) \{ ctDown\(fx, fy\)/.test(L) && /if \(CT\[S\.tool\]\) return ctOptions\(n\)/.test(L) && /for \(const id of Object\.keys\(CT\)\) E\.tools\[id\] = tool\(id\)/.test(L));
check("…📦: no box = two floor clicks (a 💡 Lighting layer made first), L / W / H / Turn + ⬚ Free grids on its bar; 👁: the horizon dragged (keeps the lens), lens / tilt / heights; 📐: the free plane", /boxDraw\(A\); boxClick\(fx, fy\)/.test(L) && /sync\("💡 new light layer"\)/.test(L) && /data-lt="boxFree"/.test(L) && /drag = \{ k: "hz", hy:/.test(L) && /\{ keepLens: true \}/.test(L) && /data-lt="cam_\$\{k\}"/.test(L) && /setPlane\(\)/.test(L));
check("…a 👁 camera with nothing to fit (no depth, no surfaces): a typed value IS the camera (no refit)", /if \(Q\.camfit && !Q\.ai && !\(Q\.surfaces \|\| \[\]\)\.length\)/.test(L) && /function ensureCam\(A\)/.test(L));
check("quickchat: the image editor in full screen / 🎨 focus (or the keyboard in it) - the quick prompt is the image editor's, inside it, floated out of a dock if it was docked elsewhere", /const ieFull = \(\) =>/.test(Q) && /a\.closest\("#imageeditdock"\)/.test(Q) && /if \(ieFull\(\) && S\.ctx !== "imageedit"\) \{ setCtx\("imageedit"\)/.test(Q) && /fw\.panel\.float\(/.test(Q) && /if \(ieFocus\(\)\) setCtx\("imageedit"\)/.test(Q));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
