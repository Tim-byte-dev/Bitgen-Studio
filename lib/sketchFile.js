// bitGen Studio — lib/sketchFile.js (3.567.0): A SKETCHER MODEL AS A FILE OF ITS OWN, .bgs - to keep where you like, copy, send.
// Tim, 28 Dec (verbatim): "when user clicks open in sketcher show an open dialog for .bgs files. add save to file menu, save sketcher work as .bgs".
//
// A .bgs is a zip: sketch.json {app, type: "sketch", v, name, saved, model, view} + pictures/<name> = the pictures the model uses (canvases, a
// livery, a wallpaper ...), so it opens on another computer too. Inside the model a picture is "picture:<name>" then.
// (The ▦ Spreadsheet's workbooks end in .bgs as well: those are JSON text. kindOf looks inside: neither is opened as, or written over, the other.)
//
//   kindOf(buf)                    "sketch" | "sheet" | "pp3d" | ""
//   pack({name, model, view})      {buf, pictures, missing}      missing = pictures that are not there any more
//   unpack(buf, name)              {name, model, view, pictures} the pictures put into the open project, under their own names
//   save(file, o)                  {path, size, pictures, missing}
//   open(file)                     {name, path, again}           as a model of the open project; again = the same drawing is there already
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto"), core = require("./core"), pp = require("./pushPull");
const CL = require("../static/bgclean.js"), TEXT_MAX = 300 * 1024 * 1024, PIC_MAX = 200 * 1024 * 1024;   // 3.605.0 (BG-A07): what is inside may not swell past this, whatever it says it is
const MAX = 400 * 1024 * 1024, REF = /"\/(passets\/images|outputs|projrefs\/images)\/([^"\\?#]+)([?#][^"\\]*)?"/g;
const bad = (m, s) => { const e = new Error(m); e.status = s || 400; return e; };
const un = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };

