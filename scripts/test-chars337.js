#!/usr/bin/env node
/* bitGen Studio — 3.337.0: CHARACTERS SHARED BY EVERY PROJECT (lib/characters.js SHARED / migrateShared / clashName, routes/charImport.js
 * GET /api/characters/moved). Tim (verbatim): "character folders should live in root/characters/character name so they will be global ,
 * not just projects"; his answers: keep the id as the folder name; every character in every project; a clash = "add a middle name or
 * DOB reference". Builds old-style projects/<p>/characters/<id>/ folders, moves them, checks, and puts everything back.
 * Run: node scripts/test-chars337.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const core = require("../lib/core");
const C = require("../lib/characters");
const PG = require("../ext/videodock/charimport.js");

const tag = "zz337" + process.pid;
const PA = tag + "-A", PB = tag + "-B", PC = tag + "-C", PN = tag + "-new";
const ids = { a: "c" + tag + "a", b: "c" + tag + "b", c: "c" + tag + "c" };
const NAME = "Zed " + tag;
const MOVED = path.join(C.SHARED, "_moved.json");
const movedBefore = fs.existsSync(MOVED) ? fs.readFileSync(MOVED, "utf8") : null;
function oldChar(project, id, profile) {
  const d = path.join(core.projDir(project), "characters", id); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, profile.name + ".profile"), JSON.stringify(Object.assign({ id }, profile), null, 2));
  fs.writeFileSync(path.join(d, "sheet.png"), "png");
  return d;
}
try {
  check("the characters folder is the app's own characters/ (one for every project)", C.charsRoot() === path.join(core.BASE, "characters") && C.charsRoot(PA) === C.charsRoot(PB) && C.SHARED === C.charsRoot());
  check("clashName: a date of birth first, then the age, then the old project (Tim: a middle name or DOB reference)",
    C.clashName("Anna", { dob: "1990-05-12" }, "B", new Set(["Anna"])) === "Anna (b. 1990-05-12)" && C.clashName("Anna", { age: "34" }, "B", new Set(["Anna"])) === "Anna (age 34)"
      && C.clashName("Anna", {}, "Film B", new Set(["Anna"])) === "Anna (Film B)" && C.clashName("Anna", {}, "", new Set(["Anna", "Anna (2)"])) === "Anna (3)");
  // three old projects: A has Zed + a 🎭 selection; B has a DIFFERENT Zed (age 41) and Bob; C has a copy of A's Zed (same id)
  oldChar(PA, ids.a, { name: NAME, persona: "A's Zed" });
  fs.writeFileSync(path.join(core.projDir(PA), "characters", "cast.json"), JSON.stringify({ active: [ids.a] }));
  oldChar(PB, ids.b, { name: NAME, age: "41", persona: "B's Zed" });
  oldChar(PB, ids.c, { name: "Bob " + tag, persona: "Bob" });
  const copyDir = oldChar(PC, ids.a, { name: NAME, persona: "a copy" });
  fs.mkdirSync(core.projDir(PN), { recursive: true });
  C.migrateShared(true);
  const list = C.list().filter((c) => c.name.includes(tag));
  check("migrateShared: the folders moved into characters/<id>/ (the id stays the folder name), their pictures with them",
    [ids.a, ids.b, ids.c].every((id) => fs.existsSync(path.join(C.SHARED, id))) && fs.existsSync(path.join(C.SHARED, ids.a, "sheet.png")) && !fs.existsSync(path.join(core.projDir(PA), "characters", ids.a)), list.map((c) => c.name));
  const zb = list.find((c) => c.id === ids.b);
  check("…a second character with the same name renamed with its age and marked (nameClash)", zb && zb.name === `${NAME} (age 41)` && zb.nameClash && zb.nameClash.was === NAME && zb.nameClash.project === PB, zb);
  check("…the same id in another project = a copy: left where it was and listed", fs.existsSync(copyDir) && C.movedReport().runs.slice(-1)[0].copies.some((x) => x.project === PC && x.id === ids.a));
  check("…the 🎭 selection moved to projects/<p>/cast.json and still works", fs.existsSync(path.join(core.projDir(PA), "cast.json")) && JSON.stringify(C.activeIds(PA)) === JSON.stringify([ids.a]) && C.cast(PA).map((c) => c.id).join() === ids.a);
  check("…a MOVED.txt in each old characters folder points to the new place", /shared characters folder/.test(fs.readFileSync(path.join(core.projDir(PB), "characters", "MOVED.txt"), "utf8")));
  check("every character in every project: a new project with no selection sees all of them (Tim's answer)", [ids.a, ids.b, ids.c].every((id) => C.cast(PN).some((c) => c.id === id)) && [ids.a, ids.b, ids.c].every((id) => C.cast(PB).some((c) => c.id === id)));
  check("…the same character from any project (readProfile / charDir)", C.readProfile(NAME, PB).id === ids.a && C.charDir(NAME, PN) === path.join(C.SHARED, ids.a));
  const rep = C.movedReport(), last = rep.runs.slice(-1)[0];
  check("_moved.json: the run with what moved, what was renamed and the copies", last.moved.length === 3 && last.renamed.length === 1 && last.renamed[0].now === `${NAME} (age 41)`, last);
  const note = PG.movedNote(rep, "");
  check("the panel's once-only note: renamed (from which project) -> the new name, asking for a middle name or date of birth", new RegExp(`${NAME} \\(from ${PB}\\) → ${NAME} \\(age 41\\)`).test(note) && /middle name or date of birth/.test(note), note);
  check("…told once: movedSeen marks the last run, then the note is empty", C.movedSeen() === true && PG.movedNote(C.movedReport(), C.movedReport().seen) === "");
  check("…nothing renamed = no note", PG.movedNote({ runs: [{ at: "x", moved: [{}], renamed: [] }] }, "") === "");
  // a new character lands in the shared folder
  const nw = C.writeProfile(Object.assign(C.blank("New " + tag), { persona: "n" }), PN);
  check("a new character is written to the shared folder whatever project is open", fs.existsSync(path.join(C.SHARED, nw.id)) && C.list(PA).some((c) => c.id === nw.id));
  C.remove("New " + tag, PN);
  check("…and removed from it", !fs.existsSync(path.join(C.SHARED, nw.id)));
  const routes = []; require("../routes/charImport").mount({ get: (p) => routes.push("GET " + p), post: (p) => routes.push("POST " + p) });
  check("routes: GET /api/characters/moved + POST /api/characters/moved/seen", routes.includes("GET /api/characters/moved") && routes.includes("POST /api/characters/moved/seen"), routes);
  check(".gitignore ignores /characters/ (the user's own), make_zips leaves it out", /^\/characters\/$/m.test(read(".gitignore")) && /! -path "\.\/characters\/\*"/.test(read("scripts/make_zips.sh")));
  check("never in server.js", !/charImport|migrateShared/.test(read("misc/server.js")));
} catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
finally {
  for (const id of Object.values(ids)) fs.rmSync(path.join(C.SHARED, id), { recursive: true, force: true });
  for (const pj of [PA, PB, PC, PN]) fs.rmSync(core.projDir(pj), { recursive: true, force: true });
  if (movedBefore === null) fs.rmSync(MOVED, { force: true }); else fs.writeFileSync(MOVED, movedBefore);
}
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
