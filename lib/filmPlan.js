// bitGen Studio — lib/filmPlan.js (3.525.0): THE FILM IS PLANNED BEFORE ITS SCENES ARE WRITTEN.
//
// Tim's first whole film (23 Dec, 16 scenes of 15 s) - then "please audit the story board": 13 of its 16 scenes ended in the same close-up of a
// mouth, the woman's dress and hair changed from scene to scene, and the last sky went sunset, night, sunset. The scenes are written one at a
// time, each by a call that only sees the ones before it: nothing said what a scene's shot was, what they wear, or what time it is.
//   So the writer first makes ONE short plan of the whole film (a single small answer), kept with the board (st.film):
//     look    {tag: "a blue dress with white sleeves, long black hair"}   one look per character for the whole film. It goes into the global prompt
//             as a LOOK paragraph - the user reads and changes it there - and with every render (lookFor)
//     scenes  [{beat, time, shot}]   what happens in scene i, its light and its shot
//   The shots are dealt here, not by the model (a small one says "close-up" every time): the first is wide, the last pulls away, no two alike in a row.
//   No answer from the model = the shots and the profiles' own wardrobe still hold; the film is written as before.
// Pure, but for the caller's model call (routes/characters.js). Tests: scripts/test-storyaudit525.js
"use strict";
const one = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n);

const SHOTS = {
  wide: "WIDE - the whole place with them in it, full-length; the camera glides slowly sideways and ends still wide",
  two: "MEDIUM TWO-SHOT from the waist up; the camera tracks sideways with them and keeps its distance",
  head: "HEAD AND SHOULDERS of the one singing or speaking; the camera is nearly still and comes no closer",
  full: "FULL-LENGTH; the camera circles them slowly, the place turning behind them",
  low: "LOW ANGLE, from the knees up, the sky or the ceiling above them; the camera rises slowly",
  other: "OVER THE SHOULDER of one onto the other's face, from the chest up; the camera drifts from one side to the other",
  back: "MEDIUM, then the camera pulls back and shows more and more of the place",
  far: "STARTS MEDIUM, then the camera pulls far away until they are small in the place - the film's last picture",
};
const MIDDLE = ["two", "full", "head", "back", "low", "wide", "other"];
/** the shot of each of n scenes (pure): wide first, pulling away last, never the same twice in a row */
function deal(n) {
  const k = Math.max(0, Math.floor(n) || 0), out = [];
  for (let i = 0; i < k; i++) out.push(i === 0 ? "wide" : i === k - 1 ? "far" : MIDDLE[(i - 1) % MIDDLE.length]);
  return out;
}

