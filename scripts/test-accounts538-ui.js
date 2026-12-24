#!/usr/bin/env node
/* bitGen Studio — 3.538.0 in a REAL browser: 📒 the Accounts audit (Tim: "audit the accounts docker. remove the schoolbook lines"), with the mouse and keys: the plain pad, today's
 * date in the morning, messages that stay, a slow tab, credits used on a bill, which-column-is-which, changing a journal entry. Against the running app (H3_URL). SHOTS=folder. */
"use strict";
const path = require("path"), { execSync } = require("child_process"); let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) { if (!p) continue; try { ({ chromium } = require(p)); break; } catch { /* next */ } }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/", SHOTS = process.env.SHOTS; let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 }, timezoneId: "Australia/Sydney" }), errs = []; p.on("pageerror", (e) => { if (!/sandboxed/.test(e.message)) errs.push(e.message); });
  const ev = (f, a) => p.evaluate(f, a), BIZ = "ui538" + Date.now().toString(36), tick = (n) => p.waitForTimeout(n || 350), txt = (s) => ev((q) => (document.querySelector(q) || {}).textContent || "", s);
  const api = (u, body) => ev(async ([u, body]) => { const r = await fetch(u, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); return r.json(); }, [u, body && Object.assign({ biz: BIZ }, body)]);
  const day = (n) => ev((n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, n);
  const open = async () => {
    await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Accounts, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    await ev(() => { document.querySelectorAll(".h3fp.dfm-float, #promptdock").forEach((d) => { d.style.display = "none"; }); const d = document.getElementById("acctdock"); d.classList.remove("dockgone"); d.style.cssText += ";position:fixed;left:10px;top:36px;width:1400px;height:880px;z-index:9999"; });
    await ev((biz) => { H3Accounts.state().biz = biz; H3Accounts.state().books = null; return H3Accounts.refresh(); }, BIZ); await tick(600); };
  const tab = async (t) => { await p.click(`#acTabs button[data-tab="${t}"]`); await tick(500); }, save = async () => { await p.click("#acDlgOk"); await tick(700); };
  try {
    await p.addInitScript(() => { try { localStorage.setItem("h3.g.acctdock", "0"); localStorage.setItem("h3.acct.offSeed", "1"); localStorage.setItem("h3.dockoff", "[]"); } catch (e) { /* a frame */ } });
    await open();
    const D = { m40: await day(-40), m20: await day(-20), m10: await day(-10), m5: await day(-5), p3: await day(3), t: await day(0) };
    await api("/api/accounts/doc", { doc: { kind: "invoice", party: "Kim", date: D.m5, due: D.p3, lines: [{ desc: "x", account: "4200", amount: "110.00", tax: "GST" }] } });
    await api("/api/accounts/doc", { doc: { kind: "bill", party: "Telstra", number: "T1", date: D.m20, lines: [{ desc: "net", account: "6190", amount: "110.00", tax: "GST" }] } });
    await api("/api/accounts/doc", { doc: { kind: "scredit", party: "Telstra", number: "C1", date: D.m10, lines: [{ desc: "credit", account: "6190", amount: "44.00", tax: "GST" }] } });
    await ev(() => H3Accounts.refresh()); await tab("docs");
    const look = await ev(() => { const P = document.getElementById("acPaper"), c = getComputedStyle(P), n = P.querySelector("td.n"); return { img: c.backgroundImage, before: getComputedStyle(P, "::before").content, col: getComputedStyle(n).borderLeftWidth, bg: c.backgroundColor }; });
    check("the schoolbook lines are gone: no ruled lines, no red margin, no red rule beside the figures; the pale green pad stays", look.img === "none" && look.before === "none" && look.col === "0px" && look.bg === "rgb(238, 244, 228)", look); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "acc-docs.png") });
    const tot = await ev(() => [...document.querySelectorAll("#acPaper tr.tot td")].slice(0, 5).map((t) => t.textContent.trim())); await p.click('[data-filter="bill"]'); await tick(500); const tot2 = await ev(() => [...document.querySelectorAll("#acPaper tr.tot td")].slice(0, 3).map((t) => t.textContent.trim()));
    check("All: money in and out are not added together; one kind has its total", tot[1] === "" && /pick one kind/.test(tot[0]) && tot2[1] === "110.00", { tot, tot2 });
    const url = await ev(() => new Promise((ok) => { const o = window.open; window.open = (u) => { window.open = o; ok(u); }; document.querySelector("[data-csv]").click(); })); const csv = await ev((u) => fetch(u).then((r) => r.text()), url);
    check("⤓ CSV has the list in front (its filter), not every document", /filter=bill/.test(url) && /Telstra/.test(csv) && !/Kim/.test(csv), { url });
    // a credit used on a bill, with the mouse
    await p.click('#acPaper [data-pay]'); await tick(); const opts = await ev(() => [...document.querySelectorAll("#acpAcc option")].map((o) => o.textContent)); await p.selectOption("#acpAcc", { label: opts.find((o) => /C1/.test(o)) }); const amt = await p.inputValue("#acpAmt"); await save();
    const row = await txt("#acPaper tr[data-doc]"), m1 = await txt("#acMsg"); check("💵 a supplier's credit pays part of their bill: the amount fills in, 66.00 is left to pay, no bank touched", amt === "44.00" && /66\.00/.test(row) && /credit used/.test(m1) && /credit C1/.test(await txt("#acPaper")) && (await api(`/api/accounts/report?biz=${BIZ}&kind=ledger&account=1100&period=all`)).closing === 0, { opts, amt, row, m1 });
    await tab("summary"); const sm = await txt("#acPaper"); check("the Summary: an invoice due in 3 days is due, not overdue", !/overdue \d+d/i.test(sm.split("Due to be paid by us")[0].split("Due to be paid to us")[1] || "") && /Kim/.test(sm), sm.slice(0, 400));
    // messages stay
    await tab("jobs"); await p.fill("#acJobCode", "J1"); await p.fill("#acJobName", "One"); await p.click("#acJobAdd"); await tick(800); check("＋ Add job: the message stays to be read", /job kept/.test(await txt("#acMsg")), await txt("#acMsg"));
    await tab("accounts"); await p.fill("#acAccCode", "6280"); await p.fill("#acAccName", "Training"); await p.selectOption("#acAccType", "expense"); await p.click("#acAccAdd"); await tick(800); const am = await txt("#acMsg"); await p.fill("#acAccCode", "6270"); await p.fill("#acAccName", "Coffee"); await p.click("#acAccAdd"); await tick(500); const ask = await txt("#note_body") + await txt("#note_title"); await p.click("#note_cancel"); await tick(500);
    check("an account added with a code that is taken asks first (6270, the box's own example, is BAS Rounding)", /account kept/.test(am) && /BAS Rounding/.test(ask) && (await api(`/api/accounts?biz=${BIZ}`)).accounts.find((x) => x.code === "6270").name === "BAS Rounding", { am, ask });
    // the slow tab
    await p.route("**/api/accounts/report*kind=bs*", async (r) => { await new Promise((k) => setTimeout(k, 1500)); await r.continue(); }); await p.click('#acTabs button[data-tab="bs"]'); await tick(100); await p.click('#acTabs button[data-tab="tb"]'); await p.waitForTimeout(2200);
    check("a slow tab does not paint over the one opened after it", /Trial Balance/.test(await txt("#acPaper h3")), await txt("#acPaper h3"));
    // a journal entry changed
    const j = await api("/api/accounts/journal", { entry: { date: D.m5, memo: "Owner puts money in", lines: [{ account: "1100", dr: "500.00" }, { account: "3100", cr: "500.00" }] } }); await ev(() => { H3Accounts.state().journal = "GJ"; return H3Accounts.refresh(); }); await tab("journals");
    await p.click(`[data-editjnl="${j.id}"]`); await tick(); const was = await ev(() => [document.getElementById("acjMemo").value, document.querySelector('#acjLines [data-k="dr"]').value]); await ev(() => { const L = document.querySelectorAll("#acjLines tr"); L[1].querySelector('[data-k="dr"]').value = "600"; L[2].querySelector('[data-k="cr"]').value = "600"; }); await save();
    const js = (await api(`/api/accounts?biz=${BIZ}`)).journals; check("✎ a journal entry is changed in place (it could only be deleted and typed again)", was[0] === "Owner puts money in" && was[1] === "500.00" && js.length === 1 && js[0].lines[0].dr === 60000, { was, js });
    // which column is which
    await tab("bank"); await p.click("#acBankPaste"); await tick(); await p.fill("#acbPaste", `Statement of my account;;\nBranch;Sydney;\nName;Tim;\nNumber;1;\n${D.m5.split("-").reverse().join("/")};KIM PAID;110.00`); await save();
    const dl = await ev(() => ({ open: document.getElementById("acDlg").open, t: document.getElementById("acDlgT").textContent })); check("a pasted statement whose columns are not found: \"Which column is which?\" stays open", dl.open && /Which column/.test(dl.t), dl);
    await p.selectOption("#acbcD", "0"); await p.selectOption("#acbcW", "1"); await p.selectOption("#acbcA", "2"); await save(); const bk = await api(`/api/accounts/bank?biz=${BIZ}&account=1100`); check("...picked: the line is read", bk.lines.length === 1 && bk.lines[0].amount === 11000 && bk.lines[0].desc === "KIM PAID", bk.lines);
    // reconciled = held
    await p.click("[data-bpay]"); await tick(900); await p.fill("#acBankRecBal", "110.00"); await api("/api/accounts/journal", { entry: { date: D.m5, memo: "x", lines: [{ account: "3100", dr: "600" }, { account: "1100", cr: "600" }] } });
    const rc = await api("/api/accounts/bank/reconcile", { account: "1100", date: D.m5, balance: "110.00" }); await tab("docs"); await ev(() => [...document.querySelectorAll("#acPaper tr")].find((r) => r.querySelector("[data-delpay]") && /Kim/.test(r.textContent)).querySelector("[data-delpay]").click()); await tick(); await p.click("#note_ok"); await tick(700);
    const pays = (await api(`/api/accounts?biz=${BIZ}`)).payments; check("a reconciled payment is not deleted under its reconciliation - it says how", rc.rec && /reconciliation/.test(await txt("#acMsg")) && pays.length === 2, { rc: rc.error || rc.rec, m: await txt("#acMsg"), n: pays.length });
    // two invoices with one number
    await p.click("#acNewInvoice"); await tick(600); await p.fill("#acfParty", "Jo"); await p.fill("#acfNo", "INV-0001"); await p.fill('#acfLines [data-k="unit"]', "10"); await save(); const de = await txt("#acDlgE"); await p.click("#acDlgCancel"); check("an invoice number is used once", /INV-0001 already/.test(de), de);
    // 8:30 on Christmas morning
    await p.clock.setFixedTime(new Date("2026-12-24T21:30:00Z")); await p.click("#acNewReceipt"); await tick(600); const dt = await p.inputValue("#acfDate"); await p.click("#acDlgCancel"); check("at 8:30 in the morning a new receipt is dated today, not yesterday", dt === "2026-12-25", dt);
    // Enter in the price box; the dates come back
    await tab("shop"); await p.fill("#invAddName", "Milk 538"); await p.fill("#invAddPrice", "3.10"); await p.press("#invAddPrice", "Enter"); await tick(800); const sh = await txt("#acPaper"); check("🧺 Enter in the price box adds the line too", /Milk 538/.test(sh) && /3\.10/.test(sh), sh.slice(0, 200));
    await ev(async () => { const v = await (await fetch("/api/inv/home")).json(); for (const l of v.list.filter((x) => x.name === "Milk 538")) await fetch("/api/inv/home/list", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ do: "remove", id: l.id }) }); });
    await p.selectOption("#acPer", "custom"); await p.fill("#acFrom", "2026-07-01"); await p.fill("#acTo", "2026-08-31"); await tick(500); await open(); const per = await ev(() => [document.getElementById("acPer").value, document.getElementById("acFrom").value, document.getElementById("acTo").value]); await tab("pl");
    check("From … to …: the dates are there again after a restart", per.join() === "custom,2026-07-01,2026-08-31" && /2026-07-01 - 2026-08-31/.test(await txt("#acPaper .acsub")), per);
    check("no page errors", !errs.length, errs);
  } catch (e) { check("the run", false, String((e && e.stack) || e)); }
  await b.close(); console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
