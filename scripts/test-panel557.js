#!/usr/bin/env node
/* 3.557.0 - Tim (27 Dec): "can you add the cockpit and instrument panel + overhead panel please ... use only sketcher tools ... I feel this is
 * an efficient testing method". What building 900 small parts by hand showed, in the pure parts: ppgeo (a turn round any axis, a shape on a
 * face looks the way the face does), ppmoveparts, ppsurf (📍 where I click), ppsolid (many small pieces drawn coarser), and the wiring
 * (Alt = no snapping, Shift+click in the Outline, the solids' drawing kept). The hands-on half: test-panel557-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..", "ext", "pushpulldock"), read = (f) => fs.readFileSync(path.join(D, f), "utf8");
const G = require(path.join(D, "ppgeo.js")), MP = require(path.join(D, "ppmoveparts.js")), SF = require(path.join(D, "ppsurf.js")), S = require(path.join(D, "ppsolid.js")), C = require(path.join(D, "ppcomps.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, e) => !!a && a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < (e || 1e-9));

/* ---- ⟳ round any axis */
check("a point turned 90° round red (X): green goes to blue", near(G.turnPt([5, 1, 0], [0, 0, 0], 0, 90), [5, 0, 1]), G.turnPt([5, 1, 0], [0, 0, 0], 0, 90));
check("... round green (Y): blue goes to red", near(G.turnPt([0, 5, 1], [0, 0, 0], 1, 90), [1, 5, 0]), G.turnPt([0, 5, 1], [0, 0, 0], 1, 90));
check("... round blue (Z), about a centre: as it always was", near(G.turnPt([2, 1, 7], [1, 1, 0], 2, 90), [1, 2, 7]), G.turnPt([2, 1, 7], [1, 1, 0], 2, 90));
{
  const M = G.newModel(), f = G.addFace(M, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]]), vs = G.selVerts(M, { f: [f.id] }); G.rotate(M, vs, [0, 0, 0], 0, 75);
  const n = G.faceNormal(M, f), b = G.bbox(M, vs); check("a panel leaned 75° round red: its top edge up, its face looks at you (-Y) and a little up", Math.abs(b.max[2] - Math.sin(75 * Math.PI / 180)) < 1e-4 && n[1] < -0.9 && n[2] > 0.2, { b, n });
}
check("a solid's picked parts turn round the same axis", near(MP.turnAx([5, 1, 0], [0, 0, 0], 90, 0), [5, 0, 1]) && near(MP.turnAx([1, 0, 3], [0, 0, 0], 90), [0, 1, 3]));
/* ---- ◿ Tilt: round a hinge that lies any way (Tim, 27 Dec: "can you add the tilt tool to sketcher") */
{
  const r = Math.SQRT1_2, q = G.turnPt([1, 0, 0], [0, 0, 0], [0, 0, 1], 90), d = G.turnPt([1, 0, 0], [0, 0, 0], [r, r, 0], 180), far = G.turnPt([3, 4, 5], [1, 1, 1], [0, 1, 0], 37), k = G.turnPt([3, 4, 5], [1, 1, 1], 1, 37);
  check("round a direction: blue as an axis = as round blue; half a turn round a diagonal swaps red and green; green as a direction = round green", near(q, [0, 1, 0]) && near(d, [0, 1, 0]) && near(far, k), [q, d, far, k]);
  const M = G.newModel(), f = G.addFace(M, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]]), vs = G.selVerts(M, { f: [f.id] }); G.rotate(M, vs, [0, 0, 0], [1, 0, 0], 30);
  check("a lid turned 30° round its long edge: that edge stays, the other one goes up by half its width", Math.abs(G.bbox(M, vs).max[2] - 0.5) < 1e-5 && M.v.filter((x) => Math.abs(x[2]) < 1e-9).length >= 2, M.v);
  check("a solid's picked face tilts round the same hinge", near(MP.turnAx([1, 0, 0], [0, 0, 0], 180, [r, r, 0]), [0, 1, 0]));
}
/* ---- a shape drawn on a face looks out of it, whichever corner was first */
{
  const cw = [[0, 1, 0.5], [1, 1, 0.5], [1, 0, 0.5], [0, 0, 0.5]], up = [0, 0, 1];
  const a = G.newModel(), fa = G.addFace(a, cw, { face: up }), b = G.newModel(), fb = G.addFace(b, cw.slice().reverse(), { face: up }), d = G.newModel(), fd = G.addFace(d, cw, { face: [0, 0, -1] });
  check("on a top face, drawn from the far corner or the near one: it looks up (⬆ Extrude went down into the solid)", G.faceNormal(a, fa)[2] > 0.99 && G.faceNormal(b, fb)[2] > 0.99, [G.faceNormal(a, fa), G.faceNormal(b, fb)]);
  check("on an underside: down", G.faceNormal(d, fd)[2] < -0.99);
  const e = G.newModel(), fe = G.addFace(e, cw); check("nothing said: as it was drawn (an import, a line loop in the air)", G.faceNormal(e, fe)[2] < -0.99);
  const h = G.newModel(), H = G.addFace(h, [[-1, -1, 0.5], [3, -1, 0.5], [3, 3, 0.5], [-1, 3, 0.5]]), fi = G.addFace(h, cw, { face: [0, 0, -1] }); check("inside another drawn face: that face's side wins", G.faceNormal(h, H)[2] > 0.99 && G.faceNormal(h, fi)[2] > 0.99);
}
/* ---- 📍 where a click meets the sketch plane */
{
  const W = { o: [0, 0, 1], X: [1, 0, 0], Y: [0, 1, 0], n: [0, 0, 1] }, q = SF.planeAt(W, { o: [0.2, 0.3, 5], d: [0, 0, -1] });
  check("a click meets the plane where it points (in the drawing's millimetres); past its edge or behind you: nowhere", near(q, [200, 300], 1e-6) && SF.planeAt(W, { o: [0, 0, 5], d: [1, 0, 0] }) === null && SF.planeAt(W, { o: [0, 0, 5], d: [0, 0, 1] }) === null, q);
}
/* ---- how finely a solid's curves are drawn */
{
  const one = { ops: [{ op: "extrude", profiles: [{}] }] }, twenty = { ops: [{ op: "extrude", profiles: Array(20).fill({}) }] }, keys = { ops: [{ op: "extrude", profiles: [{}] }, { op: "pattern", xforms: Array(29).fill([]) }] };
  check("one round part: fine; twenty knobs in one solid, or a keypad made with ⊞ Pattern: coarser; lettering: what it asked for", S.atolOf({}, one) === 0.1 && S.atolOf({}, twenty) === 0.28 && S.atolOf({}, keys) === 0.28 && S.atolOf({ atol: 0.45 }, one) === 0.45, [S.atolOf({}, one), S.atolOf({}, twenty), S.atolOf({}, keys)]);
}
{
  const so = (dist, n, more, x) => Object.assign({ body: { features: [{ type: "extrude", sketch: "k", dist: String(dist), dir: "one" }].concat(more || []) }, sk: { k: { shapeProfiles: Array(n).fill({}) } } }, x || {});
  check("thin markings (4 or more pieces, 1.5 mm at most) and lettering: no black outline", S.isFine(so(0.5, 10)) && S.isFine(so(0.5, 1, [{ type: "pattern", kind: "circ", count: "24", count2: "1" }])) && S.isFine(so(5, 1, [], { atol: 0.45 })));
  check("one sheet of card, a panel, thick buttons, a filleted part: they keep theirs", !S.isFine(so(0.5, 1)) && !S.isFine(so(2, 26)) && !S.isFine(so(5, 80)) && !S.isFine(so(0.5, 10, [{ type: "fillet" }])));
}
{
  const os = require("os"), core = require("../lib/core"), T = require("../lib/to3d"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "p557-")), was = core.pDir; core.pDir = (d) => path.join(dir, d);
  const png = (x) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("picture " + x)]);
  try { const a = T.savePicture(png("one"), "panel.png"), b = T.savePicture(png("one"), "panel.png"), c = T.savePicture(png("two"), "panel.png"), d = T.savePicture(png("two"), "panel.png"); check("the same picture put on a canvas again is used again (it left panel-2, -3, -4 in Assets); another one of that name gets its own", a === b && c !== a && c === d && fs.readdirSync(path.join(dir, "images")).length === 2, [a, b, c, d]); }
  finally { core.pDir = was; fs.rmSync(dir, { recursive: true, force: true }); }
}
{
  const X = require("../lib/ppExamples"), z = require("zlib"), o = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(X.DIR, X.LIST.find((q) => q.id === "a310cockpit").file))).toString("utf8")), M = o.model;
  check("the cockpit comes with bitGen: 165 solids (3.560.0: with the seat) with their steps (3.571.0: but the wheels), no loose shapes or lines, no picture and no maker's name in it", M.solids.length === 165 && M.solids.every((s) => s.body.features.length > 0 || /^(Yoke|Control columns|Column )/.test(s.name)) && M.f.every((f) => f.grp) && !M.e.length && !M.canvases && !/wallace|airbus/i.test(JSON.stringify(M)), [M.solids.length, M.e.length]);
  const by = (n) => M.solids.find((s) => s.name === n), box = (n) => { const g = by(n).gid, v = new Set(); M.f.forEach((f) => { if (f.grp === g) f.loops[0].forEach((i) => v.add(i)); }); return G.bbox(M, [...v]); };
  const a = box("Main panel"), b = box("Overhead base"), c = box("Seat cushion"); check("... in real size and in its place: the main panel 2 m wide, the overhead panel above the seats", Math.abs(a.size[0] - 1.996) < 0.01 && b.min[2] > 1.6 && c.max[2] < 0.6 && b.min[1] < a.min[1], [a.size, b.min, c.max]);
}
{
  const kn = { body: { features: [{ type: "extrude", sketch: "k", dist: "16", dir: "one" }] }, sk: { k: { shapeProfiles: [0, 1, 2].map((i) => ({ outer: [{ k: "C", c: [i * 400, 0], r: 11 }] })) } } }, e = +S.edgeSize(kn), big = JSON.parse(JSON.stringify(kn)); big.body.features[0].dist = "1000"; big.sk.k.shapeProfiles = [{ outer: [{ k: "C", c: [0, 0], r: 500 }] }];
  check("◜ / ◺ start with a size that fits: 2 mm on small knobs across a wide panel (it was 5 cm: too big), 5 - 10 cm on a 1 m block as before; the last size again when it fits", e >= 1 && e <= 2 && +S.edgeSize(big) >= 50 && S.edgeSize(kn, "3") === "3" && +S.edgeSize(kn, "50") === e, [e, S.edgeSize(big), S.edgeSize(kn, "3")]);
}
/* ---- the wiring */
const TL = read("pptools.js"), VW = read("ppview.js"), OL = read("ppoutline.js"), SO = read("ppsolid.js"), SU = read("ppsurf.js");
check("Alt held: no snapping, in the tools and in the view", /free: !!\(ev && ev\.altKey\)/.test(TL) && /if \(opt\.free\) \{/.test(VW) && (TL.match(/Alt held: no snapping/g) || []).length >= 4);
check("the tools say which way a shape looks (the sketch plane, the face under the pointer)", /face: st\.plane \? st\.plane\.n : null/.test(TL) && /face: st\.fn \|\| null/.test(TL));
check("Shift+click in the Outline reads the rows before the list is drawn again", OL.indexOf("const keys = row && row.parentElement") > 0 && OL.indexOf("const keys = row && row.parentElement") < OL.indexOf('h.state.T.use("select"); if (h.state.T.arch)') && /keys\.filter\(\(k\) => \(nodesByKey\[k\]/.test(OL));
check("⬆ Extrude uses up a shape that ends on a solid's edge", /N\.grp && !F\.grp && solidByGroup\(M, N\.grp\)/.test(SO));
check("a box you type in stays yours while previews come back", /const act = doc\.activeElement, hold = /.test(SO) && /n\.focus\(\{ preventScroll: true \}\)/.test(SO));
check("a solid's frame follows a Move / Rotate at every redraw; each solid's drawing is kept until it changes", /setModel\(M\) \{ V\.M = M; refitAll\(\); rebuild\(\); \}/.test(VW) && /const drawn = new Map\(\)/.test(VW) && /if \(was && was\.sig === sig\) return was;/.test(VW) && /!c\.geometry\.userData\.kept/.test(VW));
check("📍 Where I click and 🧊 Own solid are in the ✏ Draw on it bar", /ppSurfPin/.test(SU) && /ppSurfOwn/.test(SU));
check("◿ Tilt is a tool of its own: an edge or two points for the hinge, + goes up, the angle can be typed", /\["tilt", "◿", "Tilt"/.test(TL) && /function setHinge\(a, b\)/.test(TL) && /cross\(n, d\)\[2\] < -1e-9\) n = v3\.mul\(n, -1\)/.test(TL) && /L\.c, o\.deg, L\.ax\)/.test(TL));
check("File ▸ Examples: the A310, its cockpit and the Tobago (Tim: \"i can't find the tb10\")", ["a310", "a310cockpit"].every((id) => read("ppframe.js").includes(`example("${id}")`)) && /D\.start\("tb10"\)/.test(read("ppframe.js")));
check("⟳ on a component takes an axis too", typeof C.turnBy === "function" && C.turnBy.length >= 3);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
