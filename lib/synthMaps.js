/* bitGen Studio — lib/synthMaps.js (3.268.0): the Edit Booth's 🎛 KEY MAPS (routes/synth.js).
 * Tim: "allow user to assign keys on the synth station 49 to samples select by the user for those keys, macro buttons, etc".
 * One JSON file beside the samples it points at - <install>/synth_samples/.midimaps.json (the folder is the user's, never in git or a
 * zip; the dot keeps it out of 📂 My samples). The page (ext/synthdock/synthmap.js cleanAll) is the one that knows what a map is;
 * here it is only kept: an object, at most 512 KB, written whole (a temp file, then renamed).
 *   setFile(f) (tests), file(), read() -> {} | the object, write(obj) -> {saved, bytes}
 */
"use strict";
const fs = require("fs");
const path = require("path");
const S = require("./synthSamples");

const MAX = 512 * 1024;
let FILE = null;
function setFile(f) { FILE = f || null; }
function file() { return FILE || path.join(S.dir(), ".midimaps.json"); }
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
function read() {
  try { const j = JSON.parse(fs.readFileSync(file(), "utf8")); return j && typeof j === "object" && !Array.isArray(j) ? j : {}; } catch { return {}; }
}
function write(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw bad("a key map is an object");
  const t = JSON.stringify(obj);
  if (t.length > MAX) throw bad("the key maps are too big (over 512 KB)", 413);
  const f = file(), tmp = f + ".tmp";
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(tmp, t); fs.renameSync(tmp, f);
  return { saved: true, bytes: t.length };
}
module.exports = { MAX, setFile, file, read, write };