const tagOf = (c) => String((c && (c.tag || c.name)) || "").replace(/^@/, "");
/** the one question: what each scene shows, its light, one look per character */
function messages(o) {
  const x = o || {}, cast = (x.cast || []).filter(tagOf), n = x.n;
  const who = cast.map((c) => `- ${tagOf(c)}${c.name && c.name !== tagOf(c) ? ` (${c.name})` : ""}${c.wardrobe ? `: wears ${one(c.wardrobe, 200)}` : ""}${c.notes ? `; ${one(c.notes, 200)}` : ""}`).join("\n");
  const wins = (x.windows || []).map((w) => `${w.n}. ${one(w.words, 160) || (w.known ? "(no words - music only)" : "")}`).filter((t) => /\. \S/.test(t));
  const sys = `You plan a ${x.song ? "music video" : "short film"} of exactly ${n} scenes, before anyone writes them. Reply with ONE JSON object and nothing else:\n`
    + '{"look": {"<character>": "<their clothes and hair, one short line>"}, "scenes": [{"beat": "<what happens, one sentence>", "time": "<time of day and light, a few words>"}]}\n\n'
    + `RULES:\n1. "scenes" has exactly ${n} entries, in order. Together they tell ONE story: a beginning, something that changes, an ending.\n`
    + "2. Every beat is a DIFFERENT action somewhere in the place: they walk, sit, dance, run, carry, find, wait, turn away, meet again. Never the same embrace or the same look into each other's eyes twice.\n"
    + "3. The time only moves forward and slowly (morning, noon, late afternoon, sunset, night). Scenes that follow on from each other share the same words.\n"
    + "4. \"look\": one set of clothes and one hairstyle for each character, kept through the whole film. Use what the list says they wear; where it says nothing, choose plain clothes in named colours. "
    + "Never the costume of a known film or cartoon character. Leave a character out only when the story asks them to change clothes.\n"
    + "5. Only the characters listed. No camera words - the shots are chosen for you."
    + (cast.length ? `\n\nTHE CHARACTERS:\n${who}` : "")
    + (wins.length ? `\n\nWHAT IS SUNG IN EACH SCENE:\n${wins.join("\n")}` : "")
    + (x.places ? "\n" + String(x.places).slice(0, 2500) : "") + (x.direction ? String(x.direction).slice(0, 1200) : "") /* 3.530.0 */ + (x.notes ? "\n\n" + String(x.notes).trim().slice(0, 1500) : "");
  return [{ role: "system", content: sys }, { role: "user", content: one(x.brief, 6000) || "a short film for these characters" }];
}
/** the model's answer + the dealt shots -> the film's plan (pure; ans null = no answer) */
function make(n, ans, cast) {
  const a = ans && typeof ans === "object" ? ans : {}, L = Array.isArray(a.scenes) ? a.scenes : [], shots = deal(n), look = {};
  const said = a.look && typeof a.look === "object" && !Array.isArray(a.look) ? a.look : {};
  const key = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "");
  for (const c of cast || []) {
    const t = tagOf(c); if (!t) continue;
    const hit = Object.keys(said).find((k) => key(k) === key(t) || key(k) === key(c.name || t));
    const v = one(typeof (hit && said[hit]) === "string" ? said[hit] : c.wardrobe, 240).replace(/@/g, "").replace(/[.;\s]+$/, "").replace(/^(she|he|they|it)?\s*wear(s|ing)?\s+/i, "");
    if (v) look[t] = v;
  }
  return safe({ look, scenes: shots.map((s, i) => { const q = L[i] && typeof L[i] === "object" ? L[i] : { beat: typeof L[i] === "string" ? L[i] : "" }; return { shot: s, beat: q.beat, time: q.time }; }) });
}
/** 3.533.0: a script of the scriptwriter's (lib/scriptJesse.js) as the film's plan - his moments, places and light; his shot, but never the same one twice in a row.
 *  A part his script says nothing about (fewer scenes than the song has parts) keeps a dealt shot and is the board writer's own (pure) */
function fromScript(n, script, cast) {
  const x = script || {}, S = require("./scriptJesse").fit(x.scenes || [], n), f = make(n, { look: x.look || {}, scenes: S.map((s) => (s ? { beat: s.beat, time: s.time } : {})) }, cast); if (!f) return f;
  f.scenes.forEach((s, i) => { const q = S[i]; if (!q) return; if (q.place) s.place = one(q.place, 160); const was = i ? f.scenes[i - 1].shot : ""; if (SHOTS[q.shot] && q.shot !== was) s.shot = q.shot; else if (s.shot === was) s.shot = MIDDLE.find((m) => m !== was && !(f.scenes[i + 1] && f.scenes[i + 1].shot === m)) || s.shot; });
  return f;
}
/** a plan read from a board (pure) */
function safe(f) {
  if (!f || typeof f !== "object" || !Array.isArray(f.scenes) || !f.scenes.length) return undefined;
  const look = {}; for (const [k, v] of Object.entries(f.look || {})) if (one(v, 240)) look[one(k, 60)] = one(v, 240);
  return { look, scenes: f.scenes.slice(0, 80).map((s) => ({ shot: SHOTS[(s || {}).shot] ? s.shot : "two", beat: one((s || {}).beat, 300) || undefined, time: one((s || {}).time, 120) || undefined, place: one((s || {}).place, 160) || undefined })) };
}
/** what the writer of scene i (1 …) is told (pure) */
function sceneNote(f, i) {
  const s = f && f.scenes && f.scenes[i - 1]; if (!s) return "";
  const n = f.scenes.length;
  return `\n\nTHIS SCENE IN THE PLAN OF THE FILM (scene ${i} of ${n}):`
    + (s.place ? `\nWHERE: ${s.place}` : "")   // 3.533.0: from a script
    + (s.beat ? `\nWHAT HAPPENS: ${s.beat}` : "")
    + `\nTHE SHOT: ${SHOTS[s.shot]}. Write THIS shot and its one camera move (unless the user's request names this scene's camera). It ends on the framing named here - never on a mouth, never on a face that fills the picture.`
    + (s.time ? `\nTHE LIGHT: ${s.time} - from the scene's first moment to its last.` : "")
    + (f.scenes[i] && f.scenes[i].beat ? `\n(The next scene: ${f.scenes[i].beat} - leave that for it.)` : "");
}

