#!/usr/bin/env node
/* bitGen Studio — 3.217.0: SPACE AFTER A MOVE = ITS DIMENSIONS (L2 of claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md; Tim: "if user presses
 * spacebar after a move show the dimensions and allow user to change dimensions") - ext/pushpulldock/ppdims.js's maths and the
 * hooks in pptools (the last move kept, redoLast, Space, the Measurements box) and ppmoveparts (the step's id). The browser run:
 * scripts/test-pp321700-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const D = require(path.join(ROOT, "ext/pushpulldock/ppdims.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b) => Math.abs(a - b) < 1e-9;
const t = [0.3, 0.4, 0];
check("vecFrom: X set = that axis only; Distance set = the same way, that long", D.vecFrom(t, "x", 1).join() === "1,0.4,0" && near(Math.hypot(...D.vecFrom(t, "d", 1)), 1) && near(D.vecFrom(t, "d", 1)[0], 0.6) && D.vecFrom([0, 0, 0], "d", 1) === null);
const F = D.fmtFields({ kind: "move", t }), R = D.fmtFields({ kind: "rotate", deg: 30 });
check("fmtFields: a move = X / Y / Z / Distance (0.5), a turn = its angle", F.x === 0.3 && F.y === 0.4 && near(F.d, 0.5) && R.a === 30 && R.x === undefined, { F, R });
const mv = { kind: "move", t };
check("fromText: x,y,z = a vector; one length = the distance along the move; a turn takes degrees",
  D.fromText(mv, { vals: [1, 2, 3] }).t.join() === "1,2,3" && near(D.fromText(mv, { vals: [1] }).t[1], 0.8) && D.fromText({ kind: "rotate", deg: 10 }, null, "45°").deg === 45 && D.fromText(mv, null) === null);
const T = src("ext/pushpulldock/pptools.js"), PM = src("ext/pushpulldock/ppmoveparts.js"), DS = src("ext/pushpulldock/ppdims.js"), EJ = JSON.parse(src("ext/pushpulldock/ext.json"));
check("pptools: the last move / turn kept (fresh = the undo count unchanged, the same model) - drawn geometry and a solid's picked part",
  /const freshLast = \(\) => !!\(lastMv && lastMv\.n === undoN\(\) && lastMv\.M === M\(\)\);/.test(T) && /lastMv = \{ kind: "move", before, vs: vs\.slice\(\), sel0, copy: !!st\.copy/.test(T) && /lastMv = \{ kind: "rotate", before, vs: vs0\.slice\(\)/.test(T) && /lastMv = \{ kind: "move", PM: h, t: t\.slice\(\)/.test(T) && /lastMv = \{ kind: "rotate", PM: h, c, deg: a/.test(T));
check("pptools: redoLast = the step taken back (its undo entry popped / the solid's step undone) and done again - ONE step",
  /function redoLast\(o\)/.test(T) && /if \(S\.undo\[S\.undo\.length - 1\] === L\.before\) S\.undo\.pop\(\);\s*ctx\.restore\(L\.before\);/.test(T) && /root\.H3PushPull\.undo\(\);\s*return SO\.moveCorners\(so\.id, moves/.test(T) && /return \{ last: \(\) => \(freshLast\(\) \? lastMv : null\), redoLast,/.test(T));
check("pptools: Space after a move (✥ / ⟳ still on, nothing half-done) = PPDims.open; the Measurements box goes to the open box",
  /if \(k === " " && \(tool === "move" \|\| tool === "rotate"\) && !st\.base && !st\.c && freshLast\(\) && root\.PPDims && root\.PPDims\.open\(\)\) return true;/.test(T) && /root\.PPDims\.isOpen\(\) && \(tool === "move" \|\| tool === "rotate"\)\) return root\.PPDims\.vcb\(text\);/.test(T));
check("ppmoveparts: the step's id + moves kept on the handle (h.fid)", /h\.fid = fid; h\.moves = moves;/.test(PM));
check("ppdims: Esc / a click elsewhere closes, Space again = ➤ Select; Enter in a field = redo", /if \(e\.key === " " && !\(e\.target && e\.target\.tagName === "INPUT"\)\)[^\n]*st\.T\.use\("select"\)/.test(DS) && /if \(e\.key === "Enter"\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); set\(k, i\.value\); \}/.test(DS));
check("ext.json: ppdims.js right after ppcurves.js", EJ.scripts.indexOf("ppdims.js") === EJ.scripts.indexOf("ppcurves.js") + 1);
check("nothing in misc/server.js", !/ppdims/.test(src("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
