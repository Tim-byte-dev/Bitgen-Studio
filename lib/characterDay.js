/* bitGen Studio — lib/characterDay.js (3.451.0): 📓 A CHARACTER'S DAY - WHERE IT IS, WHAT IT HAS ON, WHAT IS AROUND IT, AND WHAT IT DID.
 * Tim (17 Dec, verbatim): "can you add a daily log for the character, so they know what they are wearing currently, where they are and
 * went, so they don't change the scene or their clothes or assets and the scene doesn't drift".
 *
 * Before: its clothes and hair were kept between shots (lib/characterLook.js), trips timed (lib/characterPlaces.js), the things in a shot
 * picked for that shot only - but WHERE it is was kept nowhere and nothing told its LLM "you are still in the kitchen, the fridge open, in
 * the red dress": each reply and each 🤳 / 🎥 began the scene again.
 *
 * Kept in its mind folder:
 *   day/now.json         {date, where: {place, since, why}, things: [{item, state, tag, at}], scene: {text, at, place, kind}, wearing}
 *   day/<YYYY-MM-DD>.log  "HH:MM  what happened" - one line each (a new day starts a new log; where it is and what it wears carry on)
 * Fed by: a talk (Tim's words + its reply - lib/characterMind.js), a shot (its NOW / PROMPT - lib/characterSelfie.js), its look's events
 * (getting dressed, a shower, a swim). Read by: the talk's system prompt and the shot's ask (block) - "keep to it unless you say what changed".
 *
 *   placeIn(text, known) -> the place the words put it ("we're at the beach", "back home", "in the kitchen") | ""   (pure)
 *   thingsIn(text, pics) -> [{item, state, tag}] its pictured things the words name, with the state they say (open / closed …)  (pure)
 *   load(dir, now) / save(dir, s)        note(dir, s0, o{place, why, things, scene, wearing, line}, now) -> the state (saved, logged)
 *   fromTalk(dir, p, text, reply, now)   fromShot(dir, p, w{now, prompt, kind}, things, wearing, now)
 *   block(dir, now) -> "TODAY …" + "RIGHT NOW …" for its LLM   today(dir, now) -> {date, lines, now}   set(dir, o, now) (Tim's correction)
 */
"use strict";
const fs = require("fs"), path = require("path");
const MIN = 60000;
const pad = (n) => String(n).padStart(2, "0");
const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const clip = (t, n) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);

/* ---- where (pure) */
// the places any character can be at without having them in its notes; rooms / places / accommodation from its notes come first (known)
const GENERIC = ["home", "beach", "park", "gym", "pool", "office", "work", "cafe", "café", "bar", "pub", "club", "restaurant", "shop", "shops",
  "supermarket", "mall", "market", "bakery", "library", "school", "uni", "university", "hospital", "airport", "station", "car", "bedroom",
  "kitchen", "bathroom", "living room", "lounge", "garden", "backyard", "balcony", "garage", "studio", "hotel", "beach house", "church",
  "cinema", "the movies", "concert", "farm", "forest", "lake", "river", "mountains", "city", "town", "street", "shower", "bath", "bed"];
