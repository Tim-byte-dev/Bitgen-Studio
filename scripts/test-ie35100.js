#!/usr/bin/env node
/* bitGen Studio — 3.51.0: ✨ HARMONIZE (pcharmonize.js, IMAGE-EDITOR-GAP Round 2 item 6, first half) and THE WAITING PILL
 * FOR EVERY WAIT (static/busy.js workWords / jobWords / jobWait / heavy; index.html awaitJob; the editor's heavy()).
 * Tim (verbatim): "continue please and when working or waiting on system to complete a task show user animated waiting
 * icon so user doesn't think bitgen crashed" */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const H = require(path.join(X, "pcharmonize.js")), B = require(path.join(ROOT, "static", "busy.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/* ---- Harmonize maths: a bright blue sky over dark ground, an orange block standing on the ground */
const w = 80, h = 60, sc = new Uint8ClampedArray(w * h * 4), ob = new Uint8ClampedArray(w * h * 4), a = new Uint8Array(w * h);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const i = (y * w + x) * 4, sky = y < 34;
  sc[i] = sky ? 200 : 40; sc[i + 1] = sky ? 220 : 70; sc[i + 2] = sky ? 255 : 40; sc[i + 3] = 255;
  if (x >= 30 && x < 50 && y >= 18 && y < 48) { a[y * w + x] = 255; ob[i] = 250; ob[i + 1] = 160; ob[i + 2] = 60; ob[i + 3] = 255; }
}
const box = H.alphaBox(a, w, h);
check("alphaBox: the layer's pixels' box", box && box.x === 30 && box.y === 18 && box.w === 20 && box.h === 30, box);
const ring = H.ringBox(box, w, h);
check("ringBox: grown by 60 % (at least 32 px), kept inside the picture", ring.x === 0 && ring.y === 0 && ring.w === 80 && ring.h === 60, ring);
const d = H.lightDir(sc, w, h, box);
check("lightDir: the bright sky above = light from above (y < 0), clear (k > 0.4)", d.y < -0.8 && Math.abs(d.x) < 0.2 && d.k > 0.4, d);
const flat = new Uint8ClampedArray(w * h * 4).fill(128), df = H.lightDir(flat, w, h, box);
check("lightDir: an even scene = no direction found (k 0, the default from above-left)", df.k === 0 && df.y < 0, df);
const a90 = H.dirFromAngle(90), a0 = H.dirFromAngle(0);
check("dirFromAngle: 90° = from above, 0° = from the right", Math.abs(a90.y + 1) < 1e-9 && Math.abs(a0.x - 1) < 1e-9);
const sS = H.labStatsIn(sc, w, ring, null), oS = H.labStatsIn(ob, w, box, a);
check("labStatsIn: the scene is bluer (Lab b below 0) than the orange layer (b well above 0)", sS.mean[2] < 0 && oS.mean[2] > 40, { s: sS.mean, o: oS.mean });
const out = H.harmonizePixels(ob, a, w, h, box, sS, oS, d, H.DEFAULTS);
const P = (arr, x, y) => Array.from(arr.slice((y * w + x) * 4, (y * w + x) * 4 + 4));
const t = P(out, 40, 20), bo = P(out, 40, 46);
check("harmonizePixels: cooler than it was (more blue, less red)", t[2] > 60 + 25 && t[0] < 250, t);
check("…and lit from above: the top brighter than the bottom; alpha kept; pixels outside the layer untouched", t[0] + t[1] + t[2] > bo[0] + bo[1] + bo[2] + 15 && t[3] === 255 && P(out, 5, 5).join() === P(ob, 5, 5).join(), { t, bo });
const none = H.harmonizePixels(ob, a, w, h, box, sS, oS, d, Object.assign({}, H.DEFAULTS, { amount: 0 }));
check("Amount 0 = the layer as it was", none.join() === ob.join());
const noLight = H.harmonizePixels(ob, a, w, h, box, sS, oS, d, Object.assign({}, H.DEFAULTS, { light: 0, shading: 0 })), nl = P(noLight, 40, 20), ol = P(ob, 40, 20);
check("Light 0 + Shading 0 = only the colour moves (the lightness stays near the original)", Math.abs((nl[0] * 0.3 + nl[1] * 0.59 + nl[2] * 0.11) - (ol[0] * 0.3 + ol[1] * 0.59 + ol[2] * 0.11)) < 22 && nl[2] > ol[2], { nl, ol });
const sm = H.shadowMask(a, w, h, box, d, H.DEFAULTS);
let below = 0, above = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (sm[y * w + x] > 60) { if (y >= 44) below++; else if (y < 18) above++; }
check("shadowMask: on the ground at the foot (the contact patch dark), nothing up in the sky", below > 40 && above === 0 && sm[47 * w + 40] > 150, { below, above, foot: sm[47 * w + 40] });
const fromLeft = H.shadowMask(a, w, h, box, H.dirFromAngle(180), Object.assign({}, H.DEFAULTS, { sLength: 100 })), fromRight = H.shadowMask(a, w, h, box, H.dirFromAngle(0), Object.assign({}, H.DEFAULTS, { sLength: 100 }));
const side = (m) => { let l = 0, r = 0; for (let y = 30; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x] > 40) { if (x < 30) l++; else if (x >= 50) r++; } return { l, r }; };
const sl = side(fromLeft), sr = side(fromRight);
check("the shadow is thrown AWAY from the light (light from the left → shadow to the right, and the other way)", sl.r > sl.l && sr.l > sr.r, { sl, sr });
const bl = H.blurF(Float32Array.from([0, 0, 0, 10, 0, 0, 0]), 7, 1, 1);
check("blurF: a box blur that keeps the sum near", Math.abs(bl.reduce((s, v) => s + v, 0) - 10) < 2.5 && bl[3] < 10 && bl[2] > 0);

