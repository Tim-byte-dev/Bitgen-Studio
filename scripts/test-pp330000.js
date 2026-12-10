#!/usr/bin/env node
/* bitGen Studio 3.300.0: ↔ DRIVING DISTANCES on the 📏 Sketcher's solids (ext/pushpulldock/ppdrive.js) - FUSION-GAP 3b, second half:
 * the draft from two picked faces, the engine's dimface step from it, the timeline's words, the wiring (ppbrep / ppfeat / ppsolid). */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const DR = require(path.join(ROOT, "ext", "pushpulldock", "ppdrive.js"));
const B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 400))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const top = { ref: { p: [30, 40, 100], n: [0, 0, 1] } }, bot = { ref: { p: [70, 10, 0], n: [0, 0, -1] } }, top2 = { ref: { p: [150, 40, 60], n: [0, 0, 1] } }, side = { ref: { p: [100, 50, 50], n: [1, 0, 0] } };
check("the gap along the 1st face's normal (signed)", DR.gapOf(top.ref, bot.ref) === -100 && DR.gapOf(bot.ref, top.ref) === -100 && DR.gapOf(top.ref, top2.ref) === -40);
const d1 = DR.draft([bot, top]);
check("bottom then top: a = the bottom, b = the top (clicked last), the gap now = 100, the 2nd face moves", d1.a.p[2] === 0 && d1.b.p[2] === 100 && d1.value === "100" && d1.move === "b" && d1.same === false, d1);
const d2 = DR.draft([top, top2]);
check("two tops (z 100, z 60): 40, facing the same way (≡ Flush offered)", d2.value === "40" && d2.same === true, d2);
check("not parallel / one face: refused in words", /not parallel/.test(DR.draft([top, side]).why) && /two faces/.test(DR.draft([top]).why));
check("the last two picks are used", DR.draft([side, bot, top]).value === "100");
const f = B3.normFeature(Object.assign({ type: "dimface", id: "d1", name: "Distance 1" }, d1, { value: "80" }));
check("the engine's step keeps them (a, b, value, move)", f.type === "dimface" && f.value === "80" && f.move === "b" && f.a.p[2] === 0 && f.b.p[2] === 100, f);
check("timeline words", DR.label({ name: "Distance 1", value: "80", move: "b" }, (x) => x + " mm") === "↔ Distance 1 = 80 mm" && DR.label({ name: "D", value: "5", move: "sym" }) === "↔ D = 5 mm (moves both)" && DR.label({ name: "D", value: "5", move: "a" }) === "↔ D = 5 mm (moves the 1st)");
const BR = read("ext/pushpulldock/ppbrep.js"), FS = read("ext/pushpulldock/ppfeat.js"), SO = read("ext/pushpulldock/ppsolid.js"), EX = JSON.parse(read("ext/pushpulldock/ext.json"));
check("loaded right after ppplanes.js", EX.scripts.indexOf("ppdrive.js") === EX.scripts.indexOf("ppplanes.js") + 1);
check("◇ Pick ▸ Faces offers ↔ Distance with two picked", /go\("↔ Distance", [^\n]*root\.PPDrive\.start\(so, p\)[^\n]*n !== 2\);/.test(BR));
check("the panel's fields come from ppdrive", /if \(T === "dimface"\) return !!\(root\.PPDrive && root\.PPDrive\.fields\(f\)\)/.test(FS));
check("ppsolid: KEYS + value / move / a / b, the name 'Distance', its words, its arrow, the Measurements box", /"planeId", "ref2", "hinge", "value", "move", "a", "b"\]/.test(SO) && /dimface: "Distance"/.test(SO) && /root\.PPDrive \? root\.PPDrive\.label\(f, fmt\)/.test(SO) && /root\.PPDrive\.handles\(f, toW\)/.test(SO) && /dimface: \["value", "Distance"\]/.test(SO));
check("nothing in server.js", !/PPDrive|ppdrive/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
