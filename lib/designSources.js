// bitGen Studio — lib/designSources.js (3.457.0): 🌐 PICTURES AND VIDEOS FROM A SITE FOR THE DESIGNER. Tim: "ask him to scrape the web from a
// site we choose, identify the images with the vision model if the assigned llm is not capable, and produce more work based on their
// original theme".
// gather(core, {site}) reads the site's page (and a few more pages of the SAME site that look like galleries / work / about), takes its
// pictures (full-size ones, no icons / logos / tracking pixels - lib/webTools.js galleryPics) and its videos (each video's frame at 1 s is
// its picture), downloads them into the project (projects/<p>/designs/sources/<host>/), has each one LOOKED AT (lib/captioner.js describe:
// the chat model itself when it sees pictures, else the vision model - so a model that cannot see is never asked to), works out the site's
// palette from the pictures themselves (ffmpeg, 8 × 8 samples), and keeps it all as a theme (lib/designTheme.js) the designer uses.
// Only the site Tim names: never another site, robots.txt honoured, public addresses only (webTools.checkUrl), sizes capped.
//   robotsAllows(txt, pathname) (pure)   palette(pixels) (pure)   pagesWorthReading(links, host, max) (pure)
//   gather(core, {site, pictures?, videos?, pages?, project?, fresh?}) -> {ok, site, host, title, about, pictures: [{id, src, file, url, desc, video?}], palette, notes}
//   fileOf(core, rel, project) -> the absolute file for /api/design/source (inside the project's designs folder only) | ""
"use strict";
const fs = require("fs"), path = require("path"), { execFile } = require("child_process");

const HOOK = { read: null, download: null, describe: null, robots: null, pixels: null, frame: null };   // tests
const FRESH_MS = 24 * 3600 * 1000;
const DESCRIBE = "You are helping a graphic designer. In 2-3 short sentences say what this picture shows, its 3 main colours by name, its style and mood "
  + "(photo, illustration, painting, flat graphic …), and whether it would work as a full background or as a feature picture. Mention any words written in it.";

/** robots.txt: may "*" (or bitGen) read this path? (pure) - the longest matching rule wins, Allow beats Disallow on a tie */
function robotsAllows(txt, pathname) {
  const lines = String(txt || "").split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim()).filter(Boolean);
  const groups = []; let cur = null, lastUA = false;
  for (const l of lines) {
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(l); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!lastUA || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastUA = true; continue; }
    lastUA = false;
    if (cur && (k === "allow" || k === "disallow")) cur.rules.push({ allow: k === "allow", path: v });
  }
  const g = groups.find((x) => x.agents.some((a) => /bitgen/.test(a))) || groups.find((x) => x.agents.includes("*"));
  if (!g) return true;
  const p = String(pathname || "/"); let best = null;
  for (const r of g.rules) {
    if (!r.path) continue;
    const re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(p) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return !best || best.allow;
}
/** the site's palette from its pictures' samples ([[r,g,b] …]) - the most common colours, each clearly different (pure) */
function palette(pixels, max) {
  const B = new Map();
  for (const p of pixels || []) {
    if (!p || p.length < 3) continue;
    const k = (p[0] >> 5) + "," + (p[1] >> 5) + "," + (p[2] >> 5), b = B.get(k) || { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += p[0]; b.g += p[1]; b.b += p[2]; B.set(k, b);
  }
  const hex = (b) => "#" + [b.r, b.g, b.b].map((v) => Math.round(v / b.n).toString(16).padStart(2, "0")).join("");
  const out = [];
  for (const b of [...B.values()].sort((x, y) => y.n - x.n)) {
    const c = [b.r / b.n, b.g / b.n, b.b / b.n];
    if (out.every((o) => Math.hypot(o.c[0] - c[0], o.c[1] - c[1], o.c[2] - c[2]) > 70)) out.push({ c, h: hex(b) });
    if (out.length >= (max || 5)) break;
  }
  return out.map((o) => o.h);
}
/** more pages of the same site worth reading for pictures (galleries, work, shop, about …) (pure) */
const GOOD = /\b(gallery|galleries|portfolio|work|works|projects?|artists?|artworks?|art|shop|store|products?|collections?|about|news|blog|events?|videos?|media)\b/i;
function pagesWorthReading(links, host, max) {
  const seen = new Set(), out = [];
  for (const l of links || []) {
    let u; try { u = new URL(l.url); } catch (e) { continue; }
    if (u.hostname.replace(/^www\./, "") !== host || /\.(pdf|zip|jpe?g|png|gif|webp|mp4|webm|mp3)$/i.test(u.pathname) || /(login|logout|sign-?in|sign-?up|register|cart|checkout|account|admin|wp-admin|privacy|terms)/i.test(u.pathname)) continue;
    const key = u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, ""); if (seen.has(key)) continue; seen.add(key);
    out.push({ url: u.href, score: (GOOD.test(l.text || "") ? 2 : 0) + (GOOD.test(u.pathname) ? 2 : 0) - u.pathname.split("/").length * 0.1 });
  }
  return out.sort((a, b) => b.score - a.score).filter((x) => x.score > 0).slice(0, max || 2).map((x) => x.url);
}

