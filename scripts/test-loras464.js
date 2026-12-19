#!/usr/bin/env node
/* 3.464.0 - Tim (19 Dec): "can we change lora's dynamically, we keep the characters lora/refmod the same all the time but we use different
 * loras depending on the situation. we add a list of loras to the character editor, different locations, clothing, actions etc and keywords
 * for each one, then depending on the keywords it will load up to 3 loras at the preset weights" + "4 should be max because of the shift if
 * too many" + "the character should deliberately write what fits + the keywords for the lora it is using" + location LoRAs "shared by every
 * character except for their homes".
 *  1. lib/characterLoras.js forShot: their own always; a situation by its keywords (whole words), a clothing LoRA while it is worn, the
 *     location's LoRAs, one its model named - the best fits, 4 at most, at the preset weights; usedNote says which and why.
 *  2. situationsAsk / withNamed / the LORAS: line (lib/characterSelfie.js parse) - it writes the situation and its keywords.
 *  3. lib/envLibrary.js a location's LoRAs (the whole place / one part) - and ofShot reads what it wears and where it is at render time.
 *  4. The editors: the character's 🧬 rows (situation, category, name, keywords), the 🌍 location's LoRAs; routes/index.js logs the why. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const CL = require(path.join(ROOT, "lib", "characterLoras.js")), E = require(path.join(ROOT, "lib", "envLibrary.js"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "loras464-")); E.useBase(TMP); E.resetMigrate();
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), D = require(path.join(ROOT, "lib", "characterDay.js")), L = require(path.join(ROOT, "lib", "characterLook.js"));
const NAME = "Loras464 Riley " + process.pid;
const e = (x) => CL.clean(x);
(async () => {
  try {
    // ---- 1. the picker
    const self = e({ for: "self", path: "chars/riley.safetensors", weight: 0.9 });
    const run = e({ for: "situation", item: "running", cat: "action", keywords: "running, jogging, sprint", path: "act/run.safetensors", weight: 0.6 });
    const rain = e({ for: "situation", item: "rain at night", cat: "lighting", keywords: ["rain", "wet street"], path: "light/rain.safetensors", weight: 0.5 });
    const dance = e({ for: "situation", item: "dancing", cat: "action", keywords: "dancing, dance", path: "act/dance.safetensors", weight: 0.6 });
    const dress = e({ for: "wardrobe.info", item: "Red dress - long satin", path: "cloth/reddress.safetensors", weight: 0.7 });
    const vid = e({ for: "situation", item: "slow motion", keywords: "slow motion", path: "vid/slowmo.safetensors", kind: "video" });
    const all = [self, run, rain, dance, dress, vid];
    check("clean(): a situation keeps its category, name and keywords (lower case, no repeats); other rows a category of none", run.cat === "action" && run.item === "running" && run.keywords.join() === "running,jogging,sprint" && dress.cat === "" && self.item === "");
    check("hits(): whole words and phrases only - \"run\" is not \"runway\", \"wet street\" as a phrase", CL.hits("a runway show", ["run"]) === 0 && CL.hits("jogging down the wet street", run.keywords.concat(rain.keywords)) === 2);
    const r1 = CL.forShot(all, "a woman jogging in the park", "image");
    check("their own always + a situation its keywords name, at the preset weights", r1.loras.map((l) => l.path + "@" + l.weight).join() === "chars/riley.safetensors@0.9,act/run.safetensors@0.6", r1);
    const r2 = CL.forShot(all, "a woman sitting in a cafe", "image", { outfit: { text: "Red dress - long satin", id: "w1" } });
    check("a clothing LoRA rides while it WEARS that line - the prompt need not say \"dress\"", r2.loras.map((l) => l.path).join() === "chars/riley.safetensors,cloth/reddress.safetensors" && r2.used[1].why === "wearing it", r2);
    const env = [{ path: "loc/grill.safetensors", weight: 0.7, kind: "both", keywords: [], at: "Ocean Grill" }];
    const r3 = CL.forShot(all, "she is dancing in the rain on the wet street, jogging home", "image", { outfit: { text: "Red dress" }, env });
    check("4 at most: their own + the 3 best (worn 10, rain 2 keywords, the location 4 …) - the rest left out", r3.loras.length === 4 && r3.loras[0].path === "chars/riley.safetensors" && r3.used.map((u) => u.path).join() === "chars/riley.safetensors,cloth/reddress.safetensors,light/rain.safetensors,loc/grill.safetensors", r3.used);
    const r4 = CL.forShot(all, "she smiles", "image", { named: ["dancing"] });
    check("one its model chose on its LORAS: line rides even before its keywords are in", r4.used.some((u) => u.path === "act/dance.safetensors" && /chose it/.test(u.why)));
    check("a video-only situation never on a picture; on a video it does", !CL.forShot(all, "in slow motion", "image").loras.some((l) => l.path === "vid/slowmo.safetensors") && CL.forShot(all, "in slow motion", "video").loras.some((l) => l.path === "vid/slowmo.safetensors"));
    check("usedNote: the Queue row's line - which and why", CL.usedNote(r3.used) === "loaded: riley.safetensors (their own), reddress.safetensors (wearing it), rain.safetensors (keywords), grill.safetensors (at Ocean Grill)", CL.usedNote(r3.used));
    let threw = ""; try { CL.add(TMP, { for: "situation", item: "x", path: "a.safetensors" }); } catch (er) { threw = er.message; }
    check("a situation with no keywords is refused (they are what load it)", /needs keywords/.test(threw), threw);
    // ---- 2. it writes what fits
    const ask = CL.situationsAsk(all, "image");
    check("situationsAsk: its situations for this kind with their keywords; the LORAS: line asked for, at most 3", /YOUR LoRA SITUATIONS/.test(ask) && /- running \(action\): running, jogging, sprint/.test(ask) && /- rain at night \(lighting\): rain, wet street/.test(ask) && !/slow motion/.test(ask) && /LORAS: <name>/.test(ask) && /at most 3/.test(ask), ask);
    check("withNamed: a named situation whose keywords the prompt lacks gets its first keyword; one already there is left", CL.withNamed("a woman in the park.", all, ["running", "rain at night"]) === "a woman in the park, running, rain." && CL.withNamed("she is jogging", all, ["running"]) === "she is jogging");
    const pr = S.parse("NOW: out for a run\nSAY: Morning!\nLORAS: running, rain at night\nPROMPT: a woman in the park");
    check("the shot's LORAS: line is read (none = none)", pr.loras.join("|") === "running|rain at night" && S.parse("LORAS: none\nPROMPT: x").loras.length === 0, pr);
    // ---- 3. the location's LoRAs + render time
    const grill = E.saveLocation({ name: "Ocean Grill", kind: "restaurant" }), bar = grill.subs.find((s) => s.name === "Bar");
    E.saveLocLora(grill.id, { path: "loc/grill.safetensors", weight: 0.7 }); E.saveLocLora(grill.id, { path: "loc/bar_neon.safetensors", weight: 0.5, sub: bar.id, keywords: "neon" });
    const g = E.locById(grill.id);
    check("a location's LoRAs: the whole place's always, a part's only when the words are in that part", E.lorasFor(g, "at the dining room table").map((x) => x.path).join() === "loc/grill.safetensors" && E.lorasFor(g, "at the bar, neon lights").map((x) => x.path + "|" + x.at).join() === "loc/grill.safetensors|Ocean Grill,loc/bar_neon.safetensors|Ocean Grill - Bar");
    let bad = ""; try { E.saveLocLora(grill.id, { path: "../evil.safetensors" }); } catch (er) { bad = er.message; }
    check("a path out of the loras folder is refused", /pick a LoRA file/.test(bad), bad);
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she/her" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    for (const x of [self, run, dress]) CL.add(dir, x);
    const st = L.load(dir, Date.now()); st.outfit = { text: "Red dress - long satin", id: "", since: Date.now() }; L.save(dir, st);
    D.fromTalk(dir, { name: NAME }, "where are you?", "We're at Ocean Grill now!", Date.now());
    const sh = CL.ofShot(NAME, "a woman sitting at the bar under neon lights", "image");
    check("at render time: their own + the dress she wears + Ocean Grill's + its bar's (neon) - 4", sh.used.map((u) => u.path).join() === "chars/riley.safetensors,cloth/reddress.safetensors,loc/bar_neon.safetensors,loc/grill.safetensors", sh.used);
    // the shot: its model sees the situations and names one
    let seen = null;
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "NOW: off for a run\nSAY: Catch me!\nLORAS: running\nPROMPT: a selfie of a woman on the beach path, morning light" }; } });
    const last = seen.messages[seen.messages.length - 1].content;
    check("its model is told its situations; it named running - the keyword is in the prompt (so the render loads it)", /YOUR LoRA SITUATIONS/.test(last) && /- running \(action\)/.test(last) && /running/.test(r.prompt) && r.loras.join() === "running", { prompt: r.prompt, loras: r.loras });
    // ---- 4. the editors + the log
    const CM = fs.readFileSync(path.join(ROOT, "static", "charmind.js"), "utf8"), ED = fs.readFileSync(path.join(ROOT, "ext", "envdock", "envdock.js"), "utf8"), RI = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("the character's 🧬 rows: 🎬 a situation, its category, name and keywords; Clothing (while worn)", /🎬 A situation \(keywords\)/.test(CM) && /class="mlcat"/.test(CM) && /class="mlname"/.test(CM) && /class="mlkeys"/.test(CM) && /"wardrobe\.info": "Clothing \(while worn\)"/.test(CM));
    check("the 🌍 location's LoRAs (the whole place / one part, keywords, trigger); the Queue row says which rode and why", /🧬 LoRAs of this place/.test(ED) && /class="evdlsub"/.test(ED) && /\/api\/env\/lora/.test(ED) && (RI.match(/usedNote\(/g) || []).length >= 2);
  } catch (er) { fail++; console.log("FAIL: crashed " + (er.stack || er)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (er) { /* left */ } try { C.remove && C.remove(NAME); } catch (er) { /* left */ } E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
