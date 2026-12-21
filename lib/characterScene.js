// bitGen Studio — lib/characterScene.js (3.461.0): 📍 WHERE A CHARACTER'S SHOT IS, AND ITS THINGS IN USE.
// Tim (19 Dec, verbatim): "the character is still not interacting with their assets that are in the pictures and the environment/location
// is still random".
// Why: every 🤳 / 🎥 / 📷 / 📹 asked its LLM to "think about where you would be at this time of day" - with no place in its day (lib/
// characterDay.js) it made one up each time; and its things only rode along as "With: the fridge (…)" - in the picture, nobody using them.
//   sceneOf(dir, now) -> {place, words, home, fromDay}   WHERE IT IS: today's place (its day), else HOME (its 🏠 accommodation) - never made up
//   whereAsk(scene) (pure)          the lines its LLM gets: the shot is taken THERE; it moves only when Tim asks or it says so (NOW:)
//   movedTo(w, known) (pure)        a place its own NOW: line / prompt says it went to ("I'm at the beach") -> the place | ""
//   placePics(place, pics) (pure)   the pictures of that place (the home / the room / the place) - an environment reference
//   inPlace(prompt, scene) (pure)   the prompt with the place said, when its words left it out ("In the kitchen at home.")
//   useLines(prompt, things, p) (pure)   its OBJECTS in the shot USED in the words ("She holds her fridge open.") when the prompt only names them
//   USE_ASK - the rule added to the shot's ask
"use strict";
const fs = require("fs"), path = require("path");

