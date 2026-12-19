// bitGen Studio — lib/documentsList.js (3.455.0): 📄 the Gallery's DOCUMENTS tab - every document bitGen made or saved in the project.
//
// Tim (18 Dec): "can we add a tab to gallery docker - Documents, add all generated/saved document types to this docker, create a pdf
// viewer dialog for pdf files". The documents live in the project's own folders, each written by its own store:
//   pdf/     the image editor's PDFs, Sam's 📄 reports (lib/pdfStore.js)          dtp/     print PDFs / .ai / .svg (lib/dtpStore.js - Kevin's)
//   docs/    Word .docx (lib/docxFiles.js)                                        slides/  decks .bgk + their PDFs (lib/slideFiles.js)
//   sheets/  workbooks .bgs (lib/sheetFiles.js)                                   output/  a document a job wrote there (.pdf / .docx / .md …)
//   bgi/     3.458.0: image editor projects (.bgi - the designer's pieces, kept to work on later; routes/bgfiles.js)
//   list({all})      -> [{name, folder, kind, size, mtime (ms), url, hidden?}] newest first (at most 500); without all: not the hidden ones
//   file(folder, n)  -> the absolute path (only those folders, only document types, never outside the folder)
// 3.458.0 (Tim: "add an x to the bottom right corner to remove the document from gallery (stays in assets until deleted from assets)"):
//   hide(folder, n) / show(folder, n)   the Gallery's ✕ - the file stays (the Assets docker's 📄 Docs tab lists it); a newer save of the
//                                       same file shows again. Kept in projects/<p>/documents-hidden.json {"folder/name": hiddenAt}
//   remove(folder, n)                   the Assets docker's 🗑 - into the project's recycle bin (lib/recycleBin.js)
//   save(folder, n, bytes, {copy})      the PDF viewer's edits - a PDF only; the old version into the recycle bin first; copy = a new name
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");

const FOLDERS = ["dtp", "pdf", "docs", "slides", "sheets", "output", "bgi"];
const KIND = { pdf: "pdf", docx: "word", doc: "word", odt: "word", rtf: "word", txt: "text", md: "text", markdown: "text", html: "web", htm: "web",
  csv: "table", tsv: "table", xlsx: "table", xls: "table", ods: "table", pptx: "slides", bgk: "slides", bgs: "sheet", svg: "vector", ai: "vector", epub: "book", bgi: "design" };
const extOf = (n) => (/\.([a-z0-9]+)$/i.exec(String(n)) || [])[1] ? /\.([a-z0-9]+)$/i.exec(String(n))[1].toLowerCase() : "";
const kindOf = (n) => KIND[extOf(n)] || "";
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const keyOf = (folder, name) => folder + "/" + name;

function hiddenFile() { return path.join(core.pDir(""), "documents-hidden.json"); }
function hiddenMap() { try { const j = JSON.parse(fs.readFileSync(hiddenFile(), "utf8")); return j && typeof j === "object" && !Array.isArray(j) ? j : {}; } catch (e) { return {}; } }
function writeHidden(m) { fs.mkdirSync(path.dirname(hiddenFile()), { recursive: true }); fs.writeFileSync(hiddenFile(), JSON.stringify(m, null, 1)); }

function list(o) {
  const all = !!(o && o.all), H = hiddenMap(), out = [];
  for (const folder of FOLDERS) {
    let names = []; try { names = fs.readdirSync(core.pDir(folder)); } catch (e) { continue; }
    for (const n of names) {
      const kind = kindOf(n); if (!kind) continue;
      if (folder === "bgi" && kind !== "design") continue;   // only the editor's projects from its own folder
      let st; try { st = fs.statSync(path.join(core.pDir(folder), n)); } catch (e) { continue; }
      if (!st.isFile()) continue;
      const mtime = Math.round(st.mtimeMs), h = H[keyOf(folder, n)], hidden = !!(h && mtime <= h);
      if (hidden && !all) continue;
      out.push(Object.assign({ name: n, folder, kind, ext: extOf(n), size: st.size, mtime, url: `/api/documents/file?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(n)}` }, hidden ? { hidden: true } : {}));
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime || (a.name < b.name ? -1 : 1)).slice(0, 500);
}
function file(folder, name) {
  const f = String(folder || ""), n = path.basename(String(name || ""));
  if (!FOLDERS.includes(f)) throw bad("not a documents folder: " + f, 404);
  if (!kindOf(n) || n !== String(name || "")) throw bad("not a document: " + n, 404);
  const p = path.join(core.pDir(f), n);
  if (!fs.existsSync(p)) throw bad(`${n} is not in this project's ${f} folder`, 404);
  return p;
}
/** the Gallery's ✕: out of the Gallery, the file stays */
function hide(folder, name) {
  file(folder, name);
  const m = hiddenMap(); m[keyOf(folder, name)] = Date.now(); writeHidden(m);
  return { ok: true, hidden: keyOf(folder, name) };
}
/** back into the Gallery */
function show(folder, name) {
  const m = hiddenMap(), k = keyOf(String(folder || ""), String(name || ""));
  if (k in m) { delete m[k]; writeHidden(m); }
  return { ok: true, shown: k };
}
/** the Assets docker's 🗑: into the project's recycle bin */
function remove(folder, name) {
  const p = file(folder, name);
  let recycled = false;
  try { require("./recycleBin").recycle(p, core.getProject()); recycled = true; } catch (e) { fs.rmSync(p, { force: true }); }
  show(folder, name);
  return { ok: true, recycled };
}
/** the PDF viewer's edits saved: the same file (its old version into the recycle bin first) or a copy beside it */
function save(folder, name, bytes, o) {
  const f = String(folder || "pdf"), n0 = path.basename(String(name || ""));
  if (!FOLDERS.includes(f)) throw bad("not a documents folder: " + f, 404);
  if (extOf(n0) !== "pdf" || n0 !== String(name || "")) throw bad("only a PDF can be saved here", 400);
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || []);
  if (buf.length < 8 || buf.slice(0, 5).toString("latin1") !== "%PDF-") throw bad("that is not a PDF", 400);
  const dir = core.pDir(f); fs.mkdirSync(dir, { recursive: true });
  let n = n0.replace(/[\\/:*?"<>|]+/g, "_");
  if (o && o.copy) { const stem = n.replace(/\.pdf$/i, ""); for (let k = 2; fs.existsSync(path.join(dir, n)); k++) n = `${stem} (${k}).pdf`; }
  const p = path.join(dir, n);
  let kept = false;
  if (fs.existsSync(p)) { try { require("./recycleBin").recycle(p, core.getProject()); kept = true; } catch (e) { /* overwritten */ } }
  const tmp = p + ".part"; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, p);
  return { ok: true, folder: f, name: n, size: buf.length, old_in_bin: kept, url: `/api/documents/file?folder=${encodeURIComponent(f)}&name=${encodeURIComponent(n)}` };
}
module.exports = { FOLDERS, KIND, kindOf, list, file, hide, show, remove, save, hiddenMap };
