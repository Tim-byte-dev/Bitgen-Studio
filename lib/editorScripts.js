// bitGen Studio — lib/editorScripts.js (3.72.0): the image editor's SCRIPTS (IMAGE-EDITOR-GAP Round 4 item 14), kept in
// the project: projects/<p>/editor_scripts/<name>.js. Tim: "finish the 3d path then start round 4".
//   cleanName(n)        pure: a safe file stem (letters, digits, space, _ -) or "" - never a folder
//   list()              [{name, size, mtime}] newest first
//   read(name)          the script's text (404 when missing)
//   save(name, text)    writes it (400 for a bad name, 413 over 512 KB) -> {name, size}
//   remove(name)        deletes it -> {removed}
// Routes: routes/editorScripts.js.
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");

const MAX = 512 * 1024;
function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
function cleanName(n) {
  const s = String(n == null ? "" : n).replace(/\.js$/i, "").replace(/[^A-Za-z0-9 _-]+/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  return /^[A-Za-z0-9]/.test(s) ? s : "";
}
function dir() { const d = core.pDir("editor_scripts"); fs.mkdirSync(d, { recursive: true }); return d; }
function fileOf(name) { const n = cleanName(name); if (!n) throw bad("give the script a name (letters, digits, spaces, _ or -)"); return path.join(dir(), n + ".js"); }
function list() {
  const d = dir();
  return fs.readdirSync(d).filter((f) => /\.js$/i.test(f)).map((f) => { const st = fs.statSync(path.join(d, f)); return { name: f.replace(/\.js$/i, ""), size: st.size, mtime: st.mtimeMs }; })
    .sort((a, b) => b.mtime - a.mtime);
}
function read(name) { const f = fileOf(name); if (!fs.existsSync(f)) throw bad("no script called " + cleanName(name), 404); return fs.readFileSync(f, "utf8"); }
function save(name, text) {
  const t = String(text == null ? "" : text); if (Buffer.byteLength(t) > MAX) throw bad("a script is at most 512 KB", 413);
  const f = fileOf(name); fs.writeFileSync(f, t); return { name: cleanName(name), size: Buffer.byteLength(t) };
}
function remove(name) { const f = fileOf(name); const had = fs.existsSync(f); if (had) fs.unlinkSync(f); return { removed: had }; }
module.exports = { cleanName, list, read, save, remove, dir };
