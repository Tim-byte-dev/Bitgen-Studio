#!/usr/bin/env node
/* bitGen Studio - 3.562.0: ✨ RAY TRACED RENDER - Tim (28 Dec): "build the ray traced render first, then the experiment. can we add raytracing idea to
 * lighting in image editor too?". The parts without a graphics card: static/raytrace.js (the lights, light into a picture, a model over a background with
 * its shadow, cutting) and ext/pushpulldock/pprayrender.js. The light itself is measured in a real page: test-raytrace562-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6), X = require(path.join(ROOT, "static/raytrace.js")), Y = require(path.join(ROOT, "ext/pushpulldock/pprayrender.js"));

/* directions */
const D = [[1, 0, 0], [0, 0, 1], [0.3, -0.5, 0.8], [-0.7, 0.1, -0.2]].map((d) => { const l = Math.hypot(...d); return d.map((x) => x / l); });
check("a direction and its place in the picture of all directions belong together", D.every((d) => { const [u, v] = X.uvOf(d), e = X.dirOf(u, v); return u >= 0 && u <= 1 && v >= 0 && v <= 1 && d.every((x, i) => near(x, e[i], 1e-9)); }));
check("the sun is where the view's sun is; in the evening low, on the same side; never under the ground", X.sunDir(X.lightOf("sun"), [8, -6, 14]).every((x, i) => near(x, [8, -6, 14][i] / Math.hypot(8, 6, 14))) && (() => { const e = X.sunDir(X.lightOf("evening"), [8, -6, 14]); return near(Math.asin(e[2]) * 180 / Math.PI, 11, 1e-6) && e[0] > 0 && e[1] < 0; })() && X.sunDir(X.lightOf("sun"), [1, 0, -0.5])[2] > 0.1);

/* light */
const maps = X.LIGHTS.map((L) => ({ L, m: X.skyMap(L, { w: 256, floor: [0.44, 0.44, 0.44] }) })), lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
check("every light gives a white sheet on the ground the same brightness: 1 (night: a twentieth)", maps.every(({ L, m }) => near(lum(X.evenLight(m)), L.level || 1, 0.004)), maps.map(({ L, m }) => [L.k, +lum(X.evenLight(m)).toFixed(4)]));
check("the day's sun carries three quarters of it as a lamp of its own; studio, clouds and night have none", (() => { const s = maps[0].m.sun; return near(lum(s.level), 0.74, 1e-9) && maps.filter((q) => q.m.sun).map((q) => q.L.k).join() === "sun,evening"; })(), maps[0].m.sun);
check("a sun twice as wide is a quarter as bright: the light stays the same", (() => { const a = X.skyMap(Object.assign({}, X.lightOf("sun"), { soft: 2 }), { w: 64 }).sun, b = X.skyMap(Object.assign({}, X.lightOf("sun"), { soft: 4 }), { w: 64 }).sun; return near(a.light[0] / b.light[0], 4, 0.01) && near(lum(a.level), lum(b.level), 1e-9); })());
check("under the horizon it is as bright as the ground at one's feet (no edge where the ground ends)", maps.every(({ m, L }) => { const [u, v] = X.uvOf([0.6, 0.6, -0.53]), i = (Math.floor(v * m.h) * m.w + Math.floor(u * m.w)) * 4, e = X.evenLight(m); return [0, 1, 2].every((k) => near(m.data[i + k], 0.44 * e[k], 0.002 + 0.02 * L.level)); }));
check("the soft boxes stand where the camera is turned to", (() => { const L = X.lightOf("studio"), at = (az, el, turn) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return X.skyAt(L, [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], turn)[0]; }; return at(-48, 42, 0) > 8 && at(52, 42, 100) > 8 && at(20, 42, 0) < 2; })());

/* into a picture */
check("colours up to three quarters stay what they are; brighter ones bend to white, never past it, brighter stays brighter", (() => { const a = X.tone(0.5, 0.2, 0.1), q = [0.8, 1, 2, 8, 60].map((x) => X.tone(x, x * 0.5, x * 0.2)); return a.join() === "0.5,0.2,0.1" && q.every((c, i) => c[0] <= 1 && c[0] >= c[1] && c[1] >= c[2] && (!i || c[0] > q[i - 1][0])) && q[4][2] > 0.8; })());
check("bytes: half a pixel covered keeps its own colour, half see-through", (() => { const b = X.toBytes(new Float32Array([0.25, 0.1, 0.05, 0.5]), 1); return b[3] === 128 && b[0] === 188 && b[1] === 124 && b[2] === 89; })(), [...X.toBytes(new Float32Array([0.25, 0.1, 0.05, 0.5]), 1)]);

