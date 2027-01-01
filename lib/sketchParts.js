// bitGen Studio — lib/sketchParts.js (3.598.0): THE SKETCHER'S COMPONENT LIBRARY - ready-made parts (knobs, encoders, switches …) as .bgs files of their own, in folders, to be put into any model.
// Tim, 1 Jan 2027 (verbatim): "here are some knobs and rotary encoders and toggle switches, can you model them in sketcher and save them individually in sketcher/components/electronics/switches and
// sketcher/components/electronics/rotary_encoders, we can start giving sketcher some assets and pull them into our models".
//
// <install>/sketcher/components/<folder>/<sub folder>/<name>.bgs - a normal .bgs (lib/sketchFile.js) with two more things in the zip: part.json {about, hole, size} and thumb.png. Each opens in the
// Sketcher like any other file. Its 0, 0, 0 is where it sits on a panel, +z looks out of the panel, what is behind the panel lies under 0.
// bitGen's own are in the repo (sketcher/components/_shipped.json names them: they are not deleted from the app); what a user saves lies beside them and stays on his computer (.gitignore).
//   list()                  {folders: ["electronics/switches", …], parts: [{path, name, folder, about, hole, size, own}]}
//   read(path)              {model, name, part}
//   thumb(path)             the picture's bytes, or null
//   save({folder, name, model, part, thumb, over})   -> {path}      409 when there is one of that name
//   remove(path)            to the recycle bin
"use strict";
const fs = require("fs"), path = require("path"), core = require("./core"), SF = require("./sketchFile");
let BASE = null; const setBase = (d) => { BASE = d; CACHE.clear(); }, CACHE = new Map();
const bad = (m, s) => { const e = new Error(m); e.status = s || 400; return e; };
const dir = () => path.join(BASE || core.BASE, "sketcher", "components");
const word = (s) => String(s == null ? "" : s).normalize("NFC").replace(/[^\p{L}\p{N} ._()+-]+/gu, "_").replace(/^[.\s]+|[.\s]+$/g, "").replace(/\s+/g, " ").slice(0, 60);
const folderOf = (s) => String(s || "").split(/[\\/]+/).map(word).filter(Boolean).slice(0, 4);
/** a path of the library on the disk; anything that leads out of it is refused */
function at(p) {
  const L = String(p || "").split("/"); if (!L.length || L.some((x) => !x || x === "." || x === ".." || /[\\:\0]/.test(x)) || !/\.bgs$/i.test(p)) throw bad("that is not a part of the library", 404);
  const f = path.join(dir(), ...L), r = path.relative(dir(), f); if (r.startsWith("..") || path.isAbsolute(r)) throw bad("that is not a part of the library", 404);
  if (!fs.existsSync(f)) throw bad("that part is not there any more", 404); return f;
}
const shipped = () => { try { const j = JSON.parse(fs.readFileSync(path.join(dir(), "_shipped.json"), "utf8")); return new Set(Array.isArray(j) ? j : []); } catch { return new Set(); } };
const num = (v, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v * 1000) / 1000)) : 0);
/** hole = {d, depth} mm: the round hole it wants in a panel */
function clean(q) { const o = q && typeof q === "object" ? q : {}, r = { about: String(o.about || "").replace(/\s+/g, " ").trim().slice(0, 300) }; const d = num(o.hole && o.hole.d, 0, 500); if (d) r.hole = { d, depth: num(o.hole.depth, 0, 500) || 12 }; if (Array.isArray(o.size) && o.size.length === 3) r.size = o.size.map((v) => num(v, 0, 1e6)); return r; }
function entry(buf, name) { const Z = require("./unzip"), e = Z.entries(buf).find((q) => q.name === name); return e ? Z.read(buf, e) : null; }
function partOf(file) {
  const st = fs.statSync(file), k = st.mtimeMs + "/" + st.size, c = CACHE.get(file); if (c && c.k === k) return c; let part = { about: "" }, thumb = null;
  try { const b = fs.readFileSync(file), j = entry(b, "part.json"); if (j) part = clean(JSON.parse(j.toString("utf8"))); thumb = entry(b, "thumb.png"); } catch { part = { about: "", broken: true }; }
  const q = { k, part, thumb }; CACHE.set(file, q); return q;
}
function list() {
  const own = shipped(), parts = [], folders = [];
  const walk = (d, rel, deep) => { let L = []; try { L = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } L.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).forEach((e) => { if (e.name[0] === "." || e.name[0] === "_") return; const r = rel ? rel + "/" + e.name : e.name; if (e.isDirectory()) { if (deep < 4) { folders.push(r); walk(path.join(d, e.name), r, deep + 1); } } else if (/\.bgs$/i.test(e.name)) { const q = partOf(path.join(d, e.name)); parts.push(Object.assign({ path: r, name: e.name.replace(/\.bgs$/i, ""), folder: rel, own: !own.has(r), pic: !!q.thumb }, q.part)); } }); };
  walk(dir(), "", 0); return { folders, parts };
}
function read(p) { const f = at(p), r = SF.unpack(fs.readFileSync(f), path.basename(p, path.extname(p))); return { name: path.basename(p).replace(/\.bgs$/i, ""), model: r.model, part: partOf(f).part }; }
const thumb = (p) => partOf(at(p)).thumb;
function save(o) {
  const F = folderOf(o && o.folder), n = word(o && o.name); if (!n) throw bad("give the part a name"); if (!F.length) throw bad("say in which folder it goes");
  const rel = F.concat(n + ".bgs").join("/"), f = path.join(dir(), ...F, n + ".bgs"), is = fs.existsSync(f); if (is && shipped().has(rel) && !o.ship) throw bad("that is one of bitGen's own parts - give yours another name", 409); if (is && !o.over) throw Object.assign(bad("there is a part of that name in the folder already", 409), { exists: true });
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String((o && o.thumb) || "")), pic = m ? Buffer.from(m[1], "base64") : null; if (pic && pic.length > 2e6) throw bad("the picture is too big");
  const r = SF.pack({ name: n, model: o.model, view: o.view, extra: [{ name: "part.json", data: Buffer.from(JSON.stringify(clean(o.part)), "utf8") }].concat(pic ? [{ name: "thumb.png", data: pic }] : []) });
  fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + ".new"; fs.writeFileSync(t, r.buf); fs.renameSync(t, f); return { path: rel, size: r.buf.length };
}
function remove(p) { const f = at(p); if (shipped().has(p)) throw bad("that is one of bitGen's own parts - it stays", 403); CACHE.delete(f); require("./recycleBin").recycle(f); return { removed: p }; }
module.exports = { setBase, dir, list, read, thumb, save, remove, clean, word, folderOf };
