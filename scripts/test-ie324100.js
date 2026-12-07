#!/usr/bin/env node
/* bitGen Studio 3.241.0: Tim's notes on 3.239 / 3.237 - the wiring (the browser checks: test-ie324100-ui.js).
 *  a shape layer's own path line only with the path tools (pcpen) · ✦ Points / ◇ Sharpness / ⬠ Sides in the top bar (pcstar
 *  propbar extra) and Properties (pcui ppStRow -> E.starNodes.setField) · a click on a blend = the Blend tool, ⇶ Steps in the top
 *  bar (pcblend) · a dialog replaced by another is cancelled (pcui) and the 🔁 Pattern preview lives with its dialog (pcrepeat). */
"use strict";
const fs = require("fs"), path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
try {
  const PEN = read("ext/imageeditdock/pcpen.js"), ST = read("ext/imageeditdock/pcstar.js"), UI = read("ext/imageeditdock/pcui.js"), BL = read("ext/imageeditdock/pcblend.js"),
    RP = read("ext/imageeditdock/pcrepeat.js"), PB = read("ext/imageeditdock/pcpropbar.js");
  check("pcpen: a picked SHAPE layer's path line only with the path tools (not with Move - it looked like the outline it no longer has)", /\(pathTool \|\| \(S\.ptarget && info\.k !== "shape"\)\)/.test(PEN));
  check("pcstar: the top bar's ✦ Points / ◇ Sharpness (⬠ Sides) - setField(k, v, layer), one undo step, the edits adapt",
    /E\.propbar\.extras\.push\(\(L, ob\) => \{\s*const Lv = liveOf\(L\)/.test(ST) && /id="pbStN"/.test(ST) && /id="pbStSh"/.test(ST) && /function setField\(k, v, L0\)/.test(ST) && /once\(L, word\(L\) \+ ": " \+ k, adapt\(g0, g1\)\)/.test(ST) && /E\.starNodes = \{ setField,/.test(ST));
  check("pcui Properties: a live star / polygon's row (Points + Sharpness / Sides) -> E.starNodes.setField", /id="ppStRow"/.test(UI) && /E\.starNodes\.setField\(pol \? "sides" : "points"/.test(UI) && /E\.starNodes\.setField\("sharp"/.test(UI));
  check("pcblend: a click (not a drag) on a blend with Move / no tool, or its Layers row = the Blend tool; ⇶ Steps (Spacing) + ⚙ Blend in the top bar",
    /const PICK_TOOLS = \["move", "none"\]/.test(BL) && /Math\.hypot\(e\.clientX - p\.x, e\.clientY - p\.y\) >= 4\) return; root\.setTimeout\(toBlendTool, 0\)/.test(BL) && /closest\("\.kxlayer"\)/.test(BL) && /id="pbBlN"/.test(BL) && /id="pbBlSp"/.test(BL) && /id="pbBlTool"/.test(BL));
  check("pcpropbar: its refresh notices points / sides / sharpness and a blend's steps", /A\.shape\.gen && \[A\.shape\.gen\.points, A\.shape\.gen\.sides, A\.shape\.gen\.sharp\], A\.vblend && \[A\.vblend\.steps/.test(PB));
  check("pcui dialog: one replaced by another runs its cancel; an OK that opens the next is not a cancel",
    /const c = d\._cancel; d\._cancel = null; d\.remove\(\); if \(c\)/.test(UI) && /d\._cancel = o\.cancel \|\| null;/.test(UI) && /const c = d\._cancel; d\._cancel = null; if \(onOk\(d\) !== false\) close\(\); else if \(d\.isConnected\) d\._cancel = c;/.test(UI));
  check("pcrepeat: the 🔁 Pattern preview only while its dialog is open, on its own document", /if \(preview && \(!pvDlg \|\| !pvDlg\.isConnected \|\| pvDoc !== S\.undo\)\) preview = null;/.test(RP) && /init: \(d\) => \{ pvDlg = d; pvDoc = S\.undo;/.test(RP));
  check("nothing added to misc/server.js", !/pbStN|pbBlN|_cancel/.test(read("misc/server.js")));
} catch (e) { fail++; console.log("FAIL: exception " + (e && e.stack || e)); }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
