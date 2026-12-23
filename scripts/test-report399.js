#!/usr/bin/env node
/* bitGen Studio — 3.399.0 unit tests: 📄 "SAM, GIVE ME A REPORT". Tim (15 Dec): a PDF of what she did (her decisions / cards / actions
 * log) and what she recommends, saved + opened. lib/assistantLog.js (her actions log), lib/assistantReport.js (the ask, the period, the
 * facts, "Needs you", her words), lib/assistantReportPdf.js (the PDF - its text read back out of the file), characterMind.talk's report
 * turn, the routes, the cards' log lines on the PC and the phone. A character of the test's own (Sam's setup, {sam: true}), a temp
 * calendar / inventory / Google usage; the LLM is a stand-in; the PDFs made in the project's pdf folder are removed at the end. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const ROOT = path.join(__dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "report399-"));
process.env.BITGEN_CALENDAR_DIR = path.join(TMP, "cal");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const R = require(path.join(ROOT, "lib", "assistantReport.js"));
const L = require(path.join(ROOT, "lib", "assistantLog.js"));
const RP = require(path.join(ROOT, "lib", "assistantReportPdf.js"));
const A = require(path.join(ROOT, "lib", "assistantCal.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const CS = require(path.join(ROOT, "lib", "calendarStore.js"));
const I = require(path.join(ROOT, "lib", "inventory.js"));
const GU = require(path.join(ROOT, "lib", "googleUsage.js"));
const PS = require(path.join(ROOT, "lib", "pdfStore.js"));
I.setDirs({ home: path.join(TMP, "home"), accounting: path.join(TMP, "acct") });
GU.setDir(path.join(TMP, "usage"));
const NOW = new Date(2026, 11, 16, 9, 30), NAME = "Report399 Sam";
const made = [];

/** the words in a PDF made by pdf-lib with the standard fonts: inflate each stream, read the <hex> Tj strings */
function pdfText(buf) {
  const s = Buffer.from(buf).toString("latin1"), out = [];
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g; let m;
  while ((m = re.exec(s))) {
    let t = ""; try { t = zlib.inflateSync(Buffer.from(m[1], "latin1")).toString("latin1"); } catch (e) { t = m[1]; }
    let k; const tj = /<([0-9A-Fa-f]*)>\s*Tj/g;
    while ((k = tj.exec(t))) out.push(Buffer.from(k[1], "hex").toString("latin1"));
  }
  return out.join("\n");
}

// ---------- the ask ----------
const yes = ["Sam, give me a report", "give me a report please", "report please", "Report", "Can you make me a report for this week?", "Sam can I get a PDF report of the last 3 days", "weekly report", "hey sam, report for yesterday", "send me your report on what you did", "I need a report"];
const no = ["the report from the college says the board meets", "did you read the report I sent?", "make the report on enrolments shorter", "his report card was good", "they reported it", "what's on today?"];
check("isAsk: a request for her report (" + yes.length + " ways)", yes.every((t) => R.isAsk(t)), yes.filter((t) => !R.isAsk(t)));
check("isAsk: not a chat that only mentions a report (" + no.length + ")", no.every((t) => !R.isAsk(t)), no.filter((t) => R.isAsk(t)));
// ---------- the period ----------
const rg = (t) => { const r = R.range(t, NOW); return [r.label, r.from.getDate(), r.from.getMonth()]; };
check("range: the last 7 days by default (10 Dec - now)", JSON.stringify(rg("give me a report")) === JSON.stringify(["the last 7 days", 10, 11]), rg("give me a report"));
check("range: today / yesterday (to the start of today) / this week (Monday 14th) / last week (7th - 14th)",
  rg("today")[0] === "today" && rg("today")[1] === 16 && rg("yesterday")[1] === 15 && +R.range("yesterday", NOW).to === +new Date(2026, 11, 16) && JSON.stringify(rg("this week")) === JSON.stringify(["this week", 14, 11])
  && JSON.stringify(rg("last week")) === JSON.stringify(["last week", 7, 11]) && +R.range("last week", NOW).to === +new Date(2026, 11, 14));
