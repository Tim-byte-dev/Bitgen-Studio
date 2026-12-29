#!/usr/bin/env node
/* bitGen Studio 3.348.0: 📖 the LLM reads the Help (NEW lib/helpRecall.js - the chat docker, the 💬 LLM chat, a character's talk), the quick
 * prompt is the 💬 LLM chat, and its 🎭 ▾ - the bitGen assistant or one of your characters (a specialist with its own LLM / memory), with
 * ＋ Add new… and ⤓ Import… last (static/quickchat.js, lib/quickChat.js talkWith, routes/quickChat.js /api/quick/talk). Tim: "do we have a help
 * file in bitgen. give llm access to the help file, so when user is looking for help the llm can assist properly, change quickpromt to llm
 * chat, add a dropdown with our list of characters, with add new and import as the last 2 items in the dropdown. So we can use our
 * specialist for specialty jobs". The real run: scripts/test-llmchat348-ui.js. */
"use strict";
process.env.H3_WORKSPACE = require("os").tmpdir();
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const H = require(path.join(ROOT, "lib", "helpRecall.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
(async () => {
  const MD = "# Guide\n\n## The image editor\n\nIntro words.\n\n### 🧩 The Puzzle tool (3.329.0)\n\nClick a layer with the Puzzle tool (key G) to cut it into jigsaw pieces.\n\n![pic](x.png)\n\n### Layers\n\nThe Layers panel lists every layer.\n\n## Audio\n\n" + "Music is made in the Audio docker, with its styles and its lyrics.\n\n".repeat(80);
  const cs = H.chunks(MD);
  check("the Help cut into its ## / ### sections, pictures left out, a long one in pieces (its heading on each)",
    cs.some((c) => c.title === "🧩 The Puzzle tool (3.329.0)" && /key G/.test(c.text) && !/x\.png/.test(c.text)) && cs.filter((c) => c.title === "Audio").length >= 2 && cs.every((c) => c.len <= 1600 * 1.6), cs.map((c) => [c.title, c.len]));
  const ix = H.index(MD), top = H.search(ix, "how do I cut a picture into jigsaw pieces?", 2);
  check("the search: the piece whose words (its heading's three times) fit best comes first", top.length && top[0].chunk.title.startsWith("🧩 The Puzzle tool"), top.map((t) => [t.chunk.title, t.score]));
  check("terms: small / common words out, a plural s off", H.terms("How do I add LoRAs to the layers in bitGen?").join() === "add,lora,layer", H.terms("How do I add LoRAs to the layers in bitGen?"));
  check("helpy: 'how do I', 'where is', 'why is', a docker / menu / setting… sound like help; a story or a poem does not",
    ["how do I add a LoRA", "where is the puzzle tool", "why is my render black", "which menu has Refit"].every(H.helpy) && !["write me a poem about the sea", "make the hero walk into the forest at night"].some(H.helpy));
  const n1 = H.noteFor(ROOT, "how do I make stained glass with a picture behind it?"), n2 = H.noteFor(ROOT, "write me a poem about the sea"), n3 = H.noteFor(ROOT, "lip sync");
  check("the real Help (docs/USAGE.md): a help question gets its fitting sections + the rule (answer from them, never invent a button); a poem gets nothing; a strong topic match (lip sync) gets them without a question",
    /^\n\nBITGEN STUDIO'S GUIDE/.test(n1) && /Stained glass/i.test(n1) && /never invent a button/.test(n1) && n1.length < 5600 && n2 === "" && /Lip sync/i.test(n3), [n1.length, n2.length, n3.length]);
  const IDX = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8"), QC = fs.readFileSync(path.join(ROOT, "lib", "quickChat.js"), "utf8"), CM = fs.readFileSync(path.join(ROOT, "lib", "characterMind.js"), "utf8");
  check("the Help rides: the chat docker's system message (/api/chat), the 💬 LLM chat's, a character's own talk",
    /\+ require\("\.\.\/lib\/helpRecall"\)\.noteFor\(core\.BASE, text\)/.test(IDX) && /CONTEXTS\[c\]\.note \+ require\("\.\/helpRecall"\)\.noteFor\(core\.BASE, t\)/.test(QC) && /require\("\.\/helpRecall"\)\.noteFor\(core\.BASE \|\| path\.join\(__dirname, "\.\."\), text\)/.test(CM) && /\+ help \}\]/.test(CM));
  // the LLM chat with a fake LLM / a fake character - the files put back after
  const Q = require(path.join(ROOT, "lib", "quickChat.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const dir = path.join(core.pDir("chat"), "quick"), keep = {};
  for (const f of ["general.json", "char-specialist-348.json"]) { const p = path.join(dir, f); keep[f] = fs.existsSync(p) ? fs.readFileSync(p) : null; }
  try {
    let seen = null; Q.setComplete(async (y) => { seen = y; return { ok: true, text: "Use the Puzzle tool." }; });
    const r = await Q.chat("general", "how do I make stained glass with a picture behind it?", {});
    check("💬 the LLM chat's assistant gets the Help that fits in its system message", r.ok && /BITGEN STUDIO'S GUIDE/.test(seen.messages[0].content) && /Stained glass/i.test(seen.messages[0].content));
    let got = null; Q.setTalk(async (y) => { got = y; return { ok: true, name: y.name, reply: "Rim light from behind, " + y.turns.length + " turns.", llm: "x.gguf" }; });
    const a = await Q.talkWith("Specialist 348", "light this portrait"), b2 = await Q.talkWith("Specialist 348", "and the background?");
    const hist = Q.history("char:Specialist 348");
    check("🎭 a character answers in the LLM chat (its own talk): this window's turns with it ride along, both turns kept in char-<name>.json (its name on its replies)",
      a.ok && b2.ok && got.name === "Specialist 348" && got.turns.length === 2 && /2 turns/.test(b2.reply) && hist.length === 4 && hist[1].who === "Specialist 348" && Q.keyOf("char:Specialist 348") === "char-specialist-348", hist);
    Q.setTalk(async () => ({ ok: false, need: "llm", error: "Specialist 348 has no LLM of its own yet" }));
    const c = await Q.talkWith("Specialist 348", "hello?");
    check("…a character with no LLM: the answer says so (need: llm) and nothing is kept", c.ok === false && c.need === "llm" && Q.history("char:Specialist 348").length === 4);
    let bad = ""; try { await Q.talkWith("", "x"); } catch (e) { bad = e.message; }
    check("…no character = a clear error; GET history / POST clear take ctx char:<name>", bad === "pick a character" && Q.clear("char:Specialist 348").ok);
  } finally {
    Q.setComplete(null); Q.setTalk(null);
    for (const [f, v] of Object.entries(keep)) { const p = path.join(dir, f); if (v == null) { try { fs.rmSync(p); } catch (e) { /* none */ } } else fs.writeFileSync(p, v); }
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (/^char-specialist-348-\d/.test(f)) { try { fs.rmSync(path.join(dir, f)); } catch (e) { /* fine */ } }
  }
  // the window
  const QS = fs.readFileSync(path.join(ROOT, "static", "quickchat.js"), "utf8"), QJ = require(path.join(ROOT, "static", "quickchat.js")), RT = fs.readFileSync(path.join(ROOT, "routes", "quickChat.js"), "utf8");
  const opts = QJ.whoOptions([{ name: "Kevin" }, { name: "Ada" }, { name: "Kevin" }], "Kevin"), vals = [...opts.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
  check("🎭 ▾: 💬 bitGen assistant first, your characters by name (once each), ＋ Add new character… and ⤓ Import character… the last two",
    vals.join("|") === "|Ada|Kevin|__assistant|__designer|__director|__songwriter|__scriptwriter|__modeller|__new|__import"   /* 3.407.0: 🎨 Add your designer */ && /value="Kevin" selected/.test(opts) && /＋ Add new character…<\/option><option value="__import">⤓ Import character…<\/option>$/.test(opts), vals);
  check("the quick prompt is the 💬 LLM chat (its title, the status bar's button); a character picked = POST /api/quick/talk, its own conversation, 🧠 Use <LLM> for it; ＋ = the Video docker's NEW, ⤓ = the .zip import",
    /title: "💬 LLM chat"/.test(QS) && /text: "💬 LLM chat" \}\);/.test(QS) && /root\.fetch\("\/api\/quick\/talk"/.test(QS) && /const convo = \(\) => \(S\.who \? "char:" \+ S\.who : S\.ctx\);/.test(QS)
    && /data-qp="usellm"/.test(QS) && /"\/api\/characters\/llm"/.test(QS) && /const b = \$\("chNew"\);/.test(QS) && /H3CharImport\.importFiles/.test(QS) && /app\.post\("\/api\/quick\/talk"/.test(RT));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
