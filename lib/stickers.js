"use strict";
/**
 * stickers.js — 😀 STICKERS, EMOJI AND GIF OVERLAYS (3.29.0, EDITOR-GAP R1.6: "Stickers / emoji / GIF overlay library (local,
 * searchable)").
 *
 * YOUR stickers live in ONE folder for every project: <projects>/Stickers (PNG, JPEG, WebP, SVG, GIF, APNG) - put files there
 * or ⬆ Import them; each can have tags (Stickers/.tags.json) so a search finds it. Deleted ones go to Stickers/.deleted.
 * bitGen's own stickers (static/stickerpack.js) and the emoji (drawn by the computer's own emoji font) are made into PNGs by
 * the page and arrive through still(). Nothing is downloaded - local files only.
 *
 * Putting one on the timeline (use / still) copies it INTO THE PROJECT (Assets, linked into images / video, the way an upload
 * goes) under a name made from its content (stk_<name>_<hash>), so the same sticker twice is one file:
 *   a still (PNG / JPEG / WebP, or a page-made PNG) -> an image -> an image layer clip
 *   an animated GIF / APNG (or animated WebP when ffmpeg can read it) -> a looping transparent VP9 WebM (alpha), `secs`
 *     long -> a video layer clip. The canvas plays it with its transparency and the export reads it through libvpx
 *     (worker.py has_alpha) - so it moves in the preview AND in the movie.
 *
 * Pure (tested): sniff(buf, ext) -> {ok, type, animated, why}, gifFrames(buf), pngSize(buf), animArgs(src, out, o), safeBase,
 * tagsOf(list).
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const core = require("./core");

const EXTS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".apng"];
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_SIDE = 720;            // an animated sticker's longest side (px) once converted
const DEF_SECS = 10, MAX_SECS = 60;
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const num = (v, d, lo, hi) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
function safeBase(s) { return String(s == null ? "" : s).replace(/\.[A-Za-z0-9]{1,5}$/, "").replace(/[^A-Za-z0-9 _-]+/g, "_").replace(/\s+/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "sticker"; }

/* ---------------- what a file is */
/** the frames of a GIF (its image blocks) */
function gifFrames(b) {
  if (!b || b.length < 13 || b.toString("latin1", 0, 3) !== "GIF") return 0;
  let i = 13; const flags = b[10]; if (flags & 0x80) i += 3 * (1 << ((flags & 7) + 1));
  let n = 0;
  const skipSub = () => { while (i < b.length) { const L = b[i++]; if (!L) return; i += L; } };
  while (i < b.length) {
    const t = b[i++];
    if (t === 0x3b) break;                                         // trailer
    if (t === 0x21) { i++; skipSub(); continue; }                  // an extension
    if (t !== 0x2c) break;                                         // not a GIF block: stop
    n++; const lf = b[i + 8]; i += 9; if (lf & 0x80) i += 3 * (1 << ((lf & 7) + 1));
    i++; skipSub();                                                // the LZW code size, then the image data
  }
  return n;
}
/** a PNG's width / height from its header */
function pngSize(b) { return b && b.length > 24 && b.subarray(0, 8).equals(PNG_SIG) ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null; }
/** a file's bytes -> {ok, type (png | apng | jpeg | gif | webp | svg), animated, why} - checked against its extension */
function sniff(b, ext) {
  const e = String(ext || "").toLowerCase();
  if (!Buffer.isBuffer(b) || b.length < 12) return { ok: false, why: "the file is empty or too short" };
  let type = "", animated = false;
  if (b.subarray(0, 8).equals(PNG_SIG)) {
    type = "png";
    for (let i = 8; i + 8 <= b.length;) { const L = b.readUInt32BE(i), t = b.toString("latin1", i + 4, i + 8); if (t === "acTL") { animated = true; type = "apng"; break; } if (t === "IDAT" || t === "IEND") break; i += 12 + L; }
  } else if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) type = "jpeg";
  else if (b.toString("latin1", 0, 6) === "GIF87a" || b.toString("latin1", 0, 6) === "GIF89a") { type = "gif"; animated = gifFrames(b) > 1; }
  else if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") { type = "webp"; animated = b.includes(Buffer.from("ANIM")) && b.includes(Buffer.from("ANMF")); }
  else {
    const head = b.subarray(0, Math.min(b.length, 4096)).toString("utf8").replace(/^﻿/, "").trim();
    if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(head)) type = "svg";
  }
  if (!type) return { ok: false, why: "not a picture bitGen can use as a sticker (PNG, JPEG, WebP, SVG, GIF, APNG)" };
  const want = { ".png": ["png", "apng"], ".apng": ["png", "apng"], ".jpg": ["jpeg"], ".jpeg": ["jpeg"], ".gif": ["gif"], ".webp": ["webp"], ".svg": ["svg"] }[e];
  if (want && !want.includes(type)) return { ok: false, type, why: "the file says " + e + " but it is a " + type.toUpperCase() };
  if (type === "svg") {
    const t = b.toString("utf8");
    if (/<script|\son[a-z]+\s*=|javascript:|<foreignObject/i.test(t)) return { ok: false, type, why: "the SVG has scripts or embedded pages in it - not taken" };
  }
  return { ok: true, type, animated };
}
/** ffmpeg: an animated picture -> a looping transparent VP9 WebM `secs` long, its longest side at most maxSide (pure) */
function animArgs(src, out, o) {
  const x = o || {}, secs = num(x.secs, DEF_SECS, 0.5, MAX_SECS), m = Math.round(num(x.maxSide, MAX_SIDE, 32, 4096));
  return ["-y", "-hide_banner", "-loglevel", "error", "-stream_loop", "-1", "-i", src, "-t", secs.toFixed(2), "-an",
    "-vf", "scale=w='min(iw," + m + ")':h='min(ih," + m + ")':force_original_aspect_ratio=decrease:flags=lanczos,scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=30,format=yuva420p",
    "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "32", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4", "-auto-alt-ref", "0", out];
}
/** tags made safe: up to 20 words, lower case, 30 letters each */
function tagsOf(list) {
  const a = Array.isArray(list) ? list : String(list || "").split(/[,;\n]+/);
  return [...new Set(a.map((t) => String(t).toLowerCase().replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 30)).filter(Boolean))].slice(0, 20);
}

