#!/usr/bin/env node
/* bitGen Studio 3.374.0: PICKING A TEXT ON A ⊞ VANISHING-POINT PLANE = THE GRID (no browser; the real thing in test-vp374-ui /
 * test-st374-ui). Tim (14 Dec, 2 screenshots): "vanishing point text fails. it is drawing the text in a different position and artifacts
 * are left in the grid, the grid never sissappears. when text is added to a vanishing point grid the handles should change to match the
 * text in the grid. when the user selects the text show the whole grid with all of its nodes, the grid will remain editable and the text
 * will remain editable, when user presses esc or a different layer the grid vanishes but it's content remains."
 * The wiring pinned: attach / watchActive (picked = the grid, V.attached), Esc / another layer / another tool keep the words on the
 * plane, no undo step when nothing moved, every corner node drawn and draggable with the text on the grid, ✏ Edit with the grid open
 * (E.vanish.liveOf), the Move tool's box = the drawn words. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const V = read("ext", "imageeditdock", "pcvanish.js"), P = read("ext", "imageeditdock", "pcpromptlink.js"), H = read("ext", "imageeditdock", "pchandles.js"), K = read("ext", "imageeditdock", "pcdockers.js");

check("E.vanish gains liveOf / attach / watchActive / onAPlane", /E\.vanish = \{ flatOf, onPlane, reopen, liveOf, attach, watchActive,/.test(V) && /onAPlane: \(L\) =>/.test(V));
check("liveOf: grid open = the item on the grid + the flat canvas; shut = L.vp + flatOf", /const it = V \? V\.items\.find\(\(x\) => x\.own === L\.id\) : null;/.test(V) && /return \{ vp: \{ item: pickItem\(it\) \}, flat: f \};/.test(V) && /const f = flatOf\(L\); return f \? \{ vp: L\.vp, flat: f \} : null;/.test(V));
check("watchActive: another layer closes an attached grid (Apply - the words kept); a picked plane layer attaches", /if \(V && V\.attached != null && V\.attached !== id\) \{ leave\(true\); return; \}/.test(V) && /if \(!V && attachable\(L\)\) attach\(L\);/.test(V));
check("…looked at from the Layers panel and a few times a second (S.active is set in many places)", /E\.renderLayersPanel = function \(\) \{ const r = rp\.apply\(this, arguments\); try \{ (pixWatch\(\); )?watchActive\(\); \}/.test(V) && /root\.setInterval\(\(\) => \{ try \{ if \(S\.w && !S\.drag\) (\{ pixWatch\(\); )?watchActive\(\);/.test(V));
check("the Move tool's press on a plane layer's letters = picked + the grid", /E\.stage\.addEventListener\("pointerdown", \(ev\) => \{\s*if \(V \|\| S\.tool !== "move"/.test(V) && /lastAct = L\.id; S\.active = i; attach\(L\);/.test(V));
check("reopen marks the grid as the text's (V.attached)", /V\.attached = L\.id; lastAct = L\.id;/.test(V));
check("E.setActive with the grid attached: another layer closes it - it is NOT placed on the grid (3.86.0's click-to-place)", /if \(V && V\.attached != null\) \{ const L = S\.layers\[S\.active\]; if \(!L \|\| L\.id !== V\.attached\) \{ lastAct = L \? L\.id : null; leave\(true\); \} return r; \}/.test(V));
check("Esc with the grid attached = keep (Apply), otherwise Cancel as before", /leave\(V\.attached != null\); return true; \}/.test(V));
check("another tool with live words on the grid: they stay on their planes (leave liveOnly, the tool kept) - they went flat to their old place", /leave\(\) \{ if \(V && V\.items\.some\(liveOwn\)\) \{ leave\(true, \{ liveOnly: true, keepTool: true \}\); return; \}/.test(V) && /if \(o\.liveOnly\) \{/.test(V) && /if \(E\.setTool && !o\.keepTool\)/.test(V));
check("no undo step when nothing moved and no plane changed; an unmoved item keeps its L.vp (ref too)", /const moved = live\.some\(\(it\) => !same\(it\)\) \|\| planesSig\(\) !== v\.planes0;/.test(V) && /if \(apply && moved\) E\.structOp/.test(V) && /L\.vp = same\(it\) \? it\.vpWas : \{ item: pickItem\(it\) \}/.test(V) && /V\.planes0 = planesSig\(\);/.test(V));
check("closing never re-opens it (lastAct follows the picked layer at enter / leave)", (V.match(/lastAct = E\.layer\(\) \? E\.layer\(\)\.id : null;/g) || []).length >= 3);
check("attached: every plane's corner nodes drawn, and draggable in place mode (the grid stays editable)", /if \(on \|\| V\.mode === "edit" \|\| V\.attached != null\) for \(const c of p\.q\)/.test(V) && /const hc = nearCorner\(planes\(\), x, y, r\);/.test(V));
check("pcpromptlink: ✏ Edit uses liveOf (grid open or shut) and skips the outpaint shortcut for a plane layer", /E\.vanish\.liveOf && E\.vanish\.onPlane \? E\.vanish\.liveOf\(L\)/.test(P) && /JSON\.parse\(JSON\.stringify\(lv\.vp\)\)/.test(P) && /!onPl && E\.aiFill && E\.aiFill\.edit/.test(P));
check("pchandles: no box handles on a plane layer (the grid's handles are its own)", /!\(target\(\)\.vp && target\(\)\.vp\.item\)/.test(H));
check("pcdockers.boxOf: a plane layer's box = where it is drawn (the Object bar / hover frame were at its flat place)", /if \(L\.vp && L\.vp\.item && L\.canvas && \(L\.type === "text" \|\| L\.type === "shape"\)\) \{ const b = E\.alphaBox\(L\.canvas\);/.test(K));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
