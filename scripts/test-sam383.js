#!/usr/bin/env node
/* bitGen Studio — 3.383.0 unit tests: 🗂 SAMANTHA GUY ("Sam") - the assistant made from the ✨ quick prompt, her knowledge pack (an executive
 * assistant / academic director of a small pathway college in Canberra + Australian employment law as it applies in the ACT), what the
 * pack gives her talk, and the quick prompt's 🗂 item, cards and decisions.
 * Tim (15 Dec): "let the quickprompt docker add the new assistant call her Samantha Guy. give her knowledge an executive assistant
 * /academic director should have for a small pathway college including australian employment laws in Canberra ACT" + "her preferred
 * name is sam". A character of the test's own (Sam's setup under another name - {sam: true}), removed at the end. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
process.env.BITGEN_CALENDAR_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "sam383-"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const A = require(path.join(ROOT, "lib", "assistantCal.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const Q = require(path.join(ROOT, "lib", "quickChat.js"));

// ---- the pack
const KIND = M.parseKind(rd("lib", "knowledgePacks", "pathway-college-act.kind")), KNOW = M.parseKnow(rd("lib", "knowledgePacks", "pathway-college-act.know"));
const ids = KIND.map((k) => k.id), all = Object.values(KNOW).map((k) => k.text).join("\n");
check("the pack: 29 entries, every index line 'ok' with a section, every section dated 2026-12-15 and at most 900 characters (nothing cut off in her prompt)",
  ids.length === 29 && KIND.every((k) => k.status === "ok" && KNOW[k.id] && KNOW[k.id].date === "2026-12-15" && KNOW[k.id].text.length <= 900), KIND.filter((k) => !KNOW[k.id] || KNOW[k.id].text.length > 900).map((k) => k.id));
check("keywords are single words (the talk matches single words of the question)", KIND.every((k) => k.keywords.length >= 5 && k.keywords.every((w) => !/\s/.test(w))));
check("it says what it is: general information from the official sites, not legal advice, check before acting", /not legal advice/.test(KNOW["pc-disclaimer"].text) && /Fair Work Ombudsman/.test(KNOW["pc-disclaimer"].text) && /lawyer/.test(KNOW["pc-disclaimer"].text));
check("the 1 July 2026 figures: NMW $26.44 / $1,004.90, awards +4.75%, high income threshold $190,100, cap $95,050, SG 12% within 7 business days (Payday Super), PPL 130 days",
  /\$26\.44/.test(all) && /\$1,004\.90/.test(all) && /4\.75%/.test(all) && /\$190,100/.test(all) && /\$95,050/.test(all) && /12%/.test(all) && /7 business days/.test(all) && /130 days = 26 weeks/.test(all));
check("ACT: Canberra Day Mon 8 Mar and Reconciliation Day Mon 31 May 2027, long service leave 6.0667 weeks after 7 years (Long Service Leave Act 1976), WWVP via Access Canberra, WorkSafe ACT",
  /Canberra Day Mon 8 Mar/.test(all) && /Reconciliation Day Mon 31 May/.test(all) && /6\.0667 weeks/.test(all) && /Long Service Leave Act 1976/.test(all) && /Access Canberra/.test(all) && /WorkSafe ACT/.test(all));
check("the college: ESOS / National Code / TPS, the 2025 integrity Act, the 12-month transfer restriction to 30 June 2027, NPL 295,000 for 2027, TEQSA / ASQA / 2025 RTO Standards, the Post-Secondary award MA000075",
  /ESOS Act/.test(all) && /National Code/.test(all) && /Tuition Protection/.test(all) && /Integrity and Other Measures/.test(all) && /6 to 12 months/.test(all) && /30 June 2027/.test(all) && /295,000/.test(all) && /TEQSA/.test(all) && /2025 Standards for RTOs/.test(all) && /MA000075/.test(all));
check("a proposed law is said to be proposed (the non-compete ban is not law yet)", /NOT law yet/.test(KNOW["pc-noncompete"].text));
const R = (q) => M.knowledgeFrom(KIND, KNOW, q, 4600).map((x) => x.id);
const asks = { "what is the minimum wage now": "pc-wages-2026", "can I sack a teacher who keeps missing classes": "pc-dismissal", "when is canberra day next year": "pc-act-holidays",
  "a student keeps missing class, what do I do": "pc-student-risk", "who regulates our diploma": "pc-regulators", "how much super do we pay and when": "pc-super",
  "do staff need a working with vulnerable people card": "pc-act-other", "how much long service leave after 7 years": "pc-act-lsl", "can a casual ask to go permanent": "pc-casual",
  "prepare the board papers and minutes": "pc-ea-diary", "students using chatgpt in assignments": "pc-assessment", "paid parental leave for a new baby": "pc-parental" };
const misses = Object.entries(asks).filter(([q, id]) => !R(q).includes(id)).map(([q, id]) => [q, id, R(q)]);
check("her questions find the right notes (12 everyday asks)", misses.length === 0, misses);
check("an assistant reads more of its knowledge than other characters (4600 vs 2200 characters)", /p\.assistant(?: \|\| p\.designer)?(?: \|\| p\.director)?(?: \|\| p\.songwriter)?(?: \|\| p\.scriptwriter)?(?: \|\| p\.modeller)? \? KNOW_ASSISTANT : KNOW_CHARS/   /* 3.407.0: the designer too */.test(rd("lib", "characterMind.js")) && /KNOW_ASSISTANT = 4600/.test(rd("lib", "characterMind.js")));
check("scripts/make-knowledge-pathway.py writes the pack (one source - edit it there)", /pathway-college-act\.kind/.test(rd("scripts", "make-knowledge-pathway.py")));