check("range: this month (1st) / last month (1 Nov - 1 Dec) / 3 days / 2 weeks / a fortnight / everything",
  rg("this month")[1] === 1 && JSON.stringify(rg("last month")) === JSON.stringify(["last month", 1, 10]) && JSON.stringify(rg("last 3 days")) === JSON.stringify(["the last 3 days", 14, 11])
  && rg("2 weeks")[0] === "the last 2 weeks" && rg("2 weeks")[1] === 3 && rg("a fortnight")[0] === "the last 2 weeks" && R.range("everything", NOW).from.getTime() === 0);
// ---------- her actions log ----------
L.setDir(() => path.join(TMP, "mind"));
const e1 = L.log("X", { kind: "agreed", title: "Dentist", when: "tomorrow at 3:00 pm", via: "pc" }, { now: new Date(2026, 11, 15, 10) });
L.log("X", { kind: "draft", title: "Re: Visa letter" }, { now: new Date(2026, 11, 1, 10) });
const bad = L.log("X", { kind: "rm -rf", title: "x" });
check("log: a line per action in actions.jsonl ({t, kind, title, when, via}); an unknown kind is refused",
  e1 && e1.kind === "agreed" && e1.via === "pc" && bad === null && fs.readFileSync(path.join(TMP, "mind", "actions.jsonl"), "utf8").trim().split("\n").length === 2);
check("read: the lines in a range, oldest first", L.read("X", { from: new Date(2026, 11, 10) }).length === 1 && L.read("X").map((e) => e.title).join() === "Re: Visa letter,Dentist");
check("fromDecision: the cards' kinds -> log kinds", L.fromDecision("ok") === "agreed" && L.fromDecision("move") === "moved" && L.fromDecision("no") === "declined" && L.fromDecision("mailno") === "mailno" && L.fromDecision("x") === "");
L.setDir(null);
check("log: no folder is made for a character that does not exist", L.log("No Such Person 399", { kind: "agreed", title: "x" }) === null && !fs.existsSync(path.join(ROOT, "characters", "__no_such__")));
// ---------- what she offered (her history) ----------
const HIST = "Conversation with Sam\nTue Dec 15 2026\n\n[9:00:00 am] You: anything on?\n\n[9:00:01 am] Sam: Board at 2.\n(suggested for the calendar: Read the papers - today 11am; Call Mark - tomorrow 9am)\n(looked up on the web: [1] Fair Work pay guide https://www.fairwork.gov.au/pay)\n\n[3:10:00 pm] You: how far to Civic?\n\n[3:10:02 pm] Sam: 12 minutes by car.\n(routes: Home to Civic - 12 min, 8 km)\n\n";
const H = R.histItems([{ date: "2026-12-15", text: HIST }, { date: "2026-11-01", text: HIST }], "Sam", new Date(2026, 11, 10), NOW);
check("histItems: her suggestions / look-ups / routes out of her .hist lines, Tim's turns counted, days outside the period skipped",
  H.suggested.length === 2 && H.suggested[0].title === "Read the papers" && H.suggested[1].when === "tomorrow 9am" && H.searched.length === 1 && H.searched[0].url === "https://www.fairwork.gov.au/pay"
  && H.searched[0].title === "Fair Work pay guide" && H.routes[0].title === "Home to Civic - 12 min, 8 km" && H.talks === 2 && new Date(H.routes[0].t).getHours() === 15, H);
