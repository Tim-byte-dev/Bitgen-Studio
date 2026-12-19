// bitGen Studio — lib/envLibrary.js (3.462.0): 🌍 ENVIRONMENTS - shared locations and the things in them, for every character's shots.
// Tim (19 Dec, verbatim): "add an environment docker, put the button in the menu icon only docker, add assets, people(extras), animals,
// vehicles, location to the environment docker, each location can have assets, like a fish tank with octopuss in the restaurant, or
// characters lounge, or dolphin at seaworld, or horse on a farm , etc etc, user will be able to add locations and assets,people and animals
// and vehicles to the location ... the character videos /images will use the location images with assets/animals/vehicles/people."
//
// One library for every character (like the characters themselves - core.BASE/envlibrary/):
//   environments.json  {entries: [{id, kind, name, notes, here: [ids] (a location's things), pictures: [{id, file, looks, added}]}]}
//   pictures/<file>    the pictures
// kind: location | asset | person (an extra - never a real person) | animal | vehicle. A thing can be in several locations (a horse on two farms).
//   list() · get(id) · save(entry) (new without id) · remove(id) · addPicture(id, src, original) · removePicture(id, pid) · filePath(id, pid)
//   look(core, id, pid) (the vision model's words) · locationIn(text) (a location the words name) · hereOf(loc) · block(loc) (its LLM's lines)
//   picsFor(loc, prompt, tagged) -> the location's picture + the things there the prompt names, as references (pure on the entries)
"use strict";
const fs = require("fs"), path = require("path");

const KINDS = ["location", "asset", "person", "animal", "vehicle"];
const KIND_WORD = { location: "location", asset: "thing", person: "person", animal: "animal", vehicle: "vehicle" };
const IMG = /\.(png|jpe?g|webp)$/i;
const MAX_PICS = 8, MAX_ENTRIES = 2000;
const clip = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n);
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const wordsOf = (t) => (String(t || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => w.length > 1 && !/^(the|a|an|of|and|at|in|on|my|her|his|their|its)$/.test(w));

let ROOT_OVERRIDE = "";
// not "environments": the StoryBoard's 360 Locations (lib/environments.js) are a different thing, kept per project
function root() { if (ROOT_OVERRIDE) return ROOT_OVERRIDE; return path.join(require("./core").BASE, "envlibrary"); }
/** tests: another folder */
function useRoot(dir) { ROOT_OVERRIDE = dir || ""; }
const file = () => path.join(root(), "environments.json");
const pdir = () => path.join(root(), "pictures");

function load() { try { const j = JSON.parse(fs.readFileSync(file(), "utf8")); return Array.isArray(j.entries) ? j.entries : []; } catch (e) { return []; } }
function store(L) { fs.mkdirSync(root(), { recursive: true }); const tmp = file() + ".tmp"; fs.writeFileSync(tmp, JSON.stringify({ entries: L }, null, 1)); fs.renameSync(tmp, file()); return L; }
const newId = (k, now) => k[0] + (+now || Date.now()).toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, "0");

