// bitGen Studio — lib/characterPics.js (3.514.0): A CHARACTER'S PROFILE PICTURES CAN BE CHANGED.
// Tim (23 Dec): "i tried to change the character profile pictures but it reverts to the old ones too". A picture could only be ADDED (✏ ▸
// Pictures): it went to the end of profile.images, and everything takes the FIRST two (1 = the face, 2 = the body - lib/characterPortrait.js
// likenesses, the panel's thumbnail, the first-sheet reference), so the old ones stayed in use for good. set() = the list as it should be: a
// picture left out is moved to <character>/.removed/ (its copy in the training dataset to dataset/.removed/), the stitched sheet is made again.
"use strict";
const fs = require("fs"), path = require("path");
const C = () => require("./characters");
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const same = (a, b) => { try { return fs.statSync(a).size === fs.statSync(b).size && fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };
function aside(file) {
  const bin = path.join(path.dirname(file), ".removed"), e = path.extname(file), b = path.basename(file, e);
  fs.mkdirSync(bin, { recursive: true });
  let to = path.join(bin, b + e); for (let i = 2; fs.existsSync(to); i++) to = path.join(bin, b + "_" + i + e);
  fs.renameSync(file, to);
}
/** a free file name for a new picture: another picture of the same name (image.png, dropped.png …) is not written over; the same picture keeps its name */
function freeName(name, src, original, project) {
  const base = path.basename(String(original || src)).replace(/[<>:"/\\|?*]/g, "_"), dir = C().charDir(name, project), e = path.extname(base), b = path.basename(base, e);
  let n = base; for (let i = 2; fs.existsSync(path.join(dir, n)) && !same(path.join(dir, n), src); i++) n = b + "_" + i + e;
  return n;
}
/** want = the pictures (file names) in the order they should be; the others are taken out -> {images, removed, refmod} */
function set(name, want, project) {
  const p = C().readProfile(name, project); if (!p) throw bad("no character " + name, 404);
  if (!Array.isArray(want)) throw bad("files: the pictures in their order");
  const had = p.images || [], images = [...new Set(want.map((f) => path.basename(String(f))))].filter((f) => had.includes(f)), out = had.filter((f) => !images.includes(f));
  if (!images.length && want.length) throw bad("none of these is a picture of " + p.name, 404);
  const dir = C().charDir(p.name, project), ds = C().datasetDir(p.name, project);
  const saved = C().writeProfile(Object.assign({}, p, { images }), project);
  for (const f of out) {
    const at = path.join(dir, f), copy = path.join(ds, f);
    if (!fs.existsSync(at)) continue;
    if (same(at, copy)) { const cap = copy.replace(/\.[^.]+$/, ".txt"); aside(copy); if (fs.existsSync(cap)) aside(cap); }
    aside(at);
  }
  // the stitched sheet is only made again when a picture is newer than it: an order or a removal is not
  for (const f of [path.join(dir, C().COMPOSITE), path.join(ds, "composite.png")]) fs.rmSync(f, { force: true });
  C().buildComposite(p.name, project);
  return { ok: true, name: p.name, images: saved.images, removed: out, refmod: out.length ? p.refmod || "" : "" };
}
/** new pictures (already added) in their place: "first" | "replace" | "last" */
function place(name, added, where, project) {
  const p = C().readProfile(name, project); if (!p) throw bad("no character " + name, 404);
  const a = (added || []).map((f) => path.basename(String(f))).filter((f) => (p.images || []).includes(f)), rest = (p.images || []).filter((f) => !a.includes(f));
  if (!a.length) return { ok: true, name: p.name, images: p.images || [], removed: [], refmod: "" };
  return set(name, where === "replace" ? a : where === "last" ? rest.concat(a) : a.concat(rest), project);
}
module.exports = { freeName, set, place };
