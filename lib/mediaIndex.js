// bitGen Studio — lib/mediaIndex.js (3.35.0, EDITOR-GAP Round 2 item 3): WHAT IS IN EVERY FILE, its stars and its tags.
// Tim: "go next" -> "AI search of all media ("the shot with the red car at night") + ratings / tags / smart bins".
//   ALL MEDIA   the Assets (project + global, pictures / videos / sounds - lib/assetLibrary.list) and the Gallery (the
//               project's renders: core.outputDirs() + web/downloads). A file is keyed "<src>/<name>", src = images |
//               video | sound (Assets) or output (Gallery).
//   THE INDEX   projects/<name>/media_index.json  {v: 1, items: {key: {rating 0-5, flag "" | pick | reject, tags [yours],
//               auto [the vision model's], desc, descSig, prompt, promptSig, words, wordsSig, at}}} - per project (a
//               global asset is rated in the project you rate it in). sig = size:mtime, so a changed file is looked at
//               again. A file deleted from disk keeps nothing: the next index run prunes it.
//   ✨ INDEX JOB start(o, deps) -> {id}: for each file not looked at yet (o.keys = just those, o.force = again):
//               1. the prompt it was made with (lib/mediaMeta.lookup - this app's own job record, PNG text, file tags)
//               2. the VISION model (lib/captioner - the prompt docker's vision model, Settings ▸ Add-ons ▸ WeVisOne-VL)
//                  describes it for search: a picture as it is, a video by 3 frames (15 / 50 / 85 %), in batches of
//                  BATCH so the model loads once a batch; its "TAGS:" line becomes the file's auto tags
//               3. the words said in a video or a sound (lib/captions.transcript - faster-whisper, cached per file)
//               when that part is installed (o.vision false / o.words false = skip that step).
//               job(id) -> {state running | done | error | cancelled, step, done, total, log, result}   cancel(id)
//   setMeta(keys, {rating, flag, tags, add, remove}) · entries() -> the search list · stats()
//   PURE: parseDesc(text) -> {desc, tags}, sigOf(st), framesAt(dur), pending(list, store, o)
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const S = require("./mediaSearch");

const FILE = "media_index.json";
const BATCH = 8;
const KIND_RX = { images: /\.(png|jpe?g|bmp|gif|avif|webp)$/i, video: /\.(webm|avi|mp4|mkv|mov|m4v)$/i, sound: /\.(mp3|wav|flac|ogg|opus|m4a|aac)$/i };
const SEARCH_PROMPT = "Describe this picture so it can be found later in a media library: the main subjects and what they "
  + "are doing, their colours, the place, indoors or outdoors, the time of day and the light, the weather, the camera "
  + "framing and any readable text. Two or three plain sentences, no preamble. Then one last line that starts with TAGS: "
  + "and gives 5 to 12 single lower-case words for it, separated by commas.";
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });

/* ---------- pure */
/** the vision model's answer -> {desc, tags} (its TAGS: line taken off) */
function parseDesc(text) {
  let t = String(text || "").replace(/\r/g, "").replace(/\*\*/g, "").trim(), tags = [];
  const m = /^[ \t]*(?:#+\s*)?tags?\s*[:：]\s*(.+)$/im.exec(t);
  if (m) {
    tags = [...new Set(m[1].split(/[,;、，]/).map(S.tagName).filter((x) => x && x.length > 1))].slice(0, 12);
    t = (t.slice(0, m.index) + t.slice(m.index + m[0].length)).trim();
  }
  return { desc: t.replace(/\s*\n+\s*/g, " ").slice(0, 1500), tags };
}
const sigOf = (st) => (st ? st.size + ":" + Math.round(+st.mtimeMs || +st.mtime * 1000 || 0) : "");
/** where to look at a video: 15 / 50 / 85 % (one frame when it is shorter than a second) */
function framesAt(dur) { const d = +dur || 0; return d < 1 ? [0] : [0.15, 0.5, 0.85].map((f) => Math.round(d * f * 100) / 100); }
/** the files the job has to do: not described (or changed since), the asked keys, or all with force */
function pending(list, store, o) {
  const want = o && Array.isArray(o.keys) && o.keys.length ? new Set(o.keys) : null;
  return list.filter((f) => {
    if (want && !want.has(f.key)) return false;
    if (o && o.force) return true;
    const e = (store.items || {})[f.key] || {};
    if (f.kind === "sound") return e.promptSig !== f.sig;          // the words said: the job hears every changed one when Whisper is here
    return e.descSig !== f.sig || e.promptSig !== f.sig;
  });
}

/* ---------- the store */
function core() { return require("./core"); }
function fileOf(d) { return (d && d.file) || path.join(core().projDir(core().getProject()), FILE); }
function load(d) {
  try { const j = JSON.parse(fs.readFileSync(fileOf(d), "utf8")); if (j && j.items && typeof j.items === "object") return j; } catch { /* none yet */ }
  return { v: 1, items: {} };
}
function save(store, d) {
  const f = fileOf(d);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(store));
  fs.renameSync(tmp, f);
}
function clean(e) {
  for (const k of Object.keys(e)) if (e[k] === "" || e[k] == null || (Array.isArray(e[k]) && !e[k].length) || (k === "rating" && !e[k])) delete e[k];
  return e;
}

