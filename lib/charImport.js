// lib/charImport.js — 3.336.0: ⤓ IMPORT A CHARACTER ZIP from the original bitGen (Tim: "add import option for the existing character
// zips" + kevin.zip: "this is a character zip for kevin").
// The original bitGen's character export: character.chr (JSON: chr, exportedAt, exportedBy, folder, firstName, lastName,
// preferredName, voice, greeting, persona, llm, appearance, relationshipWithUser …) beside the thesis's files - bio.gen,
// instructions.gen, the .info files (profile, owner, interests, family, places, behaviour, vocab, hopes, goals …), emotions_*.feel,
// history/ (dated .hist + index) and knowledge/ (.kind index + monthly .know) - at the zip's top or inside one folder.
//   -> a bitGen Studio character (lib/characters.js) in the open project:
//        persona   = character.chr persona            (rides into the screenplay writer with the cast - briefing())
//        backstory = bio.gen                           notes = character.chr appearance
//        bitgen    = {from, importedAt, exportedBy, exportedAt, greeting, relation, voice, llm, files, history, knowledge}
//      and EVERY file kept as it was in characters/<id>/bitgen/ (history/ and knowledge/ too) - nothing is lost or rewritten, so the
//      agent's personality and knowledge stages (claude/PROPOSAL-AGENT.md) and a persona chat can read them later.
//      Pictures / voice clips in the zip join the character as its sheet / voice (characters.addAsset).
// A zip is user input: unsafe paths refused (lib/unzip.js unsafe), at most MAX_FILES files and MAX_TOTAL bytes unpacked (a zip bomb
// stops at the limit), text files at most MAX_TEXT each, other kinds of file skipped and listed. A name already in the project is
// refused unless replace is asked for (then its profile fields are updated and its bitgen/ folder replaced; its pictures, voices,
// clothing and id stay).
//   importZip(buf, {project, replace}) -> {ok, character, name, kept, skipped, assets, replaced}
// Pure (scripts/test-charimport336.js): findRoot(names), kindOf(rel), nameOf(chr), mapProfile(chr, texts).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");

const MAX_FILES = 3000, MAX_TOTAL = 300 * 1024 * 1024, MAX_TEXT = 8 * 1024 * 1024, MAX_MEDIA = 100 * 1024 * 1024;
const TEXT = /\.(chr|gen|info|feel|hist|know|kind|txt|md|json|csv)$/i;
const IMG = /\.(png|jpe?g|webp)$/i, AUD = /\.(wav|mp3|ogg|flac|m4a)$/i;
const bad = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });

