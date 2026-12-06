#!/usr/bin/env node
/* bitGen Studio — 3.222.0: 🔗 A BOSS / POCKET WELDED TO ITS FACE (W1 + W2 of claude/PROPOSAL-WELD.md - Tim, 6 Dec: "make sure that it
 * is welded to the existing face so it can't move away from the face it's on but it can still move inside the face boundries on the
 * face plane"; 7 Dec "1 - yes"). The engine: body3d slideSteps (a combine's `slide` {x, y, turn, cx, cy} = steps BEFORE its own) -
 * built on the vendored OpenCascade: a 100 × 60 × 20 mm box + a 20 × 10 × 5 boss drawn on its top at x 10..30, y 5..15: slid
 * (15, -3) = x 25..45, y 2..12; turned 90° round its middle = x 15..25, y 0..20; a 5 mm pocket slid the same way. ppweld.js: the
 * boss's own faces found (5 of 11), its host face (the top), kept on it (stops at x +20, y +15), a drag's off-face part dropped,
 * marking when the step is made (its "top face"), the label. The wiring (ppmoveparts / ppedit / ppsolid / pptimeline / pptools).
 * The browser run: scripts/test-pp322200-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), PR = require(path.join(ROOT, "ext/pushpulldock/ppprim.js")), B3 = require(path.join(ROOT, "static", "body3d.js"));
const W = require(path.join(ROOT, "ext/pushpulldock/ppweld.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-9 : t);
const nearA = (a, b, t) => a.length === b.length && a.every((x, i) => Array.isArray(x) ? nearA(x, b[i], t) : near(x, b[i], t));

(async () => {
  check("slideSteps: none / a move / a turn round (cx, cy) then the move", JSON.stringify(B3.slideSteps(null)) === "[]" && JSON.stringify(B3.slideSteps({ x: 0, y: 0 })) === "[]"
    && JSON.stringify(B3.slideSteps({ x: 15, y: -3 })) === JSON.stringify([["t", [15, -3, 0]]])
    && JSON.stringify(B3.slideSteps({ x: 1, y: 2, turn: 30, cx: 10, cy: 5 })) === JSON.stringify([["t", [-10, -5, 0]], ["r", "z", 30], ["t", [11, 7, 0]]]), B3.slideSteps({ x: 1, y: 2, turn: 30, cx: 10, cy: 5 }));
  const A = PR.specOf("box", { w: 100, d: 60, h: 20 }, [0, 0, 0]);
  const f0 = B3.normFeature(Object.assign({ id: "f0", name: "Box" }, A.feat));
  const fr = S.frameOf([0, 0, 1], [0.01, 0.005, 0.02]);                // drawn on the top face, its corner at (10, 5) mm
  const sk = { k1: { shapeProfiles: [{ outer: S.loopSegs([[0, 0], [20, 0], [20, 10], [0, 10]]), holes: [], area: 200 }] } };
  const ext = (d) => B3.normFeature({ id: "e1", type: "extrude", sketch: "k1", profiles: "all", dist: String(d), dir: "one", dist2: "1", z: "0", mode: "new", name: "Extrude 2" });
  const comb = (mode, slide, d) => B3.normFeature({ id: "c1", type: "combine", name: "Extrude 2 (" + mode + ")", mode, tool: { params: [], features: [ext(d == null ? 5 : d)], snap: sk }, steps: S.stepsOf(fr, A.fr), slide, weld: { face: "top face" } });
  const plan = (feats) => B3.plan(B3.newBody({ features: feats }), (id) => A.sk[id] || null);
  const op = plan([f0, comb("join", { x: 15, y: -3 })]).job.ops.find((o) => o.op === "combine");
  check("body3d plan: the slide's steps go BEFORE the combine's own (into the box's space)", op && JSON.stringify(op.steps) === JSON.stringify([["t", [15, -3, 0]], ["t", [10, 5, 20]]]), op && op.steps);
  check("normFeature keeps a combine's slide + weld", (() => { const f = comb("join", { x: 1, y: 2 }); return f.slide && f.slide.x === 1 && f.weld && f.weld.face === "top face"; })());

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let mesh = null;
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const build = (feats) => O.buildWith(R, plan(feats).job);
    // where the boss / pocket is: the body above the top face (a boss) or the box less the body under it (a pocket)
    const above = (b) => b.intersect(R.makeBaseBox(300, 300, 10).translate([0, 0, 20.001])).boundingBox.bounds.map((a) => a.map((x) => +x.toFixed(3)));
    const hole = (b) => R.makeBaseBox(100, 60, 20).cut(b).boundingBox.bounds.map((a) => a.map((x) => +x.toFixed(3)));
    const b0 = build([f0, comb("join")]), b1 = build([f0, comb("join", { x: 15, y: -3 })]), b2 = build([f0, comb("join", { turn: 90, cx: 10, cy: 5 })]);
    check("a boss drawn at x 10..30, y 5..15: 121 000 mm³", near(R.measureVolume(b0.body), 121000, 1e-6) && nearA(above(b0.body), [[10, 5, 20.001], [30, 15, 25]], 1e-3), above(b0.body));
    check("slid (15, -3): x 25..45, y 2..12 - the same volume, still on the top", near(R.measureVolume(b1.body), 121000, 1e-6) && nearA(above(b1.body), [[25, 2, 20.001], [45, 12, 25]], 1e-3) && !b1.warnings.length, above(b1.body));
    check("turned 90° round its middle (20, 10): x 15..25, y 0..20", nearA(above(b2.body), [[15, 0, 20.001], [25, 20, 25]], 1e-3), above(b2.body));
    const p1 = build([f0, comb("cut", { x: 15, y: -3 }, -5)]);
    check("a 5 mm pocket slid the same way: 119 000 mm³, the hole at x 25..45, y 2..12, 15..20 high", near(R.measureVolume(p1.body), 119000, 1e-6) && nearA(hole(p1.body), [[25, 2, 15], [45, 12, 20]], 1e-3), hole(p1.body));
    mesh = O.meshOf(b0.body, 0.05, 0.1);
  } else console.log("SKIP: the vendored OpenCascade is not here - the engine checks");

  const cf = comb("join");
  check("ppweld: welded = a weld on a join / cut combine of one extrude (not off / unwelded / a cover / a remove)", W.welded(cf) && !W.welded(Object.assign({}, cf, { weld: { face: "x", off: true } })) && !W.welded(Object.assign({}, cf, { cover: true })) && !W.welded(Object.assign({}, cf, { mode: "intersect" })) && !W.welded(Object.assign({}, cf, { weld: null })));
  check("footprint = the drawn outline (its own 2D mm), zSpan = its height", JSON.stringify(W.footprint(cf)) === JSON.stringify([[[0, 0], [20, 0], [20, 10], [0, 10]]]) && W.zSpan(cf) === 5);
  check("invSteps undoes steps (a turn + a move)", (() => { const st = [["t", [3, 4, 5]], ["r", "z", 30], ["s", 2]], p = [1, 2, 3], q = W.stepPt(W.invSteps(st), W.stepPt(st, p)); return nearA(q, p, 1e-9); })());
  if (mesh) {
    const grp = (g) => { const o = []; for (let i = g[0]; i < g[0] + g[1]; i++) { const k = mesh.triangles[i]; o.push([mesh.vertices[3 * k], mesh.vertices[3 * k + 1], mesh.vertices[3 * k + 2]]); } return o; };
    const own = mesh.faceGroups.filter((g) => W.ownsPts(cf, grp(g))), top = mesh.faceGroups.find((g) => grp(g).every((p) => near(p[2], 20, 1e-6)));
    check("ownsPts: the boss's 5 faces (4 sides + its top) are its own; the box's faces (its top round the boss too) are not", own.length === 5 && top && !W.ownsPts(cf, grp(top)) && own.every((g) => grp(g).every((p) => p[2] >= 20 - 1e-6)), { own: own.length, faces: mesh.faceGroups.length });
    const ctx = W.ctxOf(cf, mesh);
    check("hostTris: the top face's triangles in the drawing's plane (z 0)", ctx.tris.length >= 4 && ctx.pts.length > 50, { tris: ctx.tris.length, pts: ctx.pts.length });
    const at = (o) => Object.assign({}, ctx.s0, o);
    check("fits: (15, -3) and (-60, 0) stay on the face; (60, 0) and (0, 30) would leave it; a turn of 90° fits", W.fits(ctx, at({ x: 15, y: -3 })) && W.fits(ctx, at({ x: -60, y: 0 })) && !W.fits(ctx, at({ x: 60 })) && !W.fits(ctx, at({ y: 30 })) && W.fits(ctx, at({ turn: 90 })));
    const cx = W.clampSlide(ctx, ctx.s0, at({ x: 100 })), cy = W.clampSlide(ctx, ctx.s0, at({ y: 100 }));
    check("clampSlide: dragged far right it stops at the edge (x +20), far back at y +15", near(cx.sl.x, 20, 0.02) && cx.k < 1 && near(cy.sl.y, 15, 0.02), { x: cx.sl.x, y: cy.sl.y });
    const mv = W.moved(ctx, [5, 2, 7]);
    check("moved: a drag's part off the face's plane is dropped (5, 2, 7 -> x 5, y 2)", mv.x === 5 && mv.y === 2 && mv.turn === 0);
    check("carry: the boss's top corner (30, 15, 25) goes to (35, 17, 25) with that slide", nearA(W.carry(cf, ctx.s0, mv, [30, 15, 25]), [35, 17, 25], 1e-9));
    // marking: the solid's triangles in a model, a shape drawn on its top
    const so = { id: 1, gid: 2, name: "Box 1", fr: A.fr, body: B3.newBody({ features: [f0] }), sk: A.sk };
    const M = { v: [], f: [], e: [], g: [], n: 3, solids: [so] };
    const mesh0 = { vertices: [], triangles: [] };
    { const pl = plan([f0]), R = globalThis.replicad, O = require(path.join(ROOT, "static", "body3docc.js")), m0 = O.meshOf(O.buildWith(R, pl.job).body, 0.05, 0.1); mesh0.vertices = m0.vertices; mesh0.triangles = m0.triangles; }
    S.placeMesh(M, so, mesh0);
    const mk = W.mark(M, so, fr, sk, ext(5), S.toLocal), far = W.mark(M, so, S.frameOf([0, 0, 1], [0.01, 0.005, 0.03]), sk, ext(5), S.toLocal);
    check("mark: a shape drawn ON the box's top = welded to its 'top face'; drawn 10 mm above it = not welded", mk && mk.face === "top face" && far === null, { mk, far });
    const side = W.mark(M, so, S.frameOf([1, 0, 0], [0.05, -0.01, 0.005]), sk, ext(5), S.toLocal);
    check("mark: on the box's right side = its 'right face'", side && side.face === "right face", side);
  }
  check("weldText / labelOf: '· 🔗 its top face (moved …)', unwelded '· ⛓ unwelded'", / · Join · 🔗 its top face$/.test(S.labelOf(comb("join"))) && / · 🔗 its top face \(moved 1\.5 cm, -3 mm\)$/.test(S.labelOf(comb("join", { x: 15, y: -3 })))
    && /\(⟳ 30°\)$/.test(S.labelOf(comb("join", { turn: 30, cx: 10, cy: 5 }))) && / · ⛓ unwelded$/.test(S.labelOf(Object.assign(comb("join"), { weld: { face: "top face", off: true } }))), [S.labelOf(comb("join")), S.labelOf(comb("join", { x: 15, y: -3 }))]);

  const MP = src("ext/pushpulldock/ppmoveparts.js"), ED = src("ext/pushpulldock/ppedit.js"), SO = src("ext/pushpulldock/ppsolid.js"), TL = src("ext/pushpulldock/pptimeline.js"), TO = src("ext/pushpulldock/pptools.js"), EJ = JSON.parse(src("ext/pushpulldock/ext.json"));
  check("ppmoveparts: a weld handle from PPWeld.handle (its own vertices move); show / showTurn clamped; commit = PPWeld.commit; centre = its middle",
    /const W = root\.PPWeld && root\.PPWeld\.handle\(so, picks\)/.test(MP) && /root\.PPWeld\.slideFor\(h\.so, h\.weld, t\)/.test(MP) && /root\.PPWeld\.turnAxis\(p, W\.cw, W\.nw, a\)/.test(MP) && /return root\.PPWeld\.commit\(h\)/.test(MP) && /h\.weld \? h\.weld\.cw\.slice\(\)/.test(MP));
  check("ppedit: a welded boss's SIDE face press-drag = the slide (partmove), its top face keeps Push/Pull", /root\.PPWeld\.at\(so, BR\.picked\(\)\)/.test(ED) && /!\(WA && WA\.side\) \? SF\.begin\(p0\)/.test(ED) && /\(bh\.kind !== "face" \|\| \(WA && WA\.side\)\)/.test(ED));
  check("ppsolid: the step marked (Wm.mark) when a shape on a face is joined / cut into its solid; the panel's 🔗 row; the feature's 🔗 button; the edit handles' steps with the slide",
    /Wm\.mark\(M, so, s\.fr, skOf\(s\), inner, toLocal\)/.test(SO) && /root\.PPWeld\.panel\(b, so\)/.test(SO) && /root\.PPWeld\.toggle\(so\.id, f\.id\)\); r\.lastChild\.dataset\.act = "weld"/.test(SO) && /B3\(\)\.slideSteps\(f\.slide\)\.concat\(f\.steps \|\| \[\]\)/.test(SO));
  check("pptimeline: the 🔗 icon, its sig follows the weld / slide, the right-click 🔗 Unweld / ⛓ Weld again", /f\.weld && !f\.weld\.off \? "🔗"/.test(TL) && /f\.weld \? !f\.weld\.off : null, f\.slide \|\| null/.test(TL) && /"⛓ Weld again" : "🔗 Unweld"/.test(TL));
  check("pptools: Space after a slide (3.217's redoLast) = PPWeld.redo", /if \(h\.weld && root\.PPWeld\) return root\.PPWeld\.redo\(h, L\.kind, o\)/.test(TO));
  check("ext.json: ppweld.js right after ppcanvas.js; nothing in misc/server.js", EJ.scripts.indexOf("ppweld.js") === EJ.scripts.indexOf("ppcanvas.js") + 1 && !/ppweld/.test(src("misc/server.js")));
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
