#!/usr/bin/env node
/* bitGen Studio 3.123.0: Smart Guides (pcsmartguides.js) - the Move tool lines layers up with each other's edges and centres,
 * guides drawn between them, and equal spacing. Tim: "complete these and next please" (Round F item 2). */
"use strict";
const fs = require("fs"), path = require("path");
const G = require("../ext/imageeditdock/pcsmartguides.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const r1 = G.smartSnap({ x: 203, y: 100, w: 50, h: 50 }, [{ x: 100, y: 300, w: 60, h: 40 }, { x: 400, y: 98, w: 50, h: 60 }], 7);
check("smartSnap: the top 2 px off another's top = shifted onto it (dy -2), a 'top' guide from the box to the other", r1.dy === -2 && r1.dx === 0 && r1.lines.length === 1 && r1.lines[0].k === "top" && r1.lines[0].v === 98 && r1.lines[0].a === 203 && r1.lines[0].b === 450, r1);
const r2 = G.smartSnap({ x: 105, y: 200, w: 50, h: 30 }, [{ x: 110, y: 20, w: 40, h: 40 }], 7);
check("smartSnap: centres line up (130 = 130): no shift, a vertical 'centre' guide spanning both", r2.dx === 0 && r2.lines.some((l) => l.axis === "x" && l.k === "centre" && l.v === 130 && l.a === 20 && l.b === 230), r2.lines);
const r3 = G.smartSnap({ x: 262, y: 100, w: 40, h: 40 }, [{ x: 100, y: 100, w: 40, h: 40 }, { x: 180, y: 100, w: 40, h: 40 }], 7);
check("smartSnap: equal spacing - the gap after the last one 42 ≈ the gap between the others 40: snapped to 40, both gaps shown", r3.dx === -2 && r3.gaps.length === 2 && r3.gaps.every((g) => g.size === 40) && r3.gaps[1].from === 220 && r3.gaps[1].to === 260, r3.gaps);
check("smartSnap: nothing near = no shift, nothing drawn; an axis already snapped (by guidelines / grid) is left alone", (() => { const r = G.smartSnap({ x: 500, y: 500, w: 10, h: 10 }, [{ x: 0, y: 0, w: 10, h: 10 }], 7); const s = G.smartSnap({ x: 203, y: 100, w: 50, h: 50 }, [{ x: 400, y: 98, w: 50, h: 60 }], 7, false, true); return r.dx === 0 && r.dy === 0 && !r.lines.length && s.dy === 0; })());
const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcsmartguides.js"), "utf8"), ie = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/imageedit.js"), "utf8");
check("editor: View ▸ Smart Guides (on at first, kept); wraps the snapping (E.snapPos) for the Move tool; Alt = not now; installed after PCGuides", /"view\.smartguides", "Smart Guides"/.test(src) && /Object\.assign\(\{ on: true \}, store\.get\("smartguides"/.test(src) && /const prev = E\.snapPos;/.test(src) && /e\.altKey\) \{ shown = null;/.test(src) && /PCGuides\.install\(E\);[^\n]*\n\s*if \(win\.PCSmartGuides && win\.PCSmartGuides\.install\) win\.PCSmartGuides\.install\(E\);/.test(ie));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
