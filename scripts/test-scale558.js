#!/usr/bin/env node
/* 3.558.0 - Tim (27 Dec): "add a scale 1:(input n) input on the top menubar of sketcher so user can make scale models or rc models from the
 * airframe". The sums: reading "1:72", the size as made, what gets too thin, and a model cut into pieces that fit a printer - every piece closed,
 * no volume lost, pin holes on both sides of a cut opposite each other. With the real A310 example. The page: test-make558-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), z = require("zlib"), R = path.join(__dirname, ".."), D = path.join(R, "ext", "pushpulldock");
const S = require(path.join(D, "ppsplit.js")), C = require(path.join(D, "ppscale.js")), O = require(path.join(D, "ppglb.js")); S.tri2 = require("./fixtures/three2d.js")();
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } }, near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);

check("72 · 1:72 · 1/72 · 1 : 72 are all 1:72; 2:1 is twice as big; 0 and words are refused", ["72", "1:72", "1/72", " 1 : 72 "].every((t) => C.parse(t) === 72) && C.parse("2:1") === 0.5 && C.parse("1,5") === 1.5 && C.parse("0") === null && C.parse("big") === null);
check("the words and the file's name", C.word(72) === "1:72" && C.word(0.5) === "2:1" && C.tag(72) === "_1-72" && C.tag(1) === "");
{ const L = [{ color: "#fff", pos: [0, 0, 0, 7.2, 0, 0], nrm: [], idx: [] }], A = C.apply(L, 72); check("the exported points are n times smaller, the drawing's own stay", near(A[0].pos[3], 0.1) && L[0].pos[3] === 7.2 && C.apply(L, 1) === L); }
check("a scale a hair smaller that saves pieces is told: 647 mm on a 320 mm bed", (() => { const f = C.fewer([647.2, 610.8, 216.7], 72, [320, 320, 320]); return f && f.n === 73 && f.pieces === 4; })() && C.fewer([300, 100, 50], 72, [320, 320, 320]) === null);

/* ---- a box, a tube, a plate with holes in a row */
const q = (a, b, c, d) => [[a, b, c], [a, c, d]], box = (x, y, zz, w, d, h) => { const p = (i, j, k) => [x + i * w, y + j * d, zz + k * h]; return [].concat(q(p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0)), q(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)), q(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)), q(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)), q(p(1, 1, 0), p(0, 1, 0), p(0, 1, 1), p(1, 1, 1)), q(p(0, 1, 0), p(0, 0, 0), p(0, 0, 1), p(0, 1, 1))); };
{
  const L = S.bodies([{ name: "bar", tris: box(0, 0, 0, 1, 0.1, 0.1).concat(box(2, 0, 0, 0.5, 0.004, 0.3)) }], 1000);
  check("two loose boxes in one solid are two bodies, both closed; their thickness is read", L.length === 2 && L.every((b) => !b.open && S.leaks(b) === 0) && near(S.volume(L[0]), 1e7, 1) && near(S.thick(L[1]), 4, 0.1), L.map((b) => [b.v.length, S.thick(b)]));
  const r = S.cut(L[0], 0, 400, { pin: 2, deep: 6 }), V = S.volume(r.lo) + S.volume(r.hi), hole = 2 * 6 * S.area2(Array.from({ length: 20 }, (_, i) => [Math.cos(i / 10 * Math.PI), Math.sin(i / 10 * Math.PI)]));
  check("cut at 400 mm with two pins: both halves closed, only the pin holes are missing from the volume", S.leaks(r.lo) === 0 && S.leaks(r.hi) === 0 && r.pins === 2 && near(V, 1e7 - 2 * hole, 0.5), [V, hole, r.pins]);
  const wall = (b, at) => b.v.filter((p) => near(p[0], at, 1e-3)).map((p) => p[1].toFixed(3) + "," + p[2].toFixed(3)); const a = new Set(wall(r.lo, 400)); check("the holes on both sides are opposite each other", wall(r.hi, 400).every((x) => a.has(x)) && a.size > 40, a.size);
  check("a 4 mm plate has no room for a pin: none, and it is still closed", (() => { const x = S.cut(L[1], 0, 2200, { pin: 2, deep: 6 }); return x.pins === 0 && S.leaks(x.lo) === 0; })());
  check("a cut right through corners does not open it", [0, 1000, 500].every((c) => { const x = S.cut(L[0], 0, c, {}); return (!x.lo || S.leaks(x.lo) === 0) && (!x.hi || S.leaks(x.hi) === 0); }));
}
{ const ho = (x) => [[x, 2], [x, 4], [x + 2, 4], [x + 2, 2]], T = S.fill([[0, 0], [20, 0], [20, 6], [0, 6]], [ho(2), ho(6), ho(10), ho(14)]), E = new Map(); T.forEach((t) => t.forEach((a, i) => { const k = a + "_" + t[(i + 1) % 3]; E.set(k, (E.get(k) || 0) + 1); }));
  check("a plate with four holes in a row: no corner lies on another triangle's side (the seam a slicer calls open)", [...E.keys()].filter((k) => !E.has(k.split("_").reverse().join("_"))).length === 20, E.size); }

