// bitGen Studio - lib/ppWorlds.js (3.591.0): the places one can fly at in ▶ Fly (ext/pushpulldock/ppworld.js reads them). Tim, 31 Dec: "can you build a test location for our
// aircraft ... let me know if this is possible for a world creation test."
//   list()     the ready-made ones, then this project's drawings that have a solid called "Runway"      -> [{id, name, what}]
//   get(id)    a ready-made one as it is saved (nothing is put into the project)
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), X = require("./ppExamples"), pp = require("./pushPull"), seen = new Map();
/** the solids' names stand in the file as text; a big drawing is looked through once, and again only when it was saved */
function hasRunway(file) { let st; try { st = fs.statSync(file); } catch (e) { return false; } const k = st.mtimeMs + "|" + st.size, had = seen.get(file); if (had && had.k === k) return had.v; let v = false; try { v = st.size < 400 * 1024 * 1024 && /"name":\s*"runway( \d+)?"/i.test(fs.readFileSync(file, "utf8")); } catch (e) { /* not read */ } seen.set(file, { k, v }); return v; }
function list() { const own = pp.list().filter((m) => hasRunway(path.join(pp.dir(), m.name + ".pp3d"))).map((m) => ({ id: m.name, name: m.name, what: "a drawing of this project" })); return X.LIST.filter((x) => x.world).map((x) => ({ id: "example:" + x.id, name: x.name, what: x.what })).concat(own); }
function get(id) { const x = X.LIST.find((q) => q.id === id && q.world); if (!x) { const e = new Error("no such airfield"); e.status = 404; throw e; } if (!X.has(id)) { const e = new Error("The airfield is not here yet."); e.status = 409; throw e; } return zlib.gunzipSync(fs.readFileSync(path.join(X.DIR, x.file))); }
/** the ready-made one comes from the internet the first time (ppExamples.js) */
const ready = (id) => X.fetch(id);
module.exports = { list, get, ready, hasRunway };