const IN_ROOM = { shower: "bathroom", bath: "bathroom", bed: "bedroom" };
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** the place the words put it in - the LAST one they say it is AT / IN / back at (not "going to", not "I love the beach") */
function placeIn(text, known) {
  const t = " " + String(text || "").toLowerCase().replace(/[’']/g, "'") + " ";
  if (!t.trim()) return "";
  const names = [...new Set((known || []).map((k) => String(k || "").toLowerCase().trim()).filter((k) => k.length > 2).concat(GENERIC))]
    .sort((a, b) => b.length - a.length);
  let best = "", at = -1;
  // "home" on its own: we're home / back home / got home / at home / home now
  for (const m of t.matchAll(/\b(?:(?:we'?re|i'?m|we are|i am|got|get|back|came|at|arrived|made it)\s+(?:back\s+)?(?:at\s+)?home|home now|home again)\b/g)) if (m.index >= at) { at = m.index; best = "home"; }
  for (const n of names) {
    if (n === "home") continue;
    const re = new RegExp(`\\b(?:(?:i'?m|we'?re|i am|we are|still|now|here|sitting|standing|lying|waiting|relaxing|chilling|hanging out|back|arrived|just got|got)\\s+(?:\\w+\\s+){0,2})?(at|in|into|inside|on|to|by)\\s+(?:the|my|our|a|this|her|his)?\\s*${esc(n)}s?\\b`, "g");
    for (const m of t.matchAll(re)) {
      const before = t.slice(Math.max(0, m.index - 28), m.index);
      // only where it IS: "to" only after a move that is done ("went to", "got to", "came to", "back to", "walked into") - not "going to" / "want to go to"
      if (/^(to|into)$/.test(m[1]) && !/\b(went|got|came|back|walked|drove|ran|arrived|made it|moved|headed back)\s+(?:\w+\s+)?$/.test(before + " ") && !/\b(went|got|came|back|walked|drove|ran|made it)\b/.test(m[0])) continue;
      if (/\b(going|want|wanna|gonna|will|would|could|should|plan|maybe|tomorrow|later|never|love|miss|hate)\b[^.!?]*$/.test(before)) continue;
      if (m.index >= at) { at = m.index; best = IN_ROOM[n] || n; }
    }
  }
  return best;
}
/** its pictured things (lib/characterPictures.js entries) the words name, with the state the words give (open / closed / on / off …) */
function thingsIn(text, pics) {
  let CP; try { CP = require("./characterPictures"); } catch (e) { return []; }
  const named = CP.about(text, (pics || []).filter((p) => p && p.note === "assets.info"));
  const tags = CP.tagsOf(pics || []);
  const w = " " + String(text || "").toLowerCase() + " ";
  return named.map((p) => {
    const st = /\b(open(?:s|ed|ing)?)\b/.test(w) ? "open" : /\b(clos(?:e|es|ed|ing)|shut)\b/.test(w) ? "closed" : (p.state || "");
    return { item: p.item, state: st, tag: tags.get(p.id) || "" };
  });
}

/* ---- the files */
const dDir = (dir) => path.join(dir, "day");
const nowFile = (dir) => path.join(dDir(dir), "now.json");
const logFile = (dir, d) => path.join(dDir(dir), dayOf(d) + ".log");
function fresh(now) { return { date: dayOf(new Date(+now)), where: { place: "", since: 0, why: "" }, things: [], scene: null, wearing: "" }; }
function load(dir, now) {
  const t = +now || Date.now();
  let s; try { s = JSON.parse(fs.readFileSync(nowFile(dir), "utf8")); } catch (e) { s = fresh(t); }
  const today = dayOf(new Date(t));
  // a new day: the log starts again - where it is and what it wears carry on; the scene's things and the last scene fade with the night
  if (s.date !== today) s = Object.assign(fresh(t), { where: s.where || fresh(t).where, wearing: s.wearing || "", carried: s.date || "" });
  return s;
}
function save(dir, s) { try { fs.mkdirSync(dDir(dir), { recursive: true }); fs.writeFileSync(nowFile(dir), JSON.stringify(s, null, 1)); return true; } catch (e) { return false; } }
function logLine(dir, now, line) {
  const d = new Date(+now || Date.now()), l = clip(line, 220); if (!l) return;
  try { fs.mkdirSync(dDir(dir), { recursive: true }); fs.appendFileSync(logFile(dir, d), `${hhmm(d)}  ${l}\n`, "utf8"); } catch (e) { /* the state still holds */ }
}
/** a change onto the state (saved) and the day's log - only what changed is written */
function note(dir, s0, o, now) {
  const t = +now || Date.now(), s = s0 || load(dir, t), x = o || {}, lines = [];
  if (x.place && x.place !== (s.where && s.where.place)) {
    const from = s.where && s.where.place;
    s.where = { place: x.place, since: t, why: clip(x.why, 120) };
    s.things = [];   // a new place: what was around it stays there
    lines.push(from ? `${from} -> ${x.place}${x.why ? " (" + clip(x.why, 80) + ")" : ""}` : `${whereWords(x.place, dir)}${x.why ? " (" + clip(x.why, 80) + ")" : ""}`);
  }
  if (x.wearing && x.wearing !== s.wearing) { if (s.wearing) lines.push(`changed into ${x.wearing}`); else lines.push(`wearing ${x.wearing}`); s.wearing = x.wearing; }
  for (const th of x.things || []) {
    const had = (s.things || []).find((y) => y.item === th.item);
    if (!had) { s.things = (s.things || []).concat([{ item: th.item, state: th.state || "", tag: th.tag || "", at: t }]).slice(-8); lines.push(`${th.item}${th.state ? " " + th.state : ""} here`); }
    else if (th.state && th.state !== had.state) { had.state = th.state; had.at = t; lines.push(`${th.item} ${th.state}`); }
  }
  if (x.scene) s.scene = { text: clip(x.scene, 400), at: t, place: (s.where && s.where.place) || "", kind: x.kind || "" };
  if (x.line) lines.push(x.line);
  s.date = dayOf(new Date(t));
  save(dir, s);
  if (lines.length) logLine(dir, t, lines.join("; "));
  return s;
}
/** the places its notes know: its rooms, places and home (rooms.info, places.info - the thing before " | ") */
function knownOf(dir) {
  const out = [];
  // 3.462.0 🌍 the Environments library's locations are places every character can be (lib/envLibrary.js)
  try {
    const E = require("./envLibrary"), L = E.locations();
    for (const e of L) out.push(e.name);
    // 3.463.0: its home IS a library location (profile.home_location) - that location's parts are its rooms ("I'm in the kitchen")
    const C = require("./characters"), M = require("./characterMind");
    for (const p of C.list() || []) {
      const hf = E.homeFor(p, L); if (!hf) continue;   // 3.484.0: assigned, or named for them ("Riley's house")
      let md = ""; try { md = M.mindDir(p.name); } catch (er) { md = ""; }
      if (md && path.resolve(md) === path.resolve(dir)) for (const sb of hf.loc.subs) out.push(sb.name.toLowerCase());
    }
  } catch (e) { /* no library */ }
  for (const f of ["rooms.info", "places.info"]) {
    try { for (const l of fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/)) { const k = l.split("|")[0].trim(); if (k && !/^#/.test(k)) out.push(k); } } catch (e) { /* none */ }
  }
  return out;
}
const lookNow = (dir) => { try { const L = require("./characterLook"), s = L.load(dir, Date.now()); return (s.outfit && s.outfit.text) || ""; } catch (e) { return ""; } };
const picsOf = (dir) => { try { return require("./characterPictures").list(dir); } catch (e) { return []; } };
/** a talk: Tim's words and its reply - where it went, its things the words name (with their state), what it has on now */
function fromTalk(dir, p, text, reply, now) {
  const t = +now || Date.now(), known = knownOf(dir), s = load(dir, t);
  const place = placeIn(reply, known) || placeIn(text, known);
  const things = thingsIn(String(text || "") + " " + String(reply || ""), picsOf(dir));
  return note(dir, s, { place, why: place ? clip(placeIn(reply, known) ? reply : text, 80) : "", things, wearing: lookNow(dir) }, t);
}
/** a shot: its NOW line and prompt - where it is, the things in it, what it wears; the scene kept for the next one */
function fromShot(dir, p, w, things, wearing, now) {
  const t = +now || Date.now(), known = knownOf(dir), s = load(dir, t), x = w || {};
  const place = clip(x.place || "", 80) || placeIn(x.now, known) || placeIn(x.prompt, known);   // 3.475.0: x.place = where the shot was (Tim asked for it)
  const th = (things || []).map((y) => ({ item: y.item, state: y.state || "", tag: y.tag || "" }));
  const what = x.kind === "video" ? (x.shot === "photo" ? "📹 a video Tim filmed" : "🎥 a video selfie") : (x.shot === "photo" ? "📷 Tim took a photo" : "🤳 a selfie");
  return note(dir, s, { place, why: place ? clip(x.now || "", 80) : "", things: th, wearing: wearing || lookNow(dir), scene: x.prompt, kind: x.kind, line: `${what}${place || (s.where && s.where.place) ? " " + whereWords(place || s.where.place, dir) : ""}` }, t);
}
/** Tim's correction from the character editor: {place, wearing, clear} */
function set(dir, o, now) {
  const t = +now || Date.now(), x = o || {};
  if (x.clear) { const s = load(dir, t); s.things = []; s.scene = null; save(dir, s); logLine(dir, t, "(the scene cleared by Tim)"); return s; }
  return note(dir, load(dir, t), { place: clip(x.place, 80), why: x.place ? "Tim says" : "", wearing: clip(x.wearing, 120) }, t);
}
/** the day so far + right now */
function today(dir, now) {
  const t = +now || Date.now(), s = load(dir, t);
  let lines = []; try { lines = fs.readFileSync(logFile(dir, new Date(t)), "utf8").split(/\r?\n/).filter(Boolean); } catch (e) { lines = []; }
  return { date: dayOf(new Date(t)), lines, now: { where: s.where, wearing: lookNow(dir) || s.wearing || "", things: s.things || [], scene: s.scene, carried: s.carried || "" } };   // its look (lib/characterLook.js) is what it has on
}
const ROOMS = /^(bedroom|kitchen|bathroom|living room|lounge|garden|backyard|garage|studio|car|office|gym|pool|shower|bath)$/;
/** "at home" / "in the kitchen" (a room of its notes too) / "at the beach" */
function whereWords(place, dir) {
  const p = String(place || "").trim(); if (!p) return "";
  if (p === "home") return "at home";
  try { const L = require("./envLibrary").locations().find((e) => e.name.toLowerCase() === p.toLowerCase()); if (L) return "at " + L.name; } catch (e) { /* no library */ }
  let rooms = []; try { rooms = fs.readFileSync(path.join(dir, "rooms.info"), "utf8").split(/\r?\n/).map((l) => l.split("|")[0].trim().toLowerCase()); } catch (e) { rooms = []; }
  return (ROOMS.test(p) || rooms.includes(p.toLowerCase()) ? "in the " : "at the ") + p;
}
const since = (t0, t) => { const m = Math.round((t - t0) / MIN); return m < 2 ? "just now" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + " min" : ""}`.trim(); };
/** the words for its LLM: today's log (the last 14 lines) + right now + the rule */
function block(dir, now) {
  const t = +now || Date.now(), d = today(dir, t), n = d.now, out = [];
  if (d.lines.length) out.push("TODAY SO FAR (your day - it happened):\n" + d.lines.slice(-14).join("\n"));
  const bits = [];
  if (n.where && n.where.place) bits.push(`you are ${whereWords(n.where.place, dir)}${n.where.since ? ` (for ${since(n.where.since, t)})` : ""}`);
  if (n.wearing) bits.push(`wearing ${n.wearing}`);
  if (n.things && n.things.length) bits.push("with " + n.things.map((x) => `your ${x.item}${x.state ? " (" + x.state + ")" : ""}`).join(", "));
  if (n.scene && n.scene.text && n.scene.place === ((n.where && n.where.place) || "")) bits.push(`the scene as it was last shown: ${clip(n.scene.text, 260)}`);
  if (bits.length) out.push("RIGHT NOW: " + bits.join("; ") + ".");
  if (!out.length) return "";
  out.push("KEEP TO IT: the same place, the same clothes, the same things around you, the same light and time of day - nothing moves or changes by itself. Only what you SAY changed (you went somewhere, got changed, opened or closed something) changes it.");
  return out.join("\n");
}
module.exports = { whereWords, GENERIC, placeIn, thingsIn, load, save, note, fromTalk, fromShot, set, today, block, knownOf, dayOf, logFile };
