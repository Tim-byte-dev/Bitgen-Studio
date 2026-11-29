// bitGen Studio — lib/lookFx.js (3.37.0, EDITOR-GAP Round 2 item 5): 🎯 AI FOCUS and 🙂 FACE RETOUCH on a clip - its LOOK FILE.
//
// Tim: "ok lets do next" -> "AI focus / depth of field and face retouch on video". A clip's ✨ Effects ▸ 🎯 Focus / 🙂 Face retouch
// (static/clipfx.js normFocus / normRetouch) are made ONCE per source file and settings by scripts/look_fx.py in the add-on's
// venv (lib/lookAddon.js - Depth Anything V2 Small, YuNet) as the WHOLE source, same times and sound:
// <project>/cache/look/<stem>_<key>.mp4. The canvas plays it in the clip's place (ext/timelinedock/tlfocus.js) and so does the
// compile (lib/clipFx.js forJob -> fx.look_file; scripts/clipfx_render.py renders the clip from it - its in / out, speed,
// grade and the other effects as they are). One made at a time (they are CPU work); the others wait their turn.
//   want({name, focus, retouch, retry}) -> {state: "ready" | "working" | "queued" | "failed" | "missing", file, url, progress, error, need}
//                                   "missing" = the add-on part is not here: need = {addon: "look", items: [depth | face]}
//   ready(name, vfx) -> the made file's path | null       settings(vfx) -> {focus, retouch} | null      keyOf(src, s)
//   fileFor(file) -> a made file's path (the route serves it) | null
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const FX = require("../static/clipfx.js");

function core() { return require("./core"); }
function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
const jobs = new Map();               // out path -> {state, progress, error}
let chain = Promise.resolve();        // one at a time

function dir() {
  const c = core(), d = path.join(c.projDir(c.getProject()), "cache", "look");
  fs.mkdirSync(d, { recursive: true });
  return d;
}
/** the look a clip's effects ask for ({focus, retouch} normalized) or null */
function settings(vfx) {
  const v = vfx || {}, f = FX.normFocus(v.focus), r = FX.normRetouch(v.retouch);
  if (!f && !r) return null;
  const o = {}; if (f) o.focus = f; if (r) o.retouch = r;
  return o;
}
function keyOf(src, s) {
  let st = { size: 0, mtimeMs: 0 }; try { st = fs.statSync(src); } catch { /* gone */ }
  const h = crypto.createHash("sha1").update(JSON.stringify([path.basename(src), st.size, Math.round(st.mtimeMs), s])).digest("hex").slice(0, 16);
  return path.basename(src).replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_").slice(0, 40) + "_" + h + ".mp4";
}
function srcOf(name) {
  const n = path.basename(String(name || ""));
  if (!n) throw bad("which clip? (name)");
  const src = require("./asr").findAsset(n);
  if (!src) throw bad("not in this project: " + n, 404);
  return src;
}
function need(s, deps) {
  const A = (deps && deps.addon) || require("./lookAddon"), items = [];
  if (s.focus && !A.present("depth")) items.push("depth");
  if (s.retouch && !A.present("face")) items.push("face");
  return items;
}
function ready(name, vfx) {
  const s = settings(vfx); if (!s) return null;
  let src; try { src = srcOf(name); } catch { return null; }
  const out = path.join(dir(), keyOf(src, s));
  return fs.existsSync(out) && fs.statSync(out).size > 0 ? out : null;
}
function fileFor(file) {
  const f = path.basename(String(file || ""));
  if (!/^[\w.-]+\.mp4$/.test(f)) return null;
  const p = path.join(dir(), f);
  return fs.existsSync(p) ? p : null;
}
function want(o, deps) {
  const d = deps || {};
  const s = settings({ focus: o && o.focus, retouch: o && o.retouch });
  if (!s) throw bad("nothing to make - turn on 🎯 Focus or 🙂 Face retouch");
  const src = srcOf(o && o.name), file = keyOf(src, s), out = path.join(dir(), file), url = "/api/clipfx/look/file/" + encodeURIComponent(file);
  if (fs.existsSync(out) && fs.statSync(out).size > 0) return { state: "ready", file, url, progress: 1 };
  const j0 = jobs.get(out);
  // a failed one stays failed (said) until asked again on purpose (o.retry - the page sends it when you change a setting)
  if (j0 && (j0.state !== "failed" || !(o && o.retry))) return { state: j0.state, file, url, progress: j0.progress, error: j0.error || "" };
  const items = need(s, d);
  if (items.length) return { state: "missing", file, url, need: { addon: "look", items }, error: "the " + items.join(" + ") + " part of 🎯 Focus & 🙂 face retouch is not installed" };
  const A = d.addon || require("./lookAddon"), P = A.paths();
  const job = { state: "queued", progress: 0, error: "" };
  jobs.set(out, job);
  chain = chain.then(() => run(src, out, s, P, job, d)).catch(() => { /* the job says what went wrong */ });
  return { state: job.state, file, url, progress: 0 };
}
function run(src, out, s, P, job, d) {
  return new Promise((resolve) => {
    job.state = "working";
    const tmp = out.replace(/\.mp4$/, ".part.mp4"), optFile = out.replace(/\.mp4$/, ".json");
    fs.writeFileSync(optFile, JSON.stringify(Object.assign({}, s, { models: { depth: P.depth, face: P.face } })));
    const spawn = d.spawn || require("child_process").spawn;
    const script = d.script || path.join(__dirname, "..", "scripts", "look_fx.py");
    let err = "", buf = "";
    const ch = spawn(d.python || P.python, [script, src, tmp, optFile], { windowsHide: true, env: Object.assign({}, process.env, { PYTHONUTF8: "1" }) });
    ch.stdout.on("data", (b) => {
      buf += b.toString();
      const lines = buf.split(/\r?\n/); buf = lines.pop();
      for (const l of lines) { const m = /^PROG (\d+) (\d+)/.exec(l); if (m) job.progress = Math.min(1, +m[1] / Math.max(1, +m[2])); }
    });
    ch.stderr.on("data", (b) => { err = (err + b.toString()).slice(-2000); });
    ch.on("error", (e) => { job.state = "failed"; job.error = "the add-on's Python did not start: " + e.message; resolve(); });
    ch.on("close", (code) => {
      try { fs.unlinkSync(optFile); } catch { /* fine */ }
      if (code === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size > 0) {
        fs.renameSync(tmp, out); job.state = "ready"; job.progress = 1; jobs.delete(out);
      } else {
        try { fs.unlinkSync(tmp); } catch { /* none */ }
        job.state = "failed"; job.error = (err.trim().split(/\r?\n/).filter(Boolean).pop() || "look_fx.py stopped (" + code + ")").slice(0, 300);
      }
      resolve();
    });
  });
}
module.exports = { want, ready, fileFor, settings, keyOf, need, dir };
