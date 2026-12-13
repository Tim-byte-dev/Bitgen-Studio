#!/usr/bin/env node
/* bitGen Studio 3.197.0 - Tim: "selection is awkward" - his cases: a solid's faces / edges need ◇ Pick first, and there is no
 * window / crossing box (B3 of claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md). ppboxsel.js pure: rectOf (leftward = crossing), inRect,
 * segHitsRect, triHas, hits (window = all inside; crossing = a point inside, an edge through, or the box inside a face), merge
 * (set / Shift toggle / Ctrl add / Ctrl+Shift remove). ppbrep's ➤ Select picking (under "any", at, pickAuto, hoverAt) and the
 * wiring, by source. (The page: scripts/test-pp319700-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const BX = require(path.join(ROOT, "ext/pushpulldock/ppboxsel.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const w = BX.rectOf([100, 100], [300, 200]), c = BX.rectOf([300, 200], [100, 100]);
check("rectOf: dragged right = a window, left = a crossing (the same box)", !w.crossing && c.crossing && w.x0 === 100 && w.y1 === 200 && c.x0 === 100 && c.x1 === 300 && c.y0 === 100, { w, c });
const sq = (x, y, s) => ({ pts: [[x, y, 0.5], [x + s, y, 0.5], [x + s, y + s, 0.5], [x, y + s, 0.5]], segs: [[[x, y, 0.5], [x + s, y, 0.5]], [[x + s, y, 0.5], [x + s, y + s, 0.5]], [[x + s, y + s, 0.5], [x, y + s, 0.5]], [[x, y + s, 0.5], [x, y, 0.5]]], tris: [[[x, y, 0.5], [x + s, y, 0.5], [x + s, y + s, 0.5]], [[x, y, 0.5], [x + s, y + s, 0.5], [x, y + s, 0.5]]] });
const inside = sq(150, 120, 40), half = sq(280, 150, 60), big = sq(0, 0, 1000), away = sq(500, 500, 20);
check("window: wholly inside = picked; half in, around the box or away = not", BX.hits(inside, w, false) && !BX.hits(half, w, false) && !BX.hits(big, w, false) && !BX.hits(away, w, false));
check("crossing: inside, half in (a corner in) = picked; away = not", BX.hits(inside, c, true) && BX.hits(half, c, true) && !BX.hits(away, c, true));
check("crossing: a face around the whole box (no corner, no edge in it) = picked (the box lies in it)", BX.hits(big, c, true));
const bar = { pts: [[50, 150, 0.5], [400, 150, 0.5]], segs: [[[50, 150, 0.5], [400, 150, 0.5]]] };
check("crossing: a line right through the box (both ends outside) = picked; window = not", BX.hits(bar, c, true) && !BX.hits(bar, w, false));
const behind = { pts: [[150, 120, 1.2], [160, 130, 1.2]] };
check("a point behind the camera (z > 1) is never inside", !BX.hits(behind, w, false) && !BX.hits(behind, c, true));
check("segHitsRect / triHas / inRect basics", BX.segHitsRect([0, 150], [400, 150], w) && !BX.segHitsRect([0, 0], [50, 50], w) && BX.triHas([[0, 0], [10, 0], [0, 10]], [2, 2]) && !BX.triHas([[0, 0], [10, 0], [0, 10]], [8, 8]) && BX.inRect([100, 100], w));
const S0 = { f: [1, 2], e: [7] }, got = { f: [2, 3], e: [8] };
check("merge: set = what the box got; Shift toggles; Ctrl adds; Ctrl+Shift takes out", JSON.stringify(BX.merge(S0, got, "set")) === '{"f":[2,3],"e":[8]}' && JSON.stringify(BX.merge(S0, got, "toggle")) === '{"f":[1,3],"e":[7,8]}' && JSON.stringify(BX.merge(S0, got, "add")) === '{"f":[1,2,3],"e":[7,8]}' && JSON.stringify(BX.merge(S0, got, "remove")) === '{"f":[1],"e":[7]}');

// the wiring
const EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts, BR = read("ext/pushpulldock/ppbrep.js"), ED = read("ext/pushpulldock/ppedit.js"), TL = read("ext/pushpulldock/pptools.js"), VW = read("ext/pushpulldock/ppview.js");
check("ppboxsel.js right after ppsolface.js (after ppprim.js)", EJ.indexOf("ppboxsel.js") === EJ.indexOf("ppsolface.js") + 1 && EJ.indexOf("ppsolface.js") === EJ.indexOf("ppprim.js") + 1);
check("ppbrep: under(ev, so, \"any\") - a corner (10 px) before an edge (7 px) before the face; at / pickAuto / clearAuto / hoverAt / picked exported", /function under\(ev, so0, kind0\)/.test(BR) && /return best \|\| \(kind === "any" \? faceHit\(\) : null\)/.test(BR) && /function pickAuto\(so, h, add\)/.test(BR) && /at, pickAuto, clearAuto, hoverAt, picked/.test(BR) && /if \(!PB\.on && !\(PB\.auto && PB\.picks\.length\)\) return;/.test(BR));
check("ppedit: a click on a solid picks its face / edge / corner (BR.at -> pickAuto), a flat face picked is dragged = Push/Pull", /bh = so \? BR\.at\(ev, so\) : null/.test(ED) && /BR\.pickAuto\(so, bh, more\)/.test(ED) && /begin\(ev, "solidface", \{ h, grp: p0\.grp, pick: true(, keep: !!hm, hm)? \}\)/.test(ED));
check("pptools: double-click a solid = the whole solid (Alt: inside it); the hover over a solid = what a click picks; the box on empty space", /double-click a solid = the whole solid/.test(TL) && /root\.PPBrep\.hoverAt\(ev, so\)/.test(TL) && /if \(!hit && root\.PPBoxSel\) root\.PPBoxSel\.start\(ev\)/.test(TL) && /root\.PPBoxSel\.end\(\); return; \}/.test(TL));
check("ppview: a part picked lights only that part (not the whole solid's tint / outline)", /const parts = !!\(root\.PPBrep && root\.PPBrep\.picked\(\)\.length\)/.test(VW) && /if \(softSel\.size && !parts\)/.test(VW));
check("nothing in misc/server.js", !/ppboxsel|PPBoxSel/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
