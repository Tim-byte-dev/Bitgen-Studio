// bitGen Studio — lib/characterLook.js (3.416.0): 👗💧 A CHARACTER'S LOOK, KEPT BETWEEN SELFIES - what they wear and how their hair is,
// changing with their day.
//
// Tim (16 Dec, verbatim): "can the character use it's dataset to create photos that look the same as the specialist, wearing the clothes
// they have in their wardrobe, change clothes after shower, use the last selfie as reference for the next selfie, like if the specialist
// went to the beach and their hair was wet, and they went somewhere else without changing or taking a shower, their hair would still be
// wet after an hour, but slowly dry leave his/her messy if they don't brush it"
//
// THE STATE (characters/<id>/bitgen/look.json - the mind folder):
//   outfit {text, since}        a 👗 wardrobe line they have on (wardrobe.info) - picked when they get dressed / change / after a shower
//   hair {wet 0..1, messy 0..1, salt, at}   wet dries in the air (half-life 45 min); drying UNBRUSHED leaves it messy (and stiff / wavy
//                               after the sea); a brush / comb / blow-dry tidies it; sleeping makes bed hair
//   clean / sweaty / sandy, last {what, at}   what happened last (the beach, a shower, the gym …)
//   selfie {file, at, prompt, outfit}   the last selfie - the next one's reference while nothing changed the look
//   seen [hash]                 the lines already read (an event counts once)
// WHAT CHANGES IT: events(text) reads the character's own words (its NOW: line in the selfie answer, what it says, the selfie prompt, the
// recent turns) - swim / beach / sea / pool / rain = wet (+ salt by the sea, + sand on a beach), shower / bath / washed my hair = wet, clean,
// a fresh outfit, gym / run / workout = sweaty + damp, brushed / combed / blow-dried / hairdresser = tidy (and dry), got dressed / changed
// into … = a new outfit (the wardrobe line it names, else one that suits the place), slept / woke up = bed hair.
//   advance(state, now)  the time passed: the hair dries, the messiness the drying left
//   apply(state, events, wardrobe, now, rand)  the changes
//   describe(state, now) -> {outfit, hair, body, line}  words for the prompt ("her hair still damp and stringy from the sea - about an
//                        hour ago - drying wavy and tangled; she has not brushed it")
//   lastSelfieRole(state, now) -> person | clothing | ""  the last selfie as the next one's reference (same outfit, under 12 h old;
//                        the hair changed a lot since = it shows the clothes only)
// Pure (scripts/test-look416.js): HALF_LIFE, events, placeOf, advance, apply, describe, pickOutfit, wardrobeItems, clothingOf,
// lastSelfieRole, hashOf.
"use strict";
const fs = require("fs");
const path = require("path");

