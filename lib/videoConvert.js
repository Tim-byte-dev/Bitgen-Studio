// bitGen Studio — lib/videoConvert.js (3.288.0): 📘 A VIDEO CONVERTED FOR FACEBOOK (the preview dialog's video tools).
//
// Tim (verbatim): "can you add a video converter to video preview dialog to convert a video to a facebook format - Container: .mp4,
// Video Codec: H.264, Audio Codec: AAC (Stereo, 128 kbps or higher), Frame Rate: 30 fps (or 60 fps max)" + HandBrake's link.
// HandBrake is GPL-2 and a separate program; it encodes with the same x264 + AAC that bitGen's own ffmpeg has, so this uses ffmpeg
// (already installed with bitGen - nothing to download): .mp4, H.264 High profile yuv420p (what every phone / browser plays), AAC
// stereo 48 kHz at 128 / 160 / 192 kbps, 30 fps / 60 fps / its own rate capped at 60, even width / height, +faststart (the index at
// the front: it starts playing while it uploads). Saved NEXT TO the source as <name>_facebook.mp4 (-2, -3 … never over a file): a
// render in outputs shows in the Gallery, a project video in Assets.
//   PRESETS              facebook: {ext, crf by quality, audio kbps …}
//   outName(file, used)  <base>_facebook.mp4 (pure: used = a name -> taken?)
//   fpsFor(src, want)    the rate to encode at: 30 (the default) | 60 | "keep" (its own, at most 60, at least 1) (pure)
//   argsFor(src, out, o, info)   ffmpeg's arguments (pure)
//   progressOf(text, dur)        ffmpeg's -progress lines -> 0..1 (pure)
//   start(url, o)        -> {id} (a job in the background); status(id) -> {state: running | done | error, pct, name, url, error}
"use strict";
const fs = require("fs"), path = require("path"), { spawn, spawnSync } = require("child_process");
const FFMPEG = process.env.BITGEN_FFMPEG || "ffmpeg", FFPROBE = process.env.BITGEN_FFPROBE || "ffprobe";

const PRESETS = {
  facebook: { label: "Facebook", suffix: "_facebook", ext: ".mp4", crf: { high: 18, standard: 21, small: 24 }, audio: [128, 160, 192], fps: [30, 60, "keep"], maxFps: 60 },
};
const err = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });

function outName(file, used) {
  const P = PRESETS.facebook, dir = path.dirname(file), base = path.basename(file, path.extname(file)).replace(/_facebook(-\d+)?$/, "");
  const taken = used || ((n) => fs.existsSync(path.join(dir, n)));
  for (let i = 1; i < 1000; i++) { const n = base + P.suffix + (i > 1 ? "-" + i : "") + P.ext; if (!taken(n)) return n; }
  return base + P.suffix + "-" + Date.now() + P.ext;
}
function fpsFor(src, want) {
  if (want == null || want === "" || +want === 30) return 30;   // Facebook's rate unless asked otherwise
  if (+want === 60) return 60;
  const s = +src > 0 ? +src : 30; return Math.max(1, Math.min(PRESETS.facebook.maxFps, Math.round(s * 1000) / 1000));
}
/** o = {fps: 30 | 60 | "keep", audio: kbps, quality: high | standard | small}; info = {fps, audio (has an audio stream)} */
function argsFor(src, out, o, info) {
  const P = PRESETS.facebook, x = o || {}, inf = info || {}, fps = fpsFor(inf.fps, x.fps);
  const kb = P.audio.includes(+x.audio) ? +x.audio : 128, crf = P.crf[x.quality] || P.crf.standard;
  const a = ["-hide_banner", "-y", "-i", src, "-map", "0:v:0"];
  if (inf.audio) a.push("-map", "0:a:0");
  // 3.306.0 (Tim: "facebook won't play this file, even after it was converted" - a 544 x 960 clip whose source was tagged sRGB):
  // Meta's upload spec - "no edit lists, moov atom at the front, closed GOP, 4:2:0", at most 1920 columns - and BT.709 colour:
  //   the long side at most 1920 (even sizes), the frames AND the stream tagged BT.709 / limited range (an sRGB transfer tag
  //   - iec61966-2-1, copied from AI-made sources - is not what a video player expects), x264 with closed GOPs, and the mp4 written
  //   WITHOUT edit lists (ffmpeg adds one for the B-frame / AAC start delay unless told not to)
  const scale = "scale=w='if(gte(iw,ih),trunc(min(1920,iw)/2)*2,-2)':h='if(gte(iw,ih),-2,trunc(min(1920,ih)/2)*2)'";
  a.push("-vf", `fps=${fps},${scale},format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv`,
    "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", String(crf), "-g", String(Math.round(fps * 2)), "-flags", "+cgop",
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv");
  if (inf.audio) a.push("-c:a", "aac", "-b:a", kb + "k", "-ac", "2", "-ar", "48000");
  a.push("-movflags", "+faststart+negative_cts_offsets", "-use_editlist", "0", "-progress", "pipe:1", "-nostats", out);
  return a;
}
function progressOf(text, dur) {
  const m = String(text || "").match(/out_time_(?:us|ms)=(\d+)/g); if (!m || !(dur > 0)) return 0;
  const v = +m[m.length - 1].split("=")[1] / 1e6; return Math.max(0, Math.min(1, v / dur));
}
function probe(file) {
  const r = spawnSync(FFPROBE, ["-v", "error", "-show_entries", "stream=codec_type,avg_frame_rate,r_frame_rate:format=duration", "-of", "json", file], { encoding: "utf8", timeout: 30000 });
  if (r.error) throw err("ffprobe is not on this computer (" + r.error.code + ")", 500);
  let j = {}; try { j = JSON.parse(r.stdout || "{}"); } catch (e) { j = {}; }
  const ss = j.streams || [], v = ss.find((s) => s.codec_type === "video"); if (!v) throw err("no video in that file");
  const V = require("./videoFrame");
  return { fps: V.rate(v.avg_frame_rate) || V.rate(v.r_frame_rate) || 30, audio: ss.some((s) => s.codec_type === "audio"), dur: +((j.format || {}).duration) || 0 };
}
/** the address the page can show the new file at (outputs / a project folder) */
function urlFor(srcUrl, name) {
  let u = String(srcUrl || ""); try { u = new URL(u, "http://x").pathname; } catch (e) { /* as it is */ }
  return u.replace(/[^/]*$/, encodeURIComponent(name));
}
const JOBS = new Map();
let seq = 0;
function start(url, o) {
  const V = require("./videoFrame"), file = V.fileOf(url); if (!file) throw err("that video is not in this project's folders", 404);
  const info = probe(file), name = outName(file), out = path.join(path.dirname(file), name), tmp = path.join(require("os").tmpdir(), "bitgen-vc-" + Date.now().toString(36) + ".mp4");   // written outside the folder: the Gallery never lists a half-written file
  const id = "vc" + (++seq) + "_" + Date.now().toString(36), job = { id, state: "running", pct: 0, name, url: urlFor(url, name), src: path.basename(file), error: "" };
  JOBS.set(id, job); if (JOBS.size > 30) JOBS.delete(JOBS.keys().next().value);
  let p; try { p = spawn(FFMPEG, argsFor(file, tmp, o, info), { stdio: ["ignore", "pipe", "pipe"], windowsHide: true }); } catch (e) { throw err("ffmpeg is not on this computer (" + (e.code || e.message) + ")", 500); }
  let tail = "";
  p.stdout.on("data", (b) => { const t = String(b), k = progressOf(t, info.dur); if (k > job.pct) job.pct = Math.round(k * 1000) / 1000; });
  p.stderr.on("data", (b) => { tail = (tail + String(b)).slice(-2000); });
  p.on("error", (e) => { job.state = "error"; job.error = "ffmpeg is not on this computer (" + (e.code || e.message) + ")"; });
  p.on("close", (code) => {
    if (job.state === "error") return;
    if (code === 0 && fs.existsSync(tmp)) { try { try { fs.renameSync(tmp, out); } catch (e) { fs.copyFileSync(tmp, out); fs.unlinkSync(tmp); } job.state = "done"; job.pct = 1; return; } catch (e) { job.error = e.message; } }   // another drive: copied
    try { fs.unlinkSync(tmp); } catch (e) { /* none */ }
    job.state = "error"; job.error = job.error || ("ffmpeg stopped: " + (tail.trim().split("\n").slice(-1)[0] || "code " + code));
  });
  return { id, name };
}
function status(id) { const j = JOBS.get(String(id || "")); if (!j) throw err("no such conversion", 404); return Object.assign({}, j); }

module.exports = { PRESETS, outName, fpsFor, argsFor, progressOf, urlFor, start, status };
