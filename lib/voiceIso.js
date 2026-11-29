// bitGen Studio — lib/voiceIso.js (3.26.0): 🎙 VOICE ISOLATOR as a timeline clip effect (Premiere's Enhance Speech).
//
// Tim: "continue with the commercial stuff" -> docs/EDITOR-GAP.md R1.4. A clip's sound with only the voice kept, made ONCE per
// file and amount by scripts/voice_isolate.py in the 🎙 Voice conversation add-on's venv (Inworld's Voice Isolator, 2.919 -
// lib/voiceKitAddon.js) and kept in <project>/cache/isolate/<stem>_<key>.wav (as long as the source, 48 kHz stereo). The
// compile plays it in the clip's place (lib/clipFx.js forJob / soundKeys add iso_file; scripts/clipfx_render.py uses it as the
// clip's sound - its in / out / speed as they are), and the 🎧 before / after preview plays it.
//
//   want({name, amount}) -> {state: "ready" | "working" | "failed" | "missing", file, progress, error, need}
//                           "missing" = the add-on (or its isolator) is not installed: need = {addon, label} for the
//                           Download / Cancel box
//   ready(name, amount)  -> the made file's path | null           keyOf(file, amount) -> the cache key (size + time + amount)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

function core() { return require("./core"); }
function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
const jobs = new Map();          // out path -> {state, progress, error}
const amt = (a) => Math.round(Math.max(0, Math.min(1, +a || 0)) * 100) / 100;

function dir() {
  const c = core(), d = path.join(c.projDir(c.getProject()), "cache", "isolate");
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function keyOf(file, amount) {
  let st = { size: 0, mtimeMs: 0 }; try { st = fs.statSync(file); } catch { /* gone */ }
  return crypto.createHash("sha1").update([path.resolve(file), st.size, Math.round(st.mtimeMs), amt(amount)].join("|")).digest("hex").slice(0, 12);
}
function outOf(file, amount) { return path.join(dir(), path.basename(file).replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_").slice(0, 60) + "_" + keyOf(file, amount) + ".wav"); }
function srcOf(name) { return name ? require("./asr").findAsset(String(name)) : null; }

/** the made file for a clip (null when not made yet) */
function ready(name, amount) {
  if (!(amt(amount) > 0)) return null;
  const src = srcOf(name); if (!src) return null;
  const out = outOf(src, amount);
  return fs.existsSync(out) && !jobs.has(out) ? out : null;
}
function kit() {
  const K = require("./voiceKitAddon"), s = K.status();
  return { K, s, ok: !!(s.installed && s.isolator) };
}
function want(o) {
  const a = amt(o && o.amount);
  if (!(a > 0)) throw bad("how much of the voice to keep? (amount above 0)");
  const src = srcOf(o && o.name); if (!src) throw bad("not in this project: " + ((o && o.name) || "(none)"), 404);
  const out = outOf(src, a);
  const j = jobs.get(out);
  if (j) return Object.assign({ file: out }, j);
  if (fs.existsSync(out)) return { state: "ready", file: out, progress: 1 };
  const k = kit();
  if (!k.ok) return { state: "missing", need: { addon: "voicekit", label: "🎙 Voice conversation (Inworld's Voice Isolator)" },
    error: k.s.installed ? "the Voice Isolator did not load in the 🎙 Voice conversation add-on - reinstall it" : "the Voice Isolator comes with the 🎙 Voice conversation add-on - it is not installed yet" };
  const job = { state: "working", progress: 0, error: "" };
  jobs.set(out, job);
  const tmp = out + ".part.wav";
  const p = spawn(k.K.paths().python, [path.join(core().resolvePath("scripts"), "voice_isolate.py"), src, tmp, String(a), "auto"], { windowsHide: true });
  let buf = "";
  p.stdout.on("data", (d) => {
    buf += d; const lines = buf.split("\n"); buf = lines.pop();
    for (const l of lines) { try { const m = JSON.parse(l); if (m.progress != null) job.progress = +m.progress; if (m.error) job.error = m.error; } catch { /* not ours */ } }
  });
  p.stderr.on("data", (d) => { const t = String(d).trim(); if (t && !job.error) job.lastErr = t.split("\n").pop().slice(0, 300); });
  p.on("close", (code) => {
    if (code === 0 && fs.existsSync(tmp)) { try { fs.renameSync(tmp, out); jobs.delete(out); return; } catch (e) { job.error = e.message; } }
    job.state = "failed"; job.error = job.error || job.lastErr || "the Voice Isolator stopped (code " + code + ")";
    try { fs.unlinkSync(tmp); } catch { /* none */ }
    setTimeout(() => jobs.delete(out), 60000);        // a failed one can be tried again after a minute (or at once with retry)
  });
  p.on("error", (e) => { job.state = "failed"; job.error = e.message; });
  return Object.assign({ file: out }, job);
}
/** a failed job forgotten now (↻) */
function retry(o) { const src = srcOf(o && o.name); if (src) jobs.delete(outOf(src, amt(o && o.amount))); return want(o); }

module.exports = { want, retry, ready, keyOf, outOf, amt };
