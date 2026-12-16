// bitGen Studio — lib/characterItems.js (3.430.0): 🏷 EVERY WARDROBE AND ASSET LINE HAS AN ID - so ten black dresses are ten things, and the
// one the character put on is the one in the picture.
// Tim (17 Dec, verbatim): "give the assets and wardrobe an id, when user is wearing a black dress from her wardrobe then use the black dress
// the character chose to wear as the reference image (the character might have 10 black dresses)".
//   The ids live BESIDE the notes, in bitgen/items.json {"wardrobe.info": [{id, text, detail}], "assets.info": [...]}, not in the .info
//   lines: those go word for word into the character's prompt and its 🔎 memory, where an id would only be noise. A line keeps its id
//   while it is the same line: the editor sends the ids back with its rows; a line written elsewhere (a new thing the character named -
//   lib/characterOwn.js, a 🌱 learned line) is matched by its words, else gets a new id.
//   FILES                 {"wardrobe.info": "w", "assets.info": "a"} - the id's first letter
//   newId(prefix) (pure)  "w" + 6 base-36 letters
//   match(stored, lines) (pure) -> lines with ids: its own id if it is free, else the same words (thing + detail), else the same thing,
//                         else a new id - each stored id used once
//   sync(dir, file, lines?) -> lines [{text, detail, date, id}]  (lines omitted: read from the file) - items.json follows
//   get(dir, id) -> {file, id, text, detail} | null
//   lineOf(it) (pure)     "black dress - silk, knee length" - how an item reads (lib/characterLook.js wardrobe labels)
// Pure parts: scripts/test-items430.js.
"use strict";
const fs = require("fs");
const path = require("path");

const FILES = { "wardrobe.info": "w", "assets.info": "a" };
const ID = /^[wa][0-9a-z]{6}$/;
function newId(prefix, taken) {
  for (let i = 0; i < 50; i++) { const id = (prefix || "w") + Math.random().toString(36).slice(2, 8).padEnd(6, "0"); if (!taken || !taken.has(id)) return id; }
  return (prefix || "w") + Date.now().toString(36).slice(-6);
}
const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
function match(stored, lines, prefix) {
  const free = new Map((stored || []).filter((s) => s && ID.test(s.id)).map((s) => [s.id, s])), out = [];
  const take = (s) => { free.delete(s.id); return s.id; };
  // 1. the ids the lines bring (the editor's rows) - the line is that thing, even renamed
  const want = (lines || []).map((l) => (l && ID.test(String(l.id || "")) && free.has(l.id) ? take(free.get(l.id)) : ""));
  // 2. the same words, 3. the same thing
  (lines || []).forEach((l, i) => { if (want[i]) return; const s = [...free.values()].find((x) => norm(x.text) === norm(l.text) && norm(x.detail) === norm(l.detail)); if (s) want[i] = take(s); });
  (lines || []).forEach((l, i) => { if (want[i]) return; const s = [...free.values()].find((x) => norm(x.text) === norm(l.text)); if (s) want[i] = take(s); });
  const taken = new Set(want.filter(Boolean).concat((stored || []).map((s) => s && s.id)));
  (lines || []).forEach((l, i) => { if (!want[i]) { want[i] = newId(prefix, taken); taken.add(want[i]); } out.push(Object.assign({}, l, { id: want[i] })); });
  return out;
}
const fileOf = (dir) => path.join(dir, "items.json");
function readAll(dir) { try { const j = JSON.parse(fs.readFileSync(fileOf(dir), "utf8")); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } }
function sync(dir, file, lines) {
  const prefix = FILES[file]; if (!prefix) return lines || [];
  let L = lines;
  if (!Array.isArray(L)) { let t = ""; try { t = fs.readFileSync(path.join(dir, file), "utf8"); } catch (e) { t = ""; } L = require("./characterNotes").parseInfo(t).lines; }
  const all = readAll(dir), out = match(all[file] || [], L, prefix);
  const rec = out.map((l) => ({ id: l.id, text: l.text, detail: l.detail || "" }));
  if (JSON.stringify(rec) !== JSON.stringify(all[file] || [])) { all[file] = rec; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(fileOf(dir), JSON.stringify(all, null, 1)); } catch (e) { /* the ids live on in this answer */ } }
  return out;
}
function get(dir, id) {
  if (!ID.test(String(id || ""))) return null;
  const all = readAll(dir);
  for (const f of Object.keys(FILES)) { const it = (all[f] || []).find((x) => x.id === id); if (it) return Object.assign({ file: f }, it); }
  return null;
}
const lineOf = (it) => [it && it.text, it && it.detail].filter(Boolean).join(" - ").trim();
module.exports = { FILES, ID, newId, match, sync, get, lineOf, readAll };
