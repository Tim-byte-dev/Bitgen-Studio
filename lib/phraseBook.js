// bitGen Studio — lib/phraseBook.js (3.448.0): 📖 PHRASES - SAY IT YOUR WAY: the files and the server's matching (the rules: static/phrasebook.js).
// Tim (17 Dec, verbatim): "add a dictionary with simalar phrases that i can add so the llm can translate … so people can use more natural
// language instead of remembering phrases".
//   bitGen's own   misc/phrases.json           (shipped - read only)
//   yours          <app>/my-phrases.json        (Settings ▸ Skills ▸ 📖 Phrases - gitignored, never in a package); an entry of yours with the
//                                               same "means" adds its phrases to bitGen's
//   all() -> [{means, also, mine}]   mine() / save(entries) -> yours   canon(text) -> {text, hits}   (re-read when a file changes)
// Used where bitGen decides what a message asks for: a character's talk (album, selfie / video, a design - lib/characterMind.js), the chat's
// song (routes/index.js), the screenplay / scene intents (routes/characters.js), the 📱 voice commands (lib/appVoice.js), the page's chat
// routes (static/index.html chatSend). The LLM still reads what was written.
"use strict";
const fs = require("fs"), path = require("path");
const PB = require("../static/phrasebook.js");
const core = () => require("./core");
const base = () => core().BASE || path.join(__dirname, "..");
const SHIPPED = () => path.join(base(), "misc", "phrases.json");
const MINE = () => path.join(base(), "my-phrases.json");
const MAX = 400;
const sig = (f) => { try { const s = fs.statSync(f); return s.size + ":" + Math.floor(s.mtimeMs); } catch (e) { return "-"; } };
const read = (f) => { try { const j = JSON.parse(fs.readFileSync(f, "utf8")); return Array.isArray(j) ? j : Array.isArray(j.entries) ? j.entries : []; } catch (e) { return []; } };
let cache = null;
function shipped() { return PB.normal(read(SHIPPED())); }
function mine() { return PB.normal(read(MINE())).map((e) => Object.assign(e, { mine: true })); }
/** bitGen's + yours (yours first, so an entry of yours with the same means adds its phrases) */
function all() {
  const key = sig(SHIPPED()) + "|" + sig(MINE());
  if (cache && cache.key === key) return cache.entries;
  const entries = PB.normal(mine().concat(shipped().map((e) => Object.assign(e, { mine: false }))));
  cache = { key, entries, rules: PB.compile(entries) };
  return entries;
}
function rules() { all(); return cache.rules; }
/** your entries saved (only yours - bitGen's stay as shipped) */
function save(entries) {
  const L = PB.normal(Array.isArray(entries) ? entries : []).slice(0, MAX).map((e) => ({ means: e.means, also: e.also.slice(0, 60) }));
  fs.writeFileSync(MINE(), JSON.stringify({ about: "Your phrases for bitGen Studio (Settings ▸ Skills ▸ 📖 Phrases): means = what bitGen knows, also = how you say it", entries: L }, null, 1));
  cache = null; return L;
}
/** the words with the phrases put into the ones bitGen knows */
function canon(text) { try { return PB.canon(text, rules()); } catch (e) { return { text: String(text || ""), hits: [] }; } }
const said = (text) => canon(text).text;
module.exports = { SHIPPED, MINE, all, shipped, mine, save, canon, said };
