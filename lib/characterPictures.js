// bitGen Studio — lib/characterPictures.js (3.422.0): 📷 PICTURES OF A CHARACTER'S THINGS - its assets (the car, the pet …), its home,
// its rooms, its places - on the line they belong to in the character editor.
// Tim (16 Dec, verbatim): "allow me to add pictures of the characters assets, dwelling, rooms, cars, pets etc."
//   characters/<id>/bitgen/pictures/<id>.<ext> + pictures.json [{id, note (assets.info | accommodation.info | rooms.info | places.info),
//   item (the line's thing - "Ute"), file, added, looks}]
//   list / add / remove / filePath / setLooks
//   look(core, dir, id)   👁 the vision model says what it looks like ("a white 2019 dual-cab ute with a black roof rack") - kept as `looks`
//   lines(dir)            "Ute - looks: a white …" for its system prompt (it then talks about the real thing)
//   about(text, pics)     the pictures of the things a shot's words name ("leaning on her ute", "in the kitchen") -> [{…, role}] - the
//                         selfie / photo / video's references (lib/characterSelfie.js refsFor): a room / home / place = environment,
//                         a thing = object
// Pure (scripts/test-charpics422.js): NOTES, ROLE, wordsOf, about, linesOf.
"use strict";
const fs = require("fs");
const path = require("path");

const NOTES = ["assets.info", "accommodation.info", "rooms.info", "places.info", "wardrobe.info", "actions.info"];   // 3.430.0: + 👗 wardrobe (the outfit worn = its picture); 3.469.0: + 🎬 actions (a pose picture)
const ROLE = { "assets.info": "object", "accommodation.info": "environment", "rooms.info": "environment", "places.info": "environment", "wardrobe.info": "clothing", "actions.info": "pose" };
const IMG = /\.(png|jpe?g|webp)$/i;
const SMALL = new Set(["a", "an", "the", "my", "his", "her", "their", "of", "and", "with", "in", "on", "at", "to", "for", "old", "new", "little", "big"]);
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const pdir = (dir) => path.join(dir, "pictures");
/** the words that name a thing ("my white Ute" -> ["white", "ute"]) */
function wordsOf(t) { return (String(t || "").toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => w.length > 1 && !SMALL.has(w)).map((w) => (w.length > 3 ? w.replace(/([^s])s$/, "$1") : w)); }
/** the pictures whose thing the words name (its last word - "ute", "kitchen", "rex" - or all its words) -> [{…, role}], one per thing,
 *  rooms / home / places first. 3.449.0: a thing with pictures of several STATES (the fridge open / closed / its inventory) gives the one
 *  whose state the words say ("opens the fridge" -> open), else the one with no state, else its first */
function about(text, pics) {
  const tw = new Set(wordsOf(text)), groups = new Map();
  for (const p of pics || []) {
    if (p.note === "wardrobe.info") continue;   // 3.430.0: clothes ride as the outfit worn (ofItem), never because a word names them
    const iw = wordsOf(p.item); if (!iw.length) continue;
    if (!(tw.has(iw[iw.length - 1]) || iw.every((w) => tw.has(w)))) continue;
    const k = p.note + "|" + p.item; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p);
  }
  const out = [];
  for (const G of groups.values()) {
    const said = G.find((p) => p.state && wordsOf(p.state).length && wordsOf(p.state).every((w) => tw.has(w)));
    const p = said || G.find((x) => !x.state) || G.find((x) => /^(?:closed|shut|default|normal|usual|outside|parked)$/.test(x.state || "")) || G[0];
    out.push(Object.assign({}, p, { role: ROLE[p.note] || "object" }));
  }
  return out.sort((a, b) => (a.role === b.role ? 0 : a.role === "environment" ? -1 : 1));
}
/* 3.449.0 (Tim: "can we have sub items for assets, like fridge ->open, ->closed, ->inventory + all with pictures that can be used as reference
 * pictures. while our models are limited to the qty of pictures the character doesn't have to be, each picture will be given an id, so the
 * character can reference it themselves when that is in the scene"): a picture may have a STATE (open, closed, inventory, parked, muddy …);
 * every picture has a TAG the character uses - "fridge.open", "fridge.closed", "ute" (its thing, then its state; a second one of the same
 * gets "-2"). Its prompt lists them (tagLines); a selfie / photo / video asks it which are in the shot (PICS: …) and sends those. */
