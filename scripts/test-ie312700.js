#!/usr/bin/env node
/* bitGen Studio 3.127.0: the pattern editing mode (pcpatternedit.js) - Illustrator gap Round G item 1.
 * Tim: "... and continue with the next step". */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pcpatternedit.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };

const L1 = P.lattice("grid", 40, 30), L2 = P.lattice("brickrow", 40, 30, 2), L3 = P.lattice("brickcol", 40, 30, 3), L4 = P.lattice("hexcol", 40, 30), L5 = P.lattice("hexrow", 40, 30);
check("lattice: grid 40 x 30 repeats every 40 x 30; brick by row 1/2 = rows shifted 20, the tile 40 x 60; brick by column 1/3 = 120 x 30",
  L1.pw === 40 && L1.ph === 30 && L2.b[0] === 20 && L2.pw === 40 && L2.ph === 60 && L3.a[1] === 10 && L3.pw === 120 && L3.ph === 30);
check("lattice: hex by column - columns 3/4 of a tile apart, every other one half down, repeating 60 x 30; hex by row 40 x 45",
  L4.a[0] === 30 && L4.a[1] === 15 && L4.pw === 60 && L4.ph === 30 && L5.b[0] === 20 && L5.b[1] === 22.5 && L5.pw === 40 && L5.ph === 45);
const tb = P.tileBox({ x: 100, y: 50, w: 60, h: 40 }, { toArt: true, hsp: 20, vsp: -10 });
const tb2 = P.tileBox({ x: 100, y: 50, w: 60, h: 40 }, { toArt: false, w: 100, h: 100 });
check("tileBox: sized to the art + 20 / -10 spacing = 80 x 30, centred on the art; a set 100 x 100 tile also centred",
  tb.w === 80 && tb.h === 30 && tb.x === 90 && tb.y === 55 && tb2.x === 80 && tb2.y === 20 && tb2.w === 100, { tb, tb2 });
check("copyOffsets: 3 x 3 = the 8 round the tile, 5 x 5 = 24, 7 x 7 = 48; none is the tile itself",
  P.copyOffsets(L1, 3).length === 8 && P.copyOffsets(L1, 5).length === 24 && P.copyOffsets(L1, 7).length === 48 && !P.copyOffsets(L2, 5).some(([x, y]) => x === 0 && y === 0));

/* seamless: the art points put into the repeating rectangle by fillOffsets, repeated by (pw, 0) / (0, ph), are exactly
   the lattice's points - for every type, with the art crossing the tile's edge */
function seamless(type, W, H, f, art) {
  const lat = P.lattice(type, W, H, f), pw = lat.pw, ph = lat.ph, key = (x, y) => Math.round(x * 100) + ":" + Math.round(y * 100);
  const inRect = new Set();
  for (const [dx, dy] of P.fillOffsets(lat, { x: art[0], y: art[1], w: 0.001, h: 0.001 }, pw, ph)) {
    const x = art[0] + dx, y = art[1] + dy; if (x >= 0 && x < pw && y >= 0 && y < ph) inRect.add(key(x, y));
  }
  const fromTile = new Set(), want = new Set(), X = 3 * pw, Y = 3 * ph;
  for (const k of inRect) { const [x, y] = k.split(":").map((v) => +v / 100); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) fromTile.add(key(x + i * pw, y + j * ph)); }
  for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { const x = art[0] + i * lat.a[0] + j * lat.b[0], y = art[1] + i * lat.a[1] + j * lat.b[1]; if (x >= 0 && x < X && y >= 0 && y < Y) want.add(key(x, y)); }
  return fromTile.size === want.size && [...want].every((k) => fromTile.has(k)) && inRect.size > 0;
}
const cases = [["grid", 40, 30, 2, [5, 7]], ["brickrow", 40, 30, 2, [-3, 2]], ["brickrow", 40, 30, 4, [38, 29]], ["brickcol", 40, 30, 3, [12, -5]], ["hexcol", 40, 30, 2, [-6, 14]], ["hexrow", 40, 30, 2, [39, 44]]];
check("fillOffsets: the tile is seamless - repeated, it makes exactly the copies' grid (grid, brick 1/2 + 1/4, brick by column 1/3, hex x 2, art over the edges)",
  cases.every((c) => seamless(...c)), cases.map((c) => [c[0], seamless(...c)]));
const box = { x: -10, y: 5, w: 30, h: 20 };
const fo = P.fillOffsets(L1, box, 40, 30);
check("fillOffsets: art hanging 10 px over the tile's left edge comes in again on the right (shift +40)", fo.some(([x, y]) => x === 0 && y === 0) && fo.some(([x, y]) => x === 40 && y === 0), fo);
const d = new Uint8ClampedArray(10 * 6 * 4); d[(2 * 10 + 3) * 4 + 3] = 255; d[(4 * 10 + 7) * 4 + 3] = 200;
check("alphaBox: the drawn pixels' box (3,2)-(7,4); nothing drawn = null", JSON.stringify(P.alphaBox(d, 10, 6)) === '{"x":3,"y":2,"w":5,"h":3}' && P.alphaBox(new Uint8ClampedArray(16), 2, 2) === null);

const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcpatternedit.js"), "utf8"), ie = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/imageedit.js"), "utf8");
check("editor: Edit ▸ ▦ Make Pattern after Pattern Library…, ▦ Edit Pattern after it; Done -> the Pattern Library (E.patterns.define) + the art kept in a hidden ▦ Pattern group; installed after Global Edit",
  /"edit\.makepattern", "▦ Make Pattern"/.test(src) && /\["Edit", "edit\.patterns"\]/.test(src) && /"edit\.editpattern", "▦ Edit Pattern"/.test(src) && /E\.patterns\.define\(name, c\)/.test(src) && /G\.visible = false; G\.patternDef = def/.test(src)
  && ie.indexOf("PCGlobalEdit.install(E)") < ie.indexOf("PCPatternEdit.install(E)") && ie.indexOf("PCPattern.install(E)") < ie.indexOf("PCPatternEdit.install(E)"));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
