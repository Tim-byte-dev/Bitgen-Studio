// bitGen Studio — lib/rawImage.js (3.57.0, IMAGE-EDITOR-GAP Round 3 item 11): CAMERA RAW FILES for the image editor - the
// server half of 📷 Camera Raw (ext/imageeditdock/pcraw.js is the page half, routes/imageEditAi.js the routes).
//
// Tim (verbatim): "continue please" (Round 3: RAW files into the Develop filter, white balance from the RAW data).
// A RAW file is sent ONCE (open) and kept in a temp folder while its dialog is open; each preview / the final Open is a
// develop of that file by scripts/raw_develop.py (LibRaw through rawpy) in the 📷 RAW files add-on's Python
// (lib/rawAddon.js). Not installed = a 409 with need "raw" (the page's Download / Cancel box installs it).
//   EXT · isRaw(name) · cleanOpts(o) (pure) · dir() · open(buffer, name, deps?) -> {id, info, thumb}
//   develop(id, opts, deps?) -> {png, meta} · wbPick(id, x, y, deps?) -> {mul, kelvin, tint} · thumb(id) -> {buffer, type}
//   close(id) · prune(now?)
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

// the camera RAW kinds LibRaw reads (ext/imageeditdock/pcraw.js RAW_EXT is the same list - test-ie35700 pins it)
const EXT = ["3fr", "ari", "arw", "bay", "cap", "cr2", "cr3", "crw", "dcr", "dcs", "dng", "drf", "eip", "erf", "fff", "gpr", "iiq", "k25", "kdc",
  "mdc", "mef", "mos", "mrw", "nef", "nrw", "orf", "pef", "ptx", "pxn", "r3d", "raf", "raw", "rw2", "rwl", "rwz", "sr2", "srf", "srw", "x3f"];
const MAX_RAW = 400 * 1024 * 1024;
const KEEP_MS = 3 * 3600 * 1000, KEEP_N = 4;
const bad = (m, status) => Object.assign(new Error(m), { status: status || 400 });
const extOf = (name) => String(name || "").toLowerCase().replace(/^.*\./, "");
const isRaw = (name) => EXT.includes(extOf(name));

const PICK = { wb: ["shot", "auto", "custom"], highlights: ["clip", "blend", "rebuild", "strong"], noise: ["off", "light", "full"],
  demosaic: ["ahd", "dcb", "dht", "aahd", "vng", "ppg", "linear"], space: ["srgb", "p3", "clay", "prophoto", "rec2020"] };
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
/** the page's settings -> only what raw_develop.py knows, each in its range (pure) */
function cleanOpts(o) {
  const s = o || {}, out = {};
  for (const k of Object.keys(PICK)) out[k] = PICK[k].includes(s[k]) ? s[k] : PICK[k][0];
  out.kelvin = Math.round(num(s.kelvin, 2000, 25000, 5500));
  out.tint = Math.round(num(s.tint, -150, 150, 0));
  out.ev = Math.round(num(s.ev, -5, 5, 0) * 100) / 100;
  out.auto = s.auto !== false;
  out.soft = s.soft !== false;
  if (s.gain != null && Number(s.gain) > 0) out.gain = num(s.gain, 0.05, 64, 1);
  out.max = s.max ? Math.round(num(s.max, 64, 4096, 1024)) : 0;
  out.bits = Number(s.bits) === 16 ? 16 : 8;
  return out;
}

/** the temp folder for open RAW files (BITGEN_RAW_TMP - tests - wins) */
function dir() { const d = process.env.BITGEN_RAW_TMP || path.join(os.tmpdir(), "bitgen_raw"); fs.mkdirSync(d, { recursive: true }); return d; }
const idOk = (id) => /^[a-f0-9]{16}$/.test(String(id || ""));
function fileOf(id) {
  if (!idOk(id)) throw bad("no such RAW file");
  const f = fs.readdirSync(dir()).find((n) => n.startsWith(id + ".") && isRaw(n));
  if (!f) throw bad("the RAW file is no longer open - open it again", 404);
  return path.join(dir(), f);
}
/** old RAW files (and their thumbnails) go: older than 3 hours, or past the newest four */
function prune(now) {
  const t = now || Date.now(), d = dir();
  const raws = fs.readdirSync(d).filter(isRaw).map((n) => ({ n, id: n.split(".")[0], m: fs.statSync(path.join(d, n)).mtimeMs })).sort((a, b) => b.m - a.m);
  raws.forEach((r, i) => { if (i >= KEEP_N || t - r.m > KEEP_MS) close(r.id); });
}
function close(id) {
  if (!idOk(id)) return false;
  let n = 0;
  for (const f of fs.readdirSync(dir())) if (f.startsWith(id + ".") || f.startsWith(id + "_")) { try { fs.unlinkSync(path.join(dir(), f)); n++; } catch { /* in use */ } }
  return n > 0;
}

