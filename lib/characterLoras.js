// bitGen Studio — lib/characterLoras.js (3.423.0): 🧬 LoRAs FOR A CHARACTER AND ITS THINGS - the character itself, its home / rooms /
// places (location), its assets (cars, pets …) and its interests - riding with its 🤳 🎥 📷 📹 when they are in the shot.
// Tim (16 Dec, verbatim): "allow me to add loras for the character, location , assets, pets, interests"
//   characters/<id>/bitgen/loras.json [{id, for: self | accommodation.info | rooms.info | places.info | assets.info | interests.info,
//   item (the line's thing - "" for self), path (the LoRA file in ComfyUI's loras folder), weight (-4..4, 0.8), kind (both | image |
//   video), trigger (words the LoRA was trained on - added to the prompt)}]
//   list / add / update / remove
//   forShot(entries, prompt, kind) -> {loras [{path, weight}], triggers [], used [{for, item, path}]}  the character's own always; a thing's
//   when the shot's words name it (lib/characterPictures.js about - its last word or all its words); only the kind that fits; at most 4
//   ofShot(name, prompt, kind, project) the same from the character's files (routes/index.js /api/generate and /api/genimage with
//   `character` - the shot's request)
//   withTriggers(prompt, triggers)   the trigger words once, at the end
// Pure (scripts/test-charloras423.js): FOR, KINDS, clean, forShot, withTriggers.
"use strict";
const fs = require("fs");
const path = require("path");

