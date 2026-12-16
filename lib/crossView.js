"use strict";
/**
 * bitGen Studio — lib/crossView.js (3.409.0): 🎥 NEW ANGLE - a timeline clip re-shot from another camera position.
 *
 * Tim (verbatim): "https://huggingface.co/Cseti/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1 is this lora worth adding?" ->
 * "great please add it and add a visual aid to show camera movements".
 *
 * The work: scripts/crossview_make.py (MoGe-2 -> cseti007's CrossViewWarp -> MiniMax H3 Ref2VA + Cseti's CrossView-Warp
 * LoRA through ComfyUI, comfy_workflows/h3_crossview_warp.json) as a scene-tools job (lib/sceneTools.js - its progress and
 * cancel: GET /api/scene/job/:id). The result: <clip>_angle<hash>.mp4 beside the clip - the WHOLE clip, the range re-shot,
 * its own sound - which the clip then plays (↺ Original puts it back); the warp H3 was given goes to the project's
 * video/angle_warps/ (not an asset - the dialog shows it).
 *
 *   3.410.0 (Tim: "check to see if any open items need doing first then build your 3 ideas"): ✨ Sharper (sharp 1.5 / 2 - a
 *   second pass: scripts/h3_16gb.py's latent upscale + 2 refine steps) and Result: in the clip (out "clip") or a cut-away
 *   (out "range" - only the re-shot range, <clip>_angle<hash>_cut.mp4; the timeline puts it on a new layer above the clip).
 *   clean(o)        the dialog's settings, clamped (pure)
 *   zone(az, el)    {az: checked | trained | invented, el: ok | weak}   the LoRA card's coverage (pure)
 *   PRESETS         the camera moves the dialog offers (pure)
 *   frames(sec)     H3's length for a range: 17k + 5, 56..141 (0 = too short) (pure)
 *   request(o)      -> {id, state}  starts the job (or answers at once when the same file was made before)
 *   status()        -> the add-on's status (lib/crossViewAddon.js) + {workflow}
 *   warpFile(name)  -> the warp preview's path, or null
 * Mounted by routes/crossView.js (never server.js).
 */
const fs = require("fs"), path = require("path");

const FPS = 24, MIN_FRAMES = 56, MAX_FRAMES = 141, BEST_FRAMES = 124;
const WORKFLOW = "h3_crossview_warp.json";
const INTERPS = ["linear", "ease_in", "ease_out", "ease_in_out", "smooth"];
const SHORTS = [384, 448, 544, 640, 720];
const SOURCE = { az: 0, el: 0, dist: 1 };
const SHARPS = [0, 1.5, 2];
const OUTS = ["clip", "range"];
/* the camera moves the dialog's buttons set - END is where the camera goes; START is the source camera unless said */
const PRESETS = [
  { id: "orbitL", label: "⟲ Orbit left", end: { az: -45, el: 0, dist: 1 } },
  { id: "orbitR", label: "⟳ Orbit right", end: { az: 45, el: 0, dist: 1 } },
  { id: "craneUp", label: "⤒ Crane up", end: { az: 0, el: 35, dist: 1 } },
  { id: "craneDown", label: "⤓ Low angle", end: { az: 0, el: -15, dist: 1 } },
  { id: "pushIn", label: "⇥ Push in", end: { az: 0, el: 5, dist: 0.7 } },
  { id: "pullOut", label: "⇤ Pull out", end: { az: 0, el: 5, dist: 1.4 } },
  { id: "highCorner", label: "↗ High corner", end: { az: 35, el: 25, dist: 1 } },
  { id: "sweep", label: "↔ Sweep across", start: { az: -40, el: 10, dist: 1 }, end: { az: 40, el: 10, dist: 1 } },
];