function runtime(d) {
  if (d.python) return { python: d.python, script: d.script || path.join(__dirname, "..", "scripts", "raw_develop.py") };
  const A = d.addon || require("./rawAddon");
  if (!A.present()) throw Object.assign(bad("📷 RAW files (rawpy / LibRaw) is not installed", 409), { need: "raw" });
  return A.runtime();
}
function py(d, args) {
  const r = runtime(d), env = Object.assign({}, process.env, { PYTHONUTF8: "1" }, d.env || {});
  const exec = d.exec || ((cmd, a, o, cb) => require("child_process").execFile(cmd, a, o, cb));
  return new Promise((res) => exec(r.python, [r.script].concat(args), { timeout: 10 * 60000, windowsHide: true, env, maxBuffer: 4 * 1024 * 1024 },
    (err, so, se) => res({ code: err ? (err.code || 1) : 0, out: String(so || ""), msg: String(se || (err && err.message) || "") })));
}
const lastLine = (s) => (String(s).trim().split(/\r?\n/).filter(Boolean).pop() || "").slice(0, 240);
const failed = (what, r) => bad(`${what}: ${lastLine(r.msg) || "LibRaw stopped"}`, 500);

async function open(buffer, name, deps) {
  const d = deps || {};
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw bad("no RAW file arrived");
  if (buffer.length > MAX_RAW) throw bad("the RAW file is too big (400 MB)");
  if (!isRaw(name)) throw bad(`${String(name || "this file")} is not a camera RAW file (${EXT.slice(0, 12).join(", ")} …)`);
  runtime(d);                                               // not installed = the 409 before anything is written
  try { prune(); } catch { /* temp */ }
  const id = crypto.randomBytes(8).toString("hex"), src = path.join(dir(), `${id}.${extOf(name)}`), out = path.join(dir(), `${id}_info.json`);
  fs.writeFileSync(src, buffer);
  const r = await py(d, ["info", src, out, path.join(dir(), `${id}_thumb`)]);
  let info = null; try { info = JSON.parse(fs.readFileSync(out, "utf8")); } catch { info = null; }
  if (r.code !== 0 || !info) { close(id); throw bad(`LibRaw could not read ${name}: ${lastLine(r.msg) || "not a RAW file it knows"}`, 422); }
  return { id, name: String(name), info, thumb: info.thumb ? `/api/imageedit/raw/thumb?id=${id}` : "" };
}
function thumb(id) {
  const f = fileOf(id), base = f.replace(/\.[^.]+$/, "_thumb");
  for (const [e, type] of [[".jpg", "image/jpeg"], [".png", "image/png"]]) if (fs.existsSync(base + e)) return { buffer: fs.readFileSync(base + e), type };
  throw bad("this RAW file has no preview inside", 404);
}
async function develop(id, opts, deps) {
  const d = deps || {}, src = fileOf(id), o = cleanOpts(opts);
  const tag = crypto.randomBytes(4).toString("hex"), oj = path.join(dir(), `${id}_o${tag}.json`), out = path.join(dir(), `${id}_d${tag}.png`);
  fs.writeFileSync(oj, JSON.stringify(o));
  try {
    const r = await py(d, ["develop", src, out, oj]);
    if (r.code !== 0 || !fs.existsSync(out) || !fs.statSync(out).size) throw failed("LibRaw could not develop it", r);
    let meta = {}; try { meta = JSON.parse(lastLine(r.out)); } catch { meta = {}; }
    return { png: fs.readFileSync(out), meta: Object.assign(meta, { opts: o }) };
  } finally { for (const f of [oj, out]) { try { fs.unlinkSync(f); } catch { /* gone */ } } }
}
async function wbPick(id, x, y, deps) {
  const d = deps || {}, src = fileOf(id), out = path.join(dir(), `${id}_wb${crypto.randomBytes(4).toString("hex")}.json`);
  try {
    const r = await py(d, ["wbpick", src, out, String(num(x, 0, 1, 0.5)), String(num(y, 0, 1, 0.5))]);
    let j = null; try { j = JSON.parse(fs.readFileSync(out, "utf8")); } catch { j = null; }
    if (r.code !== 0 || !j) throw failed("LibRaw could not read that spot", r);
    if (!j.ok) throw bad(j.error || "pick a mid grey");
    return { mul: j.mul, kelvin: j.kelvin, tint: j.tint };
  } finally { try { fs.unlinkSync(out); } catch { /* gone */ } }
}

module.exports = { EXT, MAX_RAW, isRaw, cleanOpts, dir, open, thumb, develop, wbPick, close, prune };