const HALF_LIFE = 45;        // minutes for wet hair to half dry in the air
const MIN = 60000;
const EV = [
  ["sea", /\b(surf(?:ing|ed)?|in the (?:sea|ocean|waves|surf)|swam in the (?:sea|ocean)|salt ?water|swim at the beach|beach swim|ocean swim|sea swim)\b/i],
  ["swim", /\b(swim(?:ming)?|swam|(?:in|into) the pool|dip|jumped in|went in the water|snorkel\w*)\b/i],
  ["rain", /\b(caught in the rain|soaked|drenched|rain(?:ing|ed)? on me|in the rain)\b/i],
  ["shower", /\b(shower(?:ed|ing)?|(?:took|had|have|having) a bath|bathed|washed my hair|hair wash)\b/i],
  ["gym", /\b(gym|work(?:ed|ing)? ?out|running|ran|jog(?:ged|ging)?|training session|spin class|yoga|hike|hiking|sweat\w*)\b/i],
  ["dry", /\b(blow[ -]?dr(?:y|ied|ying)|hair ?dryer|dried my hair|towel[ -]dried|hairdresser|salon)\b/i],
  ["brush", /\b(brush(?:ed|ing)? (?:my|her|his|their|it)|comb(?:ed|ing)?|did my hair|styled my hair|straighten\w*|tied (?:it|my hair) (?:up|back)|ponytail|hairdresser|salon)\b/i],
  ["dress", /\b(got dressed|changed (?:into|clothes|my clothes)|put on|changing into|now wearing|slipped into|threw on|dressed up)\b/i],
  ["sleep", /\b(woke up|just up|slept|nap(?:ped)?|morning hair|bed hair)\b/i],
  ["beach", /\b(beach|sand)\b/i],
];
// "I'm going to the beach later" is not a swim yet - a sentence about what is still to come does not count
const LATER = /\b(going to|gonna|will|'ll|later|tomorrow|tonight|planning|plan to|want to|wanna|might|maybe|hope to|can't wait|before I)\b/i;
const PLACE = [
  ["beach", /\b(beach|swim|bikini|board ?shorts|swimsuit|sea|pool)\b/i],
  ["sport", /\b(gym|sport|running|training|activewear|leggings|track)\b/i],
  ["night", /\b(dinner|party|night out|evening|date|bar|club|gala)\b/i],
  ["work", /\b(work|office|meeting|client|college|class|lecture)\b/i],
  ["home", /\b(home|lounge|relax|pyjamas|pajamas|sofa|couch)\b/i],
];
const hashOf = (s) => { let h = 5381; const t = String(s || ""); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(36); };
const clamp = (x) => Math.max(0, Math.min(1, +x || 0));

/** the events in a piece of the character's own words -> ["sea", "swim", …] (in the order of EV, each once) */
function events(text) {
  const out = [];
  for (const sen of String(text || "").split(/(?<=[.!?\n])\s+|\s*[;,]\s*|\s+-\s+|\s+(?:and then|then|but)\s+/i)) {
    if (!sen.trim() || LATER.test(sen) || /^\s*(nothing|no|none|same)\b/i.test(sen)) continue;
    for (const [k, re] of EV) if (re.test(sen) && !out.includes(k)) out.push(k);
  }
  if (out.includes("shower") && out.includes("beach")) out.splice(out.indexOf("beach"), 1);   // "showered after the beach" - the sand is gone
  if (out.includes("sea")) { const i = out.indexOf("swim"); if (i >= 0) out.splice(i, 1); }
  if (out.includes("swim") && out.includes("beach")) out[out.indexOf("swim")] = "sea";   // a swim at the beach is the sea
  return EV.map(([k]) => k).filter((k) => out.includes(k));
}
/** the wardrobe: its 👗 lines (wardrobe.info parsed, else the profile's wardrobe text split on , ; and new lines) + the clothing
 *  pictures (profile.clothing {file, type, color, notes}) as "<color> <type> - <notes>" -> [string] */
function wardrobeItems(info, profileText, clothing) {
  let L = (info || []).map((l) => [l.text, l.detail].filter(Boolean).join(" - ").trim()).filter(Boolean);
  if (!L.length) L = String(profileText || "").split(/[\n;]+|,(?![^(]*\))/).map((x) => x.trim()).filter((x) => x.length > 2);
  const pics = (clothing || []).map(clothLabel).filter(Boolean);
  return [...new Set(L.slice(0, 60).concat(pics))];
}
/** 3.430.0: 🏷 the wardrobe as THINGS [{id, label}] - each line its own (ten black dresses = ten), from items with ids (lib/characterItems.js),
 *  the profile's words (no id) and the clothing pictures (id "c:<file>"); the functions below take these or plain words */
