// bitGen Studio — lib/documentsList.js (3.455.0): 📄 the Gallery's DOCUMENTS tab - every document bitGen made or saved in the project.
//
// Tim (18 Dec): "can we add a tab to gallery docker - Documents, add all generated/saved document types to this docker, create a pdf
// viewer dialog for pdf files". The documents live in the project's own folders, each written by its own store:
//   pdf/     the image editor's PDFs, Sam's 📄 reports (lib/pdfStore.js)          dtp/     print PDFs / .ai / .svg (lib/dtpStore.js - Kevin's)
//   docs/    Word .docx (lib/docxFiles.js)                                        slides/  decks .bgk + their PDFs (lib/slideFiles.js)
//   sheets/  workbooks .bgs (lib/sheetFiles.js)                                   output/  a document a job wrote there (.pdf / .docx / .md …)
//   list()           -> [{name, folder, kind, size, mtime (ms), url}] newest first (at most 500)
//   file(folder, n)  -> the absolute path (only those folders, only document types, never outside the folder)
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");

const FOLDERS = ["dtp", "pdf", "docs", "slides", "sheets", "output"];
const KIND = { pdf: "pdf", docx: "word", doc: "word", odt: "word", rtf: "word", txt: "text", md: "text", markdown: "text", html: "web", htm: "web",
  csv: "table", tsv: "table", xlsx: "table", xls: "table", ods: "table", pptx: "slides", bgk: "slides", bgs: "sheet", svg: "vector", ai: "vector", epub: "book" };
const extOf = (n) => (/\.([a-z0-9]+)$/i.exec(String(n)) || [])[1] ? /\.([a-z0-9]+)$/i.exec(String(n))[1].toLowerCase() : "";
const kindOf = (n) => KIND[extOf(n)] || "";
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });

function list() {
  const out = [];
  for (const folder of FOLDERS) {
    let names = []; try { names = fs.readdirSync(core.pDir(folder)); } catch (e) { continue; }
    for (const n of names) {
      const kind = kindOf(n); if (!kind) continue;
      let st; try { st = fs.statSync(path.join(core.pDir(folder), n)); } catch (e) { continue; }
      if (!st.isFile()) continue;
      out.push({ name: n, folder, kind, ext: extOf(n), size: st.size, mtime: Math.round(st.mtimeMs), url: `/api/documents/file?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(n)}` });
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
module.exports = { FOLDERS, KIND, kindOf, list, file };
