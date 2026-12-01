#!/usr/bin/env node
/* bitGen Studio 3.96.0: text by hand - pcruns.js (dx / rot per letter, drop caps, lists, charBoxes), pctexthand.js
 * (within, shiftRuns2, spacingFrom), the path text's Distance (pconpath.js). Tim: "great lets go next... big day today"
 * (CORELDRAW-GAP Round A item 6). */
"use strict";
const fs = require("fs"), path = require("path");
const R = require("../ext/imageeditdock/pcruns.js"), H = require("../ext/imageeditdock/pctexthand.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

check("RUN_KEYS: + dx (a letter moved sideways) and rot (turned)", R.RUN_KEYS.includes("dx") && R.RUN_KEYS.includes("rot"));
const word = { str: "HAND", x: 0, y: 0, size: 20 };
const cb = R.charBoxes(word);
check("charBoxes: a place per letter, left to right on one baseline (0.55 em each without a canvas)", cb.length === 4 && cb.map((q) => q.ch).join("") === "HAND" && near(cb[1].x, 11) && cb.every((q) => q.base === cb[0].base));
const moved = Object.assign({}, word, { runs: H.shiftRuns2(R, word, [1], 12, -20, null) });
check("shiftRuns2: letter 1 moved 12 right and 20 up = {dx 12, baseline 20} on that letter only", moved.runs.length === 1 && moved.runs[0].s === 1 && moved.runs[0].e === 2 && moved.runs[0].dx === 12 && moved.runs[0].baseline === 20, moved.runs);
const twice = H.shiftRuns2(R, moved, [1], -12, 20, null);
check("…moved back: the range goes (0 = the layer's own)", twice.length === 0, twice);
const turned = H.shiftRuns2(R, word, [2, 3], 0, 0, 20);
check("…turned (rot 20) - two letters, one range", turned.length === 1 && turned[0].s === 2 && turned[0].e === 4 && turned[0].rot === 20, turned);
check("owns: runs, or a drop cap on paragraph text, or a list - and not a path text", R.owns({ str: "Ab", runs: [{ s: 0, e: 1, dx: 3 }] }) && R.owns({ str: "Ab cd", box: { w: 100, h: 100 }, dropcap: { lines: 2 } }) && R.owns({ str: "a", list: { kind: "bullet" } })
  && !R.owns({ str: "Ab cd", dropcap: { lines: 2 } }) && !R.owns({ str: "a", list: { kind: "none" } }));
const para = { str: "Hello world this is a test of paragraph text", x: 10, y: 10, size: 20, box: { w: 200, h: 300 }, dropcap: { lines: 3 } };
const Lo = R.layout(para);
check("drop cap 3: the H out of the flow, as tall as 3 lines, the first 3 lines moved in by its width + gap, the 4th back", Lo.dc && Lo.dc.ch === "H" && Lo.dc.n === 3 && Lo.dc.size > 60 && Lo.lines[0].items[0].text.startsWith("ello") && Lo.lines[0].x > 50 && Lo.lines[2].x === Lo.lines[0].x && Lo.lines[3].x === 10, { dc: Lo.dc && Lo.dc.size, xs: Lo.lines.map((l) => l.x) });
check("…its baseline on the 3rd line's", near(Lo.dc.base, Lo.lines[2].y + Lo.lines[2].base));
check("markOf: bullets, dashes, ticks, arrows, numbers, letters", R.markOf("bullet", 0) === "•" && R.markOf("dash", 3) === "–" && R.markOf("check", 0) === "✓" && R.markOf("number", 2) === "3." && R.markOf("letter", 1) === "b." && R.markOf("none", 0) === "");
const li = R.layout({ str: "one\ntwo longer words here that wrap", x: 10, y: 10, size: 20, box: { w: 160, h: 300 }, list: { kind: "number", indent: 30 } });
check("a numbered list: each paragraph's first line has its number at the edge, the words in by the indent, the wrapped lines hang (no number)", li.lines[0].mark === "1." && li.lines[0].mx === 10 && li.lines[0].x === 40 && li.lines[1].mark === "2." && li.lines.length >= 3 && !li.lines[2].mark && li.lines[2].x === 40, li.lines.map((l) => [l.mark, l.x]));
check("within: the letters inside a box (by their nodes)", H.within([{ i: 0, px: 5, py: 5 }, { i: 1, px: 50, py: 5 }, { i: 2, px: 90, py: 5 }], 40, 0, 100, 10).join() === "1,2");
check("spacingFrom: ⇔ 60 px over 4 letters at 60 px = +333 / 1000 em; ⇕ 30 px over 2 lines at 60 px = + 0.5", H.spacingFrom("track", { size: 60, tracking: 0 }, 60, 4, 1) === 333 && near(H.spacingFrom("lead", { size: 60, leading: 1.2 }, 30, 4, 2), 1.7));
check("scale: a moved letter's dx scales with the text", (() => { const t = { runs: [{ s: 0, e: 1, dx: 10 }] }; R.scale(t, 2); return t.runs[0].dx === 20; })());
const rd = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const ru = rd("ext/imageeditdock/pcruns.js"), th = rd("ext/imageeditdock/pctexthand.js"), op = rd("ext/imageeditdock/pconpath.js"), ie = rd("ext/imageeditdock/imageedit.js"), ext = JSON.parse(rd("ext/imageeditdock/ext.json"));
check("pcruns.draw: turned letters one by one round their foot (counter-clockwise), the list's mark, the drop cap", /g\.rotate\(-rot \* Math\.PI \/ 180\)/.test(ru) && /if \(ln\.mark\)/.test(ru) && /if \(Lo\.dc\)/.test(ru));
check("the Shape tool on a text: letter nodes, a box, ⇔ / ⇕, the bar's ↔ ↕ ∠ ⟲; the property bar's Drop cap + List", /T\.down = function/.test(th) && /kind: "track"/.test(th) && /kind: "lead"/.test(th) && /id="thRot"/.test(th) && /id="thDrop"/.test(th) && /id="thList"/.test(th));
check("the path text's Distance (path.lift) in its properties; installed after the variable outline, in ext.json after it", /E\.ui\.slider\("ppOpLift", "Distance"/.test(op) && /x\.text\.path\.lift = v/.test(op) && /PCVarLine\.install\(E\);[^\n]*\n\s*if \(win\.PCTextHand/.test(ie) && ext.scripts.indexOf("pctexthand.js") === ext.scripts.indexOf("pcvarline.js") + 1);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
