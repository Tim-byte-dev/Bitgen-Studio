// bitGen Studio — lib/mediaSearch.js (3.35.0, EDITOR-GAP Round 2 item 3): FIND A SHOT BY WHAT IS IN IT - pure.
// Tim: "go next" -> "AI search of all media ("the shot with the red car at night") + ratings / tags / smart bins".
// What is searched (lib/mediaIndex.js gathers it per file): the file's name, its tags (yours and the ones the vision
// model gave it), the vision model's description, the prompt the app made it with, and the words said in it (Whisper).
// Ranking is words, not a second AI model: each word is stemmed ("cars" = "car"), a word also finds the words that mean
// the same here (CONCEPTS - "night" finds "dark", "evening", "moonlit"; colours find their shades), and a file that has
// EVERY word you typed comes before one that has only some (then BM25 over the weighted fields).
// THE QUERY - plain words plus any of these (a smart bin is a saved query, so it can hold them too):
//   ★3  ★★★  rating:3  stars:3      at least 3 stars          rating:0 | unrated     no stars yet
//   #night  tag:night               has that tag (yours or the vision model's)     -#night  not that tag
//   type:video | image | sound      kind of file  (is:video works too; -type:sound = not that kind)
//   in:gallery | assets | global | project          where it lives
//   is:pick | is:reject             flagged        days:7     changed in the last 7 days
//   is:described | not:described    the vision model has (not) looked at it yet
//   "red car"                       those words together      -word     not that word
//   PURE: tokens(text), stem(w), parse(q), search(items, q, o) -> [{key, kind, src, name, score, cover, hits, snippet}]
//         doc(item) -> {terms: Map, len}, snippet(item, hits), CONCEPTS, STOP
"use strict";

const STOP = new Set(("a an the and or of to in on at by for from with without into onto over under near is are was were be "
  + "been it its this that these those there here some any all my our your me i we you show find get give where which who "
  + "what when how one ones thing things shot shots clip clips picture pictures photo photos image images video videos "
  + "footage scene scenes take takes file files frame frames sound sounds audio please also very just like looks look up").split(" "));

// words that mean the same thing when you look for a shot - one line a meaning (first word = its name); colours too
const CONCEPTS = [
  "night nighttime dark darkness evening moonlit moonlight midnight nocturnal",
  "day daytime daylight sunny sunshine morning noon afternoon",
  "sunset dusk twilight sundown",
  "sunrise dawn daybreak",
  "car cars vehicle automobile sedan taxi suv hatchback coupe",
  "truck lorry pickup van",
  "person people man woman men women boy girl child children kid kids figure human guy lady",
  "crowd group audience",
  "water sea ocean lake river waves wave",
  "beach shore coast sand",
  "city street streets urban downtown skyline buildings building",
  "forest woods trees tree jungle woodland",
  "mountain mountains hill hills peak",
  "sky clouds cloud cloudy",
  "rain rainy raining wet storm stormy",
  "snow snowy winter ice icy",
  "fire flames flame burning blaze",
  "indoor indoors inside interior room",
  "outdoor outdoors outside exterior",
  "closeup close macro",
  "wide establishing landscape panorama panoramic aerial drone",
  "talk talking speaking speaks speech conversation dialogue interview chatting",
  "sing singing singer song music vocals",
  "dance dancing dancer",
  "run running runner jogging",
  "dog dogs puppy hound",
  "cat cats kitten",
  "horse horses pony",
  "bird birds",
  "happy smiling smile laughing laugh joyful cheerful",
  "sad crying tears unhappy",
  "angry shouting furious",
  "red crimson scarlet maroon ruby",
  "blue navy azure cobalt",
  "green emerald olive lime",
  "yellow golden gold amber",
  "orange tangerine",
  "purple violet magenta lilac lavender",
  "pink rose",
  "black ebony",
  "white ivory",
  "grey gray silver",
  "brown tan beige",
  "neon glowing glow",
];

