// bitGen Studio — 🌍 who a location BELONGS TO + 👥 NPCs (3.485.0). Tim (21 Dec): "it would be better to have a dropdown of characters to the
// top of the location being added or edited, with list of names belongs to, add "public" for all character ownership, "unknown" for an
// unknown character.. if our character meets another character that owns the "petshop" then that character can be added to a list of NPC's".
//   A location's owner (location.json owner): "" = not said · "public" = everyone's · "unknown" = someone nobody has met yet ·
//   "char:<name>" = one of the characters (a house / apartment it owns is its HOME - profile.home_location, lib/envLibrary.js setHome) ·
//   "npc:<id>" = an NPC - a person the characters have met (the pet shop's owner), kept in environments/_npcs.json.
//   ownerOf / setOwner / npcs / saveNpc / removeNpc   the store            label(owner, L)                 the words for it (pure)
//   talkBlock(env, N)    what the character's model is told about the place it is at: whose it is; nobody knows -> when the owner turns up,
//                        an NPC: line names them                         parseNpc(reply) -> {text, npcs} (pure)
//   settle(reply, {env, by, now})   NPC: lines -> the list (+ the unknown owner = them); -> {text, met}
//   3.486.0 (Tim: "add npc pictures and ability to turn npc into a full character"): an NPC's pictures (environments/_npcs/<id>/ -
//   lib/envLibrary.js owner({npc}) - added / described / 👁 like a location's); npcPics(env, words) = the owner's picture when the shot
//   names them; shotLine(env) tells the shot's model who is there; promote(id) = a full character (its profile, persona = who they are, its
//   pictures as the character's own) - the places they own become that character's; the NPC is gone.
"use strict";
const fs = require("fs");
const path = require("path");
const E = () => require("./envLibrary");
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
const clip = (t, n) => String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, n || 200);
const HOME_KINDS = new Set(["house", "apartment"]);
const file = () => path.join(E().envRoot(), "_npcs.json");
const newId = () => "n" + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36).padStart(3, "0");