/* ---- the LOOK paragraph of the global prompt: the user's to read and change */
const HEAD = "LOOK (the same in every scene):";
const HEAD_RE = /^\s*LOOK\b[^:]*:/i;
/** the prefix's lines with the look paragraph added - one that is there already is the user's and stays (pure) */
function withLook(prefix, look) {
  const P = (prefix || []).map(String), L = Object.entries(look || {});
  if (!L.length || P.some((l) => HEAD_RE.test(l))) return P;
  const out = P.slice(); while (out.length && !out[out.length - 1].trim()) out.pop();
  return out.concat(["", HEAD], L.map(([t, v]) => `@${t} wears ${v}.`));
}
/** the prefix without its look paragraph - a new script brings its own (pure, 3.533.0) */
function dropLook(prefix) {
  const out = []; let on = false;
  for (const l of (prefix || []).map(String)) { if (HEAD_RE.test(l)) { on = true; while (out.length && !out[out.length - 1].trim()) out.pop(); continue; } if (on && !l.trim()) on = false; if (!on) out.push(l); }
  return out;
}
/** the look lines a prefix holds: {tag: "wears …"} (pure) */
function lookOf(prefix) {
  const out = {}; let on = false;
  for (const raw of (prefix || []).flatMap((l) => String(l).split("\n"))) {
    let l = raw.trim();
    if (HEAD_RE.test(l)) { on = true; l = l.replace(HEAD_RE, "").trim(); if (!l) continue; }
    if (!on) continue;
    if (!l) { on = false; continue; }
    const m = /^@([A-Za-z][\w-]*)\s*[:,-]?\s*(.+)$/.exec(l);
    if (m) out[m[1].toLowerCase()] = { tag: m[1], text: m[2].replace(/[.\s]+$/, "") };
  }
  return out;
}
/** the lines a scene's render gets: the look of everyone it names, unless its own words already say it (pure) */
function lookFor(prefix, text) {
  const L = lookOf(prefix), T = String(text || ""), low = T.toLowerCase(), out = [];
  for (const k of Object.keys(L)) {
    const { tag, text: v } = L[k];
    if (!new RegExp("@" + k.replace(/[-]/g, "\\-") + "(?![\\w-])", "i").test(T)) continue;
    if (low.includes(v.toLowerCase().replace(/^wears\s+/, ""))) continue;
    out.push(`@${tag} ${/^(wears|has|is|with)\b/i.test(v) ? v : "wears " + v} - the same clothes and hair from the first frame to the last.`);
  }
  return out;
}

/* ---- two scenes that say the same thing */
const STOP = new Set("the a an and or of in on at to with as by from into his her their its is are it he she they this that while for no not maintain camera scene shot continuous slowly".split(" "));
function wordsOf(shot) {
  const L = ((shot && shot.prompt) || []).map(String).filter((l) => !/lip\s*synchroni|lips? remain|^\s*(maintain|no|keep)\b/i.test(l));
  return new Set((L.join(" ").toLowerCase().replace(/\[shot \d+\]/g, "").match(/[\p{L}']{3,}/gu) || []).filter((w) => !STOP.has(w)));
}
/** 0 … 1: how much of the smaller scene's words the other one has (pure) */
function alike(a, b) {
  const A = wordsOf(a), B = wordsOf(b), m = Math.min(A.size, B.size); if (m < 6) return 0;
  let k = 0; for (const w of A) if (B.has(w)) k++;
  return k / m;
}
module.exports = { SHOTS, deal, messages, make, fromScript, safe, sceneNote, HEAD, withLook, dropLook, lookOf, lookFor, alike };
