// bitGen Studio — lib/vidTemplates.js (3.36.0, EDITOR-GAP Round 2 item 4): 🎞 WHOLE-VIDEO TEMPLATES on disk.
// The templates and their maths are static/vidtemplates.js (H3VidTpl - shared with the page and the tests): the ten built in
// live there; the ones you save from ✨ Auto edit's storyboard (💾 Save as template) are <app>/vtemplates/<id>.json - every
// project sees them (user content: gitignored, never in a zip).
//   list() -> [info]  (built in first)   get(id) -> the template (+ id, builtin)   save(t) -> {id}   remove(id) -> {ok}
//   dir() - where the saved ones are (tests may set H3_VTPL_DIR)
"use strict";
const fs = require("fs");
const path = require("path");
const V = require("../static/vidtemplates.js");

const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
function dir() { return process.env.H3_VTPL_DIR || require("./core").resolvePath("vtemplates"); }
const okId = (id) => /^[a-z0-9][a-z0-9_-]{0,47}$/.test(String(id || ""));
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "template";
function mine() {
  let names = [];
  try { names = fs.readdirSync(dir()).filter((n) => /\.json$/i.test(n)); } catch { return []; }
  const out = [];
  for (const n of names) {
    const id = n.replace(/\.json$/i, "");
    if (!okId(id)) continue;
    try { out.push(Object.assign(V.clean(JSON.parse(fs.readFileSync(path.join(dir(), n), "utf8"))), { id, builtin: false })); } catch { /* a broken file is skipped */ }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
function list() { return V.BUILTIN.concat(mine()).map(V.info); }
function get(id) {
  const b = V.BUILTIN.find((t) => t.id === String(id));
  if (b) return JSON.parse(JSON.stringify(b));
  if (!okId(id)) throw bad("no such template", 404);
  const t = mine().find((x) => x.id === String(id));
  if (!t) throw bad("no such template", 404);
  return t;
}
function save(t0) {
  const t = V.clean(t0);
  const taken = new Set(V.BUILTIN.map((b) => b.id).concat(mine().map((m) => m.id)));
  if (V.BUILTIN.concat(mine()).some((x) => x.name.toLowerCase() === t.name.toLowerCase())) throw bad("there is a template called " + t.name + " already - pick another name");
  let id = slug(t.name), n = 1;
  while (taken.has(id)) id = slug(t.name) + "-" + (++n);
  fs.mkdirSync(dir(), { recursive: true });
  fs.writeFileSync(path.join(dir(), id + ".json"), JSON.stringify(t, null, 1));
  return { ok: true, id };
}
function remove(id) {
  if (V.BUILTIN.some((b) => b.id === String(id))) throw bad("the built-in templates stay");
  if (!okId(id)) throw bad("no such template", 404);
  const f = path.join(dir(), id + ".json");
  if (!fs.existsSync(f)) throw bad("no such template", 404);
  fs.unlinkSync(f);
  return { ok: true };
}
module.exports = { dir, list, get, save, remove };
