#!/usr/bin/env node
/* bitGen Studio — 3.419.0 unit tests: 🧺 A CHARACTER'S INVENTORY (counted) + 🍎 HUNGER, 📖 ITS BOOKSHELF. Tim (16 Dec, verbatim): "keep
 * inventory of everything they buy or are given and deduct what they use or spend or eat, like kevin had 2 apples in his fridge, he ate 1
 * (eating snacks is random they get hungry after random period and need to eat) add a bookshelf to the character editor where the
 * character can add links to stories/knowledge or user can add pdf "books"".
 * lib/characterInventory.js, lib/characterShelf.js, lib/characterMind.js talk (the blocks, the lines out, the counts), routes/characterShelf.js,
 * the editor (Inventory under 🎒, 📖 Bookshelf). Characters of the test's own, removed after. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const I = require(path.join(ROOT, "lib", "characterInventory.js"));
const SH = require(path.join(ROOT, "lib", "characterShelf.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const N = require(path.join(ROOT, "lib", "characterNotes.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Inv419 Kevin Moss", T0 = new Date(2026, 11, 16, 8, 0).getTime(), MIN = 60000;

// ---------- the inventory (pure) ----------
const q = (t) => JSON.stringify(I.parseQty(t));
check("parseQty: 2 apples, $12, a loaf of bread, half a pizza, 1.5 litres of milk, 12 dollars",
  q("2 apples") === '{"n":2,"unit":"","thing":"apples","money":false}' && q("$12") === '{"n":12,"unit":"$","thing":"cash","money":true}' && q("a loaf of bread") === '{"n":1,"unit":"loaf","thing":"bread","money":false}'
  && I.parseQty("half a pizza").n === 0.5 && I.parseQty("1.5 litres of milk").unit === "litres" && I.parseQty("12 dollars").money);
check("same: apple = green apples, cash = money; not apple = pineapple", I.same("apple", "green apples") && I.same("cash", "money") && !I.same("apple", "pineapple"));
const ch = I.parse("Yum!\nATE: 1 apple\nGOT: 6 eggs | fridge\nSPENT: $4.50 | eggs\nUSED: 2 bars of soap");
check("parse: GOT / ATE / USED / SPENT lines out of the answer", ch.text === "Yum!" && ch.got[0].thing === "eggs" && ch.got[0].where === "fridge" && ch.ate[0].thing === "apple" && ch.spent[0].n === 4.5 && ch.spent[0].on === "eggs" && ch.used[0].unit === "bars", ch);
const ap = I.apply([{ thing: "apples", n: 2, unit: "", where: "fridge" }, { thing: "cash", n: 20, unit: "$", where: "wallet" }], ch, "2026-12-16");
check("apply: Kevin had 2 apples in his fridge, he ate 1 -> 1 left; +6 eggs; $20 - $4.50 = $15.50; the soap he never had is reported, nothing goes below 0",
  ap.items.find((x) => x.thing === "apples").n === 1 && ap.items.find((x) => x.thing === "eggs").n === 6 && ap.items.find((x) => x.unit === "$").n === 15.5 && ap.short.join() === "used soap - had none", ap);
const ap2 = I.apply([{ thing: "apples", n: 1, unit: "", where: "fridge" }], I.parse("ATE: 3 apples"), "d");
check("…eating 3 with 1 left: the last one eaten, the line gone, \"had only 1\"", ap2.items.length === 0 && /had only 1/.test(ap2.short[0]), ap2);
const B = I.block([{ thing: "apples", n: 1, unit: "", where: "fridge" }, { thing: "cash", n: 15.5, unit: "$", where: "wallet" }], "3 h 10 min");
check("block: counted (apples 1 (fridge); cash $15.50 (wallet)), only what is in it, the lines to write, YOU ARE HUNGRY", /apples 1 \(fridge\); cash \$15\.50 \(wallet\)/.test(B) && /You can only eat, drink, use or spend what is in it/.test(B) && /GOT: <how many> <thing>/.test(B) && /YOU ARE HUNGRY - it has been 3 h 10 min since you last ate/.test(B), B);
check("hungry: past its random while -> how long; before -> \"\"; nextHunger 150 - 300 minutes", I.hungry({ fedAt: T0, hungryAfter: 200 }, T0 + 190 * MIN) === "" && I.hungry({ fedAt: T0, hungryAfter: 200 }, T0 + 250 * MIN) === "4 h 10 min"
  && I.nextHunger(() => 0) === 150 && I.nextHunger(() => 1) === 300);

// ---------- the shelf (pure) ----------
const sp = SH.parse("Here is a good one.\nSHELF: The Old Lighthouse | https://example.org/lighthouse\nSHELF: no link here");
check("shelf parse: SHELF: <title> | <https://…> out of the answer (no link = nothing)", sp.text === "Here is a good one." && sp.add.length === 1 && sp.add[0].title === "The Old Lighthouse" && sp.add[0].url === "https://example.org/lighthouse", sp);
const bb = SH.best([{ title: "Bread", text: "Sourdough needs a starter. Feed the starter flour and water every day. Bake at 230 degrees." }, { title: "Cars", text: "Check the tyre pressure monthly." }], "how do I feed a sourdough starter?");
check("best: the excerpt that fits the question (from the right book)", bb.length === 1 && bb[0].title === "Bread" && /Feed the starter/.test(bb[0].text), bb);
check("block: the titles, the excerpts, the SHELF: rule", /YOUR BOOKSHELF/.test(SH.block([{ title: "Bread", kind: "pdf" }], bb)) && /- Bread \(a book\)/.test(SH.block([{ title: "Bread", kind: "pdf" }], [])) && /FROM YOUR BOOKS/.test(SH.block([], bb)) && /SHELF: <title> \| <https:\/\/address>/.test(SH.block([], [])));

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "inv419-"));
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Kevin" } }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    check("notes: 🧺 Inventory under 🎒 Assets", N.notes(NAME).notes.filter((n) => n.tab === "assets").map((n) => n.label).join() === "Assets,Inventory");
    N.saveNote(NAME, "inventory.info", { lines: [{ text: "apples", detail: "2 · fridge" }, { text: "cash", detail: "$20 · wallet" }] });
    I.saveNeeds(dir, { fedAt: T0, hungryAfter: 180 });
    let seen = null;
    const talk = (text, m, answer) => M.talk(core, { name: NAME, text, turns: [], now: new Date(T0 + m * MIN), rand: () => 0.5, complete: async (y) => { seen = y; return { ok: true, text: answer }; } });
    const r1 = await talk("how's your morning?", 60, "Good! Just reading.");
    check("talk: its inventory counted in its prompt (apples 2 (fridge); cash $20 (wallet)); not hungry yet (an hour after eating)", /apples 2 \(fridge\); cash \$20 \(wallet\)/.test(seen.messages[0].content) && !/YOU ARE HUNGRY/.test(seen.messages[0].content) && r1.inventory.done.length === 0);
    const r2 = await talk("anything to eat?", 200, "I'm starving - I'll have an apple.\nATE: 1 apple");
    check("200 minutes on (past its 180): YOU ARE HUNGRY; it eats an apple - the line out of the answer, 2 -> 1, fed again (a new random while)",
      /YOU ARE HUNGRY - it has been 3 h 20 min since you last ate/.test(seen.messages[0].content) && r2.reply === "I'm starving - I'll have an apple." && r2.inventory.ate === true && r2.inventory.done.join() === "-1 apples"
      && /apples \| 1 · fridge/.test(fs.readFileSync(path.join(dir, "inventory.info"), "utf8")) && JSON.parse(fs.readFileSync(path.join(dir, "needs.json"), "utf8")).hungryAfter === 225, [r2, fs.readFileSync(path.join(dir, "inventory.info"), "utf8")]);
    const r3 = await talk("let's get groceries", 230, "Got bread and milk for the week.\nGOT: a loaf of bread, 2 litres of milk | kitchen\nSPENT: $7.80 | groceries");
    const inv = fs.readFileSync(path.join(dir, "inventory.info"), "utf8");
    check("bought: bread + milk added (kitchen), $20 - $7.80 = $12.20; remembered as (inventory: …)", /bread \| 1 loaf · kitchen/.test(inv) && /milk \| 2 litres · kitchen/.test(inv) && /cash \| \$12\.20 · wallet/.test(inv) && r3.inventory.done.length === 3, inv);
    const hist = require(path.join(ROOT, "lib", "characterMind.js")).historyDays(dir).map((d) => fs.readFileSync(d.file, "utf8")).join("\n") /* 3.431.0: years / months / days */;
    check("…the history keeps what changed", /\(inventory: \+1 loaf bread; \+2 litres milk; -\$7\.80 cash \(groceries\)\)/.test(hist), hist.slice(-300));
    const r4 = await talk("treat yourself!", 240, "Ha, I'd buy a cake but I'm saving.\nSPENT: $50 | a cake");
    check("spending more than it has: only what it had ($12.20) and the short reported", /had only \$12\.20/.test(r4.inventory.short.join()) && !/cash \|/.test(fs.readFileSync(path.join(dir, "inventory.info"), "utf8")), r4.inventory);

    // the shelf: a book + a link, the character adds its own
    const pdf = path.join(tmp, "bread.pdf"); fs.writeFileSync(pdf, "%PDF-1.4\n% test\n");
    SH.addPdf(dir, pdf, { title: "Bread at home.pdf", text: "Sourdough needs a starter. Feed the starter flour and water every day, at the same time." });
    let bad = null; try { const x = path.join(tmp, "x.pdf"); fs.writeFileSync(x, "hello"); SH.addPdf(dir, x, { title: "x" }); } catch (e) { bad = e; }
    check("addPdf: kept (bitgen/books/<id>.pdf + its words); not a PDF -> 400", SH.list(dir).length === 1 && SH.list(dir)[0].title === "Bread at home" && SH.list(dir)[0].chars > 50 && fs.existsSync(SH.filePath(dir, SH.list(dir)[0].id)) && bad && bad.status === 400);
    const r5 = await talk("how do I feed my sourdough starter?", 300, "Every day, flour and water - it's in my bread book.\nSHELF: Starter guide | https://example.org/starter");
    check("talk: the shelf in its prompt with the excerpt that fits; its SHELF line -> a link on its shelf (by the character), out of the answer",
      /YOUR BOOKSHELF[\s\S]*- Bread at home \(a book\)/.test(seen.messages[0].content) && /FROM YOUR BOOKS[\s\S]*\[Bread at home\] Sourdough needs a starter/.test(seen.messages[0].content)
      && r5.reply === "Every day, flour and water - it's in my bread book." && r5.shelved[0].title === "Starter guide" && SH.list(dir).find((b) => b.url === "https://example.org/starter").by === "character", [r5.shelved, SH.list(dir)]);
    const rl = await SH.readLink(dir, SH.list(dir).find((b) => b.kind === "link").id, async (u) => ({ title: "Starter guide", text: "Keep it at room temperature." }));
    check("📥 readLink: the page's words kept (a stand-in reader here - lib/webTools.js read in the app)", rl.chars > 20 && /room temperature/.test(SH.textOf(dir, rl)));
    let nl = null; try { SH.addLink(dir, { url: "ftp://x" }); } catch (e) { nl = e; }
    check("addLink: https only; the same link twice = one", nl && nl.status === 400 && SH.addLink(dir, { url: "https://example.org/starter" }).id === SH.list(dir).find((b) => b.url === "https://example.org/starter").id);
    // the routes
    const H = {}; require(path.join(ROOT, "routes", "characterShelf.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    const call = (k, req) => new Promise((res) => { const out = H[k](req, { status(c) { this.c = c; return this; }, json(j) { res(Object.assign({ code: this.c || 200 }, j)); }, type() { return this; }, sendFile(f) { res({ code: 200, file: f }); } }); if (out && out.catch) out.catch(() => {}); });
    const g = await call("GET /api/characters/shelf", { query: { name: NAME } });
    check("routes: GET the shelf", g.ok && g.books.length === 2, g);
    const a = await call("POST /api/characters/shelf", { body: { name: NAME, do: "link", url: "https://example.org/story", title: "A story" } });
    const rm = await call("POST /api/characters/shelf", { body: { name: NAME, do: "remove", id: a.books.find((b) => b.title === "A story").id } });
    const wr = await call("POST /api/characters/shelf", { body: { name: NAME, do: "sing" } });
    check("…POST link / remove; a wrong do -> 400", a.books.length === 3 && rm.books.length === 2 && wr.code === 400, [a.books.length, rm.books.length, wr]);
    const fl = await call("GET /api/characters/shelf/file", { query: { name: NAME, id: SH.list(dir).find((b) => b.kind === "pdf").id } });
    check("…GET the PDF", /\.pdf$/.test(fl.file || ""), fl);
    const nobody = await call("GET /api/characters/shelf", { query: { name: "Inv419 Nobody" } });
    check("…an unknown character: 404", nobody.code === 404);
    // the page (source)
    const IX = rd("static", "index.html"), CJ = rd("static", "charmind.js"), RI = rd("routes", "index.js"), SV = rd("misc", "server.js");
    check("the editor: 📖 Bookshelf tab (data-mind=shelf): ＋ Add the link, 📕 Add a PDF book (its words read with pdf.js, sent as textfile), 📥 read, ✕ Sure?",
      /data-chtab="chTabShelf"[^>]*>📖 Bookshelf</.test(IX) && /<div id="chTabShelf" class="chtab" data-mind="shelf"/.test(IX) && /if \(tab === "shelf"\) return paintShelf/.test(CJ) && /\/static\/vendor\/pdf\.min\.js/.test(CJ)
      && /fd\.append\("textfile"/.test(CJ) && /mindbread/.test(CJ) && /✕ Sure\?/.test(CJ) && /"inventory\.info": \["a thing \(apples, cash, milk …\)"/.test(CJ));
    check("routes/characterShelf.js mounted from routes/index.js - never server.js", /require\("\.\/characterShelf"\)\.mount\(app\)/.test(RI) && !/characterShelf/.test(SV));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