/* ---- ffmpeg: a few samples of a picture, a video's frame */
function pixelsOf(file) {
  if (HOOK.pixels) return Promise.resolve(HOOK.pixels(file));
  return new Promise((ok) => execFile(process.env.BITGEN_FFMPEG || "ffmpeg", ["-v", "error", "-i", file, "-vf", "scale=8:8", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"],
    { encoding: "buffer", maxBuffer: 1 << 20, timeout: 30000 }, (err, out) => {
      if (err || !out || out.length < 3) return ok([]);
      const px = []; for (let i = 0; i + 2 < out.length; i += 3) px.push([out[i], out[i + 1], out[i + 2]]); ok(px);
    }));
}
function frameOf(video, out) {
  if (HOOK.frame) return Promise.resolve(HOOK.frame(video, out));
  const run = (args) => new Promise((ok) => execFile(process.env.BITGEN_FFMPEG || "ffmpeg", args, { timeout: 60000 }, (err) => ok(!err && fs.existsSync(out))));
  return run(["-y", "-v", "error", "-ss", "1", "-i", video, "-frames:v", "1", "-q:v", "3", out]).then((ok) => ok || run(["-y", "-v", "error", "-i", video, "-frames:v", "1", "-q:v", "3", out]));
}

function folder(core, host, project) { return path.join(require("./designTheme").dir(core, project), "sources", host.replace(/[^a-z0-9.-]+/gi, "_")); }
function srcOf(rel) { return "/api/design/source?f=" + encodeURIComponent(rel.split(path.sep).join("/")); }
/** the absolute file for /api/design/source - inside the project's designs folder only (pure path check + exists) */
function fileOf(core, rel, project) {
  const base = path.resolve(require("./designTheme").dir(core, project)), r = String(rel || "").replace(/\\/g, "/");
  if (!r || /(^|\/)\.\.(\/|$)/.test(r) || path.isAbsolute(r)) return "";
  const f = path.resolve(base, r);
  if (!f.startsWith(base + path.sep) || !/\.(png|jpe?g|webp|gif|avif|bmp|mp4|webm|mov|m4v)$/i.test(f)) return "";
  try { return fs.statSync(f).isFile() ? f : ""; } catch (e) { return ""; }
}

async function robotsOk(site) {
  const u = new URL(site);
  let txt = "";
  try {
    if (HOOK.robots) txt = String(await HOOK.robots(u.origin) || "");
    else { const r = await require("./webTools").safeGet(u.origin + "/robots.txt", null, require("./webTools").PAGE_HEADERS); if (r && r.status >= 200 && r.status < 300) txt = r.body.toString("utf8").slice(0, 200000); }
  } catch (e) { txt = ""; }   // no robots.txt = nothing forbidden
  return robotsAllows(txt, u.pathname || "/");
}

/** 🌐 gather a site's pictures and videos for the designer */
async function gather(core, o) {
  const x = o || {}, W = require("./webTools"), DT = require("./designTheme");
  let site = String(x.site || x.url || "").trim();
  if (!site) return { ok: false, error: "say which site to take the pictures from (its address)" };
  if (!/^https?:\/\//i.test(site)) site = "https://" + site;
  let u; try { u = W.checkUrl(site); } catch (e) { return { ok: false, error: e.message }; }
  const host = u.hostname.replace(/^www\./, "");
  if (!x.fresh) {
    const had = DT.list(core, x.project).find((t) => t.source === "site" && t.host === host);
    if (had && Date.now() - had.at < FRESH_MS && (had.pictures || []).length) return Object.assign({ ok: true, cached: true, notes: ["gathered from " + host + " earlier today - the same pictures"] }, had, { pictures: DT.picturesOf(had) });
  }
  if (!(await robotsOk(u.href))) return { ok: false, error: `${host}'s robots.txt asks programs not to read that page - pick another page of the site, or save the pictures yourself and give them to me` };
  const notes = [], maxPics = Math.max(1, Math.min(30, +x.pictures || 12)), maxVids = Math.max(0, Math.min(4, x.videos == null ? 2 : +x.videos)), maxPages = Math.max(1, Math.min(5, +x.pages || 3));
  const read = HOOK.read || ((url) => W.read(url));
  const first = await read(u.href);
  const pages = [first], media = (first.media || []).slice();
  for (const more of pagesWorthReading(first.links, host, maxPages - 1)) {
    if (!(await robotsOk(more))) continue;
    try { const pg = await read(more); pages.push(pg); for (const m of pg.media || []) if (!media.some((y) => y.url === m.url)) media.push(m); } catch (e) { notes.push("could not read " + more + ": " + e.message); }
  }
  const onSite = (m) => { try { const h = new URL(m.url).hostname.replace(/^www\./, ""); return h === host || h.endsWith("." + host) || /(?:^|\.)(?:cdn|img|images|static|media|assets|files)\b/.test(h); } catch (e) { return false; } };
  const picUrls = W.galleryPics(media.filter(onSite), maxPics * 2);
  const vidUrls = [...new Set(media.filter((m) => m.kind === "video" && onSite(m) && /^https?:/i.test(m.url)).map((m) => m.url))].slice(0, maxVids);
  const altOf = new Map(media.map((m) => [m.url, m.alt || ""]));
  const dir0 = folder(core, host, x.project);
  try { fs.rmSync(dir0, { recursive: true, force: true }); } catch (e) { /* fresh */ }
  fs.mkdirSync(dir0, { recursive: true });
  const dl = HOOK.download || ((url, d, oo) => W.download(url, d, oo));
  const items = [];
  for (const url of picUrls) {
    if (items.length >= maxPics) break;
    try {
      const r = await dl(url, dir0, { referer: u.href, max: 25 * 1024 * 1024 });
      if (r.kind !== "image") { try { fs.unlinkSync(r.file); } catch (e) { /* gone */ } continue; }
      if (fs.statSync(r.file).size < 6 * 1024) { fs.unlinkSync(r.file); continue; }   // a small graphic, not a picture worth designing with
      items.push({ file: r.file, url, alt: altOf.get(url) || "" });
    } catch (e) { notes.push("a picture was not downloaded (" + String(e.message || e).slice(0, 80) + ")"); }
  }
  for (const url of vidUrls) {
    try {
      const r = await dl(url, dir0, { referer: u.href, max: 120 * 1024 * 1024 });
      if (r.kind !== "video") { try { fs.unlinkSync(r.file); } catch (e) { /* gone */ } continue; }
      const fr = r.file.replace(/\.[a-z0-9]+$/i, "") + " - frame.jpg";
      if (await frameOf(r.file, fr)) items.push({ file: fr, url, video: path.basename(r.file), alt: altOf.get(url) || "" });
      else notes.push("the video " + path.basename(r.file) + " is downloaded, but its frame could not be read");
    } catch (e) { notes.push("a video was not downloaded (" + String(e.message || e).slice(0, 80) + ")"); }
  }
  if (!items.length) return { ok: false, error: `no pictures or videos were found on ${host} (${pages.length} page${pages.length > 1 ? "s" : ""} read) - the site may draw them with scripts; try its gallery page's own address` };
  // 👁 looked at: the chat model itself when it sees pictures, else the vision model (lib/captioner.js) - never a model that cannot see
  let descs = [];
  try {
    const describe = HOOK.describe || ((files) => require("./captioner").describe(core, files));
    descs = await describe(items.map((it) => ({ path: it.file, mimetype: /\.png$/i.test(it.file) ? "image/png" : /\.webp$/i.test(it.file) ? "image/webp" : "image/jpeg", prompt: DESCRIBE, max_tokens: 220, originalname: path.basename(it.file) })));
  } catch (e) { notes.push("the pictures were not looked at (" + String(e.message || e).slice(0, 160) + ") - they are described by their names only"); }
  const px = [];
  for (const it of items) px.push(...(await pixelsOf(it.file)));
  const base = DT.dir(core, x.project);
  const pictures = items.map((it, i) => Object.assign({ id: "p" + (i + 1), src: srcOf(path.relative(base, it.file)), file: path.relative(base, it.file).split(path.sep).join("/"), url: it.url,
    desc: String(descs[i] || "").trim() && !/returned nothing/.test(descs[i]) ? String(descs[i]).trim().slice(0, 600) : (it.alt || path.basename(it.file).replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ")) }, it.video ? { video: it.video } : {}));
  const about = (first.title ? first.title + " - " : "") + String(first.text || "").replace(/\s+/g, " ").slice(0, 400);
  const theme = { id: "s" + Date.now().toString(36), at: Date.now(), source: "site", kind: "", title: first.title || host, site: u.href, host, about, palette: palette(px, 5), fonts: [], layout: "",
    background: { prompt: "", gradient: null, src: "" }, pictures: pictures.map((p) => ({ src: p.src, file: p.file, url: p.url, desc: p.desc, video: p.video })) };
  DT.save(core, theme, x.project);
  try { fs.writeFileSync(path.join(dir0, "gathered.json"), JSON.stringify(Object.assign({}, theme, { pages: pages.map((p) => p.url) }), null, 1)); } catch (e) { /* the theme is saved */ }
  return { ok: true, site: u.href, host, title: theme.title, about, pages: pages.map((p) => p.url), palette: theme.palette, pictures, videos: pictures.filter((p) => p.video).length, notes };
}

module.exports = { HOOK, DESCRIBE, FRESH_MS, robotsAllows, palette, pagesWorthReading, gather, fileOf, srcOf, folder, pixelsOf, frameOf };
