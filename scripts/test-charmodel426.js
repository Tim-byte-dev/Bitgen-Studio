#!/usr/bin/env node
/* bitGen Studio — 3.426.0 unit tests: 🎨 A CHARACTER'S OWN MODEL. Tim (16 Dec, verbatim): "can we add a checkpoint and style(to choose
 * the right family of models) to the character as well so we don't have to remember which one worked best for the model?"
 * lib/characterModel.js (pure clean / choose; read / save; forRequest against real styles; fit), routes/characterModel.js, the hooks in
 * routes/index.js (/api/genimage, /api/generate), lib/characterPortrait.js plan, static/charselfie.js, static/charmind.js. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const CM = require(path.join(ROOT, "lib", "characterModel.js"));

// ---------- pure ----------
const c = CM.clean({ image_style: "  sdxl1 ", image_model: "\\SDXL\\juggernaut.safetensors", video_style: "h3", note: "cfg 4\nsteps 30", junk: 1 });
check("clean: trimmed, \\ -> /, one line, only the four fields", c.image_style === "sdxl1" && c.image_model === "SDXL/juggernaut.safetensors" && c.note === "cfg 4 steps 30" && ["image_style", "image_model", "video_style", "note"].every((k) => k in c), c);   // 3.430.0: + use, CFG / steps
check("clean: a model path with .. is dropped", CM.clean({ image_model: "../../x.safetensors" }).image_model === "");
const has = (id) => ["sdxl1", "h3"].includes(id);
const ci = CM.choose({ image_style: "sdxl1", image_model: "SDXL/j.safetensors", video_style: "h3" }, "image", has);
check("choose (pictures): their style + checkpoint, a note for the log", ci.style_id === "sdxl1" && ci.model === "SDXL/j.safetensors" && /🎨 their picture style, their checkpoint SDXL\/j\.safetensors/.test(ci.note), ci);
const cv = CM.choose({ image_style: "sdxl1", image_model: "SDXL/j.safetensors", video_style: "h3" }, "video", has);
check("choose (videos): their video style, no picture checkpoint", cv.style_id === "h3" && cv.model === "" && /their video style/.test(cv.note), cv);
const cg = CM.choose({ image_style: "deleted1" }, "image", has);
check("choose: a style that is gone is left out - the note says the prompt docker's is used", cg.style_id === "" && /"deleted1" is gone - the prompt docker's is used/.test(cg.note), cg);
check("choose: nothing set = nothing changes", (() => { const z = CM.choose({}, "image", has); return z.style_id === "" && z.model === "" && z.note === ""; })());

(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), S = require(path.join(ROOT, "lib", "styles.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const NAME = "Model426 Ann";
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
    const dir = M.mindDir(NAME);
    check("read: no file = all blank", JSON.stringify(CM.read(dir)) === JSON.stringify(CM.clean({})));
    const imgs = S.read(core.STYLES_DIR, "image").filter((s) => !s.chain && !s.swap), vids = S.read(core.STYLES_DIR, "video").filter((s) => !s.chain && !s.swap);
    const L = CM.styleLists();
    check("styleLists: the picture and video styles there are, with their family", L.image.length === imgs.length && L.video.length === vids.length && L.image.length > 0 && L.image.every((x) => x.id && x.name) && L.image.some((x) => x.family), [L.image.length, imgs.length, L.video.length, vids.length, L.image.slice(0, 3)]);
    const im = imgs[0], vd = vids[0];
    CM.save(dir, { image_style: im.id, image_model: "x/mine.safetensors" });
    CM.save(dir, { video_style: vd ? vd.id : "" });
    const m = CM.read(dir);
    check("save: merges (the video style kept the picture ones)", m.image_style === im.id && m.image_model === "x/mine.safetensors" && m.video_style === (vd ? vd.id : ""), m);
    const fr = CM.forRequest(NAME, "image"), fv = CM.forRequest(NAME, "video");
    check("forRequest: their picture style + checkpoint; their video style (real styles)", fr.style_id === im.id && fr.model === "x/mine.safetensors" && (!vd || fv.style_id === vd.id), [fr, fv]);
    check("styleOf: a picture style is not a video style", !!CM.styleOf(im.id, "image") && !CM.styleOf(im.id, "video"));
    const f = CM.fit(m);
    check("fit: the family of their style; ok / why from modelFit", typeof f.family === "string" && typeof f.ok === "boolean", f);
    // the route
    const H = {}; require(path.join(ROOT, "routes", "characterModel.js")).mount({ get: (p, ...fn) => { H["GET " + p] = fn[fn.length - 1]; }, post: (p, ...fn) => { H["POST " + p] = fn[fn.length - 1]; } });
    const call = (k, req) => new Promise((res) => H[k](req, { status(cd) { this.c = cd; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); } }));
    const g = await call("GET /api/characters/model", { query: { name: NAME } });
    const p2 = await call("POST /api/characters/model", { body: { name: NAME, image_model: "", note: "cfg 4" } });
    const g0 = await call("GET /api/characters/model", { query: { name: "Model426 Nobody" } });
    check("routes: GET {model, styles, fit}; POST saves (a blank checkpoint = the style's); unknown 404", g.model.image_style === im.id && g.styles.image.length && g.fit && p2.model.image_model === "" && p2.model.note === "cfg 4" && p2.model.image_style === im.id && g0.code === 404, [g.model, p2.model, g0.code]);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  // ---------- where it is used ----------
  const IX = rd("routes", "index.js");
  check("/api/genimage: a character's shot takes their style + checkpoint (over Basic Settings' and the model manager's) before the style is looked up; the log says so",
    /if \(cm\.style_id \|\| cm\.model\) \{ delete b\.model; delete b\.mm_override; \} if \(cm\.style_id\) b\.style_id = cm\.style_id; if \(cm\.model\) b\.model = cm\.model;/.test(IX)   /* 3.430.0: + Override first, CFG / steps */
    && /forRequest\(String\(b\.character\)\.slice\(0, 120\), "image"\)[\s\S]{0,1200}\n    const style = styles\.byId\(core\.STYLES_DIR, String\(b\.style_id \|\| ""\)\);\n    if \(!style\) return res\.status\(400\)\.json\(\{\n      error: "pick an image style first/.test(IX) && /\[charModelNote, overrideNote\]\.filter\(Boolean\)/.test(IX));
  check("/api/generate: a character's 🎥 📹 takes their video style (f.video_style_id), logged [character]", /forRequest\(String\(f\.character\)\.slice\(0, 120\), "video"\)[\s\S]{0,900}if \(cm\.style_id\) f\.video_style_id = cm\.style_id;/.test(IX)   /* 3.455.1: + the Override rule before it (test-ovr4551) */ && /job\.log\.push\("\[character\] " \+ charModelNote\)/.test(IX) && /require\("\.\/characterModel"\)\.mount\(app\)/.test(IX));
  check("the portrait: their picture style first; its render is a character render (their checkpoint + LoRAs)", /mm = CM\.read\(require\("\.\/characterMind"\)\.mindDir\(p\.name, project\)\); own = mm\.use \? mm\.image_style : ""/.test(rd("lib", "characterPortrait.js")) && /batch: 1, character: name \}/.test(rd("static", "charselfie.js")));
  const CJ = rd("static", "charmind.js");
  check("the editor: 🧬 Model & LoRAs ▸ 🎨 Their model - picture style, checkpoint, video style, notes, ⤓ Use what is set now", /loras: "🧬 Model & LoRAs"/.test(CJ) && /<b>🎨 Their model<\/b>/.test(CJ) && /class="mmimg"/.test(CJ) && /class="mmck"/.test(CJ) && /class="mmvid"/.test(CJ) && /⤓ Use what is set now/.test(CJ) && /v\("styleSel"\), vid = v\("videoStyleSel"\), ck = v\("imgCkpt"\)/.test(CJ));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
