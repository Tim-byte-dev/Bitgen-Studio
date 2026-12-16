#!/usr/bin/env node
/* bitGen Studio — 3.409.0 🎥 NEW ANGLE (the H3 CrossView-Warp LoRA): the pure parts.
 * Tim (verbatim): "great please add it and add a visual aid to show camera movements".
 *   lib/crossView.js (clean, zone, frames, PRESETS), ext/timelinedock/tlangle.js (the dialog's map maths, request),
 *   comfy_workflows/h3_crossview_warp.json (the node
 *   names and inputs ComfyUI's schemas and the CrossViewWarp source define), the add-on, the catalog, the pack list,
 *   the route mount (never server.js). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const CV = require(path.join(ROOT, "lib", "crossView.js"));
const A = require(path.join(ROOT, "ext", "timelinedock", "tlangle.js"));

// H3's length
check("frames: 17k + 5, 56..141 (2.3 to 5.9 s), 0 = too short", CV.frames(5.2) === 124 && CV.frames(10) === 141 && CV.frames(2) === 0 && CV.frames(2.4) === 56 && CV.frames(3.1) === 73,
  [CV.frames(5.2), CV.frames(10), CV.frames(2), CV.frames(2.4), CV.frames(3.1)]);
check("the dialog counts frames the same way", [1, 2.4, 3.1, 5.2, 9].every((s) => A.frames(s) === CV.frames(s)));
// coverage
check("zone: ±45 checked, ±90 trained, past 90 invented; below -20 weak",
  CV.zone(45, 0).az === "checked" && CV.zone(-60, 0).az === "trained" && CV.zone(120, 0).az === "invented" && CV.zone(0, -25).el === "weak" && CV.zone(0, -20).el === "ok"
  && JSON.stringify(A.zone(-100, -30)) === JSON.stringify(CV.zone(-100, -30)));
// clean
const c1 = CV.clean({ move: "move", start: { az: 500 }, end: { az: -45, el: 99, dist: 9 }, interp: "bogus", quality: "x", short: 999, seed: "-4", hfov: 5, pivot_z: 0, strength: 9 });
check("clean clamps everything to the node's ranges", c1.move === "move" && c1.start.az === 180 && c1.end.el === 90 && c1.end.dist === 3 && c1.interp === "ease_in_out"
  && c1.quality === "fast" && c1.short === 544 && c1.seed === -1 && c1.hfov === 20 && c1.pivot_z === 0.05 && c1.strength === 1.5, c1);
check("clean: lens 0 = MoGe's guess, kept; a blank lens = 50", CV.clean({ hfov: 0 }).hfov === 0 && CV.clean({ hfov: "" }).hfov === 50 && A.clean({ hfov: 0 }).hfov === 0);
check("the dialog's clean keeps the same settings as the server's", ["move", "interp", "quality", "short", "seed", "hfov", "pivot_z", "strength", "prompt"].every((k) => JSON.stringify(A.clean({ move: "move", seed: 7, short: 640, hfov: 70, prompt: " a  b " })[k]) === JSON.stringify(CV.clean({ move: "move", seed: 7, short: 640, hfov: 70, prompt: " a  b " })[k])));
// presets
check("8 camera moves, the same on both sides, every end inside the trained range", CV.PRESETS.length === 8 && JSON.stringify(CV.PRESETS) === JSON.stringify(A.PRESETS)
  && CV.PRESETS.every((p) => CV.zone(p.end.az, p.end.el).az !== "invented" && CV.zone(p.end.az, p.end.el).el === "ok"));
// the map maths
const R = 78;
const t0 = A.topXY({ az: 0, el: 0, dist: 1 }, R), t90 = A.topXY({ az: 90, el: 0, dist: 1 }, R), tl = A.topXY({ az: -45, el: 0, dist: 1 }, R);
check("from above: the source camera straight below the subject, +azimuth to the right, -azimuth to the left",
  Math.abs(t0.x) < 1e-6 && Math.abs(t0.y - R) < 1e-6 && Math.abs(t90.x - R) < 1e-6 && tl.x < 0 && tl.y > 0, [t0, t90, tl]);
const s30 = A.sideXY({ az: 0, el: 30, dist: 1 }, R), sm = A.sideXY({ az: 0, el: -30, dist: 1 }, R);
check("from the side: the source camera to the left, +elevation above (screen up)", s30.x < 0 && s30.y < 0 && sm.y > 0, [s30, sm]);
const back = A.fromTop(A.topXY({ az: -60, el: 0, dist: 1.3 }, R).x, A.topXY({ az: -60, el: 0, dist: 1.3 }, R).y, R, 0);
check("a drag from above reads back the azimuth and distance", Math.abs(back.az + 60) < 0.11 && Math.abs(back.dist - 1.3) < 0.011, back);
check("a drag from the side reads back the elevation (either side of the subject)", A.fromSide(-50, -50).el === 45 && A.fromSide(50, 50).el === -45);
check("the map draws far cameras at 1.6 at most (they stay on the drawing)", Math.abs(A.topXY({ az: 0, el: 0, dist: 3 }, R).y - 1.6 * R) < 1e-6);
// the move preview
const m = A.poseAt({ az: 0, el: 0, dist: 1 }, { az: 40, el: 20, dist: 1.2 }, 0.5, "linear");
check("poseAt: halfway on a linear move", m.az === 20 && m.el === 10 && Math.abs(m.dist - 1.1) < 1e-9, m);
check("easings: start and end fixed, ease in slow at first, ease out fast at first", ["linear", "ease_in", "ease_out", "ease_in_out", "smooth"].every((e) => A.ease(e, 0) === 0 && A.ease(e, 1) === 1)
  && A.ease("ease_in", 0.25) < 0.25 && A.ease("ease_out", 0.25) > 0.25 && Math.abs(A.ease("ease_in_out", 0.5) - 0.5) < 1e-9);
check("the five easings are the node's interp_motion list", JSON.stringify(A.INTERPS.map((x) => x[0])) === JSON.stringify(CV.INTERPS));
// request
const clip = { name: "a_angle0123456789.mp4", src: "video", angle: { of: "a.mp4", file: "a_angle0123456789.mp4" } };
const rq = A.request(clip, A.clean({ move: "move", end: { az: 30 } }), [1, 6]);
check("request: the clip's own file (not its new angle), the range, start + end for a move", rq.body && rq.body.name === "a.mp4" && rq.body.from === 1 && rq.body.start && rq.body.end && !rq.body.pose && rq.n === 107, rq);
const rh = A.request({ name: "b.mp4", src: "output" }, A.clean({}), [0, 1.5]);
check("request: a range under 2.3 s is refused with why", !rh.body && /at least 2\.3 s/.test(rh.why), rh);
check("request: hold sends pose only", (() => { const r = A.request({ name: "b.mp4" }, A.clean({ pose: { az: 20 } }), [0, 4]); return r.body.pose && r.body.pose.az === 20 && !r.body.start; })());

// the workflow - node names / inputs from the sources
const wf = JSON.parse(read("comfy_workflows/h3_crossview_warp.json"));
const byC = (c) => Object.values(wf).filter((n) => n && n.class_type === c);
const need = ["LoadVideo", "GetVideoComponents", "LoadMoGeModel", "MoGeInference", "CrossViewWarp", "UNETLoader", "CLIPLoader", "VAELoader", "LoraLoaderModelOnly",
  "MiniMaxH3SigmaShift", "MiniMaxH3ReferenceToVideo", "MiniMaxH3AddGuide", "RandomNoise", "KSamplerSelect", "BasicScheduler", "BasicGuider", "SamplerCustomAdvanced", "VAEDecode", "VAEDecodeAudio", "CreateVideo", "SaveVideo"];
check("the workflow has every node of the chain", need.every((c) => byC(c).length), need.filter((c) => !byC(c).length));
const w = byC("CrossViewWarp")[0].inputs;
const warpIn = ["frames", "azimuth", "elevation", "distance", "hfov", "vertical_shift", "depth_ratio", "smooth_depth", "invert_depth", "roll_lock", "pivot_override", "pivot_x", "pivot_y", "pivot_z",
  "use_keyframes", "frame_count", "keyframes", "interp_motion", "interpolation", "keep_source_aim", "moge_geometry", "preview_size", "frame_index", "scale_smooth"];
check("CrossViewWarp: its inputs (v0.11.0), keep_source_aim ON (the card), scale_smooth 12 (the shake cut), MoGe geometry in", warpIn.every((k) => k in w) && w.keep_source_aim === true && w.scale_smooth === 12 && w.moge_geometry[0] && !("depth" in w), warpIn.filter((k) => !(k in w)));
const mi = byC("MoGeInference")[0].inputs;
check("MoGeInference: ComfyUI's inputs (moge_model, image, resolution_level, fov_x_degrees, batch_size, force_projection, apply_mask, refine_steps)", ["moge_model", "image", "resolution_level", "fov_x_degrees", "batch_size", "force_projection", "apply_mask", "refine_steps"].every((k) => k in mi));
check("MoGe-2 ViT-L normal is the geometry model", byC("LoadMoGeModel")[0].inputs.model_name === "moge_2_vitl_normal_fp16.safetensors");
const r2v = byC("MiniMaxH3ReferenceToVideo")[0].inputs, ag = byC("MiniMaxH3AddGuide")[0].inputs;
check("the clip is <Video 1> (ref_videos.ref_video_0 = its frames), the warp is anchored at frame 0 by Add Guide", Array.isArray(r2v["ref_videos.ref_video_0"]) && ag.frame_idx === 0
  && ag.image[0] === Object.keys(wf).find((k) => wf[k].class_type === "CrossViewWarp") && ag.positive[1] === 0 && ag.latent[1] === 1);
const loras = byC("LoraLoaderModelOnly").map((n) => n.inputs.lora_name);
check("the CrossView-Warp LoRA at 0.8 + the DMD 8-step turbo", loras.includes("MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors") && loras.includes("minimax_h3_dmd_ref2va_8step_turbo_pruned.safetensors")
  && byC("LoraLoaderModelOnly").find((n) => /CrossView/.test(n.inputs.lora_name)).inputs.strength_model === 0.8);
check("res_multistep, sigma shift 12 / 3 (the card's example)", byC("KSamplerSelect")[0].inputs.sampler_name === "res_multistep" && byC("MiniMaxH3SigmaShift")[0].inputs.shift_video === 12 && byC("MiniMaxH3SigmaShift")[0].inputs.shift_audio === 3);
check("two SaveVideo: the take and the warp", byC("SaveVideo").map((n) => n.inputs.filename_prefix).sort().join() === "bitgen_angle/take,bitgen_angle/warp");

// the python side (the graph patch + a run with a fake ComfyUI): scripts/test-crossview409.py (the e2e suite runs it)

// the add-on, the catalog, the packs
const cat = JSON.parse(read("lib/modelCatalog.json"));
const lo = cat.models.find((m) => m.id === "h3_crossview"), mo = cat.models.find((m) => m.id === "moge2_vitl");
check("catalog: the LoRA (Cseti's repo, 596 MB) and MoGe-2 (Comfy-Org/MoGe into geometry_estimation)", lo && lo.repo === "Cseti/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1" && lo.file === "MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors"
  && mo && mo.dest === "comfy/geometry_estimation" && mo.as === "moge_2_vitl_normal_fp16.safetensors" && cat.groups.some((g) => g.id === "crossview"));
const packs = JSON.parse(read("lib/nodePacks.json")).packs;
const pk = packs.find((p) => p.id === "crossview");
check("node pack: cseti007/ComfyUI-CrossViewWarp provides CrossViewWarp", pk && pk.url === "https://github.com/cseti007/ComfyUI-CrossViewWarp" && pk.provides.includes("CrossViewWarp"));
const AD = require(path.join(ROOT, "lib", "crossViewAddon.js"));
check("the add-on's parts: the pack, the LoRA, MoGe, the turbo (not needed - Full runs without it), H3 itself", AD.ITEMS.map((i) => i.id).join() === "pack,lora,moge,dmd,h3" && AD.ITEMS.find((i) => i.id === "dmd").need === false
  && AD.ITEMS.every((i) => i.pack || i.files.every((f) => cat.models.some((m) => m.id === f))));
const st = AD.status({ ok: true, models: "/nonexistent/models", customNodes: "/nonexistent/custom_nodes" });
check("status with nothing there: not installed, each part listed with its size", st.installed === false && st.items.length === 5 && st.items.find((i) => i.id === "lora").size === "596 MB", st);
(async () => {
  const log = [];
  const r = await AD.install((l) => log.push(l), ["lora"], { place: { ok: true, models: "/tmp/cv409-none", customNodes: "/tmp/cv409-none-nodes", python: "" },
    packInstall: async () => ({ ok: true }), download: async () => ({ ok: true }), comfy: async () => ({ online: true, warp: false, moge: true, guide: true }) });
  check("install (fakes): the pack, then the needed files (the unticked turbo skipped), then restart ComfyUI", r.ok && log.some((l) => /node pack ComfyUI-CrossViewWarp/.test(l)) && log.some((l) => /CrossView-Warp_v1_3500/.test(l))
    && log.some((l) => /moge_2_vitl/.test(l)) && !log.some((l) => /dmd_ref2va/.test(l)) && log.some((l) => /restart ComfyUI/.test(l)), log);
  // registry + routes + UI hooks
  const L = require(path.join(ROOT, "lib", "addons.js")).LIST.find((a) => a.id === "crossview");
  check("Settings ▸ Add-ons ▸ 🎥 New angle is listed with its links", !!L && /New angle/.test(L.label) && L.links().length === 3);
  check("the routes are mounted from routes/index.js (server.js untouched)", /require\("\.\/crossView"\)\.mount\(app\)/.test(read("routes/index.js")) && !/crossView/.test(read("misc/server.js")));
  check("the install box knows the part (crossview -> /api/crossview/status, the add-on, choose)", /crossview: \{[^}]*status: "\/api\/crossview\/status", addon: "crossview", choose: true/.test(read("static/needinstall.js")));
  check("the timeline loads tlangle.js and the right-click menu has 🎥 New angle…", JSON.parse(read("ext/timelinedock/ext.json")).scripts.includes("tlangle.js") && /tlctxAngle/.test(read("ext/timelinedock/tlctx.js")));
  check("the request refuses a missing clip (404) and a short range", (() => { try { CV.request({ name: "nothere.mp4", src: "video", from: 0, to: 4 }); return false; } catch (e) { return e.status === 404 || e.status === 400; } })());
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
