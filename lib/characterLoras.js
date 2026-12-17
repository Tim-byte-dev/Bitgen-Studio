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

const FOR = ["self", "accommodation.info", "rooms.info", "places.info", "assets.info", "interests.info"];
const KINDS = ["both", "image", "video"];
const MAX = 4;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
/** one entry, checked */
function clean(e) {
  const x = e || {}, f = FOR.includes(x.for) ? x.for : "self";
  const p = String(x.path || "").trim().replace(/\\/g, "/").slice(0, 300);
  if (!p || p.includes("..") || !/\.(safetensors|ckpt|pt|bin)$/i.test(p)) throw bad("pick a LoRA file (.safetensors)");
  const w = Number(x.weight);
  return { id: String(x.id || ""), for: f, item: f === "self" ? "" : String(x.item || "").trim().slice(0, 120), path: p,
    weight: Math.max(-4, Math.min(4, Number.isFinite(w) ? Math.round(w * 100) / 100 : 0.8)), kind: KINDS.includes(x.kind) ? x.kind : "both",
    trigger: String(x.trigger || "").replace(/\s+/g, " ").trim().slice(0, 120) };
}
/** the LoRAs a shot takes */
function forShot(entries, prompt, kind) {
  const k = kind === "video" ? "video" : "image", fit = (e) => e.kind === "both" || e.kind === k;
  const mine = (entries || []).filter((e) => e && e.path && fit(e));
  const self = mine.filter((e) => e.for === "self");
  const named = require("./characterPictures").about(prompt, mine.filter((e) => e.for !== "self").map((e) => Object.assign({ note: e.for }, e)));
  const things = mine.filter((e) => e.for !== "self" && named.some((n) => n.note === e.for && n.item === e.item));
  const take = [], seen = new Set();
  for (const e of self.concat(things)) { if (seen.has(e.path) || take.length >= MAX) continue; seen.add(e.path); take.push(e); }
  return { loras: take.map((e) => ({ path: e.path, weight: e.weight })), triggers: [...new Set(take.map((e) => e.trigger).filter(Boolean))], used: take.map((e) => ({ for: e.for, item: e.item, path: e.path })) };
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
  const c = clean(e); if (c.for !== "self" && !c.item) throw bad("which one - pick the line it belongs to");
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
  return forShot(list(require("./characterMind").mindDir(p.name, project)), prompt, kind);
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
module.exports = { fitting, FOR, KINDS, MAX, clean, forShot, withTriggers, list, add, update, remove, ofShot, forCast, namesIn };