/* over a background: the model covers 60 % of this point, the ground under it is half in shadow */
const A = new Float32Array([0.3 * 0.6, 0.12 * 0.6, 0.06 * 0.6, 0.6]), F = new Float32Array([0.4 * 0.4, 0.4 * 0.4, 0.4 * 0.4, 0.4]), E = new Float32Array([0.8, 0.8, 0.8, 1]), white = new Uint8ClampedArray([255, 255, 255, 255]), sr = (x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
const w1 = X.weave(A, F, E, white, 1, { shade: 1 }), k = 0.5 * 1.012; check("a point half model, half shadowed ground on white: each has its share, nothing leaks at the edge", [0.3, 0.12, 0.06].every((c, i) => Math.abs(w1[i] - sr(c * 0.6 + 0.4 * k)) <= 1) && w1[3] === 255, [...w1]);
check("ground without a shadow leaves the background as it was - above the horizon too", (() => { const n = X.weave(new Float32Array(4), new Float32Array([0.8, 0.8, 0.8, 1]), E, new Uint8ClampedArray([12, 200, 90, 255]), 1), h = X.weave(new Float32Array(4), new Float32Array(4), new Float32Array(4), new Uint8ClampedArray([12, 200, 90, 255]), 1); return [n, h].every((q) => Math.abs(q[0] - 12) <= 1 && Math.abs(q[1] - 200) <= 1 && Math.abs(q[2] - 90) <= 1); })());
check("see-through: a shadow is a dark veil, empty ground is nothing, the model is solid", (() => { const s = X.weave(new Float32Array(4), new Float32Array([0.4, 0.4, 0.4, 1]), E, null, 1, { shade: 1 }), o = X.weave(new Float32Array(4), new Float32Array([0.8, 0.8, 0.8, 1]), E, null, 1), m = X.weave(new Float32Array([0.2, 0.2, 0.2, 1]), new Float32Array(4), E, null, 1); return s[0] === 0 && Math.abs(s[3] - 124) <= 2 && o[3] === 0 && m[3] === 255 && m[0] === sr(0.2); })());

/* the model */
const box = (() => { const v = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [3, 0, 4, 7], [1, 2, 6, 5]], P = []; q.forEach((a) => [[0, 1, 2], [0, 2, 3]].forEach((t) => t.forEach((i) => P.push(...v[a[i]])))); return P; })();
check("a closed body is glass through and through, a pane or an open box is not", X.closed(box) && !X.closed(box.slice(0, box.length - 9)) && !X.closed([0, 0, 0, 1, 0, 0, 1, 1, 0]));
const cut = X.cutTris(box, [{ n: [0, 0, -1], c: 0.4 }]), zs = cut.filter((_, i) => i % 3 === 2), area = (P) => { let s = 0; for (let i = 0; i < P.length; i += 9) { const a = [3, 4, 5].map((j) => P[i + j] - P[i + j - 3]), b = [6, 7, 8].map((j) => P[i + j] - P[i + j - 6]); s += Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2; } return s; };
check("a section plane cuts it: nothing above, the walls just as high", Math.max(...zs) <= 0.4 + 1e-12 && near(area(cut), 1 + 4 * 0.4, 1e-9), [Math.max(...zs), area(cut)]);
check("what a corner carries is cut along with it", (() => { const c = X.cutTris([0, 0, 0, 0, 1, 0, 0, 10, 1, 1, 0, 20], [{ n: [-1, 0, 0], c: 0.5 }], 1); for (let i = 0; i < c.length; i += 4) if (!near(c[i + 3], 10 * c[i] + 10 * c[i + 1], 1e-9)) return false; return c.length > 0; })());

/* no draw keeps the card busy too long */
check("tiles: a slow draw is cut smaller, a quick one grows, step by step", X.tilesFor(600, 4, 1920, 1080) === 8 && X.tilesFor(3, 8, 1920, 1080) === 4 && X.tilesFor(60, 5, 1920, 1080) === 5 && X.tilesFor(1e6, 60, 640, 480) <= 14 && X.firstTiles(320, 200) === 1 && X.firstTiles(3840, 2160) >= 7, [X.tilesFor(600, 4, 1920, 1080), X.tilesFor(3, 8, 1920, 1080), X.firstTiles(3840, 2160)]);

/* the Sketcher's half */
check("how many rays: draft, good, fine, finest; anything else = good", ["draft", "good", "fine", "best", "x"].map(Y.raysOf).join() === "32,160,600,2000,160");
check("the line under the picture says how far it is and how long it takes", Y.words({ samples: 0, want: 161, left: 0 }) === "The first rays…" && Y.words({ samples: 40, want: 161, left: 95 }) === "40 of 161 rays a point - about 2 min left" && Y.time(20) === "20 s" && Y.time(7300) === "2.0 h", Y.words({ samples: 40, want: 161, left: 95 }));
const f = { pos: [0, -10, 0], target: [0, 0, 0], k: 3, dist: 10 }; check("its camera: the framed one or the view's own; a parallel view stands clear of the model, zoom counted", (() => { const a = Y.viewOf({ ortho: false, pos: [1, 2, 3], target: [0, 0, 0], fov: 35 }, null, 2), b = Y.viewOf({ ortho: false, pos: [1, 2, 3], target: [0, 0, 0], fov: 35 }, f, 2), c = Y.viewOf({ ortho: true, pos: [0, -1, 0], target: [0, 0, 0], k: 8, zoom: 2 }, null, 5); return a.pos.join() === "1,2,3" && b.pos.join() === "0,-10,0" && b.fov === 35 && c.ortho && c.k === 4 && near(c.pos[1], -20); })());

/* put together */
const read = (q) => fs.readFileSync(path.join(ROOT, q), "utf8"), EX = JSON.parse(read("ext/pushpulldock/ext.json")), V = read("static/vendor/three-rt.min.js");
check("the page: raytrace.js once, the Sketcher's half after 🎥 Render", (read("static/index.html").match(/src="\/static\/raytrace\.js"/g) || []).length === 1 && EX.scripts.indexOf("pprayrender.js") === EX.scripts.indexOf("pprender.js") + 1);
check("the ray tracer's file is here with its licence, our two lines in it, three.js itself not", V.length > 100000 && V.length < 400000 && /MIT License/.test(read("static/vendor/LICENSE-three-rt.txt")) && /vec3\( 24\.0 \)/.test(V) && /surf\.volumeParticle \? hitPoint : stepRayOrigin/.test(V) && /H3THREE/.test(V) && /three-rt\.min\.js/.test(read("misc/NOTICE.md")), V.length);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
