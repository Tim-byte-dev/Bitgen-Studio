#!/usr/bin/env node
/* bitGen Studio — 3.54.0: THE NEURAL SET (IMAGE-EDITOR-GAP Round 2 item 8): filters7.js (JPEG Clean-up, Photo Restoration,
 * Skin Smoothing), pcdepthblur.js (✨ Depth Blur), pcneural.js (✨ Colorize, ✨ Smart Portrait, Filter ▸ Neural), pcdepth.js
 * (the depth, one place). Tim (verbatim): "great, lets do the next round" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const F7 = require(path.join(X, "filters7.js")), DB = require(path.join(X, "pcdepthblur.js")), NN = require(path.join(X, "pcneural.js")), FX = require(path.join(X, "filters.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const pic = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, c = f(x, y); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } return d; };
const px = (d, w, x, y) => Array.from(d.slice((y * w + x) * 4, (y * w + x) * 4 + 3));

/* ---- JPEG Clean-up */
const w = 32, h = 16, blocks = pic(w, h, (x) => { const v = x < 8 ? 100 : x < 16 ? 106 : x < 24 ? 112 : 200; return [v, v, v]; });
const jc = F7.jpegClean(blocks, w, h, { strength: 80, block: "8", chroma: true }, { x: 0, y: 0 });
const stepB = Math.abs(px(blocks, w, 8, 4)[0] - px(blocks, w, 7, 4)[0]), stepA = Math.abs(px(jc, w, 8, 4)[0] - px(jc, w, 7, 4)[0]);
check("JPEG Clean-up: a block edge's small step (the compression's) is spread out", stepB === 6 && stepA <= 3, { stepB, stepA });
check("…a real edge (a big step) stays sharp", px(jc, w, 23, 4)[0] < 120 && px(jc, w, 24, 4)[0] > 190, [px(jc, w, 23, 4), px(jc, w, 24, 4)]);
const shifted = pic(w, h, (x) => { const v = x < 4 ? 100 : 106; return [v, v, v]; }), off = F7.deblock(Uint8ClampedArray.from(shifted), w, h, 8, 30, 1, 4, 0), on0 = F7.deblock(Uint8ClampedArray.from(shifted), w, h, 8, 30, 1, 0, 0);
check("deblock: the grid is the picture's, not the crop's (a crop starting at x 4 has a block edge at its x 4; from x 0 it has none there)", Math.abs(px(off, w, 4, 4)[0] - px(off, w, 3, 4)[0]) <= 3 && Math.abs(px(on0, w, 4, 4)[0] - px(on0, w, 3, 4)[0]) === 6);
check("Strength 0 = untouched", F7.jpegClean(blocks, w, h, { strength: 0 }, null).join() === blocks.join());
const sg = F7.sigmaFilter(pic(5, 1, (x) => [x === 2 ? 110 : 100, 100, 100]), 5, 1, 1, 15);
check("sigmaFilter: a small speck evened out, an edge (beyond the threshold) kept", sg[8] < 110 && F7.sigmaFilter(pic(4, 1, (x) => [x < 2 ? 0 : 200, 0, 0]), 4, 1, 1, 15)[4] === 0);

/* ---- Photo Restoration */
const dust = pic(24, 24, () => [120, 110, 100]); for (const [x, y] of [[5, 5], [12, 7], [13, 7], [14, 7]]) dust.set([250, 250, 250], (y * 24 + x) * 4);
const rs = F7.restore(dust, 24, 24, { dust: 60, fade: 0, grain: 0, sharpen: 0 });
check("Photo Restoration: dust specks and a thin scratch filled from round them", px(rs, 24, 5, 5)[0] < 140 && px(rs, 24, 13, 7)[0] < 140 && px(rs, 24, 18, 18).join() === "120,110,100", [px(rs, 24, 5, 5), px(rs, 24, 13, 7)]);
const faded = pic(20, 20, (x, y) => { const v = 90 + Math.round((x + y) * 2); return [v + 10, v, v - 8]; });
const ff = F7.restore(faded, 20, 20, { dust: 0, fade: 100, grain: 0, sharpen: 0 });
const span = (d) => { let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i + 1]); hi = Math.max(hi, d[i + 1]); } return hi - lo; };
check("…Fade: a washed-out photo stretched back to (near) the full range", span(faded) < 90 && span(ff) > 220, [span(faded), span(ff)]);
const grey = pic(10, 10, (x) => [60 + x * 10, 60 + x * 10, 60 + x * 10]), gr = F7.restore(grey, 10, 10, { fade: 100 });
check("…a grey photo stays grey (no colour invented)", (() => { for (let i = 0; i < gr.length; i += 4) if (Math.abs(gr[i] - gr[i + 2]) > 2) return false; return true; })());
check("levelsStretch: k 0 = nothing", F7.levelsStretch(Uint8ClampedArray.from(faded), 0).join() === faded.join());