/* ---------------- NPCs ---------------- */
function npcs() { try { const j = JSON.parse(fs.readFileSync(file(), "utf8")); return Array.isArray(j.npcs) ? j.npcs : []; } catch (e) { return []; } }
function keep(list) { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify({ npcs: list }, null, 2)); }
const npcById = (id, L) => (L || npcs()).find((n) => n.id === id) || null;
const npcByName = (name, L) => { const k = clip(name, 60).toLowerCase(); return (L || npcs()).find((n) => n.name.toLowerCase() === k) || null; };
/** a new NPC (no id) or its name / description changed; met = {by, where, at} adds to whom it has met */
function saveNpc(x) {
  const b = x || {}, L = npcs(); let n = b.id ? npcById(String(b.id), L) : null;
  if (b.id && !n) throw bad("no such NPC", 404);
  const name = clip(b.name != null ? b.name : n ? n.name : "", 60); if (!name) throw bad("give the NPC a name");
  const same = npcByName(name, L); if (same && same !== n) { if (!n && !b.id) n = same; else throw bad("there is already an NPC called " + name); }
  if (!n) { n = { id: newId(), name, description: "", met: [], added: new Date().toISOString().slice(0, 10) }; L.push(n); }
  n.name = name; if (b.description != null && String(b.description).trim()) n.description = clip(b.description, 400);
  if (b.met && b.met.by) { const m = { by: clip(b.met.by, 60), where: clip(b.met.where, 80), at: b.met.at || new Date().toISOString() }; if (!n.met.some((y) => y.by === m.by && y.where === m.where)) n.met.push(m); n.met = n.met.slice(-20); }
  keep(L); return n;
}
function removeNpc(id, o) {
  const L = npcs(), n = npcById(String(id || ""), L); if (!n) throw bad("no such NPC", 404);
  if (!(o && o.keepPlaces)) for (const l of E().locations()) if (l.owner === "npc:" + n.id) setOwner(l.id, "unknown");   // their places: the owner is unknown again
  keep(L.filter((x) => x !== n));
  try { fs.rmSync(dirOf(n), { recursive: true, force: true }); } catch (e) { /* none */ }   // 3.486.0: its pictures
  return { ok: true };
}
/** 3.486.0: an NPC's own folder (its pictures) */
const dirOf = (n) => path.join(E().envRoot(), "_npcs", String(n.id).replace(/[^A-Za-z0-9_-]/g, ""));
const IMG = /\.(png|jpe?g|webp)$/i;
/** the owner of the place, when the shot's words name them (their name, or "the owner") and they have a picture -> a thing for the shot */
function npcPics(env, words) {
  const o = ownerOf(env); if (!/^npc:/.test(o)) return [];
  const n = npcById(o.slice(4)); if (!n) return [];
  const pic = (n.media || []).find((m) => IMG.test(m.file)); if (!pic) return [];
  const W = String(words || "").toLowerCase(), names = n.name.toLowerCase().split(/\s+/).filter((x) => x.length > 2);
  if (!names.some((x) => new RegExp(`\\b${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(W)) && !/\b(owner|shopkeeper|shop keeper|the man who runs|the woman who runs)\b/.test(W)) return [];
  return [{ id: "npc:" + n.id, item: n.name, role: "person", subject: 2, looks: [n.description, pic.desc].filter(Boolean).join(" - ").slice(0, 300), file: pic.file, env: true, kind: "npc",
    url: `/api/env/file?npc=${encodeURIComponent(n.id)}&file=${encodeURIComponent(pic.file)}` }];
}
/** what a shot's model is told about who is there (an NPC owner) - "" otherwise */
function shotLine(env) {
  const o = ownerOf(env); if (!/^npc:/.test(o)) return "";
  const n = npcById(o.slice(4)); if (!n) return "";
  return `\nWHO IS THERE: ${n.name} owns ${env.name}${n.description ? " - " + n.description : ""}. When they are in the shot, name them in the PROMPT (\"${n.name.split(/\s+/)[0]}, the owner, behind the counter\").`;
}
/** 3.486.0: ↗ the NPC becomes a full character - its profile (persona = who they are), its pictures as its own; its places theirs */
function promote(id, project) {
  const L = npcs(), n = npcById(String(id || ""), L); if (!n) throw bad("no such NPC", 404);
  const C = require("./characters");
  if (C.readProfile(n.name, project)) throw bad("there is already a character called " + n.name + " - rename the NPC first", 409);
  const p = C.writeProfile(Object.assign(C.blank(n.name), { name: n.name, type: "person", persona: n.description || "", notes: n.met && n.met.length ? "Met " + n.met.map((m) => `${m.by}${m.where ? " at " + m.where : ""}`).join("; ") + "." : "" }), project);
  const pics = [];
  for (const m of n.media || []) if (IMG.test(m.file)) { try { C.addAsset(p.name, path.join(dirOf(n), path.basename(m.file)), m.file, project); pics.push(m.file); } catch (e) { /* skip */ } }
  const places = [];
  for (const l of E().locations()) if (l.owner === "npc:" + n.id) { E().saveLocation({ id: l.id, owner: "char:" + p.name }); places.push(l.name); if (HOME_KINDS.has(l.kind)) { try { E().setHome(l.id, p.name, project); } catch (e) { /* fine */ } } }
  removeNpc(n.id, { keepPlaces: true });
  return { ok: true, name: p.name, pictures: pics, places };
}

/* ---------------- owners ---------------- */
/** the owner as stored, "" if not said */
function ownerOf(loc) { return String((loc && loc.owner) || ""); }
/** "public" | "unknown" | "char:<name>" | "npc:<id>" | "" from what the page / an LLM says (pure but for the NPC look-up) */
function clean(v, N) {
  const s = String(v == null ? "" : v).trim(); if (!s) return "";
  if (/^(public|everyone|all)$/i.test(s)) return "public";
  if (/^(unknown|\?|nobody known)$/i.test(s)) return "unknown";
  if (/^char:/.test(s)) return "char:" + clip(s.slice(5), 80);
  if (/^npc:/.test(s)) { const n = npcById(s.slice(4), N) || npcByName(s.slice(4), N); if (!n) throw bad("no such NPC"); return "npc:" + n.id; }
  return "char:" + clip(s, 80);
}
/** who it belongs to now (one location): its owner; a house / apartment a character owns is that character's home too */
function setOwner(locId, value, project) {
  const L = E().locations(), l = L.find((x) => x.id === locId); if (!l) throw bad("no such location", 404);
  const was = ownerOf(l), now = clean(value);
  const C = require("./characters");
  if (/^char:/.test(now) && !C.readProfile(now.slice(5), project)) throw bad("no character " + now.slice(5), 404);
  // the old owner's home goes with it; the new owner's house is their home
  if (/^char:/.test(was) && was !== now) { try { const p = C.readProfile(was.slice(5), project); if (p && p.home_location === l.id) E().setHome("", p.name, project); } catch (e) { /* fine */ } }
  if (/^char:/.test(now) && HOME_KINDS.has(l.kind)) E().setHome(l.id, now.slice(5), project);
  E().saveLocation({ id: l.id, owner: now });
  return { ok: true, id: l.id, owner: now, home: /^char:/.test(now) && HOME_KINDS.has(l.kind) };
}
/** the words for an owner (pure on the NPC list) */
function label(owner, N) {
  const o = String(owner || "");
  if (!o) return ""; if (o === "public") return "public - everyone's"; if (o === "unknown") return "someone nobody has met yet";
  if (/^char:/.test(o)) return o.slice(5);
  if (/^npc:/.test(o)) { const n = npcById(o.slice(4), N); return n ? n.name + (n.description ? " (" + n.description + ")" : "") : "someone nobody has met yet"; }
  return o;
}

/* ---------------- the talk ---------------- */
/** what a character's model is told about whose place it is at (pure on the location + the NPC list); "" when not said */
function talkBlock(env, N, me) {
  if (!env || !env.name) return "";
  const o = ownerOf(env), L = N || npcs();
  if (!o) return "";
  if (o === "public") return `WHOSE PLACE: ${env.name} is a public place - anyone can be there.`;
  if (o === "unknown") return `WHOSE PLACE: nobody knows yet who owns ${env.name}. If its owner turns up in this talk (you meet them, someone says who it is), `
    + `give them a name and end your answer with a line: NPC: <their name> | <who they are and how they look, one line> | owner`;
  if (/^char:/.test(o)) return o.slice(5) === String(me || "") ? `WHOSE PLACE: ${env.name} is yours.` : `WHOSE PLACE: ${env.name} belongs to ${o.slice(5)}.`;
  const n = npcById(o.slice(4), L);
  return n ? `WHOSE PLACE: ${env.name} belongs to ${n.name}${n.description ? " - " + n.description : ""} (you have met before - keep them the same).` : "";
}
/** NPC: name | who they are | owner  -> {text (the lines taken out), npcs [{name, description, owner}]} (pure) */
function parseNpc(reply) {
  const out = [], keepLines = [];
  for (const line of String(reply || "").split(/\r?\n/)) {
    const m = /^\s*\**NPC\**\s*:\s*(.+)$/i.exec(line);
    if (!m) { keepLines.push(line); continue; }
    const [name, desc, flag] = m[1].split("|").map((x) => clip(x, 400));
    if (name && name.length <= 60) out.push({ name: clip(name.replace(/^["']|["']$/g, ""), 60), description: desc || "", owner: /owner|owns/i.test(flag || "") });
  }
  return { text: keepLines.join("\n").replace(/\n+$/, ""), npcs: out.slice(0, 4) };
}
/** the reply's NPC: lines -> the NPC list (met by this character, at this place); an owner where it was unknown = the owner now */
function settle(reply, o) {
  const x = o || {}, pr = parseNpc(reply), met = [];
  for (const q of pr.npcs) {
    try {
      const n = saveNpc({ name: q.name, description: q.description, met: { by: x.by || "", where: (x.env && x.env.name) || "", at: x.now ? new Date(+x.now).toISOString() : undefined } });
      let owns = "";
      if (q.owner && x.env && x.env.id && ownerOf(E().locById(x.env.id)) === "unknown") { setOwner(x.env.id, "npc:" + n.id); owns = x.env.name; }
      met.push({ id: n.id, name: n.name, description: n.description, owns });
    } catch (e) { /* a bad line - left out */ }
  }
  return { text: pr.text, met };
}
module.exports = { HOME_KINDS, npcs, saveNpc, removeNpc, npcById, ownerOf, clean, setOwner, label, talkBlock, parseNpc, settle, saveList: keep, dirOf, npcPics, shotLine, promote };
