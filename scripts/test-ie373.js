#!/usr/bin/env node
/* bitGen Studio 3.373.0: TEXT ON A ⊞ VANISHING-POINT PLANE - typed on in place, and ✏ Edit kept on the plane (no browser; the real
 * thing runs in test-vp373-ui / test-st373-ui). Tim: "allow text to be edited in place at all times even when inside a vanishing point
 * grid. when using ai to render text make sure it keeps inside the vanishing point grid, maybe convert to line drawing(save to temp)
 * while keeping the layer in tact,before render ?"
 *  - PCPromptLink.keyWhiteData: colour-to-alpha against white (the AI's result on its white page -> the letters alone)
 *  - the wiring: pcvanish (flatOf / onPlane / reopen, L.vp.ref, live items not baked twice, a double-click types), pctools (a text on
 *    a plane is hit on its letters, its typing box floats at the click), imageedit (opt.post, Ctrl+double-click = the grid),
 *    pcpromptlink (a plane text goes to the AI flat on white, comes back through onPlane) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };

const PL = require(path.join(ROOT, "ext", "imageeditdock", "pcpromptlink.js"));
check("PCPromptLink.keyWhiteData is exported", typeof PL.keyWhiteData === "function");
const px = (r, g, b, a = 255) => Array.from(PL.keyWhiteData(new Uint8ClampedArray([r, g, b, a])));
check("pure white -> clear", px(255, 255, 255)[3] === 0, px(255, 255, 255));
check("near white (within 2) -> clear (JPEG-ish noise on the page)", px(254, 253, 255)[3] === 0, px(254, 253, 255));
check("black stays black, opaque", JSON.stringify(px(0, 0, 0)) === "[0,0,0,255]", px(0, 0, 0));
const gold = px(212, 175, 55);
check("gold on white -> a fully saturated gold, mostly opaque (the strongest channel's distance from white, less 3.374.1's noise floor of 10)", gold[2] === 0 && gold[0] > 185 && gold[0] < 210 && gold[3] === 198, gold);
// mixed back over white it gives the pixel it came from
const back = (q) => [0, 1, 2].map((i) => Math.round(q[i] * q[3] / 255 + 255 * (1 - q[3] / 255)));
check("…laid back over white it is the same pixel (nothing lost)", back(gold).every((v, i) => Math.abs(v - [212, 175, 55][i]) <= 2), back(gold));
check("a half-see-through pixel keeps its own alpha share", px(0, 0, 0, 128)[3] === 128 && px(128, 128, 128, 255)[3] === 122, [px(0, 0, 0, 128), px(128, 128, 128, 255)]);
check("3.374.1: near-white specks (within the floor, 10) are clear too - no haze over a whole page", px(248, 247, 250)[3] === 0 && px(240, 240, 240)[3] > 0, [px(248, 247, 250), px(240, 240, 240)]);

const V = read("ext", "imageeditdock", "pcvanish.js"), T = read("ext", "imageeditdock", "pctools.js"), I = read("ext", "imageeditdock", "imageedit.js"), P = read("ext", "imageeditdock", "pcpromptlink.js");
check("pcvanish: E.vanish gains flatOf / onPlane / reopen", /E\.vanish = \{ flatOf, onPlane, reopen,/.test(V));
check("pcvanish: flatOf draws the layer flat and puts L.vp back (the layer kept)", /function flatOf\(L\)[\s\S]{0,520}L\.vp = null; D\.rasterize\(L\)[\s\S]{0,200}finally \{ L\.vp = vp; D\.rasterize\(L\); \}/.test(V));
check("pcvanish: drawLive keeps L.vp.ref (the words' middle when placed) and shifts by it - typing keeps the letters where they were", /if \(!L\.vp\.ref\) L\.vp\.ref = \{ cx:/.test(V) && /shiftFor\(it0, bx, L\.vp\.ref\)/.test(V));
check("pcvanish: back on the grid, a text typed on since sits where its letters are now", /pickItem\(shiftFor\(was\.item, was\.ref \? drawnBox\(L\.canvas\) : null, was\.ref\)\)/.test(V));
check("pcvanish: Enter does not ALSO bake the live words into a new \"Vanishing Point\" layer", /v\.items = v\.items\.filter\(\(it\) => !live\.includes\(it\)\); v\.dirty = true;/.test(V));
check("pcvanish: a double-click on a text on a plane types (Ctrl = the grid); in the grid it types too", /if \(!grid && L\.type === "text" && L\.text && E\.editText\) \{ E\.editText\(L, \{ x, y \}\); return true; \}/.test(V) && /OL\.type === "text" && OL\.text && E\.editText\) \{ E\.editText\(OL, \{ x, y \}\); return; \}/.test(V));
check("pcvanish: Filter ▸ Vanishing Point with a layer on a plane picked = the grid with it on it", /if \(!V && L && L\.vp && L\.canvas\) reopen\(L\); else enter\(\);/.test(V));
check("pcvanish: the swallowed bounds check in vpDbl is back on its own line", /\n\s+if \(xi < 0 \|\| yi < 0 \|\| xi >= L\.canvas\.width \|\| yi >= L\.canvas\.height\) continue;   \/\/ 3\.373\.0/.test(V));
check("pctools: a text on a plane is hit on its drawn letters (litAt)", /if \(L\.vp\) \{ if \(litAt\(L, x, y\)\) return i; continue; \}/.test(T));
check("pctools: its typing box floats at the double-click (taAt), caret at the end, the grid's picture follows the typing", /taLayer\.vp \|\| \(E\.vanish && E\.vanish\.state && E\.vanish\.state\(\)\)/.test(T) && /const pos = onPlane \? String\(L\.text\.str \|\| ""\)\.length/.test(T) && /E\.vanish\.syncItems && E\.vanish\.syncItems\(\)\) E\.drawOverlay\(\)/.test(T));
check("pctools: Ctrl+double-click on a plane text is left to the grid", /if \(\(ev\.ctrlKey \|\| ev\.metaKey\) && S\.layers\[i\]\.vp\) return;/.test(T));
check("imageedit: the stage's double-click passes Ctrl to E.vpDbl", /E\.vpDbl\(vx0, vy0, e\.ctrlKey \|\| e\.metaKey\)/.test(I));
check("imageedit: runAI's opt.post rides ctxInfo and changes the finished layer's picture", /post: typeof opt\.post === "function" \? opt\.post : null/.test(I) && /if \(I\.post\) try \{ const o = I\.post\(c\); if \(o\) return o; \}/.test(I));
check("pcpromptlink: a layer on a plane goes to the AI flat on a white page (temp), the result keyed and put back on the plane", /E\.vanish\.liveOf && E\.vanish\.onPlane \? E\.vanish\.liveOf\(L\)/.test(P) && /pg\.fillStyle = "#fff"; pg\.fillRect/.test(P) && /keyWhite\(out\);/.test(P) && /const on = E\.vanish\.onPlane\(vp, out, flat\); if \(on\) on\._vpLive = \{ vp, pic \};/.test(P) && /label: `✏ \$\{L\.name\} edit \(on its plane\)`, post/.test(P));
check("pcpromptlink: that branch comes before 3.372.0's edit-as-seen", P.indexOf("E.vanish.liveOf(L)") > 0 && P.indexOf("E.vanish.liveOf(L)") < P.indexOf("seenEdit(L, c)) {"));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