/* ---- Skin Smoothing */
check("skinWeight: skin tones 1, grey / blue / green 0", F7.skinWeight(224, 172, 140) === 1 && F7.skinWeight(120, 80, 60) === 1 && F7.skinWeight(128, 128, 128) === 0 && F7.skinWeight(60, 120, 200) === 0 && F7.skinWeight(60, 160, 60) === 0);
const noisy = pic(16, 16, (x, y) => { const n = ((x * 7 + y * 13) % 5) * 4 - 8; return x < 8 ? [210 + n, 160 + n, 130 + n] : [80 + n, 120 + n, 200 + n]; });
const sk = F7.skinSmooth(noisy, 16, 16, { blur: 60, smoothness: 80, texture: 0 });
const spread = (d, x0, x1) => { let lo = 255, hi = 0; for (let y = 2; y < 14; y++) for (let x = x0; x < x1; x++) { const v = d[(y * 16 + x) * 4]; lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo; };
check("Skin Smoothing: the skin half smoothed, the blue half left as it was", spread(sk, 2, 6) < spread(noisy, 2, 6) - 6 && spread(sk, 10, 14) === spread(noisy, 10, 14), [spread(noisy, 2, 6), spread(sk, 2, 6), spread(sk, 10, 14)]);
check("the three filters: Filter ▸ Neural (group Filters, sub Neural) with their settings", F7.FILTERS7.map((f) => f.id + ":" + f.sub).join() === "jpegclean:Neural,restore:Neural,skinsmooth:Neural" && F7.FILTERS7.every((f) => f.group === "Filters" && f.params.length >= 3));
F7.register(FX);
check("register: into the editor's filter list once (FX.run works on them)", !!FX.byId("jpegclean") && FX.FILTERS.filter((f) => f.id === "restore").length === 1 && FX.run("skinsmooth", noisy, 16, 16, { blur: 40, smoothness: 50, texture: 25 }, {}).length === noisy.length);

/* ---- Depth Blur */
check("blurAmount: sharp inside the focal range; more the farther; near off = nothing nearer is blurred", DB.blurAmount(0.5, 0.5, 0.2, true) === 0 && DB.blurAmount(0.1, 0.5, 0.2, true) > DB.blurAmount(0.3, 0.5, 0.2, true) && DB.blurAmount(0.9, 0.5, 0.2, false) === 0 && DB.blurAmount(0.9, 0.5, 0.2, true) > 0);
const W = 40, H = 20, stripes = pic(W, H, (x) => (x % 2 ? [255, 255, 255] : [0, 0, 0])), Dm = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) Dm[y * W + x] = x < 20 ? 0.9 : 0.1;
const db = DB.depthBlur(stripes, W, H, Dm, { focus: 0.9, range: 0.1, maxR: 6, near: true });
const contrast = (d, x0, x1) => { let s = 0; for (let x = x0; x < x1; x++) s += Math.abs(d[(10 * W + x) * 4] - d[(10 * W + x + 1) * 4]); return s / (x1 - x0); };
check("depthBlur: the focused (near) half stays sharp, the far half is blurred", contrast(db, 2, 16) > 200 && contrast(db, 24, 38) < 40, [contrast(db, 2, 16), contrast(db, 24, 38)]);
check("depthBlur: Blur 0 = the picture as it was", DB.depthBlur(stripes, W, H, Dm, { focus: 0.5, range: 0.1, maxR: 0 }).join() === stripes.join());
check("focusAt / medianUnder: the depth where you click; the subject's median depth", Math.abs(DB.focusAt(Dm, W, H, 5, 5) - 0.9) < 1e-6 && Math.abs(DB.medianUnder(Dm, Uint8Array.from(Dm, (v) => (v < 0.5 ? 255 : 0))) - 0.1) < 1e-6 && DB.medianUnder(Dm, new Uint8Array(W * H)) === null);
const bb = DB.boxBlur(stripes, W, H, 2);
check("boxBlur: an even grey from fine stripes, the size kept", bb.length === stripes.length && Math.abs(bb[(10 * W + 20) * 4] - 128) < 20);

