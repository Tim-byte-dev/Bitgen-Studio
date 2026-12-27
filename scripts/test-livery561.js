#!/usr/bin/env node
/* bitGen Studio - 3.561.0: 🎨 PAINT THIS VIEW - Tim (27 Dec): "can you make the liveries for the a310 with bitgen studio and the butterfly logo ... please
 * use image editor to create the liveries". The maths (ppproject.js): which of a solid's triangles take the paint, the projector fitted to them, the paint
 * going along with a solid that is moved, the export keeping the colour under it - and the painted A310 (lib/ppExamples.js). Clicked: test-livery561-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), zlib = require("zlib"), ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const J = require(path.join(ROOT, "ext/pushpulldock/ppproject.js"));
// front view: looking along +y, x to the right, z up (three.js: a quarter turn about x); back: the same from the other side
const s2 = Math.SQRT1_2, front = { kind: "ortho", half: 5, aspect: 1, near: 0.05, pos: [0, -20, 0], quat: [s2, 0, 0, s2] }, back = { kind: "ortho", half: 5, aspect: 1, near: 0.05, pos: [0, 20, 0], quat: [0, s2, s2, 0] };
const box = (x0, y0, z0, x1, y1, z1) => { const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], q = { bottom: [0, 3, 2, 1], top: [4, 5, 6, 7], front: [0, 1, 5, 4], back: [2, 3, 7, 6], left: [3, 0, 4, 7], right: [1, 2, 6, 5] }, pos = [], tag = []; for (const [k, a] of Object.entries(q)) [[a[0], a[1], a[2]], [a[0], a[2], a[3]]].forEach((t) => { t.forEach((i) => pos.push(...v[i])); tag.push(k); }); return { pos, tag }; };
const sides = (cam, b) => [...new Set(J.skinOf(cam, b.pos).map((t) => b.tag[t.i]))].sort().join();

check("the views have names: front, back, and none for a view at an angle", J.sideOf(front) === "front" && J.sideOf(back) === "back" && J.sideOf(Object.assign({}, front, { quat: [0.5, 0.2, 0.1, 0.8] })) === "view", [J.sideOf(front), J.sideOf(back)]);
const b = box(-1, -1, -1, 1, 1, 1), f = sides(front, b), k = sides(back, b);
check("a box from the front: its front takes the paint, its back does not", /front/.test(f) && !/back/.test(f), f); check("from behind the other way round", /back/.test(k) && !/front/.test(k), k);
check("the sides that run away from the projector take it along their edge (a crest, a door sill)", /left/.test(f) && /right/.test(f) && /top/.test(f), f);
// an U: the inner back wall is behind the front one of the same body
const hollow = (() => { const a = box(-1, -1, -1, 1, 1, 1), c = box(-0.8, -0.8, -0.8, 0.8, 0.8, 0.8), n = c.pos.length / 9, pos = a.pos.slice(), tag = a.tag.map((t) => "out " + t); for (let i = 0; i < n; i++) { const t = c.pos.slice(i * 9, i * 9 + 9); pos.push(t[0], t[1], t[2], t[6], t[7], t[8], t[3], t[4], t[5]); tag.push("in " + c.tag[i]); }
  // joined by one triangle, so that it is one body
  pos.push(-1, -1, -1, -0.8, -0.8, -0.8, -1, 1, -1); tag.push("web"); return { pos, tag }; })();
check("a hollow body: the paint does not go through its skin onto the inside", !/in back/.test(sides(front, hollow)) && /out front/.test(sides(front, hollow)), sides(front, hollow));
check("two bodies: what stands behind another still takes it (each solid is painted by itself)", (() => { const c = box(-1, 5, -1, 1, 6, 1), pos = b.pos.concat(c.pos), n = b.tag.length; return J.skinOf(front, pos).some((t) => t.i >= n && c.tag[t.i - n] === "front"); })());
check("outside the picture nothing is painted; half in it, it is clipped", J.skinOf(front, box(20, 0, 0, 21, 1, 1).pos).length === 0 && J.skinOf(front, box(4, 0, 0, 7, 1, 1).pos).some((t) => !t.all) && J.skinOf(front, b.pos).every((t) => t.all));
// a rounded leading edge: the facet square to the view at the rim, between two that lean a little to each side
const rim = (() => { const N = 12, P = []; for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * 2 * Math.PI; P.push([Math.cos(a), Math.sin(a)]); } const pos = [], tag = []; for (let i = 0; i < N; i++) { const p = P[i], q = P[(i + 1) % N], y = (v) => v[1] * 0.3; pos.push(p[0], y(p), -3, q[0], y(q), -3, q[0], y(q), 3, p[0], y(p), -3, q[0], y(q), 3, p[0], y(p), 3); const w = Math.abs(p[1] + q[1]) < 1e-9 ? "rim" : p[1] + q[1] < 0 ? "front" : "back"; tag.push(w, w); } return { pos, tag }; })();
const count = (cam, w) => J.skinOf(cam, rim.pos).filter((t) => rim.tag[t.i] === w).length;
check("the facet right at the rim is painted from both sides (it stayed bare: white specks along the fin)", count(front, "rim") === 4 && count(back, "rim") === 4 && count(front, "back") === 0 && count(front, "front") === 10, [count(front, "rim"), count(back, "rim"), count(front, "front"), count(front, "back")]);

const fit = J.fitTo(front, [[10, 0, 2], [30, 4, 2], [30, 0, 12], [10, 4, 12]], 0.05), uv = (p) => J.uvOf(fit, p);
check("the projector is fitted to what is picked: straight at its middle, a little room round it, in its shape", near(fit.pos[0], 20) && near(fit.pos[2], 7) && fit.pos[1] < 0 && fit.half > 5 && fit.half < 7 && fit.aspect > 1.7 && fit.aspect < 2.1, fit);
const u = uv([10, 0, 12]); check("its corners are inside the picture, left is left and up is up", u && u[0] > 0 && u[0] < 0.1 && u[1] > 0.85 && u[1] < 1 && uv([30, 0, 2])[0] > 0.9, [u, uv([30, 0, 2])]);

const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], at = { o: [0, 0, 0], R: I };
const turned = { o: [3, 1, 2], R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]] }, c2 = J.movedCam(front, at, turned), go = (p) => [3 - p[1], 1 + p[0], 2 + p[2]];
check("not moved: the projector is the very same", J.movedCam(front, at, { o: [0, 0, 0], R: I }) === front);
check("a solid moved and turned takes its paint along: every point keeps its place in the picture", [[1, -1, 1], [-2, 0, 3], [0.5, 2, -1]].every((p) => { const a = J.uvOf(front, p), d = J.uvOf(c2, go(p)); return a && d && near(a[0], d[0], 1e-9) && near(a[1], d[1], 1e-9); }), c2);

const cl = J.clean([{ id: "p1", src: "/passets/images/a.png", cam: front, parts: ["s:12", "s:99", "x:1"], at: { 12: at, 99: { o: [1, 2], R: I }, 7: at } }]);
check("a projection keeps its solids, and where they stood when it was painted - nothing broken in it", cl.length === 1 && cl[0].parts.join() === "s:12,s:99" && Object.keys(cl[0].at).join() === "12", cl);

const T = [[0, 0, 0], [1, 0, 0], [0, 0, 1]], g = (color) => ({ color, alpha: 1, pos: T.flat(), nrm: [0, -1, 0, 0, -1, 0, 0, -1, 0], idx: [0, 1, 2] }), cover = new Map([[J.triKey(...T), [{ j: 0, cam: front }]]]), S = J.split([g("#aa0000")], cover, [{ id: "p1", name: "side", src: "/passets/images/a.png", cam: front }]);
check("exported: the painted triangle is a textured one, with the solid's own colour under the clear parts of the paint", S.length === 1 && S[0].src === "/passets/images/a.png" && S[0].under === "#aa0000" && S[0].uv.length === 6, S);

/* the painted A310 */
const DIR = path.join(ROOT, "ext/pushpulldock/examples"), X = require(path.join(ROOT, "lib/ppExamples.js")), it = X.LIST.find((q) => q.id === "a310"), M = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, it.file))).toString("utf8")).model, pr = M.arch.proj || [];
check("the A310 comes painted: both sides, both sides of the engines", pr.length === 4 && it.pics.length === 4 && it.pics.every((n) => fs.existsSync(path.join(DIR, n)) && fs.statSync(path.join(DIR, n)).size > 20000), [pr.length, it.pics]);
check("its pictures come from beside it, and every one is used", pr.every((p) => p.src.startsWith("example:")) && new Set(pr.map((p) => p.src.slice(8))).size === 4 && pr.every((p) => it.pics.includes(p.src.slice(8))), pr.map((p) => p.src));
const nm = (key) => M.solids.find((s) => "s:" + s.id === key), on = (p) => p.parts.map((q) => (nm(q) || {}).name).sort().join(); check("on the hull, the belly, the fin and the doors - and on the engines", pr.filter((p) => on(p) === "Belly,Fin,Fin root,Front doors,Fuselage,Rear doors").length === 2 && pr.filter((p) => on(p) === "Engines").length === 2, pr.map(on));
check("cleaned as the page does it: all four stay", J.clean(pr.map((p) => Object.assign({}, p, { src: "/passets/images/x.png" }))).length === 4);

