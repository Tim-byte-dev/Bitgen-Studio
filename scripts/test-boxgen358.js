#!/usr/bin/env node
/* bitGen Studio 3.358.0: 📐 the box generator + rounded folds. Tim: "go with next, use your suggestions for the 3 questions" (the packaging
 * road's step 2: card first, corrugated as an option) and "Folds show as sharp hinges ... please fix these". Pure parts:
 * ext/pushpulldock/ppboxgen.js (each style's flat blank) and ext/pushpulldock/ppnet.js foldMesh / allowOf (a bend's allowance rolled round
 * the sheet's radius). The real run: scripts/test-boxgen358-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppboxgen.js")), N = require(path.join(ROOT, "ext", "pushpulldock", "ppnet.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const folded = (n, frac) => { const sp = N.splitNet(n.polys, n.bends), fm = N.foldMesh(sp, n.bends, frac == null ? 1 : frac, { allow: N.allowOf(n.sheet) }); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < fm.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], fm.pos[i + k]); mx[k] = Math.max(mx[k], fm.pos[i + k]); } return { sp, fm, ext: mx.map((v, k) => v - mn[k]).sort((a, b) => a - b) }; };
const area = (P) => Math.abs(P.reduce((a, q, i) => { const r = P[(i + 1) % P.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
const simple = (P) => { const seg = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  for (let i = 0; i < P.length; i++) for (let j = i + 2; j < P.length; j++) { if (i === 0 && j === P.length - 1) continue; if (seg(P[i], P[(i + 1) % P.length], P[j], P[(j + 1) % P.length])) return false; } return new Set(P.map((q) => q.join())).size === P.length; };
check("styles: RTE, STE, tray, sleeve (+ 3.410.0 hinged, mailer; 3.413.0 rsc, pyramid; 3.415.0 insert); stocks: card 0.35 / 0.5 / 0.8, E-flute 1.5, B-flute 3 (corrugated k 0.5)", G.STYLES.map((s) => s[0]).join() === "rte,ste,tray,sleeve,hinged,mailer,rsc,pyramid,insert" && G.stockOf("eflute").t === 1.5 && G.stockOf("bflute").k === 0.5 && G.stockOf("card50").r === 0.5);
check("check: a side under 10 mm or over 2 m, an unknown style", /10 mm/.test(G.check({ L: 5 })) && /2 m/.test(G.check({ H: 3000 })) && /style/.test(G.check({ style: "x" })) && G.check({}) === "");
const want = { rte: [13, 12, [50.5, 80.5, 120.5]], ste: [13, 12, [50.5, 80.5, 120.5]], tray: [9, 8, [50.5, 80.5, 120.5]], sleeve: [5, 4, [50.5, 80.5, 120]] };
for (const st of Object.keys(want)) {
  const n = G.netOf({ style: st, L: 80, W: 50, H: 120, stock: "card50" }), f = folded(n), [regs, links, ext] = want[st], P = n.polys[0].outer;
  check(`${st}: one simple outline (no crossings, no repeated corner), ${regs} panels on ${links} folds - a tree`, n.polys.length === 1 && simple(P) && f.sp.nReg === regs && f.sp.links.length === links && n.bends.length === links, { pts: P.length, regs: f.sp.nReg, links: f.sp.links.length });
  check(`${st}: FOLDED it is the inside size + the stock (80 × 50 × 120 inside -> ${ext.join(" × ")} within 0.6 mm)`, f.ext.every((v, i) => Math.abs(v - ext[i]) < 0.6), f.ext.map((v) => +v.toFixed(2)));
  const f0 = folded(n, 0), A0 = (() => { let a = 0; const q = f0.fm.pos; for (let i = 0; i < q.length; i += 9) a += Math.abs((q[i + 3] - q[i]) * (q[i + 7] - q[i + 1]) - (q[i + 6] - q[i]) * (q[i + 4] - q[i + 1])) / 2; return a; })();
  check(`${st}: flat (0 %) it lies in the plane and its triangles cover exactly the outline's area`, f0.ext[0] < 1e-6 && Math.abs(A0 - area(P)) < 1e-6 * area(P), [A0, area(P)]);
}
const r = G.netOf({ style: "rte", L: 80, W: 50, H: 120 }), RP = r.polys[0].outer, bodyTop = r.bends.find((b) => b.kind === "lid" && b.a[1] > 0).a[1];
const frontMid = (() => { const w = r.bends.filter((b) => b.kind === "wall").map((b) => b.a[0]).sort((a, b) => a - b); return (w[2] + w[3]) / 2; })();
check("rte: the tucks on their lids, the front's top edge has a thumb notch (a half circle, radius 10, cut into the panel)", r.bends.filter((b) => b.kind === "tuck").length === 2 && RP.filter((q) => q[1] < bodyTop - 0.5 && Math.abs(Math.hypot(q[0] - frontMid, q[1] - bodyTop) - 10) < 1e-3).length >= 10, { bodyTop, frontMid });
check("rte: the strip is exactly glue 18 + 2 × (80.5 + 50.5) = 280 mm wide (every panel keeps its corners)", Math.abs(r.size.w - 280) < 1e-6, r.size);
const ste = G.netOf({ style: "ste", L: 80, W: 50, H: 120 }), xs = (n) => n.bends.filter((b) => b.kind === "lid").map((b) => Math.round((b.a[0] + b.b[0]) / 2));
check("ste: both lids on the same panel; rte: on opposite panels (back top, front bottom)", new Set(xs(ste)).size === 1 && new Set(xs(r)).size === 2, { ste: xs(ste), rte: xs(r) });
check("every fold carries the stock's crease radius; the net is centred on the origin", r.bends.every((b) => b.radius === 0.5) && Math.abs(Math.min(...r.polys[0].outer.map((q) => q[0])) + Math.max(...r.polys[0].outer.map((q) => q[0]))) < 1e-6);
const cor = folded(G.netOf({ style: "rte", L: 80, W: 50, H: 120, stock: "bflute" }));
check("B-flute (3 mm): bigger panels (+3 each) and visibly ROUNDED folds", Math.abs(cor.ext[0] - 53) < 3 && cor.fm.reg.length > folded(r).fm.reg.length * 0.9, cor.ext);
// rounded folds
const pl = [{ outer: [[0, 0], [100, 0], [100, 50], [0, 50]], holes: [] }], bd = [{ a: [0, 20], b: [100, 20], up: true, angle: 90 }], sp = N.splitNet(pl, bd);
const hinge = N.foldMesh(sp, bd, 1, { allow: () => 0 }), round = N.foldMesh(sp, bd, 1, { allow: () => 10 });
const ext = (fm) => { let z = -1e9, y = 1e9; for (let i = 0; i < fm.pos.length; i += 3) { z = Math.max(z, fm.pos[i + 2]); y = Math.min(y, fm.pos[i + 1]); } return [z, y]; };
check("foldMesh with no allowance = the 3.356 hinge (the child panel straight up: z 20 at y 20)", Math.abs(ext(hinge)[0] - 20) < 1e-9 && Math.abs(ext(hinge)[1] - 20) < 1e-9, ext(hinge));
const R = 10 / (Math.PI / 2);
check("…a 10 mm allowance rolls round R = L / angle (6.37): the panel starts R below the band and rises 15 + R", Math.abs(ext(round)[1] - (25 - R)) < 1e-6 && Math.abs(ext(round)[0] - (15 + R)) < 1e-6, ext(round));
check("…the band is sliced into strips so the curve shows (many more triangles); flat at 0 %", round.reg.length > hinge.reg.length * 4 && N.foldMesh(sp, bd, 0, { allow: () => 10 }).pos.every((v, i) => i % 3 !== 2 || Math.abs(v) < 1e-9));
check("allowOf: (inner radius + k·t) × angle (card 0.5: (0.5 + 0.22) × π/2)", Math.abs(N.allowOf({ t: 0.5, r: 0.5, k: 0.44 })(0, { radius: 0.5 }, 90) - 0.72 * Math.PI / 2) < 1e-9);
const BG = rd("ext/pushpulldock/ppboxgen.js"), FL = rd("ext/pushpulldock/ppflat.js"), SL = rd("ext/pushpulldock/ppsolid.js"), DK = rd("ext/pushpulldock/ppdock.js"), X = JSON.parse(rd("ext/pushpulldock/ext.json"));
check("wired: ext.json (after ppnet.js), the 📐 button in the Shapes strip, ppsolid keeps boxgen + sheet and shows its panel, ppflat runs its net", X.scripts.indexOf("ppboxgen.js") === X.scripts.indexOf("ppnet.js") + 1 && /BG\.open\(\)/.test(DK) && /so\.boxgen = JSON\.parse/.test(SL) && /PPBoxGen\.panel\(b, so\)/.test(SL) && /so\.boxgen && root\.PPBoxGen/.test(FL) && /function resize\(sid, sp\)/.test(BG));
const PV = rd("ext/imageeditdock/pcboxview.js"), NT = rd("ext/pushpulldock/ppnet.js"), IE = rd("ext/imageeditdock/imageedit.js");
check("the mockup and the editor's preview fold with foldMesh (the sheet's radius - the link carries the sheet)", /foldMesh\(net, ST\.raw\.bends/.test(NT) && /PP\(\)\.foldMesh\(net, bx\.bends/.test(PV) && /sheet: raw\.sheet \?/.test(NT));
check("the preview follows the canvas: imageedit.js renderLayers calls E.afterRender; pcboxview updates the face's texture (no rebuild) within 90 ms", /if \(E\.afterRender\) try \{ E\.afterRender\(\); \}/.test(IE) && /tex\[f\]\.needsUpdate = true/.test(PV) && /setTimeout\(\(\) => \{ st\.liveT = 0;/.test(PV));
check("a narrow editor: a splitter (drag, remembered) and ⧉ float (a small window over the canvas; a narrow editor floats it by itself)", /pcbxsplit/.test(PV) && /class="pcbxfloat"/.test(PV) && /hw < 640/.test(PV));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
