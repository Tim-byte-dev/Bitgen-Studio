#!/usr/bin/env node
/* bitGen Studio 3.459.0: 🗂 Sam opens the email Tim asks about and reads its attachments. Tim (19 Dec): "can we give sam the ability to look
 * at attachments in emails, read, pdf or interpret an image if necessary. for example i get an email with an attached pdf which is a bill, i
 * ask sam when the bill is due, she can't tell me the due date right now because she can't see the pdf".
 * lib/mailAttachments.js (wants / find / readAttachment: a PDF's text, a scanned PDF's page pictures and a picture to a model that sees, a
 * table / text file; kept and read once / open: the kept body or fetched / block / lookFor), lib/characterMind.js (the block in her prompt,
 * the emails opened returned), lib/assistantMail.js (she is told), ext/promptdock/ptassistant.js (openedHtml - shown under her answer). */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const ROOT = path.join(__dirname, ".."), MA = require("../lib/mailAttachments"), PL = require("../static/vendor/pdf-lib.min.js");
const JPG = Buffer.from("/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgQEBMQExYWFhYWFhoYGhsbGxoaGhobGxsdHR0iIiIdHR0bGx0dICAiIiUmJSMjIiMmJigoKDAwLi44ODpFRVP/xABLAAEBAAAAAAAAAAAAAAAAAAAABwEBAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIABAAEAMBIgACEQADEQD/2gAMAwEAAhEDEQA/ALgAD//Z", "base64");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "mailatt459-"));
const NOW = new Date("2026-12-19T09:00:00");
const day = (n) => new Date(+NOW - n * 86400000).toISOString();
(async () => {
  try {
    // ---- the attachments: a bill PDF with text, a scanned PDF (a page picture only), a photo, a CSV, a zip
    const bill = await PL.PDFDocument.create(), pg = bill.addPage([595, 842]), f = await bill.embedFont(PL.StandardFonts.Helvetica);
    pg.drawText("Canberra Power - Tax invoice", { x: 60, y: 760, size: 18, font: f });
    pg.drawText("Account 4471 2290", { x: 60, y: 730, size: 12, font: f });
    pg.drawText("Amount due: $142.60", { x: 60, y: 700, size: 14, font: f });
    pg.drawText("Due date: 15 January 2027", { x: 60, y: 680, size: 14, font: f });
    const billPdf = Buffer.from(await bill.save());
    const scan = await PL.PDFDocument.create(), sp = scan.addPage([595, 842]), im = await scan.embedJpg(new Uint8Array(JPG)); sp.drawImage(im, { x: 0, y: 0, width: 595, height: 842 });
    const scanPdf = Buffer.from(await scan.save());
    const P = await MA.pdfText(billPdf);
    check("a PDF's text is read in bitGen itself (pdf.js) - line by line", P.pages === 1 && /Amount due: \$142\.60/.test(P.text) && /Due date: 15 January 2027/.test(P.text) && P.text.split("\n").length >= 4, P);
    const imgs = await MA.pdfImages(scanPdf, 3);
    check("a scanned PDF's page picture comes out of it (the JPEG it holds)", imgs.length === 1 && imgs[0][0] === 0xff && imgs[0][1] === 0xd8, imgs.map((b) => b.length));
    // ---- the store: Tim's inbox (a fake of lib/mailStore.js)
    const msgs = [
      { uid: 11, from: { name: "Canberra Power", address: "bills@canberrapower.example" }, subject: "Your electricity bill is ready", date: day(9), seen: true, snippet: "Your latest bill is attached." },
      { uid: 12, from: { name: "Ann Lee", address: "ann@example.com" }, subject: "Lunch on Friday?", date: day(1), seen: false, snippet: "Are you free?" },
      { uid: 13, from: { name: "City Rates", address: "rates@act.example" }, subject: "Rates notice", date: day(20), seen: true, snippet: "Please find your rates notice enclosed (scanned)." },
      { uid: 14, from: { name: "Bob", address: "bob@example.com" }, subject: "Photo of the receipt", date: day(3), seen: true, snippet: "here is the receipt" },
      { uid: 15, from: { name: "Old Power", address: "old@example.com" }, subject: "Electricity bill", date: day(200), seen: true, snippet: "too old" }];
    const files = { 11: [["bill.pdf", "application/pdf", billPdf], ["usage.csv", "text/csv", Buffer.from("month,kwh\nNov,410\nDec,388\n")], ["terms.zip", "application/zip", Buffer.from("PK..")]],
      13: [["rates.pdf", "application/pdf", scanPdf]], 14: [["receipt.jpg", "image/jpeg", JPG]] };
    const bodies = {}, attDir = (id, fo, uid) => path.join(TMP, String(uid) + ".att");
    const bodyOf = (uid) => { const d = attDir("a1", "INBOX", uid); fs.mkdirSync(d, { recursive: true }); return { uid, text: "Hi Tim, please see attached. Kind regards.", attachments: (files[uid] || []).map(([name, type, buf], i) => { fs.writeFileSync(path.join(d, String(i)), buf); return { i, name, type, size: buf.length }; }) }; };
    bodies[11] = bodyOf(11);   // opened before in the Mail docker - kept; 13 / 14 are fetched from the server when needed
    const fetched = [];
    MA.HOOK.fetch = async (acc, uid) => { fetched.push(uid); bodies[uid] = bodyOf(uid); return bodies[uid]; };
    const store = { list: () => ({ accounts: [{ id: "a1", name: "Tim's mail" }] }), index: () => ({ msgs }), body: (id, fo, uid) => bodies[uid] || null, attDir, get: (id) => ({ id }) };
    const seen = [];
    MA.HOOK.describe = async (list) => { seen.push(...list); return list.map((x) => /rates/.test(x.originalname) ? "ACT RATES NOTICE\nAmount payable $612.00\nPay by 28 February 2027" : "RECEIPT - Bunnings ... TOTAL $54.90 - 12/12/2026"); };
    // ---- what Tim asks
    check("asked about a bill, a due date, an attachment, an invoice = look in the mail; small talk = not",
      MA.wants("when is my electricity bill due?") && MA.wants("what does the pdf Ann sent say") && MA.wants("how much is the invoice") && !MA.wants("how are you today?") && !MA.wants("book me a haircut"));
    const F = MA.find("when is my electricity bill due?", { store, now: NOW });
    check("find: the electricity bill first (his words + a bill question), read or not; never one older than 120 days", F[0] && F[0].uid === 11 && !F.some((m) => m.uid === 15) && !F.some((m) => m.uid === 12), F);
    // ---- the whole look: the bill opened, its PDF read
    const L1 = await MA.lookFor({}, "when is my electricity bill due?", { store, now: NOW });
    const o11 = L1.opened.find((m) => m.uid === 11), att = o11 && o11.attachments;
    check("lookFor: the bill's email opened from the kept copy (not fetched), its PDF READ - the amount and the due date are in what Sam is given",
      o11 && !fetched.includes(11) && att[0].how === "pdf" && /Due date: 15 January 2027/.test(att[0].text) && /Due date: 15 January 2027/.test(L1.block) && /ATTACHMENT: bill\.pdf/.test(L1.block) && /EMAILS BITGEN OPENED/.test(L1.block), { att, block: L1.block.slice(0, 600) });
    check("…the CSV beside it read as a table, a zip said to be not readable (no guessing)", att[1].how === "text" && /kwh/.test(att[1].text) && att[2].how === "skipped" && /not something bitGen reads/.test(att[2].note), att.slice(1));
    check("…a PDF with text never goes to the vision model", !seen.some((x) => /bill/.test(x.originalname)));
    // the scanned rates notice + the photo of a receipt: fetched, then a model that sees reads them
    const L2 = await MA.lookFor({}, "when do I have to pay the rates notice?", { store, now: NOW });
    const o13 = L2.opened.find((m) => m.uid === 13);
    check("a scanned PDF (no text): fetched from the server once, its page picture READ by a model that sees (asked to read every word) - the pay-by date reaches her",
      o13 && fetched.includes(13) && o13.attachments[0].how === "pdf-scan" && /Pay by 28 February 2027/.test(L2.block) && seen.some((x) => /rates\.pdf page 1/.test(x.originalname) && x.prompt === MA.READ_PROMPT && x.mimetype === "image/jpeg" && Buffer.isBuffer(x.buffer)), { o13, seen: seen.map((x) => x.originalname) });
    const L3 = await MA.lookFor({}, "how much was the receipt Bob sent me?", { store, now: NOW });
    const o14 = L3.opened.find((m) => m.uid === 14);
    check("a picture attached: looked at by a model that sees - its words and numbers in what she is given", o14 && o14.attachments[0].how === "picture" && /TOTAL \$54\.90/.test(L3.block), o14);
    const fu = await MA.lookFor({}, "when is it due?", { store, now: NOW, turns: [{ role: "user", content: "did the power bill come?" }] }), fu2 = await MA.lookFor({}, "when is it due?", { store, now: NOW, turns: [{ role: "user", content: "the movie tonight" }] });
    check("…\"when is it due?\" right after talking about the bill opens the bill; after talking about a movie, nothing", fu && fu.opened[0] && fu.opened[0].uid === 11 && fu2 === null, { fu: fu && fu.opened.map((m) => m.uid), fu2 });
    const n0 = seen.length; await MA.lookFor({}, "when do I have to pay the rates notice?", { store, now: NOW });
    check("…read ONCE: asked again, the kept reading is used (no second look, no second fetch)", seen.length === n0 && fetched.filter((u) => u === 13).length === 1, { n0, now: seen.length, fetched });
    check("\"anything in my mail?\" opens nothing (her inbox list is enough); \"the email from Ann\" opens Ann's",
      (await MA.lookFor({}, "anything in my mail?", { store, now: NOW })) === null && ((await MA.lookFor({}, "what did the email from Ann say?", { store, now: NOW })) || { opened: [] }).opened.some((m) => m.uid === 12));
    const none = await MA.lookFor({}, "when is the gas bill due?", { store: Object.assign({}, store, { index: () => ({ msgs: msgs.slice(1, 2) }) }), now: NOW });
    check("…a bill asked about that is not there: she is told plainly none matched (so she does not make one up)", none && none.opened.length === 0 && /no email matched/.test(none.block), none);
    // ---- Sam's talk: the opened emails in her prompt, returned for the page
    const Ch = require("../lib/characters.js"), A = require("../lib/assistantCal.js"), M = require("../lib/characterMind.js"), NAME = "MailAtt459 Sam " + process.pid;
    try {
      A.ensure(undefined, NAME, { sam: true }); Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { llm_file: "stand-in.gguf" }));
      let sys = "";
      const t = await M.talk({ BASE: ROOT }, { name: NAME, text: "when is my electricity bill due?", now: NOW, mailInbox: () => [],
        mailLook: (txt, o) => MA.lookFor({}, txt, Object.assign({ store }, o)),
        complete: async (o) => { sys = o.messages[0].content; return { ok: true, text: "Your Canberra Power bill ($142.60) is due on 15 January 2027." }; } });
      check("Sam's talk: the bill's PDF text is in her prompt, she is told bitGen opens attachments for her, and the emails opened come back for the page",
        t.ok && /EMAILS BITGEN OPENED/.test(sys) && /Due date: 15 January 2027/.test(sys) && /reads its PDF \/ picture \/ document for you/.test(sys) && /Never say you cannot open attachments/.test(sys)
        && t.opened.some((m) => m.uid === 11 && m.attachments.some((a) => a.name === "bill.pdf" && a.how === "pdf" && a.i === 0)), { opened: t.opened, sys: sys.slice(-400) });
    } finally { try { Ch.remove(NAME); } catch (e) { /* gone */ } }
    // ---- the line under her answer (pure)
    global.window = { document: { addEventListener() {} } }; require("../ext/promptdock/ptassistant.js"); const H = global.window.H3Assistant;
    const h = H.openedHtml([{ acc: "a1", uid: 11, from: "Canberra Power <bills@canberrapower.example>", subject: "Your electricity bill is ready", attachments: [{ i: 0, name: "bill.pdf", type: "application/pdf", how: "pdf" }, { i: 1, name: "receipt.jpg", type: "image/jpeg", how: "picture" }] }]);
    check("under her answer: 📎 the email opened and each attachment (read / looked at) - a PDF opens in bitGen's viewer",
      /📎 opened “Your electricity bill is ready”/.test(h) && /from Canberra Power</.test(h) && /bill\.pdf<\/a> <span[^>]*>\(read\)/.test(h) && /receipt\.jpg<\/a> <span[^>]*>\(looked at\)/.test(h)
      && /\/api\/mail\/a1\/attachment\?folder=INBOX&amp;uid=11&amp;i=0&amp;view=1/.test(h) && /&quot;pdf&quot;:true/.test(h), h);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
  finally { Object.keys(MA.HOOK).forEach((k) => { MA.HOOK[k] = null; }); try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* gone */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
