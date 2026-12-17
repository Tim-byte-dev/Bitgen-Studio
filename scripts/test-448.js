#!/usr/bin/env node
/* bitGen Studio - 3.448.0. Tim (17 Dec, verbatim): "stream websearch answer too, characters describe new libraru entry items themselves, add a
 * dictionary with simalar phrases that i can add so the llm can translate. eg, "create a song" can be create song , make song build song, write
 * song etc. the app doesn't recognize phrases that are not hardcoded at the moment so it will be good to have so people can use more natural
 * language instead of remembering phrases".
 *   🌐 lib/llmAgent.js run(onToken, onReset), lib/characterMind.js talk (web path streamed), lib/talkSse.js (reset events), static/talkstream.js
 *      (tool calls hidden, toolLine)
 *   ✍ lib/libraryDescribe.js due(), routes/characterMemory.js GET /api/characters/library/due, static/libidle.js (shouldRun, tick)
 *   📖 static/phrasebook.js (normal, compile, canon), lib/phraseBook.js (files, canon), routes/phraseBook.js, the matchers it feeds
 *      (characterMind / songwriter / screenplay / appVoice / designerKevin) and the page (chatSend's routes, Settings ▸ Skills ▸ 📖). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const core = require(path.join(ROOT, "lib", "core.js")), C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
const TS = require(path.join(ROOT, "static", "talkstream.js")), SS = require(path.join(ROOT, "lib", "talkSse.js")), AG = require(path.join(ROOT, "lib", "llmAgent.js"));
const PBp = require(path.join(ROOT, "static", "phrasebook.js")), PB = require(path.join(ROOT, "lib", "phraseBook.js")), LD = require(path.join(ROOT, "lib", "libraryDescribe.js")), LI = require(path.join(ROOT, "static", "libidle.js"));
const NAME = "T448 Sam " + process.pid, MINEF = PB.MINE(); let mine0 = null; try { mine0 = fs.readFileSync(MINEF); } catch (e) { mine0 = null; }
(async () => {
  try {
    /* ---------------- 🌐 web answers streamed */
    check("visible(): a tool call being written is never shown (<tool_call>, <function=, a bare {\"name\": …}, even its first letters)", TS.visible('Let me look.\n<tool_call>{"name":"web_search"') === "Let me look.\n" && TS.visible("Let me look.\n<to") === "Let me look.\n" && TS.visible('Sure.\n{"name": "web_search", "arguments": {}}') === "Sure." && TS.visible("Price is {about} $5") === "Price is {about} $5");
    check("toolLine(): what the bubble says while a tool works", /^🌐 searched: cheap flights \(8 results\) - reading…$/.test(TS.toolLine({ tool: "web_search", args: { query: "cheap flights" }, detail: "8 results" })) && /^🗺 working out the route to Braddon…$/.test(TS.toolLine({ tool: "maps_route", args: { to: "Braddon" } })));
    const tok = [], resets = []; let calls = 0;
    const r = await AG.run(core, { messages: [{ role: "user", content: "cheapest flights to china?" }], tools: { web_search: Object.assign({}, AG.TOOLS.web_search, { run: async () => ({ results: [{ title: "Flights", url: "https://example.com/f", snippet: "from $500" }], engine: "stand-in" }) }) },
      complete: async (o) => { calls++; const t = calls === 1 ? '<tool_call>{"name": "web_search", "arguments": {"query": "cheap flights china"}}</tool_call>' : "Flights start at about $500 [1]."; if (o.onToken) for (const ch of t.match(/.{1,6}/g)) o.onToken(ch); return { ok: true, text: t }; },
      onToken: (t) => tok.push(t), onReset: (e) => resets.push(e) });
    check("llmAgent.run(onToken, onReset): every model call streamed; between them a reset with the tool used (web_search, its query, what it found)", r.ok && /Flights start at about \$500/.test(r.text) && resets.length === 1 && resets[0].tool === "web_search" && /cheap flights china/.test(JSON.stringify(resets[0].args)) && tok.join("").includes("Flights start") && tok.join("").includes("<tool_call>"), { resets, text: r.text });
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "An assistant.", web: true, llm_file: "sam.gguf", bitgen: { speaksAs: "Sam" } }));
    const evs = [];
    const j = await M.talk(core, { name: NAME, text: "find me cheap flights", turns: [], onToken: (t) => evs.push(["token", t]), onEvent: (n, d) => evs.push([n, d]),
      agentRun: async (cr, o) => { o.onToken("<tool_call>"); o.onReset({ tool: "web_search", args: { query: "cheap flights" }, detail: "3 results" }); o.onToken("About "); o.onToken("$500."); return { ok: true, text: "About $500.", steps: [] }; } });
    check("talk() on the web path: its tokens and the reset (the tool) go out - the 🌐 answer streams too", j.ok && evs.some((e) => e[0] === "reset" && e[1].tool === "web_search") && evs.filter((e) => e[0] === "token").map((e) => e[1]).join("") === "<tool_call>About $500.", evs);
    const fr = { head: null, body: "", writeHead(c, h) { this.head = h; }, write(t) { this.body += t; }, end() {} };
    await SS.sse({ on() {} }, fr, async (onToken, onEvent) => { onToken("Hi"); onEvent("reset", { tool: "web_search" }); onToken("Found."); return { ok: true, reply: "Found." }; });
    check("talkSse: the reset goes out as its own event between the tokens", TS.parseSse(fr.body + "\n\n").out.map((e) => e.event).join() === "start,token,reset,token,done", fr.body);
    /* ---------------- ✍ library described while idle */
    check("libidle shouldRun(): on, the page visible, 3 minutes untouched, nothing busy, not already writing", LI.shouldRun({ on: true, visible: true, idleMs: LI.IDLE_MS, busy: false }) && !LI.shouldRun({ on: true, visible: true, idleMs: LI.IDLE_MS - 1 }) && !LI.shouldRun({ on: false, visible: true, idleMs: 1e9 }) && !LI.shouldRun({ on: true, visible: true, idleMs: 1e9, busy: true }) && !LI.shouldRun({ on: true, visible: false, idleMs: 1e9 }) && !LI.shouldRun({ on: true, visible: true, idleMs: 1e9, running: true }));
    const dir = M.mindDir(NAME), K = path.join(dir, "knowledge"); fs.mkdirSync(K, { recursive: true });
    fs.writeFileSync(path.join(K, "s.kind"), "k1\tok\tcalendar\tleave\nk2\tok\tcalendar\tholiday\n");
    fs.writeFileSync(path.join(K, "s.know"), "## k1 | calendar | Leave\n_2026-12-01_\n\nAnnual leave is four weeks.\n\n## k2 | calendar | Holidays\n_2026-12-01_\n\nCanberra Day is in March.\n");
    const due = LD.due();
    check("due(): a character with its own LLM and entries still to write is listed (how many left)", due.some((d) => d.name === NAME && d.left === 2 && d.total === 2), due.filter((d) => d.name === NAME));
    const H = {}; require(path.join(ROOT, "routes", "characterMemory.js")).mount({ get: (u, ...f) => { H["GET " + u] = f.pop(); }, post: (u, ...f) => { H["POST " + u] = f.pop(); } });
    const g = await new Promise((ok) => H["GET /api/characters/library/due"]({ query: {} }, { status() { return this; }, json: ok }));
    check("GET /api/characters/library/due: the list the idle page picks from", g.ok && g.due.some((d) => d.name === NAME), g);
    const LIsrc = fs.readFileSync(path.join(ROOT, "static", "libidle.js"), "utf8"), CM = fs.readFileSync(path.join(ROOT, "static", "charmind.js"), "utf8");
    check("the page: every minute one batch (8) for one character while idle; the ☑ beside ✍ in the character editor turns it off", /fetch\("\/api\/characters\/library\/due"\)/.test(LIsrc) && /body: JSON\.stringify\(\{ name: c\.name, max: BATCH(?:, background: true)? \}\)/.test(LIsrc) && LI.BATCH === 8 && LI.TICK_MS === 60000 && /new ones by themselves when bitGen is idle/.test(CM) && /root\.H3LibIdle\.set\(cb\.checked\)/.test(CM));
    /* ---------------- 📖 phrases */
    const book = [{ means: "create a song", also: ["make song", "build song", "write song"] }, { means: "Create a Song", also: "compose song, MAKE SONG" }, { means: "show me your album", also: ["your pics"] }];
    const nb = PBp.normal(book);
    check("normal(): lower case, one entry per meaning (phrases merged, no duplicates), a string of phrases split at commas", nb.length === 2 && nb[0].means === "create a song" && nb[0].also.join("|") === "make song|build song|write song|compose song", nb);
    const cases = [["build me a song about rain", "create a song about rain"], ["Can you MAKE a new song for Lili?", "Can you create a song for Lili?"], ["write song", "create a song"], ["songwriting is hard", "songwriting is hard"], ["I make songbooks", "I make songbooks"], ["create a song about the build song", "create a song about the build song"]];
    const got = cases.map(([a]) => PBp.canon(a, book).text);
    check("canon(): whole words, any case, small words between (\"build me a song\", \"make a new song\"); not inside other words; a sentence that already says it is left alone", got.every((x, i) => x === cases[i][1]), got);
    check("…hits say what was heard and what it means", JSON.stringify(PBp.canon("build me a song", book).hits) === JSON.stringify([{ said: "build me a song", means: "create a song" }]));
    check("misc/phrases.json (bitGen's own): song, screenplay, scene, selfie, video, album, design, picture, video, find", ["create a song", "create a screenplay", "add a scene", "send me a selfie", "send me a video", "show me your album", "design", "create a picture of", "create a video of", "find"].every((m) => PB.shipped().some((e) => e.means === m)));
    const SW = require(path.join(ROOT, "lib", "songwriter.js")), SP = require(path.join(ROOT, "lib", "screenplay.js")), AL = require(path.join(ROOT, "lib", "characterAlbum.js")), SH = require(path.join(ROOT, "lib", "characterShots.js")), DK = require(path.join(ROOT, "lib", "designerKevin.js")), AV = require(path.join(ROOT, "lib", "appVoice.js"));
    const ok = { song: SW.asksForSong(PB.said("build me a song about rain")), screenplay: SP.wantsScreenplay(PB.said("write a script about a heist")), scene: !!SP.wantsAddScene(PB.said("one more scene: they kiss")),
      album: AL.wants(PB.said("can I see your camera roll")), selfie: SH.asked(PB.said("show me what you look like")), video: SH.asked(PB.said("film yourself at the beach")),
      design: DK.wantsMade(PB.said("can you knock up a poster for the fete"), []), voiceFind: AV.classify(PB.said("google cheap flights to china")).kind, voicePic: AV.classify(PB.said("draw me a cat")).kind };
    check("the book makes bitGen's own matchers hear natural phrasings: song, screenplay, scene, album, selfie, video selfie, Kevin's design, the 📱 voice's find / picture", ok.song && ok.screenplay && ok.scene && ok.album && ok.selfie === "image" && ok.video === "video" && ok.design && ok.voiceFind === "find" && ok.voicePic === "image", ok);
    check("…without the book they did not (so the book is what does it)", !SW.asksForSong("build me a song about rain") && !SP.wantsScreenplay("write a script about a heist") && !SH.asked("show me what you look like") && !AL.wants("can I see your camera roll"));
    PB.save([{ means: "create a song", also: ["bash out a track"] }, { means: "show me your album", also: ["flick through your snaps"] }]);
    check("save(): your phrases (my-phrases.json) used at once, added to bitGen's; all() marks yours", PB.said("bash out a track about the sea") === "create a song about the sea" && PB.said("flick through your snaps") === "show me your album" && PB.all().find((e) => e.means === "create a song").also.includes("bash out a track") && PB.mine().length === 2, PB.mine());
    const pr = await M.talk(core, { name: NAME, text: "show me what you look like", turns: [], complete: async () => ({ ok: true, text: "Sure, one sec!" }), agentRun: async () => ({ ok: true, text: "Sure, one sec!", steps: [] }) });
    check("a character's talk reads the ask through the book: \"show me what you look like\" = a selfie, queued at once", pr.ok && pr.shot && pr.shot.kind === "image" && pr.shot.asked, pr.shot);
    const RH = {}; require(path.join(ROOT, "routes", "phraseBook.js")).mount({ get: (u, f) => { RH["GET " + u] = f; }, post: (u, f) => { RH["POST " + u] = f; } });
    const call = (k, body) => new Promise((done) => RH[k]({ body }, { status() { return this; }, json: done }));
    const t1 = await call("POST /api/phrases/test", { text: "bash out a track for mum" }), l1 = await call("GET /api/phrases"), s1 = await call("POST /api/phrases", { entries: [{ means: "create a song", also: "pen a tune" }] });
    check("routes: test (what bitGen hears), the list (all / mine / shipped), save yours", t1.text === "create a song for mum" && t1.hits.length === 1 && l1.all.length >= 10 && l1.mine.length === 2 && s1.mine.length === 1 && PB.said("pen a tune") === "create a song", { t1, mine: s1.mine });
    const IX = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8"), PS = fs.readFileSync(path.join(ROOT, "static", "phraseset.js"), "utf8"), GI = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8"), CMs = fs.readFileSync(path.join(ROOT, "lib", "characterMind.js"), "utf8");
    check("wired: the page's chat routes read through it (H3Phrases.canonNow), Settings ▸ Skills ▸ 📖 Phrases (try it, add yours), the scripts loaded; my-phrases.json is user state (gitignored); talk's matchers use it",
      /const tAsk = window\.H3Phrases && H3Phrases\.canonNow \? H3Phrases\.canonNow\(t\)\.text : t;/.test(IX) && /out = await route\(tAsk\)/.test(IX) && /<div id="s_phrases"><\/div>/.test(IX) && /<script src="\/static\/phrasebook\.js"><\/script>/.test(IX) && /<script src="\/static\/phraseset\.js"><\/script>/.test(IX)
      && /🧪 Try it/.test(PS) && /＋ Add/.test(PS) && /^\/my-phrases\.json$/m.test(GI) && /AL\.wants\(asks\)/.test(CMs) && /SHT\.asked\(asks\)/.test(CMs) && /DZ\.wantsMade\(asks, x\.turns\)/.test(CMs));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } if (mine0) fs.writeFileSync(MINEF, mine0); else fs.rmSync(MINEF, { force: true }); }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
