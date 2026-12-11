#!/usr/bin/env node
/* bitGen Studio 3.322.0: FUSION-GAP 11 M3 (Tim: "both") - the ✨ AI photo names the ◈ materials (ppmaterials.js colourName / wordsOf ->
 * ppreal.js sceneWords / leadFor) and 🎥 RENDER, a finished picture without AI (ext/pushpulldock/pprender.js): its sizes, the
 * supersampling factor, the sun's shadow fitted round the model, the file's name, the hooks. The real run: scripts/test-pp332200-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), PP = path.join(ROOT, "ext", "pushpulldock");
const PM = require(path.join(PP, "ppmaterials.js")), RN = require(path.join(PP, "pprender.js")), RL = require(path.join(PP, "ppreal.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const src = (f) => fs.readFileSync(path.join(PP, f), "utf8");

check("colourName: blue, red, black, white, light grey, brown, yellow (gold), green, dark blue",
  ["#3366cc", "#ff0000", "#111111", "#f8f8f8", "#bdbdbd", "#6b4a32", "#e0b847", "#2e8b57", "#0a1a55"].map(PM.colourName).join() === "blue,red,black,white,light grey,brown,yellow,green,dark blue",
  ["#3366cc", "#ff0000", "#111111", "#f8f8f8", "#bdbdbd", "#6b4a32", "#e0b847", "#2e8b57", "#0a1a55"].map(PM.colourName));
check("wordsOf: a material's words, a tint in front; not ours -> null",
  PM.wordsOf("mat:pm-alu") === "brushed aluminium" && PM.wordsOf("mat:pm-walnut|#ff0000") === "red walnut wood" && PM.wordsOf("mat:oak") === null && PM.wordsOf("#ff0000") === null);
const faces = [{ mat: "mat:pm-alu|#3366cc" }, { mat: "mat:pm-alu|#3366cc" }, { mat: "mat:pm-walnut" }, { mat: "#ffffff" }];
const w = RL.sceneWords({}, faces, { pm: PM }), lead = RL.leadFor(w);
check("✨ photo: the model's words name its materials (blue brushed aluminium, walnut wood) - once each",
  w.materials.join("|") === "blue brushed aluminium|walnut wood" && /Real materials: blue brushed aluminium and walnut wood\./.test(lead), { m: w.materials, lead });
check("…the building materials still by their names (mat:oak through deps.mat)", RL.sceneWords({}, [{ mat: "mat:oak" }], { pm: PM, mat: (k) => (k === "oak" ? "Oak floor" : k) }).materials.join() === "oak floor");

check("sizes: HD / 2560 / 4K / square as named; the view × 2 (even), at most 4096 a side",
  RN.sizeOf("hd").join() === "1920,1080" && RN.sizeOf("uhd").join() === "3840,2160" && RN.sizeOf("sq").join() === "2048,2048" && RN.sizeOf("view2", [1000, 601]).join() === "2000,1202" &&
  Math.max(...RN.sizeOf("view2", [3000, 1500])) === 4096 && RN.sizeOf("nothing").join() === "1920,1080", [RN.sizeOf("view2", [1000, 601]), RN.sizeOf("view2", [3000, 1500])]);
check("supersampling: × 2 for HD, 4K too under 8192 (8192 / 3840 = 2.13 → 2), 4K under 4096 → 1.06, never under 1",
  RN.superOf(1920, 1080, 8192) === 2 && RN.superOf(3840, 2160, 8192) === 2 && Math.abs(RN.superOf(3840, 2160, 4096) - 1.06) < 1e-9 && RN.superOf(5000, 100, 4096) === 1, [RN.superOf(3840, 2160, 4096)]);
const f = RN.fitShadow({ min: [-0.1, -0.05, 0], max: [0.1, 0.05, 0.08] }, [8, -6, 14]);
const r = Math.hypot(0.2, 0.1, 0.08) / 2, dist = Math.hypot(f.pos[0] - f.target[0], f.pos[1] - f.target[1], f.pos[2] - f.target[2]);
check("fitShadow: round a 200 mm part (not ±30 m): the camera half-size 1.6 r, the sun 4 r away along its own direction, near / far round it",
  Math.abs(f.half - r * 1.6) < 1e-12 && Math.abs(dist - r * 4) < 1e-9 && f.near < dist - r && f.far > dist + r && f.target.join() === "0,0,0.04" && f.pos[2] > f.target[2] && f.pos[1] < f.target[1], f);
check("fileName: the model's name (any language) + the size; other characters dropped",
  RN.fileName("model 22", 1920, 1080) === "model 22 render 1920x1080.png" && RN.fileName("台灯 / v2?", 3840, 2160) === "台灯 v2 render 3840x2160.png" && RN.fileName("", 10, 10) === "model render 10x10.png");
check("backgrounds: sky, a white studio, transparent", RN.BGS.map((b) => b.k).join() === "sky,studio,clear");

const VW = src("ppview.js"), RD = src("pprender.js"), HT = src("dock.html"), EX = JSON.parse(src("ext.json")), RE = src("ppreal.js");
check("ppview: shot's o.clear = a studio colour for the photo look (no sky)", /if \(o\.clear != null\) scene\.background = null; R\.setClearColor\(o\.clear != null \? o\.clear : 0xc9dcec, 1\)/.test(VW));
check("pprender: soft 4096 shadows fitted to the model, the studio environment on every surface - both put back (finally)",
  /sh\.mapSize\.set\(4096, 4096\)/.test(RD) && /sc\.environment = env/.test(RD) && /finally \{[\s\S]*sh\.mapSize\.copy\(keep\.ms\)[\s\S]*sc\.environment = keep\.env/.test(RD));
check("pprender: filed like the ✨ photo (/api/passets + /api/sketcher/photo), under the busy pill; nothing added to misc/server.js",
  /"\/api\/passets"/.test(RD) && /"\/api\/sketcher\/photo"/.test(RD) && /B\.heavy\("Rendering the view"/.test(RD) && !/pprender|\/api\/render/.test(fs.readFileSync(path.join(ROOT, "misc", "server.js"), "utf8")));
check("the bar: 🎥 Render right after ✨ Photo; pprender.js loads after ppmaterials.js; ppviewlook still 3rd from last; ppreal reads the ◈ words",
  /id="ppReal"[^\n]*\n\s*<button[^>]*id="ppRender"[^>]*>🎥 Render<\/button>/.test(HT) && EX.scripts.indexOf("pprender.js") === EX.scripts.indexOf("ppmaterials.js") + 1 &&
  EX.scripts[EX.scripts.length - 3] === "ppviewlook.js" && /PM\.wordsOf\(v\)/.test(RE));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
