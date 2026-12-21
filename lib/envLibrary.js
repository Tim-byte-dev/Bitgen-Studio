// bitGen Studio — lib/envLibrary.js (3.462.0, folders 3.463.0): 🌍 ENVIRONMENTS - locations with sub-locations, and the assets in them.
// Tim (19 Dec, verbatim): "we will keep images and videos for each location in their own location folder in root/environments/location
// name. the assets will go into a folder called root/assets/asset class (asset class will be the type of asset, furniture, kitchen,
// bathroom, consumables, lounge etc. when the location pictures are built the assets will be added to them so their won't be a need for as
// many asset pictures in references. the location will have a description and id. (kevins house) kevins house will have sub locations,
// lounge, bedroom, office, kitchen, backyard, front yard, front of house, rear of house etc, add those as fields to add pictures easily -
// then add a create dataset button from the images, each field can add more pictures with description (kevins house - kitchen - fridge
// doors open)" + "it would be good if bitgen could compose them from the reference images. creating the dataset will just be a folder with
// the relevant pictures/videos, we will use ai toolkit for now to make the loras".
// (Not lib/environments.js - that is the StoryBoard's 360° Locations, per project.)
//
//   core.BASE/environments/<Location>/location.json  {id, name, kind, description, subs: [{id, name, description, assets: [asset ids],
//                                                     media: [{file, desc, type: image|video, built, from: [asset ids], added}]}]}
//   core.BASE/environments/<Location>/<Sub>/<file>   its pictures and videos;   …/<Location>/dataset/  "🗂 Create dataset" (+ .txt captions)
//   core.BASE/assets/<Class>/<Asset>/asset.json      {id, name, cls, description, media: [{file, desc, type, added}]}   + its pictures
// Folders carry the readable name (Windows-safe); the id in the JSON is what everything points to, so a rename only moves the folder.
// MOVABLE classes (animals, vehicles, people, consumables) are never built into a location picture - they join a shot only when in view.
// A character's home can BE a location (profile.home_location = its id): "home" and its rooms are that location and its sub-locations.
"use strict";
const fs = require("fs"), path = require("path");

const KINDS = ["house", "apartment", "restaurant", "cafe", "bar", "shop", "office", "farm", "park", "beach", "street", "other"];
const SUBS = {
  house: ["Front of house", "Front yard", "Lounge", "Kitchen", "Bedroom", "Bathroom", "Office", "Backyard", "Rear of house"],
  apartment: ["Building entrance", "Lounge", "Kitchen", "Bedroom", "Bathroom", "Balcony"],
  restaurant: ["Entrance", "Dining room", "Bar", "Kitchen", "Restrooms"], cafe: ["Front", "Counter", "Seating"], bar: ["Entrance", "Bar", "Lounge", "Restrooms"],
  shop: ["Shopfront", "Inside", "Counter"], office: ["Reception", "Open office", "Meeting room", "Kitchen"],
  farm: ["Farmhouse", "Yard", "Barn", "Paddock", "Stables"], park: ["Entrance", "Lawn", "Paths", "Pond"], beach: ["Shore", "Boardwalk", "Car park"],
  street: ["Street"], other: ["Overview"],
};
const CLASSES = ["furniture", "kitchen", "bathroom", "bedroom", "lounge", "office", "garden", "appliances", "electronics", "decor", "consumables", "animals", "vehicles", "people", "other"];
const MOVABLE = new Set(["animals", "vehicles", "people", "consumables"]);
const IMG = /\.(png|jpe?g|webp)$/i, VID = /\.(mp4|webm|mov|mkv)$/i;
const MAX_MEDIA = 60;
const clip = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n);
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const wordsOf = (t) => (String(t || "").toLowerCase().replace(/[’']s\b/g, "").match(/[\p{L}\p{N}]+/gu) || []).filter((w) => w.length > 1 && !/^(the|a|an|of|and|at|in|on|my|her|his|their|its|to|with|by|is|are)$/.test(w));
/** a Windows-safe folder name for a readable name (pure) */
const safe = (n) => clip(String(n || "").replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ").replace(/[. ]+$/g, ""), 60).replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, "_$1") || "_";
const isMovable = (cls) => MOVABLE.has(String(cls || "").toLowerCase());

let BASE_OVERRIDE = "";
const base = () => BASE_OVERRIDE || require("./core").BASE;
/** tests: another app folder */
function useBase(dir) { BASE_OVERRIDE = dir || ""; }
const envRoot = () => path.join(base(), "environments"), assetRoot = () => path.join(base(), "assets");
const newId = (k) => k + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36).padStart(3, "0");
const writeJson = (f, j) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + ".tmp"; fs.writeFileSync(t, JSON.stringify(j, null, 1)); fs.renameSync(t, f); };
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };
const dirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name); } catch (e) { return []; } };
const typeOf = (f) => (VID.test(f) ? "video" : "image");

