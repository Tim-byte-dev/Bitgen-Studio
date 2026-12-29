// bitGen Studio — lib/pageFilm.js (3.575.0): A FILM OUT OF PICTURES THE PAGE DRAWS (🧩 Photo Mosaic ▸ 🎬 a film of it being made).
// The page sends its pictures one after the other as JPEG; they are put behind each other in one temp file (that is a Motion JPEG stream),
// so a long film never sits in memory, and ffmpeg makes an .mp4 (H.264, yuv420p, +faststart) of it in the project's gallery.
//   start({name, fps, frames}) -> {id} · add(id, buf) -> {n} · finish(id) -> {name, seconds, bytes} · drop(id)
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto"), { spawn } = require("child_process");
const core = require("./core"), IDLE = 20 * 60 * 1000, films = new Map();
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const slug = (s) => String(s || "film").normalize("NFC").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[^\p{L}\p{N}._ -]+/gu, "_").replace(/\s+/g, "_").replace(/^[._]+/, "").slice(0, 60) || "film";
const gone = (f) => { try { fs.rmSync(f, { force: true }); } catch { /* the temp folder is cleared anyway */ } };
function sweep() { for (const [id, f] of films) if (Date.now() - f.at > IDLE) { gone(f.file); films.delete(id); } }
function start(o) {
  sweep(); const id = crypto.randomBytes(8).toString("hex"), dir = path.join(os.tmpdir(), "bitgen-pagefilm"); fs.mkdirSync(dir, { recursive: true });
  const f = { file: path.join(dir, id + ".mjpeg"), name: slug(o && o.name), fps: Math.max(1, Math.min(60, Math.round(Number(o && o.fps) || 30))), n: 0, project: core.getProject(), at: Date.now() };
  fs.writeFileSync(f.file, ""); films.set(id, f); return { id };
}
const get = (id) => { const f = films.get(String(id || "")); if (!f) throw bad("no such film (it was finished, stopped or timed out)", 404); return f; };
function add(id, buf) {
  const f = get(id); if (!Buffer.isBuffer(buf) || buf.length < 100 || buf[0] !== 0xff || buf[1] !== 0xd8) throw bad("a film's picture must be a JPEG");
  fs.appendFileSync(f.file, buf); f.n++; f.at = Date.now(); return { n: f.n };
}
/** pure */
const args = (src, fps, out) => ["-y", "-hide_banner", "-loglevel", "error", "-f", "mjpeg", "-framerate", String(fps), "-i", src, "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format=yuv420p",
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-movflags", "+faststart", out];
async function finish(id) {
  const f = get(id); films.delete(String(id)); if (!f.n) { gone(f.file); throw bad("the film has no pictures"); }
  const dir = path.join(core.projDir(f.project), "output"); fs.mkdirSync(dir, { recursive: true }); let name = f.name + ".mp4"; for (let k = 2; fs.existsSync(path.join(dir, name)); k++) name = `${f.name}_${k}.mp4`;
  const out = path.join(dir, name), r = await new Promise((ok) => { let e = "", p; try { p = spawn(process.env.BITGEN_FFMPEG || "ffmpeg", args(f.file, f.fps, out), { windowsHide: true }); } catch (x) { return ok({ code: -1, e: x.message }); } p.stderr.on("data", (d) => { e = (e + d).slice(-2000); }); p.on("error", (x) => ok({ code: -1, e: x.message })); p.on("close", (code) => ok({ code, e })); });
  gone(f.file); if (r.code !== 0 || !fs.existsSync(out) || !fs.statSync(out).size) { gone(out); throw bad("ffmpeg could not make the film: " + (r.e.trim().split("\n").pop() || "code " + r.code), 500); }
  return { name, seconds: Math.round((f.n / f.fps) * 100) / 100, bytes: fs.statSync(out).size };
}
function drop(id) { const f = films.get(String(id || "")); if (f) { gone(f.file); films.delete(String(id)); } return { ok: true }; }
module.exports = { start, add, finish, drop, args, slug };
