#!/usr/bin/env node
/* 3.558.0 - Tim (27 Dec): "is it possible to make the cockpit 3d printable or lasercut for sim panels?" - ✂ a panel (pppanel.js): the board, the
 * openings, round holes, engraved words, cut into pieces that fit, as .svg / .dxf for a laser and closed bodies for a printer. First a small panel of
 * its own, then the A310 cockpit's real ones. The page: test-make558-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), z = require("zlib"), D = path.join(__dirname, "..", "ext", "pushpulldock");
const S = require(path.join(D, "ppsplit.js")), P = require(path.join(D, "pppanel.js")); S.tri2 = require("./fixtures/three2d.js")();
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } }, near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
/* a prism over a polygon (counter-clockwise, holes clockwise) between two heights, metres */
const prism = (o, h, a, b) => { const all = o.concat(...h), T = []; S.fill(o, h).forEach((t) => { T.push(t.map((i) => [...all[i], b]), [t[0], t[2], t[1]].map((i) => [...all[i], a])); }); [o].concat(h).forEach((l) => l.forEach((p, i) => { const q = l[(i + 1) % l.length]; T.push([[...p, a], [...q, a], [...q, b]], [[...p, a], [...q, b], [...p, b]]); })); return T; };
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], circ = (x, y, r, n) => Array.from({ length: n || 40 }, (_, i) => [x + r * Math.cos(i / (n || 40) * 2 * Math.PI), y + r * Math.sin(i / (n || 40) * 2 * Math.PI)]);
const mm = (L) => L.map((p) => [p[0] / 1000, p[1] / 1000]), pr = (o, h, a, b) => prism(mm(o), h.map(mm), a / 1000, b / 1000), turn = (T, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return T.map((t) => t.map(([x, y, zz]) => [x, y * c - zz * s, y * s + zz * c])); };
const things = [["Board", pr(rect(0, 0, 200, 120), [], -10, 0)], ["Gauge", pr(circ(50, 60, 30), [], 0, 4)], ["Needle", pr(rect(49, 50, 2, 30), [], 4, 5)], ["Screen", pr(rect(100, 60, 60, 40), [], 0, 1.6)], ["Knobs", pr(circ(110, 25, 8), [], 0, 14).concat(pr(circ(140, 25, 8), [], 0, 14))],
  ["Words", pr(rect(100, 45, 20, 6), [rect(102, 47, 16, 2).reverse()], 0, 0.4).concat(pr(rect(125, 45, 1, 6), [], 0, 0.4))], ["Chair", pr(rect(50, 40, 40, 40), [], 300, 500)]];
