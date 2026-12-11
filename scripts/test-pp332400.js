#!/usr/bin/env node
/* bitGen Studio 3.324.0: 📐 THE NORTH SYMBOL on the title sheets (ext/pushpulldock/pptitles.js) - Tim: "for the titlesheets in sketcher,
 * can we have a checkbox to show the north symbol, allow user to rotate and change the north symbol in the dialog so user can customize
 * a little and show accurate north when necessary, but sometimes north may not be needed like for parts". cleanNorth, northSvg (4
 * styles, turned point by point, an upright N), shown on each template, kept per model; the .pdf / .dxf draw it (the filled half).
 * The real run: scripts/test-pp332400-ui.js. */
"use strict";
const path = require("path");
const PP = path.join(__dirname, "..", "ext", "pushpulldock");
const PT = require(path.join(PP, "pptitles.js")), D = require(path.join(PP, "ppdrawing.js")), X = require(path.join(PP, "ppdrawout.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const V = [[0, 0, 0], [120, 0, 0], [120, 60, 0], [0, 60, 0], [0, 0, 40], [120, 0, 40], [120, 60, 40], [0, 60, 40]], T = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
const box = { vertices: [].concat(...V), triangles: [].concat(...T) };
const north = (svg) => { const i = svg.indexOf('<g class="north">'); return i < 0 ? null : svg.slice(i, svg.indexOf("</g>", i) + 4); };

check("four styles: an arrow in a circle, a half-filled arrow, a compass star, a simple arrow", PT.NORTHS.map((n) => n[0]).join() === "arrow,half,compass,simple");
check("cleanNorth: shown on the architect's column unless set (a part on the strip / frame: none), the angle kept in -180 … 180, a bad style = arrow",
  PT.cleanNorth(null, "column").show === true && PT.cleanNorth(null, "strip").show === false && PT.cleanNorth(null, "frame").show === false && PT.cleanNorth({ show: false }, "column").show === false &&
  PT.cleanNorth({ angle: 270 }).angle === -90 && PT.cleanNorth({ angle: -190 }).angle === 170 && PT.cleanNorth({ angle: 45.26 }).angle === 45.3 && PT.cleanNorth({ style: "x" }).style === "arrow");
const tip = (g) => { const m = /<path class="tbt" d="M([\d.-]+),([\d.-]+)/.exec(g); return m ? [+m[1], +m[2]] : null; };
const g0 = PT.northSvg(50, 50, 10, { style: "arrow", angle: 0 }), g90 = PT.northSvg(50, 50, 10, { style: "arrow", angle: 90 }), g45 = PT.northSvg(50, 50, 10, { style: "arrow", angle: -45 });
const t0 = tip(g0), t90 = tip(g90), t45 = tip(g45), nPos = (g) => { const m = /<text x="([\d.-]+)" y="([\d.-]+)"/.exec(g); return [+m[1], +m[2]]; };
check("turned point by point: 0° = the tip straight up; 90° = to the right; -45° = up-left; the N past the tip, upright (no rotate)",
  Math.abs(t0[0] - 50) < 1e-6 && Math.abs(t0[1] - 37.5) < 1e-6 && Math.abs(t90[0] - 62.5) < 1e-6 && Math.abs(t90[1] - 50) < 1e-6 && t45[0] < 50 && t45[1] < 50 && Math.abs((50 - t45[0]) - (50 - t45[1])) < 1e-6 &&
  nPos(g90)[0] > 67 && !/rotate/.test(g90) && />N</.test(g90), [t0, t90, t45, nPos(g90)]);
check("the styles: arrow = circle + outline; half / compass / simple have a filled part (class nfill); compass a star of 8 corners; simple no circle",
  /<circle/.test(g0) && !/nfill/.test(g0) && /nfill/.test(PT.northSvg(0, 0, 5, { style: "half" })) && /nfill/.test(PT.northSvg(0, 0, 5, { style: "compass" })) &&
  (/<path class="tbt" d="([^"]+)"/.exec(PT.northSvg(0, 0, 5, { style: "compass" }))[1].match(/L/g) || []).length === 7 && !/<circle/.test(PT.northSvg(0, 0, 5, { style: "simple" })));
const sh = (tpl, n) => D.sheet(box, { name: "Part", titles: { tpl, fields: n === undefined ? {} : { north: n } } }).svg;
check("on each template: the column shows it by default, ticked off = none; the strip / frame only when ticked",
  north(sh("column")) && !north(sh("column", { show: false })) && !north(sh("strip")) && north(sh("strip", { show: true })) && !north(sh("frame")) && north(sh("frame", { show: true, style: "compass" })));
const fr = D.sheet(box, { name: "Part", paper: [420, 297], titles: { tpl: "frame", fields: { north: { show: true, angle: 30, style: "half" } } } });
const B = PT.frameBlock(420, 297), ng = north(fr.svg), xs = (ng.match(/[\d.]+,[\d.]+/g) || []).map((q) => +q.split(",")[0]);
check("the frame's north sits left of its block (not over the views or the block)", xs.length > 3 && Math.max(...xs) < B.x && Math.min(...xs) > fr.area.x0, { max: Math.max(...xs), blockX: B.x });
const P = X.prims(fr.svg), fills = P.items.filter((i) => i.t === "fill"), dx = X.dxf(fr.svg), pdf = Buffer.from(X.pdf(fr.svg, { title: "n" })).toString("latin1");
check("the .pdf / .dxf: the filled half a fill (f / SOLID), the outline and circle drawn, the N a text", fills.length >= 1 && / f\n/.test(pdf) && /\nSOLID\n/.test(dx) && /\nCIRCLE\n/.test(dx) && P.items.some((i) => i.t === "text" && i.s === "N"));
check("kept per model (MODEL_FIELDS + north)", PT.MODEL_FIELDS.includes("north"));
const SRC = require("fs").readFileSync(path.join(PP, "pptitles.js"), "utf8");
check("the dialog: Show the north symbol, its style, True north ° (a number + a slider) and a live preview", /id = "ppTtlNorth"/.test(SRC) && /id = "ppTtlNStyle"/.test(SRC) && /id = "ppTtlNAng"/.test(SRC) && /id = "ppTtlNRange"/.test(SRC) && /Show the north symbol/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