const talk = [{ role: "user", text: "hi", t: +new Date(2026, 11, 12) }, { role: "assistant", text: "hello", t: +new Date(2026, 11, 12) }, { role: "assistant", text: "No worries, Tim - Gym is in your calendar.", t: +new Date(2026, 11, 13) }, { role: "assistant", text: "Done.", t: +new Date(2026, 11, 15, 12) }];
const ea = R.earlierLines(talk, new Date(2026, 11, 10), NOW, new Date(2026, 11, 15));
check("earlierLines: her decision lines (a lone assistant turn) from before the log, in the period", ea.length === 1 && /Gym/.test(ea[0].text), ea);
// ---------- recommendations + her words ----------
const facts = { label: "the last 7 days", from: new Date(2026, 11, 10).toISOString(), made: NOW.toISOString(), talks: 4,
  did: { agreed: [{ title: "Dentist", when: "tomorrow at 3:00 pm" }], moved: [], declined: [], draft: [{ title: "Re: Visa letter" }], sent: [], mailno: [], brief: [], searched: [], routes: [], suggested: [{ title: "Call Mark" }], earlier: [] },
  openCards: [{ title: "Call Mark", when: "tomorrow 9am" }], upcoming: [{ title: "Board", when: "Wed 16 Dec, 2:00 pm - 3:00 pm", tentative: false }, { title: "Lunch?", when: "Thu 17 Dec, 12:00 pm", tentative: true }],
  clashes: [{ a: "Board", b: "Payroll", when: "Wed 16 Dec, 2:30 pm" }], mail: [{ from: "Dean <dean@uni.edu>", subject: "Accreditation", level: 3, why: "deadline Friday" }, { from: "News", subject: "Weekly", level: 0, seen: false }],
  stock: [{ name: "Home", open: ["Milk"], low: ["Eggs", "Bread"], samAdded: [] }], google: { any: true, usd: 0, routes: 3, dynmap: 1, billable: false } };
const needs = R.recommend(facts);
check("recommend: the open card, the important mail, the other unread, the Drafts, the clash, the tentative event, low stock, the shopping list",
  needs.length === 8 && /Decide on "Call Mark"/.test(needs[0]) && /Reply to Dean about "Accreditation" \(deadline Friday\)/.test(needs[1]) && /1 other unread email/.test(needs[2])
  && /Check your Drafts: I saved a reply there \(Re: Visa letter\)/.test(needs[3]) && /clash on Wed 16 Dec/.test(needs[4]) && /"Lunch\?"/.test(needs[5]) && /Home: running low on Eggs and Bread/.test(needs[6]) && /1 thing on the shopping list \(Milk\)/.test(needs[7]), needs);
