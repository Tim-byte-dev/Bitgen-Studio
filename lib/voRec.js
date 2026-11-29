"use strict";
/**
 * voRec.js — 🎙 VOICE-OVER RECORDING onto the timeline (3.27.0, EDITOR-GAP R1.5: "Record voice-over straight onto
 * the timeline").
 *
 * The browser (ext/timelinedock/vorec.js) records the microphone with MediaRecorder while the timeline plays and
 * streams the chunks here as they come - the chunk sessions are lib/screenCap.js's own (start / append / cancel), so
 * a long take never sits in the page's memory and there is one chunk store in the app. finish() takes the session
 * over (screenCap.take) and makes the take:
 *
 *   the .webm / .ogg / .mp4 -> a mono 48 kHz 16-bit WAV (what every part of the export reads, with a true length -
 *   MediaRecorder files carry none), the first `lead` seconds cut off (the pre-roll the timeline played before the
 *   record point + the latency of what you heard, so the take sits where you spoke), at most `len` seconds kept (a
 *   punch-in between the in / out marks), then its loudest peak measured (ffmpeg volumedetect) - 0 dBFS or above means
 *   it clipped and the page says so.
 *
 * The WAV goes in the project's Assets and is linked into sound/ (lib/assetLibrary.js adoptUpload - the same place an
 * upload goes), so the NAME works on the timeline, in the export and in the Assets dock.
 *
 * Pure (tested): wavArgs(src, out, {lead, len, mono}), parsePeak(stderr), safeBase(name), CLIP_DB.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const sc = require("./screenCap");
const core = require("./core");

const CLIP_DB = -0.05;           // a peak at or above this (dBFS) has clipped (volumedetect says -0.0 at full scale)
const MAX_LEAD = 30;             // seconds - more than this is a wrong number, not a pre-roll
const EXT = { "audio/webm": ".webm", "video/webm": ".webm", "audio/ogg": ".ogg", "audio/mp4": ".m4a", "video/mp4": ".m4a" };

const num = (v, d, lo, hi) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };

/** "Voice-over" -> "Voice-over" ; "a/b:c" -> "a_b_c" ; empty -> "VO" (a file name part, no extension) */
function safeBase(name) {
  const s = String(name == null ? "" : name).replace(/[^A-Za-z0-9._ -]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 40);
  return s.replace(/^[.\s]+/, "") || "VO";
}

/** The ffmpeg arguments for one take (pure). -ss after -i: cut on the decoded sound, to the sample. */
function wavArgs(src, out, o) {
  const opt = o || {};
  const lead = num(opt.lead, 0, 0, MAX_LEAD);
  const len = num(opt.len, 0, 0, 24 * 3600);
  const a = ["-y", "-hide_banner", "-loglevel", "error", "-fflags", "+genpts", "-i", src, "-vn", "-map", "0:a:0"];
  if (lead > 0) a.push("-ss", lead.toFixed(3));
  if (len > 0) a.push("-t", len.toFixed(3));
  a.push("-af", "aresample=async=1:first_pts=0");
  if (opt.mono !== false) a.push("-ac", "1");
  a.push("-ar", "48000", "-c:a", "pcm_s16le", out);
  return a;
}

/** volumedetect's report -> the loudest peak in dBFS (null when it is not there) */
function parsePeak(err) {
  const m = /max_volume:\s*(-?(?:inf|[0-9.]+))\s*dB/i.exec(String(err || ""));
  if (!m) return null;
  return /inf/i.test(m[1]) ? -Infinity : parseFloat(m[1]);
}

function run(bin, args) {
  return new Promise((resolve) => {
    const { spawn } = require("child_process");
    let err = "", p;
    try { p = spawn(bin, args, { windowsHide: true }); } catch (e) { return resolve({ code: -1, err: e.message }); }
    p.stderr.on("data", (d) => { err += d; if (err.length > 16000) err = err.slice(-16000); });
    p.on("error", (e) => resolve({ code: -1, err: e.message }));
    p.on("close", (code) => resolve({ code, err: err.trim() }));
  });
}

/** a recording session for a take -> {id}; `type` is the MediaRecorder's mimeType (decides the temp file's extension) */
function start(type) {
  const base = String(type || "").split(";")[0].trim().toLowerCase();
  return sc.start(null, EXT[base] || ".webm");
}
const append = (id, buf) => sc.append(id, buf);
const cancel = (id) => sc.cancel(id);

/**
 * The take -> {name, duration, peak, clipped, lead, len} (or {error, status}).
 * o: {lead (s), len (s, 0 = all), name (the clip's base name), mono (default true), ffmpeg, project}
 */
async function finish(id, o) {
  const opt = o || {};
  const s = sc.take(id);
  if (!s) return { error: "no such take (it was finished, cancelled or timed out)", status: 404 };
  const gone = () => { try { fs.unlinkSync(s.file); } catch { /* gone */ } };
  if (!s.bytes) { gone(); return { error: "nothing was recorded - check the microphone (its level meter must move)", status: 400 }; }
  const ff = opt.ffmpeg || "ffmpeg";
  const lead = num(opt.lead, 0, 0, MAX_LEAD), len = num(opt.len, 0, 0, 24 * 3600);
  const base = `${safeBase(opt.name)}_${sc.stamp(new Date(s.started))}`;
  const tmp = path.join(os.tmpdir(), `bitgen-vo-${process.pid}-${Date.now().toString(36)}`);
  fs.mkdirSync(tmp, { recursive: true });
  const wav = path.join(tmp, base + ".wav");
  const clean = () => { gone(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* gone */ } };
  const r = await run(ff, wavArgs(s.file, wav, { lead, len, mono: opt.mono }));
  if (r.code !== 0 || !fs.existsSync(wav)) {
    clean();
    const why = (r.err || `ffmpeg exited ${r.code}`).split("\n").slice(-2).join(" ");
    return { error: `the take could not be converted (${why})`, status: 400 };
  }
  // measured before it is kept: a lead past the end leaves a header and no sound - never an empty asset
  if (!(core.probeDuration(wav) > 0.02)) {
    clean();
    return { error: lead > 0 ? `the take is shorter than its ${lead.toFixed(2)} s pre-roll + latency - record a little longer`
      : "nothing was recorded - check the microphone (its level meter must move)", status: 400 };
  }
  const v = await run(ff, ["-hide_banner", "-nostats", "-i", wav, "-af", "volumedetect", "-f", "null", "-"]);
  const peak = parsePeak(v.err);
  let placed;
  try {
    try { core.ensureProject(core.getProject()); } catch { /* the folders are made below */ }
    const lib = require("./assetLibrary");
    placed = lib.adoptUpload(lib.forCore(core), wav, base + ".wav", "p");
  } catch (e) { clean(); return { error: `the take could not be saved: ${e.message}`, status: 500 }; }
  clean();
  const p = path.join(core.pDir(placed.kind), placed.name);
  const duration = core.probeDuration(p);
  return { name: placed.name, duration, peak: peak === -Infinity ? null : peak, clipped: peak != null && peak >= CLIP_DB,
           silent: peak === -Infinity || (peak != null && peak < -60), lead, len };
}

module.exports = { CLIP_DB, MAX_LEAD, EXT, safeBase, wavArgs, parsePeak, start, append, cancel, finish };
