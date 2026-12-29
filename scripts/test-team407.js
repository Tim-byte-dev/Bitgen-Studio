#!/usr/bin/env node
/* bitGen Studio — 3.407.0 unit tests: 🤝 THE TEAM (lib/characterTeam.js) + 🎨 KEVIN SMITH, THE GRAPHIC DESIGNER (lib/designerKevin.js).
 * Tim (16 Dec): "can i get a graphic designer character made(Kevin Smith) to design using bitgen tools? Sam is working very well. let the
 * other characters know what the others specialize in, so if we ask one character they can send us to the specialist and continue next".
 * Characters of the test's own (unique names), removed at the end; the LLM is a stand-in. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
process.env.BITGEN_CALENDAR_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "team407-"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const T = require(path.join(ROOT, "lib", "characterTeam.js"));
const D = require(path.join(ROOT, "lib", "designerKevin.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const Q = require(path.join(ROOT, "lib", "quickChat.js"));

// ---- the team (pure)
const SAM = { name: "Samantha Guy", assistant: true, bitgen: { speaksAs: "Sam" }, persona: "SECRET-PERSONA-SAM", backstory: "SECRET-BACK", notes: "SECRET-NOTE" };
const KEV = { name: "Kevin Smith", designer: true, bitgen: { speaksAs: "Kevin" }, persona: "SECRET-PERSONA-KEV" };
const CHEF = { name: "Lena Marsh", specialty: "  chef -   recipes, menus,\n cooking " };
const PLAIN = { name: "Bob Plain", persona: "nobody special" };
check("specialtyOf: its own words (tidied), else the built-in assistant / designer one, else nothing",
  T.specialtyOf(CHEF) === "chef - recipes, menus, cooking" && /executive assistant/.test(T.specialtyOf(SAM)) && /graphic designer/.test(T.specialtyOf(KEV)) && T.specialtyOf(PLAIN) === ""
  && T.specialtyOf(Object.assign({}, SAM, { specialty: "college boss" })) === "college boss");
const team = T.teamOf([SAM, KEV, CHEF, PLAIN], SAM);
check("teamOf: the OTHER characters with a speciality, by the name they go by (never itself, never a character without one)",
  team.map((m) => m.speaks).join() === "Kevin,Lena" && team[0].name === "Kevin Smith" && !team.some((m) => m.name === "Samantha Guy" || m.name === "Bob Plain"), team);
const tb = T.teamBlock(SAM, team, "");
check("teamBlock: its own speciality, each colleague's name + speciality, and the HANDOFF line to use",
  /YOUR SPECIALITY: Tim's executive assistant/.test(tb) && /- Kevin \(Kevin Smith\): graphic designer/.test(tb) && /- Lena \(Lena Marsh\): chef - recipes/.test(tb) && /HANDOFF: <their name> \| <one sentence TO them saying what Tim wants, Tim in the third person/.test(tb) && /never asking them who is best/.test(tb) && /the note\s+says the job only/.test(tb));   // 3.461.0
check("teamBlock carries NOTHING private - no persona, backstory or notes of anyone (only names + specialities)", !/SECRET/.test(tb + T.teamBlock(KEV, T.teamOf([SAM, KEV, CHEF], KEV), "")));
check("teamBlock from = who sent Tim (take it from here, don't send him back); no team = its own speciality only; no speciality + no team = nothing",
  /passed to you by Sam/.test(T.teamBlock(KEV, T.teamOf([SAM, KEV], KEV), "Sam")) && /don't send him back to Sam/.test(T.teamBlock(KEV, T.teamOf([SAM, KEV], KEV), "Sam"))
  && T.teamBlock(KEV, [], "") === `YOUR SPECIALITY: ${T.DESIGNER}.` && T.teamBlock(PLAIN, [], "") === "");
const PH = (t, o) => T.parseHandoff(t, team, o);
check("parseHandoff: the line out of the reply, the specialist named by full name / the name they go by / first name, bold or not",
  JSON.stringify(PH("Kevin's your man for a logo.\nHANDOFF: Kevin")) === JSON.stringify({ text: "Kevin's your man for a logo.", handoff: { to: "Kevin Smith", speaks: "Kevin" } })
  && PH("x\n**HANDOFF:** Kevin Smith**").handoff.to === "Kevin Smith" && PH("x\n**HANDOFF**: lena").handoff.to === "Lena Marsh" && PH("x\nHand off to: Lena Marsh").handoff.to === "Lena Marsh"
  && PH("x\nHANDOFF: Kevin | the logo").handoff.to === "Kevin Smith");
check("parseHandoff: someone not on the team = no hand-off (the line still never shows); only the first; never to itself or straight back to who sent Tim",
  JSON.stringify(PH("ok\nHANDOFF: Nobody")) === JSON.stringify({ text: "ok", handoff: null }) && PH("a\nHANDOFF: Kevin\nHANDOFF: Lena").handoff.to === "Kevin Smith" && !/HANDOFF/.test(PH("a\nHANDOFF: Kevin\nHANDOFF: Lena").text)
  && PH("a\nHANDOFF: Kevin", { me: "Kevin Smith" }).handoff === null && PH("a\nHANDOFF: Lena", { from: "Lena" }).handoff === null && PH("a\nHANDOFF: Lena", { from: "Lena Marsh" }).handoff === null);
check("parseHandoff: a reply that was only the line still says something", PH("HANDOFF: Kevin").text === "Kevin is the one for that - I'll pass you over.");
check("a line that only mentions a hand-off in a sentence is left alone", PH("I could hand off to Kevin if you like.").handoff === null && PH("I could hand off to Kevin if you like.").text === "I could hand off to Kevin if you like.");
check("fromNote", T.fromNote("Sam") === "(Sam sent Tim to you with this)" && T.fromNote("") === "");

// ---- Kevin (pure)
check("Kevin: the name, the name he goes by, the pack, a person with a life, his way of talking, his voice",
  D.NAME === "Kevin Smith" && D.SPEAKS === "Kevin" && D.PACK === "graphic-design" && /graphic designer/.test(D.PERSONA) && /Braddon/.test(D.BACKSTORY)
  && /get started - don't quiz him/.test(D.STYLE) && /^male, .*australian accent$/.test(D.VOICE) && D.SPECIALTY() === T.DESIGNER);
const db = D.designBlock();
check("designBlock: what he can make in bitGen and the DESIGN line; nothing printed or sent without Tim's yes",
  /DESIGN: <the brief/.test(db) && /poster, flyer, business card/.test(db) && /box or package/.test(db) && /Sketcher/.test(db) && /without Tim's yes/.test(db));
check("parseDesign: the line out, the brief kept whole (bold / quoted too); a too-short brief is no design; only the first; a bare line still says something; none = null",
  JSON.stringify(D.parseDesign("Love it.\nDESIGN: A3 poster - Tiger Art open day, Sat 20 Dec 10am")) === JSON.stringify({ text: "Love it.", design: { brief: "A3 poster - Tiger Art open day, Sat 20 Dec 10am" } })
  && D.parseDesign("**DESIGN**: \"a DL flyer\"").design.brief === "a DL flyer" && D.parseDesign("DESIGN: a\nDESIGN: b").design === null
  && D.parseDesign("DESIGN: one poster\nDESIGN: two flyers").design.brief === "one poster" && D.parseDesign("DESIGN: a DL flyer").text === "On it - I'll set it up in the editor now."
  && D.parseDesign("Design is about people.").design === null);

// ---- his knowledge pack
const KIND = M.parseKind(rd("lib", "knowledgePacks", "graphic-design.kind")), KNOW = M.parseKnow(rd("lib", "knowledgePacks", "graphic-design.know"));
check("the pack: 22 entries, every index line 'ok' with a section, dated 2026-12-16, at most 900 characters, single-word keywords",
  KIND.length === 22 && KIND.every((k) => k.status === "ok" && KNOW[k.id] && KNOW[k.id].date === "2026-12-16" && KNOW[k.id].text.length <= 900 && k.keywords.length >= 5 && k.keywords.every((w) => !/\s/.test(w))), KIND.filter((k) => !KNOW[k.id] || KNOW[k.id].text.length > 900).map((k) => k.id));
const all = Object.values(KNOW).map((k) => k.text).join("\n");
check("the facts: 3 mm bleed, 300 ppi, A4 210x297, DL 99x210, business card 90x55, WCAG 4.5:1 / 3:1, EAN-13 37.29 x 25.93 mm 80-200%, GS1 Australia, rights (Copyright Act 1968, IP Australia)",
  /3 mm/.test(all) && /300 ppi/.test(all) && /A4 210x297/.test(all) && /DL \(a third of A4\) 99x210/.test(all) && /90x55 mm/.test(all) && /4\.5:1/.test(all) && /3:1/.test(all)
  && /37\.29 x 25\.93 mm/.test(all) && /80% and 200%/.test(all) && /GS1 Australia/.test(all) && /Copyright Act 1968/.test(all) && /IP Australia/.test(all));
check("figures that change say to check (social sizes, the printer's spec, pack labelling rules)", /check before a big campaign/.test(KNOW["gd-social"].text) && /spec sheet/.test(KNOW["gd-print-basics"].text) && /check the current rules/.test(KNOW["gd-labels"].text));
const R = (q) => M.knowledgeFrom(KIND, KNOW, q, 4600).map((x) => x.id);
const asks = { "how much bleed do I need for the printer": "gd-print-basics", "what size is a business card": "gd-paper", "which fonts should I pair": "gd-type",
  "make the logo work in one colour": "gd-logo", "is the contrast ok for accessibility": "gd-access", "barcode size on the box": "gd-barcode", "dieline for a tuck box": "gd-packaging",
  "instagram story size": "gd-social", "can I use a photo I found online": "gd-rights", "rgb or cmyk for the flyer": "gd-colour-modes", "letterhead and compliments slip": "gd-stationery",
  "how do you design in bitgen": "gd-bitgen" };
const miss = Object.entries(asks).filter(([q, id]) => !R(q).includes(id));
check("his talk finds the right note for everyday design questions (12 asked)", !miss.length, miss.map(([q, id]) => [q, id, R(q)]));
check("characterMind: the designer reads as much of his pack as Sam (KNOW_ASSISTANT)", /p\.assistant \|\| p\.designer(?: \|\| p\.director)?(?: \|\| p\.songwriter)?(?: \|\| p\.scriptwriter)?(?: \|\| p\.modeller)? \? KNOW_ASSISTANT : KNOW_CHARS/.test(rd("lib", "characterMind.js")));

// ---- made for real (a test name), then talked to with a stand-in LLM
const KN = "Kev Designtest407", CN = "Lena Cheftest407", PN = "Bob Plaintest407";
(async () => {
  try {
    for (const n of [KN, CN, PN]) { try { Ch.remove(n); } catch (e) { /* none */ } }
    const r = D.ensure(undefined, KN, { voice: false });
    const dir = M.mindDir(KN);
    check("ensure (a test name): made, designer: true, his pack in his knowledge folder (22 entries merged into his .kind), his way of talking written",
      r.made && r.profile.designer === true && r.pack && r.pack.entries === 22 && fs.existsSync(path.join(dir, "knowledge", "pack_graphic-design.know"))
      && /gd-bitgen\tok/.test(fs.readFileSync(path.join(dir, "knowledge", r.pack.file), "utf8")) && /get started/.test(fs.readFileSync(path.join(dir, "instructions.gen"), "utf8")), r);
    check("ensure (a test name): the designer's persona without Kevin's own life; again = not made twice, the pack refreshed",
      /^You are Kev Designtest407\. /.test(r.profile.persona) && !/Fremantle/.test(r.profile.persona) && D.ensure(undefined, KN, { voice: false }).made === false);
    check("find: the designer there is", D.find() !== "" && Ch.list().some((p) => p.name === D.find() && p.designer));
    Ch.writeProfile(Object.assign(Ch.blank(CN), { name: CN, specialty: "chef - recipes, menus, cooking" }));
    Ch.writeProfile(Object.assign(Ch.blank(PN), { name: PN, persona: "PLAIN-SECRET" }));
    for (const n of [KN, CN, PN]) M.setLlm(n, "stand-in-" + n.split(" ")[0].toLowerCase() + ".gguf");
    const core = { BASE: ROOT, llmPaths: () => ({ dir: os.tmpdir() }) };
    let seen = "";
    // 1. Tim asks the plain character for a logo -> it hands him to the designer
    const r1 = await M.talk(core, { name: PN, text: "can you make me a logo for Tiger Art?", turns: [], web: false,
      complete: async (o) => { seen = o.messages[0].content; return { ok: true, text: "Not my thing, mate - Kev's the designer.\nHANDOFF: Kev Designtest407" }; } });
    check("talk: a character's prompt has THE TEAM - the designer and the chef with their specialities", /THE TEAM/.test(seen) && /Kev Designtest407\): graphic designer/.test(seen) && /Lena \(Lena Cheftest407\): chef - recipes/.test(seen), seen.slice(-1500));
    check("talk: no other character's persona or notes in it", !/PLAIN-SECRET/.test(seen.replace(/WHO YOU ARE:[\s\S]*?\n\n/, "")) && !/Designtest407\. You are a graphic designer/.test(seen));
    check("talk: the HANDOFF line comes back as handoff {to, speaks}, never in the reply", r1.ok && r1.handoff && r1.handoff.to === KN && r1.handoff.speaks === "Kev" && r1.reply === "Not my thing, mate - Kev's the designer.", r1);
    const h1 = fs.readFileSync(M.historyDays(M.mindDir(PN))[0].file, "utf8") /* 3.431.0 */;
    check("talk: its history remembers it sent Tim on", /\(sent Tim to Kev\)/.test(h1));
    // 2. the designer is asked Tim's own words, told who sent him, and starts the design
    const r2 = await M.talk(core, { name: KN, text: "can you make me a logo for Tiger Art?", turns: [], from: "Bob", web: false,
      complete: async (o) => { seen = o.messages[0].content; return { ok: true, text: "Sure - something bold with a tiger stripe.\nDESIGN: a logo for Tiger Art, an Australian online marketplace for independent artists" }; } });
    check("talk (the designer): told who sent Tim, his own speciality, the DESIGN protocol", /passed to you by Bob/.test(seen) && /YOUR SPECIALITY: graphic designer/.test(seen) && /DESIGN: <the brief/.test(seen) && /THE TEAM/.test(seen));
    check("talk (the designer): no Sam things in his prompt - no calendar, mail, texts, location or maps", !/TIM'S CALENDAR|WHERE TIM IS|maps_route|Tim's mail|texts and calls \(/.test(seen.replace(/Tim's executive assistant[^\n]*/g, "")));
    check("talk (the designer): the DESIGN line comes back as design {brief, llm = HIS model, who}, not in the reply",
      r2.ok && r2.design && /^a logo for Tiger Art/.test(r2.design.brief) && r2.design.llm === "stand-in-kev.gguf" && r2.design.who === KN && r2.reply === "Sure - something bold with a tiger stripe." && !r2.handoff, r2);
    const h2 = fs.readFileSync(M.historyDays(M.mindDir(KN))[0].file, "utf8") /* 3.431.0 */;
    check("talk (the designer): his history has Tim's words + who sent him, and the design he started", /You: can you make me a logo for Tiger Art\? \(Bob sent Tim to you with this\)/.test(h2) && /\(started the design in bitGen: a logo for Tiger Art/.test(h2), h2);
    // 3. no bouncing: a reply that hands straight back to who sent Tim is ignored
    const r3 = await M.talk(core, { name: KN, text: "and the website?", turns: [], from: "Bob", web: false, complete: async () => ({ ok: true, text: "Hmm.\nHANDOFF: Bob" }) });
    check("talk: never straight back to who sent Tim", r3.ok && r3.handoff === null && r3.reply === "Hmm.", r3);
    // 4. the quick prompt passes from along and keeps the hand-off / design with the reply
    let got = null; Q.setTalk(async (y) => { got = y; return { ok: true, name: KN, reply: "On it.", handoff: null, design: { brief: "a DL flyer", llm: "x" } }; });
    const r4 = await Q.talkWith(KN, "make a DL flyer", { from: "Sam" }); Q.setTalk(null);
    const last = Q.history("char:" + KN).slice(-1)[0];
    check("quick prompt: from goes to the talk; the design is kept on the saved reply", got && got.from === "Sam" && r4.ok && last && last.design && last.design.brief === "a DL flyer");
    try { Q.clear("char:" + KN); } catch (e) { /* fine */ }
    // clear() keeps a dated copy - the test's own talk files go entirely
    try { const CO = require(path.join(ROOT, "lib", "core.js")), qd = path.join(CO.projDir(CO.getProject()), "chat", "quick");
      for (const f of fs.readdirSync(qd)) if (/^char-kev-designtest407/i.test(f)) fs.rmSync(path.join(qd, f), { force: true }); } catch (e) { /* none */ }
  } catch (e) { check("no exception: " + (e && e.stack), false); }
  finally {
    for (const n of [KN, CN, PN]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
    fs.rmSync(process.env.BITGEN_CALENDAR_DIR, { recursive: true, force: true });
  }

  // ---- the routes and the page (as written)
  const RT = rd("routes", "characterTalk.js"), QC = rd("static", "quickchat.js"), PT = rd("ext", "promptdock", "pttalk.js"), PG = rd("ext", "promptdock", "ptgoal.js"), IX = rd("static", "index.html");
  check("routes: GET /api/designer, POST /api/designer/ensure; the talk route and the quick talk pass from", /app\.get\("\/api\/designer"/.test(RT) && /app\.post\("\/api\/designer\/ensure"/.test(RT) && /from: b\.from \? String\(b\.from\)/.test(RT) && /from: b\.from \? String\(b\.from\)/.test(rd("routes", "quickChat.js")));
  const QW = require(path.join(ROOT, "static", "qpwho.js"));
  const rows = QW.rowsOf(["Samantha Guy", "Kevin Smith"], "", ["Samantha Guy"], ["Kevin Smith"]).map((w) => w.label), rows0 = QW.rowsOf([], "", [], []).map((w) => w.value);
  check("🎭 list: 🎨 Kevin Smith - your designer once he is made; 🎨 Add your designer (Kevin Smith)… until then", rows.includes("🎨 Kevin Smith - your designer") && !rows.some((l) => /Add your designer/.test(l)) && rows0.includes("__designer"));
  check("quick prompt: the 🎨 item, addDesigner (askText -> POST /api/designer/ensure), a hand-off asks the specialist Tim's own words (setWho then send(t), two hops), a design runs H3Goal.run on his LLM",
    /__designer/.test(QC) && /\/api\/designer\/ensure/.test(QC) && /askText\("🎨 Your designer"/.test(QC) && /await setWho\(j\.handoff\.to\)/.test(QC) && /return send\(t\)/.test(QC) && /hop >= 2/.test(QC) && /H3Goal\.run\(j\.design\.brief, \{ llm_file: j\.design\.llm/.test(QC));
  check("prompt chat: pttalk sends from, handOff opens the specialist's tab (H3Talk.set) and chatSend(text) again; index.html calls handOff / H3Goal.run with his LLM and name",
    /from: pf\.from/.test(PT) && /handOff\(el, r, text\)/.test(PT) && /root\.chatSend\(note, \{ shown: /.test(PT) && /String\(h\.brief \|\| text/.test(PT) && /H3Talk\.handOff\(el, r, t\)/.test(IX) && /H3Goal\.run\(r\.design\.brief, \{ llm_file: r\.design\.llm/.test(IX));
  check("H3Goal.run: the character's own LLM, its name on the card, no council", /async function run\(t, o\)/.test(PG) && /council: null/.test(PG) && /🎨 " \+ esc\(who\)/.test(PG) && /route, run, resume, id/.test(PG));
  check("the character editor: 🎓 Specialty (#chSpecialty) filled, saved and stored", /id="chSpecialty"/.test(IX) && /specialty: el\("chSpecialty"\)/.test(rd("ext", "videodock", "characters.js")) && /specialty: b\.specialty\.replace/.test(rd("routes", "characters.js")));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
