// lib/characterAlbum.js - 3.438.0 📔 A CHARACTER'S ALBUM (Tim, 17 Dec: "the pictures and videos that are taken with the character are saved in
// the characters media/pictures or media/videos folder. if i say lets look at you album or photos, bring up a dialog with photos displayed
// like a photo album, all pictures can be make full screen onclick and return on click").
//
//   characters/<name>/media/pictures/  every 🤳 / 📷 (and a 🎥 / 📹's photo) - copied from the project's output when it is done
//   characters/<name>/media/videos/    every 🎥 / 📹
//   characters/<name>/media/album.json {items: [{file, kind: picture|video, shot, at, say, prompt, from}]} - oldest first
//
//   add(name, output, o)      a finished render into the album (once per output) -> the item
//   list(name)                the items, newest first, each with its url (GET /api/characters/album/<name>/file/<kind>/<file>)
//   filePath(name, kind, f)   a file of the album (served by routes/characterAlbum.js)
//   wants(text)               does Tim ask to look at its album / photos / pictures / videos? (pure)
//   block(name)               what the character is told while Tim looks ("he is looking through your album now - N photos …")
// The talk (lib/characterMind.js) answers with album: {name, pictures, videos} and the page opens the album (static/charalbum.js).
"use strict";
const fs = require("fs");
const path = require("path");

const PIC = /\.(png|jpe?g|webp|gif)$/i, VID = /\.(mp4|webm|mov|mkv)$/i;
const C = () => require("./characters");
const SHOTS = { selfie: "🤳 selfie", photo: "📷 your photo", "video-selfie": "🎥 video selfie", video: "📹 your video", frame: "🎥 the video's photo" };

function mediaDir(name, project) { return path.join(C().charDir(name, project), "media"); }
function indexOf(name, project) {
  try { const j = JSON.parse(fs.readFileSync(path.join(mediaDir(name, project), "album.json"), "utf8")); return Array.isArray(j.items) ? j : { items: [] }; } catch (e) { return { items: [] }; }
}
function saveIndex(name, project, j) {
  const d = mediaDir(name, project); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, "album.json"); fs.writeFileSync(f + ".part", JSON.stringify(j, null, 1)); fs.renameSync(f + ".part", f);
}
/** "2026-12-17_143005" (local time) (pure) */
function stamp(d) { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; }

