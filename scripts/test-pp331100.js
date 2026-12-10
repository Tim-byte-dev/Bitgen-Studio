#!/usr/bin/env node
/* bitGen Studio 3.311.0: 🧩 COMPONENTS - the open items of FUSION-GAP 7 (ext/pushpulldock/ppcomps.js): components INSIDE components (parent;
 * moved / turned / hidden / held with what they are in; a loop refused; dissolved = its components move up), LINKED COPIES (linkCopy: the
 * solids copied beside it, `link` to the original; syncPlan: the one whose steps changed is copied to the others), a component's row lists
 * its ▱ planes and ✏ surface sketches; Zoom to Selection by what a layer really draws. The real run: scripts/test-pp331100-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppgeo.js")), C = require(path.join(ROOT, "ext", "pushpulldock", "ppcomps.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const M = { v: [], f: [], e: [], g: [], n: 1, solids: [] };
const sq = (x) => [[x, 0, 0], [x + 1, 0, 0], [x + 1, 1, 0], [x, 1, 0]];
[0, 3, 6, 9].forEach((x, i) => { const F = G.addFace(M, sq(x)), gid = 100 + i; F.grp = gid; M.g.push({ id: gid, name: "S" + i, solid: 10 + i }); M.solids.push({ id: 10 + i, gid, name: "Solid " + (i + 1), fr: { o: [x, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s: 0.001 }, body: { params: [], features: [{ id: "a", type: "extrude", dist: "10" }] }, sk: { s: { k: 1 } } }); });
const car = C.make(M, [10], "Car"), wheel = C.make(M, [11, 12], "Wheel", car.id);
check("make(…, parent): a component INSIDE another", wheel.parent === car.id && C.under(M, car.id).map((c) => c.id).join() === String(wheel.id) && C.chain(M, wheel.id).map((c) => c.name).join() === "Wheel,Car");
check("solidsOf deep: the car = its own body + the wheel's two", C.solidsOf(M, car.id, true).length === 3 && C.solidsOf(M, car.id, false).length === 1);
const v0 = JSON.parse(JSON.stringify(M.v));
check("✥ the car moved = the wheel inside it too", C.moveBy(M, car.id, [0, 1, 0]) && C.vertsOf(M, car.id).length === 12 && C.vertsOf(M, wheel.id).every((i) => M.v[i][1] === v0[i][1] + 1));
check("setParent refuses a loop (the car inside its own wheel) and itself", !C.setParent(M, car.id, wheel.id) && !C.setParent(M, car.id, car.id) && C.setParent(M, wheel.id, null) && !C.byId(M, wheel.id).parent && C.setParent(M, wheel.id, car.id));
C.setGround(M, car.id, true);
const fw = M.f.find((F) => F.grp === 101).id;
check("📌 the car grounded holds the wheel inside it: its ✥ refused, a selection of a wheel body blocked by the car", !C.moveBy(M, wheel.id, [1, 0, 0]) && C.fixedBy(M, wheel.id).id === car.id && C.blocked(M, { f: [fw] }).id === car.id);
C.setGround(M, car.id, false); C.setGround(M, wheel.id, true);
check("…a grounded wheel holds the car it is in (the car's ✥ refused)", !C.moveBy(M, car.id, [1, 0, 0]) && C.fixedBy(M, car.id).id === wheel.id);
C.setGround(M, wheel.id, false);
check("👁 the car hidden = the wheel's bodies too", C.setHidden(M, car.id, true) && M.g.find((g) => g.id === 101).hidden && C.byId(M, wheel.id).hidden && C.setHidden(M, car.id, false));
const rows = C.rows(M, [{ kind: "group", grp: 100, key: "b0" }, { kind: "group", grp: 101, key: "b1" }, { kind: "group", grp: 102, key: "b2" }], [{ key: "splane:11/p", splane: { sid: 11, fid: "p" } }]);
check("rows: the car at the top, the wheel row inside it (with its bodies and its ▱ plane), then the car's body", rows.length === 1 && rows[0].children[0].key === "comp:" + wheel.id && rows[0].children[0].children.map((x) => x.key).join() === "b1,b2,c" + wheel.id + ":splane:11/p" && rows[0].children[1].key === "b0", rows);
M.solids[0].body.features.push({ id: "s1", type: "surfsketch", name: "Logo" });
check("…and a ✏ surface sketch of a body (its step)", C.rows(M, [], [])[0].children.some((x) => x.csk && x.csk.sid === 10 && x.csk.fid === "s1" && /Logo · Solid 1/.test(x.label)));
// linked copies
const r = C.linkCopy(M, wheel.id, [5, 0, 0]);
check("⧉ linkCopy: the wheel's two solids copied (new ids / groups, moved 5 m along red, linked to the originals), a 🔗 component beside it in the car",
  r.solids.length === 2 && r.solids.every((s, i) => s.link === 11 + i && s.id > 13 && s.fr.o[0] === 3 + 3 * i + 5) && r.comp.link === wheel.id && r.comp.parent === car.id && /Wheel \(linked\)/.test(r.comp.name), r);
check("syncPlan right after: nothing to do", C.syncPlan(M).length === 0);
M.solids.find((s) => s.id === 11).body.features[0].dist = "25";
let plan = C.syncPlan(M);
check("the ORIGINAL's step changed (25): its copy takes it", plan.length === 1 && plan[0].so.link === 11 && plan[0].so.body.features[0].dist === "25" && plan[0].from.id === 11, plan.map((q) => [q.so.id, q.from.id]));
const cp = r.solids[1]; cp.body.features.push({ id: "f", type: "fillet", radius: "2" });
plan = C.syncPlan(M);
check("the COPY's steps changed (a fillet): the original takes it", plan.length === 1 && plan[0].so.id === 12 && plan[0].so.body.features.length === 2 && C.syncPlan(M).length === 0, plan.map((q) => [q.so.id, q.from.id]));
M.solids = M.solids.filter((s) => s.id !== 11); C.syncPlan(M);
check("the original gone: its copy is no longer linked (it stays as it is)", !r.solids[0].link);
check("dissolve the car: the wheel moves up to the top", C.dissolve(M, car.id) && !C.byId(M, wheel.id).parent);
const back = G.fromJson(JSON.parse(JSON.stringify(G.toJson({ v: [], f: [], e: [], g: [], n: 1, comps: [{ id: 2, name: "W", solids: [5], parent: 1, link: 3 }] }))));
check("ppgeo keeps a component's parent and link through a save / undo", back.comps[0].parent === 1 && back.comps[0].link === 3, back.comps);
const IE = read("ext/imageeditdock/imageedit.js"), PC = read("ext/pushpulldock/ppcomps.js"), OL = read("ext/pushpulldock/ppoutline.js");
check("the page: the commit hook keeps linked copies in step (built again, the same undo step); ⊂ / ＋ / ⧉ on a component's row; the Outline passes the ▱ planes and ✏ rows",
  /h\.commit = function \(\) \{ const r = c0\.apply\(this, arguments\); if \(!syncing\) setTimeout\(syncLinks, 0\); return r; \}/.test(PC) && /data-act="csub"/.test(PC) && /data-act="cin"/.test(PC) && /data-act="clink"/.test(PC) && /root\.PPPlanes \? root\.PPPlanes\.rows\(M, null\) : \[\]\) \}\);/.test(OL) && /n\.csk \|\| \(n\.section === "sec:comps"/.test(OL));
check("🖼 Zoom to Selection (nothing selected) frames what the layer really draws", /b = E\.dockers && E\.dockers\.inkBox \? E\.dockers\.inkBox\(L\) : alphaBox\(L\.canvas\); \} catch \(e\) \{ b = null; \} what = /.test(IE));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