/* ---------------- the folder */
function root(o) { const d = (o && o.root) || path.join(core.PROJECTS_DIR, "Stickers"); fs.mkdirSync(d, { recursive: true }); return d; }
const TAGS = ".tags.json";
function readTags(d) { try { const j = JSON.parse(fs.readFileSync(path.join(d, TAGS), "utf8")); return j && typeof j === "object" ? j : {}; } catch { return {}; } }
function writeTags(d, t) { fs.writeFileSync(path.join(d, TAGS), JSON.stringify(t, null, 1)); }
const kinds = new Map();         // file|mtime -> sniff (a big folder is read once)
function inFolder(d, name) {
  const n = path.basename(String(name || ""));
  if (!n || n.startsWith(".") || !EXTS.includes(path.extname(n).toLowerCase())) throw bad("not a sticker file: " + n);
  const f = path.join(d, n); if (!fs.existsSync(f)) throw bad("no sticker called " + n, 404);
  return f;
}
function itemOf(d, n, tags) {
  const f = path.join(d, n), st = fs.statSync(f), k = f + "|" + st.mtimeMs + "|" + st.size;
  if (!kinds.has(k)) { let s; try { s = sniff(fs.readFileSync(f), path.extname(n)); } catch { s = { ok: false }; } kinds.set(k, s); if (kinds.size > 5000) kinds.clear(); }
  const s = kinds.get(k);
  return { name: n, type: s.type || "", anim: !!s.animated, ok: !!s.ok, size: st.size, mtime: st.mtimeMs, tags: tags[n] || [] };
}
/** every sticker in the folder, newest first -> {dir, items} */
function list(o) {
  const d = root(o), tags = readTags(d);
  const items = fs.readdirSync(d).filter((n) => !n.startsWith(".") && EXTS.includes(path.extname(n).toLowerCase()))
    .map((n) => { try { return itemOf(d, n, tags); } catch { return null; } }).filter((x) => x && x.ok).sort((a, b) => b.mtime - a.mtime);
  return { dir: d, items };
}
function freeName(d, base, ext) { let n = base + ext, k = 2; while (fs.existsSync(path.join(d, n))) n = base + "_" + k++ + ext; return n; }
/** a file into the folder (⬆ Import, ⭐ to My stickers) -> its item */
function importFile(name, buf, o) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw bad("the file is empty");
  if (buf.length > MAX_BYTES) throw bad("the file is over " + (MAX_BYTES >> 20) + " MB - too big for a sticker", 413);
  let ext = path.extname(String(name || "")).toLowerCase();
  const s0 = sniff(buf, EXTS.includes(ext) ? ext : "");
  if (!s0.ok) throw bad(s0.why);
  if (!EXTS.includes(ext)) ext = { png: ".png", apng: ".png", jpeg: ".jpg", gif: ".gif", webp: ".webp", svg: ".svg" }[s0.type];
  const d = root(o), n = freeName(d, safeBase(name), ext);
  fs.writeFileSync(path.join(d, n), buf);
  if (o && o.tags) { const t = readTags(d); t[n] = tagsOf(o.tags); writeTags(d, t); }
  return itemOf(d, n, readTags(d));
}
function setTags(name, tags, o) { const d = root(o); inFolder(d, name); const t = readTags(d), n = path.basename(name); t[n] = tagsOf(tags); if (!t[n].length) delete t[n]; writeTags(d, t); return { name: n, tags: t[n] || [] }; }
function remove(name, o) {
  const d = root(o), f = inFolder(d, name), bin = path.join(d, ".deleted"); fs.mkdirSync(bin, { recursive: true });
  const n = path.basename(f), to = freeName(bin, n.replace(/\.[^.]+$/, ""), path.extname(n));
  fs.renameSync(f, path.join(bin, to));
  const t = readTags(d); if (t[n]) { delete t[n]; writeTags(d, t); }
  return { removed: n, kept_in: bin };
}
function filePath(name, o) { return inFolder(root(o), name); }

