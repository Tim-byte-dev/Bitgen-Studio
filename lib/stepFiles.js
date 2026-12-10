// bitGen Studio — lib/stepFiles.js (3.307.0): ⤒ STEP FILES IN THE PROJECT - the 📏 Sketcher's STEP import (FUSION-GAP item 6).
//
// A .step / .stp brought into the Sketcher is kept in the project's models3d/ folder (beside its other 3D models), and the
// solid made from it (a "stepbase" feature - static/body3d.js / static/body3docc.js) names it, so the model stays small and
// opens again on the same computer. The file itself is never changed.
//   save(name, buf)  -> {name, bytes, same}   a STEP text (ISO-10303-21) written under a free name; the SAME bytes already
//                       there under that name (or a numbered copy of it) = that file again (same: true) - importing a file
//                       twice keeps one copy
//   list()           -> [{name, size}]        the project's .step / .stp files
//   pathOf(name)     -> an absolute path | null
// Pure enough for Node (scripts/test-pp330700.js points it at a temporary folder with setDir).
"use strict";
const fs = require("fs");
const path = require("path");

const EXT = [".step", ".stp"];
const MAX = 200 * 1024 * 1024;
let DIR = null;                                                   // tests: a folder of their own
const bad = (m, status) => Object.assign(new Error(m), { status: status || 400 });

function setDir(d) { DIR = d || null; }
function dir() {
  if (DIR) { fs.mkdirSync(DIR, { recursive: true }); return DIR; }
  const core = require("./core");
  core.ensureProject(core.getProject());
  const d = path.join(core.projDir(core.getProject()), "models3d");
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function safeName(name) {
  return path.basename(String(name || "")).replace(/[^A-Za-z0-9 ._()-]+/g, "_").replace(/^\.+/, "").slice(0, 120).trim();
}
const isStep = (n) => EXT.includes(path.extname(String(n || "")).toLowerCase());
/** the bytes look like a STEP file: "ISO-10303-21;" first (after a byte-order mark / blank lines) */
function looksStep(buf) {
  const head = buf.slice(0, 256).toString("latin1").replace(/^﻿|^\xEF\xBB\xBF/, "").trimStart();
  return /^ISO-10303-21\s*;/i.test(head);
}
function save(name, buf) {
  let n = safeName(name);
  if (!n || !isStep(n)) throw bad("a STEP file is .step or .stp");
  if (!Buffer.isBuffer(buf) || !buf.length) throw bad("the file is empty");
  if (buf.length > MAX) throw bad("the STEP file is " + Math.round(buf.length / 1048576) + " MB - " + MAX / 1048576 + " MB at most", 413);
  if (!looksStep(buf)) throw bad("that is not a STEP file (it does not start with ISO-10303-21)");
  const d = dir(), ext = path.extname(n), stem = n.slice(0, -ext.length) || "part";
  for (let i = 1; i < 1000; i++) {
    const cand = i === 1 ? n : stem + " (" + i + ")" + ext, p = path.join(d, cand);
    if (!fs.existsSync(p)) { fs.writeFileSync(p, buf); return { name: cand, bytes: buf.length, same: false }; }
    const st = fs.statSync(p);
    if (st.isFile() && st.size === buf.length && fs.readFileSync(p).equals(buf)) return { name: cand, bytes: buf.length, same: true };
  }
  throw bad("too many files called " + n);
}
function list() {
  const d = dir();
  return fs.readdirSync(d).filter(isStep).sort((a, b) => a.localeCompare(b)).map((name) => ({ name, size: fs.statSync(path.join(d, name)).size }));
}
function pathOf(name) {
  const n = safeName(name); if (!n || !isStep(n)) return null;
  const p = path.join(dir(), n);
  return fs.existsSync(p) && fs.statSync(p).isFile() ? p : null;
}

module.exports = { EXT, MAX, setDir, safeName, looksStep, save, list, pathOf };
