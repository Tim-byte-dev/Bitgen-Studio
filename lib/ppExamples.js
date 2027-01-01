// bitGen Studio - lib/ppExamples.js (3.556.0): the 📏 Sketcher's ready-made models (ext/pushpulldock/examples/<file>.pp3d.gz - a model as the
// Sketcher saves it, packed). Tim, 26 Dec: "can you add an a310 as well but this time use only sketcher tools like a i would".
//   LIST        [{id, name, what, file}]
//   put(id)     a copy in the open project, under a name that is free -> {name}. Its pictures (a livery painted in the image editor: x.pics,
//               beside the model; in it src = "example:<file>") go into the project's images, and the copy points at them there (3.561.0)
// 3.595.0 (Tim, 1 Jan 2027: "lets put the a310 and the airfield on the models page instead of as inapp examples, and the tb10"): the files are no longer part of bitGen. They are fetched the
// first time somebody opens one (or flies at the airfield), checked against the sums below, and kept in the same folder from then on. They lie in this repository's own branch "models";
// the same models are on tigerart.com.au > Models as .bgs files.
//   has(id)     is it here already                fetch(id) -> a promise: here now               state() -> {name, got, size} while one comes, or null
//   fetchAll()  for the tests (scripts/get-models.js)
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), pp = require("./pushPull");
const DIR = process.env.BITGEN_MODELS_DIR || path.join(__dirname, "..", "ext", "pushpulldock", "examples");
const LIST = [{ id: "a310", name: "A310", what: "an airliner, 46.66 m long", file: "a310.pp3d.gz", pics: ["a310-left.png", "a310-right.png", "a310-engines-left.png", "a310-engines-right.png"] },
  { id: "a310cockpit", name: "A310 cockpit", what: "its cockpit in real size", file: "a310cockpit.pp3d.gz" },   // 3.557.0
  { id: "a310seat", name: "A310 cockpit seat", what: "a pilot's seat, to bring into a model", file: "a310seat.pp3d.gz" },   // 3.560.0
  { id: "airfield", name: "Test airfield", what: "a 3200 m runway, hangars, tower, three helipads: a place to fly at", file: "airfield.pp3d.gz", world: true }];   // 3.591.0
const SUMS = { "a310-engines-left.png": [244711, "ddba3978c5f60beb6d78a6d2ee99543c9c4575445b3837c46d8cb6182e97412f"], "a310-engines-right.png": [246126, "af77f2b51f84395a5217238fbbc0e7c8c365b7cca3d13c3a687d42c128302495"], "a310-left.png": [430296, "8261857e6ac1ccd1886ba136fc27b24ac371d4235e9a788066d730a44daca8ec"], "a310-right.png": [428947, "880f2d95c10d701281510e7ff01032e538c7221f1467c44efa08096334d8690c"], "a310.pp3d.gz": [11228118, "c85e1b70a65c91d07245b6c60f24854bacbad237d5a4845dc399dc5c484ad7ba"], "a310cockpit.pp3d.gz": [3551467, "ac620449bc3cd258d4a7f5a90f691183359c35bbfa703c8a8f9b0176057e508f"], "a310seat.pp3d.gz": [581941, "26fd693cf6a02679066cebd2d52a502c03d257c4b75abebf23a88339d86e3416"], "airfield.pp3d.gz": [3070795, "7a2ea3d3c3ef267d1032407f5e2b72a0ad0e76ec801f7be03f1d675e704646c2"]};
const FROM = () => String(process.env.BITGEN_MODELS_URL || "https://raw.githubusercontent.com/Tim-byte-dev/Bitgen-Studio/models/").replace(/\/?$/, "/");
const filesOf = (x) => [x.file].concat(x.pics || []), here = (f) => { try { return fs.statSync(path.join(DIR, f)).size === (SUMS[f] || [])[0]; } catch (e) { return false; } }, find = (id) => LIST.find((q) => q.id === id);
const has = (id) => { const x = find(id); return !!x && filesOf(x).every(here); }, sizeOf = (id) => filesOf(find(id)).reduce((a, f) => a + SUMS[f][0], 0), busy = new Map(); let now = null;
async function one(f) {
  if (here(f)) return; const [size, sum] = SUMS[f]; let r; try { r = await globalThis.fetch(FROM() + encodeURIComponent(f), { headers: { "User-Agent": "bitGen Studio" }, signal: AbortSignal.timeout(15 * 60000) }); } catch (e) { throw new Error("This model is fetched from the internet once, and there is no connection just now."); } if (!r.ok || !r.body) throw new Error("This model could not be fetched just now (" + r.status + "). It is also on tigerart.com.au, Models.");
  const L = []; let n = 0; for await (const b of r.body) { L.push(Buffer.from(b)); n += b.length; if (now) now.got += b.length; if (n > size) break; } const B = Buffer.concat(L); if (B.length !== size || require("crypto").createHash("sha256").update(B).digest("hex") !== sum) throw new Error("The model did not arrive whole. Please try again.");
  fs.mkdirSync(DIR, { recursive: true }); const t = path.join(DIR, "." + f + "." + process.pid + ".part"); fs.writeFileSync(t, B); fs.renameSync(t, path.join(DIR, f));
}
function fetchOne(id) {
  const x = find(id); if (!x) { const e = new Error("no such model"); e.status = 404; return Promise.reject(e); } if (has(id)) return Promise.resolve(false); if (busy.has(id)) return busy.get(id);
  const p = (async () => { now = { id, name: x.name, got: filesOf(x).filter(here).reduce((a, f) => a + SUMS[f][0], 0), size: sizeOf(id) }; try { for (const f of filesOf(x)) await one(f); } finally { now = null; busy.delete(id); } return true; })(); busy.set(id, p); return p;
}
const fetchAll = async () => { for (const x of LIST) await fetchOne(x.id); };
function put(id) {
  const x = find(id); if (!x) { const e = new Error("no such example"); e.status = 404; throw e; } if (!has(id)) { const e = new Error("This model is not here yet."); e.status = 409; throw e; }
  const o = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, x.file))).toString("utf8")), have = new Set(pp.list().map((m) => m.name.toLowerCase()));
  let name = x.name; for (let n = 2; have.has(name.toLowerCase()); n++) name = x.name + " " + n;
  if (x.pics) o.model = JSON.parse(pictures(x.pics, JSON.stringify(o.model)));
  return pp.write(name, o);
}
function pictures(pics, text) {
  const os = require("os"), at = {};
  for (const f of pics) { const d = fs.mkdtempSync(path.join(os.tmpdir(), "bitgen-ppx-")), t = path.join(d, f); try { fs.copyFileSync(path.join(DIR, f), t); at[f] = require("./stickers").intoProject(t, f, "images").name; } finally { fs.rmSync(d, { recursive: true, force: true }); } }
  return text.replace(/"example:([^"]+)"/g, (m, f) => (at[f] ? JSON.stringify("/passets/images/" + encodeURIComponent(at[f])) : m));
}
module.exports = { LIST, SUMS, put, DIR, has, sizeOf, fetch: fetchOne, fetchAll, state: () => now };
