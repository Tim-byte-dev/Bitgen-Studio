#!/usr/bin/env node
/* bitGen Studio — 3.48.0: IMAGE-EDITOR-GAP Round 1 item 4 - 🧹 Layer Cleanup (pccleanup.js + lib/imageEditAi.js nameLayers),
 * ☁ Sky Replacement (pcsky.js), ⏫ Upscale in the editor + 🔏 Content Credentials on exported pictures (pcexportplus.js,
 * lib/imageEditAi.js signImage, routes/imageEditAi.js). Tim (verbatim): "Please continue with the photoshop catchup." */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const AI = require(path.join(ROOT, "lib", "imageEditAi.js")), CL = require(path.join(X, "pccleanup.js")), SK = require(path.join(X, "pcsky.js")), XP = require(path.join(X, "pcexportplus.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
(async () => {
  // ---- 🧹 Layer Cleanup
  check("isDefaultName: the names the editor gives (Layer 3, Layer 1 copy 2, Shape 2, Group 4, Untitled …), not yours",
    ["Layer", "Layer 3", "Layer 1 copy", "Layer 1 copy 2", "Red copy", "Text", "Shape 2", "Group 4", "Untitled-1", "Pasted layer 2", "Rectangle 3"].every(CL.isDefaultName) && !["Sky", "Logo", "Woman", "Layer of fog", "Background"].some(CL.isDefaultName));
  const d = new Uint8ClampedArray(10 * 6 * 4); d[(2 * 10 + 3) * 4 + 3] = 255; d[(4 * 10 + 7) * 4 + 3] = 200;
  check("alphaBox: round what is on the layer; null when empty", JSON.stringify(CL.alphaBox(d, 10, 6)) === JSON.stringify({ x: 3, y: 2, w: 5, h: 3 }) && CL.alphaBox(new Uint8ClampedArray(40), 10, 1) === null);
  check("textName: the first line, at most 30 letters", CL.textName("\n  Summer Sale  \nsecond") === "Summer Sale" && CL.textName("x".repeat(40)).length === 30 && CL.textName("x".repeat(40)).endsWith("…"));
  const Ls = [{ id: 1, type: "pixel", e: false }, { id: 2, type: "pixel", e: true }, { id: 3, type: "text", text: { str: "  " } }, { id: 4, type: "group" }, { id: 5, type: "pixel", parent: 4, e: true }, { id: 6, type: "group" }, { id: 7, type: "text", parent: 6, text: { str: "Hi" } }, { id: 8, type: "adjust" }];
  const gone = CL.emptyIds(Ls, (L) => !L.e).sort();
  check("emptyIds: empty pixel layers, wordless text, then the groups left empty (not a group with something in it, never an adjustment)", JSON.stringify(gone) === "[2,3,4,5]", gone);
  // names by the vision model
  const png = "data:image/png;base64," + Buffer.from("\x89PNG fake").toString("base64");
  check("parseDataUrl: PNG / JPEG / WebP pictures only", AI.parseDataUrl(png).ext === "png" && AI.parseDataUrl("data:image/jpeg;base64,AAAA").ext === "jpg" && AI.parseDataUrl("data:text/html;base64,AAAA") === null && AI.parseDataUrl("nope") === null);
  check("cleanName: 2-4 words, no quotes / full stop / 'a picture of', capitalised",
    AI.cleanName('"A picture of a red car parked outside."') === "Red car parked outside" && AI.cleanName("Name: sky") === "Sky" && AI.cleanName("This is a woman in a blue dress standing") === "Woman in a blue" && AI.cleanName("") === "" && AI.cleanName("**Logo text**\nmore") === "Logo text");
  let asked = null;
  const named = await AI.nameLayers([{ id: 7, data: png }, { id: "x", data: "bad" }, { id: 9, data: png }], async (files) => { asked = files; return ["The sky.", "A red car"]; });
  check("nameLayers: one vision question per good picture (the layer-name prompt, a short answer), names back by id", JSON.stringify(named) === JSON.stringify([{ id: "7", name: "The sky" }, { id: "9", name: "Red car" }]) && asked.length === 2 && asked[0].prompt === AI.NAME_PROMPT && asked[0].max_tokens <= 60, { named, n: asked && asked.length });
  let threw = false; try { await AI.nameLayers([], async () => []); } catch (e) { threw = e.status === 400; }
  check("nameLayers: nothing to name = a 400", threw);

  // ---- 🔏 Content Credentials
  const m = AI.imageManifest({ version: "3.48.0", ai: true, title: "a.png", edited: true }), acts = m.assertions[0].data.actions;
  check("imageManifest: created by bitGen Studio, edited, AI-made (composite) when ticked; no AI = no source type", acts[0].action === "c2pa.created" && /compositeWithTrainedAlgorithmicMedia/.test(acts[0].digitalSourceType) && acts[1].action === "c2pa.edited" && m.title === "a.png" && !AI.imageManifest({ version: "1", ai: false }).assertions[0].data.actions[0].digitalSourceType);
  const tdir = fs.mkdtempSync(path.join(os.tmpdir(), "c2pa_t_")); fs.mkdirSync(path.join(tdir, "sample")); fs.writeFileSync(path.join(tdir, "sample", "es256_certs.pem"), "C"); fs.writeFileSync(path.join(tdir, "sample", "es256_private.key"), "K");
  let call = null;
  const sg = await AI.signImage(Buffer.from("PNGDATA"), "png", { ai: true, title: "t.png" }, { exe: "/bin/c2patool", dir: tdir, version: "3.48.0", run: async (cmd, args) => {
    call = { cmd, args, man: JSON.parse(fs.readFileSync(args[2], "utf8")), src: fs.readFileSync(args[0], "utf8") }; fs.writeFileSync(args[4], "SIGNED:" + call.src); return { code: 0, msg: "" }; } });
  check("signImage: c2patool <in> -m <manifest> -o <out> -f with the test certificate; the signed bytes come back; the temp folder is gone",
    call.cmd === "/bin/c2patool" && call.args[1] === "-m" && call.args[3] === "-o" && call.args[5] === "-f" && call.man.alg === "es256" && /es256_certs\.pem$/.test(call.man.sign_cert) && call.src === "PNGDATA" && sg.buffer.toString() === "SIGNED:PNGDATA" && sg.test === true && !fs.existsSync(path.dirname(call.args[0])), call && call.man);
  const err = async (f) => { try { await f(); return null; } catch (e) { return e; } };
  const e1 = await err(() => AI.signImage(Buffer.from("x"), "png", {}, { exe: null })), e2 = await err(() => AI.signImage(Buffer.from("x"), "gif", {}, { exe: "/x", dir: tdir })), e3 = await err(() => AI.signImage(Buffer.from("x"), "png", {}, { exe: "/x", dir: tdir, run: async () => ({ code: 1, msg: "boom" }) }));
  check("signImage: no C2PA Tool = 409 (Settings ▸ Add-ons); GIF refused; a failed run = 500 with its message", e1 && e1.status === 409 && /Add-ons/.test(e1.message) && e2 && e2.status === 400 && e3 && e3.status === 500 && /boom/.test(e3.message));
  fs.rmSync(tdir, { recursive: true, force: true });

  // ---- ☁ Sky Replacement
  check("the built-in skies", SK.SKIES.map((s) => s[0]).join() === "blue,clouds,sunset,golden,dusk,overcast,night");
  const W = 80, H = 40, b = SK.skyPixels("blue", W, H, 7), c = SK.skyPixels("clouds", W, H, 7), s = SK.skyPixels("sunset", W, H, 7);
  const px = (a, x, y) => Array.from(a.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
  check("skyPixels: opaque, darker blue at the top than at the horizon; sunset warm at the horizon; clouds vary; the same every time",
    px(b, 10, 0)[3] === 255 && px(b, 10, 0)[2] > px(b, 10, 0)[0] && px(b, 10, 0)[0] < px(b, 10, H - 1)[0] && px(s, 10, H - 1)[0] > px(s, 10, H - 1)[2] && c.join() !== b.join() && c.join() === SK.skyPixels("clouds", W, H, 7).join());
  const mk = new Uint8ClampedArray(W * H); for (let y = 0; y < 15; y++) for (let x = 0; x < W; x++) mk[y * W + x] = 255;
  check("skyline: the row under the lowest sky", SK.skyline(mk, W, H) === 15 && SK.skyline(new Uint8ClampedArray(W * H), W, H) === 0);
  const rowOf = (m2) => { let r = 0; for (let y = 0; y < H; y++) if (m2[y * W + 40] > 127) r = y + 1; return r; };
  const grow = SK.softMask(mk, W, H, 6, 0), shrink = SK.softMask(mk, W, H, -6, 0), soft = SK.softMask(mk, W, H, 0, 10);
  check("softMask: Shift edge + grows the sky, − shrinks it; Fade softens the skyline (grey values there)", rowOf(grow) > 16 && rowOf(shrink) < 14 && soft[15 * W + 40] > 0 && soft[15 * W + 40] < 255 && soft[2 * W + 40] === 255, [rowOf(grow), rowOf(shrink), soft[15 * W + 40]]);
  check("blurU8 radius 0 = the same; a flat mask stays flat", SK.blurU8(mk, W, H, 0).join() === mk.join() && SK.blurU8(new Uint8ClampedArray(W * H).fill(200), W, H, 4).every((v) => Math.abs(v - 200) <= 1));
  const t0 = new Uint8ClampedArray([100, 100, 100, 255]), t1 = SK.tone(Uint8ClampedArray.from(t0), 50, 0), t2 = SK.tone(Uint8ClampedArray.from(t0), 0, 100);
  check("tone: brightness + lighter; temperature + warmer (more red, less blue)", t1[0] === 150 && t2[0] > 100 && t2[2] < 100);
  check("avgColor: the mean where the mask is over half", SK.avgColor(new Uint8ClampedArray([200, 0, 0, 255, 0, 0, 200, 255]), [255, 0]).join() === "200,0,0");
  const cr = SK.coverRect(400, 100, 200, 80, 100), cr2 = SK.coverRect(400, 100, 200, 80, 200);
  check("coverRect: the sky picture covers the sky area, its bottom on the skyline; Scale enlarges it", cr.h >= 80 && cr.w >= 200 && Math.abs(cr.y + cr.h - 80) < 1e-9 && cr2.w === cr.w * 2);

  // ---- ⏫ / 🔏 helpers
  check("stemOf / exportName / jobEnded", XP.stemOf("My photo.jpeg") === "My photo" && XP.exportName("a.png", "jpeg") === "a_cc.jpg" && XP.exportName("", "png") === "picture_cc.png" && !XP.jobEnded("running") && !XP.jobEnded("queued") && XP.jobEnded("done") && XP.jobEnded("failed"));

  // ---- the wiring
  const rIdx = read("routes/index.js"), rt = read("routes/imageEditAi.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts, ie = read("ext/imageeditdock/imageedit.js"), pan = read("static/imgupscalepanel.js"), srv = read("misc/server.js");
  check("routes: /api/imageedit/layernames + /api/imageedit/c2pa, mounted from routes/index.js BEFORE the 100 KB json parser (not server.js)",
    /app\.post\("\/api\/imageedit\/layernames", express\.json\(\{ limit: "120mb" \}\)/.test(rt) && /app\.post\("\/api\/imageedit\/c2pa", express\.raw/.test(rt) && rIdx.indexOf('require("./imageEditAi").mount(app)') > 0 && rIdx.indexOf('require("./imageEditAi").mount(app)') < rIdx.indexOf("app.use(express.json())") && !/imageEditAi/.test(srv));
  check("ext.json: pccleanup, pcsky, pcexportplus after pctextplus, before imageedit.js; installed", ext.indexOf("pccleanup.js") === ext.indexOf("pctextplus.js") + 1 && ext.indexOf("pcexportplus.js") === ext.indexOf("pcsky.js") + 1 && ext.indexOf("pcexportplus.js") < ext.indexOf("imageedit.js") && ["PCCleanup", "PCSky", "PCExportPlus"].every((n) => ie.includes(n + ".install(E)")));
  check("the commands: Layer ▸ 🧹 Layer Cleanup, Edit ▸ ☁ Sky Replacement, Image ▸ ⏫ Upscale, File ▸ 🔏 Export with Content Credentials",
    /addCmd\("layer\.cleanup"/.test(read("ext/imageeditdock/pccleanup.js")) && /addCmd\("edit\.sky"/.test(read("ext/imageeditdock/pcsky.js")) && /addCmd\("image\.upscale"/.test(read("ext/imageeditdock/pcexportplus.js")) && /addCmd\("file\.exportcc"/.test(read("ext/imageeditdock/pcexportplus.js")));
  check("the ⏫ panel tells its caller the queued job (onQueued) - the editor opens the result when the job is done", /cur\.onQueued\(j\)/.test(pan) && /"\/outputs\/" \+ encodeURIComponent\(j\.output\)/.test(read("ext/imageeditdock/pcexportplus.js")));
  check("Sky Replacement = one undo step (structOp), the Sky layer with the skyline as its LAYER MASK + a Photo Filter masked to the foreground", /E\.structOp\("☁ sky replacement"/.test(read("ext/imageeditdock/pcsky.js")) && /sky\.mask = maskCanvas\(b\.mask, false\)/.test(read("ext/imageeditdock/pcsky.js")) && /lit\.mask = maskCanvas\(b\.mask, true\)/.test(read("ext/imageeditdock/pcsky.js")));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
