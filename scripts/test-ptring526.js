#!/usr/bin/env node
/* bitGen Studio 3.526.0 - THE PROMPT'S BUTTONS IN A RING: the ring's geometry and its wiring (in the real page: test-ptring526-ui.js) */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), rd = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const R = require("../ext/promptdock/ptring.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const s = R.spots(13, 146);
check("13 spots, the first straight up, clockwise, all as far from the middle", s.length === 13 && Math.abs(s[0].x) < 1e-9 && Math.abs(s[0].y + 146) < 1e-9 && s[1].x > 0 && s.every((p) => Math.abs(Math.hypot(p.x, p.y) - 146) < 1e-9));
check("every spot lies in its own wedge, for 1 to 20 buttons", Array.from({ length: 20 }, (_, i) => i + 1).every((n) => R.spots(n, 146).every((p, i) => R.sectorAt(p.x, p.y, n, 92, 196) === i)));
check("the hole and the outside belong to no button", R.sectorAt(0, 0, 13, 92, 196) === -1 && R.sectorAt(50, 50, 13, 92, 196) === -1 && R.sectorAt(0, -200, 13, 92, 196) === -1 && R.sectorAt(0, -100, 0, 92, 196) === -1);
check("the border between two wedges is half way between their spots", (() => { const a = Math.PI / 13 - Math.PI / 2; const at = (d) => R.sectorAt(Math.cos(a + d) * 146, Math.sin(a + d) * 146, 13, 92, 196); return at(-0.01) === 0 && at(0.01) === 1; })());
check("a wedge is a closed path with numbers only; one button = the whole ring", /^M[-\d. ]+A196 196 0 0 1 [-\d. ]+L[-\d. ]+A92 92 0 0 0 [-\d. ]+Z$/.test(R.wedge(3, 13, 92, 196)) && !/NaN/.test(R.wedge(0, 1, 92, 196) + R.wedge(1, 2, 92, 196)), R.wedge(3, 13, 92, 196));
const c = [R.place(900, 600, 196, 1800, 1200), R.place(5, 5, 196, 1800, 1200), R.place(1799, 1199, 196, 1800, 1200), R.place(100, 100, 196, 300, 900)];
check("the ring opens round the mouse; at an edge it moves in whole; in a small window it is drawn smaller", c[0].x === 900 && c[0].y === 600 && c[0].k === 1 && c[1].x === 202 && c[1].y === 202 && c[2].x === 1598 && c[2].y === 998 && c[3].k < 1 && 196 * c[3].k <= 144.01 && Math.abs(c[3].x - 150) < 0.01, c);
const dock = rd("ext/promptdock/dock.html"), box = dock.slice(dock.indexOf('id="ptools"'), dock.indexOf('class="pleft"')), ids = [...box.matchAll(/<button[^>]*\bid="(\w+)"/g)].map((m) => m[1]);
check("every button of the box has a short name for its wedge", ids.length === 12 && ids.concat("ptCouncil").every((i) => R.NAMES[i]), ids);
check("the script is one of the prompt docker's, after the buttons' own", (() => { const l = JSON.parse(rd("ext/promptdock/ext.json")).scripts; return l.indexOf("ptring.js") > l.indexOf("ptcouncil.js") && l.indexOf("ptcouncil.js") > 0; })());
check("the box is hidden from the first paint (no column flashes up before the ring is made)", /<style>#ptools:not\(\.ptring\):not\(\.ptcol\) \{ display: none; \}<\/style>\s*<div id="ptools">/.test(dock));
check("the prompt box says how to open it, in the three translations too", /placeholder="[^"]*Shift\+click here/.test(dock) && ["ja", "zh-CN", "zh-TW"].every((l) => { const d = JSON.parse(rd(`static/i18n/ui/${l}.json`)).strings, k = Object.keys(d).find((x) => /^Your prompt — or/.test(x)); return dock.includes(k.replace(/&/g, "&amp;").slice(0, 150)) && /Shift\+/.test(d[k]) && d["Goal mode"]; }));
console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