// ---------------------------------------------------------------- locations
/** every location -> [{…location.json, dir}] */
function locations() {
  migrate();
  const out = [];
  for (const d of dirs(envRoot())) { const j = readJson(path.join(envRoot(), d, "location.json")); if (j && j.id) out.push(Object.assign(j, { dir: path.join(envRoot(), d) })); }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
const locById = (id) => locations().find((l) => l.id === String(id || "")) || null;
const saveLoc = (l) => { const { dir, ...j } = l; writeJson(path.join(dir, "location.json"), j); return l; };
const subDir = (l, s) => path.join(l.dir, safe(s.name));
function freeDir(root, name, self) { let d = path.join(root, safe(name)), n = 2; while (fs.existsSync(d) && d !== self) d = path.join(root, safe(name) + " (" + n++ + ")"); return d; }
/** a new location (its kind's sub-locations ready to fill) or a change to one */
function saveLocation(x) {
  const b = x || {}, all = locations(), id = String(b.id || "");
  let l = id ? all.find((e) => e.id === id) : null; if (id && !l) throw bad("no such location", 404);
  const name = clip(b.name != null ? b.name : l ? l.name : "", 80); if (!name) throw bad("give the location a name");
  if (all.some((e) => e !== l && e.name.toLowerCase() === name.toLowerCase())) throw bad("there is already a location called " + name);
  const kind = KINDS.includes(String(b.kind)) ? String(b.kind) : l ? l.kind : "other";
  if (!l) {
    l = { id: newId("l"), name, kind, description: clip(b.description, 800), added: new Date().toISOString().slice(0, 10), subs: [], dir: freeDir(envRoot(), name) };
    if (b.owner != null) l.owner = clip(b.owner, 90);   // 3.485.0: who it belongs to (lib/envOwners.js)
    l.subs = (SUBS[kind] || SUBS.other).map((n) => ({ id: newId("s"), name: n, description: "", assets: [], media: [] }));
    fs.mkdirSync(l.dir, { recursive: true });
  } else {
    if (name !== l.name) { const nd = freeDir(envRoot(), name, l.dir); if (nd !== l.dir) { fs.renameSync(l.dir, nd); l.dir = nd; } }
    l.name = name; l.kind = kind; if (b.description != null) l.description = clip(b.description, 800); if (b.owner != null) l.owner = clip(b.owner, 90);
  }
  return saveLoc(l);
}
function removeLocation(id) { const l = locById(id); if (!l) throw bad("no such location", 404); fs.rmSync(l.dir, { recursive: true, force: true }); return { ok: true }; }
/** a sub-location: new (no id), renamed / described / its assets (fixed things in it), or removed (do: remove - its folder too) */
function saveSub(locId, x) {
  const l = locById(locId); if (!l) throw bad("no such location", 404);
  const b = x || {}, id = String(b.id || ""); let s = id ? l.subs.find((e) => e.id === id) : null; if (id && !s) throw bad("no such sub-location", 404);
  if (b.do === "remove") { if (!s) throw bad("no such sub-location", 404); fs.rmSync(subDir(l, s), { recursive: true, force: true }); l.subs = l.subs.filter((e) => e !== s); return saveLoc(l); }
  const name = clip(b.name != null ? b.name : s ? s.name : "", 60); if (!name) throw bad("give the sub-location a name");
  if (l.subs.some((e) => e !== s && safe(e.name).toLowerCase() === safe(name).toLowerCase())) throw bad(l.name + " already has " + name);
  if (!s) { s = { id: newId("s"), name, description: "", assets: [], media: [] }; l.subs.push(s); }
  else if (name !== s.name) { const od = subDir(l, s); s.name = name; if (fs.existsSync(od)) fs.renameSync(od, subDir(l, s)); }
  if (b.description != null) s.description = clip(b.description, 600);
  if (b.assets != null) { const ok = new Set(assets().map((a) => a.id)); s.assets = [...new Set((Array.isArray(b.assets) ? b.assets : []).map(String))].filter((a) => ok.has(a)).slice(0, 60); }
  return saveLoc(l);
}

// ---------------------------------------------------------------- assets
function assets() {
  migrate();
  const out = [];
  for (const c of dirs(assetRoot())) for (const d of dirs(path.join(assetRoot(), c))) { const j = readJson(path.join(assetRoot(), c, d, "asset.json")); if (j && j.id) out.push(Object.assign(j, { dir: path.join(assetRoot(), c, d), movable: isMovable(j.cls) })); }
  return out.sort((a, b) => a.cls.localeCompare(b.cls) || a.name.localeCompare(b.name));
}
const assetById = (id) => assets().find((a) => a.id === String(id || "")) || null;
const saveAsset0 = (a) => { const { dir, movable, ...j } = a; writeJson(path.join(dir, "asset.json"), j); return Object.assign(a, { movable: isMovable(a.cls) }); };
function saveAsset(x) {
  const b = x || {}, all = assets(), id = String(b.id || "");
  let a = id ? all.find((e) => e.id === id) : null; if (id && !a) throw bad("no such asset", 404);
  const name = clip(b.name != null ? b.name : a ? a.name : "", 80); if (!name) throw bad("give the asset a name");
  const cls = clip(String(b.cls != null ? b.cls : a ? a.cls : "other").toLowerCase(), 40) || "other";
  if (all.some((e) => e !== a && e.cls === cls && e.name.toLowerCase() === name.toLowerCase())) throw bad(`there is already a ${name} in ${cls}`);
  if (!a) { a = { id: newId("a"), name, cls, description: clip(b.description, 600), media: [], added: new Date().toISOString().slice(0, 10) }; a.dir = freeDir(path.join(assetRoot(), safe(cls)), name); fs.mkdirSync(a.dir, { recursive: true }); }
  else {
    if (name !== a.name || cls !== a.cls) { const nd = freeDir(path.join(assetRoot(), safe(cls)), name, a.dir); if (nd !== a.dir) { fs.mkdirSync(path.dirname(nd), { recursive: true }); fs.renameSync(a.dir, nd); a.dir = nd; } }
    a.name = name; a.cls = cls; if (b.description != null) a.description = clip(b.description, 600);
  }
  return saveAsset0(a);
}
/** gone - and out of every sub-location */
function removeAsset(id) {
  const a = assetById(id); if (!a) throw bad("no such asset", 404);
  fs.rmSync(a.dir, { recursive: true, force: true });
  try { const cd = path.dirname(a.dir); if (!fs.readdirSync(cd).length) fs.rmdirSync(cd); } catch (e) { /* the class folder stays */ }
  for (const l of locations()) { let ch = false; for (const s of l.subs) if ((s.assets || []).includes(a.id)) { s.assets = s.assets.filter((x) => x !== a.id); ch = true; } if (ch) saveLoc(l); }
  return { ok: true };
}

// ---------------------------------------------------------------- media (pictures / videos)
/** the owner of media: {loc, sub} or {asset} -> {obj, dir, save()} */
function owner(t) {
  const x = t || {};
  if (x.asset) { const a = assetById(x.asset); if (!a) throw bad("no such asset", 404); return { obj: a, dir: a.dir, save: () => saveAsset0(a) }; }
  if (x.npc) { const O = require("./envOwners"), L = O.npcs(), n = L.find((e) => e.id === String(x.npc)); if (!n) throw bad("no such NPC", 404); return { obj: n, dir: O.dirOf(n), save: () => O.saveList(L) }; }   // 3.486.0
  const l = locById(x.loc); if (!l) throw bad("no such location", 404);
  const s = l.subs.find((e) => e.id === String(x.sub || "")); if (!s) throw bad("no such sub-location", 404);
  return { obj: s, dir: subDir(l, s), save: () => saveLoc(l), loc: l };
}
function sniff(src) {
  const h = fs.readFileSync(src).slice(0, 16);
  if (h.length < 12) return "";
  if (h.readUInt32BE(0) === 0x89504e47) return ".png"; if (h[0] === 0xff && h[1] === 0xd8) return ".jpg"; if (h.toString("latin1", 8, 12) === "WEBP") return ".webp";
  if (h.toString("latin1", 4, 8) === "ftyp") return ".mp4"; if (h.readUInt32BE(0) === 0x1a45dfa3) return ".webm";
  return "";
}
/** a picture or video in (copied), with its description */
function addMedia(t, src, original, desc, extra) {
  if (!src || !fs.existsSync(src)) throw bad("no file came");
  const ext0 = sniff(src); if (!ext0) throw bad("that is not a picture (PNG, JPEG, WebP) or a video (MP4, WebM, MOV)");
  const o = owner(t); o.obj.media = o.obj.media || []; if (o.obj.media.length >= MAX_MEDIA) throw bad(MAX_MEDIA + " pictures and videos each at most");
  const orig = path.basename(String(original || "")), ext = (/\.(png|jpe?g|webp|mp4|webm|mov|mkv)$/i.exec(orig) || [ext0])[0].toLowerCase().replace(".jpeg", ".jpg");
  const stem = safe(orig.replace(/\.[^.]+$/, "")).slice(0, 40) || "picture";
  let f = stem + ext, n = 2; while (fs.existsSync(path.join(o.dir, f))) f = `${stem} (${n++})${ext}`;
  fs.mkdirSync(o.dir, { recursive: true }); fs.copyFileSync(src, path.join(o.dir, f));
  const m = Object.assign({ file: f, desc: clip(desc, 300), type: typeOf(f), added: new Date().toISOString().slice(0, 10) }, extra || {});
  o.obj.media.push(m); o.save(); return m;
}
function setMedia(t, file, x) { const o = owner(t), m = (o.obj.media || []).find((e) => e.file === String(file || "")); if (!m) throw bad("no such picture", 404); if (x && x.desc != null) m.desc = clip(x.desc, 300); o.save(); return m; }
function removeMedia(t, file) {
  const o = owner(t), m = (o.obj.media || []).find((e) => e.file === String(file || "")); if (!m) throw bad("no such picture", 404);
  try { fs.unlinkSync(path.join(o.dir, path.basename(m.file))); } catch (e) { /* gone */ }
  o.obj.media = o.obj.media.filter((e) => e !== m); o.save(); return { ok: true };
}
function mediaPath(t) { try { const o = owner(t), m = (o.obj.media || []).find((e) => e.file === String(t.file || "")); return m ? path.join(o.dir, path.basename(m.file)) : ""; } catch (e) { return ""; } }
/** 👁 the vision model writes a picture's description (lib/captioner.js) - when it has none */
async function look(core, t, describe) {
  const f = mediaPath(t); if (!f || !IMG.test(f)) throw bad("no such picture", 404);
  const o = owner(t), d = describe || ((files) => require("./captioner").describe(core, files));
  const r = await d([{ path: f, mimetype: /\.png$/i.test(f) ? "image/png" : /\.webp$/i.test(f) ? "image/webp" : "image/jpeg", max_tokens: 140,
    prompt: `This is "${o.obj.name}"${o.loc ? " at " + o.loc.name : ""}. Describe what is in it in one short sentence - the things, colours, light; no "the image shows", no opinions.` }]);
  const txt = String((r && r[0]) || "").replace(/^(the image shows|this (image|picture|photo) shows|it is|this is)\s*/i, "").trim();
  if (!txt) throw bad("the vision model said nothing", 502);
  return setMedia(t, t.file, { desc: txt.charAt(0).toUpperCase() + txt.slice(1) });
}
/** a finished render (its output file name) into a sub-location - a ✨ built picture with the assets it was built from */
function adopt(t, output, desc, from, core) {
  const C = core || require("./core"), b = path.basename(String(output || ""));
  if (!IMG.test(b) && !VID.test(b)) throw bad("not a picture or video: " + b);
  const src = require("./characterPortrait").findOutput(b, C); if (!src) throw bad(b + " is not in the project's output", 404);
  return addMedia(t, src, b, desc, { built: true, from: (Array.isArray(from) ? from : []).map(String).slice(0, 8) });
}

// ---------------------------------------------------------------- ✨ build + 🗂 dataset
/** what ✨ Build sends (pure on a location + the assets): the base picture (an unbuilt one of the sub-location - "empty" in its words first)
 *  + its FIXED assets with a picture (up to 3; movable ones are never built in) -> {ok, prompt, refs: [{url, name, role, why}], from, why} */
function buildPlan(l, subId, A) {
  const s = l && l.subs.find((e) => e.id === subId); if (!s) return { ok: false, why: "no such sub-location" };
  const pics = (s.media || []).filter((m) => m.type === "image");
  const basePic = pics.find((m) => !m.built && /\b(empty|bare|unfurnished)\b/i.test(m.desc || "")) || pics.find((m) => !m.built) || pics[0];
  if (!basePic) return { ok: false, why: `add a picture of the ${s.name.toLowerCase()} first (an empty one is best)` };
  const all = A || [], fixed = (s.assets || []).map((id) => all.find((a) => a.id === id)).filter((a) => a && !isMovable(a.cls) && (a.media || []).some((m) => m.type === "image"));
  if (!fixed.length) return { ok: false, why: `put a fixed asset with a picture in the ${s.name.toLowerCase()} first (furniture, kitchen …) - animals, vehicles, people and consumables are never built in` };
  const use = fixed.slice(0, 3), u = (q) => "/api/env/file?" + q;
  const refs = [{ url: u(`loc=${encodeURIComponent(l.id)}&sub=${encodeURIComponent(s.id)}&file=${encodeURIComponent(basePic.file)}`), name: basePic.file, role: "environment", why: `${l.name} - ${s.name}` }]
    .concat(use.map((a) => { const m = a.media.find((x) => x.type === "image"); return { url: u(`asset=${encodeURIComponent(a.id)}&file=${encodeURIComponent(m.file)}`), name: m.file, role: "object", why: a.name }; }));
  const list = use.map((a, i) => `the ${a.name.toLowerCase()} from picture ${i + 2}${a.description ? " (" + clip(a.description, 80) + ")" : ""}`);
  const prompt = `The ${s.name.toLowerCase()} of ${l.name} exactly as in picture 1 - the same room, walls, floor, windows, light and camera angle - with ${list.join(", ")} `
    + `placed where they naturally belong, at a true scale, in the room's own light and shadows. ${s.description ? clip(s.description, 200).replace(/[.!?]*$/, ". ") : ""}Photographic, no people.`;
  return { ok: true, prompt, refs, from: use.map((a) => a.id), base: basePic.file, why: `${l.name} - ${s.name}: picture 1 + ${use.map((a) => a.name).join(", ")}` };
}
/** 🗂 the dataset: every picture / video of the location (or one sub-location) copied into <Location>/dataset/ with a caption .txt each
 *  ("Kevins house, kitchen - fridge doors open") - for ai-toolkit */
function dataset(locId, subId) {
  const l = locById(locId); if (!l) throw bad("no such location", 404);
  const out = path.join(l.dir, "dataset"); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  let n = 0;
  for (const s of l.subs) {
    if (subId && s.id !== subId) continue;
    for (const m of s.media || []) {
      const src = path.join(subDir(l, s), path.basename(m.file)); if (!fs.existsSync(src)) continue;
      const stem = safe(`${s.name} - ${m.file.replace(/\.[^.]+$/, "")}`).slice(0, 80), ext = path.extname(m.file).toLowerCase();
      fs.copyFileSync(src, path.join(out, stem + ext));
      fs.writeFileSync(path.join(out, stem + ".txt"), `${l.name}, ${s.name.toLowerCase()}${m.desc ? " - " + m.desc : ""}${l.description ? ". " + clip(l.description, 200) : ""}`);
      n++;
    }
  }
  if (!n) throw bad("no pictures or videos to put in it yet");
  return { ok: true, dir: out, count: n };
}

// ---------------------------------------------------------------- 🧬 a location's LoRAs (3.464.0)
// Tim: "different locations, clothing, actions etc and keywords for each one" + location LoRAs "shared by every character except for their
// homes": a location's LoRAs ride for anyone shot there (the whole place, or one part); a character's own home / rooms keep theirs in its
// editor (lib/characterLoras.js). location.json loras: [{id, path, weight, kind (both | image | video), trigger, keywords, sub ("" = all)}]
function saveLocLora(locId, x) {
  const l = locById(locId); if (!l) throw bad("no such location", 404);
  const b = x || {}; l.loras = Array.isArray(l.loras) ? l.loras : [];
  if (b.do === "remove") { l.loras = l.loras.filter((e) => e.id !== String(b.id || "")); return saveLoc(l); }
  const pth = String(b.path || "").trim().replace(/\\/g, "/").slice(0, 300);
  if (!pth || pth.includes("..") || !/\.(safetensors|ckpt|pt|bin)$/i.test(pth)) throw bad("pick a LoRA file (.safetensors)");
  const w = Number(b.weight), kw = (Array.isArray(b.keywords) ? b.keywords : String(b.keywords || "").split(/[,;\n]+/)).map((k) => clip(String(k).toLowerCase(), 40)).filter((k) => k.length > 1);
  const e = { id: String(b.id || "") || newId("r"), path: pth, weight: Math.max(-4, Math.min(4, Number.isFinite(w) ? Math.round(w * 100) / 100 : 0.7)),
    kind: ["both", "image", "video"].includes(b.kind) ? b.kind : "both", trigger: clip(b.trigger, 120), keywords: [...new Set(kw)].slice(0, 12),
    sub: l.subs.some((sb) => sb.id === String(b.sub || "")) ? String(b.sub) : "" };
  const i = l.loras.findIndex((x2) => x2.id === e.id);
  if (i >= 0) l.loras[i] = e; else { if (l.loras.length >= 20) throw bad("20 LoRAs a location at most"); l.loras.push(e); }
  return saveLoc(l);
}
/** the LoRAs of a location for a shot there: the whole place's, and the part's the words name (pure on the location) -> [{…, at}] */
function lorasFor(l, words) {
  if (!l || !Array.isArray(l.loras) || !l.loras.length) return [];
  const s = subIn(l, words);
  return l.loras.filter((e) => !e.sub || (s && e.sub === s.id)).map((e) => Object.assign({}, e, { at: l.name + (e.sub && s ? " - " + s.name : "") }));
}

// ---------------------------------------------------------------- characters
/** does the text name this (every word of its name, or its last word) (pure) */
function names(text, nm) {
  const tw = new Set(wordsOf(text)), nw = wordsOf(nm); if (!nw.length) return false;
  return nw.every((w) => tw.has(w) || tw.has(w + "s")) || (nw.length > 1 && tw.has(nw[nw.length - 1]));
}
/** the sub-location the words name, else the first one with a picture (pure) */
function subIn(l, words) {
  if (!l) return null;
  const hit = l.subs.filter((s) => names(words, s.name)).sort((a, b) => b.name.length - a.name.length)[0];
  return hit || l.subs.find((s) => (s.media || []).some((m) => m.type === "image")) || l.subs[0] || null;
}
/** its LLM's lines for a location (pure on a location + the assets) */
function block(l, A, sub) {
  if (!l) return "";
  const all = A || [], an = (id) => (all.find((a) => a.id === id) || {}).name, s0 = sub || null;
  const lines = l.subs.map((s) => { const th = (s.assets || []).map(an).filter(Boolean); return `- ${s.name}${s.description ? ": " + clip(s.description, 120) : ""}${th.length ? " (" + th.slice(0, 8).join(", ") + ")" : ""}`; });
  return `\nTHE PLACE - ${l.name}${l.description ? ": " + clip(l.description, 300) : ""}.` + (s0 ? ` You are in the ${s0.name.toLowerCase()}.` : "")
    + (lines.length ? "\nITS PARTS (say which one you are in - \"in the kitchen\"; the things in brackets are there; put one in your PROMPT only when it is in view - you look at it, use it, it is beside you):\n" + lines.join("\n") : "");
}
/** the pictures for a shot there (pure on a location + the assets): the sub-location's picture that fits the words best (its description -
 *  "fridge doors open"; a ✨ built one first), then the things the words name that the picture does not already hold (movable ones always
 *  separate) - as things for the shot ({id, item, role, looks, url, file, env, kind, subject}) */
function picsFor(l, words, A, max) {
  if (!l) return [];
  const n = max || 3, all = A || [], s = subIn(l, words), out = [];
  if (!s) return out;
  const pics = (s.media || []).filter((m) => m.type === "image"), tw = new Set(wordsOf(words));
  const score = (m) => wordsOf(m.desc).filter((w) => tw.has(w)).length * 2 + (m.built ? 1 : 0);
  const pic = pics.slice().sort((a, b) => score(b) - score(a))[0];
  const inPic = new Set(pic && pic.built ? pic.from || [] : []);
  if (pic) out.push({ id: `env:${l.id}:${s.id}`, item: `${l.name} - ${s.name}`, role: "environment", looks: pic.desc || "", file: pic.file, env: true,
    url: `/api/env/file?loc=${encodeURIComponent(l.id)}&sub=${encodeURIComponent(s.id)}&file=${encodeURIComponent(pic.file)}` });
  const here = new Set(l.subs.flatMap((x) => x.assets || []));
  for (const a of all) {
    if (out.length >= n) break;
    if (!here.has(a.id) || inPic.has(a.id) || !names(words, a.name)) continue;
    const m = (a.media || []).find((x) => x.type === "image"); if (!m) continue;
    const cls = String(a.cls || ""), kind = cls === "people" ? "person" : cls === "animals" ? "animal" : cls === "vehicles" ? "vehicle" : "asset";
    out.push({ id: "env:" + a.id, item: a.name, role: kind === "person" ? "person" : "object", kind, looks: m.desc || a.description || "", file: m.file, env: true, subject: kind === "person" ? 3 : 2,
      url: `/api/env/file?asset=${encodeURIComponent(a.id)}&file=${encodeURIComponent(m.file)}` });
  }
  return out;
}
/** the location a character's place is: a library location's name, or its home / a room of it when its home is a location */
/* 3.484.0 (Tim, 21 Dec: "in environments docker - locations, add Assign button, this location belongs to a character. Riley's house as
 * the name doesn't assign it to Riley right now, i thin this is the reason the riley's house location isn't working for pictures and
 * videos"): a location NAMED for a character ("Riley's house", "Kevins flat", "Riley Lane's home") is theirs until one is assigned. */
const HOME_WORDS = /\b(house|home|flat|apartment|apt|unit|place|room|bedroom|cabin|cottage|villa|condo|studio|loft|farm|shack|caravan|mansion|bungalow|townhouse|penthouse|pad|digs|crib)\b/i;
/** does a location's name name this character as its owner? (pure) - "Riley's house" / "Rileys house" / "Riley Lane's flat" / "Riley's" for
 *  Riley (Lane); the first name, the full name or the character's tag, then 's / s' / s, or the name + a home word */
function namedFor(locName, p) {
  const L = String(locName || "").toLowerCase().replace(/[’`]/g, "'"), names = [];
  const full = String((p && p.name) || "").toLowerCase().trim(); if (!full) return false;
  names.push(full); const first = full.split(/\s+/)[0]; if (first && first.length > 1) names.push(first);
  if (p && p.tag) names.push(String(p.tag).toLowerCase());
  for (const n of [...new Set(names)]) {
    const e = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(^|[^a-z0-9])${e}('s|s'|'|s)(?![a-z0-9])`).test(L)) return true;   // possessive
    if (new RegExp(`(^|[^a-z0-9])${e}(?![a-z0-9])`).test(L) && HOME_WORDS.test(L)) return true;   // "Riley house", "home of Riley"
  }
  return false;
}
/** the character's home location: the one assigned (profile.home_location), else the one named for them (one only) -> {loc, by} | null */
function homeFor(p, L0) {
  const L = L0 || locations(), hid = p && p.home_location ? String(p.home_location) : "", set = hid ? L.find((l) => l.id === hid) : null;
  if (set) return { loc: set, by: "assigned" };
  // 3.485.0: a house / apartment it owns (its 🌍 Belongs to), then one named for it whose owner was never said
  const own = L.filter((l) => l.owner === "char:" + String((p && p.name) || "") && require("./envOwners").HOME_KINDS.has(l.kind));
  if (own.length) return { loc: own[0], by: "owner" };
  const named = L.filter((l) => !l.owner && namedFor(l.name, p));
  return named.length === 1 ? { loc: named[0], by: "name" } : null;
}
function locationFor(place, p) {
  const P = String(place || "").toLowerCase().trim(), L = locations();
  const byName = L.find((l) => l.name.toLowerCase() === P); if (byName) return { loc: byName, sub: null };
  const hf = homeFor(p, L), home = hf ? hf.loc : null;
  if (!home) return null;
  if (P === "home") return { loc: home, sub: null, home: true };
  const sub = home.subs.find((s) => s.name.toLowerCase() === P || names(P, s.name)); return sub ? { loc: home, sub, home: true } : null;
}
/** 3.484.0: a location just named for a character who has no home yet becomes their home -> [names assigned] (the 🌍 dock says so) */
function autoAssign(loc, project) {
  const l = typeof loc === "string" ? locById(loc) : loc; if (!l) return [];
  const C = require("./characters"), out = [];
  let cast = []; try { cast = C.list(project) || []; } catch (e) { cast = []; }
  if (l.owner) return out;   // 3.485.0: its Belongs to was said - that stands
  const hits = cast.filter((p) => namedFor(l.name, p)), O = require("./envOwners");
  if (hits.length !== 1) return out;   // two Rileys: Belongs to decides
  if (O.HOME_KINDS.has(l.kind) && hits[0].home_location && hits[0].home_location !== l.id) return out;   // a second home: Belongs to decides
  try { O.setOwner(l.id, "char:" + hits[0].name, project); out.push(hits[0].name); } catch (e) { /* fine */ }
  return out;
}
/** a character's home is a location (or none: "") - its profile's home_location */
function setHome(locId, name, project) {
  const C = require("./characters"), p = C.readProfile(String(name || ""), project); if (!p) throw bad("no character " + name, 404);
  if (locId && !locById(locId)) throw bad("no such location", 404);
  p.home_location = locId ? String(locId) : ""; C.writeProfile(p, project); return { ok: true, name: p.name, home_location: p.home_location };
}