// 3.464.0 (Tim, 19 Dec: "can we change lora's dynamically, we keep the characters lora/refmod the same all the time but we use different loras
// depending on the situation. we add a list of loras to the character editor, different locations, clothing, actions etc and keywords for
// each one, then depending on the keywords it will load up to 3 loras at the preset weights" + "4 should be max because of the shift if too
// many" + "the character should deliberately write what fits + the keywords for the lora it is using" + location LoRAs "shared by every
// character except for their homes"): + "situation" (a category + keywords) and "wardrobe.info" (rides while it WEARS that line); a
// 🌍 library location's own LoRAs ride for anyone there (lib/envLibrary.js); its own LoRA always + up to 3 more - 4 at most.
const FOR = ["self", "situation", "wardrobe.info", "accommodation.info", "rooms.info", "places.info", "assets.info", "interests.info"];
const CATS = ["action", "location", "clothing", "style", "lighting", "other"];
const KINDS = ["both", "image", "video"];
const MAX = 4;   // 3.464.0 (Tim): "4 should be max because of the shift if too many"
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
/** one entry, checked */
function clean(e) {
  const x = e || {}, f = FOR.includes(x.for) ? x.for : "self";
  const p = String(x.path || "").trim().replace(/\\/g, "/").slice(0, 300);
  if (!p || p.includes("..") || !/\.(safetensors|ckpt|pt|bin)$/i.test(p)) throw bad("pick a LoRA file (.safetensors)");
  const w = Number(x.weight);
  const kw = (Array.isArray(x.keywords) ? x.keywords : String(x.keywords || "").split(/[,;\n]+/)).map((k) => String(k).replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40)).filter((k) => k.length > 1);
  return { id: String(x.id || ""), for: f, item: f === "self" || f === "situation" ? (f === "situation" ? String(x.item || x.name || kw[0] || "").trim().slice(0, 60) : "") : String(x.item || "").trim().slice(0, 120), path: p,
    cat: f === "situation" ? (CATS.includes(x.cat) ? x.cat : "action") : "", keywords: [...new Set(kw)].slice(0, 12),
    weight: Math.max(-4, Math.min(4, Number.isFinite(w) ? Math.round(w * 100) / 100 : 0.8)), kind: KINDS.includes(x.kind) ? x.kind : "both",
    trigger: String(x.trigger || "").replace(/\s+/g, " ").trim().slice(0, 120) };
}
/** how many of the keywords / phrases are in the words - whole words and whole phrases only ("run" never fires on "runway") (pure) */
function hits(words, kws) {
  const t = " " + String(words || "").toLowerCase().replace(/[^\p{L}\p{N}']+/gu, " ") + " ";
  return (kws || []).filter((k) => { const n = String(k).toLowerCase().replace(/[^\p{L}\p{N}']+/gu, " ").trim(); return n && t.includes(" " + n + " "); }).length;
}
const sameOutfit = (e, outfit) => { if (!outfit) return false; const o = typeof outfit === "object" ? String(outfit.text || outfit.label || "") : String(outfit); return !!o && o.split(" - ")[0].trim().toLowerCase() === String(e.item || "").split(" - ")[0].trim().toLowerCase(); };
/** the LoRAs a shot takes - 3.464.0: its own (self) always, then the best of the rest up to 4 in all:
 *  ctx {outfit (what it wears), env: [{path, weight, kind, trigger, keywords, sub, at}] (the location's - lib/envLibrary.js loraFor), named: [its
 *  LORAS: line]} - a clothing LoRA while it wears that line (10), the location's (4 + its keywords), one its model named (5), keywords (2 each),
 *  a thing the words name (3); the same score = your order. -> {loras, triggers, used [{for, item, path, why}]} */
function forShot(entries, prompt, kind, ctx) {
  const c = ctx || {}, named = (c.named || []).map((x) => String(x).toLowerCase().trim()).filter(Boolean);
  const k = kind === "video" ? "video" : "image", fit = (e) => e.kind === "both" || e.kind === k;
  const mine = (entries || []).filter((e) => e && e.path && fit(e));
  const self = mine.filter((e) => e.for === "self");
  const scored = [];
  const legacy = mine.filter((e) => !["self", "situation", "wardrobe.info"].includes(e.for));
  const namedThings = require("./characterPictures").about(prompt, legacy.map((e) => Object.assign({ note: e.for }, e)));
  mine.forEach((e, i) => {
    if (e.for === "self") return;
    let sc = 0, why = [];
    const h = hits(prompt, e.keywords); if (h) { sc += 2 * h; why.push("keywords"); }
    if (e.for === "wardrobe.info" && sameOutfit(e, c.outfit)) { sc += 10; why.push("wearing it"); }
    if (e.for === "situation" && named.some((n) => n === String(e.item).toLowerCase() || (e.keywords || []).includes(n))) { sc += 5; why.push("its model chose it"); }
    if (legacy.includes(e) && namedThings.some((n) => n.note === e.for && n.item === e.item)) { sc += 3; why.push("in the shot"); }
    if (sc > 0) scored.push({ e, sc, i, why: why.join(", ") });
  });
  (c.env || []).filter((e) => e && e.path && fit(Object.assign({ kind: "both" }, e))).forEach((e, i) => {
    const h = hits(prompt, e.keywords); scored.push({ e: Object.assign({ for: "location", item: e.at || "" }, e), sc: 4 + 2 * h, i: 1000 + i, why: "at " + (e.at || "the location") });
  });
  scored.sort((a, b) => b.sc - a.sc || a.i - b.i);
  const take = [], why = [], seen = new Set();
  for (const e of self) { if (seen.has(e.path) || take.length >= MAX) continue; seen.add(e.path); take.push(e); why.push("their own"); }
  for (const x of scored) { if (seen.has(x.e.path) || take.length >= MAX) continue; seen.add(x.e.path); take.push(x.e); why.push(x.why); }
  return { loras: take.map((e) => ({ path: e.path, weight: e.weight })), triggers: [...new Set(take.map((e) => e.trigger).filter(Boolean))], used: take.map((e, i) => ({ for: e.for, item: e.item, path: e.path, why: why[i] })) };
}
/** 3.450.2 (Tim's log: "style: lora 1: flux_2_klein_9B/ccc_klein_9B_1.safetensors @ 0.8" on Riley's FastH3 Omni video -> ComfyUI "Value not
 *  in list", the video never made; FastH3 from the prompt docker worked - it has no character LoRAs): a character's LoRA rides only on a
 *  render whose model family it fits - a LoRA of another family (a FLUX.2 Klein picture LoRA on a MiniMax H3 video) stays out, said why.
 *  The family: the 🧩 Model manager's card, else the file's name (lib/famFilter.js info); none known = it rides (as before).
 *  fitting(loras [{path, weight}], style, kind, o{cards}) -> {loras, dropped [{path, family}], note} */
function fitting(loras, style, kind, o) {
  const F = require("./famFilter"), L = loras || [];
  const fams = style ? F.rule(style, kind === "video" ? "video" : "image").families : [];
  if (!fams.length || !L.length) return { loras: L.slice(), dropped: [], note: "" };
  let cards = (o && o.cards) || null; if (!cards) { try { cards = F.cards(); } catch (e) { cards = []; } }   // the 🧩 Model manager's cards
  const keep = [], dropped = [];
  for (const l of L) { const fam = F.info("loras", l.path || l.name || "", cards).family; if (fam && fam !== "other" && !fams.includes(fam)) dropped.push({ path: l.path, family: fam }); else keep.push(l); }
  const note = dropped.length ? `their LoRA${dropped.length > 1 ? "s" : ""} ${dropped.map((d) => `${d.path} (${d.family})`).join(", ")} ${dropped.length > 1 ? "do" : "does"} not fit ${style.name || "this style"} (${fams.join(" / ")}) - left out of this ${kind === "video" ? "video" : "picture"}` : "";
  return { loras: keep, dropped, note };
}
/** the trigger words added once (not again when the prompt has them) */
function withTriggers(prompt, triggers) {
  const p = String(prompt || ""), low = p.toLowerCase(), add = (triggers || []).filter((t) => t && !low.includes(String(t).toLowerCase()));
  return add.length ? (p.replace(/[.\s]+$/, "") + ", " + add.join(", ")) : p;
}

/* ---- the files */
const file = (dir) => path.join(dir, "loras.json");
function list(dir) { try { return JSON.parse(fs.readFileSync(file(dir), "utf8")); } catch (e) { return []; } }
function save(dir, L) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(dir), JSON.stringify(L, null, 1)); return L; }
function add(dir, e, now) {
  const c = clean(e); if (c.for !== "self" && !c.item) throw bad(c.for === "situation" ? "give the situation a name or keywords" : "which one - pick the line it belongs to");
  if (c.for === "situation" && !c.keywords.length) throw bad("a situation needs keywords - the words that load it (running, jogging …)");
  const L = list(dir); if (L.length >= 60) throw bad("60 LoRAs at most");
  c.id = "l" + (+now || Date.now()).toString(36) + Math.floor(Math.random() * 1296).toString(36);
  L.push(c); return save(dir, L);
}
function update(dir, id, e) {
  const L = list(dir), i = L.findIndex((x) => x.id === id); if (i < 0) throw bad("no such LoRA", 404);
  const c = clean(Object.assign({}, L[i], e || {}, { id })); if (c.for !== "self" && !c.item) throw bad("which one - pick the line it belongs to");
  L[i] = c; return save(dir, L);
}
function remove(dir, id) { const L = list(dir); if (!L.some((x) => x.id === id)) throw bad("no such LoRA", 404); return save(dir, L.filter((x) => x.id !== id)); }
/** a shot's LoRAs from the character's files ({loras: []} for an unknown character) */
function ofShot(name, prompt, kind, project) {
  const p = require("./characters").readProfile(String(name || ""), project); if (!p) return { loras: [], triggers: [], used: [] };
  const dir = require("./characterMind").mindDir(p.name, project);
  // 3.498.0: their 👤 character LoRA (🎨 Their model) rides first, as their own (lib/characterLoraFace.js)
  let L = list(dir);
  try { const e = require("./characterLoraFace").entryOf(require("./characterModel").read(dir)); if (e && !L.some((x) => x.for === "self" && x.path === e.path)) L = [e].concat(L); } catch (e) { /* their list as it is */ }
  return forShot(L, prompt, kind, ctxOf(p, dir, prompt));
}
/** 3.464.0: what it wears and the 🌍 location it is at (its LoRAs) for a shot - read when the render is sent */
function ctxOf(p, dir, prompt) {
  const out = { outfit: null, env: [] };
  try { const st = require("./characterLook").load(dir, Date.now()); out.outfit = st && st.outfit ? st.outfit : null; } catch (e) { /* nothing worn known */ }
  try {
    const E = require("./envLibrary"), sc = require("./characterScene").sceneOf(dir, Date.now(), p);
    const loc = (sc && sc.env) || E.locationIn(prompt);
    if (loc) out.env = E.lorasFor(loc, prompt + (sc && sc.sub ? " " + sc.sub.name : ""));
  } catch (e) { /* no library */ }
  return out;
}
/** 3.464.0: the Queue row's line - which LoRAs rode and why ("rain_city.safetensors (keywords)") (pure) */
function usedNote(used) { const U = (used || []).filter((u) => u && u.path); return U.length ? "loaded: " + U.map((u) => `${String(u.path).split("/").pop()}${u.why ? " (" + u.why + ")" : ""}`).join(", ") : ""; }
/** 3.464.0 (Tim: "the character should deliberately write what fits + the keywords for the lora it is using"): its model's lines - its
 *  situations (pure on its entries and the kind) */
function situationsAsk(entries, kind) {
  const k = kind === "video" ? "video" : "image";
  const S = (entries || []).filter((e) => e && e.for === "situation" && e.path && (e.kind === "both" || e.kind === k) && (e.keywords || []).length);
  if (!S.length) return "";
  return "\nYOUR LoRA SITUATIONS (looks you have for some moments - when one fits what you do in this shot, write it into your PROMPT with its "
    + "keywords and name it on a line LORAS: <name>, <name> - at most 3, only ones that really fit):\n"
    + S.slice(0, 12).map((e) => `- ${e.item} (${e.cat}): ${e.keywords.join(", ")}`).join("\n");
}
/** the situations its model named on its LORAS: line whose keywords the prompt does not have yet - their first keyword added (pure) */
function withNamed(prompt, entries, named) {
  const P = String(prompt || ""), add = [];
  for (const n of (named || []).slice(0, 3)) {
    const e = (entries || []).find((x) => x.for === "situation" && (String(x.item).toLowerCase() === String(n).toLowerCase() || (x.keywords || []).includes(String(n).toLowerCase())));
    if (e && e.keywords.length && !hits(P, e.keywords)) add.push(e.keywords[0]);
  }
  return add.length ? P.replace(/[.\s]+$/, "") + ", " + add.join(", ") + "." : P;
}
/** 3.424.0: a StoryBoard scene's LoRAs - each cast member's (their own + the things / places / interests the scene's words name). Who:
 *  the cast you picked for the board (🎬 cast), else the characters the scene's words name (their name, first name or what they are
 *  called) - never every character there is. At most 6 together (several people = several identity LoRAs - keep their weights modest).
 *  -> {loras [{path, weight}], triggers [], notes ["Ann: LoRA chars/ann.safetensors @ 0.8"]} */
function namesIn(text, p) {
  const t = " " + String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
  const sp = (p.bitgen && p.bitgen.speaksAs) || "", first = String(p.name || "").split(/\s+/)[0];
  return [p.name, first, sp].filter((x) => x && x.length > 1).some((x) => t.includes(" " + String(x).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " "));
}
function forCast(project, prompt, kind, o) {
  const C = require("./characters"), M = require("./characterMind"), x = o || {};
  const picked = (x.activeIds || C.activeIds)(project), all = (x.cast || C.cast)(project) || [];
  const who = picked && picked.length ? all : all.filter((p) => namesIn(prompt, p));
  const take = [], triggers = [], notes = [], seen = new Set();
  for (const p of who) {
    let r; try { r = forShot((x.list || list)(M.mindDir(p.name, project)), prompt, kind); } catch (e) { continue; }
    r.loras.forEach((l, i) => { if (seen.has(l.path) || take.length >= 6) return; seen.add(l.path); take.push(l); notes.push(`${p.name}: LoRA ${l.path} @ ${l.weight}${r.used[i] && r.used[i].item ? " (" + r.used[i].item + ")" : ""}`); });
    r.triggers.forEach((t) => { if (!triggers.includes(t)) triggers.push(t); });
  }
  return { loras: take, triggers, notes, who: who.map((p) => p.name) };   // 3.428.0: who - their scene looks natural (lib/naturalLook.js)
}
module.exports = { usedNote, CATS, hits, ctxOf, situationsAsk, withNamed, fitting, FOR, KINDS, MAX, clean, forShot, withTriggers, list, add, update, remove, ofShot, forCast, namesIn };