const clip = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 300);
const wordsOf = (t) => (String(t || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => w.length > 1 && !/^(the|a|an|my|her|his|their|of|and)$/.test(w));
const USE_ASK = "YOUR THINGS IN THE SHOT ARE IN USE: when one of your things is in it, you are doing something with it - holding, opening, "
  + "leaning on, sitting in, feeding, driving, pouring - and the PROMPT says what (\"she holds her fridge door open\"), not just that it is there.";

/** the first line of its 🏠 accommodation ("a two-bedroom flat | Brunswick, top floor") -> "a two-bedroom flat (Brunswick, top floor)" | "" */
function homeOf(dir) {
  try {
    for (const l of fs.readFileSync(path.join(dir, "accommodation.info"), "utf8").split(/\r?\n/)) {
      const s = l.trim(); if (!s || /^#/.test(s)) continue;
      const [what, more] = s.split("|").map((x) => clip(x, 160));
      return what + (more ? ` (${more})` : "");
    }
  } catch (e) { /* none */ }
  return "";
}
/** where its shot is: today's place, else home */
function sceneOf(dir, now, p) {
  const D = require("./characterDay"); let place = "", fromDay = false;
  try { const n = D.today(dir, +now || Date.now()).now; if (n && n.where && n.where.place) { place = n.where.place; fromDay = true; } } catch (e) { /* home */ }
  if (!place) place = "home";
  return sceneFor(place, dir, { fromDay, p });
}
/** 3.462.0 / 3.463.0: the scene for a place - a 🌍 library location (by its name, or its home / a room of it when its home is a location -
 *  profile.home_location) carries its entry (env), the sub-location (sub) and its lines (lib/envLibrary.js) */
function sceneFor(place, dir, o) {
  const x = o || {}, D = require("./characterDay"), home = homeOf(dir), w0 = D.whereWords(place, dir);
  let env = null, sub = null, atHome = false;
  try {
    const E = require("./envLibrary"), hit = E.locationFor(place, x.p);
    if (hit) { const A = E.assets(); env = Object.assign({}, hit.loc, { block: E.block(hit.loc, A, hit.sub), assets: A }); sub = hit.sub; atHome = !!hit.home; }
  } catch (e) { env = null; }
  // the library's words (what it is like) go to its LLM (env.block), not into the prompt: "by the bar" in them read as a move to the bar
  const words = env ? (atHome ? `at home - ${env.name}` : `at ${env.name}`) + (sub ? `, in the ${sub.name.toLowerCase()}` : "")
    : place === "home" ? `at home${home ? " - " + home : ""}` : (/^in the /.test(w0) ? w0 + " at home" : w0);
  return { place: env && !atHome ? env.name : place, words, home, fromDay: !!x.fromDay, env, sub };
}
/** 3.462.0: the library location's picture (the sub-location the words name, else where it is) + the things there the shot names that the
 *  picture does not hold (lib/envLibrary.js picsFor) -> things */
function envPics(scene, words, max) {
  if (!scene || !scene.env) return [];
  let out = []; try { out = require("./envLibrary").picsFor(scene.env, String(words || "") + (scene.sub ? " " + scene.sub.name : ""), scene.env.assets, max || 3); } catch (e) { out = []; }
  // 3.486.0: the place's owner (an NPC with a picture) when the words name them - right after the place's picture
  try { const np = require("./envOwners").npcPics(scene.env, words); if (np.length) { const at = out.findIndex((t) => t.role === "environment") + 1; out.splice(at, 0, ...np); out = out.slice(0, Math.max(max || 3, at + 1)); } } catch (e) { /* none */ }
  return out;
}
/** its LLM's lines for the place (pure) */
function whereAsk(s) {
  if (!s || !s.place) return "";
  return `\nWHERE YOU ARE: ${s.words}. The shot is taken THERE - that place, its light and its things. Don't make up another place: you are `
    + "somewhere else only if Tim asks for it or you go there now - then say it on the NOW: line (\"walked down to the beach\")."
    + (s.env && s.env.block ? s.env.block : "") + (s.env ? (() => { try { return require("./envOwners").shotLine(s.env); } catch (e) { return ""; } })() : "");   // 3.486.0
}
/** a place its NOW: line / prompt says it went to (pure) */
function movedTo(w, known) {
  const D = require("./characterDay");
  return D.placeIn(String((w && w.now) || ""), known) || "";
}
/** 3.475.0 (Tim, 20 Dec: "the location should come from environment, but location is not working to generate"): a place the words NAME -
 *  a 🌍 library location by its name anywhere in them ("send me a selfie at the Ocean Grill", "Kevin's house" = "Kevins house"), else one of
 *  the known places after at / in / to … ("at the beach") - "" when none (pure on the two lists) */
const normW = (t) => " " + String(t || "").toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim() + " ";
const escR = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function placeNamed(text, libNames, known) {
  const t = normW(text); if (!t.trim()) return "";
  const byLen = (a, b) => b.length - a.length;
  for (const n of [...new Set((libNames || []).filter(Boolean))].sort(byLen)) { const k = normW(n).trim(); if (k.length > 2 && t.includes(" " + k + " ")) return n; }
  for (const n of [...new Set((known || []).filter(Boolean))].sort(byLen)) {
    const k = normW(n).trim(); if (k.length < 3) continue;
    if (k === "home" ? / (at|back|go|going|went|come|came|get|got) home /.test(t) : new RegExp(` (at|in|inside|into|to|from|on|by|near) (the |my |your |our |her |his |their )?${escR(k)}s? `).test(t)) return n;
  }
  return "";
}
/** the pictures of a place - home = its accommodation's, a room = that room's, a place = that place's (pure) */
function placePics(place, pics) {
  const p = String(place || "").toLowerCase().trim(); if (!p) return [];
  const L = (pics || []).filter((x) => x && x.note !== "wardrobe.info" && x.note !== "assets.info");
  if (p === "home") return L.filter((x) => x.note === "accommodation.info").slice(0, 1).map((x) => Object.assign({}, x, { role: "environment" }));
  const pw = wordsOf(p);
  const hit = L.filter((x) => (x.note === "rooms.info" || x.note === "places.info") && (() => { const iw = wordsOf(x.item); return iw.length && (iw.join(" ") === pw.join(" ") || iw[iw.length - 1] === pw[pw.length - 1]); })());
  const plain = hit.find((x) => !x.state) || hit[0];
  return plain ? [Object.assign({}, plain, { role: "environment" })] : [];
}
/** the prompt with its place said, when the words left it out (pure) */
function inPlace(prompt, s) {
  const P = String(prompt || "").trim(); if (!s || !s.place || !P) return P;
  const pw = s.place === "home" ? ["home"].concat(wordsOf(s.home).slice(0, 3)) : wordsOf(s.place);
  const have = new Set(wordsOf(P));
  if (pw.some((w) => have.has(w) || have.has(w + "s"))) return P;
  const say = s.place === "home" ? `At home${s.home ? " - " + s.home.replace(/\s*\(.*\)$/, "") : ""}` : (s.words.charAt(0).toUpperCase() + s.words.slice(1)).replace(/ - .*$/, "");
  return P.replace(/[.\s]+$/, "") + ". " + say + ".";
}
const USE_RE = /\b(look|looks|looking|looked|watch|watches|watching|see|sees|seeing|point|points|pointing|wave|waves|waving|talk|talks|talking|hold|holds|holding|held|open|opens|opening|opened|use|uses|using|pet|pets|petting|stroke|strokes|stroking|lean|leans|leaning|sit|sits|sitting|drive|drives|driving|reach|reaches|reaching|grab|grabs|grabbing|pour|pours|pouring|feed|feeds|feeding|play|plays|playing|touch|touches|touching|carry|carries|carrying|hug|hugs|hugging|ride|rides|riding|cook|cooks|cooking|wash|washes|washing|drink|drinks|drinking|read|reads|reading|push|pushes|pushing|pull|pulls|pulling|close|closes|closing|shut|shuts|shutting|show|shows|showing|lift|lifts|lifting|fill|fills|filling|polish|polishes|polishing|water|waters|watering|walk|walks|walking)\b/i;
const PETS = /\b(dog|puppy|pup|cat|kitten|horse|pony|bird|parrot|rabbit|bunny)\b/i, RIDES = /\b(car|ute|truck|van|bike|bicycle|motorbike|motorcycle|scooter|boat|jeep)\b/i;
const OPENS = /\b(fridge|freezer|door|cupboard|cabinet|wardrobe|closet|drawer|oven|microwave|box|chest|gate|window|lid|suitcase)\b/i;
const HELD = /\b(phone|cup|mug|glass|book|bottle|guitar|camera|bag|laptop|tablet|plate|bowl|brush|tool|ball|racket|board)\b/i;
/** a verb for using it (pure) */
function useVerb(item, state) {
  const st = String(state || "").toLowerCase(), it = String(item || "");
  if (/\bopen\b/.test(st)) return { v: "holds", after: " open" };
  if (PETS.test(it)) return { v: "pets", after: "" };
  if (OPENS.test(it) && !/\b(closed|shut)\b/.test(st)) return { v: "holds", after: " open" };
  if (RIDES.test(it)) return { v: "leans on", after: "" };
  if (HELD.test(it)) return { v: "holds", after: "" };
  if (/\b(closed|shut)\b/.test(st)) return { v: "rests a hand on", after: "" };
  return { v: "reaches for", after: "" };
}
/** its objects in the shot USED in the words: a thing the prompt only names (or leaves out) gets a short line of it in use (pure) */
function useLines(prompt, things, p) {
  const P = String(prompt || "").trim(); if (!P) return P;
  let g = ""; try { g = require("./characterPortrait").genderWord(p || {}); } catch (e) { g = ""; }
  const pr = String((p && p.pronouns) || "").toLowerCase(), she = g === "woman" || /^she|her\b/.test(pr), he = !she && (g === "man" || /^he\b|^him|his\b/.test(pr));
  const Sub = she ? "She" : he ? "He" : "They", poss = she ? "her" : he ? "his" : "their", verbS = !(she || he);
  const add = [];
  for (const t of (things || []).filter((x) => x && (x.role === "object" || (x.env && x.kind === "person"))).slice(0, 2)) {
    const iw = wordsOf(t.item); if (!iw.length) continue;
    const last = iw[iw.length - 1], re = new RegExp(`\\b${last}s?\\b`, "i");
    // already in use in the words - a use word NEXT to it ("opens her fridge", "the dog she is petting"), not anywhere in a long sentence
    const near = new RegExp(`((?:\\S+\\s+){0,5})\\b${last}s?\\b((?:\\s+\\S+){0,3})`, "gi"); let m, inUse = false;
    while ((m = near.exec(P))) { if (USE_RE.test(m[1] + " " + m[2])) { inUse = true; break; } }
    if (inUse) continue;
    // 3.462.0 🌍 a library thing is the place's, not its own ("the octopus"); an animal there is fed / watched, an extra talked with
    const u = t.env && t.kind === "person" ? { v: "talks with", after: "" } : t.env && t.kind === "animal" && !PETS.test(t.item) ? { v: "feeds", after: "" } : useVerb(t.item, t.state), v = verbS ? u.v.replace(/^holds/, "hold").replace(/^pets/, "pet").replace(/^leans/, "lean").replace(/^rests/, "rest").replace(/^reaches/, "reach").replace(/^talks/, "talk").replace(/^feeds/, "feed") : u.v;
    const nm = clip(t.item, 60), named = /^[A-Z][a-z]/.test(nm) && !/\s[A-Z]/.test(nm) ? nm[0].toLowerCase() + nm.slice(1) : nm;   // "Fridge" -> "fridge"; "Max" (a name, one word) stays
    add.push(`${Sub} ${v} ${t.env ? "the " : PETS.test(nm) || !/^[A-Z]/.test(named) ? poss + " " : ""}${named}${u.after}${t.looks ? ` (${clip(t.looks, 120)})` : ""}.`);
  }
  return add.length ? P.replace(/[.\s]+$/, "") + ". " + add.join(" ") : P;
}

module.exports = { USE_ASK, homeOf, sceneOf, sceneFor, envPics, whereAsk, movedTo, placeNamed, placePics, inPlace, useVerb, useLines };