const slugW = (t) => (String(t || "").toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !SMALL.has(w)).join("-").slice(0, 40) || "thing";
/** each picture's tag, in list order (pure) -> Map(id -> tag) */
function tagsOf(pics) {
  const used = new Map(), out = new Map();
  for (const p of pics || []) {
    if (p.note === "wardrobe.info") continue;
    const base = slugW(p.item) + (p.state ? "." + slugW(p.state) : ""), n = (used.get(base) || 0) + 1; used.set(base, n);
    out.set(p.id, n === 1 ? base : base + "-" + n);
  }
  return out;
}
/** the pictures with their tags (pure) */
function withTags(pics) { const T = tagsOf(pics); return (pics || []).filter((p) => T.has(p.id)).map((p) => Object.assign({}, p, { tag: T.get(p.id) })); }
/** the lines for its prompt: "fridge.open - Fridge, open (looks: …)" (pure) */
function tagLines(pics) {
  return withTags(pics).map((p) => `${p.tag} - ${p.item}${p.state ? ", " + p.state : ""}${p.looks ? " (" + p.looks + ")" : ""}`);
}
/** the pictures it named by tag (PICS: fridge.open, ute) -> [{…, role}] in that order (pure) */
function byTags(tags, pics) {
  const W = withTags(pics), want = (Array.isArray(tags) ? tags : String(tags || "").split(/[\s,;]+/)).map((t) => String(t || "").toLowerCase().replace(/^[\[#(]+|[\])\].,;:]+$/g, "")).filter(Boolean);
  const out = []; for (const t of want) { const p = W.find((x) => x.tag === t); if (p && !out.includes(p)) out.push(Object.assign({}, p, { role: ROLE[p.note] || "object" })); }
  return out;
}
/** a picture's state set (open, closed, inventory …; "" = none) */
function setState(dir, id, state) { const L = list(dir), p = L.find((x) => x.id === id); if (!p) throw bad("no such picture", 404); const st = String(state || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40); if (st) p.state = st; else delete p.state; save(dir, L); return p; }
/** the lines for its system prompt: what its pictured things look like */
function linesOf(pics) {
  const by = new Map();
  for (const p of pics || []) if (p.looks) { const k = p.item; if (!by.has(k)) by.set(k, p.looks); }
  return [...by].map(([k, v]) => `${k} - looks: ${v}`);
}

/* ---- the files */
function list(dir) { try { return JSON.parse(fs.readFileSync(path.join(dir, "pictures.json"), "utf8")); } catch (e) { return []; } }
function save(dir, L) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "pictures.json"), JSON.stringify(L, null, 1)); return L; }
function add(dir, note, item, src, original, now, iid) {
  const n = String(note || ""); if (!NOTES.includes(n)) throw bad("pictures go with " + NOTES.join(", "));
  const it = String(item || "").trim().slice(0, 120); if (!it) throw bad("write the thing first (the line's first box) - then its picture");
  if (!src || !fs.existsSync(src)) throw bad("no picture came");
  const ext = (IMG.exec(String(original || "")) || [".png"])[0].toLowerCase().replace(".jpeg", ".jpg");
  const head = fs.readFileSync(src).slice(0, 12), ok = head.readUInt32BE(0) === 0x89504e47 || (head[0] === 0xff && head[1] === 0xd8) || head.toString("latin1", 8, 12) === "WEBP";
  if (!ok) throw bad("that is not a picture (PNG, JPEG or WebP)");
  const L = list(dir), I = /^[wa][0-9a-z]{6}$/.test(String(iid || "")) ? String(iid) : "";   // 3.430.0: 🏷 the line's id (lib/characterItems.js)
  if (L.filter((p) => (I && p.iid ? p.iid === I : p.note === n && p.item === it)).length >= 8) throw bad("8 pictures of one thing at most");
  // 3.509.0: never an id that is taken - two pictures added in the same millisecond could get the same one, and one file wrote over the other
  let id = ""; do { id = "p" + (+now || Date.now()).toString(36) + Math.floor(Math.random() * 1296).toString(36); } while (L.some((x) => x.id === id));
  const file = id + (ext === ".jpeg" ? ".jpg" : ext);
  fs.mkdirSync(pdir(dir), { recursive: true }); fs.copyFileSync(src, path.join(pdir(dir), file));
  const p = { id, note: n, item: it, file, added: new Date(+now || Date.now()).toISOString().slice(0, 10), looks: "" };
  if (I) p.iid = I;
  L.push(p); save(dir, L); return p;
}
function remove(dir, id) {
  const L = list(dir), p = L.find((x) => x.id === id); if (!p) throw bad("no such picture", 404);
  try { fs.unlinkSync(path.join(pdir(dir), path.basename(p.file))); } catch (e) { /* gone */ }
  return save(dir, L.filter((x) => x.id !== id));
}
/** the line's thing renamed in the editor - its pictures go with it */
function rename(dir, note, from, to) { const L = list(dir), f = String(from || "").trim(), t = String(to || "").trim().slice(0, 120); if (!f || !t || f === t) return L; let n = 0; for (const p of L) if (p.note === note && p.item === f) { p.item = t; n++; } return n ? save(dir, L) : L; }
function filePath(dir, id) { const p = list(dir).find((x) => x.id === id); return p ? path.join(pdir(dir), path.basename(p.file)) : ""; }
function setLooks(dir, id, looks) { const L = list(dir), p = L.find((x) => x.id === id); if (!p) throw bad("no such picture", 404); p.looks = String(looks || "").replace(/\s+/g, " ").trim().slice(0, 300); save(dir, L); return p; }
/** 👁 the vision model's words for it */
async function look(core, dir, id, describe) {
  const p = list(dir).find((x) => x.id === id); if (!p) throw bad("no such picture", 404);
  const f = filePath(dir, id), d = describe || ((files) => require("./captioner").describe(core, files));
  const r = await d([{ path: f, mimetype: /\.png$/.test(f) ? "image/png" : /\.webp$/.test(f) ? "image/webp" : "image/jpeg", max_tokens: 120,
    prompt: `This is "${p.item}". Describe how it looks in one short sentence (colour, kind, make or breed, size, what stands out) - no "the image shows", no opinions.` }]);
  const t = String((r && r[0]) || "").replace(/^(the image shows|this (image|picture|photo) shows|it is|this is)\s*/i, "").trim();
  if (!t) throw bad("the vision model said nothing", 502);
  return setLooks(dir, id, t.charAt(0).toLowerCase() + t.slice(1));
}
/** for its system prompt */
function lines(dir) { return linesOf(list(dir)); }
/** 3.430.0: 🏷 the pictures of ONE wardrobe / asset line, by its id (older pictures without an id: by the line's thing) - pure on a list */
function ofItem(pics, iid, item, note) {
  const I = String(iid || ""), t = String(item || "").trim();
  return (pics || []).filter((p) => (I && p.iid ? p.iid === I : !p.iid && t && p.item === t && (!note || p.note === note)));
}
module.exports = { NOTES, ROLE, wordsOf, about, linesOf, list, add, remove, rename, filePath, setLooks, look, lines, pdir, ofItem, tagsOf, withTags, tagLines, byTags, setState };
