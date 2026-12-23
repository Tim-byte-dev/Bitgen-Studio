// bitGen Studio — lib/characterPlaces.js (3.418.0): 🏠 WHERE A CHARACTER LIVES, 🗺 THE PLACES AROUND IT and 🚗 THE TRIPS THAT TEACH THEM.
// Tim (16 Dec, verbatim): "add a new tab to character editor for accommodation. and places - like corner shop, distance and time to get
// there walking, bus,train,car,plane. as the character is told there is something there while going for a drive or walk from it's house ,
// it remembers how long it took to that point - the timer starts from when the user says lets go for a drive or get in the car or lets go
// (if user says lets go, reply how, should we drive or walk, for all types of transportation"
//
// PLACES (characters/<id>/bitgen/places.info - the original bitGen's "place | detail | date"): the detail is
//   "0.4 km · walk 5 min · bus ~2 min · train - · car ~1 min · plane -"   (a number with ~ = worked out from the distance; without = timed
//   on a trip or typed by Tim; - = no way to go like that). parseDetail / detailOf / fill (the guesses from the distance and SPEED).
// ACCOMMODATION (accommodation.info): where it lives - "a two-bedroom flat | Brunswick, top floor, with her sister".
// TRIPS (trip.json in the mind folder): a talk turn of Tim's
//   "let's go for a drive" / "get in the car" / "let's walk" / "catch the bus" / "take the train" / "let's fly" -> the clock starts (from home)
//   "let's go" (no how)  -> its answer is the question "How should we go - …?" (no LLM); the next turn's "drive" / "walk" … starts it
//   "there's a corner shop here" / "this is the beach" / "we're at the bakery" (on a trip) -> places.info gets "corner shop" with the
//   minutes since the start by that way (+ the distance it means and the other ways worked out) - it remembers it from then on
//   "we're home" / "back home" / "park the car" / "end the trip" -> the trip ends (6 hours on its own)
//   step(dir, text, now) -> {ask, started, place, ended, trip};  tripBlock(trip, step, now) -> the words for its system prompt
// Pure (scripts/test-places418.js): MODES, SPEED, fmtMin, parseMin, parseDetail, detailOf, fill, startOf, modeOf, placeOf, endOf, ASK.
"use strict";
const fs = require("fs");
const path = require("path");

const MODES = ["walk", "bus", "train", "car", "plane"];
const LABEL = { walk: "walking", bus: "by bus", train: "by train", car: "by car", plane: "by plane" };
const SPEED = { walk: 5, bus: 20, train: 45, car: 40, plane: 600 };   // km/h door to door in a city (a plane: only from 150 km)
const MIN_KM = { plane: 150, train: 3, bus: 0.8 };                    // shorter than this: that way makes no sense ("-")
const ASK = "How should we go - walk, drive, catch the bus or the train, or fly?";
const MIN = 60000;

