// bitGen Studio — lib/lipSync.js (3.32.0, EDITOR-GAP Round 2 item 1b): 👄 LIP SYNC - the picture's mouth moved to the dub.
// The Dub dialog (ext/timelinedock/dub.js) picks the engine (lib/lipSyncAddon.js ITEMS - downloaded only when picked and
// missing); this runs it on the clip's in..out with the dub's sound and brings the result into the project's Video:
//   1. cut     the clip's picture between in and out (H.264, no sound) and the dub's sound (16 kHz mono WAV)
//   2. sync    LatentSync: python -m scripts.inference --unet_config_path configs/unet/<stage2_512 | stage2>.yaml
//              --inference_ckpt_path checkpoints/<unet> --inference_steps 20 --guidance_scale 1.5 --video_path --audio_path
//              --video_out_path (in its folder);  MuseTalk: python -m scripts.inference --inference_config <task.yaml>
//              --result_dir --unet_model_path models/musetalkV15/unet.pth --unet_config models/musetalkV15/musetalk.json
//              --version v15 --ffmpeg_path <ffmpeg's folder>
//   3. finish  the synced picture + the dub's sound -> <clip>_lips_<engine>.mp4 (H.264 + AAC) in the project's Video
//   PURE: latentArgs(o), museTask(o), museArgs(o), pickConfig(dir, id)    start(o, deps) -> {id}   job(id)   cancel(id)
"use strict";
const fs = require("fs");
const path = require("path");
const A = require("./lipSyncAddon");

const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const num = (v, d) => (Number.isFinite(+v) ? +v : d);

/** LatentSync's U-Net config for a model: 1.6 = the 512 one (stage2_512.yaml, or stage2.yaml set to 512), 1.5 = stage2.yaml */
function pickConfig(dir, id, workDir) {
  const u = path.join(dir, "configs", "unet");
  const s512 = path.join(u, "stage2_512.yaml"), s2 = path.join(u, "stage2.yaml");
  if (id === "latentsync15") return fs.existsSync(s2) ? s2 : null;
  if (fs.existsSync(s512)) return s512;
  if (!fs.existsSync(s2)) return null;
  const t = fs.readFileSync(s2, "utf8").replace(/(\bresolution:\s*)256\b/g, "$1512");
  const f = path.join(workDir || dir, "unet_512.yaml"); fs.writeFileSync(f, t); return f;
}
function latentArgs(o) {
  return ["-m", "scripts.inference", "--unet_config_path", o.config, "--inference_ckpt_path", path.join("checkpoints", o.unet),
    "--inference_steps", String(o.steps || 20), "--guidance_scale", String(o.guidance || 1.5), "--video_path", o.video, "--audio_path", o.audio, "--video_out_path", o.out];
}
function museTask(o) {
  const q = (s) => JSON.stringify(String(s).replace(/\\/g, "/"));
  return `task_0:\n  video_path: ${q(o.video)}\n  audio_path: ${q(o.audio)}\n  result_name: ${q("lips.mp4")}\n`;
}
function museArgs(o) {
  return ["-m", "scripts.inference", "--inference_config", o.task, "--result_dir", o.res, "--unet_model_path", path.join("models", "musetalkV15", "unet.pth"),
    "--unet_config", path.join("models", "musetalkV15", "musetalk.json"), "--version", "v15"].concat(o.ffmpegDir ? ["--ffmpeg_path", o.ffmpegDir] : []);
}
function newestMp4(dir) {
  let best = null;
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.mp4$/i.test(f.name)) { const t = fs.statSync(p).mtimeMs; if (!best || t > best.t) best = { p, t }; } } };
  try { walk(dir); } catch { /* none */ }
  return best && best.p;
}

function realDeps() {
  const core = require("./core"), X = require("./setupExec");
  return {
    find: (n) => require("./asr").findAsset(n),
    run: (cmd, args, o) => X.run(cmd, args, o),
    ffmpegDir: () => { const f = X.which("ffmpeg", require("./setupRun").runtimeDirs()); return f ? path.dirname(f) : ""; },
    adopt: (tmp, name) => { const L = require("./assetLibrary"); return L.adoptUpload(L.forCore(core), tmp, name, "p"); },
    probe: (f) => core.probeDuration(f),
    cacheDir: () => path.join(core.projDir(core.getProject()), "cache", "lipsync"),
    present: (id) => A.present(id),
    paths: () => A.paths(),
  };
}
const JOBS = new Map();
let seq = 0;
function job(id) { const j = JOBS.get(String(id)); if (!j) throw bad("no such lip sync job", 404); return { id: j.id, state: j.state, step: j.step, log: j.log.slice(-40), result: j.result, error: j.error }; }
function cancel(id) { const j = JOBS.get(String(id)); if (!j) throw bad("no such lip sync job", 404); if (j.state === "running") { j.stop = true; if (j.kill) j.kill(); } return { ok: true }; }

