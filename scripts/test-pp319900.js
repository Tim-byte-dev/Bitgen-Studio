#!/usr/bin/env node
/* bitGen Studio 3.199.0 - Tim on 3.198: "too many nodes are being drawn on the edges, the move tool should be selected
 * automatically when something is selected, ... edges don't move at all ... click and drag moves a selected face, edge or
 * vertex. second click changes from move to rotate, when in rotate or orbit mode esc changes back to move if something is
 * selected." The wiring, by source (the page: scripts/test-pp319800-ui.js, 13 checks). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const TL = read("ext/pushpulldock/pptools.js"), BR = read("ext/pushpulldock/ppbrep.js"), ED = read("ext/pushpulldock/ppedit.js"), MP = read("ext/pushpulldock/ppmoveparts.js");
check("ppbrep: a picked / hovered edge = the line + one node at each end (no 25 dots a piece)", /const dots = \[\.\.\.toW\(x\.pts\[0\]\), \.\.\.toW\(x\.pts\[x\.pts\.length - 1\]\)\];/.test(BR) && !/i <= 24; i\+\+\) dots\.push/.test(BR));
check("ppbrep: picked() never returns picks of a solid that is gone; Esc no longer clears picks there (the tools do)", /S\(\)\.solidOf\(st\.M, PB\.sid\) \? PB\.picks\.slice\(\) : \[\]/.test(BR) && !/PB\.auto && ev\.key === "Escape"\) clearAuto/.test(BR));
check("pptools: a Select click that picks something = ✥ Move (toMove), the status says what is picked", /let pressSel = null, autoSel = false;/.test(TL) && /Math\.hypot\(ev\.clientX - ps\.x, ev\.clientY - ps\.y\) < 5 && !ctx\.group\(\)/.test(TL) && /function toMove\(keep\)/.test(TL));
check("pptools: in ✥ / ⟳ a press on what is picked (onSel) = drag it; elsewhere = ➤ Select's press; nothing picked = ➤ picks", /function onSel\(ev\)/.test(TL) && /if \(!onSel\(ev\)\) \{ use\("select"\); down\(ev\); return; \}/.test(TL) && /if \(auto && !hasSel\(\) && !PM\) \{ use\("select"\); down\(ev\); return; \}/.test(TL) && /autoSel = false;/.test(TL));
check("pptools: a click on the picked part = ✥ ⇄ ⟳; a drag = moved / turned round blue through its middle", /use\(was === "move" \? "rotate" : "move"\)/.test(TL) && /root\.PPMoveParts\.centre\(ps\)/.test(TL) && /if \(dragged\) \{ finishRotate\(st\.ang \|\| 0\); return; \}/.test(TL));
check("pptools: Esc in ⟳ Rotate / 🔄 Orbit with something picked = ✥ Move (kept)", /\(tool === "rotate" \|\| tool === "orbit"\) && \(hasSel\(\) \|\| \(root\.PPBrep && root\.PPBrep\.picked\(\)\.length\)\)\) \{ reset\(\); toMove\(\); return true; \}/.test(TL));
check("pptools: a double-click in ✥ / ⟳ = ➤ Select's (the whole solid …), then ✥; typed x,y,z / an angle with nothing started = moved / turned", /autoSel && !st\.base && !st\.c\) \{ use\("select"\); dbl\(ev\); if \(tool === "select" && hasSel\(\)\) toMove\(true\)/.test(TL) && /picked \+ typed x,y,z = moved by it/.test(TL) && /picked \+ typed angle = turned round its middle/.test(TL));
check("ppedit: ➤ a press-drag straight on a solid's edge / corner moves it (partmove: live, one step)", /begin\(ev, "partmove", \{ pm,/.test(ED) && /root\.PPMoveParts\.show\(D\.pm, t\)/.test(ED) && /root\.PPMoveParts\.commit\(d\.pm\)/.test(ED));
check("ppmoveparts: after the step the same parts are picked again where they went (repick); centre()", /function repick\(h, moves\)/.test(MP) && /repick\(h, moves\);/.test(MP) && /const centre = \(h\) =>/.test(MP));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