function wardrobeList(items, profileText, clothing) {
  let L = (items || []).map((l) => ({ id: String(l.id || ""), label: [l.text, l.detail].filter(Boolean).join(" - ").trim() })).filter((x) => x.label);
  if (!L.length) L = String(profileText || "").split(/[\n;]+|,(?![^(]*\))/).map((x) => x.trim()).filter((x) => x.length > 2).map((label) => ({ id: "", label }));
  const pics = (clothing || []).filter((c) => c && c.file).map((c) => ({ id: "c:" + c.file, label: clothLabel(c) })).filter((x) => x.label);
  return L.slice(0, 60).concat(pics);
}
const lab = (x) => (x && typeof x === "object" ? String(x.label || x.text || "") : String(x || ""));
const idOf = (x) => (x && typeof x === "object" ? String(x.id || "") : "");
/** is x the outfit they have on (by its id when both have one, else by its words) */
const same = (x, cur) => { if (!cur) return false; const ci = idOf(cur), xi = idOf(x); return ci && xi ? ci === xi : lab(x) === lab(cur); };
const clothLabel = (c) => c ? [[c.color, c.type].filter(Boolean).join(" "), c.notes].filter(Boolean).join(" - ").trim() : "";
/** the clothing picture of an outfit (when the outfit IS one of the pictures) -> {file, …} | null */
function clothingOf(outfit, clothing) { const t = String(outfit || ""); return t ? (clothing || []).find((c) => c && c.file && clothLabel(c) === t) || null : null; }
const SWIMWEAR = /\b(bikini|swim\w*|board ?shorts|trunks|wetsuit|rash ?vest)\b/i;
/** where the words end up (the LAST place they name wins: "after the beach I went to dinner" = night) -> beach | sport | night | work | home | "" */
function placeOf(where) {
  const w = String(where || ""); let best = "", at = -1;
  for (const [k, re] of PLACE) { const g = new RegExp(re.source, "gi"); let m; while ((m = g.exec(w))) if (m.index >= at) { at = m.index; best = k; } }
  return best;
}
/** 3.450.1: an item's own words - 3 letters and up, small words out ("red" counts: "Red dress" and "Black dress" both had only "dress" and
 *  the first one in the wardrobe won - Tim: "i think the wardrobe may also have this issue") */
const SMALLW = new Set(["the", "and", "her", "his", "with", "for", "new", "old", "one", "pair", "set", "top", "my", "your"]);
const keysOf = (x) => (lab(x).toLowerCase().split(" - ")[0].match(/[a-z]{3,}/g) || []).filter((k) => !SMALLW.has(k));
/** the wardrobe item the words name ("changed into my sundress" = "white linen sundress"): the most of its words in them; a tie goes to
 *  the one with more of ITS words said (all of "red dress" beats half of "black dress") */
function namedIn(items, words) {
  const w = String(words || "").toLowerCase(); let best = null, n = 0, fr = 0;
  for (const x of items || []) {
    const ks = keysOf(x); if (!ks.length) continue;
    const hit = ks.filter((k) => new RegExp("\\b" + k + "s?\\b").test(w)).length, f = hit / ks.length;
    if (hit && (hit > n || (hit === n && f > fr))) { n = hit; fr = f; best = x; }
  }
  return best;
}
/** 3.450.1: the words NAME a wardrobe item (your "wear your red dress", its PROMPT "in a red satin dress") and it is not the one on -> it
 *  puts that on (saved) -> the state, else null */
function wearNamed(dir, text, wardrobe, now) {
  const named = namedIn(wardrobe, text); if (!named) return null;
  const t = +now || Date.now(), s = load(dir, t);
  if (s.outfit && wornItems(s).some((x) => same(named, x))) return null;   // 3.469.0: + what it has on WITH it
  // the words fit what is on as well ("her dress" in the red one) - it stays on
  const w = String(text || "").toLowerCase(), hits = (x) => keysOf(x).filter((k) => new RegExp("\\b" + k + "s?\\b").test(w)).length;
  const on = (wardrobe || []).filter((x) => wornItems(s).some((y) => same(x, y)));
  if (on.length && Math.max(...on.map(hits)) >= hits(named)) return null;
  const out = apply(s, ["dress"], wardrobe, t, String(text || ""));
  save(dir, out); return out;
}
/* 3.469.0 (Tim, 20 Dec: "if the character is wearing more than 1 item of clothing, dynamically add the rest of the clothing, example blue
 * jeans and red shirt, will be image3 and image4 … all images are referenced by the id the llm describes"): an outfit of SEVERAL wardrobe
 * things - s.outfit is the first, s.outfit.with the rest ({text, id}); each its own picture. Its LLM names them by their tags (WEARING:). */
