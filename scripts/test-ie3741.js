#!/usr/bin/env node
/* bitGen Studio 3.374.1: ANYTHING ON A ⊞ PLANE MOVES / SIZES / TURNS ON THE GRID; THE AI SEES THE WHOLE CANVAS AS A LINE DRAWING (no browser;
 * the real thing in test-vp3741-ui / test-st3741-ui). Tim (14 Dec): "allow anything inside a vanishing point grid to be rotated and
 * scaled - the ai is not rendering the text properly to scale in vanishing point (would a line drawing of the text with a white background
 * the same size as the canvas work? then remove the white background automatically)" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const PL = require(path.join(ROOT, "ext", "imageeditdock", "pcpromptlink.js"));
// lineArtMask: a 20 x 20 square in a 40 x 40 picture, r = 2 -> a ring 4 wide round its edge, nothing deep inside or far outside
const W = 40, H = 40, a = new Uint8Array(W * H); for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) a[y * W + x] = 255;
const m = PL.lineArtMask(a, W, H, 2), at = (x, y) => m[y * W + x];
check("lineArtMask: on the edge (both sides) = line", at(10, 20) && at(9, 20) && at(29, 20) && at(30, 20), [at(10, 20), at(9, 20), at(29, 20), at(30, 20)]);
check("…deep inside and far outside = no line (an outline, not a fill)", !at(20, 20) && !at(3, 3) && !at(36, 20), [at(20, 20), at(3, 3), at(36, 20)]);
const V = read("ext", "imageeditdock", "pcvanish.js"), P = read("ext", "imageeditdock", "pcpromptlink.js"), N = read("ext", "imageeditdock", "pcpending.js");
check("pcvanish: a picture layer put on the grid keeps its flat pixels (L.vpPic) and is marked pix", /own\.vpPic = newCanvas\(own\.canvas\.width, own\.canvas\.height\)/.test(V) && /own && own\.type === "pixel" \? \{ pix: true \} : \{\}/.test(V));
check("pcvanish: liveOwn takes a pix item as live; put() draws it with drawPix", /if \(it\.pix && L\.type === "pixel" && L\.vpPic\) return L;/.test(V) && /if \(it\.pix\) drawPix\(L\); else D\.rasterize\(L\);/.test(V));
check("pcvanish: drawPix projects from vpPic (ref kept) or draws it flat with no L.vp", /function drawPix\(L\)[\s\S]{0,900}shiftFor\(it0, bx, L\.vp\.ref\)[\s\S]{0,300}\} else g\.drawImage\(L\.vpPic, 0, 0\);/.test(V));
check("pcvanish: pixWatch redraws live pictures after an undo / redo (painted ones left alone)", /function pixWatch\(\)[\s\S]{0,300}L\.ver !== L\._vpVer\) continue;/.test(V) && /pixWatch\(\); watchActive\(\);/.test(V));
check("pcvanish: the undo step's before has each layer at its old place (L.vp put back before structOp)", /if \(apply && moved\) for \(const it of live\) \{ const L = liveL\(it\); if \(L\) \{ if \(it\.vpWas\) L\.vp = it\.vpWas; else delete L\.vp; \} \}/.test(V));
check("pcvanish: attachable / liveOf take an unpainted live picture", /L\.type === "pixel" && L\.vpPic && L\.ver === L\._vpVer\)\)\);/.test(V));
check("pcvanish: adopt + the grid bar's ✏ lines toggle (vp.aiLines)", /function adopt\(L, live\)/.test(V) && /id="vpAiLines"/.test(V) && /E\.store\.set\("vp\.aiLines"/.test(V));
check("pcpromptlink: the whole canvas (whole: true), a line drawing for type / shape when vp.aiLines, the result keyed + _vpLive", /store\.get\("vp\.aiLines", true\) !== false/.test(P) && /lineArtMask\(a, W, H, r\)/.test(P) && /source: page, whole: true, into: false, direct: true, keep: L, label: `✏ \$\{L\.name\} edit \(on its plane\)`, post/.test(P) && /on\._vpLive = \{ vp, pic \}/.test(P));
check("pcpromptlink: keyWhiteData has a noise floor (10)", /const f = floor == null \? 10 :/.test(P));
check("pcpending: an applied result with _vpLive is adopted inside the undo step", /function adoptVp\(L, it\)/.test(N) && (N.match(/adoptVp\(L, it\);/g) || []).length === 2);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