/** every file of all media: [{key, src, kind, name, path, mtime (s), size, sig, scope, group}] */
function gather() {
  const C = core(), out = [], seen = new Set();
  const push = (src, kind, name, p, extra) => {
    const key = src + "/" + name;
    if (seen.has(key)) return;
    let st; try { st = fs.statSync(p); } catch { return; }
    if (!st.isFile()) return;
    seen.add(key);
    out.push(Object.assign({ key, src, kind, name, path: p, mtime: Math.round(st.mtimeMs) / 1000, size: st.size, sig: sigOf(st) }, extra || {}));
  };
  try { C.ensureProject(C.getProject()); } catch { /* listing still works */ }
  try {
    const L = require("./assetLibrary"), lists = L.list(L.forCore(C), "all");
    for (const kind of ["images", "video", "sound"]) for (const a of lists[kind] || []) push(kind, kind, a.name, path.join(C.pDir(kind), a.name), { scope: a.scope || "project", group: a.group || "" });
  } catch { /* no assets */ }
  const dirs = C.outputDirs().concat([path.join(C.projDir(C.getProject()), "web", "downloads")]);
  for (const d of dirs) {
    let names = [];
    try { names = fs.readdirSync(d); } catch { continue; }
    for (const n of names) {
      const kind = Object.keys(KIND_RX).find((k) => KIND_RX[k].test(n));
      if (kind && !n.startsWith(".")) push("output", kind, n, path.join(d, n));
    }
  }
  return out;
}
/** the search list: every file with what the index knows of it */
function entries(d, files) {
  const st = load(d), list = files || (d && d.gather ? d.gather : gather)();
  return list.map((f) => {
    const e = st.items[f.key] || {};
    return { key: f.key, src: f.src, kind: f.kind, name: f.name, mtime: f.mtime, size: f.size, scope: f.scope || "", group: f.group || "",
             rating: +e.rating || 0, flag: e.flag || "", tags: e.tags || [], auto: e.auto || [], desc: e.desc || "",
             prompt: e.prompt || "", words: e.words || "", stale: !!(e.descSig && e.descSig !== f.sig) };
  });
}
function stats(d) {
  const files = (d && d.gather ? d.gather : gather)(), list = entries(d, files), todo = pending(files, load(d), {}).length;
  return { total: list.length, described: list.filter((x) => x.desc).length, pending: todo,
           rated: list.filter((x) => x.rating).length, tagged: list.filter((x) => x.tags.length).length,
           tags: [...new Set(list.flatMap((x) => x.tags.concat(x.auto)))].sort() };
}
/** stars, flag and tags for some files: m = {rating 0-5, flag "" | pick | reject, tags [replace], add [..], remove [..]} */
function setMeta(keys, m, d) {
  const ks = (Array.isArray(keys) ? keys : [keys]).map(String).filter((k) => /^(images|video|sound|output)\/[^/\\]+$/.test(k));
  if (!ks.length) throw bad("no files given");
  const o = m || {}, st = load(d);
  for (const k of ks) {
    const e = st.items[k] || (st.items[k] = {});
    if (o.rating != null) { const r = Math.round(+o.rating); if (!(r >= 0 && r <= 5)) throw bad("a rating is 0 to 5 stars"); e.rating = r; }
    if (o.flag != null) { if (!["", "pick", "reject"].includes(String(o.flag))) throw bad("a flag is pick, reject or none"); e.flag = String(o.flag); }
    const tg = (a) => (Array.isArray(a) ? a : String(a || "").split(",")).map(S.tagName).filter(Boolean);
    if (o.tags != null) e.tags = [...new Set(tg(o.tags))];
    if (o.add != null) e.tags = [...new Set((e.tags || []).concat(tg(o.add)))];
    if (o.remove != null) { const rm = new Set(tg(o.remove)); e.tags = (e.tags || []).filter((t) => !rm.has(t)); e.auto = (e.auto || []).filter((t) => !rm.has(t)); }
    e.at = Date.now();
    clean(e);
    if (!Object.keys(e).filter((x) => x !== "at").length) delete st.items[k];
  }
  save(st, d);
  return { ok: true, items: ks.map((k) => Object.assign({ key: k }, st.items[k] || {})) };
}

