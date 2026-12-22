// bitGen Studio — lib/codeAnswers.js (3.499.0): 💻 THE CODE DOCKER'S ANSWERS, KEPT IN THE PROJECT AS .bgc FILES.
//
// Tim (22 Dec): "code should only load code files (.bgc). it is loading music files on default". The docker kept its answers in the
// browser (localStorage h3.codedock) - one list for every project - and took EVERY fenced block of a chat reply that was not on a short
// skip list, so a song (```music) became "file1.music" and came back each time bitGen opened. Now:
//   - an answer is a .bgc JSON file in projects/<project>/code/ - {app, v: 1, at, title, files: [{name, lang, kind, text}]};
//   - only code goes in: every file is checked with the docker's own isCode (ext/codedock/codedock.js) - on write AND on read, so
//     an old answer that was a song loads as nothing;
//   - list() = the newest KEEP answers that still have code (older ones stay on disk, not shown).
//   dir()  list()  write(answer) -> {name}  remove(name)  migrate(answers) - the browser's old list, written once (code only)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");
const CD = require("../ext/codedock/codedock.js");

const KEEP = 12, MAX = 4 * 1024 * 1024;
function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
function dir() { const d = core.pDir("code"); fs.mkdirSync(d, { recursive: true }); return d; }
const slug = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "code";
function file(name) {
  const b = path.basename(String(name || "")); if (!/^[A-Za-z0-9._-]+\.bgc$/.test(b)) throw bad("not a .bgc name");
  return path.join(dir(), b);
}
/** only its code files, cleaned (name, lang, kind, text) */
function clean(a) {
  const files = (Array.isArray(a && a.files) ? a.files : []).slice(0, 40).map((f) => ({
    name: String((f && f.name) || "").replace(/\\/g, "/").replace(/^\/+/, "").replace(/\.\.\//g, "").slice(0, 120),
    lang: String((f && f.lang) || "text").slice(0, 30), kind: ["file", "blueprint", "unreal", "wiring"].includes(f && f.kind) ? f.kind : "file",
    text: String((f && f.text) == null ? "" : f.text) })).filter((f) => f.name && CD.isCode(f.lang, f.name, f.text));
  return { at: Number(a && a.at) || Date.now(), title: String((a && a.title) || "").slice(0, 120), files };
}
function list() {
  let names = []; try { names = fs.readdirSync(dir()).filter((f) => /\.bgc$/i.test(f)); } catch (e) { return []; }
  const out = [];
  for (const n of names) {
    try { const a = clean(JSON.parse(fs.readFileSync(path.join(dir(), n), "utf8"))); if (a.files.length) out.push(Object.assign({ name: n }, a)); } catch (e) { /* not ours */ }
  }
  return out.sort((x, y) => y.at - x.at).slice(0, KEEP);
}
function write(answer) {
  const a = clean(answer); if (!a.files.length) throw bad("no code in it - only code files are kept (.bgc)");
  const s = JSON.stringify(Object.assign({ app: "bitGen Studio", v: 1 }, a)); if (s.length > MAX) throw bad("the code is too big to keep", 413);
  const stamp = new Date(a.at).toISOString().replace(/[-:]/g, "").replace(/\..*$/, "").replace("T", "-");
  let f = path.join(dir(), stamp + "-" + slug(a.title || a.files[0].name) + ".bgc");
  for (let i = 2; fs.existsSync(f); i++) f = path.join(dir(), stamp + "-" + slug(a.title || a.files[0].name) + "-" + i + ".bgc");
  fs.writeFileSync(f + ".part", s); fs.renameSync(f + ".part", f);
  return { name: path.basename(f) };
}
function remove(name) { fs.rmSync(file(name), { force: true }); return { ok: true }; }
/** the browser's old list (localStorage) into the project once - its code only; a song or a picture prompt is left behind */
function migrate(answers) {
  let n = 0;
  for (const a of (Array.isArray(answers) ? answers : []).slice(0, KEEP)) { try { write(a); n++; } catch (e) { /* no code in it */ } }
  return { written: n };
}
module.exports = { dir, list, write, remove, migrate, clean, KEEP };