/* the copy into a project */
(() => { const core = require(path.join(ROOT, "lib/core.js")), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bg561-")), keep = {}; ["pDir", "ensureProject"].forEach((n) => { keep[n] = core[n]; });
  const pp = require(path.join(ROOT, "lib/pushPull.js")), lib = require(path.join(ROOT, "lib/assetLibrary.js")), w = pp.write, l = pp.list, ad = lib.adoptUpload; let got = null;
  try { core.pDir = (d) => { const q = path.join(tmp, d); fs.mkdirSync(q, { recursive: true }); return q; }; core.ensureProject = () => {}; pp.list = () => [{ name: "A310" }]; pp.write = (name, o) => { got = o; return { name }; }; lib.adoptUpload = (_c, file, name) => { fs.renameSync(file, path.join(core.pDir("images"), name)); return { name }; };
    const r = X.put("a310"), src = got.model.arch.proj.map((p) => p.src); check("opened: a copy under a free name, its pictures in the project's images, and it points at them there", r.name === "A310 2" && src.every((q) => q.startsWith("/passets/images/") && fs.existsSync(path.join(tmp, "images", decodeURIComponent(q.split("/").pop())))) && fs.readdirSync(path.join(tmp, "images")).length === 4, [r, src]);
    X.put("a310"); check("opened again: the same four pictures, not eight", fs.readdirSync(path.join(tmp, "images")).length === 4);
  } catch (e) { check("the example is copied", false, String(e.stack).slice(0, 500)); } finally { Object.assign(core, keep); pp.write = w; pp.list = l; lib.adoptUpload = ad; fs.rmSync(tmp, { recursive: true, force: true }); } })();
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
