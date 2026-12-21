// bitGen Studio — 🪜 step pictures kept out of the Gallery (3.489.0). Tim (21 Dec): "the location is working in videos and pictures now, don't
// show the step pictures in the gallery o chat, only show the final image in the gallery". A character's shot made in steps (🪜 clothes ->
// the place -> her things, lib/shotSteps.js) and a video's picture first (its photo / her picture dressed - lib/characterSelfie.js) leave
// pictures that are only a way to the shot: the page marks them here (static/charselfie.js) and GET /api/outputs (routes/index.js) leaves
// them out - the Gallery and the timeline's media show the final picture / the video only. The files stay in the outputs folder (the next
// step reads the one before; the Queue row still shows it).
//   mark(dir, names) -> {marked}     isStep(dir, name)     list(dir) -> Set      (dir = an outputs folder; the list is _steps.json in it)
"use strict";
const fs = require("fs");
const path = require("path");
const FILE = "_steps.json", MAX = 4000;
const cache = new Map();   // dir -> {mtime, set}
function list(dir) {
  const f = path.join(dir, FILE); let m = 0; try { m = fs.statSync(f).mtimeMs; } catch (e) { return new Set(); }
  const c = cache.get(dir); if (c && c.mtime === m) return c.set;
  let set = new Set(); try { const j = JSON.parse(fs.readFileSync(f, "utf8")); set = new Set(Array.isArray(j.steps) ? j.steps : []); } catch (e) { set = new Set(); }
  cache.set(dir, { mtime: m, set }); return set;
}
const isStep = (dir, name) => list(dir).has(String(name || ""));
/** names of output files (no folders) marked as steps of a shot */
function mark(dir, names) {
  const clean = (Array.isArray(names) ? names : [names]).map((n) => path.basename(String(n || ""))).filter((n) => /\.(png|jpe?g|webp)$/i.test(n));
  if (!clean.length) return { marked: 0 };
  const set = new Set(list(dir)); clean.forEach((n) => set.add(n));
  const arr = [...set].slice(-MAX); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, FILE), JSON.stringify({ steps: arr }));
  cache.delete(dir); return { marked: clean.length };
}
module.exports = { FILE, list, isStep, mark };
