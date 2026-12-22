// bitGen Studio — lib/placePano.js (3.502.0): 🌐 A 360° PICTURE FOR A 🌍 PLACE.
//
// Tim (22 Dec, asked how the board's 360° Locations and the 🌍 library should meet): "give user option for 360 pic". A part of a 🌍
// location (Kevins house - Kitchen) can have a 360° picture (an equirectangular pano - PNG / JPG / WebP, or EXR / HDR converted ONCE into an
// 8-bit PNG by the board's own tone map, lib/environments.js convertHdrPano), and a CAMERA (yaw / pitch / horizontal fov - the 360 viewer's
// conventions, the same ones the board's 360° Locations use: yaw 0 / pitch 0 = the middle of the pano, + yaw right, + pitch up). The pano is
// never sent to a model as it is (a sphere unrolled); what rides a scene set there is the VIEW through that camera - ffmpeg v360, the board's
// own viewFilter - cached until the pano or the camera changes. ☐ "use" off = the part's ordinary pictures again.
//   sub.pano = {file: "360.png", yaw, pitch, fov, use: true, added, stamp}     (in the location's location.json, beside the part's media)
//   set(t, src, original)       a pano in (an HDR converted) -> sub.pano        t = {loc, sub}
//   fromOutput(t, name, core)   a picture already made (the gallery's outputs) as the pano
//   camera(t, {yaw, pitch, fov, use})   -> sub.pano (clamped: pitch -90..90, fov 30..140, yaw -180..180)
//   remove(t)                   its files go, sub.pano gone
//   view(t, size, o)            -> {ok, view (the projected PNG), cached} | {error} - never throws; o.run = the ffmpeg runner (tests)
//   panoPath(t) / viewPath(t)
//   cameraOf(p) (pure)          the clamped camera
// Routes: routes/placePano.js. A scene set in that part takes the view as its 🌍 picture (lib/scenePlace.js pick).
"use strict";
const fs = require("fs");
const path = require("path");

const E = () => require("./envLibrary");
const ENV = () => require("./environments");
const IMG = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

/** the camera kept, clamped (pure) */
function cameraOf(p) {
  const x = p || {};
  let yaw = num(x.yaw, 0); yaw = ((yaw + 180) % 360 + 360) % 360 - 180;
  return { yaw: Math.round(yaw * 10) / 10, pitch: Math.max(-90, Math.min(90, Math.round(num(x.pitch, 0) * 10) / 10)), fov: Math.max(30, Math.min(140, Math.round(num(x.fov, 90)))) };
}
/** the part (owner) of t = {loc, sub} */
function partOf(t) {
  const l = E().locById(t && t.loc); if (!l) throw bad("no such location", 404);
  const s = (l.subs || []).find((e) => e.id === String((t && t.sub) || "")); if (!s) throw bad("no such part of " + l.name, 404);
  return { l, s, dir: path.join(l.dir, E().safe(s.name)) };
}
const save = (l) => { const { dir, ...j } = l; const f = path.join(dir, "location.json"); fs.writeFileSync(f + ".tmp", JSON.stringify(j, null, 1)); fs.renameSync(f + ".tmp", f); };
function panoPath(t) { try { const { s, dir } = partOf(t); return s.pano && s.pano.file ? path.join(dir, path.basename(s.pano.file)) : ""; } catch (e) { return ""; } }
function viewPath(t) { try { const { dir } = partOf(t); return path.join(dir, "360_view.png"); } catch (e) { return ""; } }