/** a light English stemmer - the same on both sides, so it only has to be consistent (pure) */
function stem(w0) {
  let w = String(w0 || "").toLowerCase();
  if (w.length <= 3 || /\d/.test(w)) return w;
  if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
  if (/sses$/.test(w)) return w.slice(0, -2);
  if (/(ches|shes|xes|zes)$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  const undouble = (s) => (/([bdfgklmnprt])\1$/.test(s) ? s.slice(0, -1) : s);
  if (/ing$/.test(w) && w.length > 5) return undouble(w.slice(0, -3));
  if (/ed$/.test(w) && w.length > 4) return undouble(w.slice(0, -2));
  return w;
}
/** words of a text, lower case, accents gone (any script's letters and digits) (pure) */
function tokens(text) {
  const t = String(text == null ? "" : text).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return t.match(/[\p{L}\p{N}]+/gu) || [];
}
const CONCEPT_OF = new Map();                  // stem -> concept index
CONCEPTS.forEach((line, i) => line.split(" ").forEach((w) => { const s = stem(w); if (!CONCEPT_OF.has(s)) CONCEPT_OF.set(s, i); }));
const KIND_WORD = { video: "video", videos: "video", movie: "video", clip: "video", image: "images", images: "images", picture: "images",
  pictures: "images", photo: "images", still: "images", stills: "images", sound: "sound", sounds: "sound", audio: "sound", music: "sound",
  song: "sound", voice: "sound" };

/** the query -> {words: [stem], phrases: [text], not: [stem], tags: [t], notTags: [t], kind, notKind, where, min, unrated, flag, days,
 *  described} (pure) */
function parse(q) {
  const out = { words: [], phrases: [], not: [], tags: [], notTags: [], kind: "", notKind: "", where: "", min: 0, unrated: false, flag: "", days: 0, described: null };
  let s = String(q == null ? "" : q);
  s = s.replace(/"([^"]+)"/g, (_m, p) => { const t = tokens(p).join(" "); if (t) out.phrases.push(t); return " "; });
  for (const raw of s.split(/\s+/).filter(Boolean)) {
    const w = raw.toLowerCase();
    let m;
    if ((m = /^(★+)$/.exec(w))) { out.min = Math.min(5, m[1].length); continue; }
    if ((m = /^(?:★|\*)([0-5])★?$/.exec(w)) || (m = /^(?:rating|stars?|r)(?::|>=|=|>)([0-5])$/.exec(w)) || (m = /^([0-5])★$/.exec(w))) {
      const n = +m[1]; if (n === 0) out.unrated = true; else out.min = n; continue; }
    if (w === "unrated") { out.unrated = true; continue; }
    if ((m = /^-(?:#|tag:)(.+)$/.exec(w))) { out.notTags.push(tagName(m[1])); continue; }
    if ((m = /^(?:#|tag:)(.+)$/.exec(w))) { out.tags.push(tagName(m[1])); continue; }
    if ((m = /^(-?)(?:type|is|kind):(.+)$/.exec(w)) && KIND_WORD[m[2]]) { out[m[1] ? "notKind" : "kind"] = KIND_WORD[m[2]]; continue; }
    if ((m = /^in:(gallery|assets|global|project)$/.exec(w))) { out.where = m[1]; continue; }
    if ((m = /^(?:is|flag):(pick|picked|reject|rejected)$/.exec(w))) { out.flag = /^pick/.test(m[1]) ? "pick" : "reject"; continue; }
    if ((m = /^days?:(\d{1,4})$/.exec(w))) { out.days = +m[1]; continue; }
    if (w === "is:described") { out.described = true; continue; }
    if (w === "not:described" || w === "is:undescribed") { out.described = false; continue; }
    if (w.startsWith("-") && w.length > 1) { tokens(w.slice(1)).forEach((t) => out.not.push(stem(t))); continue; }
    for (const t of tokens(w)) if (!STOP.has(t)) out.words.push(stem(t));
  }
  out.words = [...new Set(out.words)];
  return out;
}
/** a tag as it is kept: lower case, words joined by "-" (pure) */
function tagName(t) { return tokens(t).join("-").slice(0, 40); }

const FIELDS = [["tags", 3], ["name", 2], ["desc", 1.5], ["prompt", 1], ["words", 1]];
function nameText(n) { return String(n || "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_\-.]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2"); }
function fieldText(it, f) {
  if (f === "tags") return [].concat(it.tags || [], it.auto || []).map((t) => String(t).replace(/-/g, " ")).join(" ");
  if (f === "name") return nameText(it.name);
  return String(it[f] || "");
}
/** one file's searchable words: stem -> weighted count, and its weighted length (pure) */
function doc(it) {
  const terms = new Map(); let len = 0;
  for (const [f, wt] of FIELDS) for (const t of tokens(fieldText(it, f))) {
    if (STOP.has(t)) continue;
    const s = stem(t); terms.set(s, (terms.get(s) || 0) + wt); len += wt;
  }
  return { terms, len };
}
/** the sentence that shows why it was found (pure) */
function snippet(it, hits) {
  const hs = new Set(hits || []);
  for (const f of ["desc", "words", "prompt"]) {
    const txt = String(it[f] || "");
    if (!txt) continue;
    const parts = txt.split(/(?<=[.!?])\s+/);
    const p = parts.find((x) => tokens(x).some((t) => hs.has(stem(t))));
    if (p) return (f === "words" ? "🗣 " : f === "prompt" ? "✎ " : "") + (p.length > 160 ? p.slice(0, 157) + "…" : p);
  }
  return "";
}
const allTags = (it) => new Set([].concat(it.tags || [], it.auto || []).map(tagName));
function passes(it, P, now) {
  if (P.kind && it.kind !== P.kind) return false;
  if (P.notKind && it.kind === P.notKind) return false;
  if (P.where === "gallery" && it.src !== "output") return false;
  if (P.where === "assets" && it.src === "output") return false;
  if ((P.where === "global" || P.where === "project") && (it.src === "output" || (it.scope || "project") !== P.where)) return false;
  const r = +it.rating || 0;
  if (P.unrated && r) return false;
  if (P.min && r < P.min) return false;
  if (P.flag && it.flag !== P.flag) return false;
  if (P.days && (now - (+it.mtime || 0) * 1000) > P.days * 86400000) return false;
  if (P.described === true && !it.desc) return false;
  if (P.described === false && it.desc) return false;
  const tg = allTags(it);
  if (P.tags.some((t) => !tg.has(t))) return false;
  if (P.notTags.some((t) => tg.has(t))) return false;
  return true;
}
/** items [{key, src, kind, name, mtime, rating, flag, tags, auto, desc, prompt, words, scope}], q -> ranked results (pure).
 *  o = {limit 200, now} */
function search(items, q, o) {
  const P = typeof q === "object" && q && q.words ? q : parse(q);
  const now = (o && o.now) || Date.now();
  const limit = (o && o.limit) || 200;
  const pool = (items || []).filter((it) => passes(it, P, now));
  const docs = pool.map((it) => ({ it, d: doc(it), low: tokens(FIELDS.map(([f]) => fieldText(it, f)).join(" ")).join(" ") }));
  const textual = P.words.length || P.phrases.length;
  const excluded = (x) => P.not.some((s) => x.d.terms.has(s));
  if (!textual) {
    return docs.filter((x) => !excluded(x))
      .sort((a, b) => (+b.it.rating || 0) - (+a.it.rating || 0) || (+b.it.mtime || 0) - (+a.it.mtime || 0))
      .slice(0, limit).map((x) => ({ key: x.it.key, kind: x.it.kind, src: x.it.src, name: x.it.name, score: 0, cover: 1, hits: [], snippet: "" }));
  }
  const N = docs.length || 1, avg = docs.reduce((s, x) => s + x.d.len, 0) / N || 1;
  const df = new Map();
  for (const x of docs) for (const s of x.d.terms.keys()) df.set(s, (df.get(s) || 0) + 1);
  const idf = (s) => Math.log(1 + (N - (df.get(s) || 0) + 0.5) / ((df.get(s) || 0) + 0.5));
  const k1 = 1.2, b = 0.75;
  const bm = (x, s) => { const tf = x.d.terms.get(s) || 0; return tf ? idf(s) * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * x.d.len / avg)) : 0; };
  const same = (s) => { const c = CONCEPT_OF.get(s); return c == null ? [] : CONCEPTS[c].split(" ").map(stem).filter((t) => t !== s); };
  const out = [];
  for (const x of docs) {
    if (excluded(x)) continue;
    let score = 0, got = 0; const hits = [];
    for (const s of P.words) {
      let sc = bm(x, s);
      if (sc) hits.push(s);
      else for (const t of same(s)) { const v = 0.6 * bm(x, t); if (v > sc) { sc = v; if (!hits.includes(t)) hits.push(t); } }
      if (sc) { got++; score += sc; }
    }
    for (const p of P.phrases) if ((" " + x.low + " ").includes(" " + p + " ")) { got++; score += 3; hits.push(...p.split(" ").map(stem)); }
    const want = P.words.length + P.phrases.length;
    if (!got) continue;
    out.push({ key: x.it.key, kind: x.it.kind, src: x.it.src, name: x.it.name, score: Math.round(score * 1000) / 1000,
               cover: Math.round((got / want) * 1000) / 1000, hits: [...new Set(hits)], snippet: snippet(x.it, hits) });
  }
  out.sort((a, b2) => b2.cover - a.cover || b2.score - a.score || a.name.localeCompare(b2.name));
  return out.slice(0, limit);
}

module.exports = { STOP, CONCEPTS, stem, tokens, parse, tagName, doc, snippet, search, nameText };
