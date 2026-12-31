// bitGen Studio — lib/pushPull.js (2.619.0): the 📏 PushPull docker's MODELS, kept per project
// (projects/<project>/pushpull/<name>.pp3d - JSON: {model, view, saved}). Used by routes/pushPull.js.
// Tim (verbatim): "can we add a final docker, i feel this one will complete bitgen ... looks like a sketchup".
//   list()            [{name, saved, size}] newest first
//   read(name)        the file's object (404 when there is none)
//   write(name, obj)  {model: {v, f, e, g, n}, view?} (<= 96 MB) -> {name, saved}
//   remove(name)      moved to the project's recycle bin when there is one, else deleted
//   nameOf(s)         a safe file name (letters, digits, space . _ - ( ))
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");

const MAX = 96 * 1024 * 1024;   // 3.559.0: was 32 - an airliner with its cockpit in it is 35
let DIR = null;
function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
function setDir(d) { DIR = d; }
/** 3.516.0: project = the one the model belongs to (a last save on the way out, when another project is open already) - only one that exists */
function dir(project) {
  let p = core.getProject(); if (project && project !== p) { if (!fs.existsSync(core.projDir(String(project)))) throw bad("no project " + project, 404); p = String(project); }
  const d = DIR || path.join(core.projDir(p), "pushpull"); fs.mkdirSync(d, { recursive: true }); return d; }
function nameOf(s) {
  const n = String(s == null ? "" : s).split(/[\\/]/).pop().replace(/\.pp3d$/i, "").replace(/[^\w .()-]+/g, "_").replace(/^[.\s_]+/, "").trim().slice(0, 80);
  if (!n) throw bad("give the model a name");
  return n;
}
const fileOf = (name, project) => path.join(dir(project), nameOf(name) + ".pp3d");
function list() {
  return fs.readdirSync(dir()).filter((f) => /\.pp3d$/i.test(f)).map((f) => { const st = fs.statSync(path.join(dir(), f)); return { name: f.replace(/\.pp3d$/i, ""), saved: st.mtimeMs, size: st.size }; })
    .sort((a, b) => b.saved - a.saved);
}
function read(name) {
  const f = fileOf(name);
  if (!fs.existsSync(f)) throw bad("no model " + nameOf(name), 404);
  try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { throw bad("that model file is damaged", 422); }
}
// 3.163.0: a model's 🧊 solids (their features - the Sketcher's parametric CAD) are kept too; before, a save on disk dropped
// them and a solid came back as plain faces after the app was started again
/** 3.583.1: what of a model is written - a file is compared with the drawing in the project by the same parts (lib/sketchFile.js take) */
const kept = (m) => ({ v: m.v, f: m.f, e: Array.isArray(m.e) ? m.e : [], g: Array.isArray(m.g) ? m.g : [], n: +m.n || 1, ...(m.arch && typeof m.arch === "object" ? { arch: m.arch } : {}), ...(m.lab && typeof m.lab === "object" ? { lab: m.lab } : {}), ...(m.heli && typeof m.heli === "object" ? { heli: m.heli } : {}), ...(Array.isArray(m.solids) && m.solids.length ? { solids: m.solids } : {}), ...(Array.isArray(m.cv) && m.cv.length ? { cv: m.cv } : {}), ...(Array.isArray(m.canvases) && m.canvases.length ? { canvases: m.canvases } : {}), ...(Array.isArray(m.params) && m.params.length ? { params: m.params } : {}), ...(Array.isArray(m.comps) && m.comps.length ? { comps: m.comps } : {}), ...(Array.isArray(m.joints) && m.joints.length ? { joints: m.joints } : {}), ...(Array.isArray(m.slides) && m.slides.length ? { slides: m.slides } : {}), ...(Array.isArray(m.inst) && m.inst.length ? { inst: m.inst } : {}), ...(m.aero && typeof m.aero === "object" ? { aero: m.aero } : {}) });
function write(name, obj) {
  const o = obj || {}, m = o.model;
  if (!m || typeof m !== "object" || !Array.isArray(m.v) || !Array.isArray(m.f)) throw bad("a model is {v, f, e, g}");
  const s = JSON.stringify({ model: kept(m), view: o.view && typeof o.view === "object" ? o.view : null, saved: Date.now() });
  if (s.length > MAX) throw bad("the model is over 96 MB", 413);
  const f = fileOf(name, o.project);
  fs.writeFileSync(f + ".part", s); fs.renameSync(f + ".part", f);
  return { name: nameOf(name), saved: Date.now() };
}
/** 3.516.0: the file renamed; another model of that name goes to the recycle bin (over) or stops it. Capitals alone may change (Windows: the
 *  same file) */
function rename(name, to, over) {
  const a = fileOf(name), b = fileOf(to); if (!fs.existsSync(a)) throw bad("no model " + nameOf(name), 404);
  if (a === b) return { name: nameOf(to) };
  if (a.toLowerCase() !== b.toLowerCase() && fs.existsSync(b)) { if (!over) throw bad("there is already a model called " + nameOf(to), 409); remove(to); }
  const t = a + ".renaming"; fs.renameSync(a, t); fs.renameSync(t, b);
  return { name: nameOf(to) };
}
function remove(name) {
  const f = fileOf(name);
  if (!fs.existsSync(f)) throw bad("no model " + nameOf(name), 404);
  if (!DIR) { try { require("./recycleBin").recycle(f, core.getProject()); return { ok: true, recycled: true }; } catch { /* plain delete */ } }
  fs.unlinkSync(f); return { ok: true };
}
module.exports = { list, read, write, rename, remove, nameOf, setDir, dir, MAX, kept };   // 2.640.0: + dir (lib/ppProfiles.js keeps profiles.json there)