function list(kind) { const L = load(); return kind ? L.filter((e) => e.kind === kind) : L; }
function get(id) { return load().find((e) => e.id === String(id || "")) || null; }
/** a new entry (no id) or a change to one: name, notes, here (a location's things - ids of other entries, never a location) */
function save(x, now) {
  const L = load(), b = x || {}, id = String(b.id || "");
  const at = id ? L.findIndex((e) => e.id === id) : -1;
  if (id && at < 0) throw bad("no such entry", 404);
  const kind = at >= 0 ? L[at].kind : String(b.kind || "");
  if (!KINDS.includes(kind)) throw bad("kind: " + KINDS.join(" | "));
  const name = clip(b.name != null ? b.name : at >= 0 ? L[at].name : "", 80); if (!name) throw bad("give it a name");
  if (L.some((e, i) => i !== at && e.kind === kind && e.name.toLowerCase() === name.toLowerCase())) throw bad(`there is already a ${KIND_WORD[kind]} called ${name}`);
  const things = new Set(L.filter((e) => e.kind !== "location").map((e) => e.id));
  const e = at >= 0 ? Object.assign({}, L[at]) : { id: newId(kind, now), kind, pictures: [], added: new Date(+now || Date.now()).toISOString().slice(0, 10) };
  e.name = name;
  if (b.notes != null || at < 0) e.notes = clip(b.notes, 600);
  if (kind === "location") { if (b.here != null || at < 0) e.here = [...new Set((Array.isArray(b.here) ? b.here : []).map(String))].filter((i) => things.has(i)).slice(0, 40); }
  else delete e.here;
  if (at >= 0) L[at] = e; else { if (L.length >= MAX_ENTRIES) throw bad("the library is full"); L.push(e); }
  store(L); return e;
}
/** gone - its pictures too, and out of every location */
function remove(id) {
  const L = load(), e = L.find((x) => x.id === String(id || "")); if (!e) throw bad("no such entry", 404);
  for (const p of e.pictures || []) { try { fs.unlinkSync(path.join(pdir(), path.basename(p.file))); } catch (er) { /* gone */ } }
  const out = L.filter((x) => x !== e).map((x) => (x.here ? Object.assign({}, x, { here: x.here.filter((i) => i !== e.id) }) : x));
  store(out); return { ok: true };
}
function addPicture(id, src, original, now) {
  const L = load(), e = L.find((x) => x.id === String(id || "")); if (!e) throw bad("no such entry", 404);
  if (!src || !fs.existsSync(src)) throw bad("no picture came");
  const head = fs.readFileSync(src).slice(0, 12), ok = head.length >= 12 && (head.readUInt32BE(0) === 0x89504e47 || (head[0] === 0xff && head[1] === 0xd8) || head.toString("latin1", 8, 12) === "WEBP");
  if (!ok) throw bad("that is not a picture (PNG, JPEG or WebP)");
  e.pictures = e.pictures || []; if (e.pictures.length >= MAX_PICS) throw bad(MAX_PICS + " pictures each at most");
  const ext = ((IMG.exec(String(original || "")) || [".png"])[0]).toLowerCase().replace(".jpeg", ".jpg");
  const pid = "q" + (+now || Date.now()).toString(36) + Math.floor(Math.random() * 1296).toString(36), f = pid + ext;
  fs.mkdirSync(pdir(), { recursive: true }); fs.copyFileSync(src, path.join(pdir(), f));
  const p = { id: pid, file: f, looks: "", added: new Date(+now || Date.now()).toISOString().slice(0, 10) };
  e.pictures.push(p); store(L); return e;
}
function removePicture(id, pid) {
  const L = load(), e = L.find((x) => x.id === String(id || "")); if (!e) throw bad("no such entry", 404);
  const p = (e.pictures || []).find((x) => x.id === String(pid || "")); if (!p) throw bad("no such picture", 404);
  try { fs.unlinkSync(path.join(pdir(), path.basename(p.file))); } catch (er) { /* gone */ }
  e.pictures = e.pictures.filter((x) => x !== p); store(L); return e;
}
function filePath(id, pid) {
  const e = get(id), p = e && (e.pictures || []).find((x) => x.id === String(pid || "")); return p ? path.join(pdir(), path.basename(p.file)) : "";
}
/** 👁 the vision model's words for a picture (lib/captioner.js) */
async function look(core, id, pid, describe) {
  const e = get(id), f = filePath(id, pid); if (!e || !f) throw bad("no such picture", 404);
  const d = describe || ((files) => require("./captioner").describe(core, files));
  const r = await d([{ path: f, mimetype: /\.png$/i.test(f) ? "image/png" : /\.webp$/i.test(f) ? "image/webp" : "image/jpeg", max_tokens: 140,
    prompt: `This is "${e.name}" (a ${KIND_WORD[e.kind]}). Describe how it looks in one short sentence (colours, kind, size, what stands out) - no "the image shows", no opinions.` }]);
  const t = String((r && r[0]) || "").replace(/^(the image shows|this (image|picture|photo) shows|it is|this is)\s*/i, "").trim();
  if (!t) throw bad("the vision model said nothing", 502);
  const L = load(), x = L.find((y) => y.id === e.id), p = x && x.pictures.find((y) => y.id === String(pid));
  if (p) { p.looks = clip(t.charAt(0).toLowerCase() + t.slice(1), 300); store(L); }
  return x;
}

