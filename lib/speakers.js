// bitGen Studio — lib/speakers.js (3.33.0, EDITOR-GAP Round 2 item 2): 🗣 WHO SPEAKS WHEN in a file. The captions
// (lib/captions.js build with {speakers: true}) ask it for each file that speaks: the transcript's words (cached per file)
// get a speaker each, from voice fingerprints (lib/speakersAddon.js - downloaded only the first time it is used).
//   detect(name, {n, words, fresh}, deps) -> {labels: [per word], count, cached}    kept beside the transcript:
//   <transcripts>/<stem>.speakers.json, keyed by the file's size + time and n
//   MAX_SPEAKERS
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");

const MAX_SPEAKERS = 8;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });

function realDeps() {
  const A = require("./speakersAddon");
  return {
    find: (n) => require("./asr").findAsset(n),
    outDir: () => require("./asr").OUT_DIR(),
    present: () => A.present(),
    paths: () => A.paths(),
    run: (cmd, args, o) => require("./setupExec").run(cmd, args, o),
    helper: () => path.join(__dirname, "..", "scripts", "speakers_local.py"),
  };
}
async function detect(name, opts, depsIn) {
  const d = Object.assign(realDeps(), depsIn || {}), o = opts || {};
  const src = d.find(name);
  if (!src) throw bad("not in this project: " + name, 404);
  const words = (o.words || []).filter((w) => w && Number.isFinite(+w.start) && Number.isFinite(+w.end));
  if (!words.length) return { labels: [], count: 0, cached: false };
  const n = o.n ? Math.max(1, Math.min(MAX_SPEAKERS, Math.round(+o.n))) : null;
  const st = fs.statSync(src), key = `${st.size}:${Math.round(st.mtimeMs)}:${n || "auto"}:${words.length}`;
  const stem = path.basename(src).replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9._ -]+/g, "_");
  const cache = path.join(d.outDir(), stem + ".speakers.json");
  try { const j = JSON.parse(fs.readFileSync(cache, "utf8")); if (j.key === key && Array.isArray(j.labels) && j.labels.length === words.length && !o.fresh) return { labels: j.labels, count: j.count, cached: true }; } catch { /* none */ }
  if (!d.present()) throw bad("speaker detection is not installed - it downloads the first time (Settings ▸ Add-ons ▸ 🗣 Speaker detection)", 409);
  const P = d.paths(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bitgen-spk-"));
  try {
    const wav = path.join(tmp, "a.wav"), job = path.join(tmp, "job.json"), out = path.join(tmp, "out.json");
    if (await d.run("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", src, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav], { timeout: 20 * 60000 }) !== 0 || !fs.existsSync(wav))
      throw bad("could not read the sound of " + name, 422);
    fs.writeFileSync(job, JSON.stringify({ wav, words: words.map((w) => ({ start: +w.start, end: +w.end })), n, thr: 0.45, model: P.model }));
    const lines = [];
    const rc = await d.run(P.python, [d.helper(), job, out], { log: (l) => lines.push(String(l)), timeout: 60 * 60000, env: Object.assign({}, process.env, { PYTHONUTF8: "1" }) });
    if (rc !== 0 || !fs.existsSync(out)) throw bad("speaker detection failed: " + (lines.slice(-3).join(" | ").slice(-300) || "no answer"), 500);
    const r = JSON.parse(fs.readFileSync(out, "utf8"));
    const labels = (r.labels || []).map((x) => Math.max(0, Math.min(MAX_SPEAKERS - 1, x | 0)));
    if (labels.length !== words.length) throw bad("speaker detection gave " + labels.length + " labels for " + words.length + " words", 500);
    const count = labels.length ? Math.max(...labels) + 1 : 0;
    try { fs.writeFileSync(cache, JSON.stringify({ key, labels, count })); } catch { /* not kept - still used */ }
    return { labels, count, cached: false };
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* left */ } }
}
module.exports = { MAX_SPEAKERS, detect };