const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const num = (v, d, lo, hi) => { const x = Number(v); return v !== "" && v !== null && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const r1 = (x) => Math.round(x * 10) / 10;

function pose(p, d) {
  const q = p && typeof p === "object" ? p : {}, D = d || { az: -30, el: 20, dist: 1 };
  return { az: r1(num(q.az, D.az, -180, 180)), el: r1(num(q.el, D.el, -90, 90)), dist: Math.round(num(q.dist, D.dist, 0.1, 3) * 100) / 100 };
}
function clean(o) {
  const f = o || {};
  const seed = Number(f.seed);
  return {
    move: f.move === "move" ? "move" : "hold",
    pose: pose(f.pose), start: pose(f.start, SOURCE), end: pose(f.end, { az: 45, el: 10, dist: 1 }),
    interp: INTERPS.includes(f.interp) ? f.interp : "ease_in_out",
    prompt: String(f.prompt == null ? "" : f.prompt).replace(/\s+/g, " ").trim().slice(0, 600),
    quality: f.quality === "full" ? "full" : "fast",
    short: SHORTS.includes(+f.short) ? +f.short : 544,
    seed: Number.isFinite(seed) && seed >= 0 ? Math.floor(seed) : -1,
    hfov: +f.hfov === 0 && f.hfov !== "" && f.hfov != null ? 0 : r1(num(f.hfov, 50, 20, 120)),
    pivot_z: Math.round(num(f.pivot_z, 1.05, 0.05, 50) * 100) / 100,
    strength: Math.round(num(f.strength, 0.8, 0.3, 1.5) * 100) / 100,
    sharp: SHARPS.includes(+f.sharp) ? +f.sharp : 0,
    out: OUTS.includes(f.out) ? f.out : "clip",
  };
}
function zone(az, el) {
  const a = Math.abs(num(az, 0, -180, 180));
  return { az: a <= 45 ? "checked" : a <= 90 ? "trained" : "invented", el: num(el, 0, -90, 90) < -20 ? "weak" : "ok" };
}
function frames(sec) {
  const n = Math.min(MAX_FRAMES, Math.round(Math.max(0, +sec || 0) * FPS));
  return n < MIN_FRAMES ? 0 : 5 + 17 * Math.floor((n - 5) / 17);
}

const core = () => require("./core");
const st = () => require("./sceneTools");
const config = () => (core().resolvedConfig || core().getConfig)();
const warpDir = () => path.join(core().pDir("video"), "angle_warps");

function made(result) {
  const S = st(), id = S.nextId("angle");
  S.JOBS.set(id, { id, kind: "angle", state: "done", p: 1, stage: "made before", error: "", result: { ok: true, ...result, cached: true }, at: Date.now() });
  return { id, state: "done" };
}

function request(o) {
  o = o || {};
  const S = st();
  const src = S.clipFile(o.name, o.src), r = S.range(o);
  const n = frames(r.to - r.from);
  if (!n) throw bad(`a new angle needs at least ${(MIN_FRAMES / FPS).toFixed(1)} s of the clip (H3 reads a reference video of 2 s or more) - trim less, or pick a longer clip`);
  const wf = path.join(core().BASE, "comfy_workflows", WORKFLOW);
  if (!fs.existsSync(wf)) throw bad(`comfy_workflows/${WORKFLOW} is missing - it ships in the full zip (unzip it over the install)`);
  const f = clean(o);
  const to = Math.round((r.from + n / FPS) * 1000) / 1000;
  const key = S.hashOf(src, [r.from, n, f.move, f.move === "move" ? [f.start, f.end, f.interp] : f.pose, f.prompt, f.quality, f.short, f.seed, f.hfov, f.pivot_z, f.strength, f.sharp, f.out]);
  const outName = S.stem(src).replace(/_angle[0-9a-f]{10}(_cut)?$/, "") + "_angle" + key + (f.out === "range" ? "_cut" : "") + (/\.webm$/i.test(src) ? ".webm" : ".mp4");
  const out = path.join(path.dirname(src), outName);
  fs.mkdirSync(warpDir(), { recursive: true });
  const warpName = outName.replace(/\.[^.]+$/, "").replace(/_cut$/, "") + "_warp.mp4";
  const meta = { file: outName, of: path.basename(src), from: r.from, to, frames: n, move: f.move, out: f.out, sharp: f.sharp, warp: fs.existsSync(path.join(warpDir(), warpName)) ? warpName : "" };
  if (f.seed >= 0 && fs.existsSync(out) && fs.statSync(out).size > 0) return made(meta);
  return S.start("angle", S.cvPy(), S.scripts("crossview_make.py"), { input: src, output: out, warp_output: path.join(warpDir(), warpName),
    from: r.from, to, workflow: wf, ...f, config: config() }, (res) => ({ ...res, ...meta, warp: res && res.warp ? res.warp : "" }));
}

function status() {
  let s = {};
  try { s = require("./crossViewAddon").status(); } catch (e) { s = { installed: false, note: e.message, items: [] }; }
  return { ...s, workflow: fs.existsSync(path.join(core().BASE, "comfy_workflows", WORKFLOW)), presets: PRESETS, frames: { min: MIN_FRAMES, max: MAX_FRAMES, best: BEST_FRAMES } };
}

function warpFile(name) {
  const n = path.basename(String(name || ""));
  if (!/^[\w.-]{1,80}_warp\.mp4$/.test(n)) return null;
  const p = path.join(warpDir(), n);
  return fs.existsSync(p) ? p : null;
}

module.exports = { FPS, MIN_FRAMES, MAX_FRAMES, BEST_FRAMES, WORKFLOW, INTERPS, SHORTS, SOURCE, SHARPS, OUTS, PRESETS, clean, zone, frames, request, status, warpFile };
