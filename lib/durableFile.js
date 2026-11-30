// bitGen Studio — lib/durableFile.js (3.43.0): files that survive a crash or a power cut halfway through a save.
//
// EDITOR-GAP Round 3 item 4 (Tim: "can u do 3 and 4?" - the crash recovery check). A plain fs.writeFileSync over the
// project's .prj or a timeline file leaves a cut-off JSON file when the app dies mid-write - and the readers then saw
// nothing at all (an empty timeline). Here a save goes to <file>.tmp first, is flushed to the disk, the last good copy
// is kept as <file>.bak, and the new one is renamed into place (one step). A reader that finds the file missing or
// broken uses <file>.bak.
//
//   writeJson(file, obj [, {backup: true}])   -> file
//   writeText(file, text [, {backup: true}])
//   readJson(file)                             -> the object, or null (neither the file nor its .bak is good JSON)
//   readJsonInfo(file)                         -> {data, from: "file" | "bak" | null, mtimeMs}
"use strict";
const fs = require("fs");

function writeText(file, text, opt) {
  const o = opt || {}, tmp = file + ".tmp";
  const fd = fs.openSync(tmp, "w");
  try { fs.writeSync(fd, String(text)); try { fs.fsyncSync(fd); } catch { /* a disk that cannot - the rename still helps */ } }
  finally { fs.closeSync(fd); }
  if (o.backup !== false && fs.existsSync(file)) {
    // keep the last copy that reads back (a broken main file must not replace a good .bak)
    let good = true;
    if (/\.(json|prj)$/i.test(file)) { try { JSON.parse(fs.readFileSync(file, "utf8")); } catch { good = false; } }
    if (good) { try { fs.copyFileSync(file, file + ".bak"); } catch { /* best effort */ } }
  }
  fs.renameSync(tmp, file);                    // replaces the old file in one step (Windows too: MoveFileEx REPLACE_EXISTING)
  return file;
}
function writeJson(file, obj, opt) { return writeText(file, JSON.stringify(obj, null, 2), opt); }

function readJsonInfo(file) {
  for (const [p, from] of [[file, "file"], [file + ".bak", "bak"]]) {
    try {
      const t = fs.readFileSync(p, "utf8");
      const data = JSON.parse(t);
      let mtimeMs = 0; try { mtimeMs = fs.statSync(p).mtimeMs; } catch { /* none */ }
      return { data, from, mtimeMs };
    } catch { /* missing or cut off - try the next */ }
  }
  return { data: null, from: null, mtimeMs: 0 };
}
function readJson(file) { return readJsonInfo(file).data; }

module.exports = { writeText, writeJson, readJson, readJsonInfo };
