#!/usr/bin/env node
/* bitGen Studio 3.201.0 - Tim: "lets go with your suggestions" (claude/PROPOSAL-FORMA-IDEAS.md 2 + 1 - ideas from forma, GPL-3.0:
 * nothing of its code or grammar). ppaibuild.js parse (our own line-per-step script: shapes with sizes + at=, cut / join /
 * intersect, fillet / chamfer with NAMED edges, shell, hole); ppbrep namedEdges (vertical / top / bottom / all, judged in the
 * world); lib/sketchAgentTools.js (sketch_build / sketch_state through the page, with 🎛); the wiring; body3d's combine reads
 * the tool's OWN sketch first (two ⬚ Shapes both name theirs "prim"). (The page: scripts/test-pp320100-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const AB = require(path.join(ROOT, "ext/pushpulldock/ppaibuild.js")), BR = require(path.join(ROOT, "ext/pushpulldock/ppbrep.js")), SKT = require(path.join(ROOT, "lib/sketchAgentTools.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
(async () => {
  const a = AB.parse("# a bracket\nbase = box w=100 d=60 h=20 at=0,0,0\nfillet base 2 vertical\npost = cylinder r=10 h=40 at=30,0,20\njoin base post\nhole base d=6 at=-30,15 through\nshell base 2 open=top\nchamfer base 1 top; t = torus R=30 r=5");
  check("parse: shapes (sizes, at= in mm), join, fillet with named edges, hole through, shell open=top, chamfer, ';' as a line break - no errors",
    !a.errors.length && a.steps.map((s) => s.op).join() === "shape,fillet,shape,combine,hole,shell,chamfer,shape" && a.steps[0].args.w === 100 && a.steps[0].args.at.join() === "0,0,0" && a.steps[1].args.edges === "vertical" && a.steps[1].args.size === 2 && a.steps[3].mode === "join" && a.steps[4].args.thru && a.steps[4].args.at.join() === "-30,15" && a.steps[5].args.open === "top" && a.steps[7].args.R === 30 && a.steps[1].line === 3, a);
  const b = AB.parse("x = blob r=3\ny = box w=10 d=10\nfillet y 2 sideways\nhole y d=3 at=1,1\nfrob y");
  check("parse: errors by line - an unknown shape, a missing size, unknown edges, a hole without depth / through, an unknown step", b.errors.map((e) => e.line).join() === "1,2,3,4,5" && /unknown shape/.test(b.errors[0].why) && /needs h=/.test(b.errors[1].why) && /edges are/.test(b.errors[2].why) && /depth=/.test(b.errors[3].why), b.errors);
  check("parse: positional sizes work too (box 10 20 30)", AB.parse("q = box 10 20 30").steps[0].args.h === 30);
  // namedEdges on a 1000 mm box (each edge a 2-point line), the solid's frame = the world (mm -> m)
  const C = [[0, 0, 0], [1000, 0, 0], [1000, 1000, 0], [0, 1000, 0], [0, 0, 1000], [1000, 0, 1000], [1000, 1000, 1000], [0, 1000, 1000]];
  const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].map(([p, q], i) => ({ id: i, pts: [C[p], C[q]] })), toW = (q) => q.map((x) => x / 1000);
  const ids = (k) => BR.namedEdges(E, toW, k).map((e) => e.id).join();
  check("namedEdges: vertical = the 4 upright ones, top = the 4 at the top, bottom = the 4 at the bottom, all = 12", ids("vertical") === "8,9,10,11" && ids("top") === "4,5,6,7" && ids("bottom") === "0,1,2,3" && BR.namedEdges(E, toW, "all").length === 12);
  const turned = (q) => [q[2] / 1000, q[1] / 1000, q[0] / 1000];   // a solid lying on its side: its own X is the world's up
  check("namedEdges: judged in the WORLD - a solid turned on its side has other edges upright", BR.namedEdges(E, turned, "vertical").map((e) => e.id).join() === "0,2,4,6");
  // the tools: through the page (ctx.app) - a fake page answers
  let asked = null; const ctx = { app: async (q) => { asked = q; return { ok: true, result: JSON.stringify({ ok: true, solids: [{ name: "base 1", volume_mm3: 5 }] }) }; } };
  const r = await SKT.TOOLS.sketch_build.run({ script: "b = box w=1 d=1 h=1", fresh: "true" }, ctx);
  check("sketch_build: the script goes to the page (kind app, do sketch_build, fresh) and the facts come back parsed; risk app; its about carries the script's help", asked && asked.kind === "app" && asked.action.do === "sketch_build" && asked.action.fresh === true && r.solids[0].name === "base 1" && SKT.TOOLS.sketch_build.risk === "app" && /fillet A RADIUS EDGES/.test(SKT.TOOLS.sketch_build.about));
  let threw = ""; try { await SKT.TOOLS.sketch_build.run({ script: " " }, ctx); } catch (e) { threw = e.message; }
  check("sketch_build with no script = an error that teaches the script", /needs script/.test(threw) && /box w= d= h=/.test(threw));
  const LA = read("lib/llmAgent.js"), PA = read("ext/promptdock/ptapp.js"), EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts, B3 = read("static/body3d.js"), BS = read("ext/pushpulldock/ppbrep.js"), SO = read("ext/pushpulldock/ppsolid.js");
  check("llmAgent: the Sketcher's tools with 🎛 (o.app), script / fresh lifted from flat calls", /o\.app \? SKT\(\)\.TOOLS : \{\}/.test(LA) && /"script", "fresh"\]\) if/.test(LA));
  check("ptapp.js: an ask sketch_* = window.PPAiBuild.act", /\/\^sketch_\/\.test\(String\(act\.do/.test(PA) && /root\.PPAiBuild\.act\(act\)/.test(PA));
  check("ppbuildlang.js + ppaibuild.js right after ppmoveparts.js", EJ.indexOf("ppbuildlang.js") === EJ.indexOf("ppmoveparts.js") + 1 && EJ.indexOf("ppaibuild.js") === EJ.indexOf("ppmoveparts.js") + 2);
  check("ppsolid: addFeat / combineNow (one step each, refused in words when they fail)", /function addFeat\(sid, feat\)/.test(SO) && /function combineNow\(sid, tid, mode\)/.test(SO) && /moveCorners, (?:curveEdge, )?(?:curveEdges, )?addFeat, combineNow,/.test(SO));
  check("ppbrep: the ▤ Edges row (Vertical / Top rim / Bottom rim / All) picks by name", /data\.named|dataset\.named = k/.test(BS) && /namedEdges\(edgePolys\(m\)/.test(BS));
  check("body3d: a combine's tool reads its OWN sketch first (the post was built from the base's box - both \"prim\")", /\(tool\.snap && tool\.snap\[id\]\) \|\| sketchOf\(id\) \|\| null/.test(B3));
  check("nothing in misc/server.js; no forma code (GPL) - our own script", !/sketchAgentTools|PPAiBuild/.test(read("misc/server.js")) && !/Forma-Pipe|forma_pipe/.test(read("ext/pushpulldock/ppaibuild.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
