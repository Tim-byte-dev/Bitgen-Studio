#!/usr/bin/env node
/* bitGen Studio 3.324.0: the image editor's 🪞 REFLECTION and DROP SHADOW tools - their START POINT can be moved (Tim: "in image-editor
 * allow user to move the start point of the reflection tool and the dropshadow tool"). pcreflect.js startPatch (the start's at + the
 * Mirror / Water gap), pcshadowtool.js startAt (kept in the style, from the layer's box) and the tools' wiring. The real run:
 * scripts/test-ie332400-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const R = require(path.join(IE, "pcreflect.js")), SH = require(path.join(IE, "pcshadowtool.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const m = { b: { x0: 100, y0: 50, x1: 300, y1: 180 }, floor: 170, hh: 120 };
const a = R.startPatch("mirror", m, 160, 190), b = R.startPatch("water", m, 220, 150), g = R.startPatch("gloss", m, 140, 70);
check("reflection startPatch: Mirror dragged 20 px under the floor = at [60, 20] + gap 20; Water inside the object = gap 0; Gloss = at only",
  a.at.join() === "60,20" && a.gap === 20 && b.at.join() === "120,-20" && b.gap === 0 && g.at.join() === "40,-100" && g.gap === undefined, [a, b, g]);
const q = R.norm(Object.assign({ kind: "mirror", length: 50 }, a)), st = R.anchorOf(q, m);
check("…the line starts there (anchorOf from at), its Length unchanged - the end moves with the start", st.x === 160 && st.y === 190 && q.length === 50 && q.gap === 20, { st, q });
check("…a gap past 500 px is held at 500 (norm's range)", R.startPatch("mirror", m, 100, 900).gap === 500);
check("shadow startAt: a start from the layer's box's top left (one decimal)", SH.startAt({ x0: 10, y0: 20, x1: 90, y1: 80 }, 45.27, 33).join() === "35.3,13");
const RS = fs.readFileSync(path.join(IE, "pcreflect.js"), "utf8"), SS = fs.readFileSync(path.join(IE, "pcshadowtool.js"), "utf8");
check("the reflection tool: its start square drawn, dragged (drag.start) before a new pick, one undo step (🪞 reflection start)",
  /g\.fillStyle = "#ffffff"; g\.fillRect\(h\.ax - 4 \* px/.test(RS) && /drag = \{ L: cur, m: h\.m, kind: h\.kind, start: true/.test(RS) && RS.indexOf("start: true, x0: fx") < RS.indexOf("const i = pickAt(fx, fy)") && /commitLive\("🪞 reflection start"\)/.test(RS));
check("the shadow tool: the start kept in the style (at, from the box) and read back; dragging it keeps the end (put … drag.end), one undo step; not for a perspective shadow",
  /const anchorOf = \(Ly, sh\) =>/.test(SS) && /anchorOf\(Ly, sh\)/.test(SS) && /put\(drag\.Ly, \{ kind: drag\.kind, x0: fx, y0: fy, at: startAt\(drag\.box, fx, fy\) \}, drag\.end\.x, drag\.end\.y\)/.test(SS) &&
  /commitLive\(d\.kind === "block" \? "block shadow start" : "shadow start"\)/.test(SS) && /h && !h\.persp && Math\.hypot\(fx - h\.ax/.test(SS) && /at: box \? startAt\(box, fx, fy\) : null/.test(SS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