/** does the text name this entry - every word of its name, or its last word ("the octopus" for "Octopus Inky") (pure) */
function names(text, e) {
  const tw = new Set(wordsOf(text)), nw = wordsOf(e && e.name); if (!nw.length) return false;
  return nw.every((w) => tw.has(w) || tw.has(w + "s")) || (nw.length > 1 && (tw.has(nw[nw.length - 1]) || tw.has(nw[0])));
}
/** the location the words name, the longest name first ("SeaWorld Gold Coast" before "Gold Coast") -> the entry | null */
function locationIn(text, L) {
  const locs = (L || list("location")).slice().sort((a, b) => b.name.length - a.name.length);
  const t = " " + String(text || "").toLowerCase() + " ";
  for (const e of locs) {
    const n = e.name.toLowerCase().trim(); if (n.length < 3) continue;
    if (new RegExp("(^|[^\\p{L}\\p{N}])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}\\p{N}])", "u").test(t)) return e;
  }
  return null;
}
/** a location's things as entries (pure on a list) */
function hereOf(loc, L) { const all = L || load(), ids = new Set((loc && loc.here) || []); return all.filter((e) => ids.has(e.id)); }
const looksOf = (e) => ((e.pictures || []).find((p) => p.looks) || {}).looks || "";
/** its LLM's lines for a location (pure on a list) */
function block(loc, L) {
  if (!loc) return "";
  const H = hereOf(loc, L), d = [clip(loc.notes, 300), looksOf(loc)].filter(Boolean).join(" - ");
  const lines = H.map((e) => `- ${e.name} (${KIND_WORD[e.kind]}${e.notes ? ": " + clip(e.notes, 140) : ""})`);
  return `\nTHE PLACE - ${loc.name}${d ? ": " + d : ""}.` + (lines.length ? "\nHERE (in this place - you can look at them, use them, feed or pet them, talk to them; put one in your PROMPT only when it is in view - you look at it, it is beside you):\n" + lines.join("\n") : "");
}
const url = (e, p) => `/api/env/file?id=${encodeURIComponent(e.id)}&pid=${encodeURIComponent(p.id)}`;
const ROLE = { location: "environment", asset: "object", animal: "object", vehicle: "object", person: "person" };
/** the location's picture + its things the prompt names (or tagged), as things for the shot (pure on a list) - the same shape as a
 *  character's pictured things ({id, item, role, looks, url, file, subject}); a person here is an EXTRA: another subject, never the character */
function picsFor(loc, prompt, L, max) {
  if (!loc) return [];
  const out = [], n = max || 3, first = (e) => (e.pictures || [])[0];
  const lp = first(loc); if (lp) out.push({ id: "env:" + loc.id, item: loc.name, role: "environment", looks: lp.looks || "", url: url(loc, lp), file: lp.file, env: true });
  for (const e of hereOf(loc, L)) {
    if (out.length >= n) break;
    const p = first(e); if (!p || !names(prompt, e)) continue;
    out.push({ id: "env:" + e.id, item: e.name, role: ROLE[e.kind] || "object", kind: e.kind, looks: p.looks || "", url: url(e, p), file: p.file, env: true, subject: e.kind === "person" ? 3 : 2 });
  }
  return out;
}

module.exports = { KINDS, useRoot, root, list, get, save, remove, addPicture, removePicture, filePath, look, names, locationIn, hereOf, block, picsFor };
