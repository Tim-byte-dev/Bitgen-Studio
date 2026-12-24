#!/usr/bin/env node
/* bitGen Studio — 3.537.0 units: 🚓 POLICE CHASE's new look, inside the car, the 2D map (chasegfx.js, chasecoast.js, chasecab.js - the parts that need no screen). */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8"), D = "../ext/chasedock/";
const C = require(D + "chasecore.js"), K = require(D + "chasecoast.js"), H = require(D + "chasetheme.js"), X = require(D + "chasecab.js"), G = require(D + "chasegfx.js");
const ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2], near = (a, b) => Math.abs(a - b) < 1e-6;

// Shift+V
check("Shift+V: any view -> in the car -> the 2D map -> the view before", ["city", "drone", "drive"].every((v) => X.turn(v, v) === "cab" && X.turn("cab", v) === "flat" && X.turn("flat", v) === v) && X.turn("flat", "cab") === "city" && X.turn("flat") === "city");

// the mirrors look the right way, whichever way the car goes
let ok = true, bad = null;
for (let d = 0; d < 4; d++) {
  const f = C.DIRS[d], r = C.DIRS[(d + 3) % 4], R = X.mirrorPose("rear", 3, 4, ANG[d]), L = X.mirrorPose("left", 3, 4, ANG[d]), Q = X.mirrorPose("right", 3, 4, ANG[d]), dot = (v, w) => v[0] * w[0] + v[1] * w[1];
  if (!(near(dot(R.dir, f), -1) && dot(L.dir, f) < -0.98 && dot(Q.dir, f) < -0.98 && dot(L.dir, r) < -0.05 && dot(Q.dir, r) > 0.05 && dot([L.p[0] - 3, L.p[2] - 4], r) < -0.2 && dot([Q.p[0] - 3, Q.p[2] - 4], r) > 0.2 && R.look[1] < R.p[1])) { ok = false; bad = { d, R, L, Q }; }
}
check("the mirrors: the rear one straight back, the wing mirrors from their own side, back and a little outwards - in all four directions", ok, bad);

// the satnav's way
const s = C.newGame(77, 0), m = s.maze; s.items.fill(0); const far = m.jammers[0]; s.items[far[1] * m.W + far[0]] = 1;
const p = X.route(m, s.items, s.player.x, s.player.y);
check("the satnav's way: from your car to the nearest pick-up, road by road, never through a house", p.length > 3 && p[0][0] === Math.round(s.player.x) && p[p.length - 1].join() === far.join() && p.every((q, i) => C.open(m, q[0], q[1]) && (!i || Math.abs(q[0] - p[i - 1][0]) + Math.abs(q[1] - p[i - 1][1]) === 1)), p);
s.items.fill(0); check("...nothing left: no way, nothing said", X.route(m, s.items, s.player.x, s.player.y).length === 0 && X.advice([], 0).say === "");
const A = (path, face) => { const a = X.advice(path, face); return a.say + a.m; };
check("...said from the driver's seat: left, right, turn round, straight on, with the metres", A([[5, 5], [5, 4], [4, 4]], 0) === "LEFT6" && A([[5, 5], [5, 4], [6, 4]], 0) === "RIGHT6" && A([[5, 5], [5, 6]], 0) === "TURN ROUND0" && A([[5, 5], [5, 4], [5, 3]], 0) === "STRAIGHT ON11" && A([[5, 5], [5, 4]], 1) === "RIGHT0" && A([[5, 5], [5, 4]], 3) === "LEFT0", [A([[5, 5], [5, 4], [4, 4]], 0), A([[5, 5], [5, 4], [5, 3]], 0)]);
// the map turns so that the car's nose is up
check("the satnav turns with the car: its nose always up", ANG.every((a, d) => { const f = C.DIRS[d], x = f[0] * Math.cos(a) - f[1] * Math.sin(a), y = f[0] * Math.sin(a) + f[1] * Math.cos(a); return near(x, 0) && near(y, -1); }) && /turn: V\.ang/.test(src("ext/chasedock/chasecab.js")));

// the coast
const mz = C.makeMaze(5, 21, 17), it = H.plan("coast", mz, 5), n = it.reduce((o, i) => (o[i.type] = (o[i.type] || 0) + 1, o), {});
check("🌴 Sunset Coast: houses, palms, signs, lamps, squares and people; the same seed = the same city", n.bldg > 80 && n.palm > 50 && n.sign > 10 && n.lamp > 10 && n.plaza > 2 && n.person > 30 && JSON.stringify(H.plan("coast", mz, 5)) === JSON.stringify(it) && JSON.stringify(H.plan("coast", mz, 6)) !== JSON.stringify(it), n);
check("...nothing stands on a road; a house on every block that is not a square", it.every((i) => !C.open(mz, Math.round(i.x), Math.round(i.y))) && (() => { const t = {}; it.forEach((i) => { if (i.type === "bldg" || i.type === "plaza") t[i.x + "," + i.y] = (t[i.x + "," + i.y] || 0) + 1; }); for (let y = 1; y < mz.H - 1; y++) for (let x = 1; x < mz.W - 1; x++) if (!C.open(mz, x, y) && t[x + "," + y] !== 1) return false; return true; })());
check("...the signs face a road and carry bitGen's own made-up names", it.filter((i) => i.type === "sign").every((i) => C.open(mz, i.x + C.DIRS[i.rot][0], i.y + C.DIRS[i.rot][1])) && !/\bvice\b|\bgta\b|grand theft|leonida|pac-?man|rockstar/i.test(K.WORDS.join(" ") + ["chasecoast.js", "chasecab.js", "chasegfx.js", "dock.html"].map((f) => src("ext/chasedock/" + f).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, "")).join(" ")));

// ✨ the picture steps down only when it is too slow
const run = (q, ms, k) => { const S = { level: "high" }; let l; for (let i = 0; i < k; i++) l = G.quality(q, ms, S); return l; };
check("✨ Auto: 60 a second stays high; 12 a second steps down to medium, then low; a picked quality stays put", run("auto", 16, 2000) === "high" && run("auto", 80, 35) === "medium" && run("auto", 80, 400) === "low" && run("high", 200, 400) === "high" && run("low", 5, 10) === "low", [run("auto", 80, 35), run("auto", 80, 400)]);
const SL = (n) => G.startLevel(n);
check("✨ Auto starts from the graphics card: a real card = high, one inside the processor = medium, none = low", SL("ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 Direct3D11 vs_5_0 ps_5_0, D3D11)") === "high" && SL("ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11)") === "high" && SL("ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)") === "high" && SL("ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11)") === "medium" && SL("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)") === "low" && SL("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)") === "low" && SL("") === "high");
check("...one slow picture (a level being built) changes nothing", (() => { const S = { level: "high" }; for (let i = 0; i < 60; i++) G.quality("auto", 16, S); G.quality("auto", 1800, S); let l; for (let i = 0; i < 200; i++) l = G.quality("auto", 16, S); return l === "high"; })());

// wiring
const JS = src("ext/chasedock/chasedock.js"), DH = src("ext/chasedock/dock.html");
check("wired: Shift+V before plain V, the 🚘 button, ✨ and 🌴 on the bar; held keys turn once in the views that turn with the car", JS.indexOf('e.code === "KeyV" && e.shiftKey') > 0 && JS.indexOf('e.code === "KeyV" && e.shiftKey') < JS.indexOf('e.code === "KeyV" || e.code === "KeyC"') && /id="pcCab"/.test(DH) && /id="pcGfx"/.test(DH) && /value="coast"/.test(DH) && /e\.repeat && following\(\)/.test(JS));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