// ---------------------------------------------------------------- 3.462.0's library moved into the folders (once)
let migrated = false;
function migrate() {
  if (migrated) return; migrated = true;
  const old = path.join(base(), "envlibrary"), j = readJson(path.join(old, "environments.json"));
  if (!j || !Array.isArray(j.entries) || !j.entries.length) return;
  try {
    const cls = { asset: "other", person: "people", animal: "animals", vehicle: "vehicles" }, ids = new Map();
    for (const e of j.entries.filter((x) => x.kind !== "location")) {
      const a = { id: newId("a"), name: clip(e.name, 80), cls: cls[e.kind] || "other", description: clip(e.notes, 600), media: [], added: e.added || "" };
      a.dir = freeDir(path.join(assetRoot(), a.cls), a.name); fs.mkdirSync(a.dir, { recursive: true });
      for (const p of e.pictures || []) { const src = path.join(old, "pictures", path.basename(p.file)); if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(a.dir, p.file)); a.media.push({ file: p.file, desc: p.looks || "", type: "image", added: p.added || "" }); } }
      saveAsset0(a); ids.set(e.id, a.id);
    }
    for (const e of j.entries.filter((x) => x.kind === "location")) {
      const l = { id: newId("l"), name: clip(e.name, 80), kind: "other", description: clip(e.notes, 800), added: e.added || "", dir: freeDir(envRoot(), e.name) };
      const s = { id: newId("s"), name: "Overview", description: "", assets: (e.here || []).map((i) => ids.get(i)).filter(Boolean), media: [] };
      l.subs = [s]; const sd = path.join(l.dir, "Overview"); fs.mkdirSync(sd, { recursive: true });
      for (const p of e.pictures || []) { const src = path.join(old, "pictures", path.basename(p.file)); if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(sd, p.file)); s.media.push({ file: p.file, desc: p.looks || "", type: "image", added: p.added || "" }); } }
      saveLoc(l);
    }
    fs.renameSync(old, old + ".moved");
  } catch (e) { /* the old library stays where it was */ }
}
function resetMigrate() { migrated = false; }

module.exports = { KINDS, SUBS, CLASSES, MOVABLE, safe, isMovable, useBase, envRoot, assetRoot, locations, locById, saveLocation, removeLocation, saveSub,
  assets, assetById, saveAsset, removeAsset, addMedia, setMedia, removeMedia, mediaPath, look, adopt, buildPlan, dataset, names, subIn, block, picsFor,
  locationFor, setHome, migrate, resetMigrate, saveLocLora, lorasFor, namedFor, homeFor, autoAssign };
