// bitGen Studio — lib/smartBins.js (3.35.0, EDITOR-GAP Round 2 item 3): SMART BINS - a saved search that fills itself.
// A smart bin is a name and a query in lib/mediaSearch's words ("#night type:video ★3", "is:pick", "days:7"), so it
// always holds what matches NOW - a file rated, tagged or described later drops in by itself.
//   projects/<name>/smart_bins.json   [{id, name, q}]   (per project)   BUILTIN  four that every project has (not saved)
//   list(d) -> BUILTIN + yours · add({name, q}, d) · update(id, {name, q}, d) · remove(id, d) · byId(id, d)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = "smart_bins.json";
const MAX = 60;
const BUILTIN = [
  { id: "b:best", name: "★ 4 stars and up", q: "★4", builtin: true },
  { id: "b:picks", name: "⚑ Picks", q: "is:pick", builtin: true },
  { id: "b:week", name: "🆕 This week", q: "days:7", builtin: true },
  { id: "b:todo", name: "✨ Not described yet", q: "not:described -type:sound", builtin: true },
];
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
function fileOf(d) { if (d && d.binsFile) return d.binsFile; const c = require("./core"); return path.join(c.projDir(c.getProject()), FILE); }
function mine(d) {
  try { const j = JSON.parse(fs.readFileSync(fileOf(d), "utf8")); return Array.isArray(j) ? j.filter((b) => b && b.id && b.name) : []; } catch { return []; }
}
function write(list, d) { const f = fileOf(d); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(list, null, 1)); }
function check(b) {
  const name = String((b && b.name) || "").trim().slice(0, 60), q = String((b && b.q) || "").trim().slice(0, 400);
  if (!name) throw bad("a smart bin needs a name");
  if (!q) throw bad("a smart bin needs a search (words, ★3, #tag, type:video …)");
  return { name, q };
}
function list(d) { return BUILTIN.concat(mine(d)); }
function byId(id, d) { return list(d).find((b) => b.id === String(id)) || null; }
function add(b, d) {
  const c = check(b), all = mine(d);
  if (all.length >= MAX) throw bad("that is " + MAX + " smart bins already - delete one first");
  if (list(d).some((x) => x.name.toLowerCase() === c.name.toLowerCase())) throw bad("there is a smart bin called " + c.name + " already");
  const one = Object.assign({ id: "u:" + crypto.randomBytes(4).toString("hex") }, c);
  all.push(one); write(all, d);
  return one;
}
function update(id, b, d) {
  if (String(id).startsWith("b:")) throw bad("the built-in smart bins stay as they are - save a new one");
  const all = mine(d), one = all.find((x) => x.id === String(id));
  if (!one) throw bad("no such smart bin", 404);
  const c = check(Object.assign({}, one, b));
  if (list(d).some((x) => x.id !== one.id && x.name.toLowerCase() === c.name.toLowerCase())) throw bad("there is a smart bin called " + c.name + " already");
  Object.assign(one, c); write(all, d);
  return one;
}
function remove(id, d) {
  if (String(id).startsWith("b:")) throw bad("the built-in smart bins cannot be deleted");
  const all = mine(d), n = all.length, rest = all.filter((x) => x.id !== String(id));
  if (rest.length === n) throw bad("no such smart bin", 404);
  write(rest, d);
  return { ok: true };
}
module.exports = { FILE, MAX, BUILTIN, list, byId, add, update, remove, fileOf };
