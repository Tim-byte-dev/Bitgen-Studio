#!/usr/bin/env node
/* bitGen Studio — 3.385.0 unit tests: 🗂 THE ASSISTANT AND TIM'S ✉ MAIL (lib/assistantMail.js). She sees the Mail docker's LOCAL copy -
 * each account's INBOX, last 14 days, unread or flagged ⚑2-3, important first, 12 at most; her prompt (talk and ☀ brief) carries it;
 * "REPLY: m<n> | <what to say>" lines become reply cards (never sent - Drafts only). Tim: "read, summarise, draft" alone, sending asked.
 * Accounts / index are stand-ins (no IMAP); the LLM is a stand-in; a character of the test's own and a temp calendar. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
process.env.BITGEN_CALENDAR_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mail385-"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const AM = require(path.join(ROOT, "lib", "assistantMail.js"));
const NOW = new Date(2026, 11, 16, 9, 30), day = (d, h) => new Date(2026, 11, 16 - d, h || 8).toISOString();
const accounts = [{ id: "work", name: "College", email: "tim@college.edu.au" }, { id: "home", email: "tim@home.net" }];
const IX = {
  work: { msgs: [
    { uid: 11, from: { name: "Doe, Ann", address: "ann@uni.edu.au" }, subject: "Visa letter for Li Wei", date: day(0, 8), seen: false, ai: { level: 3, why: "a student's visa deadline" }, snippet: "Could you confirm   enrolment by Friday?" },
    { uid: 12, from: { name: "", address: "news@vendor.com" }, subject: "Sale!", date: day(0, 7), seen: true, ai: { level: 0 }, snippet: "50% off" },
    { uid: 13, from: { name: "HR", address: "hr@college.edu.au" }, subject: "Leave request", date: day(1), seen: false, snippet: "Annual leave 2-6 Jan" },
    { uid: 14, from: { name: "Old", address: "old@x.au" }, subject: "Ancient", date: day(20), seen: false, ai: { level: 3 } },
    { uid: 15, from: { name: "Board", address: "b@x.au" }, subject: "Read, important", date: day(2), seen: true, ai: { level: 2, why: "board papers" } } ] },
  home: { msgs: [{ uid: 7, from: { name: "Lili", address: "lili@home.net" }, subject: "Dinner", date: day(0, 6), seen: false, snippet: "Thai tonight?" }] },
};
const items = AM.inbox({ now: NOW, accounts, index: (id, f) => (f === "INBOX" ? IX[id] : null) });
check("inbox: every account's INBOX, unread or ⚑2-3, last 14 days (seen low mail and 20-day-old mail left out)",
  items.map((m) => m.uid).sort().join() === "11,13,15,7" && !items.some((m) => m.uid === 12 || m.uid === 14), items.map((m) => m.uid));
check("…important first, then newest; refs m1.. in that order; the bare address kept (a comma in the name does not break it)",
  items[0].uid === 11 && items[1].uid === 15 && items[2].uid === 7 && items[3].uid === 13 && items.map((m) => m.ref).join() === "m1,m2,m3,m4" && items[0].email === "ann@uni.edu.au" && items[0].acc === "work" && items[2].acc === "home", items);
check("…12 at most (o.max)", AM.inbox({ now: NOW, accounts, index: (id) => IX[id], max: 2 }).length === 2);
check("…no accounts / a broken index -> nothing, no crash", AM.inbox({ now: NOW, accounts: [] }).length === 0 && AM.inbox({ now: NOW, accounts, index: () => { throw new Error("x"); } }).length === 0);
const blk = AM.mailBlock(items, NOW);
check("mailBlock: each email one line - ref, when, sender, subject, ⚑ + reason, unread, snippet - and how to offer a reply (never 'sent')",
  /^TIM'S MAIL/.test(blk) && /\[m1\] today · Doe, Ann <ann@uni.edu.au> · "Visa letter for Li Wei" · ⚑3 important \(a student's visa deadline\) · unread - Could you confirm enrolment by Friday\?/.test(blk)
  && /\[m4\] yesterday · HR <hr@college.edu.au> · "Leave request" · unread/.test(blk) && /REPLY: m<n> \| /.test(blk) && /never say an email was sent/.test(blk), blk);
check("…nothing to show -> it says so", /nothing unread or important/.test(AM.mailBlock([], NOW)));
const pr = AM.parseReplies("Ann needs the visa letter by Friday.\n- **REPLY: m1 | yes, the letter goes out Thursday**\nREPLY: [m4] | approve the leave\nREPLY: m9 | no such email\nREPLY: m1 | twice", items);
check("parseReplies: REPLY lines (bold / bullets / [m4]) -> reply cards with account, uid, bare address and what to say; unknown and repeated refs dropped; the text without them",
  pr.text === "Ann needs the visa letter by Friday." && pr.replies.length === 2 && pr.replies[0].ref === "m1" && pr.replies[0].uid === 11 && pr.replies[0].acc === "work" && pr.replies[0].email === "ann@uni.edu.au"
  && pr.replies[0].ask === "yes, the letter goes out Thursday" && pr.replies[1].uid === 13 && pr.replies[1].ask === "approve the leave", pr);

(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), A = require(path.join(ROOT, "lib", "assistantCal.js"));
  const M = require(path.join(ROOT, "lib", "characterMind.js")), I = require(path.join(ROOT, "lib", "characterInitiative.js"));
  const NAME = "Mail385 Sam", OTHER = "Mail385 Other";
  try {
    A.ensure(undefined, NAME, { sam: true });
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "stand-in.gguf" }));
    Ch.writeProfile(Object.assign(Ch.blank(OTHER), { name: OTHER, llm_file: "stand-in.gguf", initiative: { on: true } }));
    const mailInbox = () => items;
    let seen = null;
    const complete = async (o) => { seen = o; return { ok: true, text: "Ann's visa letter is the urgent one.\nREPLY: m1 | yes, the letter goes out Thursday" }; };
    const t = await M.talk({ BASE: ROOT }, { name: NAME, text: "anything in my mail?", now: NOW, complete, mailInbox });
    const sys = seen.messages[0].content;
    check("talk with the assistant: her prompt has the calendar AND the mail; the REPLY line comes back as a reply card, not in her words",
      /TIM'S CALENDAR/.test(sys) && /TIM'S MAIL/.test(sys) && /Visa letter for Li Wei/.test(sys) && t.ok && t.reply === "Ann's visa letter is the urgent one." && t.replies.length === 1 && t.replies[0].uid === 11 && t.replies[0].email === "ann@uni.edu.au", { reply: t.reply, replies: t.replies, err: t.error });
    seen = null;
    const t2 = await M.talk({ BASE: ROOT }, { name: OTHER, text: "hi", now: NOW, complete: async (o) => { seen = o; return { ok: true, text: "Hello. REPLY: m1 | x" }; }, mailInbox });
    check("an ordinary character never sees the mail (no mail block, no reply cards)", !/TIM'S MAIL/.test(seen.messages[0].content) && (!t2.replies || t2.replies.length === 0), { replies: t2.replies });
    seen = null;
    const b = await I.compose({ BASE: ROOT }, { name: NAME, now: NOW, mailInbox, complete: async (o) => { seen = o; return { ok: true, text: "Morning Tim. Ann needs the visa letter.\nREPLY: m1 | the letter goes out Thursday" }; } });
    check("☀ the morning brief covers the mail (important first) and returns reply cards", /TIM'S MAIL/.test(seen.messages[1].content) && /which emails need him today/.test(seen.messages[1].content) && b.ok && b.brief && !/REPLY/.test(b.text) && b.replies.length === 1 && b.replies[0].uid === 11, { text: b.text, replies: b.replies });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of [NAME, OTHER]) { try { Ch.remove(n); } catch (e) { /* gone */ } }

  const PA = rd("ext", "promptdock", "ptassistant.js"), P = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
  const h = P.mailCardHtml({ from: "Doe, Ann <ann@uni.edu.au>", subject: "Visa letter", ask: "yes <b>" }, 0);
  check("the reply card: ✍ Draft the reply / 📂 Open in Mail / ✗ Not now, an editable box and 💾 Save to Drafts - and no Send anywhere (escaped)",
    /✍ Draft the reply/.test(h) && /📂 Open in Mail/.test(h) && /✗ Not now/.test(h) && /<textarea class="pmtext"/.test(h) && /💾 Save to Drafts/.test(h) && !/Send/.test(h) && /yes &lt;b&gt;/.test(h), h);
  check("…it drafts with the Mail docker's own AI reply and saves with its own Drafts route (POST /api/mail/<acc>/ai/reply, /draft); /send never called",
    /\/api\/mail\/\$\{encodeURIComponent\(r\.acc\)\}\/ai\/reply/.test(PA) && /\/api\/mail\/\$\{encodeURIComponent\(r\.acc\)\}\/draft/.test(PA) && !/\/send/.test(PA));
  // Tim 15 Dec: "after adding sam, she doesn't show up in the list, still asks to add sam" - no window.prompt in the desktop app
  const QC = rd("static", "quickchat.js"), QW = require(path.join(ROOT, "static", "qpwho.js")), CD = rd("ext", "calendardock", "calendardock.js");
  check("adding the assistant asks in the app's own box (askText) - window.prompt only where there is no askText", /typeof root\.askText === "function" \? await root\.askText\("🗂 Your assistant"/.test(QC));
  check("…so do the 📅 calendar's rename and ＋ new calendar", (CD.match(/await ask\("📅 /g) || []).length === 2 && !/= root\.prompt\(/.test(CD));
  const rows0 = QW.rowsOf(["Kevin"], ""), rows1 = QW.rowsOf([{ name: "Kevin" }, { name: "Samantha Guy", assistant: true }], "Samantha Guy"), rows2 = QW.rowsOf(["Kevin", "Samantha Guy"], "", ["Samantha Guy"]);
  check("the 🎭 list: 🗂 Add your assistant only while there is none; once made she shows as 🗂 <name> - your assistant",
    rows0.some((r) => r.value === "__assistant") && !rows1.some((r) => r.value === "__assistant") && rows1.find((r) => r.value === "Samantha Guy").label === "🗂 Samantha Guy - your assistant" && rows1.find((r) => r.value === "Samantha Guy").on
    && !rows2.some((r) => r.value === "__assistant") && rows2.find((r) => r.value === "Kevin").label === "🎭 Kevin", { rows1, rows2 });
  fs.rmSync(process.env.BITGEN_CALENDAR_DIR, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
