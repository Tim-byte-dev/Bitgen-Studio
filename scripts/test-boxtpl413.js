#!/usr/bin/env node
/* bitGen Studio 3.413.0: more 📐 box templates - Tim: "add some box templates and go next". Two new styles (the regular slotted
 * shipping carton FEFCO 0201, a glued pyramid) and seven templates (shipping carton, pizza, shoe, bottle, jewellery drawer, pyramid,
 * cube). Pure: ext/pushpulldock/ppboxgen.js folded with ppnet.js (as test-boxtpl410). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppboxgen.js")), N = require(path.join(ROOT, "ext", "pushpulldock", "ppnet.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const folded = (n) => { const sp = N.splitNet(n.polys, n.bends), fm = N.foldMesh(sp, n.bends, 1, { allow: N.allowOf(n.sheet) }); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < fm.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], fm.pos[i + k]); mx[k] = Math.max(mx[k], fm.pos[i + k]); } return { sp, ext: mx.map((v, k) => v - mn[k]).sort((a, b) => a - b) }; };
const simple = (P) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])), seg = (a, b, c, d) => o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  for (let i = 0; i < P.length; i++) for (let j = i + 2; j < P.length; j++) { if (i === 0 && j === P.length - 1) continue; if (seg(P[i], P[(i + 1) % P.length], P[j], P[(j + 1) % P.length])) return false; }
  return new Set(P.map((q) => q.join())).size === P.length; };
const onEdge = (P, q) => P.some((a, i) => { const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.abs(Math.hypot(q[0] - a[0], q[1] - a[1]) + Math.hypot(q[0] - b[0], q[1] - b[1]) - L) < 1e-6; });
const cases = [["rsc", 300, 200, 150, "bflute", 13], ["rsc", 80, 50, 120, "card50", 13], ["pyramid", 80, 80, 80, "card35", 9], ["pyramid", 120, 80, 60, "card50", 9]];
for (const [st, L, W, H, stock, regs] of cases) {
  const n = G.netOf({ style: st, L, W, H, stock }), P = n.polys[0].outer, f = folded(n), t = G.stockOf(stock).t, want = [L, W, H].map((v) => v + t).sort((a, b) => a - b);
  check(`${st} ${L}×${W}×${H} (${stock}): one simple outline, ${regs} panels on ${regs - 1} folds, every fold on the outline`, simple(P) && f.sp.nReg === regs && f.sp.links.length === regs - 1 && n.bends.every((b) => onEdge(P, b.a) && onEdge(P, b.b)), { simple: simple(P), regs: f.sp.nReg });
  check(`${st} ${L}×${W}×${H}: FOLDED it closes to the inside size + the stock (flaps and tabs inside)`, f.ext.every((v, i) => v >= want[i] - 0.6 && v <= want[i] + 3 * t + 2), { ext: f.ext.map((v) => +v.toFixed(2)), want });
}
const r = G.netOf({ style: "rsc", L: 300, W: 200, H: 150, stock: "bflute" });
check("rsc: 8 flaps (4 top, 4 bottom) half the width deep - the long ones meet in the middle", r.bends.filter((b) => b.kind === "flap").length === 8 && r.labels.filter((l) => /flap/i.test(l.name) && l.hidden).length >= 8);
const py = G.netOf({ style: "pyramid", L: 80, W: 80, H: 80 });
check("pyramid: 4 walls at 180 - atan(H / half the base) (116.6° for 80 × 80 × 80), 4 glue tabs", py.bends.filter((b) => b.kind === "wall").every((b) => Math.abs(b.angle - (180 - Math.atan2(80, 40.25) * 180 / Math.PI)) < 0.1) && py.bends.filter((b) => b.kind === "tab").length === 4);
const ids = G.TEMPLATES.map((x) => x.id);
check("13 templates in 3.413.0 (more later): + shipping carton, pizza, shoe, bottle, jewellery drawer, pyramid, cube - each a valid box", ids.length >= 13 && ["shipping", "pizza", "shoe", "bottle", "jewel", "pyramid", "cube"].every((k) => ids.includes(k)) && G.TEMPLATES.every((x) => G.check(x.spec) === "" && !!G.netOf(x.spec)), ids);
check("the shipping carton is B-flute RSC, the shoe box has its lid, the jewellery drawer its sleeve", G.TEMPLATES.find((x) => x.id === "shipping").spec.style === "rsc" && G.TEMPLATES.find((x) => x.id === "shoe").spec.lid && G.TEMPLATES.find((x) => x.id === "jewel").spec.sleeve);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
