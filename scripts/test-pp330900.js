#!/usr/bin/env node
/* bitGen Studio 3.309.0: 🧩 COMPONENTS in the 📏 Sketcher (ext/pushpulldock/ppcomps.js) - FUSION-GAP item 7, first part: M.comps (named sets of
 * solids), made / renamed / dissolved, 📌 grounded (a selection taking in its bodies is blocked for ✥ / ⟳ / ⤡), ✥ moved / ⟳ turned as one
 * (its bodies' vertices), 👁 hidden (its bodies' groups); saved (ppgeo toJson / fromJson, lib/pushPull.js); the 🗂 Outline's 🧩 section and
 * the tools' guard wired. The real run: scripts/test-pp330900-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppgeo.js")), C = require(path.join(ROOT, "ext", "pushpulldock", "ppcomps.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
// three "solids": a square face each, in its own group
const M = G.empty ? G.empty() : { v: [], f: [], e: [], g: [], n: 1 };
const sq = (x) => [[x, 0, 0], [x + 1, 0, 0], [x + 1, 1, 0], [x, 1, 0]];
M.solids = [];
[0, 3, 6].forEach((x, i) => { const F = G.addFace(M, sq(x)), gid = 100 + i; F.grp = gid; M.g.push({ id: gid, name: "S" + i, solid: 10 + i }); M.solids.push({ id: 10 + i, gid, name: "Solid " + (i + 1), body: { features: [] } }); });
const c1 = C.make(M, [10, 11], "Wheel");
check("make: a component of two solids (id 1, named)", c1 && c1.id === 1 && c1.name === "Wheel" && JSON.stringify(c1.solids) === "[10,11]", c1);
const c2 = C.make(M, [11, 12, 99]);
check("make: a solid is in ONE component - 11 moves to the new one; an unknown solid is left out; the default name", c2.id === 2 && c2.name === "Component 2" && JSON.stringify(c2.solids) === "[11,12]" && JSON.stringify(C.byId(M, 1).solids) === "[10]", M.comps);
check("compOf", C.compOf(M, 12).id === 2 && C.compOf(M, 10).id === 1 && C.compOf(M, 7) === null);
check("rename (an empty name refused)", C.rename(M, 1, "  Hub ") && C.byId(M, 1).name === "Hub" && !C.rename(M, 1, "   "));
const v0 = JSON.parse(JSON.stringify(M.v));
check("✥ moveBy: its bodies' corners only, by x, y, z (metres)", C.moveBy(M, 2, [0, 2, 0.5]) && M.v.every((p, i) => (C.vertsOf(M, 2).includes(i) ? p[1] === v0[i][1] + 2 && p[2] === 0.5 : JSON.stringify(p) === JSON.stringify(v0[i]))), M.v);
const vt = C.vertsOf(M, 1), b0 = G.bbox(M, vt);
check("⟳ turnBy 90°: round its own middle (blue), the size kept", C.turnBy(M, 1, 90) && (() => { const b = G.bbox(M, vt); return Math.abs(b.center[0] - b0.center[0]) < 1e-9 && Math.abs(b.center[1] - b0.center[1]) < 1e-9; })());
check("📌 setGround: moveBy / turnBy refused while grounded", C.setGround(M, 2, true) && !C.moveBy(M, 2, [1, 0, 0]) && !C.turnBy(M, 2, 10));
const f12 = M.f.find((F) => F.grp === 102).id, f10 = M.f.find((F) => F.grp === 100).id;
check("blocked: a selection with a grounded component's face = that component; others = null", C.blocked(M, { f: [f10, f12] }).id === 2 && C.blocked(M, { f: [f10] }) === null && C.blocked(M, null) === null);
check("👁 setHidden: its bodies' groups hidden / shown; hidden()", C.setHidden(M, 2, true) && C.hidden(M, 2) && M.g.find((x) => x.id === 101).hidden && !M.g.find((x) => x.id === 100).hidden && C.setHidden(M, 2, false) && !C.hidden(M, 2));
const rows = C.rows(M, [{ kind: "group", grp: 100, key: "a" }, { kind: "group", grp: 101, key: "b" }, { kind: "group", grp: 102, key: "c" }, { kind: "solid", grp: null, key: "d" }]);
check("rows: each component with its bodies as children (the Outline's)", rows.length === 2 && rows[0].key === "comp:1" && rows[0].children.map((x) => x.key).join() === "a" && rows[1].icon === "📌" && rows[1].children.map((x) => x.key).join() === "b,c", rows);
M.solids = M.solids.filter((s) => s.id !== 10); C.clean(M);
check("clean: a solid gone = out; a component left with none goes", C.byId(M, 1) === null && C.byId(M, 2).solids.length === 2);
check("dissolve: no longer a component (the solids stay)", C.dissolve(M, 2) && !M.comps && M.solids.length === 2);
// saved
const M2 = G.empty ? G.empty() : { v: [], f: [], e: [], g: [], n: 1 }; M2.comps = [{ id: 3, name: "Arm", solids: [5, "6"], ground: true, junk: 1 }];
const back = G.fromJson(JSON.parse(JSON.stringify(G.toJson(M2))));
check("ppgeo toJson / fromJson keep the components (numbers, ground)", JSON.stringify(back.comps) === '[{"id":3,"name":"Arm","solids":[5,6],"ground":true}]', back.comps);
const LP = require(path.join(ROOT, "lib", "pushPull.js")), dir = fs.mkdtempSync(path.join(os.tmpdir(), "pp3309_")); LP.setDir(dir);
LP.write("Comps", { model: { v: [], f: [], e: [], g: [], n: 1, comps: [{ id: 1, name: "A", solids: [2] }] } });
check("lib/pushPull keeps them on disk", JSON.stringify(LP.read("Comps").model.comps) === '[{"id":1,"name":"A","solids":[2]}]', LP.read("Comps").model);
fs.rmSync(dir, { recursive: true, force: true });
const OL = read("ext/pushpulldock/ppoutline.js"), TL = read("ext/pushpulldock/pptools.js"), EX = JSON.parse(read("ext/pushpulldock/ext.json"));
check("🗂 Outline: a 🧩 Components heading (once there is a solid) - rows from PPComps, 👁 / rename / buttons / clicks handed to it",
  /out\.push\(\{ key: "sec:comps", label: "Components", icon: "🧩", section: "sec:comps", children: root\.PPComps\.rows\(M,/.test(OL) && /n\.canvas != null \|\| n\.comp != null\)\)/.test(OL) && /root\.PPComps\.setHidden\(M, n\.comp, on\)/.test(OL) && /root\.PPComps\.rename\(M, n\.comp, t\)/.test(OL) && /root\.PPComps\.tools\(n\)/.test(OL) && /root\.PPComps\.row\(n, act(, e\.target)?\)\) \{ paint\(\); return; \}/.test(OL));
check("pptools: ✥ / ⟳ / ⤡ refuse a grounded component's bodies (in words)", /const GC = !PM && root\.PPComps && hasSel\(\) \? root\.PPComps\.blocked\(M\(\), ctx\.sel\(\)\) : null;/.test(TL) && /if \(GC && \(!autoSel \|\| onSel\(ev\)\)\) \{ ctx\.status\("📌 " \+ GC\.name \+ " is grounded/.test(TL));
check("ppcomps.js loaded right after ppstep.js", EX.scripts.indexOf("ppcomps.js") === EX.scripts.indexOf("ppstep.js") + 1);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
