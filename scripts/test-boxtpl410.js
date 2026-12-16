#!/usr/bin/env node
/* bitGen Studio 3.410.0: 📐 box templates in the Sketcher's box generator - the two new styles (hinged lid, mailer with its double front
 * wall), the drawer's sleeve and the six templates. Tim (14 Dec): "add some box templates for sketcher"; (16 Dec) "build your 3 ideas".
 * Pure: ext/pushpulldock/ppboxgen.js netOf / sleeveFor / TEMPLATES folded with ppnet.js (as test-boxgen358). The dialog:
 * scripts/test-boxgen358-ui.js. */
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

for (const [st, regs, stock] of [["hinged", 13, "card50"], ["mailer", 14, "eflute"], ["hinged", 13, "bflute"]]) {
  const n = G.netOf({ style: st, L: 120, W: 80, H: 50, stock }), P = n.polys[0].outer, f = folded(n), t = G.stockOf(stock).t;
  check(`${st} (${stock}): one simple outline, ${regs} panels on ${regs - 1} folds (a tree), every fold's ends on the outline`,
    n.polys.length === 1 && simple(P) && f.sp.nReg === regs && f.sp.links.length === regs - 1 && n.bends.every((b) => onEdge(P, b.a) && onEdge(P, b.b)), { simple: simple(P), regs: f.sp.nReg, links: f.sp.links.length });
  const want = [50 + t, 80 + t, 120 + t];
  check(`${st} (${stock}): FOLDED it closes into the inside size + the stock (no flap sticks out) - within the fold allowance`, f.ext.every((v, i) => v >= want[i] - 0.6 && v <= want[i] + 3 * t + 0.6), { ext: f.ext.map((v) => +v.toFixed(2)), want });
}
const h = G.netOf({ style: "hinged", L: 120, W: 80, H: 50 }), m = G.netOf({ style: "mailer", L: 120, W: 80, H: 50 });
check("hinged: the lid hinges on the back wall, a tuck on the lid's front, two ears on its sides; no 180° fold", h.bends.filter((b) => b.kind === "lid").length === 1 && h.bends.filter((b) => b.kind === "tuck").length === 1
  && h.bends.filter((b) => b.kind === "dust").length === 2 && !h.bends.some((b) => b.angle === 180));
check("mailer: + the inner front panel on a 180° fold over the front wall's top edge (the corner flaps between the two layers)", m.bends.filter((b) => b.kind === "rollin" && b.angle === 180).length === 1 && m.labels.some((l) => l.name === "Inner front"));
check("labels: Bottom, Front, Back, Left, Right and Top shown; the tuck, ears and flaps hidden", ["Bottom", "Front", "Back", "Left", "Right", "Top"].every((k) => h.labels.some((l) => l.name === k && !l.hidden)) && h.labels.filter((l) => l.hidden).length === 7);
// the drawer
const tr = { style: "tray", L: 100, W: 70, H: 30, stock: "card50", sleeve: true }, sv = G.sleeveFor(tr), t = 0.5;
check("sleeveFor: a sleeve 1 mm bigger than the tray's outside - its tube W + 2t + 1 by H + t + 1, as long as the tray", sv.style === "sleeve" && sv.L === 72 && sv.W === 31.5 && sv.H === 101 && sv.stock === "card50" && !sv.sleeve, sv);
const tf = folded(G.netOf(tr)), sf = folded(G.netOf(sv));
check("the drawer slides in: the folded tray fits inside the folded sleeve's opening, the sleeve as long as the tray", tf.ext[0] < sf.ext[0] && tf.ext[1] < sf.ext[1] && Math.abs(sf.ext[2] - tf.ext[2]) < 2, { tray: tf.ext, sleeve: sf.ext });
void t;
// the templates
check("six templates: lidded, tray, mailer, drawer, hinged lid, tuck carton - each a valid box", G.TEMPLATES.map((x) => x.id).join().startsWith("lidded,tray,mailer,drawer,hinged,carton") && G.TEMPLATES.every((x) => G.check(x.spec) === "" && !!G.netOf(x.spec)));
check("the lidded template has its lid, the drawer its sleeve, the mailer is corrugated", G.TEMPLATES.find((x) => x.id === "lidded").spec.lid === true && G.TEMPLATES.find((x) => x.id === "drawer").spec.sleeve === true && G.TEMPLATES.find((x) => x.id === "mailer").spec.stock === "eflute");
const SRC = fs.readFileSync(path.join(ROOT, "ext", "pushpulldock", "ppboxgen.js"), "utf8");
check("the dialog: a Templates row (data-tpl) that fills the fields; + a sleeve (drawer) beside + a lid for a tray; make() adds the drawer sleeve", /data-tpl="\$\{x\.id\}"/.test(SRC) && /data-bg="sleeve"/.test(SRC) && /s\.style === "tray" && s\.sleeve/.test(SRC) && /Drawer sleeve/.test(SRC));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