function kindOf(buf) {
  if (!buf || buf.length < 4) return "";
  if (buf[0] === 0x50 && buf[1] === 0x4b) return "sketch";
  const t = buf.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) ? buf.subarray(3) : buf; if (!/^\s*\{/.test(t.subarray(0, 64).toString("latin1"))) return "";
  let j = null; try { j = JSON.parse(t.toString("utf8")); } catch { return ""; }
  return Array.isArray(j.sheets) ? "sheet" : j.model && Array.isArray(j.model.v) ? "pp3d" : Array.isArray(j.v) && Array.isArray(j.f) ? "pp3d" : "";
}
/** where a picture of the model is on the disk (null: gone) */
function pictureOf(kind, name) {
  const n = path.basename(un(name)); if (!n || n === "." || n === "..") return null;
  const L = kind === "outputs" ? core.outputDirs() : [kind === "projrefs/images" ? path.join(core.projDir(core.getProject()), "reference", "images") : core.pDir("images")];
  for (const d of L) { const f = path.join(d, n); if (isFile(f)) return f; }
  return null;
}
function pack(o) {
  const m = o && o.model; if (!m || typeof m !== "object" || !Array.isArray(m.v) || !Array.isArray(m.f)) throw bad("there is no model to save");
  const at = new Map(), used = new Set(), missing = new Set(), files = [];
  const text = JSON.stringify(m).replace(REF, (all, kind, name) => {
    const key = kind + "/" + un(name);
    if (!at.has(key)) {
      const f = pictureOf(kind, name); let n = null;
      if (!f) missing.add(un(name));
      else { const b = path.basename(f), x = path.extname(b), s = b.slice(0, b.length - x.length); n = b; for (let i = 2; used.has(n.toLowerCase()); i++) n = s + "_" + i + x; used.add(n.toLowerCase()); files.push({ name: "pictures/" + n, data: fs.readFileSync(f) }); }
      at.set(key, n);
    }
    return at.get(key) ? JSON.stringify("picture:" + at.get(key)) : all;
  });
  const head = JSON.stringify({ app: "bitGen Studio", type: "sketch", v: 1, name: String(o.name || "model").slice(0, 80), saved: new Date().toISOString(), view: o.view && typeof o.view === "object" ? o.view : null });
  const buf = require("./zipWrite").zip([{ name: "sketch.json", data: Buffer.from(head.slice(0, -1) + ',"model":' + text + "}", "utf8"), deflate: true }].concat(files, Array.isArray(o.extra) ? o.extra : []));   // 3.598.0: extra = what a part of the library has beside it
  return { buf, pictures: files.length, missing: [...missing] };
}
/** a picture into the open project: the same one is used as it is, another one of that name gets a name of its own */
function intoProject(name, data) {
  const x = path.extname(name), s = path.basename(name, x).replace(/[^\p{L}\p{N} ._()-]+/gu, "_").slice(0, 80) || "picture", dir = core.pDir("images"); let n = s + x;
  if (!/^\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(x)) throw bad("a picture in the file is of a kind that is not known: " + name);
  if (isFile(path.join(dir, n))) { if (fs.readFileSync(path.join(dir, n)).equals(data)) return n; n = s + "_" + crypto.createHash("sha1").update(data).digest("hex").slice(0, 8) + x; if (isFile(path.join(dir, n))) return n; }
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bitgen-bgs-")), t = path.join(d, n);
  try { fs.writeFileSync(t, data); return require("./stickers").intoProject(t, n, "images").name; } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
const swells = (e) => e && (e.code === "ERR_BUFFER_TOO_LARGE" || /larger than/i.test(String(e.message)));
const clean = (m) => { try { return CL.model(m); } catch (e) { throw bad(e.message, 413); } };
function picture(Z, buf, q) { try { return Z.read(buf, q, PIC_MAX); } catch (e) { throw bad(swells(e) ? "a picture in the file is too big when it is opened" : "a picture in the file is damaged", swells(e) ? 413 : 422); } }
function unpack(buf, name) {
  const k = kindOf(buf); if (k === "sheet") throw bad("that is a ▦ Spreadsheet workbook, not a Sketcher model - open it in the Spreadsheet docker", 415);
  if (!k) throw bad("that is not a Sketcher model", 415);
  if (k === "pp3d") { const j = JSON.parse(buf.toString("utf8")); return { name, model: clean(j.model || j), view: CL.data(j.view || null), pictures: 0 }; }
  const Z = require("./unzip"); let list = null; try { list = Z.entries(buf); } catch { throw bad("the file is damaged (it is cut off)", 422); }
  if (list.length > 5000) throw bad("the file is too big", 413); const e = list.find((q) => q.name === "sketch.json"); if (!e) throw bad("that is not a Sketcher model", 415);
  if (list.reduce((a, q) => a + (q.usize || 0), 0) > MAX * 2) throw bad("the file is too big", 413);
  let j = null; try { j = JSON.parse(Z.read(buf, e, TEXT_MAX).toString("utf8")); } catch (x) { throw bad(swells(x) ? "the file is too big when it is opened" : "the file is damaged", swells(x) ? 413 : 422); }
  if (j.type !== "sketch" || !j.model || !Array.isArray(j.model.v)) throw bad("that is not a Sketcher model", 415);
  clean(j.model); CL.data(j.view); const at = new Map(); let n = 0;
  const text = JSON.stringify(j.model).replace(/"picture:([^"\\]+)"/g, (all, p) => {
    if (!at.has(p)) { const q = list.find((z) => z.name === "pictures/" + p); at.set(p, q ? intoProject(path.basename(p), picture(Z, buf, q)) : null); if (q) n++; }
    return at.get(p) ? JSON.stringify("/passets/images/" + encodeURIComponent(at.get(p))) : all;
  });
  return { name: name || j.name, model: JSON.parse(text), view: j.view || null, pictures: n };
}
function fileOf(p, w) {
  const s = path.resolve(String(p || "")); if (!p || !/\.(bgs|pp3d|json)$/i.test(s)) throw bad("the file must end in .bgs"); if (w && !/\.bgs$/i.test(s)) throw bad("the file must end in .bgs"); return s;
}
function save(file, o) {
  const f = fileOf(file, true), r = pack(o);
  if (r.buf.length > MAX) throw bad("the model is over 400 MB", 413);
  if (isFile(f)) { const k = kindOf(fs.readFileSync(f)); if (k === "sheet") throw bad(path.basename(f) + " is a ▦ Spreadsheet workbook - give the model another name", 409); }
  if (!fs.existsSync(path.dirname(f))) throw bad("there is no folder " + path.dirname(f), 404);
  const t = f + ".part"; fs.writeFileSync(t, r.buf); try { fs.renameSync(t, f); } catch (e) { try { fs.unlinkSync(t); } catch { /* fine */ } throw e; }
  return { path: f, size: r.buf.length, pictures: r.pictures, missing: r.missing };
}
const flat = (v) => (v && typeof v === "object" ? (Array.isArray(v) ? "[" + v.map(flat).join() + "]" : "{" + Object.keys(v).sort().map((k) => k + ":" + flat(v[k])).join() + "}") : JSON.stringify(v));
/** into the open project: the same drawing under its name is opened as it is, else a name that is free ("house", "house 2") */
function take(o) {
  const L = pp.list(), have = new Map(L.map((m) => [m.name.toLowerCase(), m.name])), base = pp.nameOf(o.name || "model"); let name = base;
  // 3.583.1: every part that is kept, on both sides (a part only the file had, like its 💨 tests, was not seen: the older drawing opened)
  let want = null; const same = (n) => { try { if (want === null) want = flat(pp.kept(o.model)); return flat(pp.kept(pp.read(n).model)) === want; } catch { return false; } };
  for (let i = 2; have.has(name.toLowerCase()); i++) { if (same(have.get(name.toLowerCase()))) return { name: have.get(name.toLowerCase()), again: true }; name = base + " " + i; }
  return { name: pp.write(name, { model: o.model, view: o.view }).name, again: false };
}
const stem = (f) => path.basename(String(f).replace(/\\/g, "/")).replace(/\.(bgs|pp3d|json)$/i, "");
function open(file) {
  const f = fileOf(file); if (!isFile(f)) throw bad("there is no file " + f, 404); if (fs.statSync(f).size > MAX) throw bad("the file is over 400 MB", 413);
  return Object.assign(take(unpack(fs.readFileSync(f), stem(f))), { path: /\.bgs$/i.test(f) ? f : null });
}
const openBytes = (buf, name) => Object.assign(take(unpack(buf, stem(name || "model"))), { path: null });

module.exports = { kindOf, pack, unpack, save, open, openBytes, take };