/** minutes -> "5 min" | "1 h 20 min" | "3 h" */
function fmtMin(m) { const n = Math.max(1, Math.round(+m || 0)); if (n < 60) return n + " min"; const h = Math.floor(n / 60), r = n % 60; return h + " h" + (r ? " " + r + " min" : ""); }
/** "1 h 20 min" | "20 min" | "1.5 h" | "20" -> minutes (NaN when none) */
function parseMin(t) {
  const s = String(t || "").toLowerCase(); let m = 0, any = false, x;
  if ((x = /(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\b/.exec(s))) { m += parseFloat(x[1]) * 60; any = true; }
  if ((x = /(\d+(?:\.\d+)?)\s*m(?:in(?:ute)?s?)?\b/.exec(s))) { m += parseFloat(x[1]); any = true; }
  if (!any && (x = /^\s*(\d+(?:\.\d+)?)\s*$/.exec(s))) { m = parseFloat(x[1]); any = true; }
  return any ? Math.round(m) : NaN;
}
/** a places.info detail -> {km, walk, bus, train, car, plane, guess {mode: bool}, no {mode: bool}, note} */
function parseDetail(detail) {
  const d = String(detail || ""), out = { km: NaN, guess: {}, no: {}, note: "" };
  let x; if ((x = /(\d+(?:\.\d+)?)\s*km\b/i.exec(d))) out.km = parseFloat(x[1]);
  for (const k of MODES) {
    out[k] = NaN;
    const re = new RegExp("\\b" + k + "\\s+(~?)\\s*((?:\\d+(?:\\.\\d+)?\\s*h(?:\\s*\\d+\\s*min)?)|(?:\\d+(?:\\.\\d+)?\\s*min)|-)", "i");
    const m = re.exec(d); if (!m) continue;
    if (m[2] === "-") { out.no[k] = true; continue; }
    out[k] = parseMin(m[2]); if (m[1]) out.guess[k] = true;
  }
  out.note = d.split("·").map((s) => s.trim()).filter((s) => s && !/^\d+(\.\d+)?\s*km$/i.test(s) && !new RegExp("^(" + MODES.join("|") + ")\\b", "i").test(s)).join(" · ");
  return out;
}
/** {km, walk …, guess, no, note} -> the detail line */
function detailOf(o) {
  const x = o || {}, parts = [];
  if (Number.isFinite(x.km)) parts.push((x.km < 10 ? Math.round(x.km * 10) / 10 : Math.round(x.km)) + " km");
  for (const k of MODES) {
    if (x.no && x.no[k]) parts.push(k + " -");
    else if (Number.isFinite(x[k])) parts.push(k + " " + (x.guess && x.guess[k] ? "~" : "") + fmtMin(x[k]));
  }
  if (x.note) parts.push(x.note);
  return parts.join(" · ");
}
/** the missing ways worked out from the distance (or the distance from a timed way) - the timed ones stay */
function fill(o0) {
  const o = JSON.parse(JSON.stringify(o0 || {})); o.guess = o.guess || {}; o.no = o.no || {};
  if (!Number.isFinite(o.km)) { const k = MODES.find((m) => Number.isFinite(o[m]) && !o.guess[m]); if (k) o.km = (o[k] / 60) * SPEED[k]; }
  if (!Number.isFinite(o.km)) return o;
  for (const k of MODES) {
    if (Number.isFinite(o[k]) && !o.guess[k]) continue;
    if (o.no[k]) continue;
    if (MIN_KM[k] && o.km < MIN_KM[k]) { o[k] = NaN; delete o.guess[k]; o.no[k] = true; continue; }
    o[k] = Math.max(1, Math.round((o.km / SPEED[k]) * 60 + (k === "plane" ? 120 : k === "train" || k === "bus" ? 8 : 0)));   // a plane's check-in, a wait for the bus / train
    o.guess[k] = true;
  }
  return o;
}

/* ---- Tim's words in a talk */
const START = [
  ["car", /\b(?:go for a (?:drive|spin)|let'?s drive|get in(?:to)? the car|hop in(?:to)? the car|jump in the car|take the car|let'?s take the car|go for a ride in the car|start the car)\b/i],
  ["walk", /\b(?:go for a (?:walk|stroll)|let'?s walk|take a walk|walk (?:there|over)|let'?s go on foot)\b/i],
  ["bus", /\b(?:(?:take|catch|get|grab|jump on) the bus|let'?s bus|by bus)\b/i],
  ["train", /\b(?:(?:take|catch|get|jump on) the train|by train)\b/i],
  ["plane", /\b(?:let'?s fly|(?:take|catch|get|book) a (?:plane|flight)|by plane|fly there)\b/i],
];
const GO = /\b(?:let'?s go|lets go|let us go|shall we go|we should go|time to go|let'?s head (?:out|off))\b/i;
const NOT_NOW = /\b(?:go|walk|run|head|step|drive|fly)(?:ing)?\s+(?:me\s+|you\s+|us\s+)?(?:back\s+)?(?:through|thru|over|ahead|with|deeper|into detail|into the details|on (?:to|with)|to (?:the )?(?:next|previous|last|first|item|agenda|topic|question|point|slide|page|list|calendar|mail|email|inbox|notes?|minutes))\b|\b(?:how|when|where|which|why)\b(?!\s+about)[^.!?\n]*\?|^\s*(?:how (?:do|can|would|should|long|far)|what(?:'s| is) the)\b|\b(?:tomorrow|tonight|next (?:week|month|year|weekend)|this (?:weekend|afternoon|evening)|on the weekend|(?:(?:on|this|next|by|until) (?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:mon|tues|wednes|thurs|fri|satur|sun)day\s*[?.!]*$)|in (?:january|february|march|april|may|june|july|august|september|october|november|december)|at \d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)\b/i;
/** a trip starting in Tim's words -> {mode} | {ask: true} (let's go - no how) | null */
function startOf(text) {
  const t = String(text || "");
  // 3.527.0: "let's go through the agenda", "how do I get to work by bus?", "let's drive to Sydney on Saturday" - talk about something else, a
  // question, or a plan: nobody sets off now
  if (NOT_NOW.test(t)) return null;
  for (const [k, re] of START) if (re.test(t)) return { mode: k };
  return GO.test(t) ? { ask: true } : null;
}
/** the answer to "how should we go?" -> walk | bus | train | car | plane | "" */
function modeOf(text) {
  const t = String(text || "").toLowerCase();
  if (/\b(drive|driving|car|ute|uber|taxi)\b/.test(t)) return "car";
  if (/\b(walk|walking|on foot|stroll)\b/.test(t)) return "walk";
  if (/\b(bus)\b/.test(t)) return "bus";
  if (/\b(train|tram|metro|subway)\b/.test(t)) return "train";
  if (/\b(fly|flying|plane|flight)\b/.test(t)) return "plane";
  return "";
}
const CUT = /\s+(?:here|there|on (?:the|our|your|my)|to (?:the|our|your)|at the|around|nearby|now|which|that|with|next to|across|down the|up the|just|right)\b.*$/i;
/** "there's a corner shop here" / "this is the beach" / "we're at the bakery" -> "corner shop" | "" (an article is needed - "there's nothing" is not a place) */
function placeOf(text) {
  const m = /\b(?:there'?s|there is|here'?s|here is|this is|that'?s|that is|we'?re at|we are at|we passed|we just passed|we'?ve reached|we reached|look,? there'?s)\s+(?:a|an|the|our)\s+([^.,!?;\n]{2,48})/i.exec(String(text || ""));
  if (!m) return "";
  const name = m[1].replace(CUT, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (!name || /^(way|thing|problem|point|end|time|one|place|moment|best|same|plan|idea|lot|bit)\b/.test(name)) return "";
  return name.split(" ").slice(0, 5).join(" ");
}
/** the trip ends in Tim's words */
function endOf(text) { return /\b(?:we'?re (?:back )?home|we are (?:back )?home|back (?:at )?home|home now|got home|park(?:ed)? the car|end the (?:trip|drive|walk)|let'?s stop here|we'?re back)\b/i.test(String(text || "")); }

/* ---- 3.464.2 (Tim, 19 Dec: "if the character is moving around the same location don't ask if walk, drive or fly, use common sense for
 * distamce travelled"): where "let's go" goes decides - another part of the same place (the kitchen, out the back, upstairs) = it just walks
 * over, no question and no trip clock; a place it knows the distance to = the sensible way (a short way walks, further drives, far flies);
 * only an unknown way asks */
// the parts of anywhere - rooms, yards and floors - always the same place
const PARTS = /^(?:kitchen|lounge(?: room)?|living room|family room|dining(?: room)?|bed ?room|main bedroom|spare room|bathroom|toilet|loo|laundry|office|study|hall(?:way)?|garage|shed|attic|basement|cellar|pantry|verandah?|balcony|patio|porch|deck|pool|garden|back ?yard|front ?yard|yard|lawn|driveway|front(?: door| of the house)?|back(?: door| of the house)?|out(?: the)? (?:back|front)|outside|inside|upstairs|downstairs|rooftop|roof|bar|counter|dining area|terrace)$/i;
/** "let's go to the kitchen" / "let's go out the back" / "let's head upstairs" -> "kitchen" | "out the back" | "upstairs" | "" (pure) */
function destOf(text) {
  const t = String(text || "");
  let m = /\b(?:let'?s|lets|let us|shall we|we should|time to)\s+(?:go|head|walk|move|pop|wander)\s+(?:over\s+|back\s+|down\s+|up\s+)?(?:(?:in)?to|in|out to|over to|down to|up to|onto|towards?)\s+(?:the|our|your|my|a)?\s*([^.,!?;\n]{2,40})/i.exec(t);
  if (!m) m = /\b(?:let'?s|lets|let us|shall we|we should|time to)\s+(?:go|head|move|pop)\s+((?:out(?: the)? (?:back|front))|outside|inside|upstairs|downstairs)\b/i.exec(t);
  if (!m) return "";
  return m[1].replace(/\s+(?:and|then|for|so|because|now|together|with)\b.*$/i, "").replace(/\s+/g, " ").trim().toLowerCase().split(" ").slice(0, 4).join(" ");
}
/** the sensible way for a distance (pure): a short way walks, then the car, far away the plane - never a way its places.info says no to */
function wayFor(km, no) {
  const n = no || {}, order = km <= 1.5 ? ["walk", "car"] : km <= 600 ? ["car", "train", "bus", "plane"] : ["plane", "car"];
  return order.find((k) => !n[k]) || order[0];
}
/** the parts of where it is: its rooms (rooms.info) + the parts of a 🌍 location it is at / its home location (extra) */
function withinOf(dir, extra) {
  const out = new Set((extra || []).map((x) => String(x).toLowerCase()));
  try { const N = require("./characterNotes"); for (const l of N.parseInfo(fs.readFileSync(path.join(dir, "rooms.info"), "utf8")).lines) out.add(String(l.text || "").toLowerCase().split(" - ")[0].trim()); } catch (e) { /* no rooms */ }
  return out;
}
/** a place it knows (places.info) by name -> its detail | null */
function knownPlace(dir, name) {
  try {
    const N = require("./characterNotes"), k = String(name || "").toLowerCase();
    const l = N.parseInfo(fs.readFileSync(path.join(dir, "places.info"), "utf8")).lines.find((x) => { const n = String(x.text || "").toLowerCase(); return n === k || n.endsWith(" " + k) || k.endsWith(" " + n); });
    return l ? parseDetail(l.detail) : null;
  } catch (e) { return null; }
}
/* ---- the files */
const tripFile = (dir) => path.join(dir, "trip.json");
function loadTrip(dir) { try { return JSON.parse(fs.readFileSync(tripFile(dir), "utf8")); } catch (e) { return { active: null, asked: null }; } }
function saveTrip(dir, t) { try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(tripFile(dir), JSON.stringify(t, null, 1)); } catch (e) { /* fine */ } }
/** a place learned on a trip into places.info: the timed way (no ~), the distance it means, the other ways worked out */
function learn(dir, name, mode, minutes, now) {
  const N = require("./characterNotes"), f = path.join(dir, "places.info");
  let head = ["# places I know - how far from home and how long each way (~ = worked out, no ~ = timed on a trip)"], lines = [];
  try { const pi = N.parseInfo(fs.readFileSync(f, "utf8")); if (pi.head.length) head = pi.head; lines = pi.lines; } catch (e) { /* a new file */ }
  const day = new Date(+now || Date.now()).toISOString().slice(0, 10), key = name.toLowerCase();
  let l = lines.find((x) => String(x.text || "").toLowerCase() === key);
  const o = parseDetail(l ? l.detail : "");
  o[mode] = Math.max(1, Math.round(minutes)); delete o.guess[mode]; delete o.no[mode];
  o.km = (o[mode] / 60) * SPEED[mode];
  for (const k of MODES) if (k !== mode && o.guess[k]) { o[k] = NaN; delete o.guess[k]; }
  for (const k of MODES) if (k !== mode && o.no[k] && !(MIN_KM[k] && o.km < MIN_KM[k])) delete o.no[k];
  const detail = detailOf(fill(o));
  if (l) { l.detail = detail; l.date = day; } else { l = { text: name, detail, date: day }; lines.push(l); }
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, N.infoText(head, lines));
  return { name, detail, mode, minutes: o[mode], km: o.km };
}
/** one turn of Tim's: start / ask / a place / the end -> what happened (the trip saved) */
function step(dir, text, now, ctx) {
  const t = +now || Date.now(), tr = loadTrip(dir), out = { trip: null };
  if (tr.active && t - tr.active.at > 6 * 60 * MIN) tr.active = null;            // forgotten after 6 hours
  if (tr.asked && t - tr.asked.at > 30 * MIN) tr.asked = null;
  const st = startOf(text);
  if (tr.asked && !st) { const m = modeOf(text); if (m) { tr.active = { mode: m, at: t, from: "home" }; tr.asked = null; out.started = m; } }
  else if (st && st.mode) { tr.active = { mode: st.mode, at: t, from: "home" }; tr.asked = null; out.started = st.mode; }
  else if (st && st.ask && !(tr.active && GO.test(text) && placeOf(text))) {
    const m = modeOf(String(text).replace(GO, ""));
    const dest = destOf(text), within = withinOf(dir, ctx && ctx.within), known = dest && !m ? knownPlace(dir, dest) : null;
    if (m) { tr.active = { mode: m, at: t, from: "home" }; out.started = m; }
    // 3.464.2: another part of the same place - it just walks over (no question, no trip clock)
    else if (dest && (PARTS.test(dest) || within.has(dest))) { out.moved = dest; tr.asked = null; }
    // 3.464.2: a place it knows the distance to - the sensible way
    else if (known && Number.isFinite(known.km)) { const w = wayFor(known.km, known.no); tr.active = { mode: w, at: t, from: "home" }; tr.asked = null; out.started = w; out.chose = true; out.to = dest; }
    else { tr.asked = { at: t }; out.ask = ASK; }
  }
  if (tr.active && !out.started) {
    const pl = placeOf(text);
    if (pl) { try { out.place = learn(dir, pl, tr.active.mode, (t - tr.active.at) / MIN, t); } catch (e) { /* not kept */ } }
    if (endOf(text)) { out.ended = Object.assign({}, tr.active, { minutes: Math.round((t - tr.active.at) / MIN) }); tr.active = null; }
  }
  saveTrip(dir, tr);
  out.trip = tr.active;
  return out;
}
/** the words for its system prompt */
function tripBlock(s, now) {
  const x = s || {}, t = +now || Date.now(), a = x.trip, lines = [];
  if (x.started) lines.push(`TRIP: you and Tim just set off from home ${LABEL[x.started]} (the clock is running - you will learn how far things are).`);
  else if (a) lines.push(`TRIP: you and Tim are out ${LABEL[a.mode]}, left home ${fmtMin((t - a.at) / MIN)} ago.`);
  if (x.place) lines.push(`JUST LEARNED: there is a ${x.place.name} here - ${fmtMin(x.place.minutes)} ${LABEL[x.place.mode]} from home (about ${detailOf({ km: x.place.km })}). You will remember it; say so naturally if it fits.`);
  if (x.ended) lines.push(`TRIP OVER: you are back - you were out ${fmtMin(x.ended.minutes)} ${LABEL[x.ended.mode]}.`);
  return lines.join("\n");
}
module.exports = { PARTS, destOf, wayFor, withinOf, knownPlace, MODES, LABEL, SPEED, MIN_KM, ASK, fmtMin, parseMin, parseDetail, detailOf, fill, startOf, modeOf, placeOf, endOf, loadTrip, saveTrip, learn, step, tripBlock };
