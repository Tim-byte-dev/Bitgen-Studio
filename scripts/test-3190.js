// 3.190.0 🎨 Repaint through the shot + 🌊 Fluid FX: lib/plateFill (cleanCarry / cleanFluid / fluidKeyFrame), the three
// LoRA add-ons (lib/hfLoraAddon.make), the catalog, lib/plateJobs' refusals, the routes, the timeline's pure halves
// (tlrepaint.js / tlfluid.js), the menu + ext.json wiring. Pure - no server.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log("FAIL", m); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

(async () => {
  const X = require("../lib/plateFill");
  let c = X.cleanCarry({});
  t(c.prompt === X.RIPPLE_PROMPT && c.short === 544 && c.seed === -1 && c.strength === 1.35 && c.steps === 8 && c.where === "frame", "carry defaults " + JSON.stringify(c));
  c = X.cleanCarry({ prompt: " golden\n hour ", where: "cut", strength: 9, seed: 7, short: 768 });
  t(c.prompt.endsWith(" golden hour") && c.where === "cut" && c.strength === 2 && c.seed === 7 && c.short === 768, "carry made safe");
  t([X.fluidKeyFrame("start", 121), X.fluidKeyFrame("middle", 121), X.fluidKeyFrame("end", 121), X.fluidKeyFrame("middle", 49)].join() === "0,57,120,25", "the key frames match plate_graph.fluid_key_frame");
  let f = X.cleanFluid({ width: 1024, height: 576, frames: 73, keys: [{ name: "../x/a.png", at: "start" }, { name: "b.exe", at: "end" }, { name: "c.png", at: "start" }], prompt: "" });
  t(f.width === 1024 && f.height === 576 && f.frames === 73 && f.keys.length === 1 && f.keys[0].name === "a.png" && f.keys[0].frame === 0 && f.prompt === "smoke plume", "fluid made safe " + JSON.stringify(f));
  f = X.cleanFluid({ width: 1000, height: 500, frames: 50 });
  t(f.width === 960 && f.height === 512 && f.frames === 121, "fluid sizes from the model card only");

  // the catalog + the add-ons
  const cat = JSON.parse(rd("lib", "modelCatalog.json")).models;
  const fl = cat.find((x) => x.id === "ainvfx_fluid");
  t(fl && fl.repo === "AInVFX/ainvfx-fluid" && fl.file === "ltx-2.5/ainvfx-fluid.safetensors" && fl.dest === "comfy/loras", "catalog: ainvfx-fluid");
  t(require("../lib/setupModels").destPath(fl, { comfyModels: "/c/models" }).replace(/\\/g, "/") === "/c/models/loras/ainvfx-fluid.safetensors", "it lands as loras/ainvfx-fluid.safetensors");
  t(cat.find((x) => x.id === "ltx_ripple"), "catalog: the Ripple LoRA");
  const A = require("../lib/addons");
  for (const id of ["plate", "repaint", "fluid"]) t((A.LIST || []).find((x) => x.id === id), "add-on " + id);
  const scan = (names) => ({ categories: { loras: { files: names.map((n) => ({ name: n, root: "/c/loras", size: 1 })) } } });
  const FA = require("../lib/fluidAddon"), RA = require("../lib/repaintAddon");
  t(FA.find(scan(["fx/ainvfx-fluid.safetensors"])).name === "fx/ainvfx-fluid.safetensors" && !FA.find(scan(["other.safetensors"])), "fluid add-on: find");
  t(RA.status(scan(["LTX25_Ripple_v11.safetensors"])).installed && !RA.status(scan(["ainvfx-fluid.safetensors"])).installed, "repaint add-on: status");
  let asked = null;
  const r = await FA.install(() => {}, { place: { models: "/c/models" }, find: () => null, python: "py", download: async (m) => { asked = m; return { ok: true }; } });
  t(r.ok && asked && asked.id === "ainvfx_fluid", "fluid add-on downloads its catalog entry");
  const r2 = await RA.install(() => {}, { place: { models: "/c/models" }, find: () => null, python: "py", download: async (m) => { asked = m; return { ok: true }; } });
  t(r2.ok && asked.id === "ltx_ripple", "repaint add-on downloads the Ripple LoRA");

  // the jobs refuse what they cannot do (before any file or ComfyUI)
  const PJ = require("../lib/plateJobs");
  let e = null; try { PJ.fluid({}); } catch (x) { e = x; }
  t(e && e.status === 400 && /keyframe/.test(e.message), "fluid: no keyframe refused");
  t(PJ.picture("../../etc/passwd") === null && PJ.picture("x.exe") === null, "pictures: names only, pictures only");
  const R = rd("routes", "scene.js");
  t(/app\.post\("\/api\/scene\/repaint"/.test(R) && /app\.post\("\/api\/scene\/fluid"/.test(R) && /require\("\.\.\/lib\/plateJobs"\)/.test(R), "the routes");
  t(!/plateJobs|repaint|fluid/i.test(rd("misc", "server.js")), "nothing in server.js");
  const ST = require("../lib/sceneTools");
  t(typeof ST.start === "function" && typeof ST.hashOf === "function" && typeof ST.nextId === "function", "sceneTools shares its runner");

  // the timeline
  const RP = require("../ext/timelinedock/tlrepaint.js");
  const clip = { name: "a.mp4", src: "video" };
  t(/paint frame 1/.test(RP.request(clip, RP.clean({}), [0, 4]).why), "repaint: frame 1 first");
  t(/cut out/.test(RP.request(clip, RP.clean({ frame1: "p.png", where: "cut" }), [0, 4]).why), "repaint: the cut-out first");
  let q = RP.request({ name: "a_paint0123456789.mp4", src: "video", repaint: { of: "a.mp4", file: "a_paint0123456789.mp4" }, cut: { file: "cut_a.webm", from: 1 } },
    RP.clean({ frame1: "p.png", where: "cut", prompt: "red car", seed: 3 }), [1, 5]);
  t(q.body && q.body.name === "a.mp4" && q.body.hole.name === "cut_a.webm" && q.body.hole.t0 === 1 && q.body.ltx.prompt === "red car" && q.body.ltx.seed === 3, "repaint: from the clip's own file, the cut-out as the hole");
  const FL = require("../ext/timelinedock/tlfluid.js");
  let ff = FL.clean({ kind: 3, width: 576, height: 1024, frames: 49, keys: { start: "k.png", end: "" } });
  t(ff.prompt === "fire, flames" && ff.width === 576 && ff.frames === 49, "fluid dialog: the kind fills the words");
  q = FL.request(ff);
  t(q.body && q.body.keys.length === 1 && q.body.keys[0].at === "start" && q.body.width === 576, "fluid dialog: the request");
  t(/keyframe/.test(FL.request(FL.clean({})).why), "fluid dialog: a keyframe first");
  t(FL.coverScale(960, 512, 1920, 1080) === 2.1094 && FL.KINDS.length === X.FLUID_KINDS.length && FL.SIZES.length === X.FLUID_SIZES.length, "cover scale + the same lists as the server");
  const ext = JSON.parse(rd("ext", "timelinedock", "ext.json")).scripts;
  t(ext.indexOf("tlrepaint.js") === ext.indexOf("tlvfill.js") + 1 && ext.indexOf("tlfluid.js") === ext.indexOf("tlvfill.js") + 2, "ext.json: after tlvfill.js");
  const CTX = rd("ext", "timelinedock", "tlctx.js");
  t(/id="?tlctxRepaint|"tlctxRepaint"/.test(CTX) && /"tlctxFluid"/.test(CTX) && /TlFluid\.open\(\)/.test(CTX), "the right-click menu");

  console.log(`test-3190: ${ok} ok, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