// ---- making her (under the test's own name, as Sam)
const NAME = "Sam383 Test";
(async () => {
  try {
    check("the default assistant is Samantha Guy, called Sam, she / her", A.NAME === "Samantha Guy" && A.SPEAKS === "Sam" && /everyone calls you Sam/.test(A.PERSONA) && /academic director of a small pathway college in Canberra/.test(A.PERSONA) && /never invent a rate/.test(A.PERSONA));
    const e1 = A.ensure(undefined, NAME, { sam: true });
    const K = path.join(Ch.charDir(NAME), M.MIND, "knowledge");
    check("ensure: made, assistant, Sam's persona + backstory, speaks as Sam, her 29 notes in her knowledge folder", e1.made && e1.profile.assistant && /Samantha Guy/.test(e1.profile.persona) && /academic director/.test(e1.profile.backstory)
      && e1.profile.bitgen.speaksAs === "Sam" && M.speaker(e1.profile) === "Sam" && e1.pack.entries === 29 && fs.existsSync(path.join(K, "pack_pathway-college-act.know")), { e1: { made: e1.made, pack: e1.pack, bitgen: e1.profile.bitgen } });
    fs.appendFileSync(path.join(K, e1.pack.file), "my-own\tok\tfamily\tdaughter,birthday\n");
    const e2 = A.ensure(undefined, NAME, { sam: true });
    const kindNow = M.parseKind(fs.readFileSync(path.join(K, e2.pack.file), "utf8"));
    check("ensure again: found (not made), the pack refreshed, her own learned line kept, no doubles", !e2.made && kindNow.length === 30 && kindNow.some((k) => k.id === "my-own") && new Set(kindNow.map((k) => k.id)).size === 30, kindNow.length);
    let seen = null;
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "stand-in.gguf" }));
    const complete = async (o) => { seen = o.messages[0].content; return { ok: true, text: "It's $26.44 an hour from 1 July 2026, Tim." }; };
    const r = await M.talk({ BASE: ROOT, llmPaths: () => ({ dir: os.tmpdir() }) }, { name: NAME, text: "what is the minimum wage now?", turns: [], now: new Date(2026, 11, 15, 9, 0), complete });
    check("her talk: called Sam, her persona, the minimum-wage note in her prompt, the calendar block, her answer back", r.ok && /people call you Sam/.test(seen) && /academic director/.test(seen) && /\$26\.44/.test(seen) && /TIM'S CALENDAR/.test(seen) && /26\.44/.test(r.reply), seen && seen.slice(0, 300));
    // the quick prompt
    const QS = rd("static", "quickchat.js"), QJ = require(path.join(ROOT, "static", "quickchat.js"));
    const vals = [...QJ.whoOptions([{ name: "Kevin" }], "").matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
    check("✨ quick prompt 🎭 ▾: 🗂 Add your assistant (Samantha Guy)… before ＋ Add new / ⤓ Import (still the last two)", vals.join("|") === "|Kevin|__assistant|__designer|__director|__songwriter|__scriptwriter|__modeller|__new|__import"   /* 3.407.0: 🎨 */ && /🗂 Add your assistant \(Samantha Guy\)…/.test(QJ.whoOptions([], "")));
    check("…picking it asks the name in the app's own box (Samantha Guy filled in; 3.385.0 - no window.prompt in the desktop app), POST /api/assistant/ensure, then talks with her", /v === "__assistant"\) \{ w\.value = S\.who; addAssistant\(\)/.test(QS) && /await root\.askText\("🗂 Your assistant", q, "Samantha Guy"\)/.test(QS) && /const q = "Your assistant's name/.test(QS) && /\/api\/assistant\/ensure/.test(QS) && /setWho\(j\.name\)/.test(QS));
    check("…her event cards show under her answers there and a decision goes into that talk", /me\.cards = j\.suggestions/.test(QS) && /H3Assistant\.cards\(el, m\.cards, m\.who, \{ onDecide/.test(QS) && /\/api\/quick\/decide/.test(QS));
    Q.decide(NAME, "(Tim agreed: \"Staff meeting\" is in the calendar for Wed 16 Dec, 9:00 am - 10:00 am.)");
    check("POST /api/quick/decide keeps the decision as Tim's turn in her quick-prompt talk", Q.history("char:" + NAME).slice(-1)[0].text.startsWith("(Tim agreed: \"Staff meeting\"") && /app\.post\("\/api\/quick\/decide"/.test(rd("routes", "quickChat.js")));
    const PA = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
    check("a decided card stays decided when the chat repaints (no buttons, what was decided)", !/paok/.test(PA.cardHtml({ title: "X", said: "Tue", done: "✓ in your calendar - Tue" }, 0)) && /✓ in your calendar - Tue/.test(PA.cardHtml({ title: "X", said: "Tue", done: "✓ in your calendar - Tue" }, 0)));
    const H = {}; require(path.join(ROOT, "routes", "characterTalk.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    let out = null; H["POST /api/assistant/ensure"]({ body: { name: NAME } }, { status() { return this; }, json(j) { out = j; } });
    check("POST /api/assistant/ensure {name}: her name, speaks as, the pack", out && out.ok && out.name === NAME && out.speaksAs === "Sam" && out.pack === null, out);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { Q.clear("char:" + NAME); } catch (e) { /* fine */ }
  fs.rmSync(process.env.BITGEN_CALENDAR_DIR, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
