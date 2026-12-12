#!/usr/bin/env node
/* bitGen Studio — 3.336.0: ⤓ IMPORT A CHARACTER ZIP from the original bitGen (lib/charImport.js, routes/charImport.js,
 * ext/videodock/charimport.js). Tim (verbatim): "add import option for the existing character zips" + "this is a character zip
 * for kevin". The fixture is MADE HERE in the old bitGen's layout (character.chr, bio.gen, instructions.gen, .info files, a .feel,
 * history/ with an index, knowledge/ .kind + .know) - no one's real character is in the repository.
 * Run: node scripts/test-charimport336.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const CI = require("../lib/charImport");
const Z = require("../lib/zipWrite");
const C = require("../lib/characters");
const core = require("../lib/core");
const PG = require("../ext/videodock/charimport.js");

const PROJECT = "zz-charimport336-" + process.pid;
const chr = { chr: 1, exportedAt: "2026-07-27T09:00:00.000Z", exportedBy: "Tester", folder: "maya", firstName: "Maya", lastName: "Testwell", preferredName: "",
  voice: "", greeting: "Hello - where were we?", persona: "Maya is a careful geologist who explains rocks by their history.", llm: "", appearance: "A woman in her forties, short dark hair, field jacket.",
  relationshipWithUser: { relation: "friend", name: "Sam", about: "An old friend." } };
const files = (prefix, extra) => Object.assign({
  "character.chr": JSON.stringify(chr, null, 2), "bio.gen": "Maya Testwell was born in a fictional town.\nShe studied geology.", "instructions.gen": "You are Maya.",
  "interests.info": "# interests.info - topic | where | date\nfossils | a beach walk | 2026-07-27\n", "places.info": "her lab | 0 | foot:0 | | | \n",
  "emotions_2026-07.feel": "2026-07-27T05:49:01Z | calm | 1 | a quiet day\n", "history/index": "# index\nday | 2026-07-27 | 2026-07-27.hist\n",
  "history/2026-07-27.hist": "Conversation with Maya\n[3:32 pm] You: hi\n[3:32 pm] Maya: Hello.\n", "knowledge/maya.kind": "abc123\tok\trocks\trock,stone\nxyz789\tok\tmaps\tmap\n",
  "knowledge/maya_2026-07.know": "## abc123 | rocks | What she knows\n_2026-07-27_\nRocks are old.\n", "notes.docx": "not a character file", "sheet.png": "PNGBYTES",
}, extra || {});
const zipOf = (prefix, extra) => Z.zip(Object.entries(files(prefix, extra)).map(([n, d]) => ({ name: prefix + n, data: Buffer.isBuffer(d) ? d : Buffer.from(d), deflate: true })));
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");

try {
  // ---- pure
  check("findRoot: character.chr at the top = \"\", in one folder = \"maya/\"", CI.findRoot(["character.chr", "bio.gen"]) === "" && CI.findRoot(["maya/character.chr", "maya/bio.gen"]) === "maya/");
  check("…none, two, or deeper than one folder = not a character zip (null)", CI.findRoot(["bio.gen"]) === null && CI.findRoot(["a/character.chr", "b/character.chr"]) === null && CI.findRoot(["a/b/character.chr"]) === null);
  check("kindOf: the thesis's files are text (+ history/index), pictures / voices kept as assets, the rest skipped", ["character.chr", "bio.gen", "x.info", "e_2026-07.feel", "history/2026-07-27.hist", "history/index", "knowledge/k.kind", "knowledge/k_2026-07.know"].every((f) => CI.kindOf(f) === "text")
    && CI.kindOf("face.png") === "image" && CI.kindOf("voice.wav") === "audio" && CI.kindOf("notes.docx") === "" && CI.kindOf("__MACOSX/x.info") === "" && CI.kindOf(".DS_Store") === "");
  check("nameOf: preferred / first + last name, else the old folder", CI.nameOf(chr) === "Maya Testwell" && CI.nameOf({ preferredName: "Mo", firstName: "Maya", lastName: "T" }) === "Mo T" && CI.nameOf({ folder: "kevin" }) === "kevin");
  const mp = CI.mapProfile(chr, files(""));
  check("mapProfile: persona from character.chr, backstory = bio.gen, notes = appearance, bitgen = where it came from + what came", mp.persona === chr.persona && /born in a fictional town/.test(mp.backstory) && mp.notes === chr.appearance
    && mp.bitgen.from === "maya" && mp.bitgen.greeting === chr.greeting && mp.bitgen.relation.name === "Sam" && mp.bitgen.history === 1 && mp.bitgen.knowledge === 2 && mp.bitgen.instructions === "bitgen/instructions.gen", mp);

  // ---- the import, into a throwaway project
  fs.mkdirSync(core.projDir(PROJECT), { recursive: true });
  let r = CI.importZip(zipOf("", { "sheet.png": PNG }), { project: PROJECT });
  const prof = C.readProfile("Maya Testwell", PROJECT), dir = C.charDir("Maya Testwell", PROJECT);
  check("importZip: a character Maya Testwell in the project, persona / backstory / notes filled", r.ok && prof && prof.persona === chr.persona && /studied geology/.test(prof.backstory) && prof.notes === chr.appearance && prof.type === "person", r.ok ? prof : r);
  check("…EVERY character file kept as it was under the character's bitgen/ folder (history/ and knowledge/ too)", ["character.chr", "bio.gen", "instructions.gen", "interests.info", "places.info", "emotions_2026-07.feel", "history/index", "history/2026-07-27.hist", "knowledge/maya.kind", "knowledge/maya_2026-07.know"]
    .every((f) => fs.existsSync(path.join(dir, "bitgen", f))) && fs.readFileSync(path.join(dir, "bitgen", "history", "2026-07-27.hist"), "utf8") === files("")["history/2026-07-27.hist"], r.kept);
  check("…a picture in the zip joins the character as its sheet; other files skipped and listed", r.assets.length === 1 && r.assets[0].kind === "images" && prof.images.includes("sheet.png") && r.skipped.includes("notes.docx"), { assets: r.assets, skipped: r.skipped });
  check("…the profile says where it came from (bitgen: from, exportedBy, files, history, knowledge)", prof.bitgen && prof.bitgen.from === "maya" && prof.bitgen.exportedBy === "Tester" && prof.bitgen.history === 1 && prof.bitgen.files >= 10, prof.bitgen);
  check("…its persona and backstory ride into the screenplay writer's briefing when it is in the cast", (() => { C.setActive([prof.id], PROJECT); const b = C.briefing(PROJECT); return /Maya Testwell/.test(b) && /careful geologist/.test(b) && /fictional town/.test(b); })(), C.briefing(PROJECT).slice(0, 300));
  let e409 = null; try { CI.importZip(zipOf(""), { project: PROJECT }); } catch (e) { e409 = e; }
  check("a second import of the same name is refused (409) unless Replace", e409 && e409.status === 409 && /already a character/.test(e409.message), e409 && e409.message);
  const id0 = prof.id;
  fs.writeFileSync(path.join(dir, "bitgen", "old-only.info"), "x");
  const chr2 = Object.assign({}, chr, { persona: "Maya, updated." });
  r = CI.importZip(Z.zip(Object.entries(Object.assign(files(""), { "character.chr": JSON.stringify(chr2) })).map(([n, d]) => ({ name: n, data: Buffer.from(d) }))), { project: PROJECT, replace: true });
  const p2 = C.readProfile("Maya Testwell", PROJECT);
  check("…Replace: the persona updated, the same id, its picture kept, the bitgen/ folder started fresh", r.replaced && p2.persona === "Maya, updated." && p2.id === id0 && p2.images.includes("sheet.png") && !fs.existsSync(path.join(dir, "bitgen", "old-only.info")), { r: r.replaced, p2 });
  r = CI.importZip(zipOf("otherfolder/"), { project: PROJECT, replace: true });
  check("a zip with the character inside one folder imports the same way", r.ok && r.kept.includes("history/index"));
  const refuse = (buf, rx) => { try { CI.importZip(buf, { project: PROJECT, replace: true }); return false; } catch (e) { return rx.test(e.message) && e.status === 400; } };
  check("refused: not a zip", refuse(Buffer.from("hello"), /not a zip/));
  check("refused: a zip with no character.chr", refuse(Z.zip([{ name: "bio.gen", data: Buffer.from("x") }]), /not a bitGen character zip/));
  check("refused: an unsafe path (..) - nothing written", refuse(Z.zip([{ name: "character.chr", data: Buffer.from(JSON.stringify(chr)) }, { name: "../evil.info", data: Buffer.from("x") }]), /unsafe path/));
  check("refused: character.chr that is not JSON / not a character", refuse(Z.zip([{ name: "character.chr", data: Buffer.from("{nope") }]), /not valid JSON/) && refuse(Z.zip([{ name: "character.chr", data: Buffer.from("{}") }]), /does not describe/));

  // ---- the page's note + wiring
  check("charimport.js summary(): who came in (updated), how many files, skipped, refused", /imported Maya Testwell - 3 files, 1 picture \/ voice/.test(PG.summary([{ ok: true, name: "Maya Testwell", kept: [1, 2, 3], assets: [1], skipped: ["a"] }]))
    && /1 file skipped/.test(PG.summary([{ ok: true, name: "M", kept: [1], skipped: ["a"] }])) && /not imported: k\.zip: kept the one/.test(PG.summary([{ ok: false, file: "k.zip", error: "kept the one already there" }])));
  const vd = JSON.parse(read("ext/videodock/ext.json")).scripts;
  check("ext.json: charimport.js loaded first (it needs window.bgCharacters only when used; characters.js -> audioseg.js and storyboard.js -> sbgrid.js last stay as they are pinned)", vd[0] === "charimport.js" && vd[vd.length - 1] === "sbgrid.js" && vd.indexOf("audioseg.js") === vd.indexOf("characters.js") + 1);
  check("the character bar: ⤓ IMPORT (chImport) after 🖼 NEW, its .zip picker (multiple)", /id="chNewPic"[\s\S]*id="chImport"[\s\S]*id="chImportFile"[^>]*accept="\.zip[^"]*"[^>]*multiple/.test(read("ext/videodock/dock.html")));
  check("routes/index.js mounts routes/charImport.js; never in server.js", /require\("\.\/charImport"\)\.mount\(app\)/.test(read("routes/index.js")) && !/charImport/.test(read("misc/server.js")));
  const routes = []; require("../routes/charImport").mount({ get: (p) => routes.push("GET " + p), post: (p) => routes.push("POST " + p) });
  check("…POST /api/characters/import", routes.includes("POST /api/characters/import"), routes);
} catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
finally {
  try { C.remove("Maya Testwell", PROJECT); } catch (e) { /* fine */ }   // 3.337.0: characters live in the shared folder, not the project
  try { fs.rmSync(core.projDir(PROJECT), { recursive: true, force: true }); } catch (e) { /* fine */ }
}
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
