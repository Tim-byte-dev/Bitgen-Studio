// bitGen Studio — lib/tlSource.js (3.524.0): THE FILE A TIMELINE CLIP PLAYS FROM, for the compile.
// Tim (23 Dec 2026): "do an audit of timeline". The Gallery lists four folders (output, the project's own - the compiled movie -, final, web
// downloads) and the timeline plays from all of them (/outputs/<name>), but the compile looked for every one in output/ only: a movie or a
// finished film put on the timeline played there and stopped the compile with "video clip not found".
//   dirOf(core, src, name)   -> the folder: "video" = the project's Video assets, "sound" = its sounds, else the first Gallery folder that has it
//   file(core, c, fallback)  -> the full path (fallback = the kind a clip without a src is: "output", or "sound" on a sound layer)
"use strict";
const fs = require("fs");
const path = require("path");
function dirs(core) { const pd = core.projDir(core.getProject()); return { output: core.pDir("output"), project: pd, final: path.join(pd, "final"), web: path.join(pd, "web", "downloads") }; }
function dirOf(core, src, name) {
  if (src === "video" || src === "sound") return core.pDir(src);
  const D = dirs(core), order = src === "final" ? ["final", "project", "output", "web"] : ["output", "project", "final", "web"];
  return D[order.find((k) => fs.existsSync(path.join(D[k], name))) || "output"];
}
function file(core, c, fallback) { const n = path.basename(String((c && c.name) || "")); return path.join(dirOf(core, (c && c.src) || fallback || "output", n), n); }
module.exports = { file, dirOf };
