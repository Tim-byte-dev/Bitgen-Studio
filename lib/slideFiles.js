// bitGen Studio — lib/slideFiles.js (2.831.0): 🎞 SLIDES - the decks, kept in the project.
//
// Tim: "can you add the slides now please". A deck is a .bgk JSON file in projects/<project>/slides/ - the shape is
// ext/slidesdock/slidecore.js's (clean() keeps only that: slides, items, notes, transitions, the pictures in media).
//   dir()  list()  read(name)  write(name, deck)  remove(name)  - names are cleaned to <name>.bgk inside that folder
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const SC = require("../ext/slidesdock/slidecore.js");

const MAX = 80 * 1024 * 1024;
function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
/** the slides folder of the open project - or (3.520.0) of the one named, when it is still there (a deck is saved where it came from) */
function dir(project) {
  let d = core.pDir("slides");
  if (project && typeof project === "string") { const p = core.projDir(project); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) d = path.join(p, "slides"); }
  fs.mkdirSync(d, { recursive: true }); return d;
}
const projectOf = (d) => path.basename(path.dirname(d));
/** a name that stays in the folder and ends in .bgk */
function safeName(n) {
  let b = path.basename(String(n || "")).replace(/\.(bgk|pptx)$/i, "").normalize("NFC").replace(/[^\p{L}\p{M}\p{N} ._()&-]+/gu, "_").replace(/^[.\s]+/, "").trim();   // 3.520.0: letters of every language (two Japanese or Thai names were both "_" - one deck written over the other)
  b = [...b].slice(0, 100).join(""); while (Buffer.byteLength(b) > 230) b = [...b].slice(0, -1).join("");
  if (!b) b = "Presentation";
  return b + ".bgk";
}
function list() {
  let names = []; try { names = fs.readdirSync(dir()).filter((f) => /\.bgk$/i.test(f)); } catch (e) { return []; }
  return names.map((f) => { const st = fs.statSync(path.join(dir(), f)); return { name: f, size: st.size, mtime: st.mtimeMs }; }).sort((a, b) => b.mtime - a.mtime);
}
function file(name, project) { const d = dir(project), f = path.join(d, safeName(name)); if (path.dirname(f) !== d) throw bad("bad name"); return f; }
function read(name) {
  const f = file(name); if (!fs.existsSync(f)) throw bad("no deck called " + safeName(name), 404);
  return Object.assign({ name: path.basename(f), project: projectOf(dir()) }, SC.clean(JSON.parse(fs.readFileSync(f, "utf8"))));
}
/** o (3.520.0): {was: the file it was opened from, project, ask} - ask + another deck has that name = 409 {exists, name}, nothing written */
function write(name, deck, o) {
  const x = o || {}, d = SC.clean(deck), s = JSON.stringify(Object.assign({ app: "bitGen Studio" }, d));
  if (s.length > MAX) throw bad("the deck is too big to keep (" + Math.round(s.length / 1048576) + " MB - smaller pictures?)", 413);
  const to = dir(x.project), n = safeName(name);
  if (x.ask) { const low = n.toLowerCase(), there = fs.readdirSync(to).find((f) => f.toLowerCase() === low); if (there && low !== String(x.was || "").toLowerCase()) throw Object.assign(bad(`${there} is already in this project`, 409), { extra: { exists: true, name: there } }); }
  const f = file(name, x.project); fs.writeFileSync(f + ".part", s); fs.renameSync(f + ".part", f);
  return { name: path.basename(f), size: s.length, project: projectOf(to), elsewhere: to !== dir() || undefined };
}
/* 3.520.0: the pictures of the deck being worked on, when they are too big for the browser's own store (slidesdock.js draftNow) */
const draftFile = (project) => path.join(dir(project), ".draft.json");
function draftSave(b) {
  const x = b || {}, media = {}; for (const [k, v] of Object.entries((x.media && typeof x.media === "object" && x.media) || {})) if (/^[\w-]{1,40}$/.test(k) && typeof v === "string" && /^data:image\//.test(v)) media[k] = v;
  const s = JSON.stringify({ media, deck: x.deck ? Object.assign(SC.clean(Object.assign({}, x.deck, { media })), { media: {} }) : null });
  if (s.length > MAX) throw bad("too big to keep (" + Math.round(s.length / 1048576) + " MB of pictures)", 413);
  const f = draftFile(x.project); fs.writeFileSync(f + ".part", s); fs.renameSync(f + ".part", f); return { ok: true, project: projectOf(dir(x.project)) };
}
function draftRead(project) { const f = draftFile(project); if (!fs.existsSync(f)) throw bad("no draft", 404); return JSON.parse(fs.readFileSync(f, "utf8")); }
function remove(name) { fs.rmSync(file(name), { force: true }); return { ok: true }; }
module.exports = { draftSave, draftRead, dir, safeName, list, read, write, remove, MAX };
