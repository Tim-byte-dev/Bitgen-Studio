// routes/accounting.js — 2.877.0: 📒 the Accounts docker's books (lib/accounting.js). Mounted from routes/index.js BEFORE the
// 100 KB json parser (receipts and bills come up as pictures / PDFs). ?biz= = a business details id (lib/businessProfiles.js) or main.
//   GET    /api/accounts?biz=&at=                    the books (documents with paid / balance / status) + the business list
//   GET    /api/accounts/report?biz=&kind=&period=&from=&to=&at=&journal=&account=&basis=&which=
//                                                    summary | journal | ledger | tb | pl | bs | bas | aged | jobs
//   POST   /api/accounts/doc        {biz, doc, file (data: URL)}      a receipt, a bill to pay or an invoice we sent
//   DELETE /api/accounts/doc/:id?biz=
//   GET    /api/accounts/file/:name?biz=              the attached receipt / bill
//   POST   /api/accounts/payment    {biz, payment}    paid on a bill / received on an invoice;   DELETE /api/accounts/payment/:id
//   POST   /api/accounts/journal    {biz, entry}      a general journal entry;                   DELETE /api/accounts/journal/:id
//   POST   /api/accounts/job        {biz, job};       DELETE /api/accounts/job/:code
//   POST   /api/accounts/account    {biz, account};   DELETE /api/accounts/account/:code
//   POST   /api/accounts/settings   {biz, settings}   cash / accrual, GST registered, invoice / quote prefix, terms, how to pay, profile
//   2.883.0  🧾 GET / POST /api/accounts/tax {tax} · POST /api/accounts/payrun {pay}
//   2.889.0  💵 GET /api/accounts/settle/ato ?period|from&to&basis (the plan) · POST /settle/ato {lodge: {from, to, basis, date, pay}}
//            · POST /settle/atopay {pay: {date, amount, account, refund}} · GET /settle/super ?at · POST /settle/super {pay: {date, amount, account, fund}}
//   2.882.0  🏦 Bank (lib/bankRec.js + lib/bankStatement.js): GET /api/accounts/bank?biz=&account= · POST /api/accounts/bank/import
//            {account, name, text, dayFirst, map} · POST /api/accounts/bank/line/:id/match {key} | /unmatch | /ignore {on} | /create {how}
//            DELETE /api/accounts/bank/line/:id · GET /api/accounts/bank/check?account=&date=&balance= · POST /api/accounts/bank/reconcile
//            {account, date, balance} · POST /api/accounts/bank/unreconcile {account}
//   2.878.0  POST /api/accounts/quote/:id/state {state} · POST /api/accounts/quote/:id/invoice {date} · GET /api/accounts/print/:id?biz=&auto=1
"use strict";
const express = require("express");
/** whose details head an invoice: the books' own business, else the one picked in Accounts (settings.profile), else the last used */
function printBusiness(bizId, B) {
  try {
    const P = require("../lib/businessProfiles"), L = P.list();
    return L.profiles.find((p) => p.id === bizId) || L.profiles.find((p) => p.id === B.settings.profile) || L.profiles.find((p) => p.id === L.last) || null;
  } catch (e) { return null; }
}
function mount(app) {
  const A = () => require("../lib/accounting");
  const biz = (req) => String((req.body && req.body.biz) || req.query.biz || "main");
  const wrap = (fn) => (req, res) => { try { res.json(fn(req)); } catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); } };
  const big = express.json({ limit: "40mb" }), small = express.json({ limit: "1mb" });
  app.get("/api/accounts", wrap((req) => {
    const B = A().load(biz(req));
    let businesses = [];
    try { const BD = require("../lib/businessDb"); if (BD.store().mode === "db") BD.sync().catch(() => {}); } catch (e) { /* 2.897.0: a shared database's details - fetched for the next look, never waited for */ }
    try { businesses = require("../lib/businessProfiles").list().profiles.map((p) => ({ id: p.id, name: p.company || p.name })); } catch (e) { /* none */ }
    // 3.538.0: books whose business details were deleted can still be opened (nothing led to them any more)
    try { const fs = require("fs"), path = require("path"), root = A().root(); for (const n of fs.readdirSync(root)) if (n !== "main" && /^[a-z0-9_-]{1,40}$/i.test(n) && !businesses.some((b) => b.id === n) && fs.existsSync(path.join(root, n, "books.json"))) businesses.push({ id: n, name: "Books " + n + " (its business details are gone)", gone: true }); } catch (e) { /* no books yet */ }
    return Object.assign(A().view(B, req.query.at), { biz: biz(req), businesses, kinds: A().KINDS, tax: A().TAX, journalNames: A().JOURNALS });
  }));
  app.get("/api/accounts/report", wrap((req) => A().report(A().load(biz(req)), req.query)));
  app.post("/api/accounts/doc", big, wrap((req) => A().saveDoc(biz(req), (req.body || {}).doc, (req.body || {}).file || "")));
  app.delete("/api/accounts/doc/:id", wrap((req) => ({ ok: A().removeDoc(biz(req), req.params.id) })));
  app.get("/api/accounts/file/:name", (req, res) => {
    let p = ""; try { p = A().filePath(biz(req), req.params.name); } catch (e) { /* bad biz */ }
    if (!p || !require("fs").existsSync(p)) return res.status(404).json({ error: "no such file" });
    res.sendFile(p);
  });
  // 2.878.0: ✍ invoices + quotes - a quote's state, a quote made an invoice, the page to print / Save as PDF
  app.post("/api/accounts/quote/:id/state", small, wrap((req) => A().quoteState(biz(req), req.params.id, (req.body || {}).state)));
  app.post("/api/accounts/quote/:id/invoice", small, wrap((req) => A().quoteToInvoice(biz(req), req.params.id, (req.body || {}).date)));
  app.get("/api/accounts/print/:id", (req, res) => {
    try {
      const B = A().load(biz(req)), V = A().view(B), d = V.docs.find((x) => x.id === req.params.id);
      if (!d || !["invoice", "quote", "credit"].includes(d.kind)) return res.status(404).json({ error: "no such invoice, quote or credit note" });
      const business = printBusiness(biz(req), B);
      const html = require("../lib/accountingPrint").printHtml(d, B, business, { auto: req.query.auto === "1", issues: A().invoiceIssues(B, d, business) });
      res.type("html").send(html);
    } catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); }
  });
  // 2.879.0: an invoice / quote as the image editor template's fields (📒 Layout ▾ = a template -> 🖨 fills it in the editor)
  app.get("/api/accounts/fields/:id", wrap((req) => {
    const B = A().load(biz(req)), d = A().view(B).docs.find((x) => x.id === req.params.id);
    if (!d || !["invoice", "quote", "credit"].includes(d.kind)) throw Object.assign(new Error("no such invoice, quote or credit note"), { status: 404 });
    const business = printBusiness(biz(req), B);
    return Object.assign(require("../lib/accountingPrint").fieldsFor(d, B, business), { kind: d.kind, number: d.number, layout: d.kind === "quote" ? B.settings.quoteLayout || "" : B.settings.invoiceLayout || "", issues: A().invoiceIssues(B, d, business) });
  }));
  // 2.880.0: ✨ a receipt / bill read by the vision LLM (a draft for the dialog), ⤓ CSV of a list / report, 🖨 the BAS worksheet page
  app.post("/api/accounts/read", big, async (req, res) => {
    try { res.json(await require("../lib/receiptRead").read((req.body || {}).file, { name: (req.body || {}).name, today: (req.body || {}).today })); }
    catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); }
  });
  app.get("/api/accounts/csv", (req, res) => {
    try {
      const B = A().load(biz(req)), kind = String(req.query.kind || ""), C = require("../lib/accountingCsv");
      const R = kind === "docs" ? (() => { const V = A().view(B); return Object.assign(V, { docs: require("../ext/acctdock/acctdock.js").filterDocs(V.docs, req.query.filter) }); })() : A().report(B, Object.assign({}, req.query, { kind }));
      const name = `${biz(req) === "main" ? "accounts" : "accounts-" + biz(req)}-${kind}${R.period ? "-" + R.period.from + "_" + R.period.to : ""}.csv`;
      res.set("Content-Disposition", `attachment; filename="${name}"`).type("text/csv; charset=utf-8").send(C.csv(C.rowsFor(kind, R, B)));
    } catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); }
  });
  app.get("/api/accounts/bas-print", (req, res) => {
    try { const B = A().load(biz(req)); res.type("html").send(require("../lib/accountingCsv").basHtml(A().report(B, Object.assign({}, req.query, { kind: "bas" })), B, printBusiness(biz(req), B))); }
    catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); }
  });
  // 2.881.0: ⤓ the document as a real PDF (lib/invoicePdf.js) - inline, or ?b64=1 {name, data} for ✉ emailing it
  app.get("/api/accounts/pdf/:id", async (req, res) => {
    try {
      const B = A().load(biz(req)), d = A().view(B).docs.find((x) => x.id === req.params.id);
      if (!d || !["invoice", "quote", "credit"].includes(d.kind)) return res.status(404).json({ error: "no such invoice, quote or credit note" });
      const business = printBusiness(biz(req), B);
      let logo = null;
      try { const lp = business && business.id ? require("../lib/businessProfiles").logoPath(business.id) : ""; if (lp && /\.(png|jpe?g)$/i.test(lp)) logo = { bytes: require("fs").readFileSync(lp), type: /png$/i.test(lp) ? "png" : "jpg" }; } catch (e) { /* no logo */ }
      const bytes = Buffer.from(await require("../lib/invoicePdf").pdf(d, B, business, { logo }));
      const name = `${require("../lib/accountingPrint").titleOf(d, B)} ${d.number || ""}${d.party ? " - " + d.party : ""}`.replace(/[\\/:*?"<>|]+/g, "-").trim() + ".pdf";
      if (req.query.b64 === "1") return res.json({ name, type: "application/pdf", size: bytes.length, data: bytes.toString("base64") });
      res.set("Content-Disposition", `inline; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"`).type("application/pdf").send(bytes);
    } catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); }
  });
  app.post("/api/accounts/doc/:id/sent", small, wrap((req) => A().markSent(biz(req), req.params.id, (req.body || {}).date)));
  // 2.883.0: 🧾 the business's tax settings (PAYG withholding / instalments, super rate) and 👷 pay runs (lib/accountingTax.js)
  const TX = () => require("../lib/accountingTax");
  app.get("/api/accounts/tax", wrap((req) => ({ tax: TX().settings(A().load(biz(req))), structures: TX().STRUCT, cycles: TX().CYCLE, instalments: TX().INSTAL })));
  app.post("/api/accounts/tax", small, wrap((req) => TX().saveTax(biz(req), (req.body || {}).tax)));
  app.post("/api/accounts/payrun", small, wrap((req) => TX().payRun(biz(req), (req.body || {}).pay)));
  // 2.889.0: 💵 the BAS lodged + paid to the ATO, super paid (lib/accountingSettle.js)
  const ST = () => require("../lib/accountingSettle");
  app.get("/api/accounts/settle/ato", wrap((req) => { const q = req.query || {}, B = A().load(biz(req)), per = q.from && q.to ? { from: q.from, to: q.to } : A().period(q.period || "lastquarter", q.at); return ST().atoPlan(B, per.from, per.to, q.basis); }));
  app.post("/api/accounts/settle/ato", small, wrap((req) => ST().lodge(biz(req), (req.body || {}).lodge)));
  app.post("/api/accounts/settle/atopay", small, wrap((req) => ST().atoPay(biz(req), (req.body || {}).pay)));
  app.get("/api/accounts/settle/super", wrap((req) => ST().superPlan(A().load(biz(req)), (req.query || {}).at)));
  app.post("/api/accounts/settle/super", small, wrap((req) => ST().superPay(biz(req), (req.body || {}).pay)));
  // 2.893.0: 👷 a year's payment summary per person (lib/accountingPaySummary.js) - the figures, the page to print, the CSV
  const PS = () => require("../lib/accountingPaySummary");
  app.get("/api/accounts/paysummary", wrap((req) => PS().summaryOf(biz(req), req.query.fy)));
  app.get("/api/accounts/paysummary/print", (req, res) => {
    try { const B = A().load(biz(req)); res.type("html").send(PS().html(PS().summary(B, req.query.fy), printBusiness(biz(req), B), req.query.person ? String(req.query.person) : "")); }
    catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); }
  });
  app.get("/api/accounts/paysummary/csv", (req, res) => {
    try {
      const S = PS().summaryOf(biz(req), req.query.fy), name = `payment-summaries-${S.label.replace(/\s+/g, "-")}${biz(req) === "main" ? "" : "-" + biz(req)}.csv`;
      res.set("Content-Disposition", `attachment; filename="${name}"`).type("text/csv; charset=utf-8").send(require("../lib/accountingCsv").csv(PS().rows(S)));
    } catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); }
  });
  // 2.882.0: 🏦 bank statements matched against the books, reconciled
  const R = () => require("../lib/bankRec");
  app.get("/api/accounts/bank", wrap((req) => R().viewOf(biz(req), req.query.account)));
  app.post("/api/accounts/bank/import", big, wrap((req) => { const b = req.body || {}; return R().importText(biz(req), String(b.account || ""), String(b.text || ""), { name: b.name, dayFirst: b.dayFirst !== false, map: b.map }); }));
  app.post("/api/accounts/bank/line/:id/match", small, wrap((req) => R().matchLine(biz(req), req.params.id, String((req.body || {}).key || ""))));
  app.post("/api/accounts/bank/line/:id/unmatch", small, wrap((req) => R().unmatchLine(biz(req), req.params.id)));
  app.post("/api/accounts/bank/line/:id/ignore", small, wrap((req) => R().ignoreLine(biz(req), req.params.id, (req.body || {}).on !== false)));
  app.post("/api/accounts/bank/line/:id/create", small, wrap((req) => R().createFor(biz(req), req.params.id, (req.body || {}).how)));
  app.delete("/api/accounts/bank/line/:id", wrap((req) => ({ ok: R().deleteLine(biz(req), req.params.id) })));
  app.get("/api/accounts/bank/check", wrap((req) => R().checkRec(biz(req), req.query.account, req.query.date, req.query.balance)));
  app.post("/api/accounts/bank/reconcile", small, wrap((req) => { const b = req.body || {}; return R().doReconcile(biz(req), b.account, b.date, b.balance); }));
  // 2.892.0: the remembered words -> account rules (⚙ Rules…)
  app.get("/api/accounts/bank/rules", wrap((req) => R().rulesOf(biz(req))));
  app.post("/api/accounts/bank/rules", small, wrap((req) => { const b = req.body || {}; return R().saveRuleFor(biz(req), b.rule, b.was); }));
  app.post("/api/accounts/bank/rules/delete", small, wrap((req) => { const b = req.body || {}; return R().deleteRuleFor(biz(req), b.key, b.sign); }));
  app.post("/api/accounts/bank/unreconcile", small, wrap((req) => R().undoReconcile(biz(req), (req.body || {}).account)));
  app.post("/api/accounts/payment", small, wrap((req) => A().savePayment(biz(req), (req.body || {}).payment)));
  app.delete("/api/accounts/payment/:id", wrap((req) => ({ ok: A().removePayment(biz(req), req.params.id) })));
  app.post("/api/accounts/journal", small, wrap((req) => A().saveJournal(biz(req), (req.body || {}).entry)));
  app.delete("/api/accounts/journal/:id", wrap((req) => ({ ok: A().removeJournal(biz(req), req.params.id) })));
  app.post("/api/accounts/job", small, wrap((req) => A().saveJob(biz(req), (req.body || {}).job)));
  app.delete("/api/accounts/job/:code", wrap((req) => ({ ok: A().removeJob(biz(req), req.params.code) })));
  app.post("/api/accounts/account", small, wrap((req) => A().saveAccount(biz(req), (req.body || {}).account)));
  app.delete("/api/accounts/account/:code", wrap((req) => ({ ok: A().removeAccount(biz(req), req.params.code) })));
  app.post("/api/accounts/settings", small, wrap((req) => A().saveSettings(biz(req), (req.body || {}).settings)));
}
module.exports = { mount };
