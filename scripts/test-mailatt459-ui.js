#!/usr/bin/env node
/* bitGen Studio 3.459.0 against the RUNNING app (+ a real browser): Sam's answer about a bill shows the email she opened and what she read in
 * it (📎 opened "…" - bill.pdf (read) · receipt.jpg (looked at)); clicking the PDF opens it in bitGen's PDF viewer. Tim: "can we give sam the
 * ability to look at attachments in emails ... i ask sam when the bill is due". /api/characters/talk, /api/assistant/ensure and the
 * attachment are answered here (page.route) - the reading itself is scripts/test-mailatt459.js. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const PL = require(path.join(__dirname, "..", "static", "vendor", "pdf-lib.min.js"));
  const d = await PL.PDFDocument.create(), pg = d.addPage([595, 842]), f = await d.embedFont(PL.StandardFonts.Helvetica);
  pg.drawText("Amount due: $142.60   Due date: 15 January 2027", { x: 50, y: 760, size: 16, font: f });
  const PDF = Buffer.from(await d.save());
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (x) => { errs.push("native dialog: " + x.message()); x.dismiss().catch(() => {}); });
  const ev = (fn, a) => p.evaluate(fn, a);
  const OPENED = [{ acc: "acc459", uid: 11, from: "Canberra Power <bills@canberrapower.example>", subject: "Your electricity bill is ready", date: new Date().toISOString(),
    attachments: [{ i: 0, name: "bill.pdf", type: "application/pdf", how: "pdf" }, { i: 1, name: "receipt.jpg", type: "image/jpeg", how: "picture", note: "looked at by a model that sees pictures" }] }];
  let talks = 0, attGets = [];
  await p.route("**/api/characters/talk", (r) => { talks++; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: "UI459 Sam", reply: "Your Canberra Power bill of $142.60 is due on 15 January 2027.", llm: "x.gguf", opened: OPENED }) }); });
  await p.route("**/api/assistant/ensure", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, name: "UI459 Sam", made: true, llm_file: "" }) }));
  await p.route("**/api/mail/acc459/attachment**", (r) => { attGets.push(r.request().url()); r.fulfill({ status: 200, contentType: "application/pdf", body: PDF }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Assistant && window.H3Talk && typeof chatSend === "function" && window.H3Calendar && window.H3PdfView, null, { timeout: 90000 });
    await p.waitForTimeout(800);
    await ev(() => { const d = document.getElementById("calendardock"); if (d.classList.contains("dockgone")) toggleDockGone("calendardock", "tX_calendardock"); if (d.classList.contains("collapsed")) toggleCollapse("calendardock"); });
    await p.evaluate(() => document.getElementById("calAsst").click());
    await p.waitForFunction(() => window.H3Talk.who() === "UI459 Sam", null, { timeout: 5000 }).catch(() => null);
    await ev(() => { const d = document.getElementById("chatdock"); if (d.classList.contains("dockgone")) toggleDockGone("chatdock", "tX_chatdock"); if (d.classList.contains("collapsed")) toggleCollapse("chatdock");
      document.querySelectorAll(".h3fp.dfm-float, .secfloat.dfm-float").forEach((x) => { x.style.display = "none"; }); d.style.cssText += ";position:fixed;left:10px;top:40px;width:1100px;height:900px;z-index:60"; });
    await ev(() => chatSend("when is my electricity bill due?"));
    await p.waitForFunction(() => document.querySelector("#chatlog .paopened"), null, { timeout: 8000 }).catch(() => {});
    const line = await ev(() => { const el = document.querySelector("#chatlog .paopened"); return el ? { text: el.textContent.replace(/\s+/g, " ").trim(), links: [...el.querySelectorAll("a")].map((a) => a.textContent) } : null; });
    check("Sam's answer about the bill shows 📎 the email she opened and what she read in it (the PDF read, the picture looked at)",
      talks === 1 && line && /📎 opened “Your electricity bill is ready” from Canberra Power/.test(line.text) && /bill\.pdf \(read\)/.test(line.text) && /receipt\.jpg \(looked at\)/.test(line.text) && line.links.length === 2, line);
    await p.locator("#chatlog .paopened a", { hasText: "bill.pdf" }).click();
    await p.waitForFunction(() => window.H3PdfView.state().pages === 1 && window.H3PdfView.state().drawn >= 1, null, { timeout: 15000 }).catch(() => {});
    const st = await ev(() => Object.assign(window.H3PdfView.state(), { open: document.getElementById("pdfvDlg").open }));
    check("…clicking the PDF opens it in bitGen's PDF viewer (the attachment from Tim's mail)", st.open && st.pages === 1 && st.title === "bill.pdf" && attGets.some((u) => /uid=11&i=0&view=1/.test(u)), { st, attGets });
    check("no page errors, no native dialogs", !errs.length, errs);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
