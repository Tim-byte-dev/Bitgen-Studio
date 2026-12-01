#!/usr/bin/env node
/* bitGen Studio 3.80.0: Vanishing Point ⬚ Marquee in perspective (pcvanish.js rectOf, featherW, affineOf, invAffine,
 * piecesOf, picOfHome, homeOfPic, rectBox, rectOutline, rectMask, mqCopy, healLum) + the wiring. Tim: "can we catch up to
 * photoshop?" - claude/VP-CATCHUP-PLAN.md release 1 (move / duplicate / fill from, Heal Off / On / Luminance). */
"use strict";
const fs = require("fs"), path = require("path");
global.PCMesh = require("../ext/imageeditdock/pcmesh.js");
const V = require("../ext/imageeditdock/pcvanish.js"), R = require("../ext/imageeditdock/pcretouch.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 0.5 : e);
const W = 200, H = 120;
const img = (fill) => { const d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const c = fill(i % W, Math.floor(i / W)); d.set(c, i * 4); } return d; };
const at = (d, x, y) => Array.from(d.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
const one = (pl) => V.piecesOf([{ pl, f: (x) => x }]);

const r = V.rectOf([30, 40], [10, 5]);
check("rectOf: any two corners -> {u, v, w, h}", r.u === 10 && r.v === 5 && r.w === 20 && r.h === 35, r);
check("featherW: 0 outside, 1 deep inside, smooth at the edge (half the feather in = 0.5)", V.featherW(r, [0, 0], 4) === 0 && V.featherW(r, [20, 20], 4) === 1 && near(V.featherW(r, [12, 20], 4), 0.5, 1e-9) && V.featherW(r, [10.5, 20], 0) === 1);
const m = V.affineOf((p) => [2 * p[0] - p[1] + 5, p[0] + 3 * p[1] - 1]), mi = V.invAffine(m);
const back = [mi[0] * 7 + mi[1] * 14 + mi[2], mi[3] * 7 + mi[4] * 14 + mi[5]];
check("affineOf / invAffine: a map read off a function ((3, 4) -> (7, 14)) and undone", m.join() === "2,-1,5,1,3,-1" && near(back[0], 3, 1e-9) && near(back[1], 4, 1e-9), back);

// a plane seen straight on: plane px = picture px
const flat = V.planeOf([[0, 0], [W, 0], [W, H], [0, H]]), P1 = one(flat);
const src = img((x, y) => (x >= 10 && x < 30 && y >= 10 && y < 30 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
const dst = src.slice(), cp = V.mqCopy(dst, src, W, H, { pcs: P1, r: { u: 60, v: 10, w: 20, h: 20 }, off: [50, 0] });
check("mqCopy, straight on: the red square copied 50 px right (the source left as it was)", at(dst, 70, 20).join() === "255,0,0,255" && at(dst, 20, 20).join() === "255,0,0,255" && at(dst, 90, 20).join() === "0,0,255,255" && cp.n >= 380 && cp.n <= 420, { a: at(dst, 70, 20), n: cp.n });
check("...its mask: 255 inside, 0 outside; the box round it", cp.mask[20 * W + 70] === 255 && cp.mask[20 * W + 100] === 0 && cp.box.x0 <= 60 && cp.box.x1 >= 80);
const d2 = src.slice(), c2 = V.mqCopy(d2, src, W, H, { pcs: P1, r: { u: 60, v: 10, w: 20, h: 20 }, off: [50, 0], opacity: 0.5, feather: 5 });
check("...Opacity 50 %: half way; Feather: the rim fades", near(at(d2, 70, 20)[0], 128, 2) && near(at(d2, 70, 20)[2], 128, 2) && c2.mask[20 * W + 61] < c2.mask[20 * W + 70]);

// a plane in perspective: the far side (right) is shorter
const per = V.planeOf([[10, 10], [190, 40], [190, 80], [10, 110]]), P2 = one(per);
const dS = V.rectBox(P2, { u: 10, v: 10, w: 30, h: 30 }, W, H), dF = V.rectBox(P2, { u: per.W - 40, v: 10, w: 30, h: 30 }, W, H);
check("perspective: the same rectangle further away covers less of the picture", (dF.y1 - dF.y0) < (dS.y1 - dS.y0) && (dF.x1 - dF.x0) < (dS.x1 - dS.x0), { dS, dF });
const ol = V.rectOutline(P2, { u: 10, v: 10, w: 30, h: 30 }, 8);
check("rectOutline: 4 × n points, each on the plane where its plane point is", ol.length === 32 && near(ol[0][0], V.toPic(per, 10, 10)[0], 1e-6) && near(ol[0][1], V.toPic(per, 10, 10)[1], 1e-6));
const hp = V.homeOfPic(P2, ...V.toPic(per, 50, 20));
check("homeOfPic: a picture point back to its plane point; off the plane -> null", near(hp[0], 50, 1e-6) && near(hp[1], 20, 1e-6) && V.homeOfPic(P2, 5, 5) === null);

// round a corner: A (left) and B (right) joined along x = 100
const A = { q: [[0, 0], [100, 0], [100, 100], [0, 100]] }, B = { q: [[100, 0], [190, 15], [190, 85], [100, 100]] };
const plA = V.planeOf(A.q), plB = V.planeOf(B.q), fAB = V.foldT(plA, plB, V.sharedEdge(A, B)), PF = V.piecesOf([{ pl: plA, f: (x) => x }, { pl: plB, f: fAB }]);
check("piecesOf: home + joined, fwd / back undo each other", PF.length === 2 && near(PF[1].back(PF[1].fwd([130, 40]))[0], 130, 1e-6) && near(PF[1].back(PF[1].fwd([130, 40]))[1], 40, 1e-6));
const pb = V.picOfHome(PF, [130, 50]);
check("picOfHome: a home point past A's edge lands ON B in the picture (unfolded round the corner)", pb && V.inQuad(B.q, pb[0], pb[1]) && pb[0] > 100, pb);
const rm = V.rectMask(PF, { u: 80, v: 30, w: 40, h: 40 }, W, H, 0);
let onA = 0, onB = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rm.mask[y * W + x] > 127) { if (x < 100) onA++; else onB++; }
check("rectMask: a marquee across the fold is on both planes", onA > 500 && onB > 300, { onA, onB });
const s3 = img((x, y) => (x >= 120 && x < 160 && y >= 30 && y < 70 ? [0, 200, 0, 255] : [90, 90, 90, 255])), d3 = s3.slice();
// the green patch on B: move it back onto A - its home rectangle is past the fold, the copy lands on A
const pg = V.homeOfPic(PF, 140, 50), cp3 = V.mqCopy(d3, s3, W, H, { pcs: PF, r: { u: pg[0] - 70, v: pg[1] - 8, w: 16, h: 16 }, off: [-62, 0] });
check("mqCopy round a corner: the source read on B, the copy put on A (in A's perspective)", cp3.n > 100 && at(d3, Math.round(V.toPic(plA, pg[0] - 62, pg[1])[0]), Math.round(V.toPic(plA, pg[0] - 62, pg[1])[1]))[1] === 200, { n: cp3.n, pg });

// Heal
const copy = img(() => [200, 40, 40, 255]), healed = img(() => [120, 120, 120, 255]), hm = new Uint8Array(W * H).fill(255);
const lum = V.healLum(copy, healed, hm, W, { x0: 0, y0: 0, x1: W, y1: H });
const Y = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
check("healLum: the copy's own colour (still red - R > G), the healed light", near(Y(at(lum, 5, 5)), 120, 1.5) && at(lum, 5, 5)[0] - at(lum, 5, 5)[1] === 160, at(lum, 5, 5));
const bg = img(() => [200, 200, 200, 255]), alone = img(() => [60, 60, 60, 255]), hmask = new Uint8Array(W * H);
for (let y = 40; y < 60; y++) for (let x = 40; x < 60; x++) hmask[y * W + x] = 255;
const ps = R.poisson(bg, alone, hmask, W, H, { iters: 300 });
check("Heal On (pcretouch poisson): a dark flat copy on a light wall takes the wall's light", at(ps, 50, 50)[0] > 180, at(ps, 50, 50));

const src2 = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcvanish.js"), "utf8");
check("⬚ Marquee is a mode on the bar, between Place and Stamp", /\["marquee", "⬚ Marquee"/.test(src2) && src2.indexOf('["marquee"') < src2.indexOf('["stamp"'));
check("drag = move, Alt+drag = copy, Ctrl+drag = fill from; a new rectangle is drawn on a plane", /const kind = e\.altKey \? "dup" : \(e\.ctrlKey \|\| e\.metaKey\) \? "fill" : "move"/.test(src2) && /V\.mq = \{ pl: p\.id, r: rectOf\(a, a\) \}/.test(src2));
check("a move fills where it was (content-aware inpaint) and Heal blends (poisson, Luminance) - with the waiting pill", /Rt\.inpaint\(F\.work/.test(src2) && /Rt\.poisson\(F\.work, pure, m/.test(src2) && /healLum\(pure, hd/.test(src2) && /root\.H3Busy\.heavy\(/.test(src2));
check("one undo step a drag (the stamp and the selection), Esc deselects, Feather / Opacity / Heal on the bar redo the last one", /V\.hist\.push\(\{ img: /.test(src2) && /else if \(h\.img\)/.test(src2) && /if \(V\.mq\) \{ V\.mq = null; V\.float = null;/.test(src2) && /if \(V\.float && !V\.drag\) mqRun\(true\)/.test(src2));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