/* ---------------- onto the timeline: into the project */
function run(bin, args) {
  return new Promise((resolve) => {
    const { spawn } = require("child_process"); let err = "", p;
    try { p = spawn(bin, args, { windowsHide: true }); } catch (e) { return resolve({ code: -1, err: e.message }); }
    p.stderr.on("data", (x) => { err += x; if (err.length > 8000) err = err.slice(-8000); });
    p.on("error", (e) => resolve({ code: -1, err: e.message })); p.on("close", (code) => resolve({ code, err: err.trim() }));
  });
}
function probe(f) {
  const r = require("child_process").spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", f], { encoding: "utf8" });
  try { const j = JSON.parse(r.stdout || "{}"), s = (j.streams || [])[0] || {}; return { w: +s.width || 0, h: +s.height || 0, dur: +((j.format || {}).duration) || 0 }; } catch { return { w: 0, h: 0, dur: 0 }; }
}
/** a finished file in a temp folder -> the project (Assets + linked into its kind's folder), unless that name is there */
function intoProject(tmpFile, name, kind) {
  const dir = core.pDir(kind), at = path.join(dir, name);
  if (fs.existsSync(at)) { try { fs.unlinkSync(tmpFile); } catch { /* gone */ } return { name, reused: true };
  }
  try { core.ensureProject(core.getProject()); } catch { /* the folders are made below */ }
  const lib = require("./assetLibrary"), r = lib.adoptUpload(lib.forCore(core), tmpFile, name, "p");
  return { name: r.name, reused: false };
}
function tmpOf(name) { const d = fs.mkdtempSync(path.join(os.tmpdir(), "bitgen-stk-")); return { dir: d, file: path.join(d, name) }; }
const hash = (b, extra) => crypto.createHash("sha1").update(b).update(String(extra || "")).digest("hex").slice(0, 10);
/** a PNG the page made (an emoji, a built-in sticker, an SVG drawn) -> an image in the project {kind: "image", name, w, h} */
function still(buf, base) {
  const sz = pngSize(buf); if (!sz) throw bad("that is not a PNG picture");
  if (buf.length > MAX_BYTES) throw bad("the picture is too big", 413);
  const name = "stk_" + safeBase(base) + "_" + hash(buf) + ".png";
  if (fs.existsSync(path.join(core.pDir("images"), name))) return { kind: "image", name, w: sz.w, h: sz.h, reused: true };
  const t = tmpOf(name); fs.writeFileSync(t.file, buf);
  const r = intoProject(t.file, name, "images"); try { fs.rmSync(t.dir, { recursive: true, force: true }); } catch { /* gone */ }
  return { kind: "image", name: r.name, w: sz.w, h: sz.h, reused: r.reused };
}
/** one of YOUR stickers -> into the project: a still as an image, an animated one as a looping transparent WebM `secs` long */
async function use(name, o) {
  const x = o || {}, f = filePath(name, x), b = fs.readFileSync(f), s = sniff(b, path.extname(f));
  if (!s.ok) throw bad(s.why);
  if (s.type === "svg") throw bad("an SVG is drawn by the page (POST /api/stickers/still) - not here");
  if (!s.animated && s.type === "gif") {
    // a one-frame GIF: its picture as a PNG (the project's images take PNG / JPEG / WebP)
    const n = "stk_" + safeBase(path.basename(f)) + "_" + hash(b) + ".png", have = path.join(core.pDir("images"), n);
    if (fs.existsSync(have)) { const p = probe(have); return { kind: "image", name: n, w: p.w, h: p.h, reused: true }; }
    const t = tmpOf(n), r = await run(x.ffmpeg || "ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", f, "-frames:v", "1", "-pix_fmt", "rgba", t.file]);
    if (r.code !== 0 || !fs.existsSync(t.file)) { try { fs.rmSync(t.dir, { recursive: true, force: true }); } catch { /* gone */ } throw bad("the GIF could not be read (" + (r.err || "ffmpeg exited " + r.code).split("\n").pop() + ")"); }
    const p = probe(t.file), rr = intoProject(t.file, n, "images"); try { fs.rmSync(t.dir, { recursive: true, force: true }); } catch { /* gone */ }
    return { kind: "image", name: rr.name, w: p.w, h: p.h, reused: rr.reused };
  }
  if (!s.animated) {
    const ext = s.type === "jpeg" ? ".jpg" : s.type === "apng" ? ".png" : "." + s.type;
    const n = "stk_" + safeBase(path.basename(f)) + "_" + hash(b) + ext;
    if (fs.existsSync(path.join(core.pDir("images"), n))) { const p = probe(path.join(core.pDir("images"), n)); return { kind: "image", name: n, w: p.w, h: p.h, reused: true }; }
    const t = tmpOf(n); fs.copyFileSync(f, t.file); const p = probe(t.file);
    const r = intoProject(t.file, n, "images"); try { fs.rmSync(t.dir, { recursive: true, force: true }); } catch { /* gone */ }
    return { kind: "image", name: r.name, w: p.w, h: p.h, reused: r.reused };
  }
  const secs = num(x.secs, DEF_SECS, 0.5, MAX_SECS);
  const n = "stk_" + safeBase(path.basename(f)) + "_" + hash(b, secs) + ".webm";
  const have = path.join(core.pDir("video"), n);
  if (fs.existsSync(have)) { const p = probe(have); return { kind: "video", name: n, dur: p.dur || secs, w: p.w, h: p.h, reused: true }; }
  const t = tmpOf(n), r = await run(x.ffmpeg || "ffmpeg", animArgs(f, t.file, { secs, maxSide: x.maxSide }));
  const okFile = r.code === 0 && fs.existsSync(t.file) && fs.statSync(t.file).size > 200;
  if (!okFile) {
    try { fs.rmSync(t.dir, { recursive: true, force: true }); } catch { /* gone */ }
    const why = (r.err || "ffmpeg exited " + r.code).split("\n").slice(-2).join(" ");
    throw bad(s.type === "webp" ? "this animated WebP cannot be read by this computer's ffmpeg (animated WebP needs ffmpeg 8 or newer) - save it as a GIF or APNG and import that (" + why + ")"
      : "the animation could not be converted (" + why + ")");
  }
  const p = probe(t.file), rr = intoProject(t.file, n, "video"); try { fs.rmSync(t.dir, { recursive: true, force: true }); } catch { /* gone */ }
  return { kind: "video", name: rr.name, dur: p.dur || secs, w: p.w, h: p.h, reused: rr.reused };
}

module.exports = { intoProject, EXTS, MAX_BYTES, MAX_SIDE, DEF_SECS, MAX_SECS, safeBase, gifFrames, pngSize, sniff, animArgs, tagsOf,
                   root, list, importFile, setTags, remove, filePath, still, use };
