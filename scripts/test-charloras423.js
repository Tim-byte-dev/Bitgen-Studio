#!/usr/bin/env node
/* bitGen Studio — 3.423.0 unit tests: 🧬 LoRAs FOR A CHARACTER AND ITS THINGS. Tim (16 Dec, verbatim): "allow me to add loras for the
 * character, location , assets, pets, interests".
 * lib/characterLoras.js (clean, forShot, withTriggers, the files, ofShot), routes/characterLoras.js, routes/index.js (/api/generate and
 * /api/genimage take a character's LoRAs + triggers), static/index.html (a picture render sends its character), static/charmind.js (the tab). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const L = require(path.join(ROOT, "lib", "characterLoras.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const N = require(path.join(ROOT, "lib", "characterNotes.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
require(path.join(ROOT, "static", "charmind.js")); const CM = globalThis.H3CharMind;
const NAME = "Loras423 Sam Price";

// ---------- pure ----------
const E = [
  { id: "a", for: "self", item: "", path: "chars/sam_v2.safetensors", weight: 0.9, kind: "both", trigger: "sampricewoman" },
  { id: "b", for: "assets.info", item: "Ute", path: "things/hilux.safetensors", weight: 0.7, kind: "both", trigger: "whitehiluxute" },
  { id: "c", for: "assets.info", item: "my dog Rex", path: "pets/rex.safetensors", weight: 0.8, kind: "image", trigger: "rexdog" },
  { id: "d", for: "places.info", item: "Bondi beach", path: "places/bondi.safetensors", weight: 0.6, kind: "video", trigger: "" },
  { id: "e", for: "interests.info", item: "surfing", path: "interests/surf.safetensors", weight: 0.5, kind: "both", trigger: "surfing photo" },
];
const v = L.forShot(E, "a woman films herself at Bondi beach with Rex and her surfboard, then surfing", "video");
check("forShot (a video at the beach with Rex, surfing): her own always; the beach (a video LoRA) and surfing (an interest); Rex is pictures-only - not in a video",
  v.loras.map((x) => x.path).join() === "chars/sam_v2.safetensors,places/bondi.safetensors,interests/surf.safetensors" && v.triggers.join("|") === "sampricewoman|surfing photo", v);
const i = L.forShot(E, "a photo of a woman leaning on her ute with her dog Rex", "image");
check("forShot (a picture with the ute and Rex): her own + the ute + Rex, weights kept", i.loras.map((x) => x.path + ":" + x.weight).join() === "chars/sam_v2.safetensors:0.9,things/hilux.safetensors:0.7,pets/rex.safetensors:0.8" && i.used.length === 3, i);
check("…nothing named: her own only; at most 4", L.forShot(E, "a selfie in a cafe", "image").loras.length === 1 && L.forShot(E.concat(E.map((x) => Object.assign({}, x, { path: "x" + x.path }))), "ute rex bondi surfing", "image").loras.length === 4);
check("withTriggers: added once at the end (not when the prompt has them)", L.withTriggers("a woman by her ute.", ["sampricewoman", "whitehiluxute"]) === "a woman by her ute, sampricewoman, whitehiluxute" && L.withTriggers("sampricewoman on a beach", ["sampricewoman"]) === "sampricewoman on a beach");
const bads = [{ path: "" }, { path: "../x.safetensors" }, { path: "a.png" }].map((x) => { try { L.clean(x); return 0; } catch (e) { return e.status; } });
check("clean: a LoRA file only (.safetensors …), no ..; weight clamped -4..4 (0.8 by default); kind both / image / video", bads.join() === "400,400,400" && L.clean({ path: "a.safetensors" }).weight === 0.8 && L.clean({ path: "a.safetensors", weight: 9 }).weight === 4 && L.clean({ path: "a.safetensors", kind: "x" }).kind === "both" && L.clean({ path: "loras\\a.safetensors" }).path === "loras/a.safetensors");
check("page: the \"what it is for\" choices - them, 🎬 a situation (3.464.0), then each line (home, room, place, asset / pet, interest)", JSON.stringify(CM.forChoices([{ for: "assets.info", item: "Ute" }, { for: "interests.info", item: "surfing" }])) === '[{"v":"self|","label":"🧑 Them (always)"},{"v":"situation|","label":"🎬 A situation (keywords)"},{"v":"assets.info|Ute","label":"Asset / pet: Ute"},{"v":"interests.info|surfing","label":"Interest: surfing"}]');

(async () => {
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    N.saveNote(NAME, "assets.info", { lines: [{ text: "Ute", detail: "white" }] });
    N.saveNote(NAME, "interests.info", { lines: [{ text: "surfing" }] });
    // ---------- the files + the routes ----------
    const H = {}; require(path.join(ROOT, "routes", "characterLoras.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => H[k](req, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); } }));
    const g = await call("GET /api/characters/loras", { query: { name: NAME } });
    check("GET: no LoRAs yet; the lines that can have one (the Ute, surfing)", g.ok && g.loras.length === 0 && g.items.map((x) => x.for + ":" + x.item).join() === "assets.info:Ute,interests.info:surfing", g);
    const a1 = await call("POST /api/characters/loras", { body: { name: NAME, do: "add", for: "self", path: "chars/sam.safetensors", weight: 0.9, trigger: "sampricewoman" } });
    const a2 = await call("POST /api/characters/loras", { body: { name: NAME, do: "add", for: "assets.info", item: "Ute", path: "things/hilux.safetensors", kind: "image", trigger: "whitehiluxute" } });
    const a3 = await call("POST /api/characters/loras", { body: { name: NAME, do: "add", for: "assets.info", item: "", path: "x.safetensors" } });
    check("POST add: hers + the Ute's kept in bitgen/loras.json; a thing's needs its line (400)", a2.loras.length === 2 && a3.code === 400 && JSON.parse(fs.readFileSync(path.join(dir, "loras.json"), "utf8")).length === 2, [a2.loras, a3]);
    const id = a2.loras[1].id;
    const u = await call("POST /api/characters/loras", { body: { name: NAME, do: "update", id, for: "assets.info", item: "Ute", path: "things/hilux_v2.safetensors", weight: 0.6, kind: "both", trigger: "whitehiluxute" } });
    check("POST update: the file, weight and kind changed", u.loras[1].path === "things/hilux_v2.safetensors" && u.loras[1].weight === 0.6 && u.loras[1].kind === "both");
    const sh = await call("GET /api/characters/loras/shot", { query: { name: NAME, kind: "video", prompt: "she films herself by her ute" } });
    check("ofShot (🔍 what a shot takes): hers + the Ute's, both triggers", sh.loras.map((x) => x.path).join() === "chars/sam.safetensors,things/hilux_v2.safetensors" && sh.triggers.join() === "sampricewoman,whitehiluxute", sh);
    const rm = await call("POST /api/characters/loras", { body: { name: NAME, do: "remove", id } }), bad = await call("POST /api/characters/loras", { body: { name: NAME, do: "fly" } });
    check("POST remove; a wrong do -> 400; an unknown character -> 404", rm.loras.length === 1 && bad.code === 400 && (await call("GET /api/characters/loras", { query: { name: "Loras423 Nobody" } })).code === 404);
    check("ofShot for an unknown character: none", L.ofShot("Loras423 Nobody", "x", "image").loras.length === 0);
    // ---------- the renders (source) ----------
    const RI = rd("routes", "index.js"), IX = rd("static", "index.html"), CJ = rd("static", "charmind.js"), SV = rd("misc", "server.js");
    check("/api/generate: a character's shot (f.character) adds its LoRAs to the video's extra LoRAs and its triggers to the prompt",
      // 3.450.2: those that fit the video style's model family (CL.fitting)
      /if \(f\.character\) \{ try \{ const CL = require\("\.\.\/lib\/characterLoras"\), cl = CL\.ofShot\(String\(f\.character\)\.slice\(0, 120\), prompt, "video"\), ft = CL\.fitting\(cl\.loras, videoStyle, "video"\); charLoraNote = \[CL\.usedNote\([^;]*\.join\(" · "\); \/\* 3\.464\.0[^*]*\*\/ if \(ft\.loras\.length\) \{ extraV = extraV\.concat\(tempLoras\.normalize\(ft\.loras\)\); prompt = CL\.withTriggers\(prompt, cl\.triggers\); \}/.test(RI)
      && RI.indexOf('cl = CL.ofShot(String(f.character)') < RI.indexOf("if (extraV.length) {"));
    check("/api/genimage: b.character -> its LoRAs after the temporary ones, the triggers in the prompt; the page sends the character with a picture",
      /cl = CL\.ofShot\(String\(b\.character\)\.slice\(0, 120\), prompt, "image"\); charLoras = cl\.loras; charLoraUsed = cl\.used; prompt = CL\.withTriggers\(prompt, cl\.triggers\)/.test(RI) && /const extra = tempLoras\.normalize\(b\.extra_loras\)\.concat\(tempLoras\.normalize\(charLoras\)\)/.test(RI)
      && /if \(window\.H3GenNow && window\.H3GenNow\.character\) body\.character = String\(window\.H3GenNow\.character\)/.test(IX));
    check("the editor: 🧬 LoRAs tab (data-mind=loras) - for, ComfyUI's loras dropdown, weight, pictures / videos, trigger, ✕ Sure?",
      /data-chtab="chTabLoras"[^>]*>🧬 (Model &amp; )?LoRAs</.test(IX) && /<div id="chTabLoras" class="chtab" data-mind="loras"/.test(IX) && /root\.cmCombo\(combo, inp, \["loras"\], \{ blank: "— pick a LoRA —", title: "Select a LoRA", onChange: save \}\)/.test(CJ) && /mltrig/.test(CJ) && /✕ Sure\?/.test(CJ));
    check("routes/characterLoras.js mounted from routes/index.js - never server.js", /require\("\.\/characterLoras"\)\.mount\(app\)/.test(RI) && !/characterLoras/.test(SV));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
