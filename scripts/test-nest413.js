#!/usr/bin/env node
/* bitGen Studio 3.413.0: 🖨 several copies of a box net nested on A4 / A3 sheets (packaging step 5, part 2 - ext/pushpulldock/ppprepress.js
 * nest). Tim: "add some box templates and go next". The real print: scripts/test-net356-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const R = require(path.join(ROOT, "ext", "pushpulldock", "ppprepress.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const inside = (N) => N.place.every((p) => p.x >= N.margin - 1e-6 && p.y >= N.margin - 1e-6 && p.x + N.cell.w <= N.sheet.w - N.margin + 1e-6 && p.y + N.cell.h <= N.sheet.h - N.margin + 1e-6);
const apart = (N) => { for (const a of N.place) for (const b of N.place) { if (a === b || a.sheet !== b.sheet) continue; const ox = Math.min(a.x + N.cell.w, b.x + N.cell.w) - Math.max(a.x, b.x), oy = Math.min(a.y + N.cell.h, b.y + N.cell.h) - Math.max(a.y, b.y); if (ox > -N.gap + 1e-6 && oy > -N.gap + 1e-6) return false; } return true; };
const a = R.nest({ w: 120, h: 80 }, "a4", 7, { gap: 5, margin: 8 });
check("120 × 80 mm × 7 on A4: turned 90° - 4 a sheet, 2 sheets, every copy inside the margins and 5 mm apart", a.perSheet === 4 && a.sheets === 2 && a.place.length === 7 && a.place[0].rot === 90 && inside(a) && apart(a), a);
const b = R.nest({ w: 60, h: 40 }, "a3", 30);
check("60 × 40 × 30 on A3: one sheet holds them all (inside, apart)", b.sheets === 1 && b.perSheet >= 30 && inside(b) && apart(b), { per: b.perSheet, sheets: b.sheets });
check("A3 holds more a sheet than A4", R.nest({ w: 90, h: 70 }, "a3", 1).perSheet > R.nest({ w: 90, h: 70 }, "a4", 1).perSheet);
check("too big for the sheet: an error that says to tile it", /does not fit on A4 - tile it/.test(R.nest({ w: 300, h: 500 }, "a4", 2).error || ""));
check("rows from the top: the first copy is the highest", a.place[0].y > a.place[2].y);
const NET = rd("ext/pushpulldock/ppnet.js");
check("the print: print(fmt, sheet, copies) nests, each copy drawn turned when its cell is (PL.degrees(90)); 🖨 ▸ several copies on A4 / A3… asks how many (H3Ask)",
  /async function print\(fmt, sheetIn, copiesIn\)/.test(NET) && /RP\.nest\(\{ w: pg\.w, h: pg\.h \}, sheet, copies/.test(NET) && /rotate: PL\.degrees\(90\)/.test(NET) && /copiesPrint\("a4"\)/.test(NET) && /H3Ask\.text\("🖨 Several copies"/.test(NET));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
