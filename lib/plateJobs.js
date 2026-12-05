"use strict";
/**
 * bitGen Studio — lib/plateJobs.js (3.190.0): the timeline's two new LTX scene jobs, beside 🩹 Remove's (lib/sceneTools.js
 * - its job runner, progress and cancel are shared: GET /api/scene/job/:id).
 *
 * Tim (verbatim): "please add these * Paint or relight carried through a clip: the swap dialog's LTX Ripple engine
 * already does this for one segment. A timeline button for it would be the next step. * The fluid-effects LoRA add-on."
 *
 *   repaint(o)  🎨 Repaint through the shot - {name, src, from, to, frame1 (a picture in the project's Images: the clip's
 *               first frame painted / relit), where: frame | cut (hole {name, kind, t0} as 🩹 Remove's), grow, feather,
 *               ltx {prompt, short, seed, strength, steps}} -> scripts/plate_carry.py (LTX Ripple, Tim's workflow) ->
 *               <clip>_paint<hash>.mp4 beside the clip (the whole clip, the sound copied)
 *   fluid(o)    🌊 Fluid FX - {keys [{name, at: start|middle|end}], width, height, frames, prompt, seed} ->
 *               scripts/fluid_make.py (ainvfx-fluid) -> the project's video/fluid_<hash>.mp4
 * Mounted by routes/scene.js (never server.js).
 */
const fs = require("fs"), path = require("path");
const core = require("./core");
const st = require("./sceneTools");
const X = require("./plateFill");

const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const num = (v, d, lo, hi) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const config = () => (core.resolvedConfig || core.getConfig)();

/** a picture of the project (Images, then the outputs) -> its path, or null */
function picture(name) {
  const n = path.basename(String(name || ""));
  if (!n || !/\.(png|jpe?g|webp)$/i.test(n)) return null;
  return [core.pDir("images"), core.pDir("output")].map((d) => path.join(d, n)).find((x) => fs.existsSync(x)) || null;
}

/** a job already made (the same file) - answered at once */
function made(kind, result) {
  const id = st.nextId(kind);
  st.JOBS.set(id, { id, kind, state: "done", p: 1, stage: "made before", error: "", result: { ok: true, ...result, cached: true }, at: Date.now() });
  return { id, state: "done" };
}

function repaint(o) {
  o = o || {};
  const src = st.clipFile(o.name, o.src), r = st.range(o);
  if (r.to - r.from > 60) throw bad("the repaint does at most 60 s at a time - split the clip");
  const f1 = picture(o.frame1);
  if (!f1) throw bad("which picture? ✎ paint (or relight) the clip's first frame, save it (Ctrl+S) and pick it as frame 1");
  const L = X.cleanCarry({ ...(o.ltx || {}), where: o.where });
  let hole = null;
  if (L.where === "cut") {
    const h = o.hole || {};
    if (h.kind === "grey") { const f = require("./layerBake").fileOf(h.name); if (f) hole = { file: f, kind: "grey", t0: num(h.t0, 0, 0, 86400), invert: !!h.invert }; }
    else { const f = st.cutFile(h.name); if (f) hole = { file: f, kind: "alpha", t0: num(h.t0, 0, 0, 86400), invert: !!h.invert }; }
    if (!hole) throw bad("only the cut-out? - 🧍 cut it out first (or pick the whole frame)");
  }
  const wf = path.join(core.BASE, "comfy_workflows", require("./rippleSwap").WORKFLOW);
  if (!fs.existsSync(wf)) throw bad(`comfy_workflows/${path.basename(wf)} is missing - it ships in the full zip (unzip it over the install)`);
  const grow = num(o.grow, 4, 0, 200), feather = num(o.feather, 6, 0, 100);
  const key = st.hashOf(src, [r.from, r.to, path.basename(f1), fs.statSync(f1).size, L, hole && [path.basename(hole.file), fs.statSync(hole.file).size, hole.t0], grow, feather]);
  const outName = st.stem(src).replace(/_paint[0-9a-f]{10}$/, "") + "_paint" + key + (/\.webm$/i.test(src) ? ".webm" : ".mp4");
  const out = path.join(path.dirname(src), outName);
  const meta = { file: outName, of: path.basename(src), from: r.from, to: r.to, way: "ripple" };
  if (fs.existsSync(out) && fs.statSync(out).size > 0) return made("paint", meta);
  return st.start("paint", st.cvPy(), st.scripts("plate_carry.py"), { input: src, output: out, ...r, frame1: { file: f1 }, where: L.where, hole,
    grow, feather, workflow: wf, ltx: { ...L, config: config() } }, (res) => ({ ...res, ...meta }));
}

function fluid(o) {
  const F = X.cleanFluid(o);
  const keys = F.keys.map((k) => ({ file: picture(k.name), frame: k.frame, name: k.name }));
  const miss = keys.find((k) => !k.file);
  if (miss) throw bad("not in this project's Images: " + miss.name);
  if (!keys.length) throw bad("paint at least one keyframe (✎ Paint a keyframe: flat colours on black) and pick it");
  const sig = keys.map((k) => [k.name, fs.statSync(k.file).size, Math.round(fs.statSync(k.file).mtimeMs), k.frame]);
  const key = require("crypto").createHash("sha1").update(JSON.stringify([sig, F.width, F.height, F.frames, F.prompt, F.seed])).digest("hex").slice(0, 10);
  const dir = core.pDir("video");
  fs.mkdirSync(dir, { recursive: true });
  const outName = "fluid_" + key + ".mp4", out = path.join(dir, outName);
  const meta = { file: outName, width: F.width, height: F.height, dur: F.frames / 24 };
  if (F.seed >= 0 && fs.existsSync(out) && fs.statSync(out).size > 0) return made("fluid", meta);
  return st.start("fluid", st.cvPy(), st.scripts("fluid_make.py"), { output: out, width: F.width, height: F.height, frames: F.frames,
    keys: keys.map((k) => ({ file: k.file, frame: k.frame })), prompt: F.prompt, seed: F.seed, config: config() }, (res) => ({ ...res, ...meta }));
}

module.exports = { repaint, fluid, picture };
