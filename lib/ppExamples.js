// bitGen Studio - lib/ppExamples.js (3.556.0): the 📏 Sketcher's ready-made models (ext/pushpulldock/examples/<file>.pp3d.gz - a model as the
// Sketcher saves it, packed). Tim, 26 Dec: "can you add an a310 as well but this time use only sketcher tools like a i would".
//   LIST        [{id, name, what, file}]
//   put(id)     a copy in the open project, under a name that is free -> {name}
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), pp = require("./pushPull");
const DIR = path.join(__dirname, "..", "ext", "pushpulldock", "examples");
const LIST = [{ id: "a310", name: "A310", what: "an airliner, 46.66 m long", file: "a310.pp3d.gz" },
  { id: "a310cockpit", name: "A310 cockpit", what: "its cockpit in real size", file: "a310cockpit.pp3d.gz" },   // 3.557.0
  { id: "a310seat", name: "A310 cockpit seat", what: "a pilot's seat, to bring into a model", file: "a310seat.pp3d.gz" }];   // 3.560.0
function put(id) {
  const x = LIST.find((q) => q.id === id); if (!x) { const e = new Error("no such example"); e.status = 404; throw e; }
  const o = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, x.file))).toString("utf8")), have = new Set(pp.list().map((m) => m.name.toLowerCase()));
  let name = x.name; for (let n = 2; have.has(name.toLowerCase()); n++) name = x.name + " " + n;
  return pp.write(name, o);
}
module.exports = { LIST, put, DIR };
