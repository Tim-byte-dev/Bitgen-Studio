#!/usr/bin/env node
/* bitGen Studio 3.180.0 - Tim: "only show architecture tools when architecture button is pressed, hide/show architecture
 * toggle. create some primatives as a starting point for a model, when circles are drawn add segments to properties. check
 * drawing tools they fail after first use" + "in body properties add cap top, cap bottom, cap both dropdown".
 *   ⬚ Shapes (ppprim.js): each primitive's sketch + feature built by OpenCascade in Node against its volume formula; refusals;
 *   where the next one goes. ◯ Segments (ppgeo circleOf / recircle): a drawn circle redrawn with other segments / radius - also
 *   inside a face (its hole follows); built on = fixed; kept in the model's JSON. ✂ Caps (ppsection capsOf / capped).
 *   🏛 hidden by default (a new key). The drawing fixes (only seen corners snap; the shape on the face it starts on, the second
 *   corner on its plane; a zero-size shape says so) and the wiring, by source.
 * (The page: scripts/test-pp318000-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const PR = require(path.join(ROOT, "ext/pushpulldock/ppprim.js")), G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js"));
const SEC = require(path.join(ROOT, "ext/pushpulldock/ppsection.js")), AR = require(path.join(ROOT, "ext/pushpulldock/pparchtoggle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  /* ---- ⬚ Shapes: pure */
  check("six shapes, each a toolbox button with a hint", PR.KINDS.join() === "box,cylinder,tube,sphere,cone,torus" && PR.TOOLS.length === 6 && PR.TOOLS.every((t) => PR.HINT[t[0]] && t[0] === "pr_" + t[0].slice(3)));
  const s1 = PR.specOf("box", { w: 2000, d: 1000, h: 500 }, [3, 1, 0]);
  check("a box: a centred rectangle on the ground extruded up its height; its frame on the ground at the point; sizes kept (mm)", s1.feat.type === "extrude" && s1.feat.dist === "500" && s1.sk.prim.shapeProfiles[0].outer.length === 4 && s1.fr.o.join() === "3,1,0" && s1.fr.R[2].join() === "0,0,1" && s1.fr.s === 0.001 && JSON.stringify(s1.prim) === '{"kind":"box","w":2000,"d":1000,"h":500}', s1);
  const s2 = PR.specOf("sphere", { r: 300 });
  check("a sphere: a half disc revolved 360° round the upright axis through its middle (the sketch upright: its y = up)", s2.feat.type === "revolve" && s2.feat.angle === "360" && s2.feat.axis === "ax" && s2.sk.prim.shapeAxes.ax.d.join() === "0,1" && s2.fr.R[1].join() === "0,0,1" && s2.sk.prim.shapeProfiles[0].outer[1].k === "A", s2);
  check("a cylinder / tube: true circles (not segments) - the tube's hole r - wall", PR.specOf("cylinder").sk.prim.shapeProfiles[0].outer[0].k === "C" && PR.specOf("tube", { r: 500, t: 120 }).sk.prim.shapeProfiles[0].holes[0][0].r === 380);
  const bad = [["tube", { r: 100, t: 100 }], ["torus", { R: 100, r: 120 }], ["box", { w: 0 }], ["cone", { r: 100, r2: -1, h: 10 }]].map(([k, p]) => PR.check(k, Object.assign({}, PR.DEF[k], p)));
  check("sizes that cannot make it are refused in words (a wall as thick as the radius, a torus tube past its ring, 0, minus)", /thinner than the Radius/.test(bad[0]) && /less than the Ring radius/.test(bad[1]) && /Width must be more than 0/.test(bad[2]) && /Top radius must be more than 0/.test(bad[3]) && PR.check("cone", { r: 100, r2: 0, h: 10 }) === "", bad);
  let why = ""; try { PR.specOf("tube", { r: 50, t: 60 }); } catch (e) { why = e.message; }
  check("specOf throws the words", /thinner/.test(why), why);
  check("where the next one goes: the origin in an empty model; else right of everything (30 cm gap + its half width), in the middle of y", PR.placeAt([], 0.5).join() === "0,0,0" && PR.placeAt([[0, 0, 0], [2, 1, 3]], 0.5).join() === "2.8,0.5,0" && Math.abs(PR.spanOf("torus") - 0.65) < 1e-12 && PR.spanOf("box", { w: 3000, d: 1000 }) === 1.5);

  /* ---- ⬚ Shapes: built by OpenCascade */
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) check("static/vendor/replicad/ is there", false);
  else {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const vol = (kind, p) => {
      const sp = PR.specOf(kind, p), pl = B3.plan({ params: [], features: [Object.assign({ id: "f1" }, sp.feat)] }, (id) => sp.sk[id]);
      if (pl.errors.length) return { err: pl.errors };
      const res = O.buildWith(R, pl.job), m = res.body.mesh({ tolerance: 0.05, angularTolerance: 0.02 }), info = B3.meshInfo(m);
      const up = sp.feat.type === "revolve" ? 1 : 2;                   // its up: an extrusion's local z; a revolve's sketch y (the upright frame maps it to world z)
      let z0 = Infinity, z1 = -Infinity; for (let i = up; i < m.vertices.length; i += 3) { z0 = Math.min(z0, m.vertices[i]); z1 = Math.max(z1, m.vertices[i]); }
      return { v: info.volume, z0, z1, warn: res.warnings };
    };
    const PI = Math.PI, want = {
      box: [{ w: 400, d: 300, h: 200 }, 400 * 300 * 200, 200], cylinder: [{ r: 100, h: 250 }, PI * 1e4 * 250, 250], tube: [{ r: 100, t: 30, h: 200 }, PI * (1e4 - 4900) * 200, 200],
      sphere: [{ r: 120 }, (4 / 3) * PI * 120 ** 3, 240], cone: [{ r: 100, r2: 40, h: 300 }, (PI * 300 / 3) * (1e4 + 4000 + 1600), 300], torus: [{ R: 200, r: 50 }, 2 * PI * PI * 200 * 2500, 100] };
    const got = {};
    for (const k of PR.KINDS) { const [p, v, h] = want[k], r = vol(k, p); got[k] = r; got[k].ok = !r.err && !(r.warn || []).length && Math.abs(r.v / v - 1) < 0.01 && Math.abs(r.z0) < 0.5 && Math.abs(r.z1 - h) < 0.5; }
    check("each shape built by OpenCascade = its volume (box, cylinder, tube, sphere 4/3πr³, frustum, torus 2π²Rr² - within 1 %), standing on the ground (0 … its height up)",
      PR.KINDS.every((k) => got[k].ok), Object.fromEntries(PR.KINDS.map((k) => [k, got[k].err || { v: Math.round(got[k].v), z: [+got[k].z0.toFixed(2), +got[k].z1.toFixed(2)], ok: got[k].ok }])));
    const pc = vol("cone", { r: 100, r2: 0, h: 300 });
    check("a cone to a point (Top radius 0) = πr²h/3", Math.abs(pc.v / (PI * 1e4 * 100) - 1) < 0.01, pc);
  }

  /* ---- ◯ Segments: a drawn circle redrawn */
  let M = G.newModel(), F = G.addFace(M, G.circlePts([1, 1, 0], 0.5, [0, 0, 1], 24, 0.3)); F.circ = "circle";
  const C = G.circleOf(M, F);
  check("circleOf: a drawn circle - 24 segments, r 0.5, its centre, plane, first corner's angle, free", C && C.sides === 24 && Math.abs(C.r - 0.5) < 1e-9 && Math.abs(C.c[0] - 1) < 1e-9 && C.n.join() === "0,0,1" && Math.abs(C.start - 0.3) < 1e-9 && C.free, C);
  const F2 = G.addFace(M, G.rectPts([3, 0, 0], [4, 1, 0], [0, 0, 1]));
  check("…a rectangle (not drawn by ◯ / ⬠) is not one", G.circleOf(M, F2) === null);
  let N = G.recircle(M, F.id, 8, 0.75); const C2 = G.circleOf(M, N);
  check("recircle: 8 segments, r 0.75 - same centre, plane and first corner's direction; the old corners gone (no leftovers)", C2.sides === 8 && Math.abs(C2.r - 0.75) < 1e-6 && Math.abs(C2.start - 0.3) < 1e-6 && Math.abs(C2.c[1] - 1) < 1e-6 && M.f.length === 2 && M.v.length === 12 && N.circ === "circle", { C2, f: M.f.length, v: M.v.length });
  M = G.newModel(); const H = G.addFace(M, [[-3, -3, 0], [3, -3, 0], [3, 3, 0], [-3, 3, 0]]); F = G.addFace(M, G.circlePts([0, 0, 0], 1, [0, 0, 1], 24, 0)); F.circ = "polygon";
  N = G.recircle(M, F.id, 12, 1.5); const Hh = G.face(M, H.id);
  check("a circle drawn inside a face: redrawn, the face's hole follows (12 corners, r 1.5)", Hh.loops.length === 2 && Hh.loops[1].length === 12 && N.loops[0].length === 12 && Math.abs(G.circleOf(M, N).r - 1.5) < 1e-9 && N.circ === "polygon");
  M = G.newModel(); F = G.addFace(M, G.circlePts([0, 0, 0], 1, [0, 0, 1], 24, 0)); F.circ = "circle"; G.addEdge(M, M.v[F.loops[0][0]], [3, 0, 0]);
  check("built on (a line drawn to it): not free - recircle refuses (null)", G.circleOf(M, F).free === false && G.recircle(M, F.id, 6) === null);
  const J = G.fromJson(JSON.parse(JSON.stringify(G.toJson(M))));
  check("kept in the model's JSON (circ on the face)", J.f.filter((x) => x.circ === "circle").length === 1 && G.fromJson({ v: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], f: [{ id: 1, loops: [[0, 1, 2]], circ: "evil" }] }).f[0].circ === undefined);

  /* ---- ✂ Caps */
  check("✂ Caps: Both / Top / Bottom / None; old true / false read as Both / None; Top fills the high-side cuts, Bottom the low",
    SEC.CAPS.map((c) => c[0]).join() === "both,top,bottom,none" && SEC.capsOf(true) === "both" && SEC.capsOf(false) === "none" && SEC.capsOf("x") === "both"
    && SEC.capped("both", "lo") && SEC.capped("top", "hi") && !SEC.capped("top", "lo") && SEC.capped("bottom", "lo") && !SEC.capped("bottom", "hi") && !SEC.capped("none", "hi"));

  /* ---- 🏛 hidden by default */
  const AT = read("ext/pushpulldock/pparchtoggle.js");
  check("🏛 the building tools hidden until it is pressed: a new key (h3.pparch.shown), on only when '1'; a building tool taken shows them", AR.KEY === "h3.pparch.shown" && /getItem\(KEY\) === "1"/.test(AT) && /function used\(name\)/.test(AT) && /H3PPArch\.used\(n\)/.test(read("ext/pushpulldock/ppdock.js")));

  /* ---- the wiring (source) */
  const TL = read("ext/pushpulldock/pptools.js"), VW = read("ext/pushpulldock/ppview.js"), SO = read("ext/pushpulldock/ppsolid.js"), DK = read("ext/pushpulldock/ppdock.js"), ED = read("ext/pushpulldock/ppedit.js"), AT2 = read("ext/pushpulldock/pparchtools.js");
  check("drawing: only a corner / middle you can SEE snaps (seen(): no face in front); the shape is drawn on the face under its first corner; the second corner brought onto its plane; a zero-size shape says so",
    /function seen\(p\)/.test(VW) && /const near = \(list\)/.test(VW) && /faceUnder\(ev, s\.p\)/.test(TL) && /finishShape\(onPlane\(s\.p\)\)/.test(TL) && /that rectangle has no width on its plane/.test(TL));
  check("◯ Segments: a drawn circle / polygon is marked (circ); ⚙ Properties shows them for the tool (the one just drawn) and for a picked circle", /if \(tool !== "rect"\) F\.circ = tool/.test(TL) && /ctx\.shapeTool = shapePanel/.test(TL) && /ctx\.shapeTool \? ctx\.shapeTool\(\)/.test(AT2) && /G\(\)\.circleOf\(m, F\)/.test(ED));
  const ext = JSON.parse(read("ext/pushpulldock/ext.json")).scripts;
  check("⬚ Shapes: ppprim.js after ppsurf.js (the end of the solid chain); a 'Shapes' part of the toolbox; PPSolid.create; the shape's sizes in the solid panel; ✂ Caps there while cutting",
    ext.indexOf("ppprim.js") === ext.indexOf("ppsurf.js") + 1 && /sep\.textContent = "Shapes"/.test(DK) && /function create\(spec\)/.test(SO) && /root\.PPPrim\.panel\(b, so\)/.test(SO) && /root\.PPSection\.capsRow\(b\)/.test(SO));
  check("nothing in misc/server.js", !/ppprim|recircle|capsOf/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