/** a finished render into its album: pictures -> media/pictures, videos -> media/videos (the same output once) */
function add(name, output, o) {
  const x = o || {}, p = C().readProfile(name, x.project);
  if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const base = path.basename(String(output || ""));
  const kind = PIC.test(base) ? "picture" : VID.test(base) ? "video" : "";
  if (!kind) throw Object.assign(new Error("not a picture or a video: " + base), { status: 400 });
  const j = indexOf(p.name, x.project), had = j.items.find((it) => it.from === base);
  if (had) return { ok: true, name: p.name, item: had, already: true };
  const src = x.src || require("./characterPortrait").findOutput(base, x.core || require("./core"));
  if (!src || !fs.existsSync(src)) throw Object.assign(new Error(base + " is not in the project's output"), { status: 404 });
  const at = x.at ? new Date(x.at) : new Date(), shot = SHOTS[x.shot] ? x.shot : kind === "video" ? "video-selfie" : "selfie";
  const sub = kind === "video" ? "videos" : "pictures", dir = path.join(mediaDir(p.name, x.project), sub);
  fs.mkdirSync(dir, { recursive: true });
  let file = `${stamp(at)}_${shot}${path.extname(base).toLowerCase()}`, n = 2;
  while (fs.existsSync(path.join(dir, file))) file = `${stamp(at)}_${shot}_${n++}${path.extname(base).toLowerCase()}`;
  fs.copyFileSync(src, path.join(dir, file));
  const item = { file, kind, shot, at: at.getTime(), say: String(x.say || "").slice(0, 300), prompt: String(x.prompt || "").slice(0, 600), from: base };
  j.items.push(item); saveIndex(p.name, x.project, j);
  // 3.450.0 (Tim: "use all the pictures … that are created for that character to add to the dataset, use the prompt as the initial
  // description"): a picture joins its dataset too, its prompt as the caption (lib/characterDatasetAuto.js - off in 🎨 Their model)
  let dataset = null; try { const DA = require("./characterDatasetAuto"); dataset = kind === "picture" ? DA.add(p.name, src, x.prompt, { project: x.project, at }) : DA.addVideo(p.name, src, x.prompt, { project: x.project, at }); } catch (e) { dataset = null; }   // 3.451.3: + a still of a video
  return { ok: true, name: p.name, item, dataset: dataset || undefined };
}
/** the album, newest first - only what is still on disk; files put in the folders by hand are shown too */
function list(name, project) {
  const p = C().readProfile(name, project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const j = indexOf(p.name, project), md = mediaDir(p.name, project), out = [], known = new Set();
  for (const it of j.items) {
    const f = path.join(md, it.kind === "video" ? "videos" : "pictures", it.file);
    if (!fs.existsSync(f)) continue;
    known.add(it.kind + "/" + it.file); out.push(Object.assign({}, it, { label: SHOTS[it.shot] || "" }));
  }
  for (const [sub, kind, re] of [["pictures", "picture", PIC], ["videos", "video", VID]]) {
    let fl = []; try { fl = fs.readdirSync(path.join(md, sub)); } catch (e) { fl = []; }
    for (const f of fl) if (re.test(f) && !known.has(kind + "/" + f)) { let at = 0; try { at = fs.statSync(path.join(md, sub, f)).mtimeMs; } catch (e) { at = 0; } out.push({ file: f, kind, shot: "", at, say: "", prompt: "", label: "" }); }
  }
  out.sort((a, b) => b.at - a.at);
  const enc = encodeURIComponent;
  for (const it of out) it.url = `/api/characters/album/${enc(p.name)}/file/${it.kind === "video" ? "videos" : "pictures"}/${enc(it.file)}` + (project ? "?project=" + enc(project) : "");
  return { ok: true, name: p.name, speaks: (p.bitgen && p.bitgen.speaksAs) || p.name, items: out, pictures: out.filter((i) => i.kind === "picture").length, videos: out.filter((i) => i.kind === "video").length };
}
function filePath(name, sub, file, project) {
  if (!/^(pictures|videos)$/.test(String(sub))) return "";
  const f = path.join(mediaDir(name, project), sub, path.basename(String(file || "")));
  return fs.existsSync(f) ? f : "";
}

/** "let's look at your album", "show me your photos", "can I see your pictures?" (pure) */
const ASK = /\b(?:(?:look(?:ing)?|see|show|browse|flick|go)\b[^.?!\n]{0,40}?\b(?:your|you|ya|ur|the)\b[^.?!\n]{0,12}?\b(?:photo\s*album|album|photos|pictures|pics|selfies|videos)\b|(?:your|you|ur)\s+(?:photo\s*)?album\b)/i;
function wants(text) { return ASK.test(String(text || "")); }

/** what the character is told while Tim looks at its album */
function block(name, project) {
  let L; try { L = list(name, project); } catch (e) { return ""; }
  if (!L.items.length) return "ALBUM: Tim wants to look at your photo album, but it is empty - you have no photos or videos yet. Say so naturally; he can ask you for a selfie (🤳) any time.";
  const D = require("./timeSense"), newest = L.items[0], says = L.items.filter((i) => i.say).slice(0, 5).map((i) => `- ${D.ago(new Date(i.at), new Date())}: ${i.label || i.kind} - you said "${i.say}"`);
  return `ALBUM: Tim is looking through your photo album right now - it is open on his screen: ${L.pictures} photo${L.pictures === 1 ? "" : "s"} and ${L.videos} video${L.videos === 1 ? "" : "s"}, `
    + `the newest from ${D.ago(new Date(newest.at), new Date())}. React naturally, as yourself, in a line or two (a memory, a favourite) - do not describe every picture.`
    + (says.length ? "\nThe latest, with what you said when you sent them:\n" + says.join("\n") : "");
}

module.exports = { SHOTS, mediaDir, stamp, add, list, filePath, wants, block };