const ft = R.factsText(facts);
check("factsText: what her LLM reads - the period, each fact, never more than given", /REPORT PERIOD: the last 7 days/.test(ft) && /Dentist - tomorrow at 3:00 pm/.test(ft) && /Accreditation" \[important\]/.test(ft) && /GOOGLE MAPS COST/.test(ft) && /talked to you 4 times/.test(ft));
const pl = R.parseLlm("**SUMMARY:** A busy week - the Board ate Wednesday.\nYou did well on mail.\n- RECOMMEND: Block Friday morning for accreditation.\nRECOMMEND: Ask Mark about the roster.\nRECOMMEND: a\nRECOMMEND: b\nRECOMMEND: c");
check("parseLlm: SUMMARY (its next lines too) and up to 4 RECOMMEND lines, bold / bullets dropped", pl.summary === "A busy week - the Board ate Wednesday. You did well on mail." && pl.recommend.length === 4 && pl.recommend[0] === "Block Friday morning for accreditation.", pl);
check("ASK: only from the facts - never invent", /ONLY the facts below/.test(R.ASK) && /never invent/.test(R.ASK));
check("sayLine: her words name the period, what she did, what needs him and the file", /the last 7 days/.test(R.sayLine({ label: "the last 7 days", did: 5, needs: 2, file: "Sam report.pdf" }, 0)) && /5 things I did/.test(R.sayLine({ label: "x", did: 5, needs: 2, file: "f.pdf" }, 0)) && /2 things need you/.test(R.sayLine({ label: "x", did: 5, needs: 2, file: "f.pdf" }, 0.99)));

(async () => {
  try {
    // ---------- the PDF ----------
    const bytes = await RP.pdf(Object.assign({}, facts, { name: "Samantha Guy", speaks: "Sam", role: "Executive assistant", summary: "A busy week 🎉 - the Board ate Wednesday.", byLlm: true, needs, mine: ["Block Friday morning."] }));
    const txt = pdfText(bytes), PL = require(path.join(ROOT, "static", "vendor", "pdf-lib.min.js")), doc = await PL.PDFDocument.load(bytes);
    check("pdf: a real PDF (%PDF-, pdf-lib reads it back), titled \"Report from Sam - the last 7 days\"", Buffer.from(bytes).toString("latin1", 0, 5) === "%PDF-" && doc.getPageCount() >= 1 && doc.getTitle() === "Report from Sam - the last 7 days", doc.getTitle());
    check("pdf: its words - the head, In short (the emoji left out, no \"?\"), At a glance, What I did, What I recommend (Needs you + My suggestions), Coming up, Clashes, Your mail, Shopping & stock, Costs, page 1 of n",
      /Report from Sam/.test(txt) && /Samantha Guy - Executive assistant/.test(txt) && /A busy week - the Board ate Wednesday\./.test(txt) && !/\?/.test(txt.split("A busy week")[1].split("\n")[0]) && /Needs you/.test(txt) && /At a glance|Talks/.test(txt)
      && /Added: "Dentist" - tomorrow at 3:00 pm/.test(txt) && /Saved a reply in Drafts: "Re: Visa letter"/.test(txt) && /My suggestions/.test(txt) && /Block Friday morning\./.test(txt) && /Coming up - the next 7 days/.test(txt)
      && /"Board" and "Payroll" overlap/.test(txt) && /Important - Dean: "Accreditation"/.test(txt) && /Running low, not on the list: Eggs, Bread\./.test(txt) && /Google Maps in this period: US\$0\.00/.test(txt) && /page 1 of \d/.test(txt), txt.slice(0, 1500));
    const many = Object.assign({}, facts, { speaks: "Sam", summary: "x", needs: Array.from({ length: 80 }, (_, i) => "Line number " + i + " that is long enough to wrap around the page width once or twice when it is drawn in the PDF at ten and a half points.") });
    const big = await PL.PDFDocument.load(await RP.pdf(many));
    check("pdf: a long list runs on to more pages, each with its footer", big.getPageCount() >= 3 && /page 3 of/.test(pdfText(await RP.pdf(many))), big.getPageCount());

    // ---------- the whole thing: a test Sam, a talk, the routes ----------
    CS.upsert("personal", { title: "Academic Board", start: "2026-12-16T14:00", end: "2026-12-16T15:00", location: "Room 3" });
    CS.upsert("personal", { title: "Payroll run", start: "2026-12-16T14:30", end: "2026-12-16T15:30" });
    I.list("home", { do: "add", name: "Milk", qty: 2 });
    A.ensure(undefined, NAME, { sam: true });
    const D = require(path.join(ROOT, "lib", "assistantDecide.js"));
    D.decide({ name: NAME, kind: "ok", title: "Dentist", start: "2026-12-17T15:00", end: "2026-12-17T15:30" }, { quick: { decide() {} }, now: new Date(2026, 11, 15, 10), rnd: 0, store: { upsert: (c, e) => e } });
    const lg = L.read(NAME);
    check("📱 a card decided on the phone (/api/assistant/decide) is logged: agreed, when in words, via phone", lg.length === 1 && lg[0].kind === "agreed" && lg[0].title === "Dentist" && lg[0].via === "phone" && /Thu 17 Dec|in 2 days|at 3:00 pm/.test(lg[0].when), lg);
    const H2 = {}; require(path.join(ROOT, "routes", "characterTalk.js")).mount({ get: (p, ...f) => { H2["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H2["POST " + p] = f[f.length - 1]; } });
    const call = (k, body) => new Promise((ok) => { let st = 200; const res = { status(s) { st = s; return this; }, json(j) { ok({ st, j }); } }; Promise.resolve(H2[k]({ body, query: {} }, res)); });
    const lr = await call("POST /api/assistant/log", { name: NAME, kind: "draft", title: "Re: Accreditation" }), lb = await call("POST /api/assistant/log", { name: NAME, kind: "sudo", title: "x" });
    check("🖥 POST /api/assistant/log: a PC card's decision (draft) logged via pc; a wrong kind -> 400", lr.j.ok === true && L.read(NAME).some((e) => e.kind === "draft" && e.via === "pc") && lb.st === 400, [lr, lb]);
    // 3.451.3: the route logs at the REAL time - after 16 Dec that is past the report's week (NOW), so the draft fell out and this failed every
    // day since it was written; the same PC draft, timed inside the week the report covers
    L.log(NAME, { kind: "draft", title: "Re: Accreditation", via: "pc" }, { now: new Date(+NOW - 3600000) });
    // characterMind.talk - no LLM of hers: the report is still made (facts + Needs you), her line answers
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "" }));
    const t1 = await M.talk({ BASE: ROOT }, { name: NAME, text: "Sam, give me a report for this week", now: NOW });
    if (t1.report) made.push(t1.report.file);
    const f1 = t1.report ? fs.readFileSync(PS.file(t1.report.file)) : Buffer.alloc(0), x1 = pdfText(f1);
    check("talk: \"Sam, give me a report for this week\" without an LLM -> her line + {report: file, url /api/pdf/file/…, label this week} - the PDF in the project's pdf folder",
      t1.ok && t1.report && t1.report.label === "this week" && /^\/api\/pdf\/file\//.test(t1.report.url) && /^Sam report 2026-12-16 0930\.pdf$/.test(t1.report.file) && /this week/.test(t1.reply) && f1.length > 1000, t1);
    check("…the PDF lists what she did (the Dentist from the phone, the draft from the PC), the clash, Milk on the list; a plain opening paragraph",
      /Added: "Dentist"/.test(x1) && /\(from the phone\)/.test(x1) && /Saved a reply in Drafts: "Re: Accreditation"/.test(x1) && /"Academic Board" and "Payroll run" overlap|"Payroll run" and "Academic Board" overlap/.test(x1) && /On the list: Milk/.test(x1) && /For this week: 1 event into your calendar and 1 mail reply\./.test(x1), x1.slice(0, 1200));
    check("…logged as a report, remembered as her turn (\"made the report\")", L.read(NAME).some((e) => e.kind === "report" && e.detail === t1.report.file)
      && M.historyDays(M.mindDir(NAME)).some((d) => /made the report: Sam report/.test(fs.readFileSync(d.file, "utf8"))));
    // with an LLM: her own words, only from the facts
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "stand-in.gguf" }));
    let seen = null;
    const complete = async (o) => { seen = o; return { ok: true, text: "SUMMARY: Quiet-ish week, Tim - the Board and payroll collide on Wednesday.\nRECOMMEND: Move payroll to Thursday morning." }; };
    const t2 = await M.talk({ BASE: ROOT }, { name: NAME, text: "report please", now: new Date(2026, 11, 16, 9, 31), complete });
    if (t2.report) made.push(t2.report.file);
    const x2 = t2.report ? pdfText(fs.readFileSync(PS.file(t2.report.file))) : "";
    check("talk with her LLM: it is asked for SUMMARY / RECOMMEND from the facts (the clash in them, Needs you not repeated) - her words in the PDF",
      seen && /ONLY the facts below/.test(seen.messages[1].content) && /CLASHES/.test(seen.messages[1].content) && /ALREADY LISTED AS NEEDING HIM/.test(seen.messages[1].content) && seen.llm_file === "stand-in.gguf"
      && t2.report.byLlm === true && t2.report.mine === 1 && /Quiet-ish week, Tim/.test(x2) && /Move payroll to Thursday morning\./.test(x2) && /the last 7 days/.test(t2.reply), { r: t2.report, x2: x2.slice(0, 500) });
    // an ordinary chat still goes to the LLM
    let asked = false; const t3 = await M.talk({ BASE: ROOT }, { name: NAME, text: "did you read the report I sent?", now: NOW, web: false, complete: async () => { asked = true; return { ok: true, text: "Not yet - send it over?" }; } });
    check("…a chat that only mentions a report is an ordinary turn (no PDF)", asked && t3.ok && !t3.report);
    // the route (button / phone without words)
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "" }));   // no model is loaded by the test
    const rr = await call("POST /api/assistant/report", { name: NAME, text: "today" });
    if (rr.j && rr.j.report) made.push(rr.j.report.file);
    check("POST /api/assistant/report {name, text: today} -> {ok, line, report}; not an assistant -> 404", rr.j.ok && rr.j.report.label === "today" && /today/.test(rr.j.line), rr);
    const rn = await call("POST /api/assistant/report", { name: "No Such Person 399" });
    check("…someone who is not an assistant -> 404", rn.st === 404, rn);
    // the brief is logged
    const CI = require(path.join(ROOT, "lib", "characterInitiative.js"));
    Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "stand-in.gguf" }));   // the brief's stand-in answers
    const b = await CI.compose({ BASE: ROOT }, { name: NAME, now: new Date(2026, 11, 17, 9, 30), complete: async () => ({ ok: true, text: "Morning Tim.\nSUGGEST: Call Mark | today 11am | 15" }) });
    check("☀ her morning brief: a brief line in the log, its suggestion kept under it in her history (the report counts it)",
      b.ok && L.read(NAME).some((e) => e.kind === "brief") && M.historyDays(M.mindDir(NAME)).some((d) => /\(suggested for the calendar: Call Mark - /.test(fs.readFileSync(d.file, "utf8"))), b);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }

  // ---------- the pages ----------
  const PA = rd("ext", "promptdock", "ptassistant.js"), QC = rd("static", "quickchat.js"), IX = rd("static", "index.html"), PT = rd("ext", "promptdock", "pttalk.js"), SJ = rd("mobile", "www", "lib", "sam.js"), AJ = rd("mobile", "www", "app.js");
  const P = require(path.join(ROOT, "ext", "promptdock", "ptassistant.js"));
  check("PC cards log every decision (ok / move / no / mailno / draft) through POST /api/assistant/log", /function logAct\(who, kind, title, when, line, card\)/.test(PA) && /\/api\/assistant\/log/.test(PA) && (PA.match(/\bsaid\(who, opt, /g) || []).length === 8 && /logAct\(who, kind, title, when, line, card\);/.test(PA));
  check("reportHtml: only /api/pdf/file/<name> links (📄 Open the report - <period>)", /📄 Open the report - the last 7 days/.test(P.reportHtml({ url: "/api/pdf/file/Sam%20report.pdf", label: "the last 7 days" })) && P.reportHtml({ url: "https://evil.example/x.pdf" }) === "" && P.reportHtml({ url: "/api/pdf/file/../x" }) === "");
  check("the quick prompt (and the chat docker) show the link and open the report", /me\.report = j\.report; if \(root\.H3Assistant && root\.H3Assistant\.openReport\) root\.H3Assistant\.openReport\(j\.report\)/.test(QC) && /m\.report && root\.H3Assistant\.report/.test(QC)
    && /H3Assistant\.report\(el, r\.report\); H3Assistant\.openReport\(r\.report\)/.test(IX) && /report: j\.report \|\| null/.test(PT));
  check("📱 the phone: 📄 Open the report under her answer -> X.openPdf (the app's cache + Android's PDF viewer; LAN / tunnel / relay)", /me\.report = j\.report \|\| null/.test(SJ) && /function reportEl\(rep\)/.test(SJ) && /X\.openPdf\(rep\.file\)/.test(SJ)
    && /function openPdf\(name\)/.test(AJ) && /"\/api\/pdf\/file\/" \+ encodeURIComponent\(name\)/.test(AJ) && /contentType: "application\/pdf"/.test(AJ) && /openPdf: openPdf/.test(AJ) && /relayFile\(path\)\.then\(b64of\)/.test(AJ));

  for (const f of made) { try { fs.unlinkSync(PS.file(f)); } catch (e) { /* gone */ } }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
