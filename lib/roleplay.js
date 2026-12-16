// bitGen Studio — lib/roleplay.js (3.421.0): 🎭 IMMERSIVE ROLEPLAY - a specialist stays in the scene, and 🔊 SOUNDS ARE HEARD, NOT
// DESCRIBED: "the tyres screech" becomes the sound of tyres screeching, "it's raining" the rain itself, looping under the talk.
// Tim (16 Dec, verbatim): "for the roleplay, can we have the sound fx made instead of the character describing, like instead of say the
// car wheels are screeching, have a sfx of the car wheels screeching, or its raining, have the sfx play" and "make the roleplay immersive"
//
//   block()        what every character is told while 🎭 Immersive is on (the page's switch - lib/characterMind.js talk x.immersive):
//                  stay in the scene, speak as out loud, short *actions*, the senses, the place / time / look carry on, react and let
//                  things happen - and SOUND CUES instead of words for sounds: [SFX: tyres screeching on wet asphalt],
//                  [SFX: steady rain on a tin roof (loop)] (a lasting sound of the place), [SFX: stop] (the place goes quiet)
//   parse(reply)   -> {text (each cue shown as *🔊 …* where it was - the voice skips it), cues [{text, loop, at, stop}]}
//   THE SOUNDS     first from the project's 🔊 SFX library (lib/sfx.js - Tim's own sounds, and every one made before): the same key
//                  ("rolesfx-<key>.wav") or a file whose words are all in the cue and cover at least half of it; else MADE with
//                  Stable Audio Open 1.0 in ComfyUI (lib/picScene.js audioGraph - core nodes; 5 s, a loop 20 s) and kept in the
//                  library as rolesfx-<key>.wav - the next time it plays at once.
//   sounds(cues)   -> [{key, text, loop, ready, url} | {key, text, loop, job}]   status(key) -> {ready, url} | {job, state} | {error}
//   routes/roleplay.js: POST /api/roleplay/sfx {cues}, GET /api/roleplay/sfx/:key, GET /api/roleplay/needs (the model files)
// Pure (scripts/test-roleplay421.js): CUE, LOOPY, parse, keyOf, words, pick, block, promptOf.
"use strict";
const fs = require("fs");
const path = require("path");

const CUE = /\[\s*(?:SFX|SOUND|FX|SOUND ?FX)\s*:\s*([^\]\n]{1,90})\]/gi;
const LOOPY = /\b(rain(?:ing)?|drizzle|downpour|storm|thunderstorm|wind|breeze|traffic|crowd|chatter|waves|surf|ocean|sea|river|stream|waterfall|fire crackling|crackling fire|fireplace|birds?|crickets|cicadas|rumble|hum|engine idling|ambience|ambient|cafe|café|bar noise|city)\b/i;
const STOP = new Set(["a", "an", "the", "of", "on", "in", "at", "to", "and", "with", "from", "into", "onto", "over", "by", "some", "loop", "looping", "sound", "sounds", "sfx", "effect"]);
const MADE_PREFIX = "rolesfx-";