for (const [deg, word] of [[0, "lying flat"], [75, "leaning 75°"], [200, "over your head"]]) {
  const L = S.bodies(things.map(([name, T], i) => ({ name, gid: i, tris: turn(T, deg) })), 1000), me = L.filter((b) => b.name === "Board"), rest = L.filter((b) => b.name !== "Board"), a = deg * Math.PI / 180;
  const fr = P.frame([0, -Math.sin(a), Math.cos(a)], [0, 0, 0]), B = P.boards(me, fr), T = P.things(rest, fr, B), k = Object.fromEntries(T.list.map((x) => [x.name, x.kind]));
  check("a panel " + word + ": 200 × 120 mm, the gauge and the screen are openings, the knobs round holes, the words engraved, the needle too, the chair is not on it", B.length === 1 && near(Math.abs(S.area2(B[0].o)), 24000, 1) && k.Gauge === "cut" && k.Screen === "cut" && k.Knobs === "hole" && k.Words === "mark" && k.Needle === "mark" && !k.Chair, k);
  if (deg !== 75) continue;
  const modes = Object.fromEntries(T.list.map((x) => [x.name, { kind: x.kind }])), r = P.plan({ boards: B, things: T.items, modes, gap: 0.5, hole: 7, screw: 4, W: 310, H: 250 }), p = r.pieces[0], g = p.holes.find((h) => h.r > 20);
  check("one piece; the round gauge is a true circle 0.5 mm bigger, the knobs 7 mm holes, a screw near each corner", r.pieces.length === 1 && p.holes.length === 4 && g && near(g.r, 30.5, 0.05) && p.holes.filter((h) => near(h.r || 0, 3.5)).length === 2 && p.screws.length === 4, p.holes.map((h) => h.r));
  check("the needle over the gauge goes with it; the word keeps the hole inside its letter", p.marks.length === 2 && p.marks.some((m) => m.h.length === 1), p.marks.map((m) => m.h.length));
  check("seen from the front: the gauge is left of the screen, the words under it", g.c[0] < p.x + 80 && p.marks.every((m) => m.o.every((q) => q[1] < p.y + 60)));
  const sheet = P.pack(r.pieces, 310, 250), svg = P.svg(sheet[0], "x"), dxf = P.dxf(sheet[0]);
  check("the .svg: millimetres, CUT red with 7 circles, ENGRAVE black", /width="204mm" height="124mm"/.test(svg) && /id="CUT"[^>]*stroke="#ff0000"/.test(svg) && (svg.match(/<circle /g) || []).length === 7 && /id="ENGRAVE" fill="#000000" fill-rule="evenodd"/.test(svg), svg.slice(0, 300));
  check("the .dxf: circles stay circles, layers CUT and ENGRAVE, millimetres", (dxf.match(/\nCIRCLE\n8\nCUT\n/g) || []).length === 7 && (dxf.match(/POLYLINE\n8\nENGRAVE\n/g) || []).length === 3 && /\$INSUNITS\n70\n4\n/.test(dxf) && dxf.trim().endsWith("EOF"));
  const f = P.solid(p, { t: 3, deep: 0.6, letters: "sunk" }), i2 = P.solid(p, { t: 3, deep: 0.6, letters: "inlay" }), area = 24000 - [30.5, 3.5, 3.5].reduce((s, q) => s + Math.PI * q * q, 0) - 61 * 41 - 4 * Math.PI * 4, words = (20 * 6 - 16 * 2 + 6);
  check("the print: closed, 3 mm thick, the words 0.6 deep", S.leaks(f.plate) === 0 && near(S.volume(f.plate), area * 3 - words * 0.6, 25) && !f.letters, [S.volume(f.plate), area * 3 - words * 0.6]);
  check("... in a second colour: a second closed body that fills the words flush", S.leaks(i2.letters) === 0 && near(S.volume(i2.letters), words * 0.6, 0.5) && near(Math.max(...i2.letters.v.map((q) => q[2])), 3));
  modes.Screen.kind = "off"; modes.Knobs.d = 12; const r2 = P.plan({ boards: B, things: T.items, modes, W: 110, H: 130, screw: 0 }); check("the screen left out, 12 mm for the knobs, a small sheet: two pieces, the cut runs between gauge and knobs", r2.pieces.length === 2 && r2.openings === 3 && r2.pieces.every((q) => q.w <= 110.01) && r2.pieces.reduce((s, q) => s + q.holes.length, 0) === 3 && r2.pieces.some((q) => q.holes.some((h) => near(h.r, 6))), r2.pieces.map((q) => [q.w, q.holes.length]));
}
/* ---- the A310 cockpit's own panels */
const M = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(D, "examples", "a310cockpit.pp3d.gz")))).model, by = new Map(); M.f.forEach((F) => { if (!by.has(F.grp)) by.set(F.grp, []); by.get(F.grp).push(F.loops[0].map((i) => M.v[i])); });
const L = S.bodies(M.solids.map((s) => ({ name: s.name, gid: s.gid, tris: by.get(s.gid) || [] })), 1000);
for (const [name, n, open, mark, words] of [["Overhead base", [0, -0.34, -0.94], 290, 160, "PROBE HEAT and its fellows"], ["Main panel", [0, -0.97, 0.26], 100, 55, "the gauges' words"], ["Pedestal base", [0, -0.07, 1], 110, 100, "the radios' words"]]) {
  const me = L.filter((b) => b.name === name); let best = null; me.forEach((b) => b.t.forEach((t) => { const [a, c, d] = t.map((i) => b.v[i]), u = c.map((x, i) => x - a[i]), v = d.map((x, i) => x - a[i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m); if ((m[0] * n[0] + m[1] * n[1] + m[2] * n[2]) / l > 0.98 && (!best || l > best.l)) best = { l, m, a }; }));
  const fr = P.frame(best.m, best.a), B = P.boards(me, fr), T = P.things(L.filter((b) => b.name !== name), fr, B), modes = Object.fromEntries(T.list.map((x) => [x.name, { kind: x.kind }])), r = P.plan({ boards: B, things: T.items, modes });
  const kind = (re) => T.list.filter((x) => re.test(x.name)).map((x) => x.kind), fits = r.pieces.every((p) => (p.w <= 310.01 && p.h <= 250.01) || (p.w <= 250.01 && p.h <= 310.01)), X = r.pieces.map((p) => P.solid(p, { letters: "inlay" }));
  check(name + ": " + r.openings + " openings and " + r.marks + " markings (" + words + ") in " + r.pieces.length + " pieces that fit 310 × 250; plates are lines, knobs round, buttons and gauges cut out", r.openings >= open && r.marks >= mark && fits && kind(/ plates$/).every((k) => k === "line") && kind(/knobs$/i).every((k) => k === "hole") && kind(/gauges$|buttons \d|displays$/).every((k) => k === "cut") && kind(/^Lettering/).every((k) => k === "mark"), T.list.map((x) => x.name + " " + x.kind));
  check("... every board and every word a closed body", X.every((x) => S.leaks(x.plate) === 0 && (!x.letters || S.leaks(x.letters) === 0)) && X.reduce((s, x) => s + x.words, 0) >= mark * 0.9, X.map((x) => S.leaks(x.plate)));
}
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
