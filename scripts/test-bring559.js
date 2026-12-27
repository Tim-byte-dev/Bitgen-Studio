#!/usr/bin/env node
/* 3.559.0 - Tim (27 Dec): "can we add the cockpit to the aircraft and the fuel tanks and the landing gear bays please , oh and the nav lights and
 * landing lights, add new menu item in file->examples and move examples to that menu flyout" - and "only h3 image edit generated a good image of the
 * aircraft, flux3, klen 2, qwen 2.1 did not". One model into another (ppbring.js), the real surface's directions (ppnormals.js), the words ✨ Photo sends
 * (ppreal.js), hollow bodies cut for the printer (ppsplit.js), and the A310 itself measured. */
"use strict";
const path = require("path"), fs = require("fs"), z = require("zlib"), D = path.join(__dirname, "..", "ext", "pushpulldock"), read = (f) => fs.readFileSync(path.join(D, f), "utf8");
const G = require(path.join(D, "ppgeo.js")), C = require(path.join(D, "ppcomps.js")), B = require(path.join(D, "ppbring.js")), N = require(path.join(D, "ppnormals.js")), R = require(path.join(D, "ppreal.js")), PM = require(path.join(D, "ppmaterials.js")), S = require(path.join(D, "ppsplit.js")); S.tri2 = require("./fixtures/three2d.js")();
let pass = 0, fail = 0; const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } }, near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const quad = (M, o, grp, id) => { const v = M.v.length; M.v.push([o, 0, 0], [o + 1, 0, 0], [o + 1, 1, 0], [o, 1, 0]); M.f.push({ id, loops: [[v, v + 1, v + 2]], mat: null, grp, t: 0 }, { id: id + 1, loops: [[v, v + 2, v + 3]], mat: null, grp, t: 1 }); };
const model = (names, o) => { const M = G.newModel(); M.solids = []; names.forEach((n, i) => { const sid = 10 * i + 1, gid = sid + 1; M.g.push({ id: gid, name: n, soft: true, crease: 25, solid: sid }); M.solids.push({ id: sid, gid, name: n, body: { features: [{ id: "f" + i, type: "extrude" }] }, sk: {}, fr: { o: [o + 2 * i, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 0.001 }, an: { f: sid + 2, p: [] } }); quad(M, o + 2 * i, gid, sid + 2); }); M.n = 10 * names.length + 1; return M; };

/* ---- one model into another */
{
  const A = model(["Hull", "Seat"], 0), J = model(["Seat", "Panel"], 50); C.make(J, [11], "Dials"); const a0 = JSON.stringify([A.v, A.f, A.solids]), out = B.merge(A, G.toJson(J), "Cockpit"), ids = A.f.concat(A.g, A.solids).map((x) => x.id);
  check("brought in: four solids, every id once, each solid with its own group, triangles and anchor", A.solids.length === 4 && A.f.length === 8 && new Set(ids).size === ids.length && A.solids.every((s) => { const g = A.g.find((q) => q.id === s.gid), f = A.f.filter((F) => F.grp === s.gid); return g && g.solid === s.id && f.length === 2 && f.some((F) => F.id === s.an.f); }), A.solids);
  check("... what was there is as it was, the new corners are where they were drawn", JSON.stringify([A.v.slice(0, 8), A.f.slice(0, 4), A.solids.slice(0, 2)]) === a0 && near(A.v[A.f[4].loops[0][0]][0], 50));
  check("... one component holds it, its own component inside; a second Seat is \"Seat 2\"", out.comp.name === "Cockpit" && C.solidsOf(A, out.comp.id, true).length === 2 && A.comps.some((c) => c.name === "Dials" && c.parent === out.comp.id) && A.solids.map((s) => s.name).join() === "Hull,Seat,Seat 2,Panel", [A.comps, A.solids.map((s) => s.name)]);
  const x0 = A.v[0][0]; C.moveBy(A, out.comp.id, [5, 0, 0]); check("✥ moves all of it and nothing else", near(A.v[A.f[4].loops[0][0]][0], 55) && near(A.v[A.f[6].loops[0][0]][0], 57) && A.v[0][0] === x0);
  const again = B.merge(A, G.toJson(J), "Cockpit"); check("brought in twice: two components, still every id once", A.solids.length === 6 && again.comp.id !== out.comp.id && new Set(A.f.map((F) => F.id)).size === A.f.length);
  const P1 = model(["A"], 0), P2 = model(["B"], 5); P1.params = [{ name: "w", expr: "5" }]; P2.params = [{ name: "w", expr: "9" }]; let e = ""; try { B.merge(P1, G.toJson(P2), "x"); } catch (q) { e = q.message; } check("two parameters of one name with other values: refused in words", /parameter called w/.test(e), e);
  P2.params = [{ name: "w", expr: "5" }, { name: "h", expr: "7" }]; const P3 = model(["A"], 0); P3.params = [{ name: "w", expr: "5" }]; B.merge(P3, G.toJson(P2), "x"); check("the same value: once; a new one comes along", P3.params.map((p) => p.name + p.expr).join() === "w5,h7");
  e = ""; try { B.merge(model(["A"], 0), G.newModel(), "x"); } catch (q) { e = q.message; } check("an empty model is refused", /empty/.test(e));
}
/* ---- the real surface's directions */
{
  const V = [], NN = [], T = [], n = 12; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; for (const h of [0, 50]) { V.push(10 * Math.cos(a), 10 * Math.sin(a), h); NN.push(Math.cos(a), Math.sin(a), 0); } if (i < n) { const k = 2 * i; T.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const mesh = { vertices: V, normals: NN, triangles: T }, t = N.encode(mesh), Q = N.decode(t); let worst = 1; T.forEach((v, i) => { worst = Math.min(worst, Q[3 * i] * NN[3 * v] + Q[3 * i + 1] * NN[3 * v + 1] + Q[3 * i + 2] * NN[3 * v + 2]); });
  check("kept in 16 letters a triangle, true to 0.01°", t.length === T.length / 3 * 16 && worst > 1 - 1e-7, [t.length, worst]); check("a flat board keeps none", N.encode({ vertices: [0, 0, 0, 1, 0, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], triangles: [0, 1, 2] }) === null);
  const M = { v: [] }, L = []; for (let i = 0; i < V.length; i += 3) M.v.push([-V[i + 1] / 1000, V[i] / 1000, V[i + 2] / 1000]); for (let i = 0; i < T.length; i += 3) L.push({ id: i + 1, t: i / 3, loops: [[T[i], T[i + 1], T[i + 2]]] });
  const so = { vn: t, fr: { R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]] } }, m = N.turned(M, L, so); check("turned with the solid", !!m && near(m.get(1)[0][1], 1, 1e-3) && near(m.get(1)[0][0], 0, 1e-3), m && m.get(1)); check("a frame that does not fit the triangles (a drag under way): left to the view", N.turned(M, L, { vn: t, fr: { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] } }) === null);
}
/* ---- the words the photo is made with */
{
  const A = model(["Fuselage", "Wings 2", "Extrude 4"], 0), w = (o) => R.leadFor(R.sceneWords({}, A.f, o)); const t = R.thingOf(A, "A310 2");
  check("a drawing of solids is named: its name and its parts (a nameless one is not)", t === "A310, the real thing in full size - its parts: fuselage and wings", t); check("... in the words sent, with no building in them", /photograph of A310, the real thing/.test(w({ thing: t })) && !/brick|building|3D shapes/.test(w({ thing: t })), w({ thing: t }));
  check("only the parts to be seen", R.thingOf(A, "A310", new Map([[2, 500], [12, 3]])) === "A310, the real thing in full size - its parts: fuselage"); check("\"model 3\" is no name", R.thingOf(model(["Extrude 1"], 0), "model 3") === "" && /the modelled 3D shapes/.test(w({ thing: "" })));
  const tb = R.leadFor(R.sceneWords({}, [], { aero: { name: "Tobago TB10" } })); check("an ✈ Aerospace aircraft is an aircraft (it was \"a building: real brick, timber, glass and concrete\")", /photograph of a real aircraft, the Tobago TB10\./.test(tb) && !/brick|building/.test(tb), tb);
}
/* ---- a lamp, a hollow body in the printer */
{
  const l = PM.look({}, "mat:pm-light|#ff2020"); check("◈ Light glows in its tint; the others do not", l.glow === 1 && l.color === "#ff2020" && !PM.look({}, "mat:pm-steel").glow && /emissive/.test(read("ppview.js")) && /emissiveFactor/.test(read("ppglb.js")));
  const box = (a, b, out) => { const P = [[a, a, a], [b, a, a], [b, b, a], [a, b, a], [a, a, b], [b, a, b], [b, b, b], [a, b, b]], Q = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]; return Q.map((q) => (out ? q : [q[0], q[2], q[1]]).map((i) => P[i])); };
  const L = S.bodies([{ name: "hollow", tris: box(0, 10, true).concat(box(2, 8, false)) }], 1), r = S.split(L, { bed: [6, 20, 20], pin: 0 }), v = r.pieces.reduce((s, p) => s + p.parts.reduce((t, x) => t + S.volume(x), 0), 0);
  check("a closed room inside is part of the body round it; cut in two the pieces are closed and still hollow", L.length === 1 && near(S.volume(L[0]), 1000 - 216, 1e-6) && r.pieces.length === 2 && near(v, 784, 0.01) && r.pieces.every((p) => p.parts.every((x) => !S.leaks(x))), [L.length, v]);
}
/* ---- the airliner, measured */
{
  const M = JSON.parse(z.gunzipSync(fs.readFileSync(path.join(D, "examples", "a310.pp3d.gz")))).model, by = new Map(); M.f.forEach((F) => { if (!by.has(F.grp)) by.set(F.grp, []); by.get(F.grp).push(F); });
  const so = (n) => M.solids.find((s) => s.name === n), pts = (s) => by.get(s.gid).flatMap((F) => F.loops[0].map((i) => M.v[i])), box = (n) => { const P = pts(so(n)); return [0, 1, 2].map((k) => [Math.min(...P.map((p) => p[k])), Math.max(...P.map((p) => p[k]))]); };
  const vol = (n) => { let v = 0; by.get(so(n).gid).forEach((F) => { const [a, b, c] = F.loops[0].map((i) => M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }); return Math.abs(v) * 1000; };
  check("222 solids, all in components, none loose (3.560.0: + the seat, the doors, a gear leg each)", M.solids.length === 222 && ["Cockpit", "Fuel tanks", "Wheel bays", "Landing gear", "Lights", "Cabin", "Airframe", "Engines"].every((n) => M.comps.some((c) => c.name === n && !c.parent)) && M.comps.reduce((a, c) => a + c.solids.length, 0) === 222, M.comps.map((c) => [c.name, c.solids.length]));
  const f = so("Fuselage"), l = f.body.features[0], H = l.zs.map((x, i) => { const c = f.sk[l.sketches[i]].shapeProfiles[0].outer[0]; return [+x / 1000, 4.43 + c.c[1] / 1000, c.r / 1000]; }), at = (x) => { let i = 1; while (i < H.length - 1 && H[i][0] < x) i++; const a = H[i - 1], b = H[i], t = (x - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  const ck = M.comps.find((c) => c.name === "Cockpit"); let out = -9; M.solids.filter((s) => ck.solids.includes(s.id)).forEach((s) => pts(s).forEach((p) => { const [c, r] = at(p[0]); out = Math.max(out, Math.hypot(p[1], p[2] - c) - (r - 0.08)); })); check("the whole cockpit is inside the hull's wall", out < 0, out);
  const tank = ["Inner wing tanks", "Outer wing tanks", "Centre tank", "Trim tank"].map(vol), sum = tank.reduce((a, b) => a + b, 0); check("the four tanks hold 62,400 l (the real A310-300: 61,070)", Math.abs(sum / 61070 - 1) < 0.03, tank);
  const W = box("Wings"), t = box("Inner wing tanks"), o = box("Outer wing tanks"); check("... those in the wings lie inside them", [t, o].every((b) => b.every((q, k) => q[0] > W[k][0] && q[1] < W[k][1])));
  const col = (n) => so(n).pm + " " + so(n).col, rd = box("Red nav light")[1], gr = box("Green nav light")[1]; check("red on its left wing tip, green on its right (it flies along -X), white at the tail, all of them lamps", rd[1] < -21.8 && gr[0] > 21.8 && col("Red nav light") === "light #ff2020" && col("Green nav light") === "light #20ff50" && box("White tail light")[0][1] > 45.13 && ["Landing lights", "Taxi and take-off lights", "Top beacon", "Belly beacon", "Left strobe", "Right strobe"].every((n) => so(n).pm === "light"));
  const bay = box("Main wheel bays"), nb = box("Nose wheel bay"), fl = box("Cabin floor"); check("the wheel bays are under the cabin floor; the nose leg hangs in its bay, the main legs in the wing", bay[2][1] < fl[2][0] && nb[2][1] < fl[2][0] && box("Nose leg")[2][1] < nb[2][1] && box("Nose leg")[2][1] > nb[2][0] && box("Right main leg")[1][0] > 4 && box("Right main leg")[2][1] < box("Wings")[2][1], [bay, nb, box("Nose leg"), box("Right main leg")]);
  check("windows and windscreen are glass; no maker's name in it", so("Windows").pm === "glass" && so("Cockpit glass").pm === "glass" && !/airbus|boeing/i.test(JSON.stringify(M.solids.map((s) => s.name))));
}
const fr = read("ppframe.js"), dk = read("ppdock.js");
check("File ▸ 🎁 Examples is a flyout with the three in it; 🧩 Another Sketcher model under Bring in", /label: "🎁 Examples"[^\n]*sub: \[/.test(fr) && ["The A310 airliner", "The A310 cockpit", "The Tobago TB10"].every((t) => fr.includes(t)) && !/An example:/.test(fr) && /PPBring\.menu\(at\)/.test(fr) && /ppfly/.test(dk));
const PP = require("../lib/pushPull.js"), BB = require("../routes/bigBodies.js"); check("a model may be 96 MB (the airliner with its cockpit is 34)", PP.MAX === 96 * 1048576 && BB.OWN.some(([p, l]) => p === "/api/pushpull" && l === "97mb"));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