/* ---- the A310 at 1:72 on a 320 mm printer */
{
  const M = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(D, "examples", "a310.pp3d.gz")))).model, by = new Map(); M.f.forEach((F) => { if (!by.has(F.grp)) by.set(F.grp, []); by.get(F.grp).push(F.loops[0].map((i) => M.v[i])); });
  const L = S.bodies(M.solids.filter((s) => !s.sheet).map((s) => ({ name: s.name, col: s.col, gid: s.gid, tris: by.get(s.gid) || [] })), 1000 / 72), b = S.boxOf(L); check("the airliner at 1:72: 647 × 611 mm, " + L.length + " closed bodies", near(b.max[0] - b.min[0], 647.2, 1) && L.every((x) => !x.open || x.name === "Overhead plates"));
  const r = S.split(L, { bed: [320, 320, 320], pin: 2, deep: 6 }), v0 = L.reduce((s, x) => s + S.volume(x), 0), v1 = r.pieces.reduce((s, p) => s + p.parts.reduce((t, x) => t + S.volume(x), 0), 0);
  check("six pieces, each fits, every body in them closed, pins in the wings and the body", r.pieces.length === 6 && r.pins >= 6 && r.bad === 0 && r.pieces.every((p) => p.box.max.every((x, k) => x - p.box.min[k] <= 320.01) && p.parts.every((x) => S.leaks(x) === 0 || x.name === "Overhead plates")), r.pieces.map((p) => p.parts.length));
  check("no plastic lost: the pieces add up to the whole, less the pin holes", v0 - v1 >= 0 && v0 - v1 < r.pins * 2 * 20, [v0, v1]);
  const thin = C.thinOnes(S.bodies([{ name: "skin", tris: box(0, 0, 0, 1, 1, 0.01) }, { name: "block", tris: box(0, 0, 2, 1, 1, 1) }], 1000 / 72), 0.4); check("a 10 mm skin is 0.14 mm at 1:72: told; a block is not", thin.length === 1 && thin[0].name === "skin" && near(thin[0].t, 0.139, 0.01), thin);
  const F = S.threemf([{ name: "one", parts: [{ name: "a", color: "#ff0000", v: L[0].v, t: L[0].t }, { name: "b", color: "#00ff00", v: L[1].v, t: L[1].t }], move: [0, 0, 0] }, { name: "two", parts: [{ name: "c", color: "#ff0000", v: L[2].v, t: L[2].t }], move: [360, 0, 0] }], "t"), tx = Buffer.from(F).toString("latin1");
  check("the .3mf: a zip, two things to print, the first made of two parts, two colours", tx.startsWith("PK") && (tx.match(/<item /g) || []).length === 2 && (tx.match(/<component /g) || []).length === 2 && (tx.match(/<base /g) || []).length === 2 && !!O);
  const st = S.stl([L[0]], "x"); check("the .stl: 84 bytes + 50 a triangle", st.length === 84 + 50 * L[0].t.length);
}
const src = fs.readFileSync(path.join(D, "ppdock.js"), "utf8"), html = fs.readFileSync(path.join(D, "dock.html"), "utf8");
check("Scale stands on the Sketcher's bar, is saved with the model's view, and both 3D print exports use it", /id="ppScaleN"/.test(html) && /v\.make = root\.PPScale\.state\(\)/.test(src) && /PPScale\.restore\(j\.view && j\.view\.make\)/.test(src) && (src.match(/\(small\(\), nameNow\(\)\)/g) || []).length === 2);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