/* ---- Colorize, Smart Portrait */
check("colorizePrompt: natural colour, every detail kept; Period colours; your words last", /^Colorize this black and white photo with natural, realistic colours\. Keep every detail/.test(NN.colorizePrompt({})) && /muted colours of a colour photograph of its own time/.test(NN.colorizePrompt({ period: true })) && /only add colour\. Her dress is dark red\.$/.test(NN.colorizePrompt({ words: "Her dress is dark red" })));
check("portraitPrompt: all at 0 = nothing to do", NN.portraitPrompt({}) === "" && NN.portraitPrompt({ happy: 5 }) === "");
const pp = NN.portraitPrompt({ happy: 20, age: 40, turn: -80, light: 50 });
check("portraitPrompt: each slider in words, by its amount, the person kept", pp === "Make the person slightly smile, make the person look about 10 years older, turn the head very to the left, light the face more from the right. Keep the same person and identity, the same clothes, framing and background; a natural photograph.", pp);
check("amountWord: slightly / (plain) / very", NN.amountWord(20) === "slightly " && NN.amountWord(-50) === "" && NN.amountWord(90) === "very " && NN.amountWord(3) === "");

/* ---- the page */
const nn = read("ext/imageeditdock/pcneural.js"), dbs = read("ext/imageeditdock/pcdepthblur.js"), dp = read("ext/imageeditdock/pcdepth.js"), rl = read("ext/imageeditdock/pcrelight.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
check("✨ Colorize / ✨ Smart Portrait = an edit-model run (runAI edit, a new layer); no edit model = it says so", /mode: "edit", prompt, editStyle: editStyle\(\)/.test(nn) && /pick an edit model first/.test(nn) && /direct: true/.test(nn));
check("Filter ▸ Neural gets ✨ Colorize, ✨ Smart Portrait, ✨ Depth Blur after the three filters", /sub\.items\.push\(E\.ui\.sep, "neural\.colorize", "neural\.portrait", "neural\.depthblur"\)/.test(nn));
check("the depth in one place (pcdepth.js E.depth); ✨ Relight and ✨ Depth Blur both ask it", /E\.depth = \{ installed, ai:/.test(dp) && /E\.depth\.ai\(st\.flat/.test(rl) && /E\.depth\.ai\(st\.flat/.test(dbs) && !/api\/imageedit\/depth/.test(rl));
check("✨ Depth Blur: Apply = a 'Depth Blur' layer on top, one undo step; the pill first", /E\.makeLayer\("Depth Blur"/.test(dbs) && /E\.structOp\("✨ depth blur"/.test(dbs) && /E\.heavy\("✨ Depth blur"/.test(dbs));
check("ext.json: filters7 after filters6; pcdepth, pcdepthblur, pcneural after pcpeople; installed", ext.indexOf("filters7.js") === ext.indexOf("filters6.js") + 1 && ext.indexOf("pcdepth.js") === ext.indexOf("pcpeople.js") + 1 && ext.indexOf("pcneural.js") === ext.indexOf("pcdepthblur.js") + 1
  && /PCDepth\.install\(E\)/.test(ie) && /PCDepthBlur\.install\(E\)/.test(ie) && /PCNeural\.install\(E\)/.test(ie));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