/** the words that name a sound (lower case, singular-ish, no small words) */
function words(t) { return (String(t || "").toLowerCase().replace(/\(loop\)/g, " ").match(/[a-z]+/g) || []).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 3 ? w.replace(/([^s])s$/, "$1") : w)); }   // tyres = tyre, slams = slam (glass stays)
/** a cue's key - its words in order (the library file is rolesfx-<key>.wav) */
function keyOf(t) { return words(t).join("-").slice(0, 60) || "sound"; }
/** the answer -> {text, cues} */
function parse(reply) {
  const cues = []; let i = 0;
  const text = String(reply || "").replace(CUE, (m, c, at) => {
    const t = String(c).replace(/[*_`]+/g, "").trim();
    if (/^(stop|silence|quiet|none|off|end)\b/i.test(t)) { cues.push({ text: "stop", stop: true, loop: true, at }); return ""; }
    const loop = /\(\s*loop(?:ing)?\s*\)|\bloop\b/i.test(t) || LOOPY.test(t);
    const clean = t.replace(/\(\s*loop(?:ing)?\s*\)/gi, "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!clean || ++i > 4) return "";
    cues.push({ text: clean, loop, at });
    return `*🔊 ${clean}*`;
  }).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return { text, cues };
}
/** the library's best file for a cue -> name | "" (made before: its key; else all of a file's words in the cue, covering half of it) */
function pick(cue, files, key0) {
  const key = key0 || keyOf(cue), cw = words(cue), L = (files || []).map((f) => String(f && f.name || f));
  const made = L.find((n) => n.toLowerCase() === MADE_PREFIX + key + ".wav"); if (made) return made;
  let best = "", bs = 0;
  for (const n of L) {
    const fw = words(n.replace(/\.[a-z0-9]{2,5}$/i, "").replace(new RegExp("^" + MADE_PREFIX), "")); if (!fw.length) continue;
    if (!fw.every((w) => cw.includes(w))) continue;
    if (fw.length < Math.max(1, Math.ceil(cw.length / 2))) continue;
    if (fw.length > bs) { bs = fw.length; best = n; }
  }
  return best;
}
/** what Stable Audio Open is asked */
function promptOf(cue, loop) {
  return loop ? `${cue}, ambience, steady, seamless loop, field recording, no music, no speech` : `${cue}, sound effect, close, clear, isolated, no music, no speech`;
}
function block() {
  return "ROLEPLAY - you are IN the scene with Tim, living it right now:\n"
    + "- Stay in it: never say you are an AI, a model or a character, never step out of the story or explain it unless Tim asks you to.\n"
    + "- Speak as you would out loud, in your own voice; what you do goes in short *actions* between stars (*leans on the railing*).\n"
    + "- Make the place real through what you see, feel, smell and do - the time of day, the weather, where you are, what you are wearing - and keep it going from one answer to the next.\n"
    + "- React to what Tim says and does, let things happen around you, leave him something to answer or do - not a question every time. No lists, headings or summaries; a few sentences unless the moment needs more.\n"
    + "SOUNDS ARE HEARD, NOT DESCRIBED: when something makes a sound, do not write about the sound - put a sound cue where it happens and it plays: "
    + "[SFX: tyres screeching on wet asphalt]  [SFX: a door slams]. A lasting sound of the place: [SFX: steady rain on a tin roof (loop)] - it keeps playing until "
    + "the place changes or [SFX: stop]. 2-8 plain words, the thing and what it does, no speech, no music; at most 3 cues an answer, only when it adds to the moment.";
}

/* ---- the sounds (the project's SFX library + Stable Audio Open) */
const Sfx = () => require("./sfx");
const jobs = new Map();   // key -> {job, text, loop, error}
const urlOf = (name) => "/api/sfx/file/" + encodeURIComponent(name);
const deps = {   // tests swap these
  list: () => Sfx().list().map((f) => f.name || f),
  makeJob: (p) => { const core = require("./core"), j = core.makeJob(p); j.chunk = { i: 0, n: 1 }; return j.id; },
  job: (id) => require("./core").jobs.get(id),
  outFile: (j) => { const core = require("./core"); return j.output ? core.outputDirs(j.project).map((d) => path.join(d, path.basename(j.output))).find((f) => fs.existsSync(f)) || "" : ""; },
  add: (src, name) => Sfx().add(src, name),
  seed: () => Math.floor(Math.random() * 2 ** 31),
};
function sounds(cues) {
  const files = deps.list();
  return (cues || []).filter((c) => c && c.text && !c.stop).slice(0, 4).map((c) => {
    const text = String(c.text).slice(0, 80), loop = !!c.loop, key = keyOf(text) + (loop ? "-loop" : "");
    const have = pick(text, loop ? files : files.filter((n) => !/-loop\.wav$/i.test(n)), key);   // a one-shot never takes a made loop
    if (have) return { key, text, loop, ready: true, name: have, url: urlOf(have) };
    let J = jobs.get(key);
    if (!J || J.error) {
      const { audioGraph } = require("./picScene");
      const id = deps.makeJob({ mode: "graph", graph: audioGraph(promptOf(text, loop), loop ? 20 : 5, deps.seed(), "rolesfx_" + key.replace(/-/g, "_")), graph_name: "🔊 " + text.slice(0, 40), graph_file: "(roleplay sound - Stable Audio Open)", no_assets: true });
      J = { job: id, text, loop }; jobs.set(key, J);
    }
    return { key, text, loop, job: J.job };
  });
}
/** a made sound: done -> into the library (rolesfx-<key>.wav) */
function status(key) {
  const k = String(key || "").replace(/[^a-z0-9-]/g, "").slice(0, 70);
  const lib = MADE_PREFIX + k + ".wav", files = deps.list();
  if (files.includes(lib)) return { ready: true, name: lib, url: urlOf(lib) };
  const J = jobs.get(k); if (!J) return { error: "no such sound", status: 404 };
  if (J.error) return { error: J.error };
  const j = deps.job(J.job); if (!j) return { error: "the job is gone" };
  if (j.status === "done") {
    const f = deps.outFile(j); if (!f) { J.error = "the sound was made but its file was not found"; return { error: J.error }; }
    const r = deps.add(f, lib); if (r && r.error) { J.error = r.error; return { error: r.error }; }
    jobs.delete(k);
    return { ready: true, name: r.name, url: urlOf(r.name) };
  }
  if (/failed|cancel|error/.test(j.status)) {
    const why = (j.models_missing && j.models_missing.length ? "models not found: " + j.models_missing.map((m) => m.name || m).join(", ") : "") || (j.log || []).map(String).filter((l) => /error|missing|not found|out of memory/i.test(l)).slice(-1).join("");
    J.error = "the sound could not be made" + (why ? " - " + why.slice(0, 200) : ""); return { error: J.error };
  }
  return { job: J.job, state: j.status };
}
function needs() { const P = require("./picScene"); return { files: P.SFX_NEEDS.map((x) => ({ name: x.name, cat: x.cat })) }; }
module.exports = { CUE, LOOPY, MADE_PREFIX, words, keyOf, parse, pick, promptOf, block, sounds, status, needs, deps, jobs };