/* ---- the page */
const src = read("ext/imageeditdock/pcharmonize.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts;
check("Layer ▸ ✨ Harmonize… (after Remove Background), in the layer's right-click menu, a Properties button", /addCmd\("layer\.harmonize", "✨ Harmonize…"/.test(src) && /\["Layer", "layer\.removebg"\]/.test(src) && /layerCtxItems/.test(src) && /id="ppHarmBtn"/.test(src));
check("Apply = one undo step: a 'Shadow' layer (Multiply) above the original, the result above it, the original hidden (or replaced)", /E\.structOp\("✨ harmonize"/.test(src) && /Sh\.blend = "multiply"/.test(src) && /L\.visible = false/.test(src) && /filter\(\(x\) => x !== L\)/.test(src));
check("☐ ✨ AI pass = a Refine at 30 % over the layer and its edge (runAI with a mask)", /E\.runAI\(\{ mode: "refine", strength: 30, mask: aiMask/.test(src));
check("ext.json (after pcremove) + installed", ext.indexOf("pcharmonize.js") === ext.indexOf("pcremove.js") + 1 && /PCHarmonize\.install\(E\)/.test(ie));

/* ---- the waiting pill */
check("workWords: a call that DOES something gets words (segment → Finding it in the picture, aiedit → Sending to the AI, LLM → Thinking, else Working)",
  B.workWords("POST", "/api/segment") === "Finding it in the picture" && B.workWords("POST", "/api/aiedit") === "Sending to the AI" && B.workWords("POST", "/api/llm/chat") === "Thinking" && B.workWords("POST", "/api/whatever") === "Working");
check("workWords: reads, polls, status, cancel and non-API calls never", B.workWords("GET", "/api/segment") === "" && B.workWords("POST", "/api/jobs/1/cancel") === "" && B.workWords("POST", "/api/status") === "" && B.workWords("POST", "/static/x") === "" && B.workWords("PUT", "/api/save/x") === "Saving");
check("jobWords: queued / running with its step / several = one line", B.jobWords([{ status: "queued" }]) === "Waiting in the queue" && B.jobWords([{ status: "running", progress: { step: 3, total: 20 } }]) === "Rendering · step 3 of 20"
  && B.jobWords([{ status: "running", progress: { step: 0, total: 0 } }, { status: "queued" }]) === "Rendering 2 jobs · loading the models" && B.jobWords([]) === "");
const bs = read("static/busy.js"), idx = read("static/index.html");
check("busy.js: a slow call that does something shows the pill after SLOW ms; jobWait / jobTick / jobEnd share ONE pill; heavy paints the pill first", /SLOW = 900/.test(bs) && /begin\(w, slow \? \{ delay: SLOW \} : null\)/.test(bs) && /function jobWait\(id\)/.test(bs) && /function heavy\(words, fn\)/.test(bs) && /raf\(function \(\) \{ raf\(/.test(bs));
check("…the ring turns on the compositor (keeps going while the page works)", /h3ring\{[^}]*will-change:transform/.test(bs));
check("index.html awaitJob: every job waited on shows the pill (jobWait → jobTick each poll → jobEnd in finally)", /const B = window\.H3Busy && H3Busy\.jobWait \? H3Busy : null, tok = B \? B\.jobWait\(id\) : null;/.test(idx) && /if \(B && tok\) B\.jobTick\(tok, j\);/.test(idx) && /\} finally \{ if \(B && tok\) B\.jobEnd\(tok\); \}/.test(idx));
check("the editor: heavy() over 1.2 MP (filters' OK, ✨ Harmonize, 🩹 Remove ⚡ Quick); ⏫ Upscale's wait shows the pill", /const HEAVY_PX = 1\.2e6;/.test(ie) && /heavy\("Applying " \+ f\.name/.test(ie) && /E\.heavy\("✨ Harmonizing"/.test(src)
  && /E\.heavy\("🩹 Removing"/.test(read("ext/imageeditdock/pcremove.js")) && /B\.jobWait\(j\.id\)/.test(read("ext/imageeditdock/pcexportplus.js")));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