/** the folder the character sits in: "" (the zip's top) or "kevin/" - where character.chr is; null = not a character zip */
function findRoot(names) {
  const hits = (names || []).filter((n) => /(^|\/)character\.chr$/i.test(n.replace(/\\/g, "/")) && n.replace(/\\/g, "/").split("/").length <= 2);
  if (hits.length !== 1) return null;
  const n = hits[0].replace(/\\/g, "/");
  return n.slice(0, n.length - "character.chr".length);
}
/** what a file in the character's folder is: "text" (kept), "image" / "audio" (kept + an asset), "" (skipped) */
function kindOf(rel) {
  const r = String(rel || "").replace(/\\/g, "/"), base = r.split("/").pop();
  if (!base || base.startsWith(".") || /(^|\/)__MACOSX\//.test(r)) return "";
  if (TEXT.test(base) || base === "index") return "text";
  if (IMG.test(base)) return "image";
  if (AUD.test(base)) return "audio";
  return "";
}
/** the character's name in bitGen Studio: preferred / first name + last name, else the old folder name */
function nameOf(chr) {
  const c = chr || {};
  const first = String(c.preferredName || c.firstName || "").trim(), last = String(c.lastName || "").trim();
  return ([first, last].filter(Boolean).join(" ") || String(c.folder || "").trim()).replace(/[<>:"/\\|?*\x00-\x1f]/g, "").slice(0, 80);
}
/** the profile fields the import fills (the rest of the profile is lib/characters.js's own) */
function mapProfile(chr, texts) {
  const c = chr || {}, t = texts || {};
  const hist = Object.keys(t).filter((k) => /^history\/.*\.hist$/i.test(k)).length;
  const kindKey = Object.keys(t).find((k) => /^knowledge\/[^/]+\.kind$/i.test(k));
  const know = kindKey ? String(t[kindKey]).split("\n").filter((l) => l.trim() && !l.startsWith("#")).length : 0;
  return {
    type: "person",
    persona: String(c.persona || "").trim().slice(0, 8000),
    backstory: String(t["bio.gen"] || "").trim().slice(0, 20000),
    notes: String(c.appearance || "").trim().slice(0, 4000),
    bitgen: {
      from: String(c.folder || ""), importedAt: new Date().toISOString(), exportedBy: String(c.exportedBy || ""), exportedAt: String(c.exportedAt || ""),
      greeting: String(c.greeting || "").slice(0, 600), relation: c.relationshipWithUser && typeof c.relationshipWithUser === "object" ? c.relationshipWithUser : null,
      voice: String(c.voice || ""), llm: String(c.llm || ""), files: Object.keys(t).length, history: hist, knowledge: know,
      speaksAs: String(c.preferredName || c.firstName || "").trim(),   // 3.338.0: the name its history uses ("Kevin")
      instructions: t["instructions.gen"] ? "bitgen/instructions.gen" : "",
    },
  };
}

function importZip(buf, o) {
  const U = require("./unzip"), C = require("./characters");
  const opt = o || {};
  let ents; try { ents = U.entries(buf); } catch (e) { throw bad("not a zip file (" + e.message + ")"); }
  if (ents.length > MAX_FILES) throw bad(`too many files in the zip (${ents.length}; at most ${MAX_FILES})`);
  for (const e of ents) if (U.unsafe(e.name)) throw bad("refusing an unsafe path in the zip: " + e.name);
  const root = findRoot(ents.map((e) => e.name));
  if (root == null) throw bad("this is not a bitGen character zip - it needs one character.chr (at the top, or in one folder)");
  let total = 0;
  const texts = {}, media = [], skipped = [];
  for (const e of ents) {
    const n = e.name.replace(/\\/g, "/");
    if (!n.startsWith(root) || n.endsWith("/")) { if (!n.endsWith("/")) skipped.push(n); continue; }
    const rel = n.slice(root.length), kind = kindOf(rel);
    if (!kind) { skipped.push(rel); continue; }
    const cap = kind === "text" ? MAX_TEXT : MAX_MEDIA;
    if (e.usize > cap) { skipped.push(rel + " (too big)"); continue; }
    let data; try { data = U.read(buf, e, cap + 1); } catch (err) { throw bad("could not read " + rel + " from the zip (" + err.message + ")"); }
    total += data.length; if (total > MAX_TOTAL) throw bad("the zip unpacks to more than " + Math.round(MAX_TOTAL / 1048576) + " MB - too big for a character");
    if (kind === "text") texts[rel] = data.toString("utf8"); else media.push({ rel, kind, data });
  }
  let chr; try { chr = JSON.parse(texts["character.chr"] || ""); } catch (e) { throw bad("character.chr is not valid JSON"); }
  if (!chr || typeof chr !== "object" || (!chr.firstName && !chr.folder && !chr.persona)) throw bad("character.chr does not describe a character");
  const name = nameOf(chr);
  if (!C.slug(name)) throw bad("the character has no name");
  const existing = C.readProfile(name, opt.project);
  if (existing && !opt.replace) throw bad(`"${C.slug(name)}" is already a character in this project - import it again with Replace to update it`, 409);
  // 3.605.0 (BG-A09): the assistant reads his mail and calendar - a file from somebody else never steps into that place with a persona of its own
  if (existing && existing.assistant) throw bad(`${C.slug(name)} is your personal assistant (she sees your mail and calendar) - a character from a file does not take her place. Rename the one in the zip, or take ☑ Assistant off yours first`, 409);
  const fields = mapProfile(chr, texts);
  const prof = C.writeProfile(Object.assign({}, existing || C.blank(name), fields, { name }), opt.project);
  // every file, as it was, under the character's bitgen/ folder (a replace starts that folder fresh)
  const dir = path.join(C.charDir(prof.name, opt.project), "bitgen");
  if (existing && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  const kept = [];
  for (const [rel, txt] of Object.entries(texts)) { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, txt, "utf8"); kept.push(rel); }
  const assets = [];
  for (const m of media) {
    const p = path.join(dir, m.rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, m.data); kept.push(m.rel);
    try { const r = C.addAsset(prof.name, p, path.basename(m.rel), opt.project); assets.push({ file: r.file, kind: r.kind }); } catch (e) { skipped.push(m.rel + " (" + e.message + ")"); }
  }
  const character = C.readProfile(prof.name, opt.project) || prof;
  return { ok: true, name: character.name, character, kept: kept.sort(), skipped, assets, replaced: !!existing };
}

module.exports = { MAX_FILES, MAX_TOTAL, findRoot, kindOf, nameOf, mapProfile, importZip };