/** what it has on - every piece (pure) */
function wornItems(s) { const o = s && s.outfit; if (!o || !o.text) return []; return [{ text: o.text, id: o.id || "" }].concat((Array.isArray(o.with) ? o.with : []).filter((x) => x && x.text).map((x) => ({ text: x.text, id: x.id || "" }))); }
const slugT = (t) => String(t || "").toLowerCase().split(" - ")[0].replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "item";
/** the wardrobe's tags for its LLM: [{tag, item}] - "blue-jeans", a second "blue-jeans-2" (pure) */
function wardrobeTags(wardrobe) {
  const used = new Map();
  return (wardrobe || []).map((x) => { const b = slugT(lab(x)), n = (used.get(b) || 0) + 1; used.set(b, n); return { tag: n === 1 ? b : b + "-" + n, item: x }; });
}
/** the things its LLM put on by tag (WEARING: blue-jeans, red-shirt) -> the wardrobe items, in its order, no repeats (pure) */
function byWearTags(tags, wardrobe) {
  const T = wardrobeTags(wardrobe), out = [];
  for (const t0 of tags || []) { const t = String(t0 || "").toLowerCase().replace(/^[#\[(]+|[\])].,;:]+$/g, ""); const hit = T.find((x) => x.tag === t); if (hit && !out.includes(hit.item)) out.push(hit.item); }
  return out;
}
/** those things on (saved) - the first the outfit, the rest with it -> the state | null (already on, nothing to put on) */
function wearSet(dir, items, now, why) {
  const L0 = (items || []).filter(Boolean).slice(0, 4); if (!L0.length) return null;
  const t = +now || Date.now(), s = load(dir, t), on = wornItems(s);
  if (on.length === L0.length && L0.every((x) => on.some((y) => same(x, y)))) return null;
  s.outfit = { text: lab(L0[0]), id: idOf(L0[0]), since: t, why: why || "changed", with: L0.slice(1).map((x) => ({ text: lab(x), id: idOf(x) })) };
  if (!s.outfit.with.length) delete s.outfit.with;
  save(dir, s); return s;
}
/** every wardrobe thing the words name in full ("my blue jeans and red shirt" = both) - two or more: all of them on; one or none: as
 *  wearNamed (the best match) -> the state | null */
function wearAll(dir, text, wardrobe, now) {
  const w = String(text || "").toLowerCase(), full = (wardrobe || []).filter((x) => { const ks = keysOf(x); return ks.length > 0 && ks.every((k) => new RegExp("\\b" + k + "s?\\b").test(w)); });
  // the same thing twice by its words (two "red dress" lines): the first
  const seen = new Set(), named = full.filter((x) => { const k = keysOf(x).join(" "); if (seen.has(k)) return false; seen.add(k); return true; });
  if (named.length >= 2) return wearSet(dir, named, now, "changed");
  return wearNamed(dir, text, wardrobe, now);
}
/** an outfit for where they are (its words) - one the words NAME wins; else one that suits the place; not the one they have on when
 *  there is another; dry: no swimwear (after a shower, getting dressed) unless the words name it */
function pickOutfit(items, where, current, rand, dry) {
  if (!items || !items.length) return null;
  const r = typeof rand === "function" ? rand : Math.random, w = String(where || "").toLowerCase();
  // 3.430.0: named = what they put on (even the one they have on); with several that fit the words (ten black dresses) the one they
  // have on stays, else one of them - the id says which
  const named = namedIn(items, w);
  if (named) {   // every thing the words fit as well as the best (ten black dresses, plain or "lace" / "silk") - the one on stays, else one of them
    const hits = (x) => keysOf(x).filter((k) => new RegExp("\\b" + k + "s?\\b").test(w)).length;   // 3.450.1: the same words as namedIn
    const best = hits(named), twins = items.filter((x) => hits(x) === best && lab(x).toLowerCase().split(" - ")[0] === lab(named).toLowerCase().split(" - ")[0]);
    const on = twins.find((x) => same(x, current)); return on || twins[Math.floor(r() * twins.length) % twins.length];
  }
  const kind = placeOf(where), wear = dry && kind !== "beach" ? items.filter((x) => !SWIMWEAR.test(lab(x))) : items;
  const all = wear.length ? wear : items;
  const fits = kind ? all.filter((x) => PLACE.find(([k]) => k === kind)[1].test(lab(x))) : [];
  const pool = (fits.length ? fits : all).filter((x) => !same(x, current));
  const from = pool.length ? pool : all;
  return from[Math.floor(r() * from.length) % from.length];
}
function fresh(now) { return { outfit: null, hair: { wet: 0, messy: 0.15, salt: false, at: now }, clean: true, sweaty: 0, sandy: false, last: null, selfie: null, seen: [], at: now }; }
/** the time passed since the state's own time: the hair dries; drying unbrushed leaves it messier; sweat fades */
function advance(s0, now) {
  const s = JSON.parse(JSON.stringify(s0 || fresh(now))), t = +now, h = s.hair || (s.hair = { wet: 0, messy: 0.15, at: t });
  const mins = Number.isFinite(+h.at) && h.at !== null ? Math.max(0, (t - +h.at) / MIN) : 0;
  if (mins > 0) {
    const wet0 = clamp(h.wet), wet1 = wet0 * Math.pow(0.5, mins / HALF_LIFE), dried = wet0 - wet1;
    h.wet = wet1 < 0.03 ? 0 : wet1;
    h.messy = clamp(h.messy + dried * (h.salt ? 0.8 : 0.55));      // air-dried, unbrushed: tangled - more after salt water
    if (!h.wet && h.salt && mins > 6 * 60) h.salt = false;
    s.sweaty = clamp((+s.sweaty || 0) * Math.pow(0.5, mins / 60));
  }
  h.at = t; s.at = t;
  return s;
}
/** the events, in order, onto the state (where = the words around them - "a swim at the pool", "blow-dried") */
function apply(s0, evs, wardrobe, now, where, rand) {
  const s = advance(s0, now), h = s.hair, t = +now, W = String(where || "");
  // 3.430.0: 🏷 the outfit keeps WHICH thing it is (its id) - its picture is the reference
  const wear = (w, why, dry) => { const o = pickOutfit(wardrobe, w, s.outfit, rand, dry); if (o) s.outfit = { text: lab(o), id: idOf(o), since: t, why }; };
  const swimwear = () => { const sw = (wardrobe || []).filter((x) => SWIMWEAR.test(lab(x))); if (sw.length && !SWIMWEAR.test((s.outfit && s.outfit.text) || "")) s.outfit = { text: lab(sw[0]), id: idOf(sw[0]), since: t, why: "for the swim" }; };
  for (const e of evs || []) {
    if (e === "sea") { h.wet = 1; h.salt = true; h.messy = clamp(h.messy + 0.25); s.clean = false; if (/beach|sand/i.test(W)) s.sandy = true; swimwear(); }
    else if (e === "swim") { h.wet = 1; h.messy = clamp(h.messy + 0.2); s.clean = false; swimwear(); }
    else if (e === "rain") { h.wet = Math.max(h.wet, 0.9); h.messy = clamp(h.messy + 0.2); }
    else if (e === "beach") { s.sandy = true; }
    else if (e === "shower") { h.wet = 1; h.salt = false; h.messy = 0.2; s.clean = true; s.sandy = false; s.sweaty = 0; wear(W.replace(/^.*\bshower\w*\b/i, ""), "after the shower", true); }
    else if (e === "gym") { s.sweaty = 1; h.wet = Math.max(h.wet, 0.35); h.messy = clamp(h.messy + 0.3); s.clean = false; }
    else if (e === "dry") { h.wet = 0; }
    else if (e === "brush") { h.messy = 0.05; }
    else if (e === "dress") { wear(W, "changed", true); }
    else if (e === "sleep") { h.messy = Math.max(h.messy, 0.7); }
    if (e !== "beach") s.last = { what: e, at: t };
    if (["sea", "swim", "rain", "shower", "gym"].includes(e)) s.wetFrom = { what: e, at: t };
  }
  if (!s.outfit) wear(W, "what they have on", true);
  return s;
}
const ago = (ms) => { const m = Math.round(ms / MIN); return m < 50 ? (m < 2 ? "just now" : m + " minutes ago") : (m < 90 ? "about an hour ago" : Math.round(m / 60) + " hours ago"); };
/** words for the prompt */
function describe(s, now) {
  if (!s) return { outfit: "", hair: "", body: "", line: "" };
  const h = s.hair || {}, w = clamp(h.wet), m = clamp(h.messy), t = +now, last = s.last, wf = s.wetFrom || (last && ["sea", "swim", "rain", "shower", "gym"].includes(last.what) ? last : null);
  const from = wf ? ` from the ${{ sea: "sea", swim: "swim", rain: "rain", shower: "shower", gym: "workout" }[wf.what]} (${ago(t - wf.at)})` : "";
  let hair;
  if (w > 0.75) hair = "hair soaking wet" + from;
  else if (w > 0.4) hair = "hair still wet" + from + ", " + (h.salt ? "stringy with salt" : "clumped");
  else if (w > 0.1) hair = "hair still damp" + from + ", drying " + (h.salt ? "wavy and stiff with salt" : "unevenly");
  else hair = "";
  const messy = m > 0.7 ? "very messy and tangled - not brushed" : m > 0.45 ? "messy, unbrushed" : m > 0.25 ? "a little tousled" : "";
  if (!hair && messy) hair = "hair dry but " + messy + (h.salt ? ", wavy and stiff from the salt water" : "");
  else if (hair && messy && w <= 0.4) hair += ", " + messy;
  if (!hair) hair = m < 0.1 ? "hair neatly brushed" : "";
  const body = [s.sandy && "a little sand on the skin", s.sweaty > 0.4 && "a little sweaty"   /* 3.428.0: no longer flushed - it gave red faces (lib/naturalLook.js) */, s.clean && wf && wf.what === "shower" && t - wf.at < 90 * MIN && "freshly showered"].filter(Boolean).join(", ");
  const outfit = s.outfit && s.outfit.text ? "wearing " + s.outfit.text : "";
  return { outfit, hair, body, line: [outfit, hair, body].filter(Boolean).join("; ") };
}
/** the last selfie as the next one's reference -> "person" (the same look: same outfit, the hair much as it was - it keeps the place,
 *  the light, the face), "clothing" (the same outfit but the hair changed a lot since - a swim, a shower, a brush - so it shows the clothes
 *  only) or "" (none: a new outfit, or over 12 h old) */
function lastSelfieRole(s, now) {
  const sf = s && s.selfie; if (!sf || !sf.file) return "";
  if (+now - (+sf.at || 0) > 12 * 60 * MIN) return "";
  if ((sf.outfit || "") !== ((s.outfit && s.outfit.text) || "")) return "";
  if (sf.outfitId && s.outfit && s.outfit.id && sf.outfitId !== s.outfit.id) return "";   // 3.430.0: another of the ten black dresses
  const a = sf.hair || {}, h = (advance(s, now).hair) || {};
  return Math.abs(clamp(a.wet) - clamp(h.wet)) > 0.6 || Math.abs(clamp(a.messy) - clamp(h.messy)) > 0.5 ? "clothing" : "person";
}
/* ---- the files */
const fileOf = (dir) => path.join(dir, "look.json");
function load(dir, now) { try { return JSON.parse(fs.readFileSync(fileOf(dir), "utf8")); } catch (e) { return fresh(+now || Date.now()); } }
function save(dir, s) { try { fs.mkdirSync(dir, { recursive: true }); s.seen = (s.seen || []).slice(-80); fs.writeFileSync(fileOf(dir), JSON.stringify(s, null, 1)); return true; } catch (e) { return false; } }
/** read the character's words (each line once), move the clock, apply -> the state (saved) */
function update(dir, texts, wardrobe, now, where) {
  const t = +now || Date.now(), s = load(dir, t), seen = new Set(s.seen || []), evs = [];
  for (const x of texts || []) { const k = hashOf(x); if (!String(x || "").trim() || seen.has(k)) continue; seen.add(k); events(x).forEach((e) => evs.push(e)); }
  const out = apply(s, evs, wardrobe, t, where || (texts || []).join(" "));
  out.seen = [...seen]; out.events = evs;
  save(dir, out);
  return out;
}
/** the selfie that was made: kept as the next one's reference (with the outfit it showed) */
function selfieMade(dir, file, prompt, now) {
  const t = +now || Date.now(), s = advance(load(dir, t), t);
  s.selfie = { file: path.basename(String(file || "")), at: t, prompt: String(prompt || "").slice(0, 600), outfit: (s.outfit && s.outfit.text) || "", outfitId: (s.outfit && s.outfit.id) || "", hair: { wet: s.hair.wet, messy: s.hair.messy } };   // 3.430.0: + which thing
  save(dir, s); return s.selfie;
}
/* 3.461.0 (Tim, 19 Dec: "and still not wearing whats in the wardrobe only"): its LLM is told to wear only its wardrobe, but its shot's words
 * still dressed it in their own clothes ("in a white t-shirt and jeans") - and the picture follows the words. onlyWardrobe takes every
 * clothes phrase that is not what it has on out of the words and says what it has on instead (once). (pure) */
const GARMENT = "(?:t-?shirts?|tees?|tank tops?|crop tops?|tops?|blouses?|shirts?|singlets?|dress(?:es)?|gowns?|skirts?|jackets?|coats?|blazers?|hoodies?|"
  + "sweaters?|jumpers?|cardigans?|vests?|jeans|pants|trousers|shorts|leggings|suits?|tracksuits?|bikinis?|swimsuits?|bathers|robes?|bathrobes?|"
  + "pyjamas|pajamas|overalls|uniforms?|scrubs|aprons?|jumpsuits?|rompers?|kimonos?|onesies?|lingerie|sundress(?:es)?|polo shirts?|flannels?)";
const CLOTHES_RE = new RegExp("\\b(?:wearing|wears|dressed in|clad in|in)\\s+(?:(?:a|an|her|his|their|some|the|matching)\\s+)?(?:[\\w'-]+\\s+){0,5}?" + GARMENT
  + "\\b(?:\\s*(?:,|and|with|over)\\s+(?:(?:a|an|her|his|their|some|the)\\s+)?(?:[\\w'-]+\\s+){0,4}?" + GARMENT + "\\b)*"
  // 3.464.3: and the detail that follows it ("with white polka dots", "with thin straps") - another dress's details stayed behind
  + "(?:\\s+with\\s+(?:[\\w'-]+\\s+){0,3}?(?:polka dots|dots|stripes|print|pattern|buttons|sleeves|straps|collar|lace|ruffles|sequins|embroidery|pockets|zip|belt|hood|neckline|trim|flowers|florals?|checks|frills|fringe|bow|slit|cutouts?))?", "gi");
/** 3.517.0: do the words say what the person has on (or that they have nothing on) - else a shot with no picture of them leaves it open (pure) */
const SAYS_RE = new RegExp(CLOTHES_RE.source + "|\\b" + GARMENT + "\\b|\\b(?:wearing|wears|dressed|clothes|clothing|outfit|costume|armou?r|underwear|towel|swimwear|naked|nude|topless|undressed|shirtless|bare-chested)\\b", "i");
const GARMENT_RE = new RegExp("\\b" + GARMENT + "\\b", "i");
const saysClothes = (t) => SAYS_RE.test(String(t || ""));
/** everyday clothes at the first "a woman / the man …" of the words (else at their end) (pure) */
function everyday(prompt) {
  const P = String(prompt || ""), W = " wearing everyday clothes (a plain t-shirt and jeans)", m = /\b(?:a|an|the)\s+(?:\d+[- ]year[- ]old\s+)?(?:young\s+|older\s+|middle-aged\s+)?(?:woman|man|girl|boy|lady|guy|person|teenager)\b/i.exec(P);
  if (!P || saysClothes(P)) return P;
  return m ? P.slice(0, m.index + m[0].length) + W + P.slice(m.index + m[0].length) : P.replace(/[.\s]*$/, ".") + " Fully dressed," + W + ".";
}
function onlyWardrobe(prompt, outfit, worn) {
  // 3.464.3 (Tim: "the prompt is still wrong, it is saying something different from the description in the picture in wardrobe"): every
  // clothes phrase is the ONE description of what it has on (wornText - the wardrobe line + its picture's description), said once. A phrase
  // was kept before when its garment matched ("a short blue dress" for the red one) - the words then said another dress than the picture.
  const P = String(prompt || ""), on0 = String(worn || lab(outfit).replace(/\s+-\s+/g, ", ")).trim(), on = on0.charAt(0).toLowerCase() + on0.slice(1); if (!P || !on) return P;
  const the = /^(?:a|an|the|her|his|their|my|some)\s/i.test(on) ? on : "the " + on;
  // already says it word for word: kept (shielded while the other clothes phrases go)
  const at = P.toLowerCase().indexOf(on.toLowerCase()), KEEP = "\u0001";
  const P1 = at >= 0 ? P.slice(0, at) + KEEP + P.slice(at + on.length) : P;
  let said = at >= 0;
  return P1.replace(CLOTHES_RE, (m) => { if (m.includes(KEEP)) return m; if (said) return ""; said = true; return "wearing " + the; })
    .split(KEEP).join(on).replace(/\s+([,.])/g, "$1").replace(/,\s*,/g, ",").replace(/\s{2,}/g, " ").trim().replace(/[,;\s]+$/, "");
}
/** 3.464.3: the one description of what it has on - the wardrobe line's name + the description under its picture (pics: that line's
 *  pictures, lib/characterPictures.js ofItem); no picture description = the line as written (pure) */
function wornText(outfit, pics) {
  const L0 = lab(outfit).trim(); if (!L0) return "";
  const parts = L0.split(/\s+-\s+/), name = parts[0].trim(), rest = parts.slice(1).join(", ").trim();
  const looks = ((pics || []).find((x) => x && String(x.looks || "").trim()) || {}).looks || "";
  const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  return looks ? `${lc(name)} (${String(looks).trim().replace(/[.\s]+$/, "")})` : lc(rest ? `${name}, ${rest}` : name);
}

module.exports = { GARMENT_RE, saysClothes, everyday, wornItems, wardrobeTags, byWearTags, wearSet, wearAll, wornText, onlyWardrobe, HALF_LIFE, EV, LATER, PLACE, SWIMWEAR, placeOf, namedIn, wearNamed, keysOf, events, wardrobeItems, wardrobeList, lab, idOf, same, clothLabel, clothingOf, pickOutfit, fresh, advance, apply, describe, lastSelfieRole, hashOf, load, save, update, selfieMade, fileOf };