/** o = {engine (an ITEMS id), name (the clip's video), in, out, audio (the dub's sound file)} */
function start(o, depsIn) {
  const d = Object.assign(realDeps(), depsIn || {});
  const x = o || {}, it = A.item(x.engine);
  if (!it) throw bad("which lip sync engine? " + A.ITEMS.map((i) => i.id).join(" | "));
  if ([...JOBS.values()].some((j) => j.state === "running")) throw bad("a lip sync is already running - one at a time", 409);
  if (!d.present(it.id)) throw bad(`${it.label} is not installed - pick it again to download it (Settings ▸ Add-ons ▸ 👄 Lip sync)`, 409);
  const name = path.basename(String(x.name || "")), src = name && d.find(name);
  if (!src) throw bad("not in this project: " + (name || "(no clip)"), 404);
  if (!/\.(mp4|mov|mkv|webm|avi|m4v)$/i.test(name)) throw bad("lip sync needs a video clip");
  const aud = path.basename(String(x.audio || "")), asrc = aud && d.find(aud);
  if (!asrc) throw bad("the dub's sound is not in this project: " + (aud || "(none)") + " - dub the clip first", 404);
  const a = Math.max(0, num(x.in, 0)), b = num(x.out, 0);
  if (!(b > a + 0.3)) throw bad("the clip needs its in / out");
  const id = String(++seq) + "_" + Date.now().toString(36);
  const J = { id, state: "running", step: "starting", log: [], result: null, error: "", stop: false };
  JOBS.set(id, J); if (JOBS.size > 20) JOBS.delete(JOBS.keys().next().value);
  const say = (t) => { J.log.push(String(t)); if (J.log.length > 400) J.log.splice(0, 200); };
  const step = (t) => { J.step = t; say(t); };
  const halt = () => { if (J.stop) throw Object.assign(new Error("stopped"), { stopped: true }); };
  (async () => {
    const work = path.join(d.cacheDir(), "work_" + id); fs.mkdirSync(work, { recursive: true });
    const ff = (args) => d.run("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], { log: say, timeout: 30 * 60000 });
    try {
      step("✂ cutting the clip and the dub's sound…");
      const vin = path.join(work, "in.mp4"), ain = path.join(work, "dub.wav"), out = path.join(work, "lips_raw.mp4");
      if (await ff(["-ss", a.toFixed(3), "-t", (b - a).toFixed(3), "-i", src, "-an", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", vin]) !== 0) throw new Error("could not cut the clip's picture");
      if (await ff(["-i", asrc, "-t", (b - a).toFixed(3), "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", ain]) !== 0) throw new Error("could not read the dub's sound");
      halt();
      const P = d.paths()[it.engine], env = Object.assign({}, process.env, { PYTHONUTF8: "1", PYTHONPATH: P.dir });
      step(`👄 ${it.label.replace(/ \(.*\)$/, "")} is moving the lips - this takes a while…`);
      let rc, made = null;
      const ro = { log: say, env, cwd: P.dir, timeout: 4 * 3600000, onSpawn: (c) => { J.kill = () => { try { c.kill(); } catch { /* gone */ } }; } };
      if (it.engine === "latentsync") {
        const config = pickConfig(P.dir, it.id, work);
        if (!config) throw new Error("LatentSync's U-Net config (configs/unet/stage2*.yaml) is not in its folder - reinstall it");
        rc = await d.run(P.python, latentArgs({ config, unet: it.unet, video: vin, audio: ain, out }), ro);
        made = fs.existsSync(out) ? out : null;
      } else {
        const task = path.join(work, "task.yaml"), res = path.join(work, "res"); fs.writeFileSync(task, museTask({ video: vin, audio: ain })); fs.mkdirSync(res, { recursive: true });
        rc = await d.run(P.python, museArgs({ task, res, ffmpegDir: d.ffmpegDir() }), ro);
        made = newestMp4(res);
      }
      halt();
      if (rc !== 0 || !made) {
        const tail = J.log.slice(-6).join(" | ");
        throw new Error(/out of memory|CUDA out of memory/i.test(tail) ? `the graphics card ran out of memory - ${it.id === "latentsync16" ? "try LatentSync 1.5 (8 GB) or MuseTalk" : "try a shorter clip"}`
          : /no face|face not detected|NoneType.*bbox/i.test(tail) ? "no face was found in the clip - lip sync needs a face looking at the camera"
          : "the engine stopped: " + (tail.slice(-300) || "no answer"));
      }
      step("🎬 putting the dub's sound with the synced picture…");
      const base = path.basename(name).replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 40);
      const fin = path.join(work, `${base}_lips_${it.engine}.mp4`);
      if (await ff(["-i", made, "-i", asrc, "-map", "0:v:0", "-map", "1:a:0", "-t", (b - a).toFixed(3), "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", fin]) !== 0)
        throw new Error("could not put the sound with the synced picture");
      const dur = num(d.probe(fin), 0) || (b - a);
      const ad = d.adopt(fin, path.basename(fin));
      J.result = { name: ad.name, kind: ad.kind, dur: Math.round(dur * 1000) / 1000, engine: it.id, label: it.label };
      J.state = "done"; step("✓ " + ad.name);
    } catch (e) {
      J.state = e.stopped ? "cancelled" : "error"; J.error = e.stopped ? "stopped" : String(e.message || e);
      step(e.stopped ? "■ stopped" : "⚠ " + J.error);
    } finally { try { fs.rmSync(work, { recursive: true, force: true }); } catch { /* left */ } }
  })();
  return { id };
}

module.exports = { pickConfig, latentArgs, museTask, museArgs, newestMp4, start, job, cancel, _jobs: JOBS };