/** a pano in: PNG / JPG / WebP copied, EXR / HDR tone-mapped once into 360.png; the old one goes only when the new one is in */
function set(t, src, original) {
  const { l, s, dir } = partOf(t);
  if (!src || !fs.existsSync(src)) throw bad("no file came");
  const ext = path.extname(String(original || src)).toLowerCase();
  const hdr = ENV().HDR_EXT.has(ext);
  if (!IMG.has(ext) && !hdr) throw bad("a 360° picture: PNG, JPG, WebP, or EXR / HDR (converted once)");
  fs.mkdirSync(dir, { recursive: true });
  const name = "360" + (hdr ? ".png" : ext === ".jpeg" ? ".jpg" : ext), tmp = path.join(dir, ".360-new" + path.extname(name));
  if (hdr) { const c = ENV().convertHdrPano(src, tmp); if (c && c.error) throw bad(c.error); }
  else fs.copyFileSync(src, tmp);
  for (const f of fs.readdirSync(dir)) if (/^360(_view)?\.(png|jpe?g|webp)$/i.test(f)) fs.rmSync(path.join(dir, f), { force: true });
  fs.renameSync(tmp, path.join(dir, name));
  const keep = s.pano ? cameraOf(s.pano) : cameraOf({});
  s.pano = Object.assign(keep, { file: name, use: s.pano ? s.pano.use !== false : true, added: new Date().toISOString().slice(0, 10), from: path.basename(String(original || "")).slice(0, 80), converted: hdr || undefined });
  save(l);
  return s.pano;
}
/** a picture already made (outputs/<name>) as the pano */
function fromOutput(t, name, core) {
  const n = path.basename(String(name || ""));
  if (!n || n !== String(name || "")) throw bad("an outputs file name");
  const C = core || require("./core"), src = path.join(C.OUTPUT_DIR, n);
  if (!fs.existsSync(src)) throw bad("no such picture: " + n, 404);
  return set(t, src, n);
}
function camera(t, x) {
  const { l, s } = partOf(t);
  if (!s.pano) throw bad(s.name + " has no 360° picture yet", 404);
  const c = cameraOf(Object.assign({}, s.pano, x || {}));
  Object.assign(s.pano, c);
  if (x && x.use != null) s.pano.use = x.use === true || x.use === "1" || x.use === 1;
  save(l);
  return s.pano;
}
function remove(t) {
  const { l, s, dir } = partOf(t);
  try { for (const f of fs.readdirSync(dir)) if (/^360(_view)?\.(png|jpe?g|webp)$/i.test(f)) fs.rmSync(path.join(dir, f), { force: true }); } catch (e) { /* none */ }
  delete s.pano; save(l);
  return { ok: true };
}
/** the view through its camera (cached: the pano's time + the camera + the size) */
function view(t, size, o) {
  try {
    const { l, s, dir } = partOf(t);
    if (!s.pano || !s.pano.file) return { error: s.name + " has no 360° picture" };
    const pano = path.join(dir, path.basename(s.pano.file)); if (!fs.existsSync(pano)) return { error: "its 360° picture is gone" };
    const w = Math.max(64, Math.round(num(size && size.width, 832))), h = Math.max(64, Math.round(num(size && size.height, 480)));
    const c = cameraOf(s.pano), out = path.join(dir, "360_view.png");
    const stamp = [s.pano.file, fs.statSync(pano).mtimeMs, c.yaw, c.pitch, c.fov, w, h].join("|");
    if (s.pano.stamp === stamp && fs.existsSync(out)) return { ok: true, view: out, cached: true, camera: c };
    const run = (o && o.run) || ((args) => require("child_process").spawnSync("ffmpeg", args));
    const r = run(["-y", "-loglevel", "error", "-i", pano, "-vf", ENV().viewFilter(c, w, h), "-frames:v", "1", out]);
    if (!r || r.status !== 0 || !fs.existsSync(out)) return { error: "ffmpeg v360 failed: " + String((r && r.stderr) || "").slice(0, 200) };
    s.pano.stamp = stamp; save(l);
    return { ok: true, view: out, camera: c };
  } catch (e) { return { error: e.message || String(e) }; }
}
module.exports = { cameraOf, set, fromOutput, camera, remove, view, panoPath, viewPath, partOf };