/* ---------- the ✨ index job */
const JOBS = new Map();
let running = null;
function defaults() {
  const C = core();
  return {
    gather,
    visionReady: async () => {
      try { if (await require("./gpuSplit").llmTarget("vlm")) return true; } catch { /* local */ }
      try { return require("./captioner").scan(C).length > 0; } catch { return false; }
    },
    asrReady: async () => { try { return !!(await require("./asr").status()).installed; } catch { return false; } },
    describe: (files) => require("./captioner").describe(C, files),
    prompt: (f) => { try { const h = require("./mediaMeta").lookup({ src: f.src, name: f.name }); return (h && h.meta && h.meta.prompt) || ""; } catch { return ""; } },
    words: async (f) => {
      const r = await require("./captions").transcript(f.name);
      return (r.segments || []).map((s) => String(s.text || "").trim()).filter(Boolean).join(" ");
    },
    duration: (p) => C.probeDuration(p),
    frame: (p, at, out) => {
      const r = require("child_process").spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", String(at), "-i", p, "-frames:v", "1",
        "-vf", "scale='min(768,iw)':-2", "-q:v", "3", out], { encoding: "utf8" });
      if (r.status !== 0 || !fs.existsSync(out)) throw new Error("no frame at " + at + " s" + (r.stderr ? ": " + String(r.stderr).trim().slice(0, 160) : ""));
      return out;
    },
  };
}
function job(id) {
  const j = JOBS.get(String(id));
  if (!j) throw bad("no such index job", 404);
  return { id: j.id, state: j.state, step: j.step, done: j.done, total: j.total, log: j.log.slice(-60), result: j.result, error: j.error };
}
function cancel(id) { const j = JOBS.get(String(id)); if (!j) throw bad("no such index job", 404); if (j.state === "running") j.stop = true; return { ok: true }; }
/** o = {keys, force, vision (true), words (true)} */
function start(o0, depsIn) {
  if (running && running.state === "running") throw bad("an index run is going already", 409);
  const o = o0 || {}, deps = Object.assign(defaults(), depsIn || {});
  const id = crypto.randomBytes(6).toString("hex");
  const j = { id, state: "running", step: "listing", done: 0, total: 0, log: [], result: { described: 0, prompts: 0, words: 0, skipped: [] }, error: "", stop: false };
  JOBS.set(id, j); running = j;
  if (JOBS.size > 20) JOBS.delete(JOBS.keys().next().value);
  const say = (t) => { j.log.push(String(t)); if (j.log.length > 400) j.log.shift(); };
  const stopIf = () => { if (j.stop) throw Object.assign(new Error("cancelled"), { cancelled: true }); };
  (async () => {
    const list = await deps.gather();
    const st = load(deps);
    const known = new Set(list.map((f) => f.key));
    for (const k of Object.keys(st.items)) if (!known.has(k)) delete st.items[k];          // a file gone from disk keeps nothing
    const todo = pending(list, st, o);
    const ent = (f) => st.items[f.key] || (st.items[f.key] = {});
    const want = Array.isArray(o.keys) && o.keys.length ? new Set(o.keys) : null;
    const asr = o.words !== false ? await deps.asrReady() : false;
    const hears = asr ? list.filter((f) => (f.kind === "sound" || f.kind === "video") && (!want || want.has(f.key))
      && (o.force || (st.items[f.key] || {}).wordsSig !== f.sig)) : [];
    const extra = hears.filter((f) => !todo.includes(f)).length;
    j.total = todo.length + extra;
    say(j.total ? j.total + " file(s) to look at" : "every file is indexed already");
    // 1. the prompt each was made with
    j.step = "prompts";
    for (const f of todo) {
      stopIf();
      const e = ent(f);
      if (e.promptSig === f.sig && !o.force) continue;
      const p = String((await deps.prompt(f)) || "").slice(0, 2000);
      if (p) { e.prompt = p; j.result.prompts++; } else delete e.prompt;
      e.promptSig = f.sig;
    }
    save(st, deps);
    // 2. the vision model, in batches
    const looks = todo.filter((f) => f.kind !== "sound" && (o.force || ent(f).descSig !== f.sig));
    const vis = o.vision !== false && looks.length ? await deps.visionReady() : false;
    if (looks.length && !vis) say(o.vision === false ? "pictures and videos: skipped (no vision model this run)" : "pictures and videos: no vision model - Settings ▸ Add-ons ▸ WeVisOne-VL");
    if (vis) {
      j.step = "looking";
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "h3mf-"));
      try {
        const queue = looks.slice();
        while (queue.length) {
          stopIf();
          const batch = queue.splice(0, BATCH), shots = [];          // shots: {f, at, path}
          for (const f of batch) {
            try {
              if (f.kind === "images" && /\.(png|jpe?g)$/i.test(f.name)) shots.push({ f, at: null, path: f.path });
              else if (f.kind === "images") shots.push({ f, at: 0, path: deps.frame(f.path, 0, path.join(tmp, crypto.randomBytes(5).toString("hex") + ".jpg")) });
              else for (const at of framesAt(await deps.duration(f.path))) shots.push({ f, at, path: deps.frame(f.path, at, path.join(tmp, crypto.randomBytes(5).toString("hex") + ".jpg")) });
            } catch (e) { j.result.skipped.push({ key: f.key, why: String(e.message || e) }); say("⚠ " + f.name + ": " + (e.message || e)); }
          }
          if (!shots.length) { j.done += batch.length; continue; }
          say("looking at " + batch.map((f) => f.name).join(", "));
          const texts = await deps.describe(shots.map((s) => ({ path: s.path, mimetype: /\.png$/i.test(s.path) ? "image/png" : "image/jpeg",
            originalname: s.f.name, prompt: SEARCH_PROMPT, max_tokens: s.f.kind === "video" ? 220 : 320 })));
          for (const f of batch) {
            const mine = shots.map((s, i) => ({ s, t: texts[i] })).filter((x) => x.s.f === f && x.t);
            if (!mine.length) continue;
            const parts = mine.map((x) => parseDesc(x.t));
            const e = ent(f);
            e.desc = parts.length === 1 ? parts[0].desc
              : parts.map((p, i) => ["At the start", "In the middle", "At the end"][i] + ": " + p.desc).join(" ").slice(0, 2400);
            e.auto = [...new Set(parts.flatMap((p) => p.tags))].slice(0, 16);
            e.descSig = f.sig; e.at = Date.now();
            clean(e);
            j.result.described++;
          }
          j.done += batch.length;
          save(st, deps);
        }
      } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ } }
    }
    // 3. the words said
    if (!asr && o.words !== false && todo.some((f) => f.kind !== "images")) say("the words said: speech to text (Whisper) is not installed - skipped");
    j.done = Math.max(j.done, todo.filter((f) => f.kind !== "sound").length);
    if (hears.length) {
      j.step = "listening";
      for (const f of hears) {
        stopIf();
        try {
          const w = String((await deps.words(f)) || "").slice(0, 6000);
          const e = ent(f);
          if (w) { e.words = w; j.result.words++; } else delete e.words;
          e.wordsSig = f.sig;
          say("heard " + f.name + (w ? " - " + w.split(/\s+/).length + " words" : " - no speech"));
        } catch (e) { j.result.skipped.push({ key: f.key, why: String(e.message || e) }); say("⚠ " + f.name + ": " + (e.message || e)); }
        if (f.kind === "sound" || !todo.includes(f)) j.done = Math.min(j.total, j.done + 1);
        save(st, deps);
      }
    }
    for (const k of Object.keys(st.items)) clean(st.items[k]);
    save(st, deps);
    j.done = j.total;
    j.step = "done";
    j.state = "done";
    say("done - " + j.result.described + " described, " + j.result.prompts + " prompts, " + j.result.words + " heard");
  })().catch((e) => {
    if (e && e.cancelled) { j.state = "cancelled"; say("cancelled"); return; }
    j.state = "error"; j.error = String((e && e.message) || e); say("✗ " + j.error);
  });
  return { id };
}

module.exports = { FILE, BATCH, SEARCH_PROMPT, KIND_RX, parseDesc, sigOf, framesAt, pending, load, save, gather, entries, stats, setMeta,
                   start, job, cancel, fileOf };
