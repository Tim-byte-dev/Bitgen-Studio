#!/usr/bin/env node
/* 3.557.0: ppundo.js - the Sketcher's undo steps kept as what differs from the next one (Tim's cockpit: 12 MB a step, only the last 35 could
 * be undone and the browser ran out of memory). Every step must come back letter for letter. */
"use strict";
const path = require("path"), U = require(path.join(__dirname, "..", "ext", "pushpulldock", "ppundo.js")), G = require(path.join(__dirname, "..", "ext", "pushpulldock", "ppgeo.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
/* a real model drawn step by step */
const M = G.newModel(), all = [], L = [], rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
const snap = () => JSON.stringify(G.toJson(M));
for (let i = 0; i < 60; i++) {
  const t = snap(); all.push(t); U.push(L, t);
  const x = rnd() * 9, y = rnd() * 9; if (i % 7 === 3 && M.f.length > 4) G.remove(M, { f: [M.f[Math.floor(rnd() * M.f.length)].id] });
  else if (i % 9 === 5) G.move(M, G.selVerts(M, { f: [M.f[2].id] }), [0.1, 0, 0]);
  else G.addFace(M, [[x, y, i], [x + 1, y, i], [x + 1, y + 1, i], [x, y + 1, i]]);
  if (i % 11 === 6) { M.g = (M.g || []).concat([{ id: M.n++, name: "Größe ✈ 𝄞 " + i }]); }
}
check("60 steps, the newest three whole, the older ones packed", L.length === 60 && L.slice(-3).every((x) => typeof x === "string") && L.slice(0, -3).every((x) => typeof x !== "string"));
check("they take a fraction of the text", U.size(L) < all.reduce((n, x) => n + x.length, 0) / 6, [U.size(L), all.reduce((n, x) => n + x.length, 0)]);
{
  const c = L.slice(); let ok = true; for (let i = 59; i >= 0; i--) { if (U.pop(c) !== all[i]) { ok = false; break; } } check("undone one by one: each comes back letter for letter (accents, signs and two-part characters too)", ok && c.length === 0 && U.pop(c) === undefined);
}
{
  const c = L.slice(); c.pop(); U.push(c, all[59] + " "); c.pop(); c.pop(); let ok = U.pop(c) === all[57]; ok = ok && U.pop(c) === all[56] && U.pop(c) === all[55]; check("steps taken off by hand (Fillet and Move swap their last step) do no harm", ok);
}
{
  const u = L.slice(), r = []; let now = snap(); for (let i = 0; i < 40; i++) { U.push(r, now); now = U.pop(u); } let ok = now === all[20]; for (let i = 0; i < 40; i++) { U.push(u, now); now = U.pop(r); if (i < 39 && now !== all[21 + i]) ok = false; } check("40 undone, 40 redone: the same model, the list as long as before", ok && now === snap() && u.length === 60 && U.pop(u) === all[59]);
}
{
  const c = L.slice(); U.trim(c, U.size(c) * 0.93, 5); check("over its size: the oldest go", c.length < 60 && c.length > 5 && U.size(c) <= U.size(L) * 0.93 + 1); const d = L.slice(); U.trim(d, 10, 5); check("five always stay", d.length === 5, d.length);
  const odd = ["", "{}", "abc", '{"v":[],"f":[],"e":[]}', "x"]; const e = []; for (let k = 0; k < 4; k++) odd.forEach((s) => U.push(e, s)); let ok = true; for (let k = 19; k >= 0; k--) if (U.pop(e) !== odd[k % 5]) ok = false; check("any text, also an empty one", ok);
}
{
  const v = Array.from({ length: 60000 }, (_, i) => [i / 7, (i * 13) % 97, 0.0123 * i]), f = Array.from({ length: 90000 }, (_, i) => ({ id: i + 1, loops: [[i % 60000, (i + 1) % 60000, (i + 2) % 60000]], mat: null, grp: i >> 9 })), mk = (k) => JSON.stringify({ v: v.concat([[k, k, k]]), f: f.concat([{ id: 1e6 + k, loops: [[1, 2, 3]] }]), e: [], g: [], n: k });
  const S = Array.from({ length: 12 }, (_, k) => mk(k)), t = Date.now(), c = []; S.forEach((s) => U.push(c, s)); const ms = (Date.now() - t) / 12; check(`a ${(S[0].length / 1e6).toFixed(1)} MB model: a step costs little time and next to no room`, ms < 150 && U.size(c) < S[0].length * 3.01, { ms, size: U.size(c) });
  let ok = true; for (let k = 11; k >= 0; k--) if (U.pop(c) !== S[k]) ok = false; check("... and comes back", ok);
}
const fs = require("fs"), rd = (f) => fs.readFileSync(path.join(__dirname, "..", "ext", "pushpulldock", f), "utf8"), DK = rd("ppdock.js"), EJ = JSON.parse(rd("ext.json")).scripts;
check("the dock keeps its steps with it (undo and redo)", /UN\(\)\.push\(S\.undo, before\)/.test(DK) && /restore\(UN\(\)\.pop\(S\.undo\)\)/.test(DK) && /restore\(UN\(\)\.pop\(S\.redo\)\)/.test(DK) && EJ.indexOf("ppundo.js") >= 0 && EJ.indexOf("ppundo.js") < EJ.indexOf("ppdock.js"));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
